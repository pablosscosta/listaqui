"""One error format for every endpoint: {"error": {"code", "message", "details"}}."""

from typing import Any

from rest_framework import status
from rest_framework.exceptions import APIException, NotAuthenticated, ValidationError
from rest_framework.response import Response
from rest_framework.views import exception_handler

CODES_BY_STATUS = {
    status.HTTP_400_BAD_REQUEST: "VALIDATION_ERROR",
    status.HTTP_401_UNAUTHORIZED: "NOT_AUTHENTICATED",
    status.HTTP_403_FORBIDDEN: "PERMISSION_DENIED",
    status.HTTP_404_NOT_FOUND: "NOT_FOUND",
    status.HTTP_405_METHOD_NOT_ALLOWED: "METHOD_NOT_ALLOWED",
    status.HTTP_409_CONFLICT: "CONFLICT",
    status.HTTP_429_TOO_MANY_REQUESTS: "THROTTLED",
}

NOT_AUTHENTICATED_MESSAGE = "Entre na sua conta para continuar."


class Conflict(APIException):
    """The request is valid but clashes with the current state (409)."""

    status_code = status.HTTP_409_CONFLICT
    default_detail = "A ação não pôde ser concluída no estado atual."
    default_code = "conflict"


def api_exception_handler(exc: Exception, context: dict[str, Any]) -> Response | None:
    response = exception_handler(exc, context)
    if response is None:
        return None  # Unexpected error: Django returns a generic 500 without internal details.

    if isinstance(exc, ValidationError):
        message = "Confira os dados enviados."
        details = response.data
    elif isinstance(exc, NotAuthenticated):
        message = NOT_AUTHENTICATED_MESSAGE
        details = {}
    else:
        detail = exc.detail if isinstance(exc, APIException) else response.data
        message = str(detail)
        details = {}

    code = CODES_BY_STATUS.get(response.status_code, "ERROR")
    response.data = {"error": {"code": code, "message": message, "details": details}}
    return response
