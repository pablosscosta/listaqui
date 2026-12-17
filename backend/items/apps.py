from django.apps import AppConfig


class ItemsConfig(AppConfig):
    name = "items"
    verbose_name = "Itens"

    def ready(self) -> None:
        from items import signals  # noqa: F401  Connects the receivers.
