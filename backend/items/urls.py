from django.urls import path

from items.views import ItemDetailView, ItemListView

urlpatterns = [
    path("items/", ItemListView.as_view(), name="items"),
    path("items/<int:pk>/", ItemDetailView.as_view(), name="item"),
]
