"""Requests and people shared by the item tests."""

from rest_framework.test import APIClient

from accounts.models import User
from households.models import Household
from items.models import Item
from tests.conftest import PASSWORD

ITEMS_URL = "/api/items/"
GONE = "Este item não está mais na lista."


def item_url(item: Item) -> str:
    return f"/api/items/{item.pk}/"


def client_for(user: User) -> APIClient:
    api = APIClient()
    api.force_login(user)
    return api


def member(email: str, name: str, household: Household | None) -> User:
    return User.objects.create_user(email, PASSWORD, display_name=name, household=household)


def add(api: APIClient, name: str, list_: str = "urgent", **extra: str):
    return api.post(ITEMS_URL, {"list": list_, "name": name, **extra}, format="json")
