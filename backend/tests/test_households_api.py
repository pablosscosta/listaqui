import pytest
from django.db import connection
from django.test.utils import CaptureQueriesContext
from rest_framework.test import APIClient

from accounts.models import User
from core.exceptions import Conflict
from households.models import Household
from tests.conftest import PASSWORD

HOUSEHOLDS_URL = "/api/households/"
INVALID_INVITE = "Este convite não vale mais. Peça um link novo para alguém da casa."


def household_url(household: Household) -> str:
    return f"/api/households/{household.pk}/"


def invite_url(token: str) -> str:
    return f"/api/invites/{token}/"


def members_url(token: str) -> str:
    return f"/api/invites/{token}/members/"


def client_for(user: User) -> APIClient:
    api = APIClient()
    api.force_login(user)
    return api


@pytest.fixture
def bia(db: None) -> User:
    return User.objects.create_user("bia@exemplo.com", PASSWORD, display_name="Bia")


@pytest.fixture
def caio(db: None) -> User:
    return User.objects.create_user("caio@exemplo.com", PASSWORD, display_name="Caio")


@pytest.fixture
def flores(ana: User) -> Household:
    """Ana's household."""
    household = Household.objects.create(name="Casa das Flores")
    ana.household = household
    ana.save()
    return household


@pytest.fixture
def outra_casa(caio: User) -> Household:
    """Caio's household, which Ana and Bia must never see."""
    household = Household.objects.create(name="Outra Casa")
    caio.household = household
    caio.save()
    return household


# Model


@pytest.mark.django_db
def test_each_household_gets_an_unpredictable_url_safe_invite() -> None:
    first = Household.objects.create(name="A")
    second = Household.objects.create(name="B")

    assert first.invite_token != second.invite_token
    assert len(first.invite_token) >= 22  # 16 random bytes in base64.
    assert first.invite_token.replace("-", "").replace("_", "").isalnum()


# Creating a household


@pytest.mark.django_db
def test_creating_a_household_makes_the_person_a_member(ana: User) -> None:
    api = client_for(ana)

    response = api.post(HOUSEHOLDS_URL, {"name": "  Casa das Flores  "}, format="json")

    assert response.status_code == 201
    household = Household.objects.get()
    assert response.json() == {
        "id": household.pk,
        "name": "Casa das Flores",
        "invite_token": household.invite_token,
        "members": [{"id": ana.pk, "display_name": "Ana"}],
    }
    assert api.get("/api/session/").json()["household"] == {
        "id": household.pk,
        "name": "Casa das Flores",
    }


@pytest.mark.django_db
@pytest.mark.parametrize("name", ["", "   ", "x" * 41])
def test_creating_a_household_validates_the_name(ana: User, name: str) -> None:
    response = client_for(ana).post(HOUSEHOLDS_URL, {"name": name}, format="json")

    assert response.status_code == 400
    assert list(response.json()["error"]["details"]) == ["name"]
    assert not Household.objects.exists()


@pytest.mark.django_db
def test_creating_a_second_household_is_409_and_creates_nothing(
    ana: User, flores: Household
) -> None:
    response = client_for(ana).post(HOUSEHOLDS_URL, {"name": "Outra"}, format="json")

    assert response.status_code == 409
    assert response.json()["error"] == {
        "code": "CONFLICT",
        "message": "Você já faz parte de uma casa.",
        "details": {},
    }
    assert list(Household.objects.all()) == [flores]


@pytest.mark.django_db
def test_a_household_created_from_a_stale_session_does_not_stay_orphaned(
    ana: User, flores: Household
) -> None:
    """Two requests at once: the user object still says "no household" but the row does not."""
    from households.services import create_household

    ana.household = None  # In memory only, as in the second of two simultaneous requests.

    with pytest.raises(Conflict, match=r"Você já faz parte de uma casa\."):
        create_household(ana, "Outra")

    assert list(Household.objects.all()) == [flores]


@pytest.mark.django_db
def test_creating_a_household_requires_login(api: APIClient) -> None:
    response = api.post(HOUSEHOLDS_URL, {"name": "Casa"}, format="json")

    assert response.status_code == 401


@pytest.mark.django_db
@pytest.mark.parametrize(
    "path", ["households/", "households/{pk}/invite/", "invites/{token}/members/"]
)
def test_household_writes_without_csrf_token_are_403(
    ana: User, flores: Household, path: str
) -> None:
    api = APIClient(enforce_csrf_checks=True)
    api.force_login(ana)
    token = flores.invite_token

    response = api.post("/api/" + path.format(pk=flores.pk, token=token), {"name": "X"})

    assert response.status_code == 403
    assert response.json()["error"]["code"] == "PERMISSION_DENIED"
    flores.refresh_from_db()
    assert flores.invite_token == token
    assert Household.objects.count() == 1


# Reading the household


@pytest.mark.django_db
def test_every_member_sees_the_same_household(ana: User, bia: User, flores: Household) -> None:
    bia.household = flores
    bia.save()

    as_ana = client_for(ana).get(household_url(flores))
    as_bia = client_for(bia).get(household_url(flores))

    assert as_ana.status_code == as_bia.status_code == 200
    assert as_ana.json() == as_bia.json()
    assert as_ana.json()["members"] == [
        {"id": ana.pk, "display_name": "Ana"},
        {"id": bia.pk, "display_name": "Bia"},
    ]


@pytest.mark.django_db
def test_reading_the_household_does_not_grow_queries_with_members(
    ana: User, bia: User, caio: User, flores: Household
) -> None:
    api = client_for(ana)
    with CaptureQueriesContext(connection) as one_member:
        api.get(household_url(flores))
    User.objects.filter(pk__in=[bia.pk, caio.pk]).update(household=flores)

    with CaptureQueriesContext(connection) as three_members:
        api.get(household_url(flores))

    assert len(three_members) == len(one_member)


# Isolation (ADR 0004)


@pytest.mark.django_db
def test_another_household_answers_404_like_one_that_does_not_exist(
    ana: User, flores: Household, outra_casa: Household
) -> None:
    api = client_for(ana)

    other = api.get(household_url(outra_casa))
    missing = api.get("/api/households/999999/")

    assert other.status_code == missing.status_code == 404
    assert other.json() == missing.json()
    assert other.json()["error"]["code"] == "NOT_FOUND"


@pytest.mark.django_db
def test_a_person_without_household_cannot_read_any(bia: User, flores: Household) -> None:
    assert client_for(bia).get(household_url(flores)).status_code == 404


@pytest.mark.django_db
def test_another_household_cannot_renew_the_invite(
    ana: User, flores: Household, outra_casa: Household
) -> None:
    token = outra_casa.invite_token

    response = client_for(ana).post(f"{household_url(outra_casa)}invite/")

    assert response.status_code == 404
    outra_casa.refresh_from_db()
    assert outra_casa.invite_token == token


# Renewing the invite


@pytest.mark.django_db
def test_renewing_the_invite_invalidates_the_previous_link(
    ana: User, flores: Household, api: APIClient
) -> None:
    old_token = flores.invite_token

    response = client_for(ana).post(f"{household_url(flores)}invite/")

    assert response.status_code == 201
    new_token = response.json()["invite_token"]
    assert new_token != old_token
    assert api.get(invite_url(old_token)).status_code == 404
    assert api.get(invite_url(new_token)).status_code == 200


# Reading an invite


@pytest.mark.django_db
def test_anyone_with_the_link_sees_only_the_household_name(
    api: APIClient, flores: Household
) -> None:
    response = api.get(invite_url(flores.invite_token))

    assert response.status_code == 200
    assert response.json() == {"household_name": "Casa das Flores"}


@pytest.mark.django_db
def test_an_unknown_invite_is_404_with_a_clear_message(api: APIClient) -> None:
    response = api.get(invite_url("nao-existe"))

    assert response.status_code == 404
    assert response.json()["error"]["message"] == INVALID_INVITE


# Joining by invite


@pytest.mark.django_db
def test_joining_by_invite_makes_the_person_a_member(
    ana: User, bia: User, flores: Household
) -> None:
    api = client_for(bia)

    response = api.post(members_url(flores.invite_token))

    assert response.status_code == 201
    assert response.json()["id"] == flores.pk
    assert [member["display_name"] for member in response.json()["members"]] == ["Ana", "Bia"]
    bia.refresh_from_db()
    assert bia.household == flores


@pytest.mark.django_db
def test_joining_requires_login(api: APIClient, flores: Household) -> None:
    assert api.post(members_url(flores.invite_token)).status_code == 401


@pytest.mark.django_db
def test_joining_with_an_invalid_invite_is_404(bia: User) -> None:
    response = client_for(bia).post(members_url("nao-existe"))

    assert response.status_code == 404
    assert response.json()["error"]["message"] == INVALID_INVITE
    bia.refresh_from_db()
    assert bia.household is None


@pytest.mark.django_db
def test_joining_the_own_household_again_is_200_and_changes_nothing(
    ana: User, flores: Household
) -> None:
    response = client_for(ana).post(members_url(flores.invite_token))

    assert response.status_code == 200
    assert len(response.json()["members"]) == 1


@pytest.mark.django_db
def test_a_person_in_another_household_gets_409_and_stays_home(
    caio: User, outra_casa: Household, flores: Household
) -> None:
    response = client_for(caio).post(members_url(flores.invite_token))

    assert response.status_code == 409
    assert response.json()["error"]["message"] == (
        "Você já faz parte da casa Outra Casa. Por enquanto, cada pessoa participa de uma casa só."
    )
    caio.refresh_from_db()
    assert caio.household == outra_casa


@pytest.mark.django_db
def test_joining_from_a_stale_session_respects_the_household_in_the_database(
    caio: User, outra_casa: Household, flores: Household
) -> None:
    from households.services import join_household

    caio.household = None  # In memory only, as in a request that started before joining.

    with pytest.raises(Conflict, match="Outra Casa"):
        join_household(caio, flores)

    caio.refresh_from_db()
    assert caio.household == outra_casa


@pytest.mark.django_db
def test_joining_the_same_household_twice_at_once_is_not_an_error(
    ana: User, flores: Household
) -> None:
    from households.services import join_household

    ana.household = None  # The other request already joined.

    assert join_household(ana, flores) is False


# Throttling


@pytest.mark.django_db
def test_invites_are_limited_to_20_requests_per_minute(api: APIClient, bia: User) -> None:
    for index in range(20):
        assert api.get(invite_url(f"tentativa-{index}")).status_code == 404

    response = client_for(bia).post(members_url("mais-uma"))

    assert response.status_code == 429
    assert response.json()["error"]["message"] == (
        "Muitas tentativas. Espere um minuto e tente de novo."
    )
