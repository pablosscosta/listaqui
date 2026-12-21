"""Leaving the household and deleting the account (spec 0008)."""

import pytest
from django.core.cache import cache
from rest_framework.exceptions import NotFound
from rest_framework.test import APIClient

from accounts.models import User
from households.models import Household
from households.services import join_household, leave_household
from items.models import Item
from tests.conftest import PASSWORD
from tests.items.helpers import client_for, item_url, member

ME_URL = "/api/users/me/"


def membership_url(household: Household) -> str:
    return f"/api/households/{household.pk}/members/me/"


def leave(user: User, household: Household):
    return client_for(user).delete(membership_url(household))


def delete_account(api: APIClient, password: str = PASSWORD):
    return api.delete(ME_URL, {"password": password}, format="json")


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
    return member("caio@exemplo.com", "Caio", Household.objects.create(name="Outra Casa"))


def new_item(household: Household, name: str, **fields: object) -> Item:
    return Item.objects.create(household=household, list=Item.List.URGENT, name=name, **fields)


# Leaving the household


def test_a_member_leaves_and_loses_access_to_the_household(
    ana: User, bia: User, flores: Household
) -> None:
    cafe = new_item(flores, "Café", created_by=bia)

    response = leave(ana, flores)

    assert response.status_code == 204
    ana.refresh_from_db()
    assert ana.household is None
    api = client_for(ana)
    assert api.get(f"/api/households/{flores.pk}/").status_code == 404
    assert api.patch(item_url(cafe), {"note": "x"}, format="json").status_code == 404
    assert api.get("/api/items/?list=urgent").json()["results"] == []
    assert api.get("/api/session/").json()["household"] is None


def test_the_others_stop_seeing_who_left(ana: User, bia: User, flores: Household) -> None:
    leave(ana, flores)

    members = client_for(bia).get(f"/api/households/{flores.pk}/").json()["members"]

    assert members == [{"id": bia.pk, "display_name": "Bia"}]


def test_claimed_items_go_back_to_pending_and_others_lose_the_name(
    ana: User, bia: User, flores: Household
) -> None:
    claimed = new_item(flores, "Café", status=Item.Status.CLAIMED, claimed_by=ana)
    bought = new_item(flores, "Pão", status=Item.Status.PURCHASED, claimed_by=ana)
    added = new_item(flores, "Leite", created_by=ana)
    bias = new_item(flores, "Arroz", status=Item.Status.CLAIMED, claimed_by=bia, created_by=bia)

    leave(ana, flores)

    claimed.refresh_from_db()
    bought.refresh_from_db()
    added.refresh_from_db()
    bias.refresh_from_db()
    assert (claimed.status, claimed.claimed_by) == (Item.Status.PENDING, None)
    assert (bought.status, bought.claimed_by) == (Item.Status.PURCHASED, None)
    assert added.created_by is None
    assert (bias.status, bias.claimed_by, bias.created_by) == (Item.Status.CLAIMED, bia, bia)


def test_the_last_member_out_deletes_the_household_and_its_items(
    ana: User, flores: Household
) -> None:
    new_item(flores, "Café", status=Item.Status.CLAIMED, claimed_by=ana)

    assert leave(ana, flores).status_code == 204

    assert not Household.objects.filter(pk=flores.pk).exists()
    assert not Item.objects.exists()


def test_the_household_stays_while_someone_is_in_it(
    ana: User, bia: User, flores: Household
) -> None:
    new_item(flores, "Café")

    leave(ana, flores)

    assert Household.objects.filter(pk=flores.pk).exists()
    assert Item.objects.count() == 1


def test_leaving_someone_elses_household_answers_404(
    ana: User, caio: User, flores: Household
) -> None:
    response = leave(caio, flores)

    assert response.status_code == 404
    assert response.json()["error"]["code"] == "NOT_FOUND"
    caio.refresh_from_db()
    assert caio.household is not None
    assert flores.members.count() == 1


def test_leaving_twice_answers_404_the_second_time(ana: User, bia: User, flores: Household) -> None:
    api = client_for(ana)
    assert api.delete(membership_url(flores)).status_code == 204

    assert api.delete(membership_url(flores)).status_code == 404


def test_leaving_without_login_answers_401(flores: Household) -> None:
    response = APIClient().delete(membership_url(flores))

    assert response.status_code == 401
    assert response.json()["error"]["code"] == "NOT_AUTHENTICATED"


def test_leaving_counts_in_the_writes_limit(ana: User, bia: User, flores: Household) -> None:
    api = client_for(ana)
    for _ in range(60):
        api.post("/api/households/", {"name": ""}, format="json")

    response = api.delete(membership_url(flores))

    assert response.status_code == 429
    assert response.json()["error"]["code"] == "THROTTLED"


# Deleting the account


def test_deleting_the_account_removes_the_person_and_ends_the_session(
    ana: User, bia: User, flores: Household
) -> None:
    api = APIClient()
    api.login(email="ana@exemplo.com", password=PASSWORD)

    response = delete_account(api)

    assert response.status_code == 204
    assert not User.objects.filter(pk=ana.pk).exists()
    assert not User.objects.filter(email="ana@exemplo.com").exists()
    assert api.get("/api/session/").status_code == 401
    members = client_for(bia).get(f"/api/households/{flores.pk}/").json()["members"]
    assert members == [{"id": bia.pk, "display_name": "Bia"}]


def test_other_sessions_of_a_deleted_account_stop_working(ana: User) -> None:
    other_device = APIClient()
    other_device.login(email="ana@exemplo.com", password=PASSWORD)

    delete_account(client_for(ana))

    assert other_device.get("/api/session/").status_code == 401


def test_deleting_the_account_releases_claimed_items(
    ana: User, bia: User, flores: Household
) -> None:
    claimed = new_item(flores, "Café", status=Item.Status.CLAIMED, claimed_by=ana, created_by=ana)

    delete_account(client_for(ana))

    claimed.refresh_from_db()
    assert (claimed.status, claimed.claimed_by, claimed.created_by) == (
        Item.Status.PENDING,
        None,
        None,
    )


def test_the_last_member_deleting_the_account_deletes_the_household(
    ana: User, flores: Household
) -> None:
    new_item(flores, "Café")

    delete_account(client_for(ana))

    assert not Household.objects.exists()
    assert not Item.objects.exists()


def test_deleting_from_the_admin_also_deletes_the_empty_household(
    ana: User, flores: Household
) -> None:
    new_item(flores, "Café", status=Item.Status.CLAIMED, claimed_by=ana)

    ana.delete()

    assert not Household.objects.exists()


def test_an_account_without_household_can_be_deleted(db: None) -> None:
    loner = member("davi@exemplo.com", "Davi", None)

    assert delete_account(client_for(loner)).status_code == 204
    assert not User.objects.exists()


@pytest.mark.parametrize(
    ("password", "message"),
    [("senha-errada", "Senha incorreta."), ("", "Digite sua senha.")],
)
def test_a_wrong_or_empty_password_changes_nothing(
    ana: User, flores: Household, password: str, message: str
) -> None:
    response = delete_account(client_for(ana), password)

    assert response.status_code == 400
    error = response.json()["error"]
    assert error["code"] == "VALIDATION_ERROR"
    assert error["details"] == {"password": [message]}
    assert User.objects.filter(pk=ana.pk, household=flores).exists()


def test_deleting_without_login_answers_401(db: None) -> None:
    response = delete_account(APIClient())

    assert response.status_code == 401
    assert response.json()["error"]["code"] == "NOT_AUTHENTICATED"


def test_password_attempts_share_the_credentials_limit(ana: User) -> None:
    cache.clear()
    api = client_for(ana)
    for _ in range(10):
        assert delete_account(api, "senha-errada").status_code == 400

    response = delete_account(api)

    assert response.status_code == 429
    assert User.objects.filter(pk=ana.pk).exists()


def test_a_second_leave_from_a_stale_session_changes_nothing(
    ana: User, bia: User, flores: Household
) -> None:
    stale = User.objects.get(pk=ana.pk)  # Read before the first leave, as a parallel request.
    leave(ana, flores)
    new_item(flores, "Café", status=Item.Status.CLAIMED, claimed_by=bia)

    leave_household(stale)

    assert stale.household is None
    assert flores.members.get() == bia
    assert Item.objects.get().claimed_by == bia


def test_deleting_someone_whose_household_was_cleared_in_the_admin_releases_claims(
    ana: User, bia: User, flores: Household
) -> None:
    claimed = new_item(flores, "Café", status=Item.Status.CLAIMED, claimed_by=bia)
    User.objects.filter(pk=bia.pk).update(household=None)  # As the admin form would.
    bia.refresh_from_db()

    bia.delete()

    claimed.refresh_from_db()
    assert (claimed.status, claimed.claimed_by) == (Item.Status.PENDING, None)


@pytest.mark.django_db(transaction=True)
def test_joining_a_household_deleted_after_reading_the_invite_answers_404() -> None:
    # Real commits: the foreign key is only checked when the transaction commits.
    flores = Household.objects.create(name="Casa das Flores")
    token = flores.invite_token
    davi = member("davi@exemplo.com", "Davi", None)
    stale = Household.objects.get(pk=flores.pk)
    flores.delete()  # The last member left in between.

    with pytest.raises(NotFound):
        join_household(davi, stale)

    davi.refresh_from_db()
    assert davi.household is None
    response = client_for(davi).post(f"/api/invites/{token}/members/")
    assert response.status_code == 404
