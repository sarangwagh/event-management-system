from datetime import datetime

from pydantic import BaseModel, ConfigDict, EmailStr, Field


class OrganizationOut(BaseModel):
    """Public-safe organization profile returned to the authenticated organization."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    email: EmailStr
    phone: str
    logo_url: str | None = None
    description: str | None = None
    is_active: bool
    created_at: datetime


class AuthResponse(BaseModel):
    """Access token and authenticated organization payload."""

    access_token: str
    token_type: str = "bearer"
    organization: OrganizationOut


class LoginRequest(BaseModel):
    """Credentials required to sign in as an organization."""

    email: EmailStr
    password: str = Field(min_length=1)
