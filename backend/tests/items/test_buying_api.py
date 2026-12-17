"""Eu compro, Desistir, Comprei and Limpar comprados (spec 0004, ADR 0005)."""

import pytest
from rest_framework.test import APIClient

from accounts.models import User
from items.buying import buyer_name
from items.models import Item
from tests.items.helpers import GONE, ITEMS_URL, add, client_for, item_url, member

PURCHASED_URL = "/api/items/purchased/"
ACTIONS = {
    "claim": ("put", "claim"),
    "unclaim": ("delete", "claim"),
    "purchase": ("put", "purchase"),
}


def action_request(api: APIClient, item: Item, action: str):
    method, resource = ACTIONS[action]
    return getattr(api, method)(f"{item_url(item)}{resource}/")


def act(user: User, item: Item, action: str):
    return action_request(client_for(user), item, action)


def clear(user: User, list_name: str):
    return client_for(user).delete(f"{PURCHASED_URL}?list={list_name}")


def claimed_by(item: Item, user: User) -> Item:
    Item.objects.filter(pk=item.pk).update(status=Item.Status.CLAIMED, claimed_by=user)
    item.refresh_from_db()
    return item


def purchased_by(item: Item, user: User) -> Item:
    Item.objects.filter(pk=item.pk).update(status=Item.Status.PURCHASED, claimed_by=user)
    item.refresh_from_db()
    return item


def error_message(response) -> str:
    return response.json()["error"]["message"]


# Eu compro


def test_claiming_a_pending_item_shows_who_will_buy_it(ana: User, bia: User, cafe: Item) -> None:
    response = act(bia, cafe, "claim")

    assert response.status_code == 200
    assert response.json()["status"] == "claimed"
    assert response.json()["claimed_by"] == {"id": bia.pk, "display_name": "Bia"}
    seen_by_ana = client_for(ana).get(ITEMS_URL).json()["results"][0]
    assert seen_by_ana["claimed_by"]["display_name"] == "Bia"


def test_claiming_updates_the_change_date(bia: User, cafe: Item) -> None:
    before = cafe.updated_at

    act(bia, cafe, "claim")

    cafe.refresh_from_db()
    assert cafe.updated_at > before


def test_two_claims_on_the_same_item_the_second_gets_conflict(
    ana: User, bia: User, cafe: Item
) -> None:
    first = act(ana, cafe, "claim")
    second = act(bia, cafe, "claim")

    assert first.status_code == 200
    assert second.status_code == 409
    assert second.json()["error"] == {
        "code": "CONFLICT",
        "message": "Ana já ficou com esse item.",
        "details": {},
    }
    cafe.refresh_from_db()
    assert cafe.claimed_by == ana


def test_claiming_again_your_own_item_is_not_an_error(ana: User, cafe: Item) -> None:
    claimed_by(cafe, ana)

    response = act(ana, cafe, "claim")

    assert response.status_code == 200
    assert response.json()["claimed_by"]["display_name"] == "Ana"


def test_claiming_a_purchased_item_is_a_conflict(ana: User, bia: User, cafe: Item) -> None:
    purchased_by(cafe, ana)

    response = act(bia, cafe, "claim")

    assert response.status_code == 409
    assert error_message(response) == "Esse item já foi comprado."


def test_deleting_an_account_puts_what_it_would_buy_back_to_pending(
    ana: User, bia: User, cafe: Item
) -> None:
    claimed_by(cafe, ana)

    ana.delete()  # Without the release, SET_NULL would break the CHECK.

    cafe.refresh_from_db()
    assert (cafe.status, cafe.claimed_by) == ("pending", None)
    assert act(bia, cafe, "claim").status_code == 200


def test_a_purchase_by_a_deleted_account_names_someone_else(
    ana: User, bia: User, cafe: Item
) -> None:
    claimed_by(cafe, ana)
    Item.objects.filter(pk=cafe.pk).update(status=Item.Status.PURCHASED)
    ana.delete()

    response = act(bia, cafe, "purchase")

    assert response.status_code == 409
    assert error_message(response) == "Esse item já foi comprado."
    cafe.refresh_from_db()
    assert buyer_name(cafe) == "Outra pessoa"


# Desistir


def test_whoever_claimed_can_give_up(ana: User, cafe: Item) -> None:
    claimed_by(cafe, ana)

    response = act(ana, cafe, "unclaim")

    assert response.status_code == 200
    assert (response.json()["status"], response.json()["claimed_by"]) == ("pending", None)


def test_only_whoever_claimed_can_give_up(ana: User, bia: User, cafe: Item) -> None:
    claimed_by(cafe, ana)

    response = act(bia, cafe, "unclaim")

    assert response.status_code == 409
    assert error_message(response) == "Só Ana pode desistir desse item."
    cafe.refresh_from_db()
    assert (cafe.status, cafe.claimed_by) == ("claimed", ana)


@pytest.mark.parametrize(
    ("status", "message"),
    [("pending", "Ninguém ficou com esse item."), ("purchased", "Esse item já foi comprado.")],
)
def test_giving_up_needs_a_claimed_item(ana: User, cafe: Item, status: str, message: str) -> None:
    if status == "purchased":
        purchased_by(cafe, ana)

    response = act(ana, cafe, "unclaim")

    assert response.status_code == 409
    assert error_message(response) == message


# Comprei


def test_whoever_claimed_marks_it_purchased_and_stays_as_the_buyer(ana: User, cafe: Item) -> None:
    claimed_by(cafe, ana)

    response = act(ana, cafe, "purchase")

    assert response.status_code == 200
    assert response.json()["status"] == "purchased"
    assert response.json()["claimed_by"]["display_name"] == "Ana"


def test_only_whoever_claimed_marks_it_purchased(ana: User, bia: User, cafe: Item) -> None:
    claimed_by(cafe, ana)

    response = act(bia, cafe, "purchase")

    assert response.status_code == 409
    assert error_message(response) == "Só Ana pode marcar esse item como comprado."
    cafe.refresh_from_db()
    assert cafe.status == "claimed"


def test_a_pending_item_must_be_claimed_before_purchase(ana: User, cafe: Item) -> None:
    response = act(ana, cafe, "purchase")

    assert response.status_code == 409
    assert error_message(response) == "Toque em Eu compro antes."


def test_marking_your_purchase_again_is_not_an_error(ana: User, cafe: Item) -> None:
    purchased_by(cafe, ana)

    assert act(ana, cafe, "purchase").status_code == 200


def test_someone_else_purchase_cannot_be_marked_again(ana: User, bia: User, cafe: Item) -> None:
    purchased_by(cafe, ana)

    response = act(bia, cafe, "purchase")

    assert response.status_code == 409
    assert error_message(response) == "Esse item já foi comprado."


def test_the_same_name_can_be_added_again_after_purchase(ana: User, cafe: Item) -> None:
    purchased_by(cafe, ana)

    assert add(client_for(ana), "Café").status_code == 201


# A state that changed between the failed UPDATE and the read that explains it


@pytest.mark.parametrize("action", ["claim", "unclaim", "purchase"])
def test_a_change_in_between_asks_to_check_the_list(
    ana: User, cafe: Item, action: str, monkeypatch: pytest.MonkeyPatch
) -> None:
    """The UPDATE missed, then someone else put the item back in the state it needed."""
    monkeypatch.setattr("items.buying.change_status", lambda *args, **kwargs: False)
    if action != "claim":
        claimed_by(cafe, ana)

    response = act(ana, cafe, action)

    assert response.status_code == 409
    assert error_message(response) == "Esse item acabou de mudar. Confira a lista."


# Limpar comprados


def test_clearing_removes_only_the_purchased_items_of_that_list(ana: User, cafe: Item) -> None:
    leite = Item.objects.create(household=ana.household, list="urgent", name="Leite")
    arroz = Item.objects.create(household=ana.household, list="monthly", name="Arroz")
    pao = Item.objects.create(household=ana.household, list="urgent", name="Pão")
    purchased_by(cafe, ana)
    purchased_by(leite, ana)
    purchased_by(arroz, ana)
    claimed_by(pao, ana)

    response = clear(ana, "urgent")

    assert response.status_code == 200
    assert response.json() == {"removed": 2}
    assert set(Item.objects.values_list("name", flat=True)) == {"Arroz", "Pão"}


def test_clearing_without_purchased_items_removes_nothing(ana: User, cafe: Item) -> None:
    response = clear(ana, "urgent")

    assert response.json() == {"removed": 0}
    assert Item.objects.count() == 1


def test_clearing_needs_a_valid_list(ana: User) -> None:
    response = clear(ana, "pantry")

    assert response.status_code == 400
    assert list(response.json()["error"]["details"]) == ["list"]


def test_clearing_never_touches_another_household(ana: User, caio: User, cafe: Item) -> None:
    purchased_by(cafe, ana)

    response = clear(caio, "urgent")

    assert response.json() == {"removed": 0}
    assert Item.objects.filter(pk=cafe.pk).exists()


def test_clearing_without_a_household_removes_nothing(db: None) -> None:
    homeless = member("sem@exemplo.com", "Sem Casa", None)

    response = clear(homeless, "urgent")

    assert response.json() == {"removed": 0}


# Isolation and login


@pytest.mark.parametrize("action", ["claim", "unclaim", "purchase"])
def test_another_household_gets_not_found_and_the_item_stays(
    ana: User, caio: User, cafe: Item, action: str
) -> None:
    claimed_by(cafe, ana)

    response = act(caio, cafe, action)

    assert response.status_code == 404
    assert response.json()["error"] == {"code": "NOT_FOUND", "message": GONE, "details": {}}
    cafe.refresh_from_db()
    assert (cafe.status, cafe.claimed_by) == ("claimed", ana)


def test_someone_without_a_household_gets_not_found(cafe: Item) -> None:
    homeless = member("sem@exemplo.com", "Sem Casa", None)

    assert act(homeless, cafe, "claim").status_code == 404


@pytest.mark.parametrize("action", ["claim", "unclaim", "purchase"])
def test_the_actions_need_login(cafe: Item, action: str) -> None:
    response = action_request(APIClient(), cafe, action)

    assert response.status_code == 401
    assert response.json()["error"]["code"] == "NOT_AUTHENTICATED"


def test_clearing_needs_login(db: None) -> None:
    response = APIClient().delete(f"{PURCHASED_URL}?list=urgent")

    assert response.status_code == 401
