from django.conf import settings
from django.http import HttpRequest, HttpResponse, JsonResponse
from django.views.decorators.http import require_GET


@require_GET
def health(request: HttpRequest) -> JsonResponse:
    return JsonResponse({"status": "ok"})


@require_GET
def frontend_index(request: HttpRequest) -> HttpResponse:
    index = settings.FRONTEND_DIST_DIR / "index.html"
    if not index.is_file():
        return HttpResponse(
            "Frontend não compilado. Rode `npm run build` em frontend/ "
            "ou use o servidor do Vite em desenvolvimento.",
            status=503,
            content_type="text/plain; charset=utf-8",
        )
    return HttpResponse(index.read_text(encoding="utf-8"))
