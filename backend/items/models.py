import unicodedata
from collections.abc import Iterable
from typing import Any

from django.conf import settings
from django.db import models
from django.db.models import Q

from households.models import Household


def name_key(name: str) -> str:
    """How names are compared: "  CAFÉ " and "cafe" give the same key ("cafe").

    NFKD splits "é" into "e" plus a combining accent, which is dropped; casefold handles case.
    """
    decomposed = unicodedata.normalize("NFKD", name.strip())
    return "".join(char for char in decomposed if not unicodedata.combining(char)).casefold()


class Item(models.Model):
    """A shopping list entry. The list is a field, not a table (ADR 0004)."""

    class List(models.TextChoices):
        MONTHLY = "monthly", "Mensal"
        URGENT = "urgent", "Urgentes"

    class Status(models.TextChoices):
        PENDING = "pending", "Pendente"
        CLAIMED = "claimed", "Alguém vai comprar"
        PURCHASED = "purchased", "Comprado"

    household = models.ForeignKey(
        Household, verbose_name="casa", on_delete=models.CASCADE, related_name="items"
    )
    list = models.CharField("lista", max_length=10, choices=List.choices)
    name = models.CharField("nome", max_length=60)
    note = models.CharField("observação", max_length=200, blank=True, default="")
    # Filled on every save; the uniqueness rule uses it (ADR 0012). Room for casefold growing
    # some letters ("ß" becomes "ss").
    name_key = models.CharField("chave do nome", max_length=120, editable=False)
    # Status fields exist now so roadmap item 4 needs no migration.
    status = models.CharField(
        "situação", max_length=10, choices=Status.choices, default=Status.PENDING
    )
    claimed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        verbose_name="vai comprar",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="claimed_items",
    )
    # Deleting an account must not delete what it added to the household lists.
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        verbose_name="criado por",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="created_items",
    )
    created_at = models.DateTimeField("criado em", auto_now_add=True)
    updated_at = models.DateTimeField("atualizado em", auto_now=True)

    class Meta:
        verbose_name = "item"
        verbose_name_plural = "itens"
        ordering = ("-created_at", "-id")
        indexes = [models.Index(fields=["household", "list"], name="item_household_list_idx")]
        constraints = [
            models.UniqueConstraint(
                fields=["household", "list", "name_key"],
                condition=~Q(status="purchased"),
                name="item_unique_name_per_list",
            ),
            models.CheckConstraint(
                condition=(
                    Q(status="claimed", claimed_by__isnull=False)
                    | Q(status="pending", claimed_by__isnull=True)
                    | Q(status="purchased")
                ),
                name="item_status_matches_claimed_by",
            ),
        ]

    def __str__(self) -> str:
        return self.name

    def save(self, *args: Any, update_fields: Iterable[str] | None = None, **kwargs: Any) -> None:
        """Keeps name_key in step with name, also when saving only some fields."""
        self.name_key = name_key(self.name)
        if update_fields is not None and "name" in update_fields:
            update_fields = {*update_fields, "name_key"}
        super().save(*args, update_fields=update_fields, **kwargs)
