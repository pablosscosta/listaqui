from rest_framework import serializers

from accounts.models import User
from households.models import Household


class HouseholdSummarySerializer(serializers.ModelSerializer):
    class Meta:
        model = Household
        fields = ("id", "name")
        read_only_fields = ("id",)


class MemberSerializer(serializers.ModelSerializer):
    """Members only see each other's display name, never the e-mail."""

    class Meta:
        model = User
        fields = ("id", "display_name")
        read_only_fields = fields


class HouseholdSerializer(serializers.ModelSerializer):
    """The household as its members see it, invite included."""

    members = MemberSerializer(many=True, read_only=True)

    class Meta:
        model = Household
        fields = ("id", "name", "invite_token", "members")
        read_only_fields = fields


class InviteSerializer(serializers.ModelSerializer):
    """What anyone holding the link can see before joining."""

    household_name = serializers.CharField(source="name", read_only=True)

    class Meta:
        model = Household
        fields = ("household_name",)
        read_only_fields = fields
