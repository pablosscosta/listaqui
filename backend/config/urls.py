from django.contrib import admin
from django.urls import include, path, re_path

from core.views import frontend_index, health

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/health/", health, name="health"),
    path("api/", include("accounts.urls")),
    path("api/", include("households.urls")),
    path("api/", include("items.urls")),
    # Any other path belongs to the React app (client-side routing).
    re_path(r"^(?!api/|admin/|static/).*$", frontend_index, name="frontend"),
]
