from fastapi import APIRouter, Depends
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_owned_event
from app.models.event import Event
from app.models.form_field import FormField
from app.schemas.form_fields import FormFieldOut, FormFieldsUpdate

router = APIRouter(prefix="/api/events/{event_id}/form-fields", tags=["form-fields"])


@router.get("", response_model=list[FormFieldOut])
def get_form_fields(
    event: Event = Depends(get_owned_event),
    db: Session = Depends(get_db),
) -> list[FormFieldOut]:
    """List the ordered dynamic registration form fields for an owned event."""
    fields = list(
        db.scalars(
            select(FormField)
            .where(FormField.event_id == event.id)
            .order_by(FormField.order_index.asc(), FormField.id.asc())
        )
    )
    return [FormFieldOut.model_validate(f) for f in fields]


@router.put("", response_model=list[FormFieldOut])
def replace_form_fields(
    payload: FormFieldsUpdate,
    event: Event = Depends(get_owned_event),
    db: Session = Depends(get_db),
) -> list[FormFieldOut]:
    """Replace and reorder the dynamic registration form fields for an owned event."""
    db.execute(delete(FormField).where(FormField.event_id == event.id))
    db.flush()

    created: list[FormField] = []
    for idx, field_in in enumerate(payload.fields):
        row = FormField(
            event_id=event.id,
            field_key=field_in.field_key,
            label=field_in.label,
            field_type=field_in.field_type,
            is_required=field_in.is_required,
            placeholder=field_in.placeholder,
            options=field_in.options,
            order_index=idx,
        )
        db.add(row)
        created.append(row)

    db.commit()
    for row in created:
        db.refresh(row)

    return [FormFieldOut.model_validate(f) for f in created]
