import pytest
from django.db import IntegrityError, connection
from django.test.utils import CaptureQueriesContext
from rest_framework.test import APIClient

from accounts.models import User
from households.models import Household
from items.models import Item, name_key
from items.services import save_item, update_item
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


def add(api: APIClient, name: str, list_: str = "urgent", **extra: str):
    return api.post(ITEMS_URL, {"list": list_, "name": name, **extra}, format="json")


# Lists


def test_a_new_household_starts_with_both_lists_empty(ana: User) -> None:
    response = client_for(ana).get(ITEMS_URL)

    assert response.status_code == 200
    assert response.json() == {"count": 0, "next": None, "previous": None, "results": []}


def test_items_can_go_to_either_list_of_a_new_household(ana: User) -> None:
    api = client_for(ana)

    assert add(api, "Café", "urgent").status_code == 201
    assert add(api, "Arroz", "monthly").status_code == 201

    lists = {item["name"]: item["list"] for item in api.get(ITEMS_URL).json()["results"]}
    assert lists == {"Café": "urgent", "Arroz": "monthly"}


def test_members_of_the_same_household_see_the_same_items(ana: User, bia: User, cafe: Item) -> None:
    assert client_for(ana).get(ITEMS_URL).json() == client_for(bia).get(ITEMS_URL).json()


def test_items_come_newest_first_in_a_stable_order(ana: User) -> None:
    api = client_for(ana)
    for name in ("Arroz", "Feijão", "Café"):
        add(api, name)
    Item.objects.update(created_at=Item.objects.first().created_at)  # Same instant: id decides.

    names = [item["name"] for item in api.get(ITEMS_URL).json()["results"]]

    assert names == ["Café", "Feijão", "Arroz"]


def test_the_list_is_paginated(ana: User, monkeypatch: pytest.MonkeyPatch) -> None:
    # DRF reads PAGE_SIZE once, at import; the class attribute is what the view uses.
    monkeypatch.setattr("rest_framework.pagination.PageNumberPagination.page_size", 2)
    api = client_for(ana)
    for name in ("Arroz", "Feijão", "Café"):
        add(api, name)

    first_page = api.get(ITEMS_URL).json()

    assert first_page["count"] == 3
    assert len(first_page["results"]) == 2
    second_page = api.get(first_page["next"]).json()
    assert [item["name"] for item in second_page["results"]] == ["Arroz"]


def test_listing_does_not_grow_queries_with_the_number_of_items(ana: User, bia: User) -> None:
    api = client_for(ana)
    add(api, "Café")
    with CaptureQueriesContext(connection) as one_item:
        api.get(ITEMS_URL)
    add(api, "Arroz")
    add(client_for(bia), "Feijão")
    with CaptureQueriesContext(connection) as three_items:
        api.get(ITEMS_URL)

    assert len(three_items) == len(one_item)


# Adding


def test_adding_an_item_returns_it_pending_and_signed_by_its_author(ana: User) -> None:
    response = add(client_for(ana), "  Café  ", note="a de 500 g")

    assert response.status_code == 201
    body = response.json()
    assert body["name"] == "Café"
    assert body["note"] == "a de 500 g"
    assert body["status"] == "pending"
    assert body["claimed_by"] is None
    assert body["created_by"] == {"id": ana.pk, "display_name": "Ana"}


@pytest.mark.parametrize("name", ["", "   ", "x" * 61])
def test_an_invalid_name_is_rejected_in_the_field(ana: User, name: str) -> None:
    response = add(client_for(ana), name)

    assert response.status_code == 400
    assert list(response.json()["error"]["details"]) == ["name"]
    assert not Item.objects.exists()


def test_an_unknown_list_is_rejected(ana: User) -> None:
    response = add(client_for(ana), "Café", "weekly")

    assert response.status_code == 400
    assert list(response.json()["error"]["details"]) == ["list"]


def test_a_note_longer_than_200_characters_is_rejected(ana: User) -> None:
    response = add(client_for(ana), "Café", note="x" * 201)

    assert response.status_code == 400
    assert list(response.json()["error"]["details"]) == ["note"]


@pytest.mark.parametrize("name", ["Café", "café", " CAFÉ ", "cafe", "CAFE", "Cafè"])
def test_a_repeated_item_in_the_same_list_is_a_conflict(ana: User, cafe: Item, name: str) -> None:
    response = add(client_for(ana), name)

    assert response.status_code == 409
    assert response.json()["error"] == {
        "code": "CONFLICT",
        "message": "Café já está na lista.",
        "details": {},
    }
    assert Item.objects.count() == 1


def test_the_name_key_ignores_case_accents_and_outer_spaces() -> None:
    assert name_key("  Pão de Açúcar ") == name_key("pao de acucar") == "pao de acucar"


def test_the_same_name_is_allowed_in_the_other_list(ana: User, cafe: Item) -> None:
    assert add(client_for(ana), "Café", "monthly").status_code == 201


def test_the_same_name_is_allowed_in_another_household(caio: User, cafe: Item) -> None:
    assert add(client_for(caio), "Café").status_code == 201


def test_a_purchased_item_does_not_block_its_name(ana: User, cafe: Item) -> None:
    Item.objects.filter(pk=cafe.pk).update(status=Item.Status.PURCHASED)

    assert add(client_for(ana), "Café").status_code == 201


def test_the_server_decides_household_author_and_status(ana: User, bia: User, caio: User) -> None:
    response = add(
        client_for(ana),
        "Café",
        household=str(caio.household_id),
        status="purchased",
        created_by=str(bia.pk),
    )

    item = Item.objects.get(pk=response.json()["id"])
    assert (item.household_id, item.status, item.created_by_id) == (
        ana.household_id,
        "pending",
        ana.pk,
    )


def test_someone_without_a_household_has_no_items_and_cannot_add(db: None) -> None:
    homeless = member("dani@exemplo.com", "Dani", None)
    api = client_for(homeless)

    assert api.get(ITEMS_URL).json()["count"] == 0
    response = add(api, "Café")
    assert response.status_code == 409
    assert response.json()["error"]["message"] == "Crie ou entre numa casa para usar as listas."


def test_the_lists_require_login(db: None) -> None:
    assert APIClient().get(ITEMS_URL).status_code == 401


# Editing and moving


def test_editing_changes_name_and_note(bia: User, cafe: Item) -> None:
    response = client_for(bia).patch(
        item_url(cafe), {"name": "Café em pó", "note": "a de 500 g"}, format="json"
    )

    assert response.status_code == 200
    cafe.refresh_from_db()
    assert (cafe.name, cafe.note) == ("Café em pó", "a de 500 g")


def test_an_empty_note_clears_it(ana: User, cafe: Item) -> None:
    Item.objects.filter(pk=cafe.pk).update(note="a de 500 g")

    client_for(ana).patch(item_url(cafe), {"note": ""}, format="json")

    cafe.refresh_from_db()
    assert cafe.note == ""


@pytest.mark.parametrize("name", ["CAFÉ", "cafe"])
def test_fixing_case_or_accents_of_its_own_name_is_allowed(
    ana: User, cafe: Item, name: str
) -> None:
    response = client_for(ana).patch(item_url(cafe), {"name": name}, format="json")

    assert response.status_code == 200
    assert response.json()["name"] == name


def test_renaming_to_a_name_already_in_the_list_is_a_conflict(ana: User, cafe: Item) -> None:
    api = client_for(ana)
    arroz = add(api, "Arroz").json()

    response = api.patch(f"{ITEMS_URL}{arroz['id']}/", {"name": "café"}, format="json")

    assert response.status_code == 409
    assert response.json()["error"]["message"] == "Café já está na lista."
    assert Item.objects.get(pk=arroz["id"]).name == "Arroz"


def test_an_invalid_edit_is_rejected_in_the_field(ana: User, cafe: Item) -> None:
    response = client_for(ana).patch(item_url(cafe), {"name": " "}, format="json")

    assert response.status_code == 400
    assert list(response.json()["error"]["details"]) == ["name"]


@pytest.mark.parametrize(
    ("changes", "field"), [({"note": "x" * 201}, "note"), ({"list": "x"}, "list")]
)
def test_an_invalid_note_or_list_is_rejected_when_editing(
    ana: User, cafe: Item, changes: dict[str, str], field: str
) -> None:
    response = client_for(ana).patch(item_url(cafe), changes, format="json")

    assert response.status_code == 400
    assert list(response.json()["error"]["details"]) == [field]


def test_moving_changes_the_list(ana: User, cafe: Item) -> None:
    response = client_for(ana).patch(item_url(cafe), {"list": "monthly"}, format="json")

    assert response.status_code == 200
    cafe.refresh_from_db()
    assert cafe.list == "monthly"


def test_moving_to_a_list_that_already_has_the_name_is_a_conflict(ana: User, cafe: Item) -> None:
    api = client_for(ana)
    add(api, "café", "monthly")

    response = api.patch(item_url(cafe), {"list": "monthly"}, format="json")

    assert response.status_code == 409
    assert response.json()["error"]["message"] == "café já está na lista."
    cafe.refresh_from_db()
    assert cafe.list == "urgent"


def test_status_cannot_be_changed_by_editing(ana: User, cafe: Item) -> None:
    client_for(ana).patch(item_url(cafe), {"status": "purchased"}, format="json")

    cafe.refresh_from_db()
    assert cafe.status == "pending"


# Removing


def test_any_member_removes_an_item(bia: User, cafe: Item) -> None:
    response = client_for(bia).delete(item_url(cafe))

    assert response.status_code == 204
    assert not Item.objects.exists()


def test_an_item_already_removed_answers_not_found(ana: User, cafe: Item) -> None:
    api = client_for(ana)
    api.delete(item_url(cafe))

    for response in (
        api.delete(item_url(cafe)),
        api.patch(item_url(cafe), {"name": "Chá"}, format="json"),
    ):
        assert response.status_code == 404
        assert response.json()["error"]["message"] == GONE


# Isolation


def test_another_household_never_sees_the_items(caio: User, cafe: Item) -> None:
    assert client_for(caio).get(ITEMS_URL).json()["count"] == 0


@pytest.mark.parametrize("method", ["patch", "delete"])
def test_another_household_gets_not_found_and_the_item_stays(
    caio: User, cafe: Item, method: str
) -> None:
    response = getattr(client_for(caio), method)(
        item_url(cafe), {"name": "Chá", "list": "monthly"}, format="json"
    )

    assert response.status_code == 404
    assert response.json()["error"] == {"code": "NOT_FOUND", "message": GONE, "details": {}}
    cafe.refresh_from_db()
    assert (cafe.name, cafe.list) == ("Café", "urgent")


# Database rules


def test_the_database_rejects_a_repeated_name_ignoring_case_and_accents(cafe: Item) -> None:
    with pytest.raises(IntegrityError):
        Item.objects.create(household=cafe.household, list=cafe.list, name="CAFE")


def test_saving_only_the_name_also_updates_its_key(cafe: Item) -> None:
    cafe.name = "Chá"
    cafe.save(update_fields=["name"])

    cafe.refresh_from_db()
    assert cafe.name_key == "cha"


def test_the_database_rejects_a_claimed_item_without_a_buyer(cafe: Item) -> None:
    with pytest.raises(IntegrityError):
        Item.objects.filter(pk=cafe.pk).update(status=Item.Status.CLAIMED)


def test_the_database_rejects_a_pending_item_with_a_buyer(ana: User, cafe: Item) -> None:
    with pytest.raises(IntegrityError):
        Item.objects.filter(pk=cafe.pk).update(claimed_by=ana)


def test_a_race_past_the_duplicate_check_still_answers_conflict(
    ana: User, cafe: Item, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr("items.services.find_duplicate", lambda item: None)

    response = add(client_for(ana), "cafe")

    assert response.status_code == 409
    assert (
        response.json()["error"]["message"] == "cafe já está na lista."
    )  # The name sent: the stored one was not read.


def test_another_broken_rule_is_not_reported_as_a_duplicate(cafe: Item) -> None:
    cafe.status = Item.Status.CLAIMED  # Without claimed_by: breaks the CHECK, not the name rule.

    with pytest.raises(IntegrityError):
        save_item(cafe)


def test_editing_keeps_a_change_made_meanwhile_by_someone_else(ana: User, cafe: Item) -> None:
    Item.objects.filter(pk=cafe.pk).update(list=Item.List.MONTHLY)  # Bia moved it meanwhile.

    update_item(cafe, {"note": "a de 500 g"})  # Ana's copy still says "urgent".

    cafe.refresh_from_db()
    assert (cafe.list, cafe.note) == ("monthly", "a de 500 g")


def test_a_purchased_item_can_be_edited_next_to_a_pending_one_with_its_name(
    ana: User, cafe: Item
) -> None:
    Item.objects.filter(pk=cafe.pk).update(status=Item.Status.PURCHASED)
    add(client_for(ana), "Café")

    response = client_for(ana).patch(item_url(cafe), {"note": "a de 500 g"}, format="json")

    assert response.status_code == 200
