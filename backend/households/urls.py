from django.urls import path

from households.views import (
    HouseholdDetailView,
    HouseholdInviteView,
    HouseholdListView,
    HouseholdMembershipView,
    InviteDetailView,
    InviteMemberView,
)

urlpatterns = [
    path("households/", HouseholdListView.as_view(), name="households"),
    path("households/<int:pk>/", HouseholdDetailView.as_view(), name="household"),
    path("households/<int:pk>/invite/", HouseholdInviteView.as_view(), name="household-invite"),
    path(
        "households/<int:pk>/members/me/",
        HouseholdMembershipView.as_view(),
        name="household-membership",
    ),
    path("invites/<str:token>/", InviteDetailView.as_view(), name="invite"),
    path("invites/<str:token>/members/", InviteMemberView.as_view(), name="invite-members"),
]
