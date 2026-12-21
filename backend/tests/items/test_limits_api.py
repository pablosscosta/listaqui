"""Limits that keep one person or household from filling the free plan's disk (spec 0007)."""

from accounts.models import User
from items.models import Item
from items.services import MAX_ITEMS_PER_HOUSEHOLD
from tests.items.helpers import ITEMS_URL, add, client_for, item_url

THROTTLED = {
    "code": "THROTTLED",
    "message": "Muitas tentativas. Espere um minuto e tente de novo.",
    "details": {},
}
LIMIT_MESSAGE = "A casa chegou ao limite de 500 itens. Limpe os comprados para liberar espaço."


def fill(user: User, count: int, status: str = Item.Status.PENDING) -> None:
    Item.objects.bulk_create(
        Item(
            household_id=user.household_id,
            list=Item.List.MONTHLY,
            name=f"Item {n}",
            name_key=f"item {n}",
            status=status,
            created_by=user,
        )
        for n in range(count)
    )


# Changes per person


def test_the_61st_change_in_a_minute_is_refused(ana: User) -> None:
    api = client_for(ana)
    for n in range(60):
        assert add(api, f"Item {n}").status_code == 201

    response = add(api, "Mais um")

    assert response.status_code == 429
    assert response.json()["error"] == THROTTLED
    assert int(response["Retry-After"]) > 0


def test_every_kind_of_change_counts(ana: User, cafe: Item) -> None:
    api = client_for(ana)
    for _ in range(20):
        api.patch(item_url(cafe), {"note": "o de sempre"}, format="json")
        api.put(f"{item_url(cafe)}claim/")
        api.delete(f"{item_url(cafe)}claim/")

    assert api.delete(item_url(cafe)).status_code == 429


def test_reads_do_not_count(ana: User) -> None:
    api = client_for(ana)
    for n in range(60):
        add(api, f"Item {n}")

    assert all(api.get(ITEMS_URL).status_code == 200 for _ in range(20))


def test_the_count_is_per_person(ana: User, bia: User) -> None:
    for n in range(61):
        add(client_for(ana), f"Item {n}")

    assert add(client_for(bia), "Café").status_code == 201


def test_logging_out_is_not_limited_by_changes(ana: User) -> None:
    api = client_for(ana)
    for n in range(61):
        add(api, f"Item {n}")

    assert api.delete("/api/session/").status_code == 204


# Items per household


def test_a_household_at_the_limit_cannot_add(ana: User) -> None:
    fill(ana, MAX_ITEMS_PER_HOUSEHOLD)

    response = add(client_for(ana), "Café")

    assert response.status_code == 409
    assert response.json()["error"]["message"] == LIMIT_MESSAGE
    assert Item.objects.filter(household_id=ana.household_id).count() == MAX_ITEMS_PER_HOUSEHOLD


def test_purchased_items_count_until_cleared(ana: User) -> None:
    fill(ana, MAX_ITEMS_PER_HOUSEHOLD, status=Item.Status.PURCHASED)
    api = client_for(ana)
    assert add(api, "Café").status_code == 409

    assert api.delete(f"{ITEMS_URL}purchased/?list=monthly").status_code == 200

    assert add(api, "Café").status_code == 201


def test_items_can_still_change_at_the_limit(ana: User, cafe: Item) -> None:
    fill(ana, MAX_ITEMS_PER_HOUSEHOLD - 1)
    api = client_for(ana)

    assert api.patch(item_url(cafe), {"note": "o de sempre"}, format="json").status_code == 200
    assert api.put(f"{item_url(cafe)}claim/").status_code == 200
    assert api.put(f"{item_url(cafe)}purchase/").status_code == 200


def test_the_limit_is_per_household(ana: User, caio: User) -> None:
    fill(ana, MAX_ITEMS_PER_HOUSEHOLD)

    assert add(client_for(caio), "Café").status_code == 201
