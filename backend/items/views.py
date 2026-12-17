from django.db.models import QuerySet
from rest_framework import serializers, status
from rest_framework.generics import ListAPIView
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from items.buying import claim_item, clear_purchased, purchase_item, unclaim_item
from items.models import Item
from items.serializers import ItemSerializer
from items.services import create_item, get_own_item, household_items, update_item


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


class ItemClaimView(APIView):
    """Who will buy the item: PUT is "Eu compro", DELETE is "Desistir"."""

    def put(self, request: Request, pk: int) -> Response:
        return Response(ItemSerializer(claim_item(request.user, pk)).data)

    def delete(self, request: Request, pk: int) -> Response:
        return Response(ItemSerializer(unclaim_item(request.user, pk)).data)


class ItemPurchaseView(APIView):
    """PUT is "Comprei"."""

    def put(self, request: Request, pk: int) -> Response:
        return Response(ItemSerializer(purchase_item(request.user, pk)).data)


class PurchasedListSerializer(serializers.Serializer):
    list = serializers.ChoiceField(choices=Item.List.choices)


class PurchasedItemsView(APIView):
    """DELETE is "Limpar comprados" for one list, given as ?list=."""

    def delete(self, request: Request) -> Response:
        serializer = PurchasedListSerializer(data=request.query_params)
        serializer.is_valid(raise_exception=True)
        removed = clear_purchased(request.user, serializer.validated_data["list"])
        return Response({"removed": removed})
