from collections.abc import Iterator

import pytest
from django.core.cache import cache
from rest_framework.test import APIClient

from accounts.models import User

PASSWORD = "feijao-com-arroz-42"


@pytest.fixture(autouse=True)
def clear_throttle_counters() -> Iterator[None]:
    """The login limit counts attempts in the cache; each test starts from zero."""
    cache.clear()
    yield
    cache.clear()


@pytest.fixture
def api() -> APIClient:
    return APIClient()


@pytest.fixture
def ana(db: None) -> User:
    return User.objects.create_user("ana@exemplo.com", PASSWORD, display_name="Ana")
