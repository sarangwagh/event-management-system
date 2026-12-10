from datetime import date, datetime, time
from typing import TYPE_CHECKING

from sqlalchemy import Boolean, Date, DateTime, ForeignKey, Integer, String, Text, Time, func, text
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base

if TYPE_CHECKING:
    from app.models.form_field import FormField
    from app.models.landing_page import LandingPage
    from app.models.organization import Organization
    from app.models.registration import Registration
    from app.models.ticket_category import TicketCategory


class Event(Base):
    """Core event entity scoped to a single owning organization."""

    __tablename__ = "events"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    organization_id: Mapped[int] = mapped_column(
        ForeignKey("organizations.id", ondelete="CASCADE"), index=True, nullable=False
    )
    slug: Mapped[str] = mapped_column(String(180), unique=True, index=True, nullable=False)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    category: Mapped[str] = mapped_column(String(100), nullable=False)
    event_date: Mapped[date] = mapped_column(Date, nullable=False)
    start_time: Mapped[time] = mapped_column(Time, nullable=False)
    end_time: Mapped[time] = mapped_column(Time, nullable=False)
    venue: Mapped[str] = mapped_column(String(300), nullable=False)
    mode: Mapped[str] = mapped_column(String(20), nullable=False, default="offline")
    organizer_details: Mapped[str] = mapped_column(Text, nullable=False)
    contact_info: Mapped[str] = mapped_column(String(300), nullable=False)
    banner_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    logo_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    gallery_urls: Mapped[list[str]] = mapped_column(
        JSONB, nullable=False, default=list, server_default=text("'[]'::jsonb")
    )
    promo_video_url: Mapped[str | None] = mapped_column(String(500), nullable=True)

    status: Mapped[str] = mapped_column(String(20), nullable=False, default="draft")
    registrations_open: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    max_capacity: Mapped[int] = mapped_column(Integer, nullable=False, default=100)
    reg_start_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    reg_end_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False
    )

    organization: Mapped["Organization"] = relationship(back_populates="events")
    landing_page: Mapped["LandingPage | None"] = relationship(
        back_populates="event", uselist=False, cascade="all, delete-orphan"
    )
    form_fields: Mapped[list["FormField"]] = relationship(
        back_populates="event",
        order_by="FormField.order_index",
        cascade="all, delete-orphan",
    )
    ticket_categories: Mapped[list["TicketCategory"]] = relationship(
        back_populates="event",
        order_by="TicketCategory.id",
        cascade="all, delete-orphan",
    )
    registrations: Mapped[list["Registration"]] = relationship(
        back_populates="event", cascade="all, delete-orphan"
    )
