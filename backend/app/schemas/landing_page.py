from datetime import datetime
import re
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.core.validators import validate_safe_media_url

HEX_COLOR_RE = re.compile(r"^#[0-9a-fA-F]{6}$")


class ThemeConfig(BaseModel):
    """Visual appearance settings customized by the organizer."""

    primary_color: str = "#2563eb"
    accent_color: str = "#0f172a"
    background_color: str = "#ffffff"
    font_family: Literal["inter", "serif", "mono", "poppins"] = "inter"
    appearance: Literal["light", "soft", "dark"] = "light"
    hero_banner_url: str | None = None

    @field_validator("primary_color", "accent_color", "background_color")
    @classmethod
    def validate_hex(cls, value: str) -> str:
        if not HEX_COLOR_RE.match(value):
            raise ValueError("Colors must be valid 6-digit hex codes like #2563eb")
        return value

    @field_validator("hero_banner_url")
    @classmethod
    def check_hero_banner_url(cls, value: str | None) -> str | None:
        return validate_safe_media_url(value)


class LandingSection(BaseModel):
    """Ordered section block on an event landing page."""

    id: str = Field(min_length=1, max_length=60)
    type: Literal["about", "schedule", "speakers", "sponsors", "venue", "faqs", "contact"]
    title: str = Field(min_length=1, max_length=120)
    enabled: bool = True
    content: dict[str, Any] = Field(default_factory=dict)


class LandingPageUpdate(BaseModel):
    """Payload to update an event's no-code landing page configuration."""

    template_id: str = Field(default="classic", max_length=50)
    headline: str = Field(min_length=2, max_length=250)
    subheadline: str | None = Field(default=None, max_length=500)
    highlights: list[str] = Field(default_factory=list, max_length=20)
    theme_config: ThemeConfig = Field(default_factory=ThemeConfig)
    sections: list[LandingSection] = Field(default_factory=list, max_length=30)


class LandingPageOut(BaseModel):
    """Serialized landing page configuration returned to builder and public view."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    event_id: int
    template_id: str
    headline: str
    subheadline: str | None
    highlights: list[str]
    theme_config: dict[str, Any]
    sections: list[dict[str, Any]]
    updated_at: datetime
