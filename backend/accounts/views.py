from django.contrib.auth import login, logout
from django.db import IntegrityError, transaction
from django.utils.decorators import method_decorator
from django.views.decorators.csrf import ensure_csrf_cookie
from rest_framework import status
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import AllowAny, BasePermission, IsAuthenticated
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.throttling import BaseThrottle
from rest_framework.views import APIView

from accounts.serializers import (
    EMAIL_TAKEN_MESSAGE,
    LoginSerializer,
    SignUpSerializer,
    UserSerializer,
)
from core.throttling import FriendlyThrottleMixin, PerIpRateThrottle


class CredentialsRateThrottle(PerIpRateThrottle):
    """Counts attempts that send a password (login and sign-up)."""

    scope = "credentials"


@method_decorator(ensure_csrf_cookie, name="dispatch")
class SessionView(FriendlyThrottleMixin, APIView):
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


class UserCreateView(FriendlyThrottleMixin, APIView):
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
