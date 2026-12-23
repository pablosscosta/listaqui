"""Middleware of the whole app."""

import time
from collections.abc import Callable

from django.conf import settings
from django.http import HttpRequest, HttpResponse

from core.backup import backup_if_due

# How often each process looks at the backups folder; the copy itself is daily.
CHECK_INTERVAL_SECONDS = 600


class DailyBackupMiddleware:
    """Makes the daily database copy after a response, when one is due (ADR 0016).

    The free PythonAnywhere plan has no scheduled tasks, and the app polls the API every 10 s while
    open, so a request arrives soon after the copy is due on any day someone uses the app.
    """

    def __init__(self, get_response: Callable[[HttpRequest], HttpResponse]) -> None:
        self.get_response = get_response
        self.next_check = 0.0

    def __call__(self, request: HttpRequest) -> HttpResponse:
        response = self.get_response(request)
        if settings.DAILY_BACKUP_ENABLED and time.monotonic() >= self.next_check:
            self.next_check = time.monotonic() + CHECK_INTERVAL_SECONDS
            backup_if_due()
        return response
