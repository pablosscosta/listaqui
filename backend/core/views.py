from django.conf import settings
from django.http import Http404, HttpRequest, HttpResponse, JsonResponse
from django.views.decorators.http import require_GET


@require_GET
def health(request: HttpRequest) -> JsonResponse:
    return JsonResponse({"status": "ok"})


def _compiled_page(relative_path: str) -> HttpResponse:
    """Serves an HTML page of the frontend build, or explains why it is missing."""
    page = settings.FRONTEND_DIST_DIR / relative_path
    if not page.is_file():
        return HttpResponse(
            "Frontend não compilado. Rode `npm run build` em frontend/ "
            "ou use o servidor do Vite em desenvolvimento.",
            status=503,
            content_type="text/plain; charset=utf-8",
        )
    return HttpResponse(page.read_text(encoding="utf-8"))


@require_GET
def frontend_index(request: HttpRequest) -> HttpResponse:
    return _compiled_page("index.html")


@require_GET
def about_page(request: HttpRequest) -> HttpResponse:
    """Static presentation page (spec 0006): a separate entry of the build, outside the app."""
    return _compiled_page("sobre/index.html")


@require_GET
def privacy_page(request: HttpRequest) -> HttpResponse:
    """Static privacy notice (issue #13), built and served like the presentation page."""
    return _compiled_page("privacidade/index.html")


# Files of the PWA that must live at the site root: the service worker only controls pages under
# its own path, and the manifest is linked from index.html. Without these views, both paths would
# fall into frontend_index and answer index.html.
PWA_ROOT_FILES = {
    "sw.js": "text/javascript; charset=utf-8",
    "manifest.webmanifest": "application/manifest+json",
}


@require_GET
def pwa_root_file(request: HttpRequest, name: str) -> HttpResponse:
    path = settings.FRONTEND_DIST_DIR / name
    if not path.is_file():
        raise Http404(f"{name} não existe: o frontend não foi compilado.")
    response = HttpResponse(path.read_bytes(), content_type=PWA_ROOT_FILES[name])
    # The browser checks for a new version on every visit instead of trusting a stored copy.
    response["Cache-Control"] = "no-cache"
    return response
