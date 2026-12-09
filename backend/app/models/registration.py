from datetime import datetime
from typing import TYPE_CHECKING, Any

from sqlalchemy import DateTime, ForeignKey, String, func
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base

if TYPE_CHECKING:
    from app.models.event import Event
    from app.models.ticket_category import TicketCategory


class Registration(Base):
    """Stores a participant's registration, chosen ticket category, and form answers."""

    __tablename__ = "registrations"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    registration_code: Mapped[str] = mapped_column(
        String(32), unique=True, index=True, nullable=False
    )
    event_id: Mapped[int] = mapped_column(
        ForeignKey("events.id", ondelete="CASCADE"), index=True, nullable=False
    )
    ticket_category_id: Mapped[int] = mapped_column(
        ForeignKey("ticket_categories.id", ondelete="RESTRICT"), index=True, nullable=False
    )

    # Promoted contact fields allow fast indexed search alongside dynamic JSONB responses.
    participant_name: Mapped[str] = mapped_column(String(200), index=True, nullable=False)
    participant_email: Mapped[str] = mapped_column(String(255), index=True, nullable=False)
    participant_phone: Mapped[str | None] = mapped_column(String(50), index=True, nullable=True)
    form_responses: Mapped[dict[str, Any]] = mapped_column(JSONB, nullable=False, default=dict)

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), index=True, nullable=False
    )

    event: Mapped["Event"] = relationship(back_populates="registrations")
    ticket_category: Mapped["TicketCategory"] = relationship(back_populates="registrations")
