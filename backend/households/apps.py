from django.apps import AppConfig


class HouseholdsConfig(AppConfig):
    name = "households"
    verbose_name = "Casas"

    def ready(self) -> None:
        from households import signals  # noqa: F401  Connects the receivers.
