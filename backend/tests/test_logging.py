import io
import logging
from collections.abc import Iterator

import pytest
from django.http import HttpRequest, HttpResponse
from django.test import Client, override_settings
from django.urls import path

from core.logging import RedactingFormatter, redact


def failing_view(request: HttpRequest, token: str) -> HttpResponse:
    raise RuntimeError("falha ao salvar ana@exemplo.com")


def not_found_view(request: HttpRequest) -> HttpResponse:
    return HttpResponse(status=404)


urlpatterns = [
    path("api/invites/<str:token>/", failing_view),
    path("api/missing/", not_found_view),
]


@pytest.fixture
def error_log() -> Iterator[io.StringIO]:
    """What the app writes to stderr, i.e. to the PythonAnywhere error log."""
    # pytest adds its own capture handlers; the app's is the one with the redacting formatter.
    (handler,) = [
        handler
        for handler in logging.getLogger("django").handlers
        if isinstance(handler.formatter, RedactingFormatter)
    ]
    stream = io.StringIO()
    previous = handler.setStream(stream)
    yield stream
    handler.setStream(previous)


def test_redact_removes_emails_and_invite_tokens() -> None:
    text = redact("ana.souza+casa@exemplo.com.br abriu /api/invites/Abc-123_x/members/")

    assert text == "[e-mail] abriu /api/invites/[convite]/members/"


@override_settings(ROOT_URLCONF="tests.test_logging")
def test_server_errors_reach_the_error_log_without_personal_data(error_log: io.StringIO) -> None:
    client = Client(raise_request_exception=False)

    response = client.get("/api/invites/segredo123/")

    assert response.status_code == 500
    log = error_log.getvalue()
    assert "ERROR django.request: Internal Server Error: /api/invites/[convite]/" in log
    assert "Traceback" in log
    assert "RuntimeError: falha ao salvar [e-mail]" in log
    assert "segredo123" not in log
    assert "ana@exemplo.com" not in log


@override_settings(ROOT_URLCONF="tests.test_logging")
def test_client_errors_stay_out_of_the_error_log(error_log: io.StringIO) -> None:
    Client().get("/api/missing/")

    assert error_log.getvalue() == ""


def test_app_messages_reach_the_error_log_from_info_up() -> None:
    (handler,) = [
        handler
        for handler in logging.getLogger().handlers
        if isinstance(handler.formatter, RedactingFormatter)
    ]
    stream = io.StringIO()
    previous = handler.setStream(stream)
    try:
        logging.getLogger("core.backup").info("Backup diário do banco: daily-x.sqlite3")
        logging.getLogger("core.backup").debug("detalhe")
    finally:
        handler.setStream(previous)

    assert "INFO core.backup: Backup diário do banco: daily-x.sqlite3" in stream.getvalue()
    assert "detalhe" not in stream.getvalue()
