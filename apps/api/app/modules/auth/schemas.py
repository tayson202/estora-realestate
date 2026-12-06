from typing import Literal, Optional
from pydantic import BaseModel, EmailStr, Field


PublicRegisterRole = Literal["buyer", "agent", "agency", "developer"]
LocaleType = Literal["en", "ar"]


class RegisterRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    full_name: str = Field(min_length=2, max_length=160)
    full_name_ar: Optional[str] = Field(default=None, max_length=160)
    phone: Optional[str] = Field(default=None, max_length=32)
    role: PublicRegisterRole = "buyer"
    preferred_locale: LocaleType = "en"
    organization_name: Optional[str] = Field(default=None, max_length=200)
    organization_name_ar: Optional[str] = Field(default=None, max_length=200)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class RefreshRequest(BaseModel):
    refresh_token: Optional[str] = None


class VerifyEmailRequest(BaseModel):
    token: str


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ResetPasswordRequest(BaseModel):
    token: str
    new_password: str = Field(min_length=8, max_length=128)


class UserSessionResponse(BaseModel):
    id: str
    email: EmailStr
    full_name: str
    full_name_ar: Optional[str] = None
    phone: Optional[str] = None
    role: str
    is_verified: bool
    email_verified: bool
    preferred_locale: str
    avatar_url: Optional[str] = None
    organization_id: Optional[str] = None
    organization_name: Optional[str] = None
    organization_type: Optional[str] = None


class AuthTokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    user: UserSessionResponse
    verification_token_preview: Optional[str] = None


class ProfileUpdateRequest(BaseModel):
    full_name: Optional[str] = Field(default=None, min_length=2, max_length=160)
    full_name_ar: Optional[str] = Field(default=None, max_length=160)
    phone: Optional[str] = Field(default=None, max_length=32)
    bio: Optional[str] = Field(default=None, max_length=2000)
    bio_ar: Optional[str] = Field(default=None, max_length=2000)
    preferred_locale: Optional[LocaleType] = None
    notification_preferences: Optional[dict] = None
