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
