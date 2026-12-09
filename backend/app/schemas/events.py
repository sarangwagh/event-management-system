from datetime import date, datetime, time
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator


class EventCreate(BaseModel):
    """Payload to create a new event under the authenticated organization."""

    name: str = Field(min_length=3, max_length=200)
    description: str = Field(min_length=10)
    category: str = Field(min_length=2, max_length=100)
    event_date: date
    start_time: time
    end_time: time
    venue: str = Field(min_length=2, max_length=300)
    mode: Literal["online", "offline"]
    organizer_details: str = Field(min_length=2)
    contact_info: str = Field(min_length=3, max_length=300)
    banner_url: str | None = Field(default=None, max_length=500)
    logo_url: str | None = Field(default=None, max_length=500)
    max_capacity: int = Field(default=100, ge=1, le=1000000)
    reg_start_at: datetime | None = None
    reg_end_at: datetime | None = None

    @model_validator(mode="after")
    def validate_times(self) -> "EventCreate":
        if self.end_time <= self.start_time:
            raise ValueError("End time must be after start time.")
        if self.reg_start_at and self.reg_end_at and self.reg_end_at <= self.reg_start_at:
            raise ValueError("Registration end date must be after registration start date.")
        return self


class EventUpdate(BaseModel):
    """Payload to update an event's core details, media, or capacity settings."""

    name: str = Field(min_length=3, max_length=200)
    description: str = Field(min_length=10)
    category: str = Field(min_length=2, max_length=100)
    event_date: date
    start_time: time
    end_time: time
    venue: str = Field(min_length=2, max_length=300)
    mode: Literal["online", "offline"]
    organizer_details: str = Field(min_length=2)
    contact_info: str = Field(min_length=3, max_length=300)
    banner_url: str | None = Field(default=None, max_length=500)
    logo_url: str | None = Field(default=None, max_length=500)
    max_capacity: int | None = Field(default=None, ge=1, le=1000000)
    reg_start_at: datetime | None = None
    reg_end_at: datetime | None = None

    @model_validator(mode="after")
    def validate_times(self) -> "EventUpdate":
        if self.end_time <= self.start_time:
            raise ValueError("End time must be after start time.")
        if self.reg_start_at and self.reg_end_at and self.reg_end_at <= self.reg_start_at:
            raise ValueError("Registration end date must be after registration start date.")
        return self


class EventStatusUpdate(BaseModel):
    """Action payload for publishing, unpublishing, cancelling, or toggling registrations."""

    status: Literal["draft", "published", "cancelled"] | None = None
    registrations_open: bool | None = None


class EventSummaryOut(BaseModel):
    """Event item with aggregate registration counts for lists and detail views."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    organization_id: int
    slug: str
    name: str
    description: str
    category: str
    event_date: date
    start_time: time
    end_time: time
    venue: str
    mode: str
    organizer_details: str
    contact_info: str
    banner_url: str | None = None
    logo_url: str | None = None
    status: str
    registrations_open: bool
    max_capacity: int
    reg_start_at: datetime
    reg_end_at: datetime
    total_registrations: int = 0
    created_at: datetime
    updated_at: datetime


class RecentRegistrationOut(BaseModel):
    """Recent registration item shown on the organization dashboard."""

    id: int
    registration_code: str
    event_id: int
    event_name: str
    ticket_category_name: str
    participant_name: str
    participant_email: str
    created_at: datetime


class DashboardStatsOut(BaseModel):
    """Summary metrics, segmented event lists, and recent registrations."""

    total_events: int
    active_events: int
    total_registrations: int
    upcoming_events: list[EventSummaryOut]
    past_events: list[EventSummaryOut]
    recent_registrations: list[RecentRegistrationOut]
