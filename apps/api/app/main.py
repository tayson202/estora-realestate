import os
from contextlib import asynccontextmanager
from pathlib import Path
from threading import Lock

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from sqlalchemy import text

from app.core.config import get_settings
from app.core.db import SessionLocal, engine
from app.core.exceptions import register_exception_handlers
from app.core.logging import configure_logging
from app.core.models_registry import Base
from app.core.rate_limit import limiter
from app.core.seed import seed_database
from app.modules.administration.router import router as admin_router
from app.modules.agents.router import router as agents_router
from app.modules.ai.router import router as ai_router
from app.modules.analytics.router import router as analytics_router
from app.modules.auth.router import router as auth_router, users_router
from app.modules.developers.router import router as developers_router
from app.modules.favorites.router import router as favorites_router
from app.modules.inquiries.router import router as inquiries_router
from app.modules.locations.router import router as locations_router
from app.modules.organizations.router import router as organizations_router
from app.modules.projects.router import router as projects_router
from app.modules.properties.router import router as properties_router
from app.modules.subscriptions.router import router as subscriptions_router

settings = get_settings()
configure_logging(settings.DEBUG)

_db_init_lock = Lock()
_db_initialized = False


def ensure_db_ready() -> None:
    """Initializes schema & demo seed lazily if ASGI lifespan was bypassed (e.g. serverless)."""
    global _db_initialized
    if _db_initialized:
        return
    with _db_init_lock:
        if _db_initialized:
            return
        using_ephemeral_sqlite = bool(
            os.environ.get("VERCEL") and settings.DATABASE_URL.startswith("sqlite")
        )
        if settings.APP_ENV != "production" or using_ephemeral_sqlite:
            Base.metadata.create_all(bind=engine)
        if settings.APP_ENV in ("development", "demo") or using_ephemeral_sqlite:
            db = SessionLocal()
            try:
                seed_database(db)
            finally:
                db.close()
        _db_initialized = True


@asynccontextmanager
async def lifespan(_app: FastAPI):
    ensure_db_ready()
    yield


show_docs = settings.DEBUG or settings.APP_ENV != "production"

app = FastAPI(
    title="ESTORA Luxury Real Estate API",
    version="1.0.0",
    description="AI-Native Luxury Real Estate Platform API for Egypt",
    docs_url="/docs" if show_docs else None,
    redoc_url="/redoc" if show_docs else None,
    lifespan=lifespan,
)

app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "X-CSRF-Token"],
)


@app.middleware("http")
async def security_headers_middleware(request: Request, call_next):
    ensure_db_ready()
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    return response


register_exception_handlers(app)

upload_dir = Path(settings.LOCAL_UPLOAD_DIR)
upload_dir.mkdir(parents=True, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=str(upload_dir)), name="uploads")

api_prefix = settings.API_V1_PREFIX
app.include_router(auth_router, prefix=api_prefix)
app.include_router(users_router, prefix=api_prefix)
app.include_router(organizations_router, prefix=api_prefix)
app.include_router(locations_router, prefix=api_prefix)
app.include_router(properties_router, prefix=api_prefix)
app.include_router(projects_router, prefix=api_prefix)
app.include_router(developers_router, prefix=api_prefix)
app.include_router(agents_router, prefix=api_prefix)
app.include_router(favorites_router, prefix=api_prefix)
app.include_router(inquiries_router, prefix=api_prefix)
app.include_router(subscriptions_router, prefix=api_prefix)
app.include_router(analytics_router, prefix=api_prefix)
app.include_router(admin_router, prefix=api_prefix)
app.include_router(ai_router, prefix=api_prefix)


@app.get("/health")
def health_check():
    db = SessionLocal()
    try:
        db.execute(text("SELECT 1"))
    except Exception:
        return JSONResponse(
            status_code=503,
            content={"status": "unhealthy", "database": "unreachable", "service": "estora-api"},
        )
    finally:
        db.close()
    return {
        "status": "healthy",
        "database": "connected",
        "service": "estora-api",
        "version": "1.0.0",
    }
