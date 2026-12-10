import re
from urllib.parse import urlparse

_PHONE_CHARS_RE = re.compile(r"^[+\d][\d\s\-()]{6,25}$")
_UNSAFE_SCHEME_RE = re.compile(r"^\s*(javascript|data|vbscript)\s*:", re.IGNORECASE)


def is_valid_phone(phone: str) -> bool:
    """Validate phone format and ensure between 7 and 15 actual digits."""
    cleaned = phone.strip()
    if not _PHONE_CHARS_RE.match(cleaned):
        return False
    digits = re.sub(r"\D", "", cleaned)
    return 7 <= len(digits) <= 15


def validate_safe_media_url(url: str | None) -> str | None:
    """Allow only safe local /uploads/ paths (no path traversal) or http(s) URLs."""
    if url is None:
        return None
    cleaned = url.strip()
    if not cleaned:
        return None
    if cleaned.startswith("/uploads/"):
        if ".." in cleaned or "\\" in cleaned:
            raise ValueError("Invalid upload path.")
        return cleaned
    if cleaned.startswith("http://") or cleaned.startswith("https://"):
        return cleaned
    raise ValueError("Media URL must start with /uploads/, http://, or https://")


def validate_safe_video_url(url: str | None) -> str | None:
    """Validate optional promotional video link as a well-formed http(s) URL."""
    if url is None:
        return None
    cleaned = url.strip()
    if not cleaned:
        return None
    if len(cleaned) > 500:
        raise ValueError("Promotional video URL cannot exceed 500 characters.")
    parsed = urlparse(cleaned)
    if parsed.scheme.lower() not in ("http", "https") or not parsed.netloc or "." not in parsed.netloc:
        raise ValueError("Promotional video link must be a valid http:// or https:// URL.")
    return cleaned


def validate_safe_venue(venue: str) -> str:
    """Reject script/data URI schemes in venue or meeting link text."""
    cleaned = venue.strip()
    if _UNSAFE_SCHEME_RE.match(cleaned):
        raise ValueError("Venue or meeting link contains an unsupported URI scheme.")
    return cleaned
