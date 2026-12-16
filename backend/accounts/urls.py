from django.urls import path

from accounts.views import SessionView, UserCreateView

urlpatterns = [
    path("session/", SessionView.as_view(), name="session"),
    path("users/", UserCreateView.as_view(), name="users"),
]
