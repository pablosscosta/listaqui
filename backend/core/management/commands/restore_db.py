from pathlib import Path

from django.core.management.base import BaseCommand, CommandError, CommandParser

from core.backup import restore_database


class Command(BaseCommand):
    help = "Troca o banco por uma cópia; antes, guarda o banco atual como cópia manual."

    def add_arguments(self, parser: CommandParser) -> None:
        parser.add_argument("backup", type=Path, help="arquivo .sqlite3 a restaurar")

    def handle(self, *args: object, **options: Path) -> None:
        try:
            safety_copy = restore_database(options["backup"])
        except (FileNotFoundError, ValueError) as exc:
            raise CommandError(str(exc)) from exc
        self.stdout.write(f"Banco anterior guardado em {safety_copy}")
        self.stdout.write(f"Restaurado de {options['backup']}. Recarregue o app.")
