from django.urls import path

from items.views import (
    ItemClaimView,
    ItemDetailView,
    ItemListView,
    ItemPurchaseView,
    PurchasedItemsView,
)

urlpatterns = [
    path("items/", ItemListView.as_view(), name="items"),
    path("items/purchased/", PurchasedItemsView.as_view(), name="items-purchased"),
    path("items/<int:pk>/", ItemDetailView.as_view(), name="item"),
    path("items/<int:pk>/claim/", ItemClaimView.as_view(), name="item-claim"),
    path("items/<int:pk>/purchase/", ItemPurchaseView.as_view(), name="item-purchase"),
]
