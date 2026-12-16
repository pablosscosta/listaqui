import pytest
from django.core.exceptions import ImproperlyConfigured

from config.settings import env_bool, env_int, env_list, env_str


def test_env_str_returns_the_value(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("LISTAQUI_TEST", "valor")

    assert env_str("LISTAQUI_TEST") == "valor"


@pytest.mark.parametrize("value", [None, ""])
def test_env_str_requires_a_non_empty_value(
    monkeypatch: pytest.MonkeyPatch, value: str | None
) -> None:
    if value is None:
        monkeypatch.delenv("LISTAQUI_TEST", raising=False)
    else:
        monkeypatch.setenv("LISTAQUI_TEST", value)

    with pytest.raises(ImproperlyConfigured, match="LISTAQUI_TEST"):
        env_str("LISTAQUI_TEST")


@pytest.mark.parametrize(
    ("value", "expected"), [("true", True), ("1", True), ("false", False), ("", False)]
)
def test_env_bool(monkeypatch: pytest.MonkeyPatch, value: str, expected: bool) -> None:
    monkeypatch.setenv("LISTAQUI_TEST", value)

    assert env_bool("LISTAQUI_TEST") is expected


def test_env_bool_uses_default_when_unset(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("LISTAQUI_TEST", raising=False)

    assert env_bool("LISTAQUI_TEST", default=True) is True


def test_env_list_splits_and_trims(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("LISTAQUI_TEST", "a.com, b.com ,")

    assert env_list("LISTAQUI_TEST") == ["a.com", "b.com"]


def test_env_list_uses_default_when_empty(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("LISTAQUI_TEST", "")

    assert env_list("LISTAQUI_TEST", default=["localhost"]) == ["localhost"]


def test_env_int_reads_a_number_or_uses_the_default(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("LISTAQUI_TEST", "2")
    assert env_int("LISTAQUI_TEST", default=0) == 2

    monkeypatch.setenv("LISTAQUI_TEST", "")
    assert env_int("LISTAQUI_TEST", default=0) == 0


def test_env_int_rejects_text(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("LISTAQUI_TEST", "um")

    with pytest.raises(ImproperlyConfigured, match="LISTAQUI_TEST"):
        env_int("LISTAQUI_TEST", default=0)
