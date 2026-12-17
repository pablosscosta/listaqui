"""Eu compro, Desistir, Comprei and Limpar comprados (ADR 0005).

Each change is a single conditional UPDATE: the database decides who wins, never a read made
before the write. Only when nothing changed is the item read, to choose the answer.
"""

from django.db.models import Q
from django.utils import timezone

from accounts.models import User
from core.exceptions import Conflict
from items.models import Item
from items.services import get_own_item

ALREADY_PURCHASED_MESSAGE = "Esse item já foi comprado."
NOBODY_CLAIMED_MESSAGE = "Ninguém ficou com esse item."
CLAIM_FIRST_MESSAGE = "Toque em Eu compro antes."
# Someone acted between the failed UPDATE and the read that explains it.
CHANGED_MEANWHILE_MESSAGE = "Esse item acabou de mudar. Confira a lista."


def buyer_name(item: Item) -> str:
    # The brand guide writes "A Ana", but the app cannot know the article of each name (spec 0004).
    return item.claimed_by.display_name if item.claimed_by else "Outra pessoa"


def is_claimed_by(item: Item, user: User) -> bool:
    return item.status == Item.Status.CLAIMED and item.claimed_by_id == user.pk


def change_status(user: User, pk: int, condition: Q, **changes: object) -> bool:
    """True when the item of the user's household matched the condition and was changed."""
    # Without a household, household_id=None matches no item: the read that follows answers 404.
    updated = Item.objects.filter(condition, pk=pk, household_id=user.household_id).update(
        **changes, updated_at=timezone.now()
    )
    return updated == 1


def claim_item(user: User, pk: int) -> Item:
    pending = Q(status=Item.Status.PENDING)
    if change_status(user, pk, pending, status=Item.Status.CLAIMED, claimed_by=user):
        return get_own_item(user, pk)

    item = get_own_item(user, pk)
    if is_claimed_by(item, user):
        return item  # A second tap on a screen that had not caught up yet.
    if item.status == Item.Status.PURCHASED:
        raise Conflict(ALREADY_PURCHASED_MESSAGE)
    if item.status == Item.Status.CLAIMED:
        raise Conflict(f"{buyer_name(item)} já ficou com esse item.")
    raise Conflict(CHANGED_MEANWHILE_MESSAGE)


def unclaim_item(user: User, pk: int) -> Item:
    mine = Q(status=Item.Status.CLAIMED, claimed_by=user)
    if change_status(user, pk, mine, status=Item.Status.PENDING, claimed_by=None):
        return get_own_item(user, pk)

    item = get_own_item(user, pk)
    if item.status == Item.Status.PENDING:
        raise Conflict(NOBODY_CLAIMED_MESSAGE)
    if item.status == Item.Status.PURCHASED:
        raise Conflict(ALREADY_PURCHASED_MESSAGE)
    if item.claimed_by_id != user.pk:
        raise Conflict(f"Só {buyer_name(item)} pode desistir desse item.")
    raise Conflict(CHANGED_MEANWHILE_MESSAGE)


def purchase_item(user: User, pk: int) -> Item:
    mine = Q(status=Item.Status.CLAIMED, claimed_by=user)
    if change_status(user, pk, mine, status=Item.Status.PURCHASED):
        return get_own_item(user, pk)

    item = get_own_item(user, pk)
    if item.status == Item.Status.PURCHASED:
        if item.claimed_by_id == user.pk:
            return item  # Already marked by the same person: repeating is not an error.
        raise Conflict(ALREADY_PURCHASED_MESSAGE)
    if item.status == Item.Status.PENDING:
        raise Conflict(CLAIM_FIRST_MESSAGE)
    if item.claimed_by_id != user.pk:
        raise Conflict(f"Só {buyer_name(item)} pode marcar esse item como comprado.")
    raise Conflict(CHANGED_MEANWHILE_MESSAGE)


def clear_purchased(user: User, list_name: str) -> int:
    """Deletes the purchased items of one list of the user's household; returns how many."""
    if user.household_id is None:
        return 0
    removed, _ = Item.objects.filter(
        household_id=user.household_id, list=list_name, status=Item.Status.PURCHASED
    ).delete()
    return removed
