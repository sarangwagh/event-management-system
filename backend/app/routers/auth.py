import re

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from pydantic import EmailStr, TypeAdapter, ValidationError
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_current_org
from app.core.security import create_access_token, hash_password, verify_password
from app.models.organization import Organization
from app.schemas.auth import AuthResponse, LoginRequest, OrganizationOut
from app.services.storage import storage_provider

router = APIRouter(prefix="/api/auth", tags=["auth"])

_email_adapter = TypeAdapter(EmailStr)
_PHONE_RE = re.compile(r"^[+\d][\d\s\-()]{6,20}$")


@router.post("/signup", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
async def signup_organization(
    name: str = Form(..., min_length=2, max_length=150),
    email: str = Form(...),
    phone: str = Form(..., min_length=7, max_length=30),
    password: str = Form(..., min_length=8, max_length=128),
    description: str | None = Form(default=None),
    logo: UploadFile | None = File(default=None),
    db: Session = Depends(get_db),
) -> AuthResponse:
    """Register a new organization account and return an access token."""
    try:
        validated_email = str(_email_adapter.validate_python(email.strip().lower()))
    except ValidationError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Please provide a valid email address.",
        ) from exc

    cleaned_phone = phone.strip()
    if not _PHONE_RE.match(cleaned_phone):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Please provide a valid phone number.",
        )

    existing = db.scalar(select(Organization).where(Organization.email == validated_email))
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An organization with this email already exists.",
        )

    logo_url: str | None = None
    if logo and logo.filename:
        logo_url = await storage_provider.save_image(logo, subfolder="organizations")

    org = Organization(
        name=name.strip(),
        email=validated_email,
        phone=cleaned_phone,
        password_hash=hash_password(password),
        logo_url=logo_url,
        description=description.strip() if description and description.strip() else None,
    )
    db.add(org)
    db.commit()
    db.refresh(org)

    token = create_access_token(str(org.id))
    return AuthResponse(access_token=token, organization=OrganizationOut.model_validate(org))


@router.post("/login", response_model=AuthResponse)
def login_organization(payload: LoginRequest, db: Session = Depends(get_db)) -> AuthResponse:
    """Authenticate an organization by email and password."""
    normalized_email = payload.email.strip().lower()
    org = db.scalar(select(Organization).where(Organization.email == normalized_email))
    if not org or not verify_password(payload.password, org.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )
    if not org.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Organization account is deactivated.",
        )

    token = create_access_token(str(org.id))
    return AuthResponse(access_token=token, organization=OrganizationOut.model_validate(org))


@router.post("/logout")
def logout_organization() -> dict[str, str]:
    """Stateless JWT logout confirmation endpoint."""
    return {"message": "Logged out successfully"}


@router.get("/me", response_model=OrganizationOut)
def get_me(current_org: Organization = Depends(get_current_org)) -> OrganizationOut:
    """Return the currently authenticated organization's profile."""
    return OrganizationOut.model_validate(current_org)
