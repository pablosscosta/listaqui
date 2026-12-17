"""Two members of one household (Ana and Bia), someone from another (Caio) and one item."""

import pytest

from accounts.models import User
from households.models import Household
from items.models import Item
from tests.items.helpers import member


@pytest.fixture
def flores(db: None) -> Household:
    return Household.objects.create(name="Casa das Flores")


@pytest.fixture
def ana(flores: Household) -> User:
    return member("ana@exemplo.com", "Ana", flores)


@pytest.fixture
def bia(flores: Household) -> User:
    return member("bia@exemplo.com", "Bia", flores)


@pytest.fixture
def caio(db: None) -> User:
    """Lives in another household, which must never see Ana's items."""
    return member("caio@exemplo.com", "Caio", Household.objects.create(name="Outra Casa"))


@pytest.fixture
def cafe(ana: User) -> Item:
    return Item.objects.create(
        household=ana.household, list=Item.List.URGENT, name="Café", created_by=ana
    )
