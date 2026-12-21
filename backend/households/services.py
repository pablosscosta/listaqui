"""Joining and leaving a household. One household per person in the MVP (ADR 0004)."""

from django.db import IntegrityError, transaction
from rest_framework.exceptions import NotFound

from accounts.models import User
from core.exceptions import Conflict
from households.models import Household
from items.services import forget_member

ALREADY_IN_A_HOUSEHOLD_MESSAGE = "Você já faz parte de uma casa."
INVALID_INVITE_MESSAGE = "Este convite não vale mais. Peça um link novo para alguém da casa."


def already_in_other_household_message(household: Household) -> str:
    return (
        f"Você já faz parte da casa {household.name}. "
        "Por enquanto, cada pessoa participa de uma casa só."
    )


def _set_household_if_empty(user: User, household: Household) -> bool:
    """Conditional update: two requests at the same time cannot put a person in two houses."""
    updated = User.objects.filter(pk=user.pk, household__isnull=True).update(household=household)
    if updated:
        user.household = household
    return bool(updated)


def create_household(user: User, name: str) -> Household:
    with transaction.atomic():
        household = Household.objects.create(name=name)
        if not _set_household_if_empty(user, household):
            raise Conflict(ALREADY_IN_A_HOUSEHOLD_MESSAGE)  # Rolls back the new household.
    return household


def join_household(user: User, household: Household) -> bool:
    """Adds the user to the household. Returns False when they were already a member."""
    if user.household_id == household.pk:
        return False
    try:
        with transaction.atomic():
            joined = _set_household_if_empty(user, household)
    except IntegrityError as error:
        # The last member left and deleted the household after the invite was read (spec 0008).
        user.household = None
        raise NotFound(INVALID_INVITE_MESSAGE) from error
    if not joined:
        user.refresh_from_db(fields=["household"])
        if user.household_id == household.pk:
            return False
        raise Conflict(already_in_other_household_message(user.household))
    return True


def leave_household(user: User) -> None:
    """Takes the user out of their household; the last one out deletes it (spec 0008).

    The household row stays locked until the end, so two last members leaving at the same time
    cannot both see the other one still inside and leave an empty household behind.
    """
    household_id = user.household_id
    if household_id is None:
        return
    with transaction.atomic():
        household = Household.objects.select_for_update().filter(pk=household_id).first()
        left = User.objects.filter(pk=user.pk, household_id=household_id).update(household=None)
        user.household = None
        if household is None or not left:
            return  # Another request already took them out.
        forget_member(user, household_id)
        if not household.members.exists():
            household.delete()  # Its items go with it (CASCADE).
