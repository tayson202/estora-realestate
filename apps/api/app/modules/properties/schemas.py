from typing import List, Literal, Optional
from pydantic import BaseModel, Field, field_validator


PropertyPurpose = Literal["buy", "rent", "commercial"]
PropertyType = Literal[
    "villa",
    "penthouse",
    "apartment",
    "duplex",
    "townhouse",
    "twin_house",
    "chalet",
    "commercial_suite",
    "office",
]
FinishingStatus = Literal["core_and_shell", "semi_finished", "fully_finished", "furnished"]
PaymentPlanType = Literal["cash", "installments", "mortgage_eligible"]
PropertyStatus = Literal[
    "draft", "pending", "approved", "rejected", "published", "archived", "sold", "rented"
]


class PaymentPlanSchema(BaseModel):
    down_payment_percent: float = Field(ge=0, le=100)
    installment_years: int = Field(ge=0, le=20)
    monthly_installment_egp: Optional[float] = Field(default=None, ge=0)
    delivery_date: Optional[str] = Field(default=None, max_length=64)
    maintenance_deposit_percent: Optional[float] = Field(default=None, ge=0, le=25)


class LandmarkSchema(BaseModel):
    name: str = Field(min_length=1, max_length=160)
    name_ar: str = Field(min_length=1, max_length=160)
    distance_minutes: int = Field(ge=0, le=180)


class PropertyCreateRequest(BaseModel):
    title: str = Field(min_length=5, max_length=240)
    title_ar: Optional[str] = Field(default=None, max_length=240)
    description: str = Field(min_length=20, max_length=5000)
    description_ar: Optional[str] = Field(default=None, max_length=5000)
    purpose: PropertyPurpose
    property_type: PropertyType
    price_egp: float = Field(gt=0, le=5_000_000_000)
    area_sqm: float = Field(gt=10, le=100_000)
    land_area_sqm: Optional[float] = Field(default=None, gt=0, le=200_000)
    bedrooms: int = Field(ge=0, le=30)
    bathrooms: int = Field(ge=0, le=30)
    floor_number: Optional[int] = Field(default=None, ge=0, le=100)
    finishing_status: FinishingStatus = "fully_finished"
    is_furnished: bool = False
    delivery_year: Optional[int] = Field(default=2026, ge=1950, le=2040)
    payment_plan_type: PaymentPlanType = "installments"
    payment_plan: Optional[PaymentPlanSchema] = None
    city: str = Field(min_length=2, max_length=120)
    city_ar: Optional[str] = Field(default=None, max_length=120)
    area_name: str = Field(min_length=2, max_length=160)
    area_name_ar: Optional[str] = Field(default=None, max_length=160)
    compound_name: Optional[str] = Field(default=None, max_length=160)
    compound_name_ar: Optional[str] = Field(default=None, max_length=160)
    latitude: float = Field(ge=22.0, le=32.0, default=30.0444)
    longitude: float = Field(ge=24.0, le=37.0, default=31.2357)
    amenities: List[str] = Field(default_factory=list)
    nearby_landmarks: List[LandmarkSchema] = Field(default_factory=list)
    tags: List[str] = Field(default_factory=list)
    project_id: Optional[str] = None
    primary_image_url: Optional[str] = Field(
        default="/images/properties/hero-villa-new-cairo.jpg", max_length=512
    )

    @field_validator("price_egp")
    @classmethod
    def validate_reasonable_price(cls, value: float) -> float:
        if value <= 0:
            raise ValueError("price_egp must be strictly positive")
        return value


class PropertyUpdateRequest(BaseModel):
    title: Optional[str] = Field(default=None, min_length=5, max_length=240)
    title_ar: Optional[str] = Field(default=None, max_length=240)
    description: Optional[str] = Field(default=None, min_length=20, max_length=5000)
    description_ar: Optional[str] = Field(default=None, max_length=5000)
    purpose: Optional[PropertyPurpose] = None
    property_type: Optional[PropertyType] = None
    price_egp: Optional[float] = Field(default=None, gt=0, le=5_000_000_000)
    area_sqm: Optional[float] = Field(default=None, gt=10, le=100_000)
    bedrooms: Optional[int] = Field(default=None, ge=0, le=30)
    bathrooms: Optional[int] = Field(default=None, ge=0, le=30)
    finishing_status: Optional[FinishingStatus] = None
    is_furnished: Optional[bool] = None
    delivery_year: Optional[int] = Field(default=None, ge=1950, le=2040)
    payment_plan_type: Optional[PaymentPlanType] = None
    payment_plan: Optional[PaymentPlanSchema] = None
    city: Optional[str] = None
    area_name: Optional[str] = None
    compound_name: Optional[str] = None
    amenities: Optional[List[str]] = None
    status: Optional[Literal["draft", "archived", "sold", "rented"]] = None


class PropertyMediaAttachRequest(BaseModel):
    url: str = Field(min_length=1, max_length=512)
    media_type: Literal["image", "floor_plan", "video"] = "image"
    caption: Optional[str] = Field(default=None, max_length=240)
    is_primary: bool = False
