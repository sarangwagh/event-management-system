import asyncio
import base64
from email.message import EmailMessage
from typing import Any

import aiosmtplib
import httpx
import pytest

from app.core.config import settings
from app.services import email as email_service


def test_send_confirmation_email_renders_custom_branding_and_escapes_html(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    captured: dict[str, Any] = {}

    async def fake_send(msg: EmailMessage, **kwargs: Any) -> None:
        captured["msg"] = msg
        captured["kwargs"] = kwargs

    monkeypatch.setattr(settings, "BREVO_API_KEY", "")
    monkeypatch.setattr(settings, "SMTP_HOST", "smtp-relay.brevo.com")
    monkeypatch.setattr(settings, "SMTP_PORT", 587)
    monkeypatch.setattr(settings, "SMTP_USER", "c7cda7001@smtp-brevo.com")
    monkeypatch.setattr(settings, "SMTP_PASSWORD", "test-secret")
    monkeypatch.setattr(settings, "EMAIL_FROM", "noreply@example.org")
    monkeypatch.setattr(aiosmtplib, "send", fake_send)

    asyncio.run(
        email_service.send_registration_confirmation_email(
            to_email="attendee@example.com",
            participant_name='Ada <script>alert(1)</script>',
            event_name="TechFest <2027>",
            event_date="2027-07-15",
            event_time="09:30 - 17:00",
            venue="Grand Hall & Annex",
            mode="in_person",
            ticket_category_name="VIP Pass",
            registration_code="EVT-9921AB",
            organization_name="Campus Builders\r\nOrg",
            primary_color="#e11d48",
            accent_color="not-a-hex;color:red",
            contact_info="desk@campusbuilders.org",
        )
    )

    msg: EmailMessage = captured["msg"]
    kwargs: dict[str, Any] = captured["kwargs"]

    assert kwargs["hostname"] == "smtp-relay.brevo.com"
    assert kwargs["port"] == 587
    assert kwargs["start_tls"] is True
    assert kwargs["use_tls"] is False
    assert kwargs["username"] == "c7cda7001@smtp-brevo.com"

    assert msg["To"] == "attendee@example.com"
    assert "Campus Builders Org" in msg["From"]
    assert "noreply@example.org" in msg["From"]
    assert "EVT-9921AB" in msg["Subject"]

    html_part = msg.get_body(preferencelist=("html",))
    text_part = msg.get_body(preferencelist=("plain",))
    assert html_part is not None and text_part is not None

    html_content = html_part.get_content()
    text_content = text_part.get_content()

    # Inline Ticket QR image attached cleanly via Content-ID for email clients
    related_parts = list(msg.walk())
    png_parts = [p for p in related_parts if p.get_content_type() == "image/png"]
    assert len(png_parts) == 1
    assert png_parts[0].get("Content-ID") == "<ticket-qr-evt-9921ab@eventcraft>"
    assert png_parts[0].get_payload(decode=True).startswith(b"\x89PNG\r\n\x1a\n")
    assert 'src="cid:ticket-qr-evt-9921ab@eventcraft"' in html_content

    # No confirmation page links anywhere in email HTML or text
    assert "/confirmation/" not in html_content
    assert "/confirmation/" not in text_content
    assert "<a " not in html_content

    # Custom colors & fallback hex validation
    assert "#e11d48" in html_content
    assert "not-a-hex" not in html_content
    assert "#4f46e5" in html_content

    # Escaped dynamic strings & rendered confirmation card fields
    assert "<script>" not in html_content
    assert "&lt;script&gt;alert(1)&lt;/script&gt;" in html_content
    assert "TechFest &lt;2027&gt;" in html_content
    assert "EVT-9921AB" in html_content
    assert "VIP Pass" in html_content
    assert "Thu, Jul 15, 2027" in html_content
    assert "desk@campusbuilders.org" in html_content

    assert "Free Pass" in text_content
    assert "Thu, Jul 15, 2027" in text_content

    # Standard (non-micro) QR code for short alphanumeric codes: Version 1 (21 + 2*3)*6 = 162px square
    qr_png = email_service._generate_ticket_qr_png("REG-FA2A66FBC5")
    assert qr_png[:8] == b"\x89PNG\r\n\x1a\n"
    width = int.from_bytes(qr_png[16:20], "big")
    height = int.from_bytes(qr_png[20:24], "big")
    assert width == height == 162


def test_send_confirmation_email_uses_brevo_https_api_when_configured(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    captured: dict[str, Any] = {}

    class FakeResponse:
        is_success = True
        status_code = 201
        text = '{"messageId":"<msg-123@brevo>"}'

    class FakeAsyncClient:
        def __init__(self, *args: Any, **kwargs: Any) -> None:
            pass

        async def __aenter__(self) -> "FakeAsyncClient":
            return self

        async def __aexit__(self, *args: Any) -> None:
            return None

        async def post(self, url: str, headers: dict[str, str], json: dict[str, Any]) -> FakeResponse:
            captured["url"] = url
            captured["headers"] = headers
            captured["json"] = json
            return FakeResponse()

    monkeypatch.setattr(settings, "BREVO_API_KEY", "xkeysib-test-api-key")
    monkeypatch.setattr(settings, "EMAIL_FROM", "verified@example.org")
    monkeypatch.setattr(httpx, "AsyncClient", FakeAsyncClient)

    asyncio.run(
        email_service.send_registration_confirmation_email(
            to_email="attendee@example.com",
            participant_name="Sarang Wagh",
            event_name="TechFest 2027",
            event_date="2027-07-15",
            event_time="09:30 - 17:00",
            venue="Grand Hall",
            mode="offline",
            ticket_category_name="General",
            registration_code="REG-FA2A66FBC5",
            organization_name="Campus Tech Collective",
        )
    )

    assert captured["url"] == "https://api.brevo.com/v3/smtp/email"
    assert captured["headers"]["api-key"] == "xkeysib-test-api-key"
    payload = captured["json"]
    assert payload["sender"] == {"name": "Campus Tech Collective", "email": "verified@example.org"}
    assert payload["to"] == [{"email": "attendee@example.com", "name": "Sarang Wagh"}]
    assert len(payload["attachment"]) == 1
    assert payload["attachment"][0]["name"] == "ticket-qr-reg-fa2a66fbc5.png"
    assert base64.b64decode(payload["attachment"][0]["content"]).startswith(b"\x89PNG\r\n\x1a\n")
    assert 'src="cid:ticket-qr-reg-fa2a66fbc5.png"' in payload["htmlContent"]
