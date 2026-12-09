from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_owned_event
from app.models.event import Event
from app.models.landing_page import LandingPage
from app.routers.events import _build_default_landing_page
from app.schemas.landing_page import LandingPageOut, LandingPageUpdate

router = APIRouter(prefix="/api/events/{event_id}/landing-page", tags=["landing-page"])


def _get_or_create_landing_page(event: Event, db: Session) -> LandingPage:
    landing = db.scalar(select(LandingPage).where(LandingPage.event_id == event.id))
    if not landing:
        landing = _build_default_landing_page(event)
        db.add(landing)
        db.commit()
        db.refresh(landing)
    return landing


@router.get("", response_model=LandingPageOut)
def get_landing_page(
    event: Event = Depends(get_owned_event),
    db: Session = Depends(get_db),
) -> LandingPageOut:
    """Fetch the landing page builder configuration for an owned event."""
    landing = _get_or_create_landing_page(event, db)
    return LandingPageOut.model_validate(landing)


@router.put("", response_model=LandingPageOut)
def update_landing_page(
    payload: LandingPageUpdate,
    event: Event = Depends(get_owned_event),
    db: Session = Depends(get_db),
) -> LandingPageOut:
    """Save headline, highlights, theme colors/fonts, and ordered sections."""
    landing = _get_or_create_landing_page(event, db)
    landing.template_id = payload.template_id
    landing.headline = payload.headline.strip()
    landing.subheadline = payload.subheadline.strip() if payload.subheadline else None
    landing.highlights = [h.strip() for h in payload.highlights if h.strip()]
    landing.theme_config = payload.theme_config.model_dump()
    landing.sections = [section.model_dump() for section in payload.sections]

    db.commit()
    db.refresh(landing)
    return LandingPageOut.model_validate(landing)
