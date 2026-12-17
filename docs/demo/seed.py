"""Fictitious household for the demo recording: Ana and Bruno, "Apartamento 302".

Runs inside `manage.py shell` against the throwaway database created by record.mjs. Never run it
against a real database: it creates accounts with a known password.
"""

from accounts.models import User
from households.models import Household
from items.models import Item

PASSWORD = "demo-gravacao-apenas"

household = Household.objects.create(name="Apartamento 302")
ana = User.objects.create_user("ana@exemplo.com", PASSWORD, display_name="Ana", household=household)
bruno = User.objects.create_user(
    "bruno@exemplo.com", PASSWORD, display_name="Bruno", household=household
)

URGENT = [
    ("Detergente", "", ana, "pending", None),
    ("Papel higiênico", "O de folha dupla", bruno, "claimed", bruno),
]
MONTHLY = [
    ("Arroz", "Pacote de 5 kg", ana, "pending", None),
    ("Feijão carioca", "", bruno, "pending", None),
    ("Leite", "12 caixas", ana, "claimed", bruno),
    ("Sabão em pó", "", bruno, "pending", None),
    ("Azeite", "", ana, "purchased", ana),
    ("Banana", "Uma dúzia", bruno, "pending", None),
]

for list_name, rows in ((Item.List.URGENT, URGENT), (Item.List.MONTHLY, MONTHLY)):
    for name, note, created_by, status, claimed_by in rows:
        Item.objects.create(
            household=household,
            list=list_name,
            name=name,
            note=note,
            created_by=created_by,
            status=status,
            claimed_by=claimed_by,
        )
