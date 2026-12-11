import re
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator

FieldType = Literal[
    "short_text",
    "long_text",
    "email",
    "phone",
    "number",
    "dropdown",
    "radio",
    "checkbox",
    "date",
    "file_upload",
]

FIELD_KEY_RE = re.compile(r"^[a-z][a-z0-9_]{0,95}$")
CHOICE_TYPES = {"dropdown", "radio", "checkbox"}


class FormFieldInput(BaseModel):
    """Configurable form question submitted from the dynamic form builder."""

    field_key: str = Field(min_length=1, max_length=100)
    label: str = Field(min_length=1, max_length=200)
    field_type: FieldType
    is_required: bool = False
    placeholder: str | None = Field(default=None, max_length=250)
    options: list[str] = Field(default_factory=list, max_length=50)

    @model_validator(mode="after")
    def validate_field(self) -> "FormFieldInput":
        self.field_key = self.field_key.strip().lower()
        self.label = self.label.strip()
        if not FIELD_KEY_RE.match(self.field_key):
            raise ValueError(
                f"Invalid field key '{self.field_key}'. Use lowercase letters, numbers, and underscores."
            )
        if not self.label:
            raise ValueError("Field label cannot be empty.")

        cleaned_options = [opt.strip() for opt in self.options if opt and opt.strip()]
        if self.field_type in CHOICE_TYPES:
            if not cleaned_options:
                raise ValueError(
                    f"Field '{self.label}' ({self.field_type}) must define at least one option."
                )
            self.options = list(dict.fromkeys(cleaned_options))
        else:
            self.options = []

        self.placeholder = self.placeholder.strip() if self.placeholder and self.placeholder.strip() else None
        return self


class FormFieldsUpdate(BaseModel):
    """Ordered list of registration form fields for an event."""

    fields: list[FormFieldInput] = Field(min_length=1, max_length=50)

    @model_validator(mode="after")
    def validate_unique_keys(self) -> "FormFieldsUpdate":
        seen: set[str] = set()
        for field in self.fields:
            if field.field_key in seen:
                raise ValueError(f"Duplicate field key '{field.field_key}' is not allowed.")
            seen.add(field.field_key)
        return self


class FormFieldOut(BaseModel):
    """Persisted registration form field definition."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    event_id: int
    field_key: str
    label: str
    field_type: str
    is_required: bool
    placeholder: str | None
    options: list[str]
    order_index: int
