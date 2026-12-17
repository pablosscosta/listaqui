from django.db.models import QuerySet
from rest_framework import status
from rest_framework.exceptions import NotFound
from rest_framework.generics import ListAPIView
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.models import User
from items.models import Item
from items.serializers import ItemSerializer
from items.services import create_item, update_item

ITEM_NOT_FOUND_MESSAGE = "Este item não está mais na lista."


def household_items(user: User) -> QuerySet[Item]:
    """Only the logged-in person's household; no household means no items (ADR 0004)."""
    if user.household_id is None:
        return Item.objects.none()
    return Item.objects.filter(household_id=user.household_id).select_related(
        "created_by", "claimed_by"
    )


def get_own_item(user: User, pk: int) -> Item:
    """An item of another household answers exactly like one that does not exist."""
    item = household_items(user).filter(pk=pk).first()
    if item is None:
        raise NotFound(ITEM_NOT_FOUND_MESSAGE)
    return item


class ItemListView(ListAPIView):
    serializer_class = ItemSerializer

    def get_queryset(self) -> QuerySet[Item]:
        return household_items(self.request.user)  # Newest first: Item.Meta.ordering.

    def post(self, request: Request) -> Response:
        serializer = ItemSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        item = create_item(request.user, serializer.validated_data)
        return Response(ItemSerializer(item).data, status=status.HTTP_201_CREATED)


class ItemDetailView(APIView):
    def patch(self, request: Request, pk: int) -> Response:
        item = get_own_item(request.user, pk)
        serializer = ItemSerializer(item, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        update_item(item, serializer.validated_data)
        return Response(ItemSerializer(item).data)

    def delete(self, request: Request, pk: int) -> Response:
        get_own_item(request.user, pk).delete()
        return Response(status=status.HTTP_204_NO_CONTENT)
