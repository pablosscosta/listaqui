"""Writing items while keeping one entry per name in each list (ADR 0004 and 0012)."""

from typing import Any

from django.db import IntegrityError, transaction

from accounts.models import User
from core.exceptions import Conflict
from items.models import Item, name_key

NO_HOUSEHOLD_MESSAGE = "Crie ou entre numa casa para usar as listas."
# SQLite names the columns of the broken unique index; PostgreSQL names the constraint and the key.
UNIQUE_NAME_COLUMN = "name_key"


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
    return save_item(Item(household_id=user.household_id, created_by=user, **data))


def update_item(item: Item, data: dict[str, Any]) -> Item:
    """Writes only the fields sent, so a change made meanwhile by someone else is kept."""
    for field, value in data.items():
        setattr(item, field, value)
    return save_item(item, update_fields=[*data, "updated_at"])
