"""Production settings (DJANGO_DEBUG=false), loaded fresh from config/settings.py (spec 0007)."""

import importlib.util
from pathlib import Path
from types import ModuleType

import pytest
from django.core.exceptions import ImproperlyConfigured

SETTINGS_FILE = Path(__file__).resolve().parent.parent / "config" / "settings.py"


def load_settings(monkeypatch: pytest.MonkeyPatch, **env: str) -> ModuleType:
    monkeypatch.setenv("DJANGO_SECRET_KEY", "a-secret-key-used-only-by-this-test-module")
    monkeypatch.setenv("DJANGO_DEBUG", "false")
    for name, value in env.items():
        monkeypatch.setenv(name, value)
    spec = importlib.util.spec_from_file_location("production_settings", SETTINGS_FILE)
    assert spec is not None and spec.loader is not None
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def test_production_cookies_and_https(monkeypatch: pytest.MonkeyPatch) -> None:
    settings = load_settings(monkeypatch, DJANGO_SECURE_HSTS_SECONDS="31536000")

    assert settings.DEBUG is False
    assert settings.SESSION_COOKIE_SECURE is True
    assert settings.CSRF_COOKIE_SECURE is True
    assert settings.SESSION_COOKIE_HTTPONLY is True
    assert settings.SECURE_PROXY_SSL_HEADER == ("HTTP_X_FORWARDED_PROTO", "https")
    assert settings.SECURE_HSTS_SECONDS == 31536000


def test_hsts_is_off_unless_configured(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("DJANGO_SECURE_HSTS_SECONDS", raising=False)

    assert load_settings(monkeypatch).SECURE_HSTS_SECONDS == 0


def test_request_limits_share_a_cache_on_disk(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    cache = load_settings(monkeypatch, DJANGO_CACHE_DIR=str(tmp_path)).CACHES["default"]

    assert cache["BACKEND"] == "django.core.cache.backends.filebased.FileBasedCache"
    assert cache["LOCATION"] == str(tmp_path)


def test_every_change_is_limited_per_person(monkeypatch: pytest.MonkeyPatch) -> None:
    rest = load_settings(monkeypatch).REST_FRAMEWORK

    assert rest["DEFAULT_THROTTLE_CLASSES"] == ["core.throttling.WritesRateThrottle"]
    assert rest["DEFAULT_THROTTLE_RATES"]["writes"] == "60/min"


def test_the_admin_path_defaults_to_admin(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("DJANGO_ADMIN_PATH", raising=False)

    assert load_settings(monkeypatch).ADMIN_PATH == "admin/"


@pytest.mark.parametrize("value", ["painel", "/painel/"])
def test_an_admin_path_without_a_trailing_slash_is_refused(
    monkeypatch: pytest.MonkeyPatch, value: str
) -> None:
    with pytest.raises(ImproperlyConfigured, match="DJANGO_ADMIN_PATH"):
        load_settings(monkeypatch, DJANGO_ADMIN_PATH=value)


def test_only_the_deploy_warnings_that_do_not_apply_are_silenced(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    silenced = load_settings(monkeypatch).SILENCED_SYSTEM_CHECKS

    assert sorted(silenced) == ["security.W005", "security.W008", "security.W021"]
