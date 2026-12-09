import re
import uuid

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.event import Event


def slugify_text(text: str) -> str:
    """Convert an event name into a URL-safe lowercase slug."""
    cleaned = re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")
    return cleaned[:140] or "event"


def generate_unique_slug(db: Session, name: str, exclude_event_id: int | None = None) -> str:
    """Generate a unique readable slug, appending an incremental or short random suffix on collision."""
    base_slug = slugify_text(name)
    candidate = base_slug

    for attempt in range(1, 20):
        stmt = select(Event.id).where(Event.slug == candidate)
        if exclude_event_id is not None:
            stmt = stmt.where(Event.id != exclude_event_id)
        if db.scalar(stmt) is None:
            return candidate
        candidate = f"{base_slug}-{attempt + 1}"

    return f"{base_slug}-{uuid.uuid4().hex[:6]}"
