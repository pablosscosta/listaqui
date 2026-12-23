"""Django settings. Every environment-specific value comes from environment variables."""

import os
from datetime import timedelta
from pathlib import Path

import dj_database_url
from django.core.exceptions import ImproperlyConfigured
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
REPO_DIR = BASE_DIR.parent

load_dotenv(BASE_DIR / ".env")


def env_str(name: str, default: str | None = None) -> str:
    value = os.environ.get(name, default)
    if value is None or value == "":
        raise ImproperlyConfigured(f"Defina a variável de ambiente {name}.")
    return value


def env_bool(name: str, default: bool = False) -> bool:
    value = os.environ.get(name)
    if value is None:
        return default
    return value.strip().lower() in {"1", "true", "yes", "on"}


def env_int(name: str, default: int) -> int:
    value = os.environ.get(name)
    if not value:
        return default
    try:
        return int(value)
    except ValueError as exc:
        raise ImproperlyConfigured(f"A variável de ambiente {name} precisa ser um número.") from exc


def env_list(name: str, default: list[str] | None = None) -> list[str]:
    value = os.environ.get(name)
    if not value:
        return default or []
    return [item.strip() for item in value.split(",") if item.strip()]


SECRET_KEY = env_str("DJANGO_SECRET_KEY")
DEBUG = env_bool("DJANGO_DEBUG", default=False)
ALLOWED_HOSTS = env_list("DJANGO_ALLOWED_HOSTS", default=["localhost", "127.0.0.1"])
CSRF_TRUSTED_ORIGINS = env_list("DJANGO_CSRF_TRUSTED_ORIGINS")

INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "whitenoise.runserver_nostatic",
    "django.contrib.staticfiles",
    "rest_framework",
    "accounts",
    "households",
    "items",
    "core",
]

MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "whitenoise.middleware.WhiteNoiseMiddleware",
    "core.middleware.DailyBackupMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

ROOT_URLCONF = "config.urls"

# The compiled frontend (npm run build) is served by Django itself: same origin as the API.
FRONTEND_DIST_DIR = Path(os.environ.get("FRONTEND_DIST_DIR") or REPO_DIR / "frontend" / "dist")

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]

WSGI_APPLICATION = "config.wsgi.application"

# An empty DATABASE_URL (as in .env.example) means "not set": fall back to local SQLite.
DATABASES = {
    "default": dj_database_url.parse(
        os.environ.get("DATABASE_URL") or f"sqlite:///{BASE_DIR / 'db.sqlite3'}",
        conn_max_age=600,
    )
}

# Copies of the SQLite database (ADR 0016): one a day made by the app, one per deploy and one
# before each restore. Each kind keeps its newest files; 13 copies fit easily in the 512 MiB disk.
BACKUP_DIR = Path(os.environ.get("LISTAQUI_BACKUP_DIR") or BASE_DIR / "backups")
BACKUPS_KEPT = {"daily": 7, "deploy": 3, "manual": 3}
DAILY_BACKUP_ENABLED = env_bool("LISTAQUI_DAILY_BACKUP", default=True)
DAILY_BACKUP_INTERVAL = timedelta(hours=24)

AUTH_USER_MODEL = "accounts.User"

AUTH_PASSWORD_VALIDATORS = [
    {
        "NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator",
        "OPTIONS": {"user_attributes": ("email", "display_name")},
    },
    {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator"},
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
]

LANGUAGE_CODE = "pt-br"
TIME_ZONE = "America/Sao_Paulo"
USE_I18N = True
USE_TZ = True

STATIC_URL = "static/"
STATIC_ROOT = BASE_DIR / "staticfiles"
STATICFILES_DIRS = [FRONTEND_DIST_DIR / "static"] if (FRONTEND_DIST_DIR / "static").is_dir() else []
STORAGES = {
    "default": {"BACKEND": "django.core.files.storage.FileSystemStorage"},
    "staticfiles": {"BACKEND": "whitenoise.storage.CompressedManifestStaticFilesStorage"},
}

DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

# The request limits count in the cache. On disk, so every server process shares one count and a
# reload does not reset it (the default in-memory cache is per process).
CACHES = {
    "default": {
        "BACKEND": "django.core.cache.backends.filebased.FileBasedCache",
        "LOCATION": os.environ.get("DJANGO_CACHE_DIR") or BASE_DIR / ".cache",
    }
}

# Where the admin lives; another path keeps it out of bulk login attempts on /admin/.
ADMIN_PATH = os.environ.get("DJANGO_ADMIN_PATH") or "admin/"
if not ADMIN_PATH.endswith("/") or ADMIN_PATH.startswith("/"):
    raise ImproperlyConfigured("DJANGO_ADMIN_PATH precisa terminar com / e não começar com /.")

REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": [
        "accounts.authentication.SessionAuthentication",
    ],
    "DEFAULT_PERMISSION_CLASSES": [
        "rest_framework.permissions.IsAuthenticated",
    ],
    "DEFAULT_PAGINATION_CLASS": "rest_framework.pagination.PageNumberPagination",
    "PAGE_SIZE": 100,
    # Every change made by a logged-in person counts; views with their own limits replace it.
    "DEFAULT_THROTTLE_CLASSES": ["core.throttling.WritesRateThrottle"],
    "DEFAULT_THROTTLE_RATES": {"credentials": "10/min", "invites": "20/min", "writes": "60/min"},
    # Proxies in front of Django. 0 = use REMOTE_ADDR and ignore X-Forwarded-For, which the
    # client can forge; otherwise the client IP is the address added by the outermost proxy.
    "NUM_PROXIES": env_int("DJANGO_NUM_PROXIES", default=0),
    "EXCEPTION_HANDLER": "core.exceptions.api_exception_handler",
}

# Warnings and errors go to stderr, which PythonAnywhere writes to the app's error log. Django's
# default sends the traceback of a 500 only to e-mail (mail_admins) when DEBUG is off, so without
# this the log would not show it. 4xx responses are not logged (the access log has them), and the
# formatter removes e-mails and invite tokens (core/logging.py).
LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "formatters": {
        "redacted": {
            "()": "core.logging.RedactingFormatter",
            "format": "{asctime} {levelname} {name}: {message}",
            "style": "{",
        },
    },
    "handlers": {
        "stderr": {"class": "logging.StreamHandler", "formatter": "redacted"},
    },
    "root": {"handlers": ["stderr"], "level": "WARNING"},
    "loggers": {
        "django": {"handlers": ["stderr"], "level": "WARNING", "propagate": False},
        "django.request": {"level": "ERROR"},
        # The daily backup reports each copy (INFO), so the log shows the copies are being made.
        "core": {"level": "INFO"},
    },
}

SESSION_COOKIE_AGE = 60 * 60 * 24 * 90  # 90 days: the household app should not log people out
SESSION_EXPIRE_AT_BROWSER_CLOSE = False  # Closing the app must not log the person out.
SESSION_COOKIE_HTTPONLY = True
SESSION_COOKIE_SAMESITE = "Lax"

if not DEBUG:
    SECURE_SSL_REDIRECT = env_bool("DJANGO_SECURE_SSL_REDIRECT", default=True)
    SESSION_COOKIE_SECURE = True
    CSRF_COOKIE_SECURE = True
    SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
    # Browsers that saw the header refuse plain HTTP for this many seconds (0 = header not sent).
    SECURE_HSTS_SECONDS = env_int("DJANGO_SECURE_HSTS_SECONDS", default=0)

# Warnings of `check --deploy` that do not apply here (why in docs/deploy.md), so any other
# warning stands out:
# - W008: with DJANGO_SECURE_SSL_REDIRECT=false, the "Force HTTPS" of PythonAnywhere redirects;
# - W005: usuario.pythonanywhere.com has no subdomains of its own;
# - W021: the HSTS preload list only takes domains you own, and this one is PythonAnywhere's.
SILENCED_SYSTEM_CHECKS = ["security.W008", "security.W005", "security.W021"]
