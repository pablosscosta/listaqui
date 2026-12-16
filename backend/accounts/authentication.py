from django.contrib.auth.base_user import AbstractBaseUser
from rest_framework import authentication
from rest_framework.exceptions import PermissionDenied
from rest_framework.request import Request

CSRF_FAILED_MESSAGE = "Recarregue a página e tente de novo."


class SessionAuthentication(authentication.SessionAuthentication):
    """Django session auth that answers 401 (not 403) without login and checks CSRF always.

    DRF only checks CSRF for logged-in users; here anonymous writes (login, sign-up) are
    checked too, so a third-party site cannot log someone into an account it controls.
    """

    def authenticate(self, request: Request) -> tuple[AbstractBaseUser, None] | None:
        self.enforce_csrf(request)
        user = getattr(request._request, "user", None)
        if not user or not user.is_active:
            return None
        return (user, None)

    def authenticate_header(self, request: Request) -> str:
        # Any value works: its presence is what makes DRF answer 401 instead of 403.
        return "Session"

    def enforce_csrf(self, request: Request) -> None:
        try:
            super().enforce_csrf(request)
        except PermissionDenied as exc:
            raise PermissionDenied(CSRF_FAILED_MESSAGE) from exc
