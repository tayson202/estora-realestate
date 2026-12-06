"""Central registry importing all SQLAlchemy ORM models for metadata discovery & Alembic."""

from app.core.db import Base
from app.modules.administration.models import (
    AuditLog,
    DuplicateReport,
    FraudReport,
    VerificationRequest,
)
from app.modules.agents.models import AgentProfile
from app.modules.ai.models import AIConversation, AIMessage, AIUsageLog, ValuationReport
from app.modules.developers.models import Developer
from app.modules.favorites.models import Comparison, Favorite, SavedSearch
from app.modules.inquiries.models import Appointment, Inquiry, Lead, LeadActivity
from app.modules.locations.models import LocationZone
from app.modules.projects.models import Building, Compound, Project, ProjectUnit
from app.modules.properties.models import Property, PropertyFeature, PropertyMedia
from app.modules.subscriptions.models import Subscription, SubscriptionPlan
from app.modules.users.models import (
    Organization,
    OrganizationMember,
    Permission,
    Profile,
    Role,
    RolePermission,
    User,
)

__all__ = [
    "Base",
    "Role",
    "Permission",
    "RolePermission",
    "User",
    "Profile",
    "Organization",
    "OrganizationMember",
    "LocationZone",
    "Developer",
    "Project",
    "Compound",
    "Building",
    "ProjectUnit",
    "AgentProfile",
    "Property",
    "PropertyFeature",
    "PropertyMedia",
    "Favorite",
    "Comparison",
    "SavedSearch",
    "Inquiry",
    "Lead",
    "LeadActivity",
    "Appointment",
    "SubscriptionPlan",
    "Subscription",
    "AIConversation",
    "AIMessage",
    "ValuationReport",
    "AIUsageLog",
    "VerificationRequest",
    "DuplicateReport",
    "FraudReport",
    "AuditLog",
]
