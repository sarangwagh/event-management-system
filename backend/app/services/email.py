from email.message import EmailMessage
import logging

import aiosmtplib

from app.core.config import settings

logger = logging.getLogger(__name__)


async def send_registration_confirmation_email(
    *,
    to_email: str,
    participant_name: str,
    event_name: str,
    event_date: str,
    event_time: str,
    venue: str,
    mode: str,
    ticket_category_name: str,
    registration_code: str,
    confirmation_url: str,
) -> None:
    """Send registration confirmation via SMTP, or log cleanly in local dev when unconfigured."""
    subject = f"Registration Confirmed: {event_name} ({registration_code})"
    plain_body = (
        f"Hi {participant_name},\n\n"
        f"Your free registration for {event_name} is confirmed!\n\n"
        f"Registration ID: {registration_code}\n"
        f"Ticket Category: {ticket_category_name}\n"
        f"Date: {event_date}\n"
        f"Time: {event_time}\n"
        f"Format & Venue: {mode.title()} — {venue}\n\n"
        f"View your confirmation: {confirmation_url}\n"
    )

    if not settings.SMTP_HOST:
        logger.info(
            "SMTP_HOST not configured; dev confirmation email preview -> to=%s subject=%r\n%s",
            to_email,
            subject,
            plain_body,
        )
        return

    msg = EmailMessage()
    msg["From"] = settings.EMAIL_FROM
    msg["To"] = to_email
    msg["Subject"] = subject
    msg.set_content(plain_body)
    msg.add_alternative(
        f"""
        <html>
          <body style="font-family: Arial, sans-serif; color: #0f172a; line-height: 1.5;">
            <h2 style="color: #2563eb;">Registration Confirmed</h2>
            <p>Hi {participant_name},</p>
            <p>Your free registration for <strong>{event_name}</strong> is confirmed.</p>
            <table style="border-collapse: collapse; margin: 16px 0;">
              <tr><td style="padding: 4px 12px 4px 0;"><strong>Registration ID:</strong></td><td><code>{registration_code}</code></td></tr>
              <tr><td style="padding: 4px 12px 4px 0;"><strong>Ticket Category:</strong></td><td>{ticket_category_name}</td></tr>
              <tr><td style="padding: 4px 12px 4px 0;"><strong>Date &amp; Time:</strong></td><td>{event_date} ({event_time})</td></tr>
              <tr><td style="padding: 4px 12px 4px 0;"><strong>Venue:</strong></td><td>{mode.title()} — {venue}</td></tr>
            </table>
            <p><a href="{confirmation_url}">View confirmation receipt</a></p>
          </body>
        </html>
        """,
        subtype="html",
    )

    try:
        use_tls = settings.SMTP_PORT == 465
        start_tls = True if settings.SMTP_PORT == 587 else None
        await aiosmtplib.send(
            msg,
            hostname=settings.SMTP_HOST,
            port=settings.SMTP_PORT,
            username=settings.SMTP_USER or None,
            password=settings.SMTP_PASSWORD or None,
            start_tls=start_tls,
            use_tls=use_tls,
        )
    except Exception:
        # Never crash or roll back a confirmed registration if external SMTP has transient errors.
        logger.exception("Failed to send confirmation email to %s", to_email)
