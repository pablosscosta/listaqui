from pathlib import Path

import pytest
from django.test import Client, override_settings
from rest_framework.exceptions import NotFound, ValidationError

from core.exceptions import api_exception_handler


def test_health_is_public_and_ok(client: Client) -> None:
    response = client.get("/api/health/")

    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_frontend_routes_serve_the_compiled_index(client: Client, tmp_path: Path) -> None:
    (tmp_path / "index.html").write_text("<div id='root'></div>", encoding="utf-8")

    with override_settings(FRONTEND_DIST_DIR=tmp_path):
        response = client.get("/listas/urgentes")

    assert response.status_code == 200
    assert b"<div id='root'></div>" in response.content


def test_frontend_explains_when_not_built(client: Client, tmp_path: Path) -> None:
    with override_settings(FRONTEND_DIST_DIR=tmp_path):
        response = client.get("/")

    assert response.status_code == 503
    assert "npm run build" in response.content.decode()


@pytest.fixture
def compiled_frontend(tmp_path: Path) -> Path:
    """A build with the app and the presentation page, each with a recognizable body."""
    (tmp_path / "index.html").write_text("<div id='root'></div>", encoding="utf-8")
    (tmp_path / "sobre").mkdir()
    (tmp_path / "sobre" / "index.html").write_text("<h1>Sobre o Listaqui</h1>", encoding="utf-8")
    (tmp_path / "privacidade").mkdir()
    (tmp_path / "privacidade" / "index.html").write_text("<h1>Privacidade</h1>", encoding="utf-8")
    return tmp_path


def test_about_page_is_public_and_serves_its_own_html(
    client: Client, compiled_frontend: Path
) -> None:
    with override_settings(FRONTEND_DIST_DIR=compiled_frontend):
        response = client.get("/sobre/")

    assert response.status_code == 200
    assert response.content.decode() == "<h1>Sobre o Listaqui</h1>"


def test_about_page_without_trailing_slash_redirects(
    client: Client, compiled_frontend: Path
) -> None:
    with override_settings(FRONTEND_DIST_DIR=compiled_frontend):
        response = client.get("/sobre")

    assert response.status_code == 301
    assert response["Location"] == "/sobre/"


def test_privacy_page_is_public_and_serves_its_own_html(
    client: Client, compiled_frontend: Path
) -> None:
    with override_settings(FRONTEND_DIST_DIR=compiled_frontend):
        response = client.get("/privacidade/")

    assert response.status_code == 200
    assert response.content.decode() == "<h1>Privacidade</h1>"


def test_privacy_page_without_trailing_slash_redirects(
    client: Client, compiled_frontend: Path
) -> None:
    with override_settings(FRONTEND_DIST_DIR=compiled_frontend):
        response = client.get("/privacidade")

    assert response.status_code == 301
    assert response["Location"] == "/privacidade/"


@pytest.mark.parametrize(
    "path", ["/", "/entrar", "/criar-conta", "/nao-existe", "/sobre/outra", "/privacidade/outra"]
)
def test_app_paths_still_serve_the_app_index(
    client: Client, compiled_frontend: Path, path: str
) -> None:
    with override_settings(FRONTEND_DIST_DIR=compiled_frontend):
        response = client.get(path)

    assert response.status_code == 200
    assert response.content.decode() == "<div id='root'></div>"


def test_about_page_explains_when_not_built(client: Client, tmp_path: Path) -> None:
    with override_settings(FRONTEND_DIST_DIR=tmp_path):
        response = client.get("/sobre/")

    assert response.status_code == 503
    assert "npm run build" in response.content.decode()


@pytest.mark.parametrize(
    ("path", "content_type"),
    [
        ("/sw.js", "text/javascript; charset=utf-8"),
        ("/manifest.webmanifest", "application/manifest+json"),
    ],
)
def test_pwa_files_are_served_from_the_site_root(
    client: Client, tmp_path: Path, path: str, content_type: str
) -> None:
    (tmp_path / "index.html").write_text("<div id='root'></div>", encoding="utf-8")
    (tmp_path / path.lstrip("/")).write_text("conteúdo do build", encoding="utf-8")

    with override_settings(FRONTEND_DIST_DIR=tmp_path):
        response = client.get(path)

    assert response.status_code == 200
    assert response["Content-Type"] == content_type
    assert response["Cache-Control"] == "no-cache"
    assert response.content.decode() == "conteúdo do build"


@pytest.mark.parametrize("path", ["/sw.js", "/manifest.webmanifest"])
def test_pwa_files_are_not_found_when_not_built(client: Client, tmp_path: Path, path: str) -> None:
    (tmp_path / "index.html").write_text("<div id='root'></div>", encoding="utf-8")

    with override_settings(FRONTEND_DIST_DIR=tmp_path):
        response = client.get(path)

    assert response.status_code == 404
    assert b"<div id='root'>" not in response.content


@pytest.mark.parametrize("path", ["/api/nao-existe/", "/admin/nao-existe/"])
def test_api_and_admin_paths_are_not_swallowed_by_the_frontend(client: Client, path: str) -> None:
    response = client.get(path)

    assert response.status_code in {302, 404}


def test_validation_errors_use_the_standard_format() -> None:
    response = api_exception_handler(ValidationError({"name": ["Obrigatório."]}), {})

    assert response is not None
    assert response.status_code == 400
    assert response.data == {
        "error": {
            "code": "VALIDATION_ERROR",
            "message": "Confira os dados enviados.",
            "details": {"name": ["Obrigatório."]},
        }
    }


def test_other_api_errors_use_the_standard_format() -> None:
    response = api_exception_handler(NotFound("Item não encontrado."), {})

    assert response is not None
    assert response.data == {
        "error": {"code": "NOT_FOUND", "message": "Item não encontrado.", "details": {}}
    }


def test_unexpected_errors_are_left_to_django() -> None:
    assert api_exception_handler(RuntimeError("boom"), {}) is None
