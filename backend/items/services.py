"""Writing items while keeping one entry per name in each list (ADR 0004 and 0012)."""

from typing import Any

from django.db import IntegrityError, transaction
from django.db.models import QuerySet
from rest_framework.exceptions import NotFound

from accounts.models import User
from core.exceptions import Conflict
from items.models import Item, name_key

ITEM_NOT_FOUND_MESSAGE = "Este item não está mais na lista."
NO_HOUSEHOLD_MESSAGE = "Crie ou entre numa casa para usar as listas."
# Keeps one household from filling the free plan's disk (spec 0007): about 200 KB of items each.
MAX_ITEMS_PER_HOUSEHOLD = 500
ITEM_LIMIT_MESSAGE = (
    f"A casa chegou ao limite de {MAX_ITEMS_PER_HOUSEHOLD} itens. "
    "Limpe os comprados para liberar espaço."
)
# SQLite names the columns of the broken unique index; PostgreSQL names the constraint and the key.
UNIQUE_NAME_COLUMN = "name_key"


def household_items(user: User) -> QuerySet[Item]:
    """Only the logged-in person's household; no household means no items (ADR 0004)."""
    if user.household_id is None:
        return Item.objects.none()
    return Item.objects.filter(household_id=user.household_id).select_related(
        "created_by", "claimed_by"
    )


def get_own_item(user: User, pk: int) -> Item:
    """An item of another household answers exactly like one that does not exist."""
    item = household_items(user).filter(pk=pk).first()
    if item is None:
        raise NotFound(ITEM_NOT_FOUND_MESSAGE)
    return item


def duplicate_message(name: str) -> str:
    return f"{name} já está na lista."


def find_duplicate(item: Item) -> Item | None:
    """Another unpurchased item in the same list whose name differs only in case or accents."""
    if item.status == Item.Status.PURCHASED:
        return None  # Purchased items are outside the rule, as in the database constraint.
    return (
        Item.objects.filter(
            household_id=item.household_id, list=item.list, name_key=name_key(item.name)
        )
        .exclude(status=Item.Status.PURCHASED)
        .exclude(pk=item.pk)
        .only("id", "name")
        .first()
    )


def save_item(item: Item, update_fields: list[str] | None = None) -> Item:
    """Rejects duplicates with 409; the database constraint covers two requests at once."""
    duplicate = find_duplicate(item)
    if duplicate is not None:
        raise Conflict(duplicate_message(duplicate.name))
    try:
        with transaction.atomic():
            item.save(update_fields=update_fields)
    except IntegrityError as error:
        if UNIQUE_NAME_COLUMN not in str(error):
            raise  # Any other broken rule is a bug, not a duplicate.
        raise Conflict(duplicate_message(item.name)) from error
    return item


def create_item(user: User, data: dict[str, Any]) -> Item:
    if user.household_id is None:
        raise Conflict(NO_HOUSEHOLD_MESSAGE)
    # Two adds at the same moment may both pass at 499: the cap guards disk, so one over is fine.
    if Item.objects.filter(household_id=user.household_id).count() >= MAX_ITEMS_PER_HOUSEHOLD:
        raise Conflict(ITEM_LIMIT_MESSAGE)
    return save_item(Item(household_id=user.household_id, created_by=user, **data))


def update_item(item: Item, data: dict[str, Any]) -> Item:
    """Writes only the fields sent, so a change made meanwhile by someone else is kept."""
    for field, value in data.items():
        setattr(item, field, value)
    return save_item(item, update_fields=[*data, "updated_at"])
