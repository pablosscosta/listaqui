from django.urls import path

from accounts.views import CurrentUserView, SessionView, UserCreateView

urlpatterns = [
    path("session/", SessionView.as_view(), name="session"),
    path("users/", UserCreateView.as_view(), name="users"),
    path("users/me/", CurrentUserView.as_view(), name="current-user"),
]
