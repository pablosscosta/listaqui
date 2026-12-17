"""Keeps the items valid when an account is deleted."""

from typing import Any

from django.db.models.signals import pre_delete
from django.dispatch import receiver

from accounts.models import User
from items.models import Item


@receiver(pre_delete, sender=User)
def release_claimed_items(sender: type[User], instance: User, **kwargs: Any) -> None:
    """What the person would buy goes back to pending.

    Without this, SET_NULL would leave "claimed" items without claimed_by, which the CHECK of
    item_status_matches_claimed_by rejects. Purchased items keep their row and lose the name.
    """
    Item.objects.filter(claimed_by=instance, status=Item.Status.CLAIMED).update(
        status=Item.Status.PENDING, claimed_by=None
    )
