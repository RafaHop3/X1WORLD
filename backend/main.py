"""
X1WORLD — FastAPI Application Entry Point
Registers all routers, middleware, and lifecycle events.
"""
import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from backend.config import settings
from backend.security.rate_limiter import RateLimitMiddleware
from backend.auth.router import router as auth_router
from backend.ws.router import router as ws_router
from backend.signaling.router import router as signaling_router
from backend.matchmaking.router import router as matchmaking_router
from backend.api.meta import router as meta_router

logger = logging.getLogger(__name__)

# ─── Lifespan ─────────────────────────────────────────────────────────────────
@asynccontextmanager
async def lifespan(app: FastAPI):
    """
    Startup: initialise shared resources.
    Shutdown: clean up connections gracefully.
    """
    logger.info("[X1WORLD] Starting in '%s' mode.", settings.APP_ENV)
    yield
    logger.info("[X1WORLD] Shutting down.")


# ─── App ──────────────────────────────────────────────────────────────────────
app = FastAPI(
    title="X1WORLD Game Backend",
    description=(
        "Zero-Cost & High-Security multiplayer game backend. "
        "Implements JWT rotation, WebSocket turn-based games, "
        "WebRTC P2P signaling, matchmaking, and anti-replay protection."
    ),
    version="1.0.0",
    lifespan=lifespan,
    # Disable docs in production for security
    docs_url="/docs" if settings.APP_ENV != "production" else None,
    redoc_url="/redoc" if settings.APP_ENV != "production" else None,
)

# ─── Middleware ────────────────────────────────────────────────────────────────
app.add_middleware(RateLimitMiddleware)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ─── Routers ──────────────────────────────────────────────────────────────────
app.include_router(auth_router)
app.include_router(matchmaking_router)
app.include_router(ws_router)
app.include_router(signaling_router)
app.include_router(meta_router)


# ─── Health Check (anti-cold-start ping target) ───────────────────────────────
@app.get("/health", tags=["infra"])
async def health():
    """
    Lightweight endpoint pinged every 10 minutes by cron-job.org
    to prevent the Render.com free-tier server from sleeping.
    """
    return JSONResponse({"status": "ok", "app": settings.APP_NAME})


# ─── Root ─────────────────────────────────────────────────────────────────────
@app.get("/", tags=["infra"])
async def root():
    return {"message": f"Welcome to {settings.APP_NAME} API. See /docs for endpoints."}
