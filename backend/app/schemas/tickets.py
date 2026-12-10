from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, model_validator


class TicketCategoryInput(BaseModel):
    """Free ticket tier definition submitted from the event studio."""

    id: int | None = None
    name: str = Field(min_length=1, max_length=120)
    description: str | None = Field(default=None, max_length=300)
    quantity: int = Field(ge=1, le=1000000)

    @model_validator(mode="after")
    def clean_strings(self) -> "TicketCategoryInput":
        self.name = self.name.strip()
        if not self.name:
            raise ValueError("Ticket category name cannot be empty.")
        self.description = (
            self.description.strip() if self.description and self.description.strip() else None
        )
        return self


class TicketsConfigUpdate(BaseModel):
    """Updates event-level capacity, registration window, and ticket categories."""

    max_capacity: int = Field(ge=1, le=1000000)
    reg_start_at: datetime
    reg_end_at: datetime
    categories: list[TicketCategoryInput] = Field(min_length=1, max_length=25)

    @model_validator(mode="after")
    def validate_window(self) -> "TicketsConfigUpdate":
        if self.reg_end_at <= self.reg_start_at:
            raise ValueError("Registration close date must be after registration open date.")
        names = [c.name.lower() for c in self.categories]
        if len(names) != len(set(names)):
            raise ValueError("Ticket category names must be unique per event.")
        total_tier_seats = sum(c.quantity for c in self.categories)
        if self.max_capacity < total_tier_seats:
            raise ValueError(
                f"Max event capacity ({self.max_capacity}) cannot be less than the sum of tier seats ({total_tier_seats})."
            )
        return self


class TicketCategoryOut(BaseModel):
    """Serialized ticket tier including booked and remaining seat counts."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    event_id: int
    name: str
    description: str | None
    quantity: int
    registered_count: int
    remaining_seats: int


class TicketsConfigOut(BaseModel):
    """Combined event capacity, window, and ticket tier summary."""

    event_id: int
    max_capacity: int
    total_registrations: int
    remaining_event_seats: int
    reg_start_at: datetime
    reg_end_at: datetime
    categories: list[TicketCategoryOut]
