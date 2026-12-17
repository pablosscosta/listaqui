import pytest
from django.conf import settings
from django.test import override_settings
from rest_framework.test import APIClient

from accounts.models import User
from tests.conftest import PASSWORD

SESSION_URL = "/api/session/"
USERS_URL = "/api/users/"
NOT_AUTHENTICATED = {
    "error": {
        "code": "NOT_AUTHENTICATED",
        "message": "Entre na sua conta para continuar.",
        "details": {},
    }
}


def sign_up(api: APIClient, **overrides: str):
    data = {"display_name": "Bia", "email": "bia@exemplo.com", "password": PASSWORD}
    return api.post(USERS_URL, {**data, **overrides}, format="json")


def log_in(api: APIClient, email: str = "ana@exemplo.com", password: str = PASSWORD):
    return api.post(SESSION_URL, {"email": email, "password": password}, format="json")


# Sign-up


@pytest.mark.django_db
def test_sign_up_creates_the_account_and_logs_in(api: APIClient) -> None:
    response = sign_up(api, display_name="  Bia  ", email="Bia@Exemplo.com")

    assert response.status_code == 201
    user = User.objects.get()
    assert response.json() == {
        "id": user.id,
        "email": "bia@exemplo.com",
        "display_name": "Bia",
        "household": None,
    }
    assert "password" not in response.json()
    assert user.check_password(PASSWORD)
    assert api.get(SESSION_URL).json()["email"] == "bia@exemplo.com"


@pytest.mark.django_db
def test_sign_up_rejects_an_email_already_used_in_any_case(api: APIClient, ana: User) -> None:
    response = sign_up(api, email="ANA@exemplo.com")

    assert response.status_code == 400
    assert response.json()["error"]["details"] == {
        "email": ["Já existe uma conta com este e-mail."]
    }
    assert User.objects.count() == 1


@pytest.mark.django_db
@pytest.mark.parametrize(
    "password", ["curta1", "12345678901", "senha123", "bia@exemplo.com", "Biazinha", "x" * 129]
)
def test_sign_up_rejects_weak_or_oversized_passwords(api: APIClient, password: str) -> None:
    response = sign_up(api, display_name="Biazinha", password=password)

    assert response.status_code == 400
    error = response.json()["error"]
    assert error["code"] == "VALIDATION_ERROR"
    assert list(error["details"]) == ["password"]
    assert not User.objects.exists()


@pytest.mark.django_db
@pytest.mark.parametrize(
    ("field", "value"),
    [("display_name", "   "), ("display_name", "x" * 41), ("email", "nao-e-email"), ("email", "")],
)
def test_sign_up_validates_each_field(api: APIClient, field: str, value: str) -> None:
    response = sign_up(api, **{field: value})

    assert response.status_code == 400
    assert field in response.json()["error"]["details"]


@pytest.mark.django_db
def test_sign_up_reports_missing_fields(api: APIClient) -> None:
    response = api.post(USERS_URL, {}, format="json")

    assert response.status_code == 400
    assert set(response.json()["error"]["details"]) == {"display_name", "email", "password"}


@pytest.mark.django_db
def test_sign_up_turns_a_race_on_the_same_email_into_a_field_error(
    api: APIClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    from django.db import IntegrityError

    def raise_integrity_error(*args: object, **kwargs: object) -> None:
        raise IntegrityError("UNIQUE constraint failed: accounts_user.email")

    monkeypatch.setattr(User.objects, "create_user", raise_integrity_error)

    response = sign_up(api)

    assert response.status_code == 400
    assert response.json()["error"]["details"] == {
        "email": ["Já existe uma conta com este e-mail."]
    }


# Login and logout


@pytest.mark.django_db
def test_login_accepts_the_email_in_any_case(api: APIClient, ana: User) -> None:
    response = log_in(api, email="ANA@Exemplo.COM")

    assert response.status_code == 200
    assert response.json() == {
        "id": ana.id,
        "email": "ana@exemplo.com",
        "display_name": "Ana",
        "household": None,
    }
    assert api.get(SESSION_URL).status_code == 200


@pytest.mark.django_db
@pytest.mark.parametrize(
    ("email", "password"),
    [("ana@exemplo.com", "senha-errada-99"), ("ninguem@exemplo.com", PASSWORD)],
)
def test_login_gives_the_same_answer_for_wrong_password_and_unknown_email(
    api: APIClient, ana: User, email: str, password: str
) -> None:
    response = log_in(api, email=email, password=password)

    assert response.status_code == 400
    assert response.json()["error"]["details"] == {
        "non_field_errors": ["E-mail ou senha incorretos."]
    }
    assert api.get(SESSION_URL).status_code == 401


@pytest.mark.django_db
def test_login_rejects_deactivated_accounts_with_the_same_message(
    api: APIClient, ana: User
) -> None:
    ana.is_active = False
    ana.save()

    response = log_in(api)

    assert response.status_code == 400
    assert response.json()["error"]["details"]["non_field_errors"] == [
        "E-mail ou senha incorretos."
    ]


@pytest.mark.django_db
def test_login_reports_missing_fields(api: APIClient) -> None:
    response = api.post(SESSION_URL, {}, format="json")

    assert response.status_code == 400
    assert set(response.json()["error"]["details"]) == {"email", "password"}


@pytest.mark.django_db
def test_logout_ends_the_session_on_the_server(api: APIClient, ana: User) -> None:
    log_in(api)

    response = api.delete(SESSION_URL)

    assert response.status_code == 204
    assert api.get(SESSION_URL).status_code == 401


@pytest.mark.django_db
def test_logout_without_session_is_401(api: APIClient) -> None:
    response = api.delete(SESSION_URL)

    assert response.status_code == 401
    assert response.json() == NOT_AUTHENTICATED


# Session


@pytest.mark.django_db
def test_session_without_login_is_401_in_the_standard_format(api: APIClient) -> None:
    response = api.get(SESSION_URL)

    assert response.status_code == 401
    assert response.json() == NOT_AUTHENTICATED
    assert response["WWW-Authenticate"] == "Session"


@pytest.mark.django_db
def test_session_always_sets_the_csrf_cookie(api: APIClient) -> None:
    response = api.get(SESSION_URL)

    assert "csrftoken" in response.cookies


@pytest.mark.django_db
def test_session_cookie_lasts_90_days_and_survives_closing_the_browser(
    api: APIClient, ana: User
) -> None:
    response = log_in(api)

    cookie = response.cookies[settings.SESSION_COOKIE_NAME]
    assert cookie["max-age"] == 60 * 60 * 24 * 90
    assert cookie["httponly"]
    assert cookie["samesite"] == "Lax"
    assert settings.SESSION_EXPIRE_AT_BROWSER_CLOSE is False


@pytest.mark.django_db
def test_session_of_a_deactivated_user_is_401(api: APIClient, ana: User) -> None:
    api.force_login(ana)
    ana.is_active = False
    ana.save()

    assert api.get(SESSION_URL).status_code == 401


# CSRF


@pytest.mark.django_db
@pytest.mark.parametrize("url", [SESSION_URL, USERS_URL])
def test_writes_without_csrf_token_are_403_in_the_standard_format(url: str, ana: User) -> None:
    api = APIClient(enforce_csrf_checks=True)

    response = api.post(url, {"email": "ana@exemplo.com", "password": PASSWORD}, format="json")

    assert response.status_code == 403
    assert response.json() == {
        "error": {
            "code": "PERMISSION_DENIED",
            "message": "Recarregue a página e tente de novo.",
            "details": {},
        }
    }


@pytest.mark.django_db
def test_login_and_logout_work_with_the_csrf_token_from_the_cookie(ana: User) -> None:
    api = APIClient(enforce_csrf_checks=True)
    token = api.get(SESSION_URL).cookies["csrftoken"].value

    login = api.post(
        SESSION_URL,
        {"email": "ana@exemplo.com", "password": PASSWORD},
        format="json",
        HTTP_X_CSRFTOKEN=token,
    )
    rotated_token = login.cookies["csrftoken"].value
    logout = api.delete(SESSION_URL, HTTP_X_CSRFTOKEN=rotated_token)

    assert login.status_code == 200
    assert logout.status_code == 204


# Throttling


@pytest.mark.django_db
def test_login_is_limited_to_10_attempts_per_minute(api: APIClient, ana: User) -> None:
    for _ in range(10):
        assert log_in(api, password="senha-errada-99").status_code == 400

    response = log_in(api)

    assert response.status_code == 429
    assert response.json()["error"] == {
        "code": "THROTTLED",
        "message": "Muitas tentativas. Espere um minuto e tente de novo.",
        "details": {},
    }
    assert int(response["Retry-After"]) > 0


@pytest.mark.django_db
def test_a_forged_x_forwarded_for_does_not_reset_the_limit(api: APIClient, ana: User) -> None:
    for attempt in range(10):
        api.post(
            SESSION_URL,
            {"email": "ana@exemplo.com", "password": "senha-errada-99"},
            format="json",
            HTTP_X_FORWARDED_FOR=f"10.0.0.{attempt}",
        )

    response = api.post(
        SESSION_URL,
        {"email": "ana@exemplo.com", "password": PASSWORD},
        format="json",
        HTTP_X_FORWARDED_FOR="10.0.0.99",
    )

    assert response.status_code == 429


def log_in_through_pythonanywhere(api: APIClient, client_ip: str, forged_ip: str):
    """PythonAnywhere's load balancer appends the address it received the request from to the
    X-Forwarded-For sent by the client and puts its own address in REMOTE_ADDR."""
    return api.post(
        SESSION_URL,
        {"email": "ana@exemplo.com", "password": "senha-errada-99"},
        format="json",
        HTTP_X_FORWARDED_FOR=f"{forged_ip}, {client_ip}",
        REMOTE_ADDR="10.0.0.1",
    )


@pytest.mark.django_db
def test_behind_one_proxy_the_limit_follows_the_ip_added_by_the_proxy(
    api: APIClient, ana: User
) -> None:
    rest_framework = {**settings.REST_FRAMEWORK, "NUM_PROXIES": 1}
    with override_settings(REST_FRAMEWORK=rest_framework):
        for attempt in range(10):
            log_in_through_pythonanywhere(api, "203.0.113.7", forged_ip=f"198.51.100.{attempt}")

        blocked = log_in_through_pythonanywhere(api, "203.0.113.7", forged_ip="198.51.100.99")
        other_person = log_in_through_pythonanywhere(api, "203.0.113.8", forged_ip="198.51.100.1")

    assert blocked.status_code == 429
    assert other_person.status_code == 400


@pytest.mark.django_db
def test_reading_the_session_is_not_limited(api: APIClient, ana: User) -> None:
    api.force_login(ana)

    statuses = {api.get(SESSION_URL).status_code for _ in range(15)}

    assert statuses == {200}


@pytest.mark.django_db
def test_sign_up_shares_the_attempt_limit(api: APIClient) -> None:
    for index in range(10):
        sign_up(api, email=f"pessoa{index}@exemplo.com")

    assert sign_up(api, email="mais-uma@exemplo.com").status_code == 429
