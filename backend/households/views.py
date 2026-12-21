from django.db.models import Prefetch, QuerySet
from rest_framework import status
from rest_framework.exceptions import NotFound
from rest_framework.permissions import AllowAny
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.models import User
from core.throttling import PerIpRateThrottle
from households.models import Household
from households.serializers import (
    HouseholdSerializer,
    HouseholdSummarySerializer,
    InviteSerializer,
)
from households.services import (
    INVALID_INVITE_MESSAGE,
    create_household,
    join_household,
    leave_household,
)

HOUSEHOLD_NOT_FOUND_MESSAGE = "Casa não encontrada."


class InvitesRateThrottle(PerIpRateThrottle):
    """Limits reading and using invites, so tokens cannot be tried in bulk."""

    scope = "invites"


def with_members(queryset: QuerySet[Household]) -> QuerySet[Household]:
    return queryset.prefetch_related(
        Prefetch(
            "members", queryset=User.objects.order_by("id").only("id", "display_name", "household")
        )
    )


def get_own_household(user: User, pk: int) -> Household:
    """Another household answers exactly like one that does not exist (ADR 0004)."""
    household = with_members(Household.objects.filter(pk=pk, members=user)).first()
    if household is None:
        raise NotFound(HOUSEHOLD_NOT_FOUND_MESSAGE)
    return household


def get_household_by_invite(token: str) -> Household:
    household = Household.objects.filter(invite_token=token).first()
    if household is None:
        raise NotFound(INVALID_INVITE_MESSAGE)
    return household


def household_response(household: Household, status_code: int = status.HTTP_200_OK) -> Response:
    household = with_members(Household.objects.filter(pk=household.pk)).get()
    return Response(HouseholdSerializer(household).data, status=status_code)


class HouseholdListView(APIView):
    def post(self, request: Request) -> Response:
        serializer = HouseholdSummarySerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        household = create_household(request.user, serializer.validated_data["name"])
        return household_response(household, status.HTTP_201_CREATED)


class HouseholdDetailView(APIView):
    def get(self, request: Request, pk: int) -> Response:
        household = get_own_household(request.user, pk)
        return Response(HouseholdSerializer(household).data)


class HouseholdInviteView(APIView):
    """A new invite for the household; the previous link stops working."""

    def post(self, request: Request, pk: int) -> Response:
        household = get_own_household(request.user, pk)
        household.renew_invite()
        return Response(HouseholdSerializer(household).data, status=status.HTTP_201_CREATED)


class HouseholdMembershipView(APIView):
    """The logged-in person's own membership: deleting it is leaving the household."""

    def delete(self, request: Request, pk: int) -> Response:
        get_own_household(request.user, pk)
        leave_household(request.user)
        return Response(status=status.HTTP_204_NO_CONTENT)


class InviteDetailView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [InvitesRateThrottle]

    def get(self, request: Request, token: str) -> Response:
        return Response(InviteSerializer(get_household_by_invite(token)).data)


class InviteMemberView(APIView):
    """Joining the household of the invite."""

    throttle_classes = [InvitesRateThrottle]

    def post(self, request: Request, token: str) -> Response:
        household = get_household_by_invite(token)
        joined = join_household(request.user, household)
        return household_response(
            household, status.HTTP_201_CREATED if joined else status.HTTP_200_OK
        )
