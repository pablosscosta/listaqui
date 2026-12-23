"""Logging that keeps personal data and secrets out of the server's error log.

On PythonAnywhere, the error log is written by a handler that PythonAnywhere adds to the root
logger after Django configures logging, with its own format (issue #36). A formatter of the app
would never run there, so the redaction happens when each record is created: any handler, the app's
or the host's, receives the message and the traceback already redacted.
"""

import logging
import logging.config
import re
import traceback
from typing import Any

EMAIL = re.compile(r"[\w.+-]+@[\w-]+(\.[\w-]+)+")
INVITE_TOKEN = re.compile(r"(/invites/)[^/\s\"']+")


def redact(text: str) -> str:
    text = EMAIL.sub("[e-mail]", text)
    return INVITE_TOKEN.sub(r"\1[convite]", text)


def redact_record(record: logging.LogRecord) -> logging.LogRecord:
    """Replaces the message, traceback and stack of the record with redacted text.

    Runs when the record is created, before the logging module's own error handling, so nothing
    here may raise: a broken log call must still be logged and never break the request that made
    it. Handlers that read record.exc_info or record.request themselves (the AdminEmailHandler of
    ADMINS, for instance) are not covered; the app configures none.
    """
    record.msg = redact(message_of(record))
    record.args = None
    if record.exc_info and record.exc_info[0] is not None:
        record.exc_text = redact(traceback_of(record))
    if record.stack_info:
        record.stack_info = redact(record.stack_info)
    return record


def message_of(record: logging.LogRecord) -> str:
    try:
        return record.getMessage()
    except Exception:
        pass  # wrong arguments for the message: logged below with the raw message and arguments
    try:
        return f"{record.msg} {record.args!r}"
    except Exception:
        return "[mensagem de log ilegível]"


def traceback_of(record: logging.LogRecord) -> str:
    try:
        return "".join(traceback.format_exception(*record.exc_info)).rstrip()
    except Exception:
        # exc_text must still be set: otherwise the handler would format exc_info unredacted.
        return "[traceback indisponível]"


def install_redacting_record_factory() -> None:
    """Wraps the current record factory once; calling it again changes nothing."""
    current = logging.getLogRecordFactory()
    if getattr(current, "redacts", False):
        return

    def factory(*args: Any, **kwargs: Any) -> logging.LogRecord:
        return redact_record(current(*args, **kwargs))

    factory.redacts = True  # type: ignore[attr-defined]
    logging.setLogRecordFactory(factory)


def configure_logging(config: dict[str, Any]) -> None:
    """Django's LOGGING_CONFIG: redacts every record, then applies settings.LOGGING."""
    install_redacting_record_factory()
    logging.config.dictConfig(config)
