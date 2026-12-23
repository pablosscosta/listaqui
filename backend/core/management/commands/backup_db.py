from django.conf import settings
from django.core.management.base import BaseCommand, CommandParser

from core.backup import backup_database


class Command(BaseCommand):
    help = "Copia o banco SQLite para BACKUP_DIR e apaga as cópias mais antigas do mesmo tipo."

    def add_arguments(self, parser: CommandParser) -> None:
        parser.add_argument("--kind", choices=sorted(settings.BACKUPS_KEPT), default="manual")

    def handle(self, *args: object, **options: str) -> None:
        kind = options["kind"]
        target = backup_database(kind)
        self.stdout.write(
            f"Backup: {target} (ficam as {settings.BACKUPS_KEPT[kind]} cópias {kind} mais recentes)"
        )
