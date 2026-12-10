from datetime import UTC, datetime

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from fastapi.security import HTTPAuthorizationCredentials
import jwt
from pydantic import EmailStr, TypeAdapter, ValidationError
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import bearer_scheme, get_current_org
from app.core.security import create_access_token, decode_access_token, hash_password, verify_password
from app.core.validators import is_valid_phone
from app.models.organization import Organization
from app.models.revoked_token import RevokedToken
from app.schemas.auth import AuthResponse, LoginRequest, OrganizationOut
from app.services.storage import storage_provider

router = APIRouter(prefix="/api/auth", tags=["auth"])

_email_adapter = TypeAdapter(EmailStr)


@router.post("/signup", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
async def signup_organization(
    name: str = Form(...),
    email: str = Form(...),
    phone: str = Form(...),
    password: str = Form(...),
    description: str | None = Form(default=None),
    logo: UploadFile | None = File(default=None),
    db: Session = Depends(get_db),
) -> AuthResponse:
    """Register a new organization account and return an access token."""
    cleaned_name = name.strip()
    if len(cleaned_name) < 2 or len(cleaned_name) > 150:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Organization name must be between 2 and 150 characters.",
        )

    try:
        validated_email = str(_email_adapter.validate_python(email.strip().lower()))
    except ValidationError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Please provide a valid email address.",
        ) from exc

    cleaned_phone = phone.strip()
    if not is_valid_phone(cleaned_phone):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Please provide a valid phone number (7-15 digits).",
        )

    if len(password) < 8 or len(password) > 128 or not password.strip():
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Password must be between 8 and 128 non-whitespace characters.",
        )

    cleaned_description = description.strip() if description and description.strip() else None
    if cleaned_description and len(cleaned_description) > 1000:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Organization description cannot exceed 1000 characters.",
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
        name=cleaned_name,
        email=validated_email,
        phone=cleaned_phone,
        password_hash=hash_password(password),
        logo_url=logo_url,
        description=cleaned_description,
    )
    db.add(org)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An organization with this email already exists.",
        ) from exc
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
def logout_organization(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> dict[str, str]:
    """Revoke the active JWT on the server so it cannot be reused after logout."""
    if credentials and credentials.scheme.lower() == "bearer":
        try:
            payload = decode_access_token(credentials.credentials)
            jti = str(payload["jti"])
            exp_ts = payload.get("exp")
            expires_at = (
                datetime.fromtimestamp(float(exp_ts), tz=UTC)
                if exp_ts is not None
                else datetime.now(UTC)
            )
            if db.get(RevokedToken, jti) is None:
                db.add(RevokedToken(jti=jti, expires_at=expires_at))
                db.commit()
        except (jwt.PyJWTError, KeyError, TypeError, ValueError):
            # Ignore already-invalid/expired tokens on logout.
            pass
    return {"message": "Logged out successfully"}


@router.get("/me", response_model=OrganizationOut)
def get_me(current_org: Organization = Depends(get_current_org)) -> OrganizationOut:
    """Return the currently authenticated organization's profile."""
    return OrganizationOut.model_validate(current_org)
