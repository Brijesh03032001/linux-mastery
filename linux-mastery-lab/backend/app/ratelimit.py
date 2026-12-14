"""In-memory sliding-window rate limiter. For several API instances, back this with Redis."""

import time
from collections import defaultdict, deque

from fastapi import Request
from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware

from .config import get_settings


# Module-level so tests (and an admin hook) can reset it.
HITS: dict[tuple[str, str], deque[float]] = defaultdict(deque)


class RateLimiter(BaseHTTPMiddleware):

    async def dispatch(self, request: Request, call_next):  # noqa: ANN001
        s = get_settings()
        bucket = "auth" if request.url.path.startswith("/auth") else "api"
        limit = s.auth_rate_limit_per_minute if bucket == "auth" else s.rate_limit_per_minute
        client = request.client.host if request.client else "unknown"
        key = (client, bucket)
        now = time.monotonic()
        q = HITS[key]
        while q and now - q[0] > 60:
            q.popleft()
        if len(q) >= limit:
            retry = max(1, int(60 - (now - q[0])))
            return JSONResponse({"detail": "Too many requests"}, status_code=429, headers={"Retry-After": str(retry)})
        q.append(now)
        return await call_next(request)
