from collections.abc import Iterator

import pytest

from app.core.config import settings


@pytest.fixture(autouse=True)
def disable_external_smtp_in_tests(monkeypatch: pytest.MonkeyPatch) -> Iterator[None]:
    """Prevent test registrations from sending real emails through local .env SMTP credentials."""
    monkeypatch.setattr(settings, "SMTP_HOST", "")
    yield
