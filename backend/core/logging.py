"""Log formatting that keeps personal data and secrets out of the server's error log."""

import logging
import re

EMAIL = re.compile(r"[\w.+-]+@[\w-]+(\.[\w-]+)+")
INVITE_TOKEN = re.compile(r"(/invites/)[^/\s\"']+")


def redact(text: str) -> str:
    text = EMAIL.sub("[e-mail]", text)
    return INVITE_TOKEN.sub(r"\1[convite]", text)


class RedactingFormatter(logging.Formatter):
    """Formats the record (traceback included) and then removes e-mails and invite tokens."""

    def format(self, record: logging.LogRecord) -> str:
        return redact(super().format(record))
