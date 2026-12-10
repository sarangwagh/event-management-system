from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import get_db
from app.models.event import Event
from app.models.form_field import FormField
from app.models.landing_page import LandingPage
from app.models.organization import Organization
from app.models.registration import Registration
from app.models.ticket_category import TicketCategory
from app.routers.events import _build_default_landing_page, _to_event_summary
from app.schemas.form_fields import FormFieldOut
from app.schemas.landing_page import LandingPageOut
from app.schemas.public import (
    PublicAvailabilityOut,
    PublicEventDetailOut,
    PublicRegisterRequest,
    RegistrationConfirmationOut,
)
from app.schemas.tickets import TicketCategoryOut
from app.services.email import send_registration_confirmation_email
from app.services.registration import compute_availability, register_participant_atomic

router = APIRouter(prefix="/api/public/events", tags=["public"])


@router.get("/{slug}", response_model=PublicEventDetailOut)
def get_public_event(slug: str, db: Session = Depends(get_db)) -> PublicEventDetailOut:
    """Return full landing page, dynamic form schema, and live seat counts for visitors."""
    event = db.scalar(select(Event).where(Event.slug == slug))
    if not event or event.status == "draft":
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Event not found or not published yet.",
        )

    org = db.get(Organization, event.organization_id)
    landing = db.scalar(select(LandingPage).where(LandingPage.event_id == event.id))
    if not landing:
        landing = _build_default_landing_page(event)
        db.add(landing)
        db.commit()
        db.refresh(landing)

    fields = list(
        db.scalars(
            select(FormField)
            .where(FormField.event_id == event.id)
            .order_by(FormField.order_index.asc(), FormField.id.asc())
        )
    )
    categories = list(
        db.scalars(
            select(TicketCategory)
            .where(TicketCategory.event_id == event.id)
            .order_by(TicketCategory.id.asc())
        )
    )
    total_registrations = (
        db.scalar(select(func.count(Registration.id)).where(Registration.event_id == event.id)) or 0
    )

    event_remaining = max(0, event.max_capacity - total_registrations)
    is_open, code, msg = compute_availability(event, total_registrations, categories)

    return PublicEventDetailOut(
        event=_to_event_summary(event, total_registrations),
        organization_name=org.name if org else "Organizer",
        organization_logo_url=org.logo_url if org else None,
        landing_page=LandingPageOut.model_validate(landing),
        form_fields=[FormFieldOut.model_validate(f) for f in fields],
        ticket_categories=[
            TicketCategoryOut(
                id=c.id,
                event_id=c.event_id,
                name=c.name,
                description=c.description,
                quantity=c.quantity,
                registered_count=c.registered_count,
                remaining_seats=min(event_remaining, max(0, c.quantity - c.registered_count)),
            )
            for c in categories
        ],
        event_remaining_seats=event_remaining,
        availability=PublicAvailabilityOut(is_open=is_open, status_code=code, message=msg),
    )


@router.post(
    "/{slug}/register",
    response_model=RegistrationConfirmationOut,
    status_code=status.HTTP_201_CREATED,
)
def register_for_event(
    slug: str,
    payload: PublicRegisterRequest,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
) -> RegistrationConfirmationOut:
    """Register a public visitor atomically and dispatch confirmation email."""
    event, category, registration = register_participant_atomic(
        db=db,
        slug=slug,
        ticket_category_id=payload.ticket_category_id,
        raw_responses=payload.responses,
    )

    confirmation_url = (
        f"{settings.FRONTEND_URL.rstrip('/')}/event/{event.slug}/confirmation/{registration.registration_code}"
    )
    org = db.get(Organization, event.organization_id)
    landing = db.scalar(select(LandingPage).where(LandingPage.event_id == event.id))
    theme = (landing.theme_config if landing else {}) or {}

    if registration.participant_email:
        background_tasks.add_task(
            send_registration_confirmation_email,
            to_email=registration.participant_email,
            participant_name=registration.participant_name,
            event_name=event.name,
            event_date=event.event_date.isoformat(),
            event_time=f"{event.start_time.strftime('%H:%M')} - {event.end_time.strftime('%H:%M')}",
            venue=event.venue,
            mode=event.mode,
            ticket_category_name=category.name,
            registration_code=registration.registration_code,
            confirmation_url=confirmation_url,
            organization_name=org.name if org else "Event Organizer",
            primary_color=str(theme.get("primary_color") or "#2563eb"),
            accent_color=str(theme.get("accent_color") or "#4f46e5"),
            contact_info=event.contact_info,
        )

    return RegistrationConfirmationOut(
        registration_code=registration.registration_code,
        event_name=event.name,
        event_slug=event.slug,
        organization_name=org.name if org else None,
        primary_color=str(theme.get("primary_color")) if theme.get("primary_color") else None,
        accent_color=str(theme.get("accent_color")) if theme.get("accent_color") else None,
        event_date=event.event_date,
        start_time=event.start_time.strftime("%H:%M"),
        end_time=event.end_time.strftime("%H:%M"),
        venue=event.venue,
        mode=event.mode,
        ticket_category_name=category.name,
        participant_name=registration.participant_name,
        participant_email=registration.participant_email,
        form_responses=registration.form_responses,
        created_at=registration.created_at,
    )


@router.get(
    "/{slug}/registrations/{registration_code}",
    response_model=RegistrationConfirmationOut,
)
def get_registration_confirmation(
    slug: str,
    registration_code: str,
    db: Session = Depends(get_db),
) -> RegistrationConfirmationOut:
    """Retrieve a participant's confirmation receipt by event slug and registration ID."""
    row = db.execute(
        select(Registration, Event, TicketCategory)
        .join(Event, Registration.event_id == Event.id)
        .join(TicketCategory, Registration.ticket_category_id == TicketCategory.id)
        .where(Event.slug == slug, Registration.registration_code == registration_code)
    ).first()

    if not row:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Registration receipt not found.",
        )

    registration, event, category = row
    org = db.get(Organization, event.organization_id)
    landing = db.scalar(select(LandingPage).where(LandingPage.event_id == event.id))
    theme = (landing.theme_config if landing else {}) or {}

    return RegistrationConfirmationOut(
        registration_code=registration.registration_code,
        event_name=event.name,
        event_slug=event.slug,
        organization_name=org.name if org else None,
        primary_color=str(theme.get("primary_color")) if theme.get("primary_color") else None,
        accent_color=str(theme.get("accent_color")) if theme.get("accent_color") else None,
        event_date=event.event_date,
        start_time=event.start_time.strftime("%H:%M"),
        end_time=event.end_time.strftime("%H:%M"),
        venue=event.venue,
        mode=event.mode,
        ticket_category_name=category.name,
        participant_name=registration.participant_name,
        participant_email=registration.participant_email,
        form_responses=registration.form_responses,
        created_at=registration.created_at,
    )
