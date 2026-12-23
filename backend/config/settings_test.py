"""Settings used by the test suite: production defaults plus test-only overrides."""

import os

os.environ.setdefault(
    "DJANGO_SECRET_KEY", "insecure-key-for-tests-only-padded-to-pass-hmac-length-checks"
)

from config.settings import *  # noqa: F403

SECURE_SSL_REDIRECT = False
PASSWORD_HASHERS = ["django.contrib.auth.hashers.MD5PasswordHasher"]
STORAGES = {
    "default": {"BACKEND": "django.core.files.storage.FileSystemStorage"},
    "staticfiles": {"BACKEND": "django.contrib.staticfiles.storage.StaticFilesStorage"},
}
# Serve static files through the finders: no collectstatic in tests.
WHITENOISE_AUTOREFRESH = True
# Each test run starts from zero request counts, without files left on disk.
CACHES = {"default": {"BACKEND": "django.core.cache.backends.locmem.LocMemCache"}}
# The daily copy only runs in the tests that turn it on, inside a temporary folder.
DAILY_BACKUP_ENABLED = False
