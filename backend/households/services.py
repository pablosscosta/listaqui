"""Joining a household. One household per person in the MVP (ADR 0004)."""

from django.db import transaction

from accounts.models import User
from core.exceptions import Conflict
from households.models import Household

ALREADY_IN_A_HOUSEHOLD_MESSAGE = "Você já faz parte de uma casa."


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
    if not _set_household_if_empty(user, household):
        user.refresh_from_db(fields=["household"])
        if user.household_id == household.pk:
            return False
        raise Conflict(already_in_other_household_message(user.household))
    return True
