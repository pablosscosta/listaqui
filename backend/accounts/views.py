import math

from django.contrib.auth import login, logout
from django.db import IntegrityError, transaction
from django.utils.decorators import method_decorator
from django.views.decorators.csrf import ensure_csrf_cookie
from rest_framework import status
from rest_framework.exceptions import Throttled, ValidationError
from rest_framework.permissions import AllowAny, BasePermission, IsAuthenticated
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.throttling import BaseThrottle, SimpleRateThrottle
from rest_framework.views import APIView

from accounts.serializers import (
    EMAIL_TAKEN_MESSAGE,
    LoginSerializer,
    SignUpSerializer,
    UserSerializer,
)

THROTTLED_MESSAGE = "Muitas tentativas. Espere um minuto e tente de novo."


class CredentialsRateThrottle(SimpleRateThrottle):
    """Counts attempts that send a password (login and sign-up) per IP, logged in or not."""

    scope = "credentials"

    def get_cache_key(self, request: Request, view: APIView) -> str:
        return self.cache_format % {"scope": self.scope, "ident": self.get_ident(request)}


class CredentialThrottleMixin:
    def throttled(self, request: Request, wait: float | None) -> None:
        exc = Throttled(detail=THROTTLED_MESSAGE)  # Without DRF's "available in N s" suffix.
        exc.wait = math.ceil(wait) if wait is not None else None  # Keeps Retry-After.
        raise exc


@method_decorator(ensure_csrf_cookie, name="dispatch")
class SessionView(CredentialThrottleMixin, APIView):
    """The logged-in session: read it (who am I), create it (login) or delete it (logout)."""

    def get_permissions(self) -> list[BasePermission]:
        if self.request.method == "POST":
            return [AllowAny()]
        return [IsAuthenticated()]

    def get_throttles(self) -> list[BaseThrottle]:
        if self.request.method == "POST":
            return [CredentialsRateThrottle()]
        return []

    def get(self, request: Request) -> Response:
        return Response(UserSerializer(request.user).data)

    def post(self, request: Request) -> Response:
        serializer = LoginSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        user = serializer.validated_data["user"]
        login(request, user)
        return Response(UserSerializer(user).data)

    def delete(self, request: Request) -> Response:
        logout(request)
        return Response(status=status.HTTP_204_NO_CONTENT)


class UserCreateView(CredentialThrottleMixin, APIView):
    """Sign-up: creates the account and starts the session right away."""

    permission_classes = [AllowAny]
    throttle_classes = [CredentialsRateThrottle]

    def post(self, request: Request) -> Response:
        serializer = SignUpSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            with transaction.atomic():
                user = serializer.save()
        except IntegrityError as exc:  # Same e-mail signed up between validation and insert.
            raise ValidationError({"email": [EMAIL_TAKEN_MESSAGE]}) from exc
        login(request, user)
        return Response(UserSerializer(user).data, status=status.HTTP_201_CREATED)
