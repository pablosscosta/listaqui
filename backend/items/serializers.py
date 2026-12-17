from rest_framework import serializers

from households.serializers import MemberSerializer
from items.models import Item


class ItemSerializer(serializers.ModelSerializer):
    """Household, status and people come from the server, never from the request."""

    claimed_by = MemberSerializer(read_only=True)
    created_by = MemberSerializer(read_only=True)

    class Meta:
        model = Item
        fields = (
            "id",
            "list",
            "name",
            "note",
            "status",
            "claimed_by",
            "created_by",
            "created_at",
            "updated_at",
        )
        read_only_fields = ("id", "status", "claimed_by", "created_by", "created_at", "updated_at")
