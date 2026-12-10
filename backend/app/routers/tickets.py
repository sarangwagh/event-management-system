from datetime import date

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_owned_event
from app.models.event import Event
from app.models.registration import Registration
from app.models.ticket_category import TicketCategory
from app.schemas.tickets import TicketCategoryOut, TicketsConfigOut, TicketsConfigUpdate
from app.services.registration import get_event_start_local

router = APIRouter(prefix="/api/events/{event_id}/tickets", tags=["tickets"])


def _serialize_tickets(event: Event, db: Session) -> TicketsConfigOut:
    categories = list(
        db.scalars(
            select(TicketCategory)
            .where(TicketCategory.event_id == event.id)
            .order_by(TicketCategory.id.asc())
        )
    )
    total_registrations = (
        db.scalar(select(func.count(Registration.id)).where(Registration.event_id == event.id)) or 0
    )

    return TicketsConfigOut(
        event_id=event.id,
        max_capacity=event.max_capacity,
        total_registrations=total_registrations,
        remaining_event_seats=max(0, event.max_capacity - total_registrations),
        reg_start_at=event.reg_start_at,
        reg_end_at=event.reg_end_at,
        categories=[
            TicketCategoryOut(
                id=c.id,
                event_id=c.event_id,
                name=c.name,
                description=c.description,
                quantity=c.quantity,
                registered_count=c.registered_count,
                remaining_seats=max(0, c.quantity - c.registered_count),
            )
            for c in categories
        ],
    )


@router.get("", response_model=TicketsConfigOut)
def get_tickets_config(
    event: Event = Depends(get_owned_event),
    db: Session = Depends(get_db),
) -> TicketsConfigOut:
    """Return event capacity limits, registration window, and ticket categories."""
    return _serialize_tickets(event, db)


@router.put("", response_model=TicketsConfigOut)
def update_tickets_config(
    payload: TicketsConfigUpdate,
    event: Event = Depends(get_owned_event),
    db: Session = Depends(get_db),
) -> TicketsConfigOut:
    """Update capacity, registration dates, and ticket categories safely."""
    total_registrations = (
        db.scalar(select(func.count(Registration.id)).where(Registration.event_id == event.id)) or 0
    )
    if payload.max_capacity < total_registrations:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Max capacity cannot be less than current registrations ({total_registrations}).",
        )

    event_start_local = get_event_start_local(event.event_date, event.start_time)
    reg_start_local = (
        payload.reg_start_at.replace(tzinfo=event_start_local.tzinfo)
        if payload.reg_start_at.tzinfo is None
        else payload.reg_start_at.astimezone(event_start_local.tzinfo)
    )
    reg_end_local = (
        payload.reg_end_at.replace(tzinfo=event_start_local.tzinfo)
        if payload.reg_end_at.tzinfo is None
        else payload.reg_end_at.astimezone(event_start_local.tzinfo)
    )
    existing_reg_start_local = (
        event.reg_start_at.replace(tzinfo=event_start_local.tzinfo)
        if event.reg_start_at.tzinfo is None
        else event.reg_start_at.astimezone(event_start_local.tzinfo)
    )
    if reg_start_local.date() < date.today() and reg_start_local.date() != existing_reg_start_local.date():
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Registration open date cannot be in the past.",
        )
    if reg_start_local >= event_start_local:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Registration open date & time must be before the event start date & time.",
        )
    if reg_end_local > event_start_local:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Registration close date & time cannot be after the event start date & time.",
        )

    existing_rows = list(
        db.scalars(select(TicketCategory).where(TicketCategory.event_id == event.id))
    )
    existing_by_id = {row.id: row for row in existing_rows}
    incoming_ids = {item.id for item in payload.categories if item.id is not None}

    # Block removing ticket categories that already have participant registrations.
    for row in existing_rows:
        if row.id not in incoming_ids:
            if row.registered_count > 0:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail=f"Cannot remove '{row.name}' because {row.registered_count} participant(s) already registered for it.",
                )
            db.delete(row)

    if len(payload.categories) == 1 and payload.categories[0].quantity != payload.max_capacity:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="When there is only one ticket category, its seat quantity must equal Max Event Capacity.",
        )

    for item in payload.categories:
        if item.id is not None and item.id in existing_by_id:
            row = existing_by_id[item.id]
            if item.quantity < row.registered_count:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Quantity for '{item.name}' cannot be below already registered seats ({row.registered_count}).",
                )
            row.name = item.name
            row.description = item.description
            row.quantity = item.quantity
        else:
            db.add(
                TicketCategory(
                    event_id=event.id,
                    name=item.name,
                    description=item.description,
                    quantity=item.quantity,
                    registered_count=0,
                )
            )

    event.max_capacity = payload.max_capacity
    event.reg_start_at = payload.reg_start_at
    event.reg_end_at = payload.reg_end_at

    db.commit()
    db.refresh(event)
    return _serialize_tickets(event, db)
