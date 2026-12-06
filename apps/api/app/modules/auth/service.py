import re
import uuid
from typing import Optional

from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.exceptions import ConflictError, EstoraError, UnauthorizedError
from app.core.security import (
    create_access_token,
    create_action_token,
    create_refresh_token,
    decode_token,
    hash_password,
    verify_password,
)
from app.modules.agents.models import AgentProfile
from app.modules.auth.schemas import (
    AuthTokenResponse,
    LoginRequest,
    ProfileUpdateRequest,
    RegisterRequest,
    UserSessionResponse,
)
from app.modules.developers.models import Developer
from app.modules.users.models import Organization, OrganizationMember, Profile, User


def _slugify(value: str) -> str:
    slug = re.sub(r"[^a-zA-Z0-9]+", "-", value.lower()).strip("-")
    return f"{slug or 'estora'}-{str(uuid.uuid4())[:6]}"


def build_user_session(db: Session, user: User) -> UserSessionResponse:
    membership = (
        db.query(OrganizationMember)
        .filter(
            OrganizationMember.user_id == user.id,
            OrganizationMember.status == "active",
            OrganizationMember.deleted_at.is_(None),
        )
        .first()
    )
    org = None
    if membership:
        org = db.query(Organization).filter(Organization.id == membership.organization_id).first()
    profile = user.profile
    return UserSessionResponse(
        id=str(user.id),
        email=user.email,
        full_name=profile.full_name if profile else user.email.split("@")[0],
        full_name_ar=profile.full_name_ar if profile else None,
        phone=profile.phone if profile else None,
        role=user.role,
        is_verified=user.is_verified,
        email_verified=user.email_verified,
        preferred_locale=user.preferred_locale,
        avatar_url=profile.avatar_url if profile else None,
        organization_id=str(org.id) if org else None,
        organization_name=org.name if org else None,
        organization_type=org.org_type if org else None,
    )


def register_user(db: Session, payload: RegisterRequest) -> AuthTokenResponse:
    existing = db.query(User).filter(User.email == payload.email.lower()).first()
    if existing:
        raise ConflictError("An account with this email already exists")

    user = User(
        email=payload.email.lower(),
        password_hash=hash_password(payload.password),
        role=payload.role,
        is_active=True,
        is_verified=False,
        email_verified=False,
        preferred_locale=payload.preferred_locale,
    )
    db.add(user)
    db.flush()

    profile = Profile(
        user_id=user.id,
        full_name=payload.full_name,
        full_name_ar=payload.full_name_ar or payload.full_name,
        phone=payload.phone,
    )
    db.add(profile)

    org_id: Optional[str] = None
    if payload.role in ("agent", "agency", "developer"):
        org_type = "developer" if payload.role == "developer" else "agency"
        org_name = payload.organization_name or f"{payload.full_name} {org_type.title()}"
        org = Organization(
            name=org_name,
            name_ar=payload.organization_name_ar or org_name,
            slug=_slugify(org_name),
            org_type=org_type,
            is_verified=False,
        )
        db.add(org)
        db.flush()

        member = OrganizationMember(
            organization_id=org.id,
            user_id=user.id,
            org_role="owner",
            status="active",
        )
        db.add(member)
        org_id = str(org.id)

        if payload.role in ("agent", "agency"):
            db.add(
                AgentProfile(
                    user_id=user.id,
                    organization_id=org.id,
                    title="Independent Property Advisor"
                    if payload.role == "agent"
                    else "Agency Managing Director",
                    title_ar="مستشار عقاري مستقل"
                    if payload.role == "agent"
                    else "مدير وكالة عقارية",
                    is_verified=False,
                )
            )
        elif payload.role == "developer":
            db.add(
                Developer(
                    organization_id=org.id,
                    name=org_name,
                    name_ar=payload.organization_name_ar or org_name,
                    slug=_slugify(org_name),
                    is_verified=False,
                )
            )

    db.commit()
    db.refresh(user)

    access = create_access_token(str(user.id), user.role, org_id)
    refresh = create_refresh_token(str(user.id))
    verify_token = create_action_token(str(user.id), "verify_email", expires_hours=48)
    settings = get_settings()

    return AuthTokenResponse(
        access_token=access,
        refresh_token=refresh,
        user=build_user_session(db, user),
        verification_token_preview=verify_token if settings.APP_ENV != "production" else None,
    )


def authenticate_user(db: Session, payload: LoginRequest) -> AuthTokenResponse:
    user = (
        db.query(User)
        .filter(User.email == payload.email.lower(), User.deleted_at.is_(None))
        .first()
    )
    if not user or not verify_password(payload.password, user.password_hash):
        raise UnauthorizedError("Invalid email or password")
    if not user.is_active:
        raise UnauthorizedError("This account has been deactivated")

    session_user = build_user_session(db, user)
    access = create_access_token(str(user.id), user.role, session_user.organization_id)
    refresh = create_refresh_token(str(user.id))
    return AuthTokenResponse(
        access_token=access,
        refresh_token=refresh,
        user=session_user,
    )


def refresh_user_token(db: Session, refresh_token: str) -> AuthTokenResponse:
    try:
        payload = decode_token(refresh_token)
        if payload.get("type") != "refresh":
            raise UnauthorizedError("Invalid refresh token")
        user_id = uuid.UUID(payload["sub"])
    except Exception:
        raise UnauthorizedError("Invalid or expired refresh token")

    user = db.query(User).filter(User.id == user_id, User.deleted_at.is_(None)).first()
    if not user or not user.is_active:
        raise UnauthorizedError("User account not found")

    session_user = build_user_session(db, user)
    access = create_access_token(str(user.id), user.role, session_user.organization_id)
    new_refresh = create_refresh_token(str(user.id))
    return AuthTokenResponse(
        access_token=access,
        refresh_token=new_refresh,
        user=session_user,
    )


def verify_user_email(db: Session, token: str) -> UserSessionResponse:
    try:
        payload = decode_token(token)
        if payload.get("type") != "verify_email":
            raise EstoraError("Invalid verification token", status_code=400, code="INVALID_TOKEN")
        user_id = uuid.UUID(payload["sub"])
    except EstoraError:
        raise
    except Exception:
        raise EstoraError("Invalid or expired verification token", status_code=400, code="INVALID_TOKEN")

    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise EstoraError("User not found", status_code=404, code="NOT_FOUND")
    user.email_verified = True
    db.commit()
    db.refresh(user)
    return build_user_session(db, user)


def update_user_profile(
    db: Session, user: User, payload: ProfileUpdateRequest
) -> UserSessionResponse:
    profile = user.profile
    if not profile:
        profile = Profile(user_id=user.id, full_name=user.email.split("@")[0])
        db.add(profile)
        db.flush()

    if payload.full_name is not None:
        profile.full_name = payload.full_name
    if payload.full_name_ar is not None:
        profile.full_name_ar = payload.full_name_ar
    if payload.phone is not None:
        profile.phone = payload.phone
    if payload.bio is not None:
        profile.bio = payload.bio
    if payload.bio_ar is not None:
        profile.bio_ar = payload.bio_ar
    if payload.preferred_locale is not None:
        user.preferred_locale = payload.preferred_locale
    if payload.notification_preferences is not None:
        profile.notification_preferences = payload.notification_preferences

    db.commit()
    db.refresh(user)
    return build_user_session(db, user)
