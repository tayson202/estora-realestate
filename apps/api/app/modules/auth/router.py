import uuid

from fastapi import APIRouter, Depends, Request, Response
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.db import get_db
from app.core.exceptions import EstoraError, UnauthorizedError
from app.core.rate_limit import limiter
from app.core.security import create_action_token, decode_token, hash_password
from app.modules.auth.dependencies import CurrentUserContext, get_current_user
from app.modules.auth.schemas import (
    AuthTokenResponse,
    ForgotPasswordRequest,
    LoginRequest,
    ProfileUpdateRequest,
    RefreshRequest,
    RegisterRequest,
    ResetPasswordRequest,
    UserSessionResponse,
    VerifyEmailRequest,
)
from app.modules.auth.service import (
    authenticate_user,
    build_user_session,
    refresh_user_token,
    register_user,
    update_user_profile,
    verify_user_email,
)
from app.modules.users.models import User

router = APIRouter(prefix="/auth", tags=["Authentication"])
users_router = APIRouter(prefix="/users", tags=["Users"])


def _set_auth_cookies(response: Response, access_token: str, refresh_token: str) -> None:
    settings = get_settings()
    response.set_cookie(
        key="estora_access_token",
        value=access_token,
        httponly=True,
        secure=settings.COOKIE_SECURE,
        samesite=settings.COOKIE_SAMESITE,
        max_age=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        path="/",
    )
    response.set_cookie(
        key="estora_refresh_token",
        value=refresh_token,
        httponly=True,
        secure=settings.COOKIE_SECURE,
        samesite=settings.COOKIE_SAMESITE,
        max_age=settings.REFRESH_TOKEN_EXPIRE_DAYS * 86400,
        path="/",
    )


@router.post("/register", response_model=AuthTokenResponse, status_code=201)
@limiter.limit("10/minute")
def register(
    request: Request,
    payload: RegisterRequest,
    response: Response,
    db: Session = Depends(get_db),
) -> AuthTokenResponse:
    result = register_user(db, payload)
    _set_auth_cookies(response, result.access_token, result.refresh_token)
    return result


@router.post("/login", response_model=AuthTokenResponse)
@limiter.limit("10/minute")
def login(
    request: Request,
    payload: LoginRequest,
    response: Response,
    db: Session = Depends(get_db),
) -> AuthTokenResponse:
    result = authenticate_user(db, payload)
    _set_auth_cookies(response, result.access_token, result.refresh_token)
    return result


@router.post("/logout")
def logout(response: Response) -> dict:
    response.delete_cookie("estora_access_token", path="/")
    response.delete_cookie("estora_refresh_token", path="/")
    return {"message": "Logged out successfully"}


@router.post("/refresh", response_model=AuthTokenResponse)
def refresh(
    request: Request,
    response: Response,
    payload: RefreshRequest = RefreshRequest(),
    db: Session = Depends(get_db),
) -> AuthTokenResponse:
    token = payload.refresh_token or request.cookies.get("estora_refresh_token")
    if not token:
        raise UnauthorizedError("Refresh token is missing")
    result = refresh_user_token(db, token)
    _set_auth_cookies(response, result.access_token, result.refresh_token)
    return result


@router.post("/verify-email", response_model=UserSessionResponse)
def verify_email(payload: VerifyEmailRequest, db: Session = Depends(get_db)) -> UserSessionResponse:
    return verify_user_email(db, payload.token)


@router.post("/forgot-password")
@limiter.limit("5/minute")
def forgot_password(
    request: Request,
    response: Response,
    payload: ForgotPasswordRequest,
    db: Session = Depends(get_db),
) -> dict:
    user = db.query(User).filter(User.email == payload.email.lower()).first()
    settings = get_settings()
    reset_token = None
    if user:
        reset_token = create_action_token(str(user.id), "reset_password", expires_hours=2)
    return {
        "message": "If an account with that email exists, password reset instructions have been issued.",
        "reset_token_preview": reset_token if settings.APP_ENV != "production" else None,
    }


@router.post("/reset-password")
@limiter.limit("5/minute")
def reset_password(
    request: Request,
    response: Response,
    payload: ResetPasswordRequest,
    db: Session = Depends(get_db),
) -> dict:
    try:
        token_data = decode_token(payload.token)
        if token_data.get("type") != "reset_password":
            raise EstoraError("Invalid reset token", status_code=400, code="INVALID_TOKEN")
        user_id = uuid.UUID(token_data["sub"])
    except EstoraError:
        raise
    except Exception:
        raise EstoraError("Invalid or expired reset token", status_code=400, code="INVALID_TOKEN")

    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise EstoraError("User not found", status_code=404, code="NOT_FOUND")
    user.password_hash = hash_password(payload.new_password)
    db.commit()
    return {"message": "Password has been reset successfully"}


@users_router.get("/me", response_model=UserSessionResponse)
def get_me(
    ctx: CurrentUserContext = Depends(get_current_user), db: Session = Depends(get_db)
) -> UserSessionResponse:
    return build_user_session(db, ctx.user)


@users_router.patch("/me", response_model=UserSessionResponse)
def patch_me(
    payload: ProfileUpdateRequest,
    ctx: CurrentUserContext = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> UserSessionResponse:
    return update_user_profile(db, ctx.user, payload)
