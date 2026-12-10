from datetime import UTC, date, datetime, timedelta
import io
import pathlib
import uuid

from fastapi.testclient import TestClient
from sqlalchemy import delete

from app.core.database import SessionLocal
from app.main import app
from app.models.organization import Organization

client = TestClient(app)

TINY_PNG = (
    b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01"
    b"\x08\x06\x00\x00\x00\x1f\x15c4\x00\x00\x00\nIDATx\x9cc\x00\x01\x00"
    b"\x00\x05\x00\x01\r\n-\xb4\x00\x00\x00\x00IEND\xaeB`\x82"
)


def test_core_end_to_end_and_isolation() -> None:
    suffix = uuid.uuid4().hex[:6]
    email_a = f"org-a-{suffix}@example.com"
    email_b = f"org-b-{suffix}@example.com"
    uploaded_files: list[str] = []

    try:
        # 1. Org A and Org B signup
        res_a = client.post(
            "/api/auth/signup",
            data={
                "name": "Alpha Events",
                "email": email_a,
                "phone": "+91 9876543210",
                "password": "Password123!",
                "description": "Tech community organizer",
            },
            files={"logo": ("logo.png", io.BytesIO(TINY_PNG), "image/png")},
        )
        assert res_a.status_code == 201
        tok_a = res_a.json()["access_token"]
        if res_a.json()["organization"]["logo_url"]:
            uploaded_files.append(res_a.json()["organization"]["logo_url"])

        res_b = client.post(
            "/api/auth/signup",
            data={
                "name": "Beta Events",
                "email": email_b,
                "phone": "+91 9876543211",
                "password": "Password123!",
            },
        )
        assert res_b.status_code == 201
        tok_b = res_b.json()["access_token"]

        # 2. Event creation + media upload
        up = client.post(
            "/api/uploads/image?folder=events",
            headers={"Authorization": f"Bearer {tok_a}"},
            files={"file": ("banner.png", io.BytesIO(TINY_PNG), "image/png")},
        )
        assert up.status_code == 200
        banner_url = up.json()["url"]
        uploaded_files.append(banner_url)

        ev = client.post(
            "/api/events",
            json={
                "name": f"DevCon {suffix}",
                "description": "Full-stack developer summit and workshops.",
                "category": "Technology",
                "event_date": "2027-07-15",
                "start_time": "09:30:00",
                "end_time": "17:30:00",
                "venue": "Bengaluru Convention Center",
                "mode": "offline",
                "organizer_details": "Alpha Events Team",
                "contact_info": "hello@alpha.org",
                "banner_url": banner_url,
                "max_capacity": 2,
            },
            headers={"Authorization": f"Bearer {tok_a}"},
        )
        assert ev.status_code == 201
        ev_id = ev.json()["id"]
        slug = ev.json()["slug"]

        # Draft event must not be visible publicly
        assert client.get(f"/api/public/events/{slug}").status_code == 404

        # Cross-tenant access must be blocked
        assert client.get(f"/api/events/{ev_id}", headers={"Authorization": f"Bearer {tok_b}"}).status_code == 403

        # 3. Landing page update
        lp = client.put(
            f"/api/events/{ev_id}/landing-page",
            json={
                "template_id": "classic",
                "headline": "DevCon 2027",
                "subheadline": "Engineering at scale",
                "highlights": ["Free admission", "Hands-on labs"],
                "theme_config": {
                    "primary_color": "#2563eb",
                    "accent_color": "#0f172a",
                    "background_color": "#ffffff",
                    "font_family": "inter",
                    "appearance": "light",
                },
                "sections": [
                    {
                        "id": "about",
                        "type": "about",
                        "title": "About DevCon",
                        "enabled": True,
                        "content": {"body": "Welcome to DevCon 2027."},
                    }
                ],
            },
            headers={"Authorization": f"Bearer {tok_a}"},
        )
        assert lp.status_code == 200

        # 4. Dynamic form fields
        ff = client.put(
            f"/api/events/{ev_id}/form-fields",
            json={
                "fields": [
                    {"field_key": "full_name", "label": "Full Name", "field_type": "short_text", "is_required": True},
                    {"field_key": "email", "label": "Email", "field_type": "email", "is_required": True},
                    {"field_key": "phone", "label": "Phone", "field_type": "phone", "is_required": True},
                    {"field_key": "college", "label": "College", "field_type": "short_text", "is_required": False},
                    {"field_key": "track", "label": "Track", "field_type": "dropdown", "is_required": True, "options": ["AI", "Web"]},
                ]
            },
            headers={"Authorization": f"Bearer {tok_a}"},
        )
        assert ff.status_code == 200

        # 5. Ticket categories & publish
        today_start_iso = (
            datetime.now().astimezone().replace(hour=0, minute=0, second=0, microsecond=0).isoformat()
        )
        bad_cap_tk = client.put(
            f"/api/events/{ev_id}/tickets",
            json={
                "max_capacity": 2,
                "reg_start_at": today_start_iso,
                "reg_end_at": "2027-07-14T23:59:00Z",
                "categories": [
                    {"name": "General", "quantity": 1},
                    {"name": "VIP", "quantity": 2},
                ],
            },
            headers={"Authorization": f"Bearer {tok_a}"},
        )
        assert bad_cap_tk.status_code == 422

        tk = client.put(
            f"/api/events/{ev_id}/tickets",
            json={
                "max_capacity": 2,
                "reg_start_at": today_start_iso,
                "reg_end_at": "2027-07-14T23:59:00Z",
                "categories": [
                    {"name": "General", "quantity": 1},
                    {"name": "VIP", "quantity": 1},
                ],
            },
            headers={"Authorization": f"Bearer {tok_a}"},
        )
        assert tk.status_code == 200
        gen_id = tk.json()["categories"][0]["id"]
        vip_id = tk.json()["categories"][1]["id"]

        pub = client.patch(
            f"/api/events/{ev_id}/status",
            json={"status": "published", "registrations_open": True},
            headers={"Authorization": f"Bearer {tok_a}"},
        )
        assert pub.status_code == 200

        # 6. Public registrations + dynamic validation + capacity enforcement
        invalid_reg = client.post(
            f"/api/public/events/{slug}/register",
            json={
                "ticket_category_id": gen_id,
                "responses": {"full_name": "", "email": "not-an-email", "phone": "12", "track": "Invalid"},
            },
        )
        assert invalid_reg.status_code == 422

        reg1 = client.post(
            f"/api/public/events/{slug}/register",
            json={
                "ticket_category_id": gen_id,
                "responses": {
                    "full_name": "Priya Sharma",
                    "email": "priya@example.com",
                    "phone": "+91 9111122222",
                    "college": "=1+1",
                    "track": "AI",
                },
            },
        )
        assert reg1.status_code == 201
        code1 = reg1.json()["registration_code"]

        # Public receipt endpoint must stay closed so participant details are never exposed via URL
        assert client.get(f"/api/public/events/{slug}/registrations/{code1}").status_code == 404

        # General sold out
        assert (
            client.post(
                f"/api/public/events/{slug}/register",
                json={
                    "ticket_category_id": gen_id,
                    "responses": {
                        "full_name": "Rohan Verma",
                        "email": "rohan@example.com",
                        "phone": "+91 9333344444",
                        "track": "Web",
                    },
                },
            ).status_code
            == 409
        )

        # VIP fills max_capacity=2
        reg2 = client.post(
            f"/api/public/events/{slug}/register",
            json={
                "ticket_category_id": vip_id,
                "responses": {
                    "full_name": "Rohan Verma",
                    "email": "rohan@example.com",
                    "phone": "+91 9333344444",
                    "college": "NIT Pune",
                    "track": "Web",
                },
            },
        )
        assert reg2.status_code == 201

        # Event max_capacity reached -> 409
        assert (
            client.post(
                f"/api/public/events/{slug}/register",
                json={
                    "ticket_category_id": vip_id,
                    "responses": {
                        "full_name": "Carol",
                        "email": "carol@example.com",
                        "phone": "+91 9444455555",
                        "track": "AI",
                    },
                },
            ).status_code
            == 409
        )

        # 7. Management dashboard, filters, and formula-safe CSV export
        mgmt = client.get(f"/api/events/{ev_id}/manage", headers={"Authorization": f"Bearer {tok_a}"})
        assert mgmt.status_code == 200
        assert mgmt.json()["event"]["total_registrations"] == 2
        assert mgmt.json()["seats_remaining"] == 0

        today_str = datetime.now(UTC).date().isoformat()
        filtered = client.get(
            f"/api/events/{ev_id}/manage?search=9333344444&ticket_category_id={vip_id}&date_from={today_str}&date_to={today_str}",
            headers={"Authorization": f"Bearer {tok_a}"},
        )
        assert filtered.status_code == 200
        assert filtered.json()["total_matching"] == 1
        assert filtered.json()["participants"][0]["participant_name"] == "Rohan Verma"

        csv_res = client.get(
            f"/api/events/{ev_id}/participants/export",
            headers={"Authorization": f"Bearer {tok_a}"},
        )
        assert csv_res.status_code == 200
        assert "text/csv" in csv_res.headers["content-type"]
        assert "'=1+1" in csv_res.text
        assert "NIT Pune" in csv_res.text
        assert code1 in csv_res.text

        # Org A dashboard includes 30-day registrations-over-time trend ending today
        dash_a = client.get("/api/dashboard", headers={"Authorization": f"Bearer {tok_a}"}).json()
        assert len(dash_a["registration_trend"]) == 30
        assert dash_a["registration_trend"][-1]["date"] == date.today().isoformat()
        assert dash_a["registration_trend"][-1]["count"] == 2

        # Cross-org management & export blocked
        assert client.get(f"/api/events/{ev_id}/manage", headers={"Authorization": f"Bearer {tok_b}"}).status_code == 403
        assert client.get(f"/api/events/{ev_id}/participants/export", headers={"Authorization": f"Bearer {tok_b}"}).status_code == 403

        # Cancel event closes public availability
        assert (
            client.patch(
                f"/api/events/{ev_id}/status",
                json={"status": "cancelled", "registrations_open": False},
                headers={"Authorization": f"Bearer {tok_a}"},
            ).status_code
            == 200
        )
        pub_after = client.get(f"/api/public/events/{slug}").json()
        assert pub_after["availability"]["is_open"] is False
        assert pub_after["availability"]["status_code"] == "cancelled"
    finally:
        with SessionLocal() as db:
            db.execute(delete(Organization).where(Organization.email.in_([email_a, email_b])))
            db.commit()
        for url in uploaded_files:
            path = pathlib.Path("uploads") / url.removeprefix("/uploads/")
            if path.exists():
                path.unlink()
