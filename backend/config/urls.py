import re

from django.conf import settings
from django.contrib import admin
from django.urls import include, path, re_path

from core.views import about_page, frontend_index, health, pwa_root_file

urlpatterns = [
    path(settings.ADMIN_PATH, admin.site.urls),
    path("api/health/", health, name="health"),
    path("api/", include("accounts.urls")),
    path("api/", include("households.urls")),
    path("api/", include("items.urls")),
    path("sw.js", pwa_root_file, {"name": "sw.js"}, name="service-worker"),
    path("manifest.webmanifest", pwa_root_file, {"name": "manifest.webmanifest"}, name="manifest"),
    path("sobre/", about_page, name="about"),
    # Any other path belongs to the React app (client-side routing). "sobre" without the slash is
    # left out so APPEND_SLASH redirects it to the presentation page instead of the app.
    re_path(
        rf"^(?!api/|{re.escape(settings.ADMIN_PATH)}|static/|sobre$).*$",
        frontend_index,
        name="frontend",
    ),
]
