import csv
from datetime import UTC, date, datetime, time
import io
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import FileResponse, StreamingResponse
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_owned_event
from app.models.event import Event
from app.models.form_field import FormField
from app.models.registration import Registration
from app.models.ticket_category import TicketCategory
from app.routers.events import _to_event_summary
from app.schemas.management import EventManagementOut, ParticipantOut
from app.schemas.tickets import TicketCategoryOut
from app.services.storage import storage_provider

router = APIRouter(prefix="/api/events/{event_id}", tags=["management"])


def _sanitize_csv_cell(value: Any) -> str:
    """Prevent spreadsheet formula injection while normalizing lists and empty values."""
    if value is None:
        return ""
    text = ", ".join(str(item) for item in value) if isinstance(value, list) else str(value)
    if text and text[0] in ("=", "+", "-", "@", "\t", "\r"):
        return f"'{text}"
    return text


def _build_participant_query(
    *,
    event_id: int,
    search: str | None,
    ticket_category_id: int | None,
    date_from: date | None,
    date_to: date | None,
):
    stmt = (
        select(Registration, TicketCategory.name)
        .join(TicketCategory, Registration.ticket_category_id == TicketCategory.id)
        .where(Registration.event_id == event_id)
    )

    if search and search.strip():
        pattern = f"%{search.strip()}%"
        stmt = stmt.where(
            or_(
                Registration.participant_name.ilike(pattern),
                Registration.participant_email.ilike(pattern),
                Registration.participant_phone.ilike(pattern),
                Registration.registration_code.ilike(pattern),
            )
        )

    if ticket_category_id is not None:
        stmt = stmt.where(Registration.ticket_category_id == ticket_category_id)

    if date_from is not None:
        start_dt = datetime.combine(date_from, time.min, tzinfo=UTC)
        stmt = stmt.where(Registration.created_at >= start_dt)

    if date_to is not None:
        end_dt = datetime.combine(date_to, time.max, tzinfo=UTC)
        stmt = stmt.where(Registration.created_at <= end_dt)

    return stmt.order_by(Registration.created_at.desc())


@router.get("/manage", response_model=EventManagementOut)
def get_event_management(
    search: str | None = Query(default=None),
    ticket_category_id: int | None = Query(default=None),
    date_from: date | None = Query(default=None),
    date_to: date | None = Query(default=None),
    event: Event = Depends(get_owned_event),
    db: Session = Depends(get_db),
) -> EventManagementOut:
    """Fetch per-event stats, category quotas, and searchable/filterable participants."""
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

    rows = db.execute(
        _build_participant_query(
            event_id=event.id,
            search=search,
            ticket_category_id=ticket_category_id,
            date_from=date_from,
            date_to=date_to,
        )
    ).all()

    participants = [
        ParticipantOut(
            id=reg.id,
            registration_code=reg.registration_code,
            ticket_category_id=reg.ticket_category_id,
            ticket_category_name=cat_name,
            participant_name=reg.participant_name,
            participant_email=reg.participant_email,
            participant_phone=reg.participant_phone,
            form_responses=reg.form_responses,
            created_at=reg.created_at,
        )
        for reg, cat_name in rows
    ]

    return EventManagementOut(
        event=_to_event_summary(event, total_registrations),
        seats_remaining=max(0, event.max_capacity - total_registrations),
        ticket_breakdown=[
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
        participants=participants,
        total_matching=len(participants),
    )


@router.get("/participants/export")
def export_participants_csv(
    search: str | None = Query(default=None),
    ticket_category_id: int | None = Query(default=None),
    date_from: date | None = Query(default=None),
    date_to: date | None = Query(default=None),
    event: Event = Depends(get_owned_event),
    db: Session = Depends(get_db),
) -> StreamingResponse:
    """Export filtered participants and their dynamic form responses as a CSV download."""
    rows = db.execute(
        _build_participant_query(
            event_id=event.id,
            search=search,
            ticket_category_id=ticket_category_id,
            date_from=date_from,
            date_to=date_to,
        )
    ).all()

    fields = list(
        db.scalars(
            select(FormField)
            .where(FormField.event_id == event.id)
            .order_by(FormField.order_index.asc(), FormField.id.asc())
        )
    )

    # Preserve ordered dynamic form columns plus any historical keys from older form versions.
    column_keys: list[str] = []
    column_labels: dict[str, str] = {}
    for field in fields:
        column_keys.append(field.field_key)
        column_labels[field.field_key] = field.label

    for reg, _cat_name in rows:
        for key, entry in reg.form_responses.items():
            if key not in column_labels:
                column_keys.append(key)
                label = entry.get("label") if isinstance(entry, dict) else None
                column_labels[key] = str(label or key)

    buffer = io.StringIO()
    writer = csv.writer(buffer)
    headers = [
        "Registration ID",
        "Ticket Category",
        "Registered At (UTC)",
        "Participant Name",
        "Participant Email",
        "Participant Phone",
        *[column_labels[k] for k in column_keys],
    ]
    writer.writerow(headers)

    for reg, cat_name in rows:
        dynamic_values: list[str] = []
        for key in column_keys:
            entry = reg.form_responses.get(key)
            if isinstance(entry, dict):
                val = entry.get("file_name") if entry.get("field_type") == "file_upload" else entry.get("value")
            else:
                val = entry
            dynamic_values.append(_sanitize_csv_cell(val))

        writer.writerow(
            [
                _sanitize_csv_cell(reg.registration_code),
                _sanitize_csv_cell(cat_name),
                _sanitize_csv_cell(reg.created_at.isoformat()),
                _sanitize_csv_cell(reg.participant_name),
                _sanitize_csv_cell(reg.participant_email),
                _sanitize_csv_cell(reg.participant_phone or ""),
                *dynamic_values,
            ]
        )

    csv_bytes = buffer.getvalue().encode("utf-8-sig")
    safe_slug = "".join(ch for ch in event.slug if ch.isalnum() or ch in ("-", "_")) or "event"
    return StreamingResponse(
        iter([csv_bytes]),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{safe_slug}-participants.csv"'},
    )


_EXT_MIME_MAP = {
    ".pdf": "application/pdf",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".webp": "image/webp",
}


@router.get("/files/{file_ref}")
def download_registration_file(
    file_ref: str,
    event: Event = Depends(get_owned_event),
) -> FileResponse:
    """Serve a private participant form attachment strictly to the owning organization."""
    file_path = storage_provider.get_registration_document_path(event.id, file_ref)
    if not file_path:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Attachment not found.",
        )
    media_type = _EXT_MIME_MAP.get(file_path.suffix.lower(), "application/octet-stream")
    return FileResponse(
        path=file_path,
        media_type=media_type,
        filename=file_path.name,
        headers={"X-Content-Type-Options": "nosniff"},
    )
