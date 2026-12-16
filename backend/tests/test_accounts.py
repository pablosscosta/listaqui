import pytest
from django.db import IntegrityError

from accounts.models import User


@pytest.mark.django_db
def test_create_user_logs_in_by_lowercased_email_and_hashes_password() -> None:
    user = User.objects.create_user("Ana@Exemplo.com", "senha-forte-123", display_name="Ana")

    assert user.email == "ana@exemplo.com"
    assert user.check_password("senha-forte-123")
    assert user.password != "senha-forte-123"
    assert str(user) == "Ana"
    assert not user.is_staff


@pytest.mark.django_db
def test_create_user_requires_email() -> None:
    with pytest.raises(ValueError, match="e-mail"):
        User.objects.create_user("", "senha-forte-123", display_name="Ana")


@pytest.mark.django_db
def test_email_is_unique() -> None:
    User.objects.create_user("ana@exemplo.com", "senha-forte-123", display_name="Ana")

    with pytest.raises(IntegrityError):
        User.objects.create_user("ana@exemplo.com", "outra-senha-456", display_name="Outra")


@pytest.mark.django_db
def test_create_superuser_is_staff() -> None:
    admin = User.objects.create_superuser("admin@exemplo.com", "senha-forte-123", display_name="A")

    assert admin.is_staff
    assert admin.is_superuser
