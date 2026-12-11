from datetime import UTC, date, datetime, time, timedelta

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_current_org, get_owned_event
from app.models.event import Event
from app.models.form_field import FormField
from app.models.landing_page import LandingPage
from app.models.organization import Organization
from app.models.registration import Registration
from app.models.ticket_category import TicketCategory
from app.schemas.events import (
    DashboardStatsOut,
    EventCreate,
    EventStatusUpdate,
    EventSummaryOut,
    EventUpdate,
    RecentRegistrationOut,
    RegistrationTrendPointOut,
)
from app.services.registration import get_event_start_local
from app.services.slug import generate_unique_slug
from app.services.storage import storage_provider

router = APIRouter(prefix="/api", tags=["events"])


def _build_default_landing_page(event: Event) -> LandingPage:
    """Create starter landing page sections from basic event details."""
    return LandingPage(
        event_id=event.id,
        template_id="classic",
        headline=event.name,
        subheadline=f"{event.category} • {event.event_date.strftime('%b %d, %Y')} • {event.venue}",
        highlights=[
            f"Format: {event.mode.title()} event",
            f"Category: {event.category}",
            "Free registration with instant confirmation ID",
        ],
        theme_config={
            "primary_color": "#2563eb",
            "accent_color": "#0f172a",
            "background_color": "#ffffff",
            "font_family": "inter",
            "appearance": "light",
        },
        sections=[
            {
                "id": "sec-about",
                "type": "about",
                "title": "About the Event",
                "enabled": True,
                "content": {"body": event.description, "image_url": None},
            },
            {
                "id": "sec-schedule",
                "type": "schedule",
                "title": "Event Schedule",
                "enabled": True,
                "content": {
                    "items": [
                        {
                            "time": event.start_time.strftime("%H:%M"),
                            "title": "Doors Open & Check-In",
                            "description": "Welcome attendees and registration verification.",
                        }
                    ]
                },
            },
            {
                "id": "sec-speakers",
                "type": "speakers",
                "title": "Speakers / Guests",
                "enabled": True,
                "content": {"items": []},
            },
            {
                "id": "sec-sponsors",
                "type": "sponsors",
                "title": "Sponsors",
                "enabled": False,
                "content": {"items": []},
            },
            {
                "id": "sec-venue",
                "type": "venue",
                "title": "Venue Details",
                "enabled": True,
                "content": {
                    "venue_name": event.venue,
                    "mode": event.mode,
                    "instructions": "Arrive 15 minutes early for check-in."
                    if event.mode == "offline"
                    else "Join link will be shared via confirmation details.",
                },
            },
            {
                "id": "sec-faqs",
                "type": "faqs",
                "title": "FAQs",
                "enabled": True,
                "content": {
                    "items": [
                        {
                            "question": "Is registration free?",
                            "answer": "Yes, all ticket categories for this event are completely free.",
                        }
                    ]
                },
            },
            {
                "id": "sec-contact",
                "type": "contact",
                "title": "Contact Information",
                "enabled": True,
                "content": {
                    "organizer": event.organizer_details,
                    "contact": event.contact_info,
                },
            },
        ],
    )


def _registration_counts_by_event(db: Session, event_ids: list[int]) -> dict[int, int]:
    if not event_ids:
        return {}
    rows = db.execute(
        select(Registration.event_id, func.count(Registration.id))
        .where(Registration.event_id.in_(event_ids))
        .group_by(Registration.event_id)
    ).all()
    return {event_id: count for event_id, count in rows}


def _to_event_summary(event: Event, reg_count: int) -> EventSummaryOut:
    return EventSummaryOut(
        id=event.id,
        organization_id=event.organization_id,
        slug=event.slug,
        name=event.name,
        description=event.description,
        category=event.category,
        event_date=event.event_date,
        start_time=event.start_time,
        end_time=event.end_time,
        venue=event.venue,
        mode=event.mode,
        organizer_details=event.organizer_details,
        contact_info=event.contact_info,
        banner_url=event.banner_url,
        logo_url=event.logo_url,
        gallery_urls=list(event.gallery_urls or []),
        promo_video_url=event.promo_video_url,
        status=event.status,
        registrations_open=event.registrations_open,
        max_capacity=event.max_capacity,
        reg_start_at=event.reg_start_at,
        reg_end_at=event.reg_end_at,
        total_registrations=reg_count,
        created_at=event.created_at,
        updated_at=event.updated_at,
    )


@router.get("/dashboard", response_model=DashboardStatsOut)
def get_dashboard(
    current_org: Organization = Depends(get_current_org),
    db: Session = Depends(get_db),
) -> DashboardStatsOut:
    """Return organization dashboard metrics, upcoming/past events, and recent registrations."""
    events = list(
        db.scalars(
            select(Event)
            .where(Event.organization_id == current_org.id)
            .order_by(Event.event_date.asc(), Event.start_time.asc())
        )
    )
    event_ids = [e.id for e in events]
    counts = _registration_counts_by_event(db, event_ids)

    today = date.today()
    upcoming_events: list[EventSummaryOut] = []
    past_events: list[EventSummaryOut] = []
    active_events = 0

    for event in events:
        summary = _to_event_summary(event, counts.get(event.id, 0))
        if event.status == "published" and event.event_date >= today:
            active_events += 1
        if event.event_date >= today and event.status != "cancelled":
            upcoming_events.append(summary)
        else:
            past_events.append(summary)

    # Sort past events newest first for convenience.
    past_events.sort(key=lambda e: e.event_date, reverse=True)

    recent_rows = db.execute(
        select(Registration, Event.name, TicketCategory.name)
        .join(Event, Registration.event_id == Event.id)
        .join(TicketCategory, Registration.ticket_category_id == TicketCategory.id)
        .where(Event.organization_id == current_org.id)
        .order_by(Registration.created_at.desc())
        .limit(10)
    ).all()

    recent_registrations = [
        RecentRegistrationOut(
            id=reg.id,
            registration_code=reg.registration_code,
            event_id=reg.event_id,
            event_name=event_name,
            ticket_category_name=ticket_name,
            participant_name=reg.participant_name,
            participant_email=reg.participant_email,
            created_at=reg.created_at,
        )
        for reg, event_name, ticket_name in recent_rows
    ]

    # Build a continuous 30-day registrations-over-time series scoped strictly to current_org.
    local_tz = datetime.now().astimezone().tzinfo
    trend_days = 30
    start_day = today - timedelta(days=trend_days - 1)
    window_start_utc = datetime.combine(start_day, time.min, tzinfo=local_tz).astimezone(UTC)

    trend_timestamps = list(
        db.scalars(
            select(Registration.created_at)
            .join(Event, Registration.event_id == Event.id)
            .where(
                Event.organization_id == current_org.id,
                Registration.created_at >= window_start_utc,
            )
        )
    )
    daily_counts: dict[date, int] = {}
    for created_at in trend_timestamps:
        created_local = (
            created_at.replace(tzinfo=UTC).astimezone(local_tz)
            if created_at.tzinfo is None
            else created_at.astimezone(local_tz)
        )
        day_key = created_local.date()
        daily_counts[day_key] = daily_counts.get(day_key, 0) + 1

    registration_trend = [
        RegistrationTrendPointOut(
            date=(start_day + timedelta(days=offset)).isoformat(),
            count=daily_counts.get(start_day + timedelta(days=offset), 0),
        )
        for offset in range(trend_days)
    ]

    return DashboardStatsOut(
        total_events=len(events),
        active_events=active_events,
        total_registrations=sum(counts.values()),
        upcoming_events=upcoming_events,
        past_events=past_events,
        recent_registrations=recent_registrations,
        registration_trend=registration_trend,
    )


@router.get("/events", response_model=list[EventSummaryOut])
def list_events(
    current_org: Organization = Depends(get_current_org),
    db: Session = Depends(get_db),
) -> list[EventSummaryOut]:
    """List all events belonging to the authenticated organization."""
    events = list(
        db.scalars(
            select(Event)
            .where(Event.organization_id == current_org.id)
            .order_by(Event.created_at.desc())
        )
    )
    counts = _registration_counts_by_event(db, [e.id for e in events])
    return [_to_event_summary(e, counts.get(e.id, 0)) for e in events]


@router.post("/events", response_model=EventSummaryOut, status_code=status.HTTP_201_CREATED)
def create_event(
    payload: EventCreate,
    current_org: Organization = Depends(get_current_org),
    db: Session = Depends(get_db),
) -> EventSummaryOut:
    """Create a new event along with starter landing page configuration."""
    now_utc = datetime.now(UTC)
    reg_start = payload.reg_start_at or now_utc
    event_start_local = get_event_start_local(payload.event_date, payload.start_time)
    if payload.reg_start_at is not None:
        reg_start_local = (
            reg_start.replace(tzinfo=event_start_local.tzinfo)
            if reg_start.tzinfo is None
            else reg_start.astimezone(event_start_local.tzinfo)
        )
        if reg_start_local.date() < date.today():
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail="Registration open date cannot be in the past.",
            )
    event_start_utc = event_start_local.astimezone(UTC)
    default_reg_end = (
        event_start_utc if event_start_utc > reg_start else now_utc + timedelta(days=365)
    )
    reg_end = payload.reg_end_at or default_reg_end
    if reg_end <= reg_start:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Registration close date must be after registration open date.",
        )
    if payload.reg_end_at is not None:
        reg_end_local = (
            reg_end.replace(tzinfo=event_start_local.tzinfo)
            if reg_end.tzinfo is None
            else reg_end.astimezone(event_start_local.tzinfo)
        )
        if reg_end_local > event_start_local:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail="Registration close date & time cannot be after the event start date & time.",
            )

    event = Event(
        organization_id=current_org.id,
        slug=generate_unique_slug(db, payload.name),
        name=payload.name.strip(),
        description=payload.description.strip(),
        category=payload.category.strip(),
        event_date=payload.event_date,
        start_time=payload.start_time,
        end_time=payload.end_time,
        venue=payload.venue.strip(),
        mode=payload.mode,
        organizer_details=payload.organizer_details.strip(),
        contact_info=payload.contact_info.strip(),
        banner_url=payload.banner_url,
        logo_url=payload.logo_url,
        gallery_urls=payload.gallery_urls,
        promo_video_url=payload.promo_video_url,
        max_capacity=payload.max_capacity,
        reg_start_at=reg_start,
        reg_end_at=reg_end,
    )
    db.add(event)
    db.flush()

    db.add(_build_default_landing_page(event))
    db.add_all(
        [
            FormField(
                event_id=event.id,
                field_key="full_name",
                label="Full Name",
                field_type="short_text",
                is_required=True,
                placeholder="Jane Doe",
                options=[],
                order_index=0,
            ),
            FormField(
                event_id=event.id,
                field_key="email",
                label="Email Address",
                field_type="email",
                is_required=True,
                placeholder="jane@example.com",
                options=[],
                order_index=1,
            ),
            FormField(
                event_id=event.id,
                field_key="phone",
                label="Phone Number",
                field_type="phone",
                is_required=True,
                placeholder="+91 98765 43210",
                options=[],
                order_index=2,
            ),
        ]
    )
    db.commit()
    db.refresh(event)
    return _to_event_summary(event, 0)


@router.get("/events/{event_id}", response_model=EventSummaryOut)
def get_event(
    event: Event = Depends(get_owned_event),
    db: Session = Depends(get_db),
) -> EventSummaryOut:
    """Fetch a single event owned by the authenticated organization."""
    counts = _registration_counts_by_event(db, [event.id])
    return _to_event_summary(event, counts.get(event.id, 0))


@router.put("/events/{event_id}", response_model=EventSummaryOut)
def update_event(
    payload: EventUpdate,
    event: Event = Depends(get_owned_event),
    db: Session = Depends(get_db),
) -> EventSummaryOut:
    """Update core details, media, and capacity limits on an owned event."""
    counts = _registration_counts_by_event(db, [event.id])
    current_registrations = counts.get(event.id, 0)

    if payload.max_capacity is not None and payload.max_capacity < current_registrations:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Max capacity cannot be less than existing registrations ({current_registrations}).",
        )
    if payload.max_capacity is not None:
        total_tier_seats = (
            db.scalar(
                select(func.coalesce(func.sum(TicketCategory.quantity), 0)).where(
                    TicketCategory.event_id == event.id
                )
            )
            or 0
        )
        if payload.max_capacity < total_tier_seats:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Max capacity cannot be less than the sum of tier seats ({total_tier_seats}).",
            )
    if payload.event_date < date.today() and payload.event_date != event.event_date:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Event date cannot be moved into the past.",
        )

    event.name = payload.name.strip()
    event.description = payload.description.strip()
    event.category = payload.category.strip()
    event.event_date = payload.event_date
    event.start_time = payload.start_time
    event.end_time = payload.end_time
    event.venue = payload.venue.strip()
    event.mode = payload.mode
    event.organizer_details = payload.organizer_details.strip()
    event.contact_info = payload.contact_info.strip()
    event.banner_url = payload.banner_url
    event.logo_url = payload.logo_url
    if payload.gallery_urls is not None:
        event.gallery_urls = payload.gallery_urls
    event.promo_video_url = payload.promo_video_url

    prev_reg_start = event.reg_start_at
    if payload.max_capacity is not None:
        event.max_capacity = payload.max_capacity
    if payload.reg_start_at is not None:
        local_tz = get_event_start_local(event.event_date, event.start_time).tzinfo
        new_reg_start_local = (
            payload.reg_start_at.replace(tzinfo=local_tz)
            if payload.reg_start_at.tzinfo is None
            else payload.reg_start_at.astimezone(local_tz)
        )
        prev_reg_start_local = (
            prev_reg_start.replace(tzinfo=local_tz)
            if prev_reg_start.tzinfo is None
            else prev_reg_start.astimezone(local_tz)
        )
        if (
            new_reg_start_local.date() < date.today()
            and new_reg_start_local.date() != prev_reg_start_local.date()
        ):
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail="Registration open date cannot be in the past.",
            )
        event.reg_start_at = payload.reg_start_at
    if payload.reg_end_at is not None:
        event.reg_end_at = payload.reg_end_at

    if event.reg_end_at <= event.reg_start_at:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Registration close date must be after registration open date.",
        )
    if payload.reg_end_at is not None:
        event_start_local = get_event_start_local(event.event_date, event.start_time)
        reg_end_local = (
            event.reg_end_at.replace(tzinfo=event_start_local.tzinfo)
            if event.reg_end_at.tzinfo is None
            else event.reg_end_at.astimezone(event_start_local.tzinfo)
        )
        if reg_end_local > event_start_local:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail="Registration close date & time cannot be after the event start date & time.",
            )

    db.commit()
    db.refresh(event)
    return _to_event_summary(event, current_registrations)


@router.patch("/events/{event_id}/status", response_model=EventSummaryOut)
def update_event_status(
    payload: EventStatusUpdate,
    event: Event = Depends(get_owned_event),
    db: Session = Depends(get_db),
) -> EventSummaryOut:
    """Publish, unpublish, cancel, or toggle registration open/closed state."""
    if payload.status is not None:
        if payload.status == "published":
            has_tickets = db.scalar(
                select(func.count(TicketCategory.id)).where(TicketCategory.event_id == event.id)
            )
            if not has_tickets:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Add at least one ticket category before publishing this event.",
                )
        event.status = payload.status
        if payload.status in ("cancelled", "draft"):
            event.registrations_open = False

    if payload.registrations_open is not None:
        if event.status in ("cancelled", "draft") and payload.registrations_open:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Cannot open registrations for a {event.status} event.",
            )
        event.registrations_open = payload.registrations_open

    db.commit()
    db.refresh(event)
    counts = _registration_counts_by_event(db, [event.id])
    return _to_event_summary(event, counts.get(event.id, 0))


@router.delete("/events/{event_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_event(
    event: Event = Depends(get_owned_event),
    db: Session = Depends(get_db),
) -> None:
    """Delete an owned event and its associated configuration/registrations."""
    event_id = event.id
    db.delete(event)
    db.commit()
    storage_provider.delete_event_documents(event_id)
