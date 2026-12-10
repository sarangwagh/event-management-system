from datetime import UTC, datetime, timedelta
import io
import pathlib
import uuid

from fastapi.testclient import TestClient
from sqlalchemy import delete

from app.core.database import SessionLocal
from app.core.security import decode_access_token
from app.main import app
from app.models.organization import Organization
from app.models.revoked_token import RevokedToken

client = TestClient(app)

TINY_PNG = (
    b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01"
    b"\x08\x06\x00\x00\x00\x1f\x15c4\x00\x00\x00\nIDATx\x9cc\x00\x01\x00"
    b"\x00\x05\x00\x01\r\n-\xb4\x00\x00\x00\x00IEND\xaeB`\x82"
)


def test_signup_server_side_validations() -> None:
    suffix = uuid.uuid4().hex[:6]
    valid_email = f"org-{suffix}@example.com"
    created_files: list[str] = []

    try:
        # Whitespace-only organization name must fail
        r_ws_name = client.post(
            "/api/auth/signup",
            data={
                "name": "   ",
                "email": valid_email,
                "phone": "+91 9876543210",
                "password": "Password123!",
            },
        )
        assert r_ws_name.status_code == 422

        # Invalid email
        r_bad_email = client.post(
            "/api/auth/signup",
            data={
                "name": "Valid Org",
                "email": "not-an-email",
                "phone": "+91 9876543210",
                "password": "Password123!",
            },
        )
        assert r_bad_email.status_code == 422

        # Phone with too few real digits (e.g. "1------") must fail
        r_bad_phone = client.post(
            "/api/auth/signup",
            data={
                "name": "Valid Org",
                "email": valid_email,
                "phone": "1------",
                "password": "Password123!",
            },
        )
        assert r_bad_phone.status_code == 422

        # Whitespace-only password must fail
        r_ws_pw = client.post(
            "/api/auth/signup",
            data={
                "name": "Valid Org",
                "email": valid_email,
                "phone": "+91 9876543210",
                "password": "        ",
            },
        )
        assert r_ws_pw.status_code == 422

        # Description > 1000 chars must fail
        r_long_desc = client.post(
            "/api/auth/signup",
            data={
                "name": "Valid Org",
                "email": valid_email,
                "phone": "+91 9876543210",
                "password": "Password123!",
                "description": "x" * 1001,
            },
        )
        assert r_long_desc.status_code == 422

        # Spoofed image bytes with image/png Content-Type must be rejected
        r_fake_img = client.post(
            "/api/auth/signup",
            data={
                "name": "Valid Org",
                "email": valid_email,
                "phone": "+91 9876543210",
                "password": "Password123!",
            },
            files={"logo": ("fake.png", io.BytesIO(b"<script>alert(1)</script>"), "image/png")},
        )
        assert r_fake_img.status_code == 400

        # Valid signup with real PNG logo succeeds
        r_ok = client.post(
            "/api/auth/signup",
            data={
                "name": "  Real Tech Org  ",
                "email": f"  {valid_email.upper()}  ",
                "phone": "+91 98765 43210",
                "password": "Password123!",
                "description": "Community events team",
            },
            files={"logo": ("logo.png", io.BytesIO(TINY_PNG), "image/png")},
        )
        assert r_ok.status_code == 201
        org = r_ok.json()["organization"]
        assert org["name"] == "Real Tech Org"
        assert org["email"] == valid_email
        assert org["logo_url"]
        created_files.append(org["logo_url"])

        # Uploaded logo is publicly served
        assert client.get(org["logo_url"]).status_code == 200

        # Duplicate email (case-insensitive) returns 409
        r_dup = client.post(
            "/api/auth/signup",
            data={
                "name": "Another Org",
                "email": valid_email,
                "phone": "+91 9876543211",
                "password": "Password123!",
            },
        )
        assert r_dup.status_code == 409
    finally:
        with SessionLocal() as db:
            db.execute(delete(Organization).where(Organization.email == valid_email))
            db.commit()
        for url in created_files:
            path = pathlib.Path("uploads") / url.removeprefix("/uploads/")
            if path.exists():
                path.unlink()


def test_login_logout_revocation_and_full_tenant_isolation() -> None:
    suffix = uuid.uuid4().hex[:6]
    email_a = f"iso-a-{suffix}@example.com"
    email_b = f"iso-b-{suffix}@example.com"
    issued_jtis: list[str] = []

    try:
        tok_a = client.post(
            "/api/auth/signup",
            data={
                "name": "Org Alpha",
                "email": email_a,
                "phone": "+91 9876543210",
                "password": "Password123!",
            },
        ).json()["access_token"]
        tok_b = client.post(
            "/api/auth/signup",
            data={
                "name": "Org Beta",
                "email": email_b,
                "phone": "+91 9876543211",
                "password": "Password123!",
            },
        ).json()["access_token"]
        issued_jtis.append(decode_access_token(tok_a)["jti"])

        # Org A creates an event + registration
        ev = client.post(
            "/api/events",
            json={
                "name": f"Isolated Event {suffix}",
                "description": "Testing strict multi-tenant server enforcement.",
                "category": "Tech",
                "event_date": "2027-08-10",
                "start_time": "10:00:00",
                "end_time": "16:00:00",
                "venue": "Auditorium",
                "mode": "offline",
                "organizer_details": "Org Alpha",
                "contact_info": "alpha@example.com",
                "max_capacity": 50,
            },
            headers={"Authorization": f"Bearer {tok_a}"},
        ).json()
        ev_id, slug = ev["id"], ev["slug"]

        tk = client.put(
            f"/api/events/{ev_id}/tickets",
            json={
                "max_capacity": 50,
                "reg_start_at": datetime.now().astimezone().replace(hour=0, minute=0, second=0, microsecond=0).isoformat(),
                "reg_end_at": "2027-08-09T23:59:00Z",
                "categories": [{"name": "General", "quantity": 50}],
            },
            headers={"Authorization": f"Bearer {tok_a}"},
        ).json()
        client.patch(
            f"/api/events/{ev_id}/status",
            json={"status": "published", "registrations_open": True},
            headers={"Authorization": f"Bearer {tok_a}"},
        )
        reg_res = client.post(
            f"/api/public/events/{slug}/register",
            json={
                "ticket_category_id": tk["categories"][0]["id"],
                "responses": {
                    "full_name": "Visitor One",
                    "email": "visitor@example.com",
                    "phone": "+91 9000011111",
                },
            },
        )
        assert reg_res.status_code == 201
        reg_code = reg_res.json()["registration_code"]

        # Unauthenticated & invalid-token callers cannot view any registered user data or event controls
        for bad_headers in ({}, {"Authorization": "Bearer not.a.real.jwt"}):
            assert client.get("/api/dashboard", headers=bad_headers).status_code == 401
            assert client.get("/api/events", headers=bad_headers).status_code == 401
            assert client.get(f"/api/events/{ev_id}", headers=bad_headers).status_code == 401
            assert client.get(f"/api/events/{ev_id}/manage", headers=bad_headers).status_code == 401
            assert (
                client.get(
                    f"/api/events/{ev_id}/participants/export", headers=bad_headers
                ).status_code
                == 401
            )

        # Public endpoints must never leak participant PII (names, emails, phones, codes)
        pub_detail_text = client.get(f"/api/public/events/{slug}").text
        assert "Visitor One" not in pub_detail_text
        assert "visitor@example.com" not in pub_detail_text
        assert "9000011111" not in pub_detail_text
        assert reg_code not in pub_detail_text
        assert client.get(f"/api/public/events/{slug}/registrations/{reg_code}").status_code == 404

        # Org B has its own empty dashboard and zero visibility into Org A's events/registrations
        dash_b_res = client.get("/api/dashboard", headers={"Authorization": f"Bearer {tok_b}"})
        dash_b = dash_b_res.json()
        assert dash_b["total_events"] == 0
        assert dash_b["total_registrations"] == 0
        assert dash_b["recent_registrations"] == []
        assert sum(p["count"] for p in dash_b["registration_trend"]) == 0
        assert "visitor@example.com" not in dash_b_res.text
        assert client.get("/api/events", headers={"Authorization": f"Bearer {tok_b}"}).json() == []

        # Server blocks Org B from every Org A resource (403 Forbidden)
        headers_b = {"Authorization": f"Bearer {tok_b}"}
        assert client.get(f"/api/events/{ev_id}", headers=headers_b).status_code == 403
        assert (
            client.put(
                f"/api/events/{ev_id}",
                json={
                    "name": "Hijack Attempt",
                    "description": "Attempted cross-org update payload.",
                    "category": "Tech",
                    "event_date": "2027-08-10",
                    "start_time": "10:00:00",
                    "end_time": "16:00:00",
                    "venue": "Auditorium",
                    "mode": "offline",
                    "organizer_details": "Org Beta",
                    "contact_info": "beta@example.com",
                },
                headers=headers_b,
            ).status_code
            == 403
        )
        assert (
            client.patch(
                f"/api/events/{ev_id}/status",
                json={"status": "cancelled"},
                headers=headers_b,
            ).status_code
            == 403
        )
        assert client.delete(f"/api/events/{ev_id}", headers=headers_b).status_code == 403
        assert client.get(f"/api/events/{ev_id}/landing-page", headers=headers_b).status_code == 403
        assert (
            client.put(
                f"/api/events/{ev_id}/landing-page",
                json={"headline": "Hijacked", "sections": []},
                headers=headers_b,
            ).status_code
            == 403
        )
        assert client.get(f"/api/events/{ev_id}/form-fields", headers=headers_b).status_code == 403
        assert (
            client.put(
                f"/api/events/{ev_id}/form-fields",
                json={"fields": [{"field_key": "x", "label": "X", "field_type": "short_text"}]},
                headers=headers_b,
            ).status_code
            == 403
        )
        assert client.get(f"/api/events/{ev_id}/tickets", headers=headers_b).status_code == 403
        assert (
            client.put(
                f"/api/events/{ev_id}/tickets",
                json={
                    "max_capacity": 10,
                    "reg_start_at": (datetime.now(UTC) - timedelta(minutes=30)).isoformat(),
                    "reg_end_at": "2027-08-09T23:59:00Z",
                    "categories": [{"name": "Hack", "quantity": 10}],
                },
                headers=headers_b,
            ).status_code
            == 403
        )
        assert client.get(f"/api/events/{ev_id}/manage", headers=headers_b).status_code == 403
        assert (
            client.get(f"/api/events/{ev_id}/participants/export", headers=headers_b).status_code
            == 403
        )

        # Logout revokes Org A's token on the server
        logout_res = client.post("/api/auth/logout", headers={"Authorization": f"Bearer {tok_a}"})
        assert logout_res.status_code == 200
        assert (
            client.get("/api/auth/me", headers={"Authorization": f"Bearer {tok_a}"}).status_code
            == 401
        )
        assert (
            client.get("/api/dashboard", headers={"Authorization": f"Bearer {tok_a}"}).status_code
            == 401
        )

        # Re-login issues a fresh active token
        relogin = client.post(
            "/api/auth/login", json={"email": email_a, "password": "Password123!"}
        )
        assert relogin.status_code == 200
        fresh_tok = relogin.json()["access_token"]
        assert (
            client.get("/api/auth/me", headers={"Authorization": f"Bearer {fresh_tok}"}).status_code
            == 200
        )
    finally:
        with SessionLocal() as db:
            db.execute(delete(Organization).where(Organization.email.in_([email_a, email_b])))
            if issued_jtis:
                db.execute(delete(RevokedToken).where(RevokedToken.jti.in_(issued_jtis)))
            db.commit()
