from datetime import datetime
from typing import Any

from pydantic import BaseModel

from app.schemas.events import EventSummaryOut
from app.schemas.tickets import TicketCategoryOut


class ParticipantOut(BaseModel):
    """Registered participant entry including full dynamic form answers."""

    id: int
    registration_code: str
    ticket_category_id: int
    ticket_category_name: str
    participant_name: str
    participant_email: str
    participant_phone: str | None = None
    form_responses: dict[str, Any]
    created_at: datetime


class EventManagementOut(BaseModel):
    """Per-event stats, category breakdown, and filtered participant list."""

    event: EventSummaryOut
    seats_remaining: int
    ticket_breakdown: list[TicketCategoryOut]
    participants: list[ParticipantOut]
    total_matching: int
