from typing import TYPE_CHECKING

from rest_framework.permissions import SAFE_METHODS
from rest_framework.request import Request
from rest_framework.throttling import SimpleRateThrottle, UserRateThrottle

if TYPE_CHECKING:
    # Only for type hints: DEFAULT_THROTTLE_CLASSES loads this module while DRF's views load.
    from rest_framework.views import APIView


class PerIpRateThrottle(SimpleRateThrottle):
    """Counts requests per IP, logged in or not. Subclasses set the `scope`."""

    def get_cache_key(self, request: Request, view: "APIView") -> str:
        return self.cache_format % {"scope": self.scope, "ident": self.get_ident(request)}


class WritesRateThrottle(UserRateThrottle):
    """Counts each person's changes (spec 0007); reads, such as the 10 s polling, are free."""

    scope = "writes"

    def allow_request(self, request: Request, view: "APIView") -> bool:
        if request.method in SAFE_METHODS:
            return True
        return super().allow_request(request, view)
