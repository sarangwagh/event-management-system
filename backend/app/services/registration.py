from datetime import UTC, date, datetime, time
import math
import re
import secrets
from typing import Any

from fastapi import HTTPException, status
from pydantic import EmailStr, TypeAdapter, ValidationError
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.validators import is_valid_phone
from app.models.event import Event
from app.models.form_field import FormField
from app.models.registration import Registration
from app.models.ticket_category import TicketCategory
from app.services.storage import REGISTRATION_FILE_REF_RE, storage_provider

_email_adapter = TypeAdapter(EmailStr)
_ISO_DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")


def get_event_start_local(event_date: date, start_time: time) -> datetime:
    """Combine event_date and start_time in the server's local timezone."""
    local_tz = datetime.now().astimezone().tzinfo
    return datetime.combine(event_date, start_time, tzinfo=local_tz)


def compute_availability(
    event: Event,
    total_registrations: int,
    categories: list[TicketCategory],
    now: datetime | None = None,
) -> tuple[bool, str, str]:
    """Determine live registration availability and user-facing reason."""
    now_utc = (now.replace(tzinfo=UTC) if now.tzinfo is None else now) if now else datetime.now(UTC)
    event_start_local = get_event_start_local(event.event_date, event.start_time)
    now_local = now_utc.astimezone(event_start_local.tzinfo)

    if event.status == "cancelled":
        return False, "cancelled", "This event has been cancelled."
    if event.status != "published":
        return False, "unpublished", "This event is not published."
    if not event.registrations_open:
        return False, "closed", "Registrations have been closed by the organizer."
    if now_local >= event_start_local:
        return (
            False,
            "event_started",
            "Registrations are closed because the event start time has passed.",
        )
    if now_utc < event.reg_start_at:
        return False, "not_started", "Registrations have not opened yet."
    if now_utc > event.reg_end_at:
        return False, "ended", "Registration deadline has passed."
    if total_registrations >= event.max_capacity:
        return False, "sold_out", "Event is at full capacity."
    if not categories or all(c.registered_count >= c.quantity for c in categories):
        return False, "sold_out", "All ticket categories are sold out."
    return True, "open", "Registrations are open."


def validate_dynamic_responses(
    form_fields: list[FormField],
    raw_responses: dict[str, Any],
    event_id: int | None = None,
) -> tuple[dict[str, Any], dict[str, str]]:
    """Validate submitted answers against dynamic form fields and return structured snapshots + errors."""
    field_errors: dict[str, str] = {}
    structured: dict[str, Any] = {}

    for field in form_fields:
        raw_val = raw_responses.get(field.field_key)

        if field.field_type == "checkbox":
            if raw_val is None:
                selected: list[str] = []
            elif isinstance(raw_val, list):
                selected = [str(item).strip() for item in raw_val if str(item).strip()]
            else:
                field_errors[field.field_key] = f"{field.label} must be a list of selections."
                continue

            invalid_opts = [opt for opt in selected if opt not in field.options]
            if invalid_opts:
                field_errors[field.field_key] = f"Invalid option selected for {field.label}."
                continue
            if field.is_required and not selected:
                field_errors[field.field_key] = f"{field.label} requires at least one selection."
                continue

            structured[field.field_key] = {
                "label": field.label,
                "field_type": field.field_type,
                "value": selected,
            }
            continue

        str_val = "" if raw_val is None else str(raw_val).strip()
        if field.is_required and not str_val:
            field_errors[field.field_key] = f"{field.label} is required."
            continue

        if not str_val:
            structured[field.field_key] = {
                "label": field.label,
                "field_type": field.field_type,
                "value": "",
            }
            continue

        cleaned_val: Any = str_val
        max_len = 5000 if field.field_type == "long_text" else 500
        if len(str_val) > max_len:
            field_errors[field.field_key] = f"{field.label} cannot exceed {max_len} characters."
            continue

        if field.field_type == "email":
            try:
                cleaned_val = str(_email_adapter.validate_python(str_val.lower()))
            except ValidationError:
                field_errors[field.field_key] = "Please enter a valid email address."
                continue
        elif field.field_type == "phone":
            if not is_valid_phone(str_val):
                field_errors[field.field_key] = "Please enter a valid phone number."
                continue
        elif field.field_type == "number":
            try:
                num = float(str_val)
                if not math.isfinite(num):
                    raise ValueError
                cleaned_val = int(num) if num.is_integer() else num
            except ValueError:
                field_errors[field.field_key] = "Please enter a valid number."
                continue
        elif field.field_type in ("dropdown", "radio"):
            if str_val not in field.options:
                field_errors[field.field_key] = f"Invalid choice for {field.label}."
                continue
        elif field.field_type == "date":
            if not _ISO_DATE_RE.match(str_val):
                field_errors[field.field_key] = "Please enter a valid date (YYYY-MM-DD)."
                continue
            try:
                date.fromisoformat(str_val)
            except ValueError:
                field_errors[field.field_key] = "Please enter a valid date (YYYY-MM-DD)."
                continue
        elif field.field_type == "file_upload":
            raw_ref, _, raw_name = str_val.partition("|")
            stored_ref = raw_ref.strip()
            if (
                not REGISTRATION_FILE_REF_RE.match(stored_ref)
                or event_id is None
                or storage_provider.get_registration_document_path(event_id, stored_ref) is None
            ):
                field_errors[field.field_key] = (
                    "Please upload a valid PDF or image file (max 5 MB)."
                )
                continue
            safe_name = re.sub(r"[^a-zA-Z0-9._ \-]", "_", raw_name).strip("._ ")[:120]
            structured[field.field_key] = {
                "label": field.label,
                "field_type": field.field_type,
                "value": stored_ref,
                "file_name": safe_name or stored_ref,
            }
            continue

        structured[field.field_key] = {
            "label": field.label,
            "field_type": field.field_type,
            "value": cleaned_val,
        }

    return structured, field_errors


def _extract_participant_identity(
    form_fields: list[FormField],
    structured_responses: dict[str, Any],
) -> tuple[str, str, str | None, str | None, str | None]:
    """Derive participant identity values and source field keys from dynamic form responses."""
    name_val: str | None = None
    email_val: str | None = None
    phone_val: str | None = None
    email_key: str | None = None
    phone_key: str | None = None

    for field in form_fields:
        val = structured_responses.get(field.field_key, {}).get("value")
        str_val = str(val).strip() if val is not None and not isinstance(val, list) else ""
        if not str_val:
            continue

        key_lower = field.field_key.lower()
        label_lower = field.label.lower()

        if name_val is None and (
            "name" in key_lower or "name" in label_lower or field.field_type == "short_text"
        ):
            name_val = str_val
        if email_val is None and (field.field_type == "email" or "email" in key_lower):
            email_val = str_val.lower()
            email_key = field.field_key
        if phone_val is None and (field.field_type == "phone" or "phone" in key_lower):
            phone_val = str_val
            phone_key = field.field_key

    return name_val or "Participant", email_val or "", phone_val, email_key, phone_key


def _generate_registration_code(db: Session) -> str:
    for _ in range(10):
        code = f"REG-{secrets.token_hex(5).upper()}"
        if db.scalar(select(Registration.id).where(Registration.registration_code == code)) is None:
            return code
    return f"REG-{secrets.token_hex(8).upper()}"


def register_participant_atomic(
    *,
    db: Session,
    slug: str,
    ticket_category_id: int,
    raw_responses: dict[str, Any],
) -> tuple[Event, TicketCategory, Registration]:
    """Perform concurrency-safe capacity/window checks and persist participant registration."""
    event = db.scalar(select(Event).where(Event.slug == slug).with_for_update())
    if not event or event.status == "draft":
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Event not found or not published.",
        )

    categories = list(
        db.scalars(
            select(TicketCategory)
            .where(TicketCategory.event_id == event.id)
            .order_by(TicketCategory.id.asc())
            .with_for_update()
        )
    )
    total_registrations = (
        db.scalar(select(func.count(Registration.id)).where(Registration.event_id == event.id)) or 0
    )

    is_open, _status_code, message = compute_availability(event, total_registrations, categories)
    if not is_open:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=message)

    chosen_category = next((c for c in categories if c.id == ticket_category_id), None)
    if not chosen_category:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Selected ticket category does not exist for this event.",
        )

    if chosen_category.registered_count >= chosen_category.quantity:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"'{chosen_category.name}' tickets are sold out.",
        )

    form_fields = list(
        db.scalars(
            select(FormField)
            .where(FormField.event_id == event.id)
            .order_by(FormField.order_index.asc(), FormField.id.asc())
        )
    )
    structured, field_errors = validate_dynamic_responses(
        form_fields, raw_responses, event_id=event.id
    )
    if field_errors:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail={"message": "Please correct the highlighted form fields.", "fields": field_errors},
        )

    (
        participant_name,
        participant_email,
        participant_phone,
        email_field_key,
        phone_field_key,
    ) = _extract_participant_identity(form_fields, structured)

    duplicate_fields: dict[str, str] = {}
    if participant_email:
        dup_email_id = db.scalar(
            select(Registration.id).where(
                Registration.event_id == event.id,
                func.lower(Registration.participant_email) == participant_email,
            )
        )
        if dup_email_id is not None and email_field_key:
            duplicate_fields[email_field_key] = "This email is already registered for this event."

    phone_digits = re.sub(r"\D", "", participant_phone or "")
    if phone_digits:
        dup_phone_id = db.scalar(
            select(Registration.id).where(
                Registration.event_id == event.id,
                Registration.participant_phone.is_not(None),
                func.regexp_replace(Registration.participant_phone, r"[^0-9]", "", "g")
                == phone_digits,
            )
        )
        if dup_phone_id is not None and phone_field_key:
            duplicate_fields[phone_field_key] = (
                "This phone number is already registered for this event."
            )

    if duplicate_fields:
        dup_msg = (
            "A registration with this email and phone number already exists for this event."
            if len(duplicate_fields) > 1
            else next(iter(duplicate_fields.values()))
        )
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={"message": dup_msg, "fields": duplicate_fields},
        )

    reg_code = _generate_registration_code(db)

    registration = Registration(
        registration_code=reg_code,
        event_id=event.id,
        ticket_category_id=chosen_category.id,
        participant_name=participant_name,
        participant_email=participant_email,
        participant_phone=participant_phone,
        form_responses=structured,
    )
    chosen_category.registered_count += 1
    db.add(registration)
    db.commit()
    db.refresh(registration)

    return event, chosen_category, registration
