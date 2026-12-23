"""Copies of the SQLite database, made with SQLite's online backup API (ADR 0016).

Each copy has a kind (daily, deploy, manual) and each kind keeps its newest files only. The file
name carries the date, so sorting by name sorts by age.
"""

import fcntl
import logging
import os
import sqlite3
import time
from collections.abc import Iterator
from contextlib import contextmanager
from pathlib import Path

from django.conf import settings
from django.core.exceptions import ImproperlyConfigured
from django.db import connection
from django.utils import timezone

logger = logging.getLogger(__name__)


def backup_dir() -> Path:
    """The backups folder, readable only by the account: the copies hold e-mails and hashes."""
    folder = Path(settings.BACKUP_DIR)
    folder.mkdir(mode=0o700, parents=True, exist_ok=True)
    folder.chmod(0o700)
    return folder


def backups(kind: str) -> list[Path]:
    """The copies of one kind, oldest first."""
    return sorted(backup_dir().glob(f"{kind}-*.sqlite3"))


def sqlite_connection() -> sqlite3.Connection:
    """Django's own SQLite connection, outside any transaction.

    Inside an open transaction the backup API waits for a lock that the same connection holds, and
    Python retries forever; requests and commands run in autocommit, so this only guards misuse.
    """
    if connection.vendor != "sqlite":
        raise ImproperlyConfigured("O backup do banco só funciona com SQLite.")
    if connection.in_atomic_block:
        raise RuntimeError("O backup do banco não pode rodar dentro de uma transação.")
    connection.ensure_connection()
    return connection.connection


def backup_database(kind: str) -> Path:
    """Copies the database to <BACKUP_DIR>/<kind>-<date>.sqlite3 and removes the oldest copies."""
    target = copy_database(kind)
    prune(kind)
    return target


def copy_database(kind: str) -> Path:
    """Copies the database without touching the other copies.

    The copy is written to a temporary name first and renamed at the end: an interrupted copy never
    counts as a backup, and its partial file is removed.
    """
    if kind not in settings.BACKUPS_KEPT:
        raise ValueError(f"Tipo de backup desconhecido: {kind}.")
    source = sqlite_connection()
    # Microseconds in the name: two copies in the same second never overwrite each other.
    target = backup_dir() / f"{kind}-{timezone.localtime():%Y%m%d-%H%M%S-%f}.sqlite3"
    partial = target.with_name(target.name + ".partial")
    try:
        destination = sqlite3.connect(partial)
        try:
            source.backup(destination)
        finally:
            destination.close()
        partial.chmod(0o600)
        os.replace(partial, target)
    except BaseException:
        partial.unlink(missing_ok=True)
        raise
    return target


def prune(kind: str, keep: Path | None = None) -> list[Path]:
    """Removes all but the newest BACKUPS_KEPT[kind] copies, never `keep`; returns the removed."""
    old = backups(kind)[: -settings.BACKUPS_KEPT[kind]]
    removed = [path for path in old if keep is None or path.resolve() != keep.resolve()]
    for path in removed:
        path.unlink()
    return removed


def daily_backup_due() -> bool:
    copies = backups("daily")
    if not copies:
        return True
    age = time.time() - copies[-1].stat().st_mtime
    return age >= settings.DAILY_BACKUP_INTERVAL.total_seconds()


@contextmanager
def exclusive_lock() -> Iterator[bool]:
    """Yields True for the one process that holds the lock, False for any other at that moment."""
    with open(backup_dir() / ".lock", "w") as lock_file:
        try:
            fcntl.flock(lock_file, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError:
            yield False
            return
        try:
            yield True
        finally:
            fcntl.flock(lock_file, fcntl.LOCK_UN)


def backup_if_due() -> Path | None:
    """Makes the daily copy when the last one is older than DAILY_BACKUP_INTERVAL.

    Runs inside a request, so a failure is logged and never reaches the person using the app.
    """
    try:
        with exclusive_lock() as acquired:
            if not acquired or not daily_backup_due():
                return None
            target = backup_database("daily")
    except Exception:
        logger.exception("O backup diário do banco falhou.")
        return None
    logger.info("Backup diário do banco: %s", target.name)
    return target


def check_copy(source: sqlite3.Connection, name: str) -> None:
    """Refuses a file that is not a sound copy of this app's database."""
    try:
        check = source.execute("PRAGMA integrity_check").fetchone()[0]
        is_app_database = source.execute(
            "SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'django_migrations'"
        ).fetchone()
    except sqlite3.DatabaseError as exc:
        message = f"A cópia {name} está corrompida ou não é um banco SQLite: {exc}."
        raise ValueError(message) from exc
    if check != "ok":
        raise ValueError(f"A cópia {name} está corrompida: {check}.")
    if not is_app_database:
        raise ValueError(f"A cópia {name} não é um banco do Listaqui.")


def restore_database(source_path: Path) -> Path:
    """Replaces the live database with a copy; saves the current one as a manual copy first.

    Uses the backup API in the other direction, so the open connection sees the restored data. The
    rotation of the manual copies runs at the end and never removes the file just restored.
    """
    if not source_path.is_file():
        raise FileNotFoundError(f"Arquivo não encontrado: {source_path}.")
    source = sqlite3.connect(source_path.resolve().as_uri() + "?mode=ro", uri=True)
    try:
        check_copy(source, source_path.name)
        safety_copy = copy_database("manual")
        source.backup(sqlite_connection())
    finally:
        source.close()
    prune("manual", keep=source_path)
    return safety_copy
