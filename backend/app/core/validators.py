import re

_PHONE_CHARS_RE = re.compile(r"^[+\d][\d\s\-()]{6,25}$")


def is_valid_phone(phone: str) -> bool:
    """Validate phone format and ensure between 7 and 15 actual digits."""
    cleaned = phone.strip()
    if not _PHONE_CHARS_RE.match(cleaned):
        return False
    digits = re.sub(r"\D", "", cleaned)
    return 7 <= len(digits) <= 15


def validate_safe_media_url(url: str | None) -> str | None:
    """Allow only local /uploads/ paths or explicit http(s) URLs."""
    if url is None:
        return None
    cleaned = url.strip()
    if not cleaned:
        return None
    if cleaned.startswith("/uploads/") or cleaned.startswith("http://") or cleaned.startswith("https://"):
        return cleaned
    raise ValueError("Media URL must start with /uploads/, http://, or https://")
