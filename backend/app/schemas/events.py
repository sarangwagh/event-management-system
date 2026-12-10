from datetime import UTC, date, datetime, time
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.core.validators import validate_safe_media_url, validate_safe_venue, validate_safe_video_url


def _strip_bounded(value: str, min_len: int, max_len: int, field_name: str) -> str:
    cleaned = value.strip()
    if len(cleaned) < min_len:
        raise ValueError(f"{field_name} must be at least {min_len} characters.")
    if len(cleaned) > max_len:
        raise ValueError(f"{field_name} cannot exceed {max_len} characters.")
    return cleaned


def _normalize_utc(dt: datetime | None) -> datetime | None:
    if dt is None:
        return None
    if dt.tzinfo is None:
        return dt.replace(tzinfo=UTC)
    return dt.astimezone(UTC)


def _clean_gallery_urls(values: list[str] | None) -> list[str]:
    """Validate, deduplicate, and bound event gallery image URLs."""
    if not values:
        return []
    cleaned: list[str] = []
    seen: set[str] = set()
    for raw in values:
        safe = validate_safe_media_url(raw)
        if not safe:
            continue
        if len(safe) > 500:
            raise ValueError("Each gallery image URL cannot exceed 500 characters.")
        if safe not in seen:
            seen.add(safe)
            cleaned.append(safe)
    if len(cleaned) > 12:
        raise ValueError("An event cannot have more than 12 gallery images.")
    return cleaned


class EventCreate(BaseModel):
    """Strict payload to create a new event under the authenticated organization."""

    model_config = ConfigDict(extra="forbid")

    name: str = Field(min_length=3, max_length=200)
    description: str = Field(min_length=10, max_length=5000)
    category: str = Field(min_length=2, max_length=100)
    event_date: date
    start_time: time
    end_time: time
    venue: str = Field(min_length=2, max_length=300)
    mode: Literal["online", "offline"]
    organizer_details: str = Field(min_length=2, max_length=1000)
    contact_info: str = Field(min_length=5, max_length=300)
    banner_url: str | None = Field(default=None, max_length=500)
    logo_url: str | None = Field(default=None, max_length=500)
    gallery_urls: list[str] = Field(default_factory=list, max_length=12)
    promo_video_url: str | None = Field(default=None, max_length=500)
    max_capacity: int = Field(default=100, ge=1, le=1000000)
    reg_start_at: datetime | None = None
    reg_end_at: datetime | None = None

    @field_validator("banner_url", "logo_url")
    @classmethod
    def check_media_url(cls, value: str | None) -> str | None:
        return validate_safe_media_url(value)

    @field_validator("gallery_urls")
    @classmethod
    def check_gallery_urls(cls, values: list[str]) -> list[str]:
        return _clean_gallery_urls(values)

    @field_validator("promo_video_url")
    @classmethod
    def check_promo_video_url(cls, value: str | None) -> str | None:
        return validate_safe_video_url(value)

    @model_validator(mode="after")
    def validate_all_fields(self) -> "EventCreate":
        self.name = _strip_bounded(self.name, 3, 200, "Event name")
        self.description = _strip_bounded(self.description, 10, 5000, "Description")
        self.category = _strip_bounded(self.category, 2, 100, "Category")
        self.venue = validate_safe_venue(_strip_bounded(self.venue, 2, 300, "Venue"))
        self.organizer_details = _strip_bounded(
            self.organizer_details, 2, 1000, "Organizer details"
        )
        self.contact_info = _strip_bounded(self.contact_info, 5, 300, "Contact info")

        if self.event_date < date.today():
            raise ValueError("Event date cannot be in the past.")
        if self.event_date.year > 2100:
            raise ValueError("Event date year must be 2100 or earlier.")

        if self.end_time <= self.start_time:
            raise ValueError("End time must be after start time.")

        self.reg_start_at = _normalize_utc(self.reg_start_at)
        self.reg_end_at = _normalize_utc(self.reg_end_at)
        if self.reg_start_at and self.reg_end_at and self.reg_end_at <= self.reg_start_at:
            raise ValueError("Registration end date must be after registration start date.")
        return self


class EventUpdate(BaseModel):
    """Strict payload to update an event's core details, media, or capacity settings."""

    model_config = ConfigDict(extra="forbid")

    name: str = Field(min_length=3, max_length=200)
    description: str = Field(min_length=10, max_length=5000)
    category: str = Field(min_length=2, max_length=100)
    event_date: date
    start_time: time
    end_time: time
    venue: str = Field(min_length=2, max_length=300)
    mode: Literal["online", "offline"]
    organizer_details: str = Field(min_length=2, max_length=1000)
    contact_info: str = Field(min_length=5, max_length=300)
    banner_url: str | None = Field(default=None, max_length=500)
    logo_url: str | None = Field(default=None, max_length=500)
    gallery_urls: list[str] | None = Field(default=None, max_length=12)
    promo_video_url: str | None = Field(default=None, max_length=500)
    max_capacity: int | None = Field(default=None, ge=1, le=1000000)
    reg_start_at: datetime | None = None
    reg_end_at: datetime | None = None

    @field_validator("banner_url", "logo_url")
    @classmethod
    def check_media_url(cls, value: str | None) -> str | None:
        return validate_safe_media_url(value)

    @field_validator("gallery_urls")
    @classmethod
    def check_gallery_urls(cls, values: list[str] | None) -> list[str] | None:
        if values is None:
            return None
        return _clean_gallery_urls(values)

    @field_validator("promo_video_url")
    @classmethod
    def check_promo_video_url(cls, value: str | None) -> str | None:
        return validate_safe_video_url(value)

    @model_validator(mode="after")
    def validate_all_fields(self) -> "EventUpdate":
        self.name = _strip_bounded(self.name, 3, 200, "Event name")
        self.description = _strip_bounded(self.description, 10, 5000, "Description")
        self.category = _strip_bounded(self.category, 2, 100, "Category")
        self.venue = validate_safe_venue(_strip_bounded(self.venue, 2, 300, "Venue"))
        self.organizer_details = _strip_bounded(
            self.organizer_details, 2, 1000, "Organizer details"
        )
        self.contact_info = _strip_bounded(self.contact_info, 5, 300, "Contact info")

        if self.event_date.year > 2100:
            raise ValueError("Event date year must be 2100 or earlier.")

        if self.end_time <= self.start_time:
            raise ValueError("End time must be after start time.")

        self.reg_start_at = _normalize_utc(self.reg_start_at)
        self.reg_end_at = _normalize_utc(self.reg_end_at)
        if self.reg_start_at and self.reg_end_at and self.reg_end_at <= self.reg_start_at:
            raise ValueError("Registration end date must be after registration start date.")
        return self


class EventStatusUpdate(BaseModel):
    """Action payload for publishing, unpublishing, cancelling, or toggling registrations."""

    model_config = ConfigDict(extra="forbid")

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
    gallery_urls: list[str] = Field(default_factory=list)
    promo_video_url: str | None = None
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


class RegistrationTrendPointOut(BaseModel):
    """Single day bucket in the organization's registrations-over-time series."""

    date: str
    count: int


class DashboardStatsOut(BaseModel):
    """Summary metrics, segmented event lists, trend series, and recent registrations."""

    total_events: int
    active_events: int
    total_registrations: int
    upcoming_events: list[EventSummaryOut]
    past_events: list[EventSummaryOut]
    recent_registrations: list[RecentRegistrationOut]
    registration_trend: list[RegistrationTrendPointOut] = Field(default_factory=list)
