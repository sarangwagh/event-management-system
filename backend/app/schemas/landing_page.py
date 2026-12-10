from datetime import datetime
import re
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.core.validators import validate_safe_media_url, validate_safe_venue

HEX_COLOR_RE = re.compile(r"^#[0-9a-fA-F]{6}$")


def _clean_text(value: Any, label: str, min_len: int, max_len: int) -> str:
    """Validate and trim a section field string within length bounds."""
    if not isinstance(value, str):
        if min_len > 0:
            raise ValueError(f"{label} is required.")
        return ""
    cleaned = value.strip()
    if len(cleaned) < min_len:
        if min_len == 1:
            raise ValueError(f"{label} is required.")
        raise ValueError(f"{label} must be at least {min_len} characters.")
    if len(cleaned) > max_len:
        raise ValueError(f"{label} cannot exceed {max_len} characters.")
    return cleaned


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

    @model_validator(mode="after")
    def validate_section(self) -> "LandingSection":
        self.id = self.id.strip()
        self.title = self.title.strip()
        if not self.id or not self.title:
            raise ValueError("Section id and title cannot be blank.")

        content = self.content
        if self.type == "about":
            content["body"] = _clean_text(content.get("body"), "About description", 5, 5000)
            if "image_url" in content:
                content["image_url"] = validate_safe_media_url(content.get("image_url"))
        elif self.type == "schedule":
            items = content.get("items")
            if not isinstance(items, list):
                raise ValueError("Schedule items must be a list.")
            if len(items) > 50:
                raise ValueError("Schedule cannot exceed 50 slots.")
            if self.enabled and len(items) == 0:
                raise ValueError("Schedule section requires at least one slot.")
            cleaned_items: list[dict[str, Any]] = []
            for idx, item in enumerate(items, start=1):
                if not isinstance(item, dict):
                    raise ValueError(f"Schedule slot #{idx} must be an object.")
                cleaned_items.append(
                    {
                        "time": _clean_text(item.get("time"), f"Schedule slot #{idx} time", 1, 40),
                        "title": _clean_text(item.get("title"), f"Schedule slot #{idx} title", 2, 150),
                        "description": _clean_text(
                            item.get("description") or "",
                            f"Schedule slot #{idx} description",
                            0,
                            500,
                        ),
                    }
                )
            content["items"] = cleaned_items
        elif self.type == "speakers":
            items = content.get("items")
            if not isinstance(items, list):
                raise ValueError("Speakers must be a list.")
            if len(items) > 50:
                raise ValueError("Speakers cannot exceed 50 entries.")
            cleaned_items = []
            for idx, item in enumerate(items, start=1):
                if not isinstance(item, dict):
                    raise ValueError(f"Speaker #{idx} must be an object.")
                cleaned_items.append(
                    {
                        "name": _clean_text(item.get("name"), f"Speaker #{idx} name", 2, 120),
                        "role": _clean_text(item.get("role"), f"Speaker #{idx} role", 2, 120),
                        "bio": _clean_text(item.get("bio") or "", f"Speaker #{idx} bio", 0, 500),
                        "image_url": validate_safe_media_url(item.get("image_url")),
                    }
                )
            content["items"] = cleaned_items
        elif self.type == "sponsors":
            items = content.get("items")
            if not isinstance(items, list):
                raise ValueError("Sponsors must be a list.")
            if len(items) > 50:
                raise ValueError("Sponsors cannot exceed 50 entries.")
            cleaned_items = []
            for idx, item in enumerate(items, start=1):
                if not isinstance(item, dict):
                    raise ValueError(f"Sponsor #{idx} must be an object.")
                cleaned_items.append(
                    {
                        "name": _clean_text(item.get("name"), f"Sponsor #{idx} name", 2, 120),
                        "tier": _clean_text(item.get("tier"), f"Sponsor #{idx} tier", 2, 80),
                        "logo_url": validate_safe_media_url(item.get("logo_url")),
                    }
                )
            content["items"] = cleaned_items
        elif self.type == "venue":
            venue_name = _clean_text(
                content.get("venue_name"), "Venue name / platform", 2, 300
            )
            content["venue_name"] = validate_safe_venue(venue_name)
            mode_val = _clean_text(content.get("mode"), "Venue mode", 2, 50).lower()
            if mode_val not in ("online", "offline"):
                raise ValueError("Venue mode must be 'online' or 'offline'.")
            content["mode"] = mode_val
            content["instructions"] = _clean_text(
                content.get("instructions") or "", "Venue instructions", 0, 1000
            )
        elif self.type == "faqs":
            items = content.get("items")
            if not isinstance(items, list):
                raise ValueError("FAQs must be a list.")
            if len(items) > 50:
                raise ValueError("FAQs cannot exceed 50 entries.")
            if self.enabled and len(items) == 0:
                raise ValueError("FAQs section requires at least one FAQ item.")
            cleaned_items = []
            for idx, item in enumerate(items, start=1):
                if not isinstance(item, dict):
                    raise ValueError(f"FAQ #{idx} must be an object.")
                cleaned_items.append(
                    {
                        "question": _clean_text(
                            item.get("question"), f"FAQ #{idx} question", 3, 300
                        ),
                        "answer": _clean_text(item.get("answer"), f"FAQ #{idx} answer", 2, 1500),
                    }
                )
            content["items"] = cleaned_items
        elif self.type == "contact":
            content["organizer"] = _clean_text(
                content.get("organizer"), "Organizer name", 2, 200
            )
            content["contact"] = _clean_text(
                content.get("contact"), "Contact email / phone", 5, 300
            )
            content["note"] = _clean_text(content.get("note") or "", "Helpdesk note", 0, 500)

        return self


class LandingPageUpdate(BaseModel):
    """Payload to update an event's no-code landing page configuration."""

    template_id: Literal["classic", "spotlight", "editorial"] = "classic"
    headline: str = Field(min_length=2, max_length=250)
    subheadline: str | None = Field(default=None, max_length=500)
    highlights: list[str] = Field(default_factory=list, max_length=20)
    theme_config: ThemeConfig = Field(default_factory=ThemeConfig)
    sections: list[LandingSection] = Field(default_factory=list, max_length=30)

    @model_validator(mode="after")
    def validate_headline(self) -> "LandingPageUpdate":
        self.headline = self.headline.strip()
        if len(self.headline) < 2:
            raise ValueError("Headline must be at least 2 characters.")
        if self.subheadline is not None:
            self.subheadline = self.subheadline.strip() or None
        cleaned_highlights: list[str] = []
        for h in self.highlights:
            if isinstance(h, str) and h.strip():
                trimmed = h.strip()
                if len(trimmed) > 120:
                    raise ValueError("Each highlight cannot exceed 120 characters.")
                cleaned_highlights.append(trimmed)
        self.highlights = cleaned_highlights
        return self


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
