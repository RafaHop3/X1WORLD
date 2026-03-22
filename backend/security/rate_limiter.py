"""
X1WORLD — Rate Limiter Middleware
Sliding window rate limiting per client IP address.
Rejects with HTTP 429 after exceeding RATE_LIMIT_PER_MINUTE requests per minute.
"""
import time
from collections import defaultdict, deque

from fastapi import Request, Response
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.responses import JSONResponse

from backend.config import settings


class RateLimitMiddleware(BaseHTTPMiddleware):
    """
    Sliding window rate limiter.
    Each IP gets a deque of timestamps; entries older than 60 s are evicted.
    If the window has >= RATE_LIMIT_PER_MINUTE entries, the request is rejected.
    """

    def __init__(self, app, limit: int = settings.RATE_LIMIT_PER_MINUTE):
        super().__init__(app)
        self._limit = limit
        self._windows: dict[str, deque] = defaultdict(deque)

    def _get_ip(self, request: Request) -> str:
        # Respect reverse-proxy headers
        forwarded = request.headers.get("X-Forwarded-For")
        if forwarded:
            return forwarded.split(",")[0].strip()
        return request.client.host if request.client else "unknown"

    async def dispatch(self, request: Request, call_next):
        # Skip rate limiting for the health check endpoint
        if request.url.path == "/health":
            return await call_next(request)

        ip = self._get_ip(request)
        now = time.monotonic()
        window = self._windows[ip]

        # Evict timestamps older than 60 seconds
        while window and window[0] < now - 60:
            window.popleft()

        if len(window) >= self._limit:
            return JSONResponse(
                status_code=429,
                content={
                    "detail": f"Rate limit exceeded. Max {self._limit} requests/minute."
                },
                headers={"Retry-After": "60"},
            )

        window.append(now)
        return await call_next(request)
