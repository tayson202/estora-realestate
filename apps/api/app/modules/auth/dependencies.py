from typing import Callable, Optional
import uuid

from fastapi import Depends, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.core.exceptions import ForbiddenError, UnauthorizedError
from app.core.security import decode_token
from app.modules.users.models import Organization, OrganizationMember, User

bearer_scheme = HTTPBearer(auto_error=False)


class CurrentUserContext:
    def __init__(
        self,
        user: User,
        organization_id: Optional[uuid.UUID] = None,
        organization: Optional[Organization] = None,
        org_role: Optional[str] = None,
    ) -> None:
        self.user = user
        self.organization_id = organization_id
        self.organization = organization
        self.org_role = org_role


def _extract_token(
    request: Request,
    credentials: Optional[HTTPAuthorizationCredentials],
) -> Optional[str]:
    if credentials and credentials.credentials:
        return credentials.credentials
    return request.cookies.get("estora_access_token")


def get_optional_user(
    request: Request,
    db: Session = Depends(get_db),
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
) -> Optional[CurrentUserContext]:
    token = _extract_token(request, credentials)
    if not token:
        return None
    try:
        payload = decode_token(token)
        if payload.get("type") != "access":
            return None
        user_id = uuid.UUID(payload["sub"])
    except Exception:
        return None

    user = db.query(User).filter(User.id == user_id, User.deleted_at.is_(None)).first()
    if not user or not user.is_active:
        return None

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

    return CurrentUserContext(
        user=user,
        organization_id=membership.organization_id if membership else None,
        organization=org,
        org_role=membership.org_role if membership else None,
    )


def get_current_user(
    ctx: Optional[CurrentUserContext] = Depends(get_optional_user),
) -> CurrentUserContext:
    if not ctx:
        raise UnauthorizedError("Valid authentication credentials are required")
    return ctx


def require_roles(*allowed_roles: str) -> Callable[[CurrentUserContext], CurrentUserContext]:
    def _checker(ctx: CurrentUserContext = Depends(get_current_user)) -> CurrentUserContext:
        if ctx.user.role not in allowed_roles:
            raise ForbiddenError(
                f"Role '{ctx.user.role}' is not authorized to access this resource"
            )
        return ctx

    return _checker
