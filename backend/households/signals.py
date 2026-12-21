"""Keeps households and items valid when an account is deleted, also from the admin."""

from typing import Any

from django.db.models.signals import pre_delete
from django.dispatch import receiver

from accounts.models import User
from households.services import leave_household
from items.services import release_claims


@receiver(pre_delete, sender=User)
def leave_before_deleting(sender: type[User], instance: User, **kwargs: Any) -> None:
    """The account leaves its household first, by the same rule as "Sair da casa".

    Without this, SET_NULL would leave "claimed" items without claimed_by, which the CHECK of
    item_status_matches_claimed_by rejects, and the last member would leave an empty household.
    Claims are released again outside the household too: the admin can clear someone's household
    without going through "Sair da casa".
    """
    leave_household(instance)
    release_claims(instance)
