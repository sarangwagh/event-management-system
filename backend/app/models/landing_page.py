from datetime import datetime
from typing import TYPE_CHECKING, Any

from sqlalchemy import DateTime, ForeignKey, String, func
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base

if TYPE_CHECKING:
    from app.models.event import Event


class LandingPage(Base):
    """Stores no-code landing page layout, appearance theme, and ordered sections."""

    __tablename__ = "landing_pages"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    event_id: Mapped[int] = mapped_column(
        ForeignKey("events.id", ondelete="CASCADE"), unique=True, nullable=False
    )
    template_id: Mapped[str] = mapped_column(String(50), nullable=False, default="classic")
    headline: Mapped[str] = mapped_column(String(250), nullable=False)
    subheadline: Mapped[str | None] = mapped_column(String(500), nullable=True)
    highlights: Mapped[list[str]] = mapped_column(JSONB, nullable=False, default=list)
    theme_config: Mapped[dict[str, Any]] = mapped_column(JSONB, nullable=False, default=dict)
    sections: Mapped[list[dict[str, Any]]] = mapped_column(JSONB, nullable=False, default=list)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False
    )

    event: Mapped["Event"] = relationship(back_populates="landing_page")
