import os
import sqlite3
import time
from pathlib import Path

import pytest
from django.core.management import CommandError, call_command
from django.test import Client, override_settings

from core import backup, middleware
from households.models import Household


@pytest.fixture
def backup_dir(tmp_path: Path, settings) -> Path:
    settings.BACKUP_DIR = tmp_path / "backups"
    return settings.BACKUP_DIR


def make_copies(folder: Path, kind: str, count: int) -> list[Path]:
    folder.mkdir(parents=True, exist_ok=True)
    copies = [folder / f"{kind}-20261201-00000{i}.sqlite3" for i in range(count)]
    for path in copies:
        path.write_bytes(b"")
    return copies


def household_names(path: Path) -> list[str]:
    with sqlite3.connect(path) as db:
        rows = db.execute("SELECT name FROM households_household ORDER BY name").fetchall()
    return [name for (name,) in rows]


@pytest.mark.django_db(transaction=True)
def test_backup_is_a_readable_copy_of_the_database(backup_dir: Path) -> None:
    Household.objects.create(name="Casa da Ana")

    target = backup.backup_database("deploy")

    assert target.parent == backup_dir
    assert target.name.startswith("deploy-")
    assert household_names(target) == ["Casa da Ana"]
    assert not list(backup_dir.glob("*.partial"))


@pytest.mark.django_db(transaction=True)
def test_backup_keeps_only_the_newest_copies_of_its_kind(backup_dir: Path, settings) -> None:
    settings.BACKUPS_KEPT = {"daily": 2, "deploy": 3, "manual": 3}
    old_daily = make_copies(backup_dir, "daily", 3)
    deploys = make_copies(backup_dir, "deploy", 3)

    new = backup.backup_database("daily")

    assert backup.backups("daily") == [old_daily[2], new]
    assert backup.backups("deploy") == deploys


def test_backup_rejects_an_unknown_kind(backup_dir: Path) -> None:
    with pytest.raises(ValueError, match="desconhecido"):
        backup.backup_database("weekly")


def test_daily_backup_is_due_without_copies_and_after_the_interval(backup_dir: Path) -> None:
    assert backup.daily_backup_due()

    (latest,) = make_copies(backup_dir, "daily", 1)
    assert not backup.daily_backup_due()

    a_day_ago = time.time() - 24 * 60 * 60
    os.utime(latest, (a_day_ago, a_day_ago))
    assert backup.daily_backup_due()


@pytest.mark.django_db(transaction=True)
def test_backup_if_due_makes_one_copy_a_day(backup_dir: Path) -> None:
    first = backup.backup_if_due()

    assert first is not None
    assert backup.backup_if_due() is None
    assert backup.backups("daily") == [first]


def test_backup_if_due_skips_while_another_process_holds_the_lock(backup_dir: Path) -> None:
    with backup.exclusive_lock() as acquired:
        assert acquired
        assert backup.backup_if_due() is None

    assert backup.backups("daily") == []


def test_a_failed_daily_backup_is_logged_and_not_raised(
    backup_dir: Path, monkeypatch: pytest.MonkeyPatch, caplog: pytest.LogCaptureFixture
) -> None:
    def broken(kind: str) -> Path:
        raise OSError("disco cheio")

    monkeypatch.setattr(backup, "backup_database", broken)

    assert backup.backup_if_due() is None
    assert "O backup diário do banco falhou." in caplog.text
    assert "disco cheio" in caplog.text


@pytest.mark.django_db(transaction=True)
def test_requests_trigger_the_daily_backup_when_enabled(
    backup_dir: Path, client: Client, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(middleware, "CHECK_INTERVAL_SECONDS", 0)

    with override_settings(DAILY_BACKUP_ENABLED=True):
        response = client.get("/api/health/")
        client.get("/api/health/")

    assert response.status_code == 200
    assert len(backup.backups("daily")) == 1


@pytest.mark.django_db(transaction=True)
def test_requests_do_not_back_up_when_disabled(backup_dir: Path, client: Client) -> None:
    client.get("/api/health/")

    assert backup.backups("daily") == []


@pytest.mark.django_db(transaction=True)
def test_restore_brings_back_the_data_of_the_copy(backup_dir: Path) -> None:
    Household.objects.create(name="Antes")
    copy = backup.backup_database("deploy")
    Household.objects.all().delete()
    Household.objects.create(name="Depois")

    safety_copy = backup.restore_database(copy)

    assert list(Household.objects.values_list("name", flat=True)) == ["Antes"]
    assert safety_copy.name.startswith("manual-")
    assert household_names(safety_copy) == ["Depois"]


@pytest.mark.django_db(transaction=True)
def test_restore_refuses_a_corrupted_copy_and_keeps_the_database(backup_dir: Path) -> None:
    Household.objects.create(name="Atual")
    broken = backup_dir / "daily-20261201-000000.sqlite3"
    backup_dir.mkdir(parents=True)
    with sqlite3.connect(broken) as db:
        db.execute("CREATE TABLE t (x)")
        db.executemany("INSERT INTO t VALUES (?)", [("x" * 500,)] * 200)
    data = bytearray(broken.read_bytes())
    data[4096:8192] = b"\xff" * 4096  # overwrite a page in the middle of the table
    broken.write_bytes(bytes(data))

    with pytest.raises(ValueError, match="corrompida"):
        backup.restore_database(broken)

    assert list(Household.objects.values_list("name", flat=True)) == ["Atual"]


def test_restore_command_explains_a_missing_file(backup_dir: Path) -> None:
    with pytest.raises(CommandError, match="não encontrado"):
        call_command("restore_db", backup_dir / "nao-existe.sqlite3")


@pytest.mark.django_db(transaction=True)
def test_backup_and_restore_commands(backup_dir: Path, capsys: pytest.CaptureFixture) -> None:
    Household.objects.create(name="Casa")

    call_command("backup_db", "--kind", "deploy")
    (copy,) = backup.backups("deploy")
    call_command("restore_db", copy)

    output = capsys.readouterr().out
    assert f"Backup: {copy}" in output
    assert "Recarregue o app." in output
    assert len(backup.backups("manual")) == 1


@pytest.mark.django_db
def test_backup_refuses_to_run_inside_a_transaction(backup_dir: Path) -> None:
    with pytest.raises(RuntimeError, match="transação"):
        backup.backup_database("manual")


@pytest.mark.django_db(transaction=True)
def test_backups_are_readable_only_by_the_account(backup_dir: Path) -> None:
    target = backup.backup_database("deploy")

    assert backup_dir.stat().st_mode & 0o777 == 0o700
    assert target.stat().st_mode & 0o777 == 0o600


@pytest.mark.django_db(transaction=True)
def test_a_failed_copy_leaves_no_partial_file(
    backup_dir: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    class FullDisk:
        def backup(self, destination: sqlite3.Connection) -> None:
            raise sqlite3.OperationalError("database or disk is full")

    monkeypatch.setattr(backup, "sqlite_connection", FullDisk)

    with pytest.raises(sqlite3.OperationalError):
        backup.backup_database("daily")

    assert list(backup_dir.iterdir()) == []


@pytest.mark.django_db(transaction=True)
@pytest.mark.parametrize(
    ("content", "message"),
    [
        (b"isto nao e um banco" * 100, "não é um banco SQLite"),
        (None, "não é um banco do Listaqui"),
    ],
)
def test_restore_refuses_files_that_are_not_a_copy_of_the_app(
    backup_dir: Path, tmp_path: Path, content: bytes | None, message: str
) -> None:
    Household.objects.create(name="Atual")
    other = tmp_path / "outro.sqlite3"
    if content is None:
        with sqlite3.connect(other) as db:
            db.execute("CREATE TABLE notas (texto)")
    else:
        other.write_bytes(content)

    with pytest.raises(ValueError, match=message):
        backup.restore_database(other)

    assert list(Household.objects.values_list("name", flat=True)) == ["Atual"]
    assert backup.backups("manual") == []


@pytest.mark.django_db(transaction=True)
def test_restoring_the_oldest_manual_copy_keeps_that_file(backup_dir: Path, settings) -> None:
    settings.BACKUPS_KEPT = {"daily": 7, "deploy": 3, "manual": 2}
    Household.objects.create(name="Antiga")
    oldest = backup.backup_database("manual")
    backup.backup_database("manual")

    backup.restore_database(oldest)

    assert oldest.exists()
    assert list(Household.objects.values_list("name", flat=True)) == ["Antiga"]
