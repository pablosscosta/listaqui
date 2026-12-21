"""The admin path comes from DJANGO_ADMIN_PATH (spec 0007)."""

import importlib
from collections.abc import Iterator
from pathlib import Path

import pytest
from django.test import Client
from django.urls import clear_url_caches
from pytest_django.fixtures import Settings

import config.urls


def reload_urls() -> None:
    importlib.reload(config.urls)
    clear_url_caches()


@pytest.fixture
def admin_at_painel(settings: Settings, tmp_path: Path) -> Iterator[None]:
    (tmp_path / "index.html").write_text("<div id='root'></div>", encoding="utf-8")
    settings.FRONTEND_DIST_DIR = tmp_path
    settings.ADMIN_PATH = "painel-xyz/"
    reload_urls()
    yield
    settings.ADMIN_PATH = "admin/"
    reload_urls()


def test_the_admin_moves_to_the_configured_path(client: Client, admin_at_painel: None) -> None:
    response = client.get("/painel-xyz/")

    assert response.status_code == 302
    assert response["Location"].startswith("/painel-xyz/login/")


def test_the_old_admin_path_falls_into_the_app(client: Client, admin_at_painel: None) -> None:
    response = client.get("/admin/")

    assert response.status_code == 200
    assert b"<div id='root'></div>" in response.content
