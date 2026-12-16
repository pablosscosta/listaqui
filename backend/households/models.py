import secrets

from django.db import models


def new_invite_token() -> str:
    """128 random bits, URL-safe: the invite link is the only secret needed to join."""
    return secrets.token_urlsafe(16)


class Household(models.Model):
    name = models.CharField("nome", max_length=40)
    invite_token = models.CharField(
        "convite", max_length=32, unique=True, default=new_invite_token, editable=False
    )
    created_at = models.DateTimeField("criada em", auto_now_add=True)

    class Meta:
        verbose_name = "casa"
        verbose_name_plural = "casas"

    def __str__(self) -> str:
        return self.name

    def renew_invite(self) -> None:
        """A new token replaces the old one, so the previous link stops working."""
        self.invite_token = new_invite_token()
        self.save(update_fields=["invite_token"])
