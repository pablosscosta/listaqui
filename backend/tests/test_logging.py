import io
import logging
from collections.abc import Iterator

import pytest
from django.http import HttpRequest, HttpResponse
from django.test import Client, override_settings
from django.urls import path
from django.utils.log import RequireDebugTrue

from core.logging import install_redacting_record_factory, redact, redact_record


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
    """The PythonAnywhere error log, as seen in production (issue #36).

    PythonAnywhere adds its own handler to the root logger after Django configures logging, with
    its own format. Whatever reaches that handler is what the error log shows.
    """
    stream = io.StringIO()
    handler = logging.StreamHandler(stream)
    handler.setFormatter(logging.Formatter("%(asctime)s: %(message)s"))
    logging.getLogger().addHandler(handler)
    yield stream
    logging.getLogger().removeHandler(handler)


def test_redact_removes_emails_and_invite_tokens() -> None:
    text = redact("ana.souza+casa@exemplo.com.br abriu /api/invites/Abc-123_x/members/")

    assert text == "[e-mail] abriu /api/invites/[convite]/members/"


@override_settings(ROOT_URLCONF="tests.test_logging")
def test_server_errors_reach_the_error_log_without_personal_data(error_log: io.StringIO) -> None:
    client = Client(raise_request_exception=False)

    response = client.get("/api/invites/segredo123/")

    assert response.status_code == 500
    log = error_log.getvalue()
    assert ": Internal Server Error: /api/invites/[convite]/" in log
    assert "Traceback" in log
    assert "RuntimeError: falha ao salvar [e-mail]" in log
    assert "segredo123" not in log
    assert "ana@exemplo.com" not in log


@override_settings(ROOT_URLCONF="tests.test_logging")
def test_client_errors_stay_out_of_the_error_log(error_log: io.StringIO) -> None:
    Client().get("/api/missing/")

    assert error_log.getvalue() == ""


def test_app_messages_reach_the_error_log_from_info_up(error_log: io.StringIO) -> None:
    logging.getLogger("core.backup").info("Backup diário do banco: daily-x.sqlite3")
    logging.getLogger("core.backup").debug("detalhe")

    assert ": Backup diário do banco: daily-x.sqlite3" in error_log.getvalue()
    assert "detalhe" not in error_log.getvalue()


def test_messages_logged_with_arguments_are_redacted(error_log: io.StringIO) -> None:
    logging.getLogger("core").warning("Convite %s de %s", "/invites/abc/", "ana@exemplo.com")

    assert ": Convite /invites/[convite]/ de [e-mail]" in error_log.getvalue()


def test_production_writes_no_line_to_stderr_of_its_own() -> None:
    """A stderr handler of the app would repeat each line in the server.log.

    Django's own console handler stays, but it only writes with DEBUG on.
    """
    loggers = [logging.getLogger(), logging.getLogger("django"), logging.getLogger("core")]

    stderr_handlers_in_production = [
        handler
        for logger in loggers
        for handler in logger.handlers
        if type(handler) is logging.StreamHandler
        and not any(isinstance(f, RequireDebugTrue) for f in handler.filters)
    ]

    assert stderr_handlers_in_production == []


class BrokenStr:
    def __str__(self) -> str:
        raise RuntimeError("quebrado")

    def __repr__(self) -> str:
        raise RuntimeError("quebrado")


@pytest.mark.parametrize(
    ("message", "args", "expected"),
    [
        ("Faltou %s e %s", ("ana@exemplo.com",), ": Faltou %s e %s ('[e-mail]',)"),
        ("%(email)s %(casa)s", ({"email": "ana@exemplo.com"},), "{'email': '[e-mail]'}"),
        ("Valor %s", (BrokenStr(),), ": [mensagem de log ilegível]"),
    ],
)
def test_a_log_call_with_wrong_arguments_is_still_logged_and_never_raises(
    error_log: io.StringIO, message: str, args: tuple[object, ...], expected: str
) -> None:
    logging.getLogger("core").warning(message, *args)

    assert expected in error_log.getvalue()
    assert "ana@exemplo.com" not in error_log.getvalue()


def test_arguments_given_as_a_dict_are_redacted(error_log: io.StringIO) -> None:
    logging.getLogger("core").warning("Conta de %(email)s", {"email": "ana@exemplo.com"})

    assert ": Conta de [e-mail]" in error_log.getvalue()


def test_chained_exceptions_logged_by_any_logger_are_redacted(error_log: io.StringIO) -> None:
    try:
        try:
            raise ValueError("ana@exemplo.com já existe")
        except ValueError as cause:
            raise RuntimeError("convite /invites/segredo/ falhou") from cause
    except RuntimeError:
        logging.getLogger("core.backup").exception("Falhou")

    log = error_log.getvalue()
    assert "ValueError: [e-mail] já existe" in log
    assert "RuntimeError: convite /invites/[convite]/ falhou" in log
    assert "ana@exemplo.com" not in log
    assert "segredo" not in log


def test_an_unformattable_traceback_is_replaced_not_leaked() -> None:
    record = logging.LogRecord(
        "core", logging.ERROR, __file__, 1, "erro", None, (RuntimeError, BrokenStr(), None)
    )

    redact_record(record)

    assert record.exc_text == "[traceback indisponível]"


def test_django_uses_the_redacting_logging_config(settings) -> None:
    assert settings.LOGGING_CONFIG == "core.logging.configure_logging"
    assert getattr(logging.getLogRecordFactory(), "redacts", False)


def test_stack_info_is_redacted() -> None:
    record = logging.LogRecord("core", logging.WARNING, __file__, 1, "aviso", None, None)
    record.stack_info = 'Stack:\n  File "views.py", line 9, in invite\n    load("/invites/abc/")'

    redact_record(record)

    assert record.stack_info.endswith('load("/invites/[convite]/")')


def test_the_record_factory_is_wrapped_only_once() -> None:
    factory = logging.getLogRecordFactory()

    install_redacting_record_factory()

    assert logging.getLogRecordFactory() is factory
