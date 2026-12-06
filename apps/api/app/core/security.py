from datetime import datetime, timedelta, timezone
from typing import Any, Dict, Optional
import uuid

import bcrypt
import jwt

from app.core.config import get_settings

_DEV_DEFAULT_SECRET = "dev-only-change-in-production-estora-64-byte-secret-key-2026"


def _get_signing_secret() -> str:
    settings = get_settings()
    if settings.APP_ENV == "production" and (
        not settings.JWT_SECRET_KEY
        or settings.JWT_SECRET_KEY == _DEV_DEFAULT_SECRET
        or len(settings.JWT_SECRET_KEY) < 32
    ):
        raise RuntimeError(
            "FATAL: A strong JWT_SECRET_KEY (>= 32 chars) must be set in production."
        )
    return settings.JWT_SECRET_KEY


def hash_password(password: str) -> str:
    salt = bcrypt.gensalt()
    return bcrypt.hashpw(password.encode("utf-8"), salt).decode("utf-8")


def verify_password(password: str, password_hash: str) -> bool:
    try:
        return bcrypt.checkpw(password.encode("utf-8"), password_hash.encode("utf-8"))
    except Exception:
        return False


def create_access_token(
    subject: str,
    role: str,
    organization_id: Optional[str] = None,
    expires_delta: Optional[timedelta] = None,
) -> str:
    settings = get_settings()
    now = datetime.now(timezone.utc)
    expire = now + (expires_delta or timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES))
    payload: Dict[str, Any] = {
        "sub": subject,
        "role": role,
        "org_id": organization_id,
        "type": "access",
        "jti": str(uuid.uuid4()),
        "iat": now,
        "exp": expire,
    }
    return jwt.encode(payload, _get_signing_secret(), algorithm="HS256")


def create_refresh_token(subject: str) -> str:
    settings = get_settings()
    now = datetime.now(timezone.utc)
    expire = now + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS)
    payload: Dict[str, Any] = {
        "sub": subject,
        "type": "refresh",
        "jti": str(uuid.uuid4()),
        "iat": now,
        "exp": expire,
    }
    return jwt.encode(payload, _get_signing_secret(), algorithm="HS256")


def create_action_token(subject: str, purpose: str, expires_hours: int = 24) -> str:
    now = datetime.now(timezone.utc)
    payload: Dict[str, Any] = {
        "sub": subject,
        "type": purpose,
        "jti": str(uuid.uuid4()),
        "iat": now,
        "exp": now + timedelta(hours=expires_hours),
    }
    return jwt.encode(payload, _get_signing_secret(), algorithm="HS256")


def decode_token(token: str) -> Dict[str, Any]:
    """Strictly enforces HS256 to prevent algorithm confusion / 'alg: none' attacks."""
    return jwt.decode(
        token,
        _get_signing_secret(),
        algorithms=["HS256"],
        options={"require": ["exp", "sub", "type"]},
    )
