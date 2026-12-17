from django.contrib import admin

from items.models import Item


@admin.register(Item)
class ItemAdmin(admin.ModelAdmin):
    list_display = ("name", "list", "status", "household", "created_at")
    list_filter = ("list", "status")
    search_fields = ("name",)
    list_select_related = ("household",)
