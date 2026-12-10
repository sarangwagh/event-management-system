from datetime import date, datetime
from typing import Any

from pydantic import BaseModel, Field

from app.schemas.events import EventSummaryOut
from app.schemas.form_fields import FormFieldOut
from app.schemas.landing_page import LandingPageOut
from app.schemas.tickets import TicketCategoryOut


class PublicAvailabilityOut(BaseModel):
    """Describes whether visitors can currently register for the event."""

    is_open: bool
    status_code: str
    message: str


class PublicEventDetailOut(BaseModel):
    """Full public payload rendered on /event/:slug."""

    event: EventSummaryOut
    organization_name: str
    organization_logo_url: str | None = None
    landing_page: LandingPageOut
    form_fields: list[FormFieldOut]
    ticket_categories: list[TicketCategoryOut]
    event_remaining_seats: int
    availability: PublicAvailabilityOut


class PublicRegisterRequest(BaseModel):
    """Visitor registration submission containing ticket selection and dynamic form values."""

    ticket_category_id: int
    responses: dict[str, Any] = Field(default_factory=dict)


class RegistrationConfirmationOut(BaseModel):
    """Confirmation receipt returned upon registration and when reloading receipt URL."""

    registration_code: str
    event_name: str
    event_slug: str
    organization_name: str | None = None
    primary_color: str | None = None
    accent_color: str | None = None
    event_date: date
    start_time: str
    end_time: str
    venue: str
    mode: str
    ticket_category_name: str
    participant_name: str
    participant_email: str
    form_responses: dict[str, Any]
    created_at: datetime
