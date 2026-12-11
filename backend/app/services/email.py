import base64
from datetime import date
from email.message import EmailMessage
from email.utils import formataddr
import html
import io
import logging
import re

import aiosmtplib
import httpx
import segno

from app.core.config import settings

logger = logging.getLogger(__name__)

_HEX_COLOR_RE = re.compile(r"^#[0-9a-fA-F]{6}$")


def _safe_hex_color(value: str | None, fallback: str) -> str:
    """Return a validated #RRGGBB color so untrusted theme values cannot inject CSS."""
    if value and _HEX_COLOR_RE.match(value.strip()):
        return value.strip()
    return fallback


def _safe_header_text(value: str | None, fallback: str) -> str:
    """Strip CR/LF from email header fragments to guard against header injection."""
    cleaned = (value or "").replace("\r", " ").replace("\n", " ").strip()
    return cleaned or fallback


def _format_display_date(raw_date: str) -> str:
    """Format ISO YYYY-MM-DD dates into a friendlier readable label when possible."""
    try:
        parsed = date.fromisoformat(raw_date)
        return parsed.strftime("%a, %b %d, %Y")
    except ValueError:
        return raw_date


def _generate_ticket_qr_png(registration_code: str) -> bytes:
    """Render a standard (non-micro) scannable PNG QR code encoding the registration code."""
    buffer = io.BytesIO()
    segno.make(registration_code, error="m", micro=False).save(
        buffer,
        kind="png",
        scale=6,
        border=3,
        dark="#0f172a",
        light="#ffffff",
    )
    return buffer.getvalue()


def _build_confirmation_html(
    *,
    participant_name: str,
    event_name: str,
    display_date: str,
    event_time: str,
    venue: str,
    mode: str,
    ticket_category_name: str,
    registration_code: str,
    qr_cid: str,
    organization_name: str,
    primary_color: str,
    accent_color: str,
    contact_info: str | None,
) -> str:
    """Render an inline-styled, event-branded HTML ticket confirmation email with embedded QR."""
    e_name = html.escape(participant_name, quote=True)
    e_event = html.escape(event_name, quote=True)
    e_date = html.escape(display_date, quote=True)
    e_time = html.escape(event_time, quote=True)
    e_venue = html.escape(venue, quote=True)
    e_mode = html.escape(mode.replace("_", " ").title(), quote=True)
    e_tier = html.escape(ticket_category_name, quote=True)
    e_code = html.escape(registration_code, quote=True)
    e_cid = html.escape(qr_cid, quote=True)
    e_org = html.escape(organization_name, quote=True)
    e_contact = html.escape(contact_info.strip(), quote=True) if contact_info and contact_info.strip() else ""

    contact_row = ""
    if e_contact:
        contact_row = f"""
                      <tr>
                        <td style="padding: 10px 0 0 0; font-size: 13px; color: #64748b; width: 120px; vertical-align: top;">Contact</td>
                        <td style="padding: 10px 0 0 0; font-size: 14px; color: #0f172a; font-weight: 600;">{e_contact}</td>
                      </tr>"""

    preheader = html.escape(
        f"Your pass {registration_code} for {event_name} ({ticket_category_name}) is confirmed.",
        quote=True,
    )

    return f"""<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Registration Confirmed — {e_event}</title>
  </head>
  <body style="margin: 0; padding: 0; background-color: #f1f5f9; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; color: #0f172a;">
    <!-- Hidden inbox preview text -->
    <div style="display: none; max-height: 0; overflow: hidden; opacity: 0; mso-hide: all;">
      {preheader}
    </div>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color: #f1f5f9; padding: 28px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width: 600px; background-color: #ffffff; border-radius: 16px; overflow: hidden; border: 1px solid #e2e8f0;">
            <!-- Branded Event Hero Banner -->
            <tr>
              <td style="background-color: {primary_color}; background-image: linear-gradient(135deg, {primary_color} 0%, {accent_color} 100%); padding: 32px 32px 28px 32px; color: #ffffff;">
                <div style="display: inline-block; background-color: rgba(255, 255, 255, 0.18); border: 1px solid rgba(255, 255, 255, 0.28); border-radius: 999px; padding: 4px 12px; font-size: 11px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #ffffff;">
                  &#10003;&nbsp; Registration Confirmed
                </div>
                <h1 style="margin: 16px 0 6px 0; font-size: 26px; line-height: 1.25; font-weight: 800; color: #ffffff;">
                  {e_event}
                </h1>
                <p style="margin: 0; font-size: 14px; color: rgba(255, 255, 255, 0.9);">
                  Hosted by <strong>{e_org}</strong>
                </p>
              </td>
            </tr>

            <!-- Accent Top Rule -->
            <tr>
              <td style="height: 4px; background-color: {accent_color}; font-size: 0; line-height: 0;">&nbsp;</td>
            </tr>

            <!-- Main Content -->
            <tr>
              <td style="padding: 30px 32px 24px 32px;">
                <p style="margin: 0 0 10px 0; font-size: 16px; font-weight: 700; color: #0f172a;">
                  Hi {e_name}, you&apos;re going!
                </p>
                <p style="margin: 0 0 22px 0; font-size: 14px; line-height: 1.6; color: #475569;">
                  Your free seat is reserved and ready. Present the Ticket QR or registration code below at check-in.
                </p>

                <!-- Digital Ticket Stub + Compact Check-In QR -->
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color: #f8fafc; border: 1px solid #cbd5e1; border-left: 5px solid {primary_color}; border-radius: 12px; margin-bottom: 24px;">
                  <tr>
                    <td style="padding: 18px 20px;">
                      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                        <tr>
                          <td style="vertical-align: middle; padding-right: 16px;">
                            <span style="display: inline-block; background-color: {primary_color}; color: #ffffff; border-radius: 999px; padding: 4px 11px; font-size: 11px; font-weight: 700;">
                              {e_tier} &bull; Free Pass
                            </span>
                            <div style="margin-top: 12px; font-size: 11px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #64748b;">
                              Registration Code
                            </div>
                            <div style="margin-top: 3px; font-family: 'SFMono-Regular', Consolas, 'Liberation Mono', Menlo, monospace; font-size: 19px; font-weight: 800; letter-spacing: 0.04em; color: #0f172a;">
                              {e_code}
                            </div>
                            <div style="margin-top: 10px; font-size: 12px; color: #475569;">
                              Attendee: <strong style="color: #0f172a;">{e_name}</strong>
                            </div>
                          </td>
                          <td align="right" style="vertical-align: middle; width: 112px;">
                            <div style="display: inline-block; background-color: #ffffff; border: 1px solid #cbd5e1; border-radius: 10px; padding: 6px; text-align: center;">
                              <img src="cid:{e_cid}" width="92" height="92" alt="Ticket QR {e_code}" style="display: block; width: 92px; height: 92px; border: 0;" />
                              <div style="margin-top: 4px; font-size: 9px; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; color: #64748b;">
                                Ticket QR
                              </div>
                            </div>
                          </td>
                        </tr>
                      </table>
                    </td>
                  </tr>
                </table>

                <!-- Event Schedule & Venue -->
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 16px 20px;">
                  <tr>
                    <td style="padding: 0;">
                      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                        <tr>
                          <td style="padding: 0 0 10px 0; font-size: 13px; color: #64748b; width: 120px; vertical-align: top;">Date</td>
                          <td style="padding: 0 0 10px 0; font-size: 14px; color: #0f172a; font-weight: 600;">{e_date}</td>
                        </tr>
                        <tr>
                          <td style="padding: 10px 0; border-top: 1px solid #f1f5f9; font-size: 13px; color: #64748b; width: 120px; vertical-align: top;">Time</td>
                          <td style="padding: 10px 0; border-top: 1px solid #f1f5f9; font-size: 14px; color: #0f172a; font-weight: 600;">{e_time}</td>
                        </tr>
                        <tr>
                          <td style="padding: 10px 0 0 0; border-top: 1px solid #f1f5f9; font-size: 13px; color: #64748b; width: 120px; vertical-align: top;">Venue ({e_mode})</td>
                          <td style="padding: 10px 0 0 0; border-top: 1px solid #f1f5f9; font-size: 14px; color: #0f172a; font-weight: 600;">{e_venue}</td>
                        </tr>{contact_row}
                      </table>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>

            <!-- Footer -->
            <tr>
              <td style="background-color: #f8fafc; border-top: 1px solid #e2e8f0; padding: 18px 32px; text-align: center;">
                <p style="margin: 0; font-size: 12px; color: #64748b; line-height: 1.5;">
                  Sent on behalf of <strong style="color: #334155;">{e_org}</strong>.<br />
                  Please keep your registration ID <strong>{e_code}</strong> for event check-in.
                </p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>"""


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
    organization_name: str = "Event Organizer",
    primary_color: str = "#2563eb",
    accent_color: str = "#4f46e5",
    contact_info: str | None = None,
) -> None:
    """Send branded registration confirmation with an inline Ticket QR via SMTP."""
    safe_org = _safe_header_text(organization_name, "Event Organizer")
    safe_event = _safe_header_text(event_name, "Your Event")
    safe_code = _safe_header_text(registration_code, "")
    display_date = _format_display_date(event_date)
    safe_primary = _safe_hex_color(primary_color, "#2563eb")
    safe_accent = _safe_hex_color(accent_color, "#4f46e5")

    subject = f"You're Confirmed: {safe_event} ({safe_code})"
    plain_lines = [
        f"Hi {participant_name},",
        "",
        f"You're confirmed for {event_name}, hosted by {safe_org}!",
        "",
        f"Registration ID: {registration_code}",
        f"Ticket Category: {ticket_category_name} (Free Pass)",
        f"Date: {display_date}",
        f"Time: {event_time}",
        f"Format & Venue: {mode.replace('_', ' ').title()} — {venue}",
    ]
    if contact_info and contact_info.strip():
        plain_lines.append(f"Organizer Contact: {contact_info.strip()}")
    plain_lines.extend(["", "Present your Ticket QR or Registration ID at event check-in."])
    plain_body = "\n".join(plain_lines) + "\n"

    safe_qr_slug = re.sub(r"[^a-zA-Z0-9_-]", "", registration_code).lower() or "pass"
    qr_filename = f"ticket-qr-{safe_qr_slug}.png"
    qr_cid = f"ticket-qr-{safe_qr_slug}@eventcraft"
    qr_png_bytes = _generate_ticket_qr_png(registration_code)

    brevo_api_key = settings.BREVO_API_KEY.strip().strip('"').strip("'")
    sender_email = settings.EMAIL_FROM.strip().strip('"').strip("'")

    if brevo_api_key:
        html_body = _build_confirmation_html(
            participant_name=participant_name,
            event_name=event_name,
            display_date=display_date,
            event_time=event_time,
            venue=venue,
            mode=mode,
            ticket_category_name=ticket_category_name,
            registration_code=registration_code,
            qr_cid=qr_filename,
            organization_name=safe_org,
            primary_color=safe_primary,
            accent_color=safe_accent,
            contact_info=contact_info,
        )
        payload = {
            "sender": {"name": safe_org, "email": sender_email},
            "to": [{"email": to_email, "name": participant_name}],
            "subject": subject,
            "textContent": plain_body,
            "htmlContent": html_body,
            "attachment": [
                {
                    "content": base64.b64encode(qr_png_bytes).decode("ascii"),
                    "name": qr_filename,
                }
            ],
        }
        try:
            async with httpx.AsyncClient(timeout=15.0) as client:
                response = await client.post(
                    "https://api.brevo.com/v3/smtp/email",
                    headers={
                        "api-key": brevo_api_key,
                        "Content-Type": "application/json",
                        "Accept": "application/json",
                    },
                    json=payload,
                )
            if response.is_success:
                logger.info(
                    "Confirmation email queued via Brevo HTTPS API (from=%s, to=%s): %s",
                    sender_email,
                    to_email,
                    response.text,
                )
            else:
                logger.warning(
                    "Brevo HTTPS API error (%s) for %s: %s",
                    response.status_code,
                    to_email,
                    response.text,
                )
        except Exception:
            logger.exception("Failed to send confirmation email via Brevo HTTPS API to %s", to_email)
        return

    if not settings.SMTP_HOST:
        logger.info(
            "SMTP_HOST and BREVO_API_KEY not configured; dev confirmation email preview -> to=%s subject=%r\n%s",
            to_email,
            subject,
            plain_body,
        )
        return

    if sender_email.lower().endswith(".local"):
        logger.warning(
            "EMAIL_FROM=%r uses a .local address; relays like Brevo require a verified sender address to deliver mail.",
            sender_email,
        )

    msg = EmailMessage()
    msg["From"] = formataddr((safe_org, sender_email))
    msg["To"] = to_email
    msg["Subject"] = subject
    msg.set_content(plain_body)
    msg.add_alternative(
        _build_confirmation_html(
            participant_name=participant_name,
            event_name=event_name,
            display_date=display_date,
            event_time=event_time,
            venue=venue,
            mode=mode,
            ticket_category_name=ticket_category_name,
            registration_code=registration_code,
            qr_cid=qr_cid,
            organization_name=safe_org,
            primary_color=safe_primary,
            accent_color=safe_accent,
            contact_info=contact_info,
        ),
        subtype="html",
    )
    html_part = msg.get_payload()[1]
    html_part.add_related(
        qr_png_bytes,
        maintype="image",
        subtype="png",
        cid=f"<{qr_cid}>",
        filename=f"{safe_code or 'ticket'}-qr.png",
        disposition="inline",
    )

    try:
        use_tls = settings.SMTP_PORT == 465
        start_tls = True if settings.SMTP_PORT == 587 else None
        result = await aiosmtplib.send(
            msg,
            sender=settings.EMAIL_FROM,
            hostname=settings.SMTP_HOST,
            port=settings.SMTP_PORT,
            username=settings.SMTP_USER or None,
            password=settings.SMTP_PASSWORD or None,
            start_tls=start_tls,
            use_tls=use_tls,
        )
        errors, server_response = result if isinstance(result, tuple) and len(result) == 2 else ({}, "OK")
        if errors:
            logger.warning("SMTP reported recipient errors for %s: %s", to_email, errors)
        else:
            logger.info(
                "Confirmation email queued via %s (from=%s, to=%s): %s",
                settings.SMTP_HOST,
                settings.EMAIL_FROM,
                to_email,
                server_response,
            )
    except Exception:
        # Never crash or roll back a confirmed registration if external SMTP has transient errors.
        logger.exception("Failed to send confirmation email to %s", to_email)
