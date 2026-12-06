from datetime import datetime, timedelta, timezone
from typing import Literal, Optional
import uuid

from fastapi import APIRouter, Depends
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.core.exceptions import ConflictError, ForbiddenError, NotFoundError
from app.modules.auth.dependencies import CurrentUserContext, get_current_user, get_optional_user, require_roles
from app.modules.inquiries.models import Appointment, Inquiry, Lead, LeadActivity
from app.modules.properties.models import Property

router = APIRouter(tags=["Inquiries, Leads & Appointments"])


class InquiryCreateRequest(BaseModel):
    property_id: uuid.UUID
    full_name: str = Field(min_length=2, max_length=160)
    email: EmailStr
    phone: str = Field(min_length=7, max_length=32)
    message: str = Field(min_length=10, max_length=2000)
    preferred_contact_method: Literal["phone", "whatsapp", "email"] = "phone"


class AppointmentCreateRequest(BaseModel):
    property_id: uuid.UUID
    client_name: str = Field(min_length=2, max_length=160)
    client_email: EmailStr
    client_phone: str = Field(min_length=7, max_length=32)
    scheduled_at: datetime
    duration_minutes: int = Field(default=45, ge=15, le=180)
    viewing_type: Literal["in_person", "video"] = "in_person"
    notes: Optional[str] = Field(default=None, max_length=1000)


class LeadUpdateRequest(BaseModel):
    stage: Literal["new", "contacted", "viewing_scheduled", "negotiating", "closed_won", "closed_lost"]
    notes: Optional[str] = Field(default=None, max_length=2000)


class LeadActivityCreateRequest(BaseModel):
    activity_type: Literal["note", "call", "status_change", "viewing"] = "note"
    summary: str = Field(min_length=3, max_length=1000)


@router.post("/inquiries", status_code=201)
def create_inquiry(
    payload: InquiryCreateRequest,
    ctx: Optional[CurrentUserContext] = Depends(get_optional_user),
    db: Session = Depends(get_db),
) -> dict:
    prop = (
        db.query(Property)
        .filter(Property.id == payload.property_id, Property.deleted_at.is_(None), Property.status == "published")
        .first()
    )
    if not prop:
        raise NotFoundError("Property")

    inquiry = Inquiry(
        property_id=prop.id,
        organization_id=prop.organization_id,
        buyer_user_id=ctx.user.id if ctx else None,
        full_name=payload.full_name,
        email=payload.email.lower(),
        phone=payload.phone,
        message=payload.message,
        preferred_contact_method=payload.preferred_contact_method,
        status="open",
    )
    db.add(inquiry)
    db.flush()

    lead = Lead(
        organization_id=prop.organization_id,
        property_id=prop.id,
        inquiry_id=inquiry.id,
        assigned_to_user_id=prop.assigned_agent_id or prop.created_by_user_id,
        client_name=payload.full_name,
        client_email=payload.email.lower(),
        client_phone=payload.phone,
        stage="new",
        source="property_inquiry",
        notes=payload.message,
    )
    db.add(lead)
    db.flush()
    db.add(
        LeadActivity(
            lead_id=lead.id,
            actor_user_id=ctx.user.id if ctx else None,
            activity_type="note",
            summary=f"Inquiry submitted for {prop.title}",
        )
    )
    db.commit()
    db.refresh(inquiry)
    return {
        "id": str(inquiry.id),
        "property_id": str(inquiry.property_id),
        "lead_id": str(lead.id),
        "status": inquiry.status,
        "created_at": inquiry.created_at.isoformat(),
    }


@router.get("/inquiries/mine")
def list_my_inquiries(
    ctx: CurrentUserContext = Depends(get_current_user), db: Session = Depends(get_db)
) -> list[dict]:
    items = (
        db.query(Inquiry)
        .filter(Inquiry.buyer_user_id == ctx.user.id, Inquiry.deleted_at.is_(None))
        .order_by(Inquiry.created_at.desc())
        .all()
    )
    result = []
    for inq in items:
        prop = db.query(Property).filter(Property.id == inq.property_id).first()
        result.append(
            {
                "id": str(inq.id),
                "property_id": str(inq.property_id),
                "property_title": prop.title if prop else "Residence",
                "property_slug": prop.slug if prop else "",
                "message": inq.message,
                "preferred_contact_method": inq.preferred_contact_method,
                "status": inq.status,
                "created_at": inq.created_at.isoformat(),
            }
        )
    return result


@router.post("/appointments", status_code=201)
def schedule_appointment(
    payload: AppointmentCreateRequest,
    ctx: Optional[CurrentUserContext] = Depends(get_optional_user),
    db: Session = Depends(get_db),
) -> dict:
    prop = (
        db.query(Property)
        .filter(Property.id == payload.property_id, Property.deleted_at.is_(None), Property.status == "published")
        .first()
    )
    if not prop:
        raise NotFoundError("Property")

    scheduled = payload.scheduled_at
    if scheduled.tzinfo is None:
        scheduled = scheduled.replace(tzinfo=timezone.utc)

    agent_id = prop.assigned_agent_id or prop.created_by_user_id
    req_start = scheduled
    req_end = scheduled + timedelta(minutes=payload.duration_minutes)

    # Check overlapping confirmed/requested appointments for the assigned agent OR property
    existing_appts = (
        db.query(Appointment)
        .filter(
            Appointment.status.in_(["requested", "confirmed"]),
            Appointment.deleted_at.is_(None),
            (Appointment.assigned_agent_id == agent_id) | (Appointment.property_id == prop.id),
        )
        .all()
    )
    for appt in existing_appts:
        a_start = appt.scheduled_at
        if a_start.tzinfo is None:
            a_start = a_start.replace(tzinfo=timezone.utc)
        a_end = a_start + timedelta(minutes=appt.duration_minutes)
        if req_start < a_end and req_end > a_start:
            raise ConflictError(
                "Selected viewing slot conflicts with an existing scheduled appointment. Please choose another time."
            )

    appointment = Appointment(
        property_id=prop.id,
        organization_id=prop.organization_id,
        buyer_user_id=ctx.user.id if ctx else None,
        assigned_agent_id=agent_id,
        client_name=payload.client_name,
        client_email=payload.client_email.lower(),
        client_phone=payload.client_phone,
        scheduled_at=scheduled,
        duration_minutes=payload.duration_minutes,
        viewing_type=payload.viewing_type,
        status="confirmed",
        notes=payload.notes,
    )
    db.add(appointment)
    db.flush()

    lead = Lead(
        organization_id=prop.organization_id,
        property_id=prop.id,
        assigned_to_user_id=agent_id,
        client_name=payload.client_name,
        client_email=payload.client_email.lower(),
        client_phone=payload.client_phone,
        stage="viewing_scheduled",
        source="private_viewing",
        notes=payload.notes,
    )
    db.add(lead)
    db.commit()
    db.refresh(appointment)
    return {
        "id": str(appointment.id),
        "property_id": str(appointment.property_id),
        "scheduled_at": appointment.scheduled_at.isoformat(),
        "duration_minutes": appointment.duration_minutes,
        "viewing_type": appointment.viewing_type,
        "status": appointment.status,
    }


@router.get("/appointments/mine")
def list_my_appointments(
    ctx: CurrentUserContext = Depends(get_current_user), db: Session = Depends(get_db)
) -> list[dict]:
    query = db.query(Appointment).filter(Appointment.deleted_at.is_(None))
    if ctx.user.role == "buyer":
        query = query.filter(Appointment.buyer_user_id == ctx.user.id)
    elif ctx.user.role in ("agent", "agency", "developer"):
        query = query.filter(Appointment.organization_id == ctx.organization_id)
    appts = query.order_by(Appointment.scheduled_at.asc()).all()
    results = []
    for a in appts:
        prop = db.query(Property).filter(Property.id == a.property_id).first()
        results.append(
            {
                "id": str(a.id),
                "property_id": str(a.property_id),
                "property_title": prop.title if prop else "Residence",
                "property_slug": prop.slug if prop else "",
                "client_name": a.client_name,
                "client_email": a.client_email,
                "client_phone": a.client_phone,
                "scheduled_at": a.scheduled_at.isoformat(),
                "duration_minutes": a.duration_minutes,
                "viewing_type": a.viewing_type,
                "status": a.status,
            }
        )
    return results


@router.patch("/appointments/{appointment_id}/cancel")
def cancel_appointment(
    appointment_id: uuid.UUID,
    ctx: CurrentUserContext = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    appt = db.query(Appointment).filter(Appointment.id == appointment_id).first()
    if not appt:
        raise NotFoundError("Appointment")
    if (
        ctx.user.role != "admin"
        and appt.buyer_user_id != ctx.user.id
        and appt.organization_id != ctx.organization_id
    ):
        raise ForbiddenError("Cannot cancel another user's appointment")
    appt.status = "cancelled"
    db.commit()
    return {"id": str(appt.id), "status": appt.status}


@router.get("/leads")
def list_org_leads(
    ctx: CurrentUserContext = Depends(require_roles("agent", "agency", "developer", "admin")),
    db: Session = Depends(get_db),
) -> list[dict]:
    query = db.query(Lead).filter(Lead.deleted_at.is_(None))
    if ctx.user.role != "admin":
        query = query.filter(Lead.organization_id == ctx.organization_id)
    leads = query.order_by(Lead.created_at.desc()).all()
    out = []
    for ld in leads:
        prop = db.query(Property).filter(Property.id == ld.property_id).first() if ld.property_id else None
        out.append(
            {
                "id": str(ld.id),
                "property_id": str(ld.property_id) if ld.property_id else None,
                "property_title": prop.title if prop else None,
                "client_name": ld.client_name,
                "client_email": ld.client_email,
                "client_phone": ld.client_phone,
                "stage": ld.stage,
                "source": ld.source,
                "notes": ld.notes,
                "created_at": ld.created_at.isoformat(),
                "activities": [
                    {
                        "id": str(act.id),
                        "activity_type": act.activity_type,
                        "summary": act.summary,
                        "created_at": act.created_at.isoformat(),
                    }
                    for act in ld.activities
                ],
            }
        )
    return out


@router.patch("/leads/{lead_id}")
def update_lead_stage(
    lead_id: uuid.UUID,
    payload: LeadUpdateRequest,
    ctx: CurrentUserContext = Depends(require_roles("agent", "agency", "developer", "admin")),
    db: Session = Depends(get_db),
) -> dict:
    lead = db.query(Lead).filter(Lead.id == lead_id, Lead.deleted_at.is_(None)).first()
    if not lead:
        raise NotFoundError("Lead")
    if ctx.user.role != "admin" and lead.organization_id != ctx.organization_id:
        raise ForbiddenError("Cannot access another organization's lead")
    old_stage = lead.stage
    lead.stage = payload.stage
    if payload.notes is not None:
        lead.notes = payload.notes
    db.add(
        LeadActivity(
            lead_id=lead.id,
            actor_user_id=ctx.user.id,
            activity_type="status_change",
            summary=f"Stage changed from {old_stage} to {payload.stage}",
        )
    )
    db.commit()
    return {"id": str(lead.id), "stage": lead.stage}


@router.post("/leads/{lead_id}/activities", status_code=201)
def add_lead_activity(
    lead_id: uuid.UUID,
    payload: LeadActivityCreateRequest,
    ctx: CurrentUserContext = Depends(require_roles("agent", "agency", "developer", "admin")),
    db: Session = Depends(get_db),
) -> dict:
    lead = db.query(Lead).filter(Lead.id == lead_id, Lead.deleted_at.is_(None)).first()
    if not lead:
        raise NotFoundError("Lead")
    if ctx.user.role != "admin" and lead.organization_id != ctx.organization_id:
        raise ForbiddenError("Cannot access another organization's lead")
    act = LeadActivity(
        lead_id=lead.id,
        actor_user_id=ctx.user.id,
        activity_type=payload.activity_type,
        summary=payload.summary,
    )
    db.add(act)
    db.commit()
    db.refresh(act)
    return {"id": str(act.id), "activity_type": act.activity_type, "summary": act.summary}
