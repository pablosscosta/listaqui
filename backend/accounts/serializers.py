from typing import Any

from django.contrib.auth import authenticate, password_validation
from django.core.exceptions import ValidationError as DjangoValidationError
from rest_framework import serializers

from accounts.models import User
from households.serializers import HouseholdSummarySerializer

# Caps the work of hashing a password sent by anyone (PBKDF2 runs over the whole value).
PASSWORD_MAX_LENGTH = 128
INVALID_CREDENTIALS_MESSAGE = "E-mail ou senha incorretos."
EMAIL_TAKEN_MESSAGE = "Já existe uma conta com este e-mail."
WRONG_PASSWORD_MESSAGE = "Senha incorreta."
PASSWORD_REQUIRED_MESSAGE = "Digite sua senha."


class UserSerializer(serializers.ModelSerializer):
    household = HouseholdSummarySerializer(read_only=True, allow_null=True)

    class Meta:
        model = User
        fields = ("id", "email", "display_name", "household")
        read_only_fields = fields


class SignUpSerializer(serializers.ModelSerializer):
    password = serializers.CharField(
        write_only=True, trim_whitespace=False, max_length=PASSWORD_MAX_LENGTH
    )

    class Meta:
        model = User
        fields = ("display_name", "email", "password")
        # The model's unique validator is replaced by validate_email (case-insensitive).
        extra_kwargs = {"email": {"validators": []}}

    def validate_email(self, value: str) -> str:
        email = value.lower()
        if User.objects.filter(email=email).exists():
            raise serializers.ValidationError(EMAIL_TAKEN_MESSAGE)
        return email

    def validate(self, attrs: dict[str, Any]) -> dict[str, Any]:
        candidate = User(email=attrs["email"], display_name=attrs["display_name"])
        try:
            password_validation.validate_password(attrs["password"], user=candidate)
        except DjangoValidationError as exc:
            raise serializers.ValidationError({"password": list(exc.messages)}) from exc
        return attrs

    def create(self, validated_data: dict[str, Any]) -> User:
        return User.objects.create_user(**validated_data)


class LoginSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(trim_whitespace=False, max_length=PASSWORD_MAX_LENGTH)

    def validate(self, attrs: dict[str, Any]) -> dict[str, Any]:
        # Same message for unknown e-mail, wrong password and inactive account:
        # the login must not reveal which e-mails have an account.
        user = authenticate(
            self.context["request"], email=attrs["email"].lower(), password=attrs["password"]
        )
        if user is None:
            raise serializers.ValidationError(INVALID_CREDENTIALS_MESSAGE)
        attrs["user"] = user
        return attrs


class AccountDeletionSerializer(serializers.Serializer):
    """Deleting the account asks for the password, so a session left open is not enough."""

    password = serializers.CharField(
        trim_whitespace=False,
        max_length=PASSWORD_MAX_LENGTH,
        error_messages={
            "blank": PASSWORD_REQUIRED_MESSAGE,
            "null": PASSWORD_REQUIRED_MESSAGE,
            "required": PASSWORD_REQUIRED_MESSAGE,
        },
    )

    def validate_password(self, value: str) -> str:
        if not self.context["user"].check_password(value):
            raise serializers.ValidationError(WRONG_PASSWORD_MESSAGE)
        return value
