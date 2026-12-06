from typing import Optional
import uuid

from fastapi import APIRouter, Depends
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.core.exceptions import ConflictError, ForbiddenError, NotFoundError
from app.core.security import create_action_token, decode_token, hash_password
from app.modules.auth.dependencies import CurrentUserContext, require_roles
from app.modules.users.models import OrganizationMember, Profile, User

router = APIRouter(prefix="/organizations", tags=["Organizations"])


class InviteMemberRequest(BaseModel):
    email: EmailStr
    full_name: str = Field(min_length=2, max_length=160)
    org_role: str = Field(default="sales_agent", pattern="^(admin|sales_agent|member)$")


class AcceptInvitationRequest(BaseModel):
    token: str
    password: Optional[str] = Field(default=None, min_length=8, max_length=128)


@router.get("/me")
def get_my_organization(
    ctx: CurrentUserContext = Depends(require_roles("agent", "agency", "developer", "admin")),
    db: Session = Depends(get_db),
) -> dict:
    if not ctx.organization:
        raise NotFoundError("Organization")
    members = (
        db.query(OrganizationMember)
        .filter(
            OrganizationMember.organization_id == ctx.organization.id,
            OrganizationMember.deleted_at.is_(None),
        )
        .all()
    )
    member_list = []
    for m in members:
        u = db.query(User).filter(User.id == m.user_id).first()
        member_list.append(
            {
                "id": str(m.id),
                "user_id": str(m.user_id),
                "email": u.email if u else m.invited_email,
                "full_name": u.profile.full_name if u and u.profile else (m.invited_email or "Invited Member"),
                "org_role": m.org_role,
                "status": m.status,
            }
        )
    return {
        "id": str(ctx.organization.id),
        "name": ctx.organization.name,
        "name_ar": ctx.organization.name_ar,
        "slug": ctx.organization.slug,
        "org_type": ctx.organization.org_type,
        "is_verified": ctx.organization.is_verified,
        "members": member_list,
    }


@router.post("/invitations", status_code=201)
def invite_member(
    payload: InviteMemberRequest,
    ctx: CurrentUserContext = Depends(require_roles("agency", "developer", "admin")),
    db: Session = Depends(get_db),
) -> dict:
    if not ctx.organization_id:
        raise ForbiddenError("You must belong to an organization to invite team members")
    if ctx.org_role not in ("owner", "admin") and ctx.user.role != "admin":
        raise ForbiddenError("Only organization owners or admins can invite members")

    email = payload.email.lower()
    existing_user = db.query(User).filter(User.email == email).first()
    if existing_user:
        existing_member = (
            db.query(OrganizationMember)
            .filter(
                OrganizationMember.organization_id == ctx.organization_id,
                OrganizationMember.user_id == existing_user.id,
            )
            .first()
        )
        if existing_member:
            raise ConflictError("User is already a member of this organization")
    else:
        existing_user = User(
            email=email,
            password_hash=hash_password(str(uuid.uuid4())),
            role="agent" if ctx.organization and ctx.organization.org_type == "agency" else "developer",
            is_active=True,
            is_verified=False,
            email_verified=False,
        )
        db.add(existing_user)
        db.flush()
        db.add(Profile(user_id=existing_user.id, full_name=payload.full_name))

    member = OrganizationMember(
        organization_id=ctx.organization_id,
        user_id=existing_user.id,
        org_role=payload.org_role,
        status="invited",
        invited_email=email,
    )
    db.add(member)
    db.commit()

    invite_token = create_action_token(f"{ctx.organization_id}:{existing_user.id}", "org_invite", expires_hours=72)
    return {
        "member_id": str(member.id),
        "email": email,
        "status": "invited",
        "invite_token_preview": invite_token,
    }


@router.post("/invitations/accept")
def accept_invitation(payload: AcceptInvitationRequest, db: Session = Depends(get_db)) -> dict:
    data = decode_token(payload.token)
    if data.get("type") != "org_invite":
        raise ForbiddenError("Invalid invitation token")
    org_id_str, user_id_str = data["sub"].split(":", 1)
    member = (
        db.query(OrganizationMember)
        .filter(
            OrganizationMember.organization_id == uuid.UUID(org_id_str),
            OrganizationMember.user_id == uuid.UUID(user_id_str),
        )
        .first()
    )
    if not member:
        raise NotFoundError("Invitation")
    member.status = "active"
    user = db.query(User).filter(User.id == uuid.UUID(user_id_str)).first()
    if user and payload.password:
        user.password_hash = hash_password(payload.password)
        user.email_verified = True
    db.commit()
    return {"message": "Invitation accepted", "organization_id": org_id_str}
