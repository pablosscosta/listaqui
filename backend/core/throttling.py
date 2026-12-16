import math

from rest_framework.exceptions import Throttled
from rest_framework.request import Request
from rest_framework.throttling import SimpleRateThrottle
from rest_framework.views import APIView

THROTTLED_MESSAGE = "Muitas tentativas. Espere um minuto e tente de novo."


class PerIpRateThrottle(SimpleRateThrottle):
    """Counts requests per IP, logged in or not. Subclasses set the `scope`."""

    def get_cache_key(self, request: Request, view: APIView) -> str:
        return self.cache_format % {"scope": self.scope, "ident": self.get_ident(request)}


class FriendlyThrottleMixin:
    """Answers 429 with a plain message (without DRF's "available in N s" suffix)."""

    def throttled(self, request: Request, wait: float | None) -> None:
        exc = Throttled(detail=THROTTLED_MESSAGE)
        exc.wait = math.ceil(wait) if wait is not None else None  # Keeps Retry-After.
        raise exc
