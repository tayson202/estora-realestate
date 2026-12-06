import re
from typing import List, Optional
import uuid

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.core.exceptions import ForbiddenError, NotFoundError
from app.modules.auth.dependencies import CurrentUserContext, require_roles
from app.modules.developers.models import Developer
from app.modules.projects.models import Compound, Project, ProjectUnit

router = APIRouter(prefix="/projects", tags=["Projects"])


class ProjectCreateRequest(BaseModel):
    name: str = Field(min_length=3, max_length=200)
    name_ar: Optional[str] = Field(default=None, max_length=200)
    city: str = Field(min_length=2, max_length=120)
    city_ar: Optional[str] = Field(default=None, max_length=120)
    area_name: str = Field(min_length=2, max_length=160)
    area_name_ar: Optional[str] = Field(default=None, max_length=160)
    starting_price_egp: float = Field(gt=0)
    delivery_year: int = Field(ge=2024, le=2040)
    installment_years: int = Field(ge=0, le=20, default=8)
    down_payment_percent: float = Field(ge=0, le=100, default=10.0)
    hero_image_url: str = Field(default="/images/properties/compound-masterplan-capital.jpg", max_length=512)
    masterplan_summary: str = Field(min_length=10, max_length=3000)
    masterplan_summary_ar: Optional[str] = Field(default=None, max_length=3000)


class CompoundCreateRequest(BaseModel):
    name: str = Field(min_length=2, max_length=200)
    name_ar: Optional[str] = None
    phase_label: Optional[str] = None
    amenities: List[str] = Field(default_factory=list)


class UnitCreateRequest(BaseModel):
    compound_id: Optional[str] = None
    building_id: Optional[str] = None
    assigned_agent_id: Optional[str] = None
    unit_code: str = Field(min_length=2, max_length=64)
    unit_type: str = Field(min_length=2, max_length=64)
    floor_number: int = Field(ge=0, le=100, default=1)
    area_sqm: float = Field(gt=10, le=50_000)
    bedrooms: int = Field(ge=0, le=30)
    bathrooms: int = Field(ge=0, le=30)
    price_egp: float = Field(gt=0)
    finishing_status: str = "semi_finished"
    availability_status: str = "available"
    payment_plan: dict = Field(default_factory=dict)


def _serialize_project(p: Project, db: Session) -> dict:
    dev = db.query(Developer).filter(Developer.id == p.developer_id).first()
    total_units = len(p.units)
    available_units = sum(1 for u in p.units if u.availability_status == "available")
    return {
        "id": str(p.id),
        "slug": p.slug,
        "name": p.name,
        "name_ar": p.name_ar,
        "city": p.city,
        "city_ar": p.city_ar,
        "area_name": p.area_name,
        "area_name_ar": p.area_name_ar,
        "developer_id": str(p.developer_id),
        "developer_name": dev.name if dev else "ESTORA Partner Developer",
        "developer_name_ar": dev.name_ar if dev else "مطور معتمد",
        "starting_price_egp": float(p.starting_price_egp),
        "delivery_year": p.delivery_year,
        "installment_years": p.installment_years,
        "down_payment_percent": p.down_payment_percent,
        "hero_image_url": p.hero_image_url,
        "masterplan_summary": p.masterplan_summary,
        "masterplan_summary_ar": p.masterplan_summary_ar,
        "total_units": total_units,
        "available_units": available_units,
        "is_featured": p.is_featured,
    }


@router.get("")
def list_projects(db: Session = Depends(get_db)) -> list[dict]:
    projects = db.query(Project).filter(Project.deleted_at.is_(None)).order_by(Project.is_featured.desc()).all()
    return [_serialize_project(p, db) for p in projects]


@router.get("/{id_or_slug}")
def get_project_detail(id_or_slug: str, db: Session = Depends(get_db)) -> dict:
    project = None
    try:
        project = db.query(Project).filter(Project.id == uuid.UUID(id_or_slug)).first()
    except ValueError:
        project = db.query(Project).filter(Project.slug == id_or_slug).first()
    if not project:
        raise NotFoundError("Project")
    data = _serialize_project(project, db)
    data["compounds"] = [
        {
            "id": str(c.id),
            "name": c.name,
            "name_ar": c.name_ar,
            "phase_label": c.phase_label,
            "amenities": c.amenities,
            "buildings": [
                {"id": str(b.id), "code": b.code, "floors_count": b.floors_count, "delivery_quarter": b.delivery_quarter}
                for b in c.buildings
            ],
        }
        for c in project.compounds
    ]
    data["units"] = [
        {
            "id": str(u.id),
            "unit_code": u.unit_code,
            "unit_type": u.unit_type,
            "floor_number": u.floor_number,
            "area_sqm": u.area_sqm,
            "bedrooms": u.bedrooms,
            "bathrooms": u.bathrooms,
            "price_egp": float(u.price_egp),
            "finishing_status": u.finishing_status,
            "availability_status": u.availability_status,
            "payment_plan": u.payment_plan,
        }
        for u in project.units
    ]
    return data


@router.post("", status_code=201)
def create_project(
    payload: ProjectCreateRequest,
    ctx: CurrentUserContext = Depends(require_roles("developer", "admin")),
    db: Session = Depends(get_db),
) -> dict:
    if not ctx.organization_id:
        raise ForbiddenError("Developer organization required")
    dev = db.query(Developer).filter(Developer.organization_id == ctx.organization_id).first()
    if not dev:
        raise NotFoundError("Developer")

    slug = re.sub(r"[^a-zA-Z0-9]+", "-", payload.name.lower()).strip("-") + f"-{str(uuid.uuid4())[:6]}"
    project = Project(
        organization_id=ctx.organization_id,
        developer_id=dev.id,
        name=payload.name,
        name_ar=payload.name_ar or payload.name,
        slug=slug,
        city=payload.city,
        city_ar=payload.city_ar or payload.city,
        area_name=payload.area_name,
        area_name_ar=payload.area_name_ar or payload.area_name,
        starting_price_egp=payload.starting_price_egp,
        delivery_year=payload.delivery_year,
        installment_years=payload.installment_years,
        down_payment_percent=payload.down_payment_percent,
        hero_image_url=payload.hero_image_url,
        masterplan_summary=payload.masterplan_summary,
        masterplan_summary_ar=payload.masterplan_summary_ar or payload.masterplan_summary,
    )
    db.add(project)
    db.commit()
    db.refresh(project)
    return _serialize_project(project, db)


@router.post("/{project_id}/compounds", status_code=201)
def add_compound(
    project_id: uuid.UUID,
    payload: CompoundCreateRequest,
    ctx: CurrentUserContext = Depends(require_roles("developer", "admin")),
    db: Session = Depends(get_db),
) -> dict:
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise NotFoundError("Project")
    if ctx.user.role != "admin" and project.organization_id != ctx.organization_id:
        raise ForbiddenError("Cannot modify another organization's project")
    comp = Compound(
        project_id=project.id,
        name=payload.name,
        name_ar=payload.name_ar or payload.name,
        phase_label=payload.phase_label,
        amenities=payload.amenities,
    )
    db.add(comp)
    db.commit()
    db.refresh(comp)
    return {"id": str(comp.id), "name": comp.name, "phase_label": comp.phase_label}


@router.post("/{project_id}/units", status_code=201)
def add_project_unit(
    project_id: uuid.UUID,
    payload: UnitCreateRequest,
    ctx: CurrentUserContext = Depends(require_roles("developer", "admin")),
    db: Session = Depends(get_db),
) -> dict:
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise NotFoundError("Project")
    if ctx.user.role != "admin" and project.organization_id != ctx.organization_id:
        raise ForbiddenError("Cannot modify another organization's project")
    unit = ProjectUnit(
        project_id=project.id,
        compound_id=uuid.UUID(payload.compound_id) if payload.compound_id else None,
        building_id=uuid.UUID(payload.building_id) if payload.building_id else None,
        assigned_agent_id=uuid.UUID(payload.assigned_agent_id) if payload.assigned_agent_id else None,
        unit_code=payload.unit_code,
        unit_type=payload.unit_type,
        floor_number=payload.floor_number,
        area_sqm=payload.area_sqm,
        bedrooms=payload.bedrooms,
        bathrooms=payload.bathrooms,
        price_egp=payload.price_egp,
        finishing_status=payload.finishing_status,
        availability_status=payload.availability_status,
        payment_plan=payload.payment_plan,
    )
    db.add(unit)
    db.commit()
    db.refresh(unit)
    return {"id": str(unit.id), "unit_code": unit.unit_code, "availability_status": unit.availability_status}


@router.patch("/units/{unit_id}/availability")
def update_unit_availability(
    unit_id: uuid.UUID,
    availability_status: str,
    ctx: CurrentUserContext = Depends(require_roles("developer", "admin")),
    db: Session = Depends(get_db),
) -> dict:
    unit = db.query(ProjectUnit).filter(ProjectUnit.id == unit_id).first()
    if not unit:
        raise NotFoundError("ProjectUnit")
    project = db.query(Project).filter(Project.id == unit.project_id).first()
    if ctx.user.role != "admin" and (not project or project.organization_id != ctx.organization_id):
        raise ForbiddenError("Cannot modify another organization's unit")
    if availability_status not in ("available", "reserved", "sold"):
        raise ForbiddenError("Invalid unit availability status")
    unit.availability_status = availability_status
    db.commit()
    return {"id": str(unit.id), "availability_status": unit.availability_status}
