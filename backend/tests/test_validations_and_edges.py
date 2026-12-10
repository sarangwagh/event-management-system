from datetime import UTC, datetime, timedelta
import uuid

from fastapi.testclient import TestClient
from sqlalchemy import delete

from app.core.database import SessionLocal
from app.main import app
from app.models.organization import Organization

client = TestClient(app)


def test_event_landing_form_ticket_and_registration_validations() -> None:
    suffix = uuid.uuid4().hex[:6]
    email = f"val-{suffix}@example.com"

    try:
        tok = client.post(
            "/api/auth/signup",
            data={
                "name": "Validation Org",
                "email": email,
                "phone": "+91 9876543210",
                "password": "Password123!",
            },
        ).json()["access_token"]
        headers = {"Authorization": f"Bearer {tok}"}

        # 1. EventCreate validations: whitespace, bad time range, unsafe media URL
        assert (
            client.post(
                "/api/events",
                json={
                    "name": "   ",
                    "description": "Valid long enough description",
                    "category": "Tech",
                    "event_date": "2027-09-01",
                    "start_time": "10:00:00",
                    "end_time": "12:00:00",
                    "venue": "Hall",
                    "mode": "offline",
                    "organizer_details": "Org",
                    "contact_info": "org@example.com",
                },
                headers=headers,
            ).status_code
            == 422
        )
        assert (
            client.post(
                "/api/events",
                json={
                    "name": "Valid Event",
                    "description": "Valid long enough description",
                    "category": "Tech",
                    "event_date": "2027-09-01",
                    "start_time": "14:00:00",
                    "end_time": "12:00:00",
                    "venue": "Hall",
                    "mode": "offline",
                    "organizer_details": "Org",
                    "contact_info": "org@example.com",
                },
                headers=headers,
            ).status_code
            == 422
        )
        assert (
            client.post(
                "/api/events",
                json={
                    "name": "Valid Event",
                    "description": "Valid long enough description",
                    "category": "Tech",
                    "event_date": "2027-09-01",
                    "start_time": "10:00:00",
                    "end_time": "12:00:00",
                    "venue": "Hall",
                    "mode": "offline",
                    "organizer_details": "Org",
                    "contact_info": "org@example.com",
                    "banner_url": "javascript:alert(1)",
                },
                headers=headers,
            ).status_code
            == 422
        )

        ev = client.post(
            "/api/events",
            json={
                "name": f"Validation Summit {suffix}",
                "description": "Testing validations across all modules.",
                "category": "Tech",
                "event_date": "2027-09-01",
                "start_time": "10:00:00",
                "end_time": "17:00:00",
                "venue": "Main Hall",
                "mode": "offline",
                "organizer_details": "Validation Org",
                "contact_info": "val@example.com",
                "max_capacity": 10,
            },
            headers=headers,
        ).json()
        ev_id, slug = ev["id"], ev["slug"]

        # 2. LandingPage validations: whitespace headline, blank section title, unsafe URL
        assert (
            client.put(
                f"/api/events/{ev_id}/landing-page",
                json={"headline": "   ", "sections": []},
                headers=headers,
            ).status_code
            == 422
        )
        assert (
            client.put(
                f"/api/events/{ev_id}/landing-page",
                json={
                    "headline": "Summit",
                    "sections": [
                        {"id": "s1", "type": "about", "title": "   ", "enabled": True, "content": {}}
                    ],
                },
                headers=headers,
            ).status_code
            == 422
        )
        assert (
            client.put(
                f"/api/events/{ev_id}/landing-page",
                json={
                    "headline": "Summit",
                    "theme_config": {"hero_banner_url": "javascript:alert(1)"},
                    "sections": [],
                },
                headers=headers,
            ).status_code
            == 422
        )
        assert (
            client.put(
                f"/api/events/{ev_id}/landing-page",
                json={
                    "headline": "Summit",
                    "sections": [
                        {
                            "id": "s1",
                            "type": "speakers",
                            "title": "Speakers",
                            "enabled": True,
                            "content": {"items": [{"name": "A", "image_url": "data:text/html,hi"}]},
                        }
                    ],
                },
                headers=headers,
            ).status_code
            == 422
        )

        # 3. FormBuilder validations: invalid key, duplicate key, empty options
        assert (
            client.put(
                f"/api/events/{ev_id}/form-fields",
                json={"fields": [{"field_key": "123bad", "label": "Bad", "field_type": "short_text"}]},
                headers=headers,
            ).status_code
            == 422
        )
        assert (
            client.put(
                f"/api/events/{ev_id}/form-fields",
                json={
                    "fields": [
                        {"field_key": "dup", "label": "One", "field_type": "short_text"},
                        {"field_key": "dup", "label": "Two", "field_type": "short_text"},
                    ]
                },
                headers=headers,
            ).status_code
            == 422
        )
        assert (
            client.put(
                f"/api/events/{ev_id}/form-fields",
                json={
                    "fields": [
                        {
                            "field_key": "choices",
                            "label": "Choices",
                            "field_type": "checkbox",
                            "options": ["  ", ""],
                        }
                    ]
                },
                headers=headers,
            ).status_code
            == 422
        )

        assert (
            client.put(
                f"/api/events/{ev_id}/form-fields",
                json={
                    "fields": [
                        {"field_key": "full_name", "label": "Full Name", "field_type": "short_text", "is_required": True},
                        {"field_key": "email", "label": "Email", "field_type": "email", "is_required": True},
                        {"field_key": "phone", "label": "Phone", "field_type": "phone", "is_required": True},
                        {"field_key": "age", "label": "Age", "field_type": "number", "is_required": False},
                        {"field_key": "dob", "label": "DOB", "field_type": "date", "is_required": False},
                        {"field_key": "topics", "label": "Topics", "field_type": "checkbox", "is_required": False, "options": ["AI", "DB"]},
                    ]
                },
                headers=headers,
            ).status_code
            == 200
        )

        # 4. Ticket validations: duplicate category names & window bounds
        now_utc = datetime.now(UTC)
        assert (
            client.put(
                f"/api/events/{ev_id}/tickets",
                json={
                    "max_capacity": 10,
                    "reg_start_at": (now_utc - timedelta(hours=1)).isoformat(),
                    "reg_end_at": (now_utc + timedelta(days=10)).isoformat(),
                    "categories": [
                        {"name": "General", "quantity": 5},
                        {"name": "general", "quantity": 5},
                    ],
                },
                headers=headers,
            ).status_code
            == 422
        )

        tk = client.put(
            f"/api/events/{ev_id}/tickets",
            json={
                "max_capacity": 10,
                "reg_start_at": (now_utc - timedelta(hours=1)).isoformat(),
                "reg_end_at": (now_utc + timedelta(days=10)).isoformat(),
                "categories": [
                    {"name": "General", "quantity": 5},
                    {"name": "VIP", "quantity": 5},
                ],
            },
            headers=headers,
        ).json()
        gen_id, vip_id = tk["categories"][0]["id"], tk["categories"][1]["id"]
        client.patch(
            f"/api/events/{ev_id}/status",
            json={"status": "published", "registrations_open": True},
            headers=headers,
        )

        # 5. Dynamic form edge cases: >500 char string, bogus phone, NaN/Inf, bad date, bad checkbox
        bad_reg = client.post(
            f"/api/public/events/{slug}/register",
            json={
                "ticket_category_id": gen_id,
                "responses": {
                    "full_name": "x" * 501,
                    "email": "ok@example.com",
                    "phone": "1------",
                    "age": "Infinity",
                    "dob": "20270501",
                    "topics": ["InvalidOption"],
                },
            },
        )
        assert bad_reg.status_code == 422
        err_fields = bad_reg.json()["detail"]["fields"]
        assert set(err_fields.keys()) == {"full_name", "phone", "age", "dob", "topics"}

        # Valid registration
        ok_reg = client.post(
            f"/api/public/events/{slug}/register",
            json={
                "ticket_category_id": gen_id,
                "responses": {
                    "full_name": "Alex",
                    "email": "alex@example.com",
                    "phone": "+91 9876543210",
                    "age": "22",
                    "dob": "2004-05-12",
                    "topics": ["AI"],
                },
            },
        )
        assert ok_reg.status_code == 201

        # Cannot lower quantity or max_capacity below registered count, nor delete booked tier
        assert (
            client.put(
                f"/api/events/{ev_id}/tickets",
                json={
                    "max_capacity": 10,
                    "reg_start_at": (now_utc - timedelta(hours=1)).isoformat(),
                    "reg_end_at": (now_utc + timedelta(days=10)).isoformat(),
                    "categories": [{"id": vip_id, "name": "VIP", "quantity": 5}],
                },
                headers=headers,
            ).status_code
            == 409
        )

        # Future registration window blocks registration
        client.put(
            f"/api/events/{ev_id}/tickets",
            json={
                "max_capacity": 10,
                "reg_start_at": (now_utc + timedelta(days=1)).isoformat(),
                "reg_end_at": (now_utc + timedelta(days=10)).isoformat(),
                "categories": [
                    {"id": gen_id, "name": "General", "quantity": 5},
                    {"id": vip_id, "name": "VIP", "quantity": 5},
                ],
            },
            headers=headers,
        )
        assert client.get(f"/api/public/events/{slug}").json()["availability"]["status_code"] == "not_started"
        assert (
            client.post(
                f"/api/public/events/{slug}/register",
                json={
                    "ticket_category_id": gen_id,
                    "responses": {"full_name": "B", "email": "b@example.com", "phone": "+91 9876543211"},
                },
            ).status_code
            == 409
        )

        # Expired registration window blocks registration
        client.put(
            f"/api/events/{ev_id}/tickets",
            json={
                "max_capacity": 10,
                "reg_start_at": (now_utc - timedelta(days=10)).isoformat(),
                "reg_end_at": (now_utc - timedelta(minutes=5)).isoformat(),
                "categories": [
                    {"id": gen_id, "name": "General", "quantity": 5},
                    {"id": vip_id, "name": "VIP", "quantity": 5},
                ],
            },
            headers=headers,
        )
        assert client.get(f"/api/public/events/{slug}").json()["availability"]["status_code"] == "ended"
        assert (
            client.post(
                f"/api/public/events/{slug}/register",
                json={
                    "ticket_category_id": gen_id,
                    "responses": {"full_name": "B", "email": "b@example.com", "phone": "+91 9876543211"},
                },
            ).status_code
            == 409
        )
    finally:
        with SessionLocal() as db:
            db.execute(delete(Organization).where(Organization.email == email))
            db.commit()
