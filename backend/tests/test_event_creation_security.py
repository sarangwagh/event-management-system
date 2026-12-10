from datetime import UTC, date, datetime, timedelta
import uuid

from fastapi.testclient import TestClient
from sqlalchemy import delete, update

from app.core.database import SessionLocal
from app.core.security import create_access_token
from app.main import app
from app.models.event import Event
from app.models.organization import Organization

client = TestClient(app)


def _valid_event_payload(suffix: str) -> dict:
    future_date = (date.today() + timedelta(days=30)).isoformat()
    return {
        "name": f"Cloud Summit {suffix}",
        "description": "A comprehensive event covering scalable cloud engineering.",
        "category": "Conference",
        "event_date": future_date,
        "start_time": "09:30:00",
        "end_time": "17:00:00",
        "venue": "Tech Center Hall A",
        "mode": "offline",
        "organizer_details": "Registered Org Team",
        "contact_info": "events@registered.org",
        "banner_url": None,
        "logo_url": None,
        "max_capacity": 150,
    }


def test_only_registered_active_organizations_can_create_events() -> None:
    suffix = uuid.uuid4().hex[:6]
    email = f"creator-{suffix}@example.com"
    deleted_email = f"deleted-{suffix}@example.com"
    payload = _valid_event_payload(suffix)

    try:
        # 1. No token -> 401
        assert client.post("/api/events", json=payload).status_code == 401

        # 2. Tampered / invalid JWT -> 401
        assert (
            client.post(
                "/api/events",
                json=payload,
                headers={"Authorization": "Bearer invalid.jwt.token"},
            ).status_code
            == 401
        )

        # 3. Valid signature for non-existent org ID -> 401
        ghost_token = create_access_token("99999999")
        assert (
            client.post(
                "/api/events",
                json=payload,
                headers={"Authorization": f"Bearer {ghost_token}"},
            ).status_code
            == 401
        )

        # 4. Deleted organization's token -> 401
        del_signup = client.post(
            "/api/auth/signup",
            data={
                "name": "Temp Org",
                "email": deleted_email,
                "phone": "+91 9876543219",
                "password": "Password123!",
            },
        )
        assert del_signup.status_code == 201
        del_token = del_signup.json()["access_token"]
        with SessionLocal() as db:
            db.execute(delete(Organization).where(Organization.email == deleted_email))
            db.commit()
        assert (
            client.post(
                "/api/events",
                json=payload,
                headers={"Authorization": f"Bearer {del_token}"},
            ).status_code
            == 401
        )

        # 5. Registered org signs up, then gets deactivated -> 403
        signup = client.post(
            "/api/auth/signup",
            data={
                "name": "Creator Org",
                "email": email,
                "phone": "+91 9876543210",
                "password": "Password123!",
            },
        )
        assert signup.status_code == 201
        org_id = signup.json()["organization"]["id"]
        tok = signup.json()["access_token"]

        with SessionLocal() as db:
            db.execute(
                update(Organization).where(Organization.id == org_id).values(is_active=False)
            )
            db.commit()
        assert (
            client.post(
                "/api/events",
                json=payload,
                headers={"Authorization": f"Bearer {tok}"},
            ).status_code
            == 403
        )

        # Reactivate org -> creation succeeds and DB organization_id matches registered org
        with SessionLocal() as db:
            db.execute(
                update(Organization).where(Organization.id == org_id).values(is_active=True)
            )
            db.commit()

        # Spoofing another organization_id in payload is strictly forbidden (422)
        spoofed = {**payload, "organization_id": org_id + 100}
        assert (
            client.post(
                "/api/events",
                json=spoofed,
                headers={"Authorization": f"Bearer {tok}"},
            ).status_code
            == 422
        )

        created = client.post(
            "/api/events",
            json=payload,
            headers={"Authorization": f"Bearer {tok}"},
        )
        assert created.status_code == 201
        created_id = created.json()["id"]
        assert created.json()["organization_id"] == org_id

        with SessionLocal() as db:
            row = db.get(Event, created_id)
            assert row is not None and row.organization_id == org_id

        # Logged-out token cannot create events
        assert client.post("/api/auth/logout", headers={"Authorization": f"Bearer {tok}"}).status_code == 200
        assert (
            client.post(
                "/api/events",
                json=payload,
                headers={"Authorization": f"Bearer {tok}"},
            ).status_code
            == 401
        )
    finally:
        with SessionLocal() as db:
            db.execute(delete(Organization).where(Organization.email.in_([email, deleted_email])))
            db.commit()


def test_all_event_creation_and_update_field_validations() -> None:
    suffix = uuid.uuid4().hex[:6]
    email = f"fields-{suffix}@example.com"

    try:
        tok = client.post(
            "/api/auth/signup",
            data={
                "name": "Field Validator Org",
                "email": email,
                "phone": "+91 9876543210",
                "password": "Password123!",
            },
        ).json()["access_token"]
        headers = {"Authorization": f"Bearer {tok}"}
        base = _valid_event_payload(suffix)

        invalid_cases = [
            {"name": "ab"},
            {"name": "   "},
            {"name": "x" * 201},
            {"description": "short"},
            {"description": "x" * 5001},
            {"category": "a"},
            {"category": "x" * 101},
            {"event_date": (date.today() - timedelta(days=1)).isoformat()},
            {"event_date": "2101-01-01"},
            {"start_time": "15:00:00", "end_time": "15:00:00"},
            {"start_time": "16:00:00", "end_time": "15:00:00"},
            {"mode": "hybrid"},
            {"venue": "x"},
            {"venue": "x" * 301},
            {"venue": "javascript:alert(1)"},
            {"organizer_details": "x"},
            {"organizer_details": "x" * 1001},
            {"contact_info": "abc"},
            {"contact_info": "x" * 301},
            {"banner_url": "/uploads/events/../secret.png"},
            {"logo_url": "data:text/html,<script>"},
            {"gallery_urls": ["javascript:alert(1)"]},
            {"gallery_urls": [f"/uploads/events/img{i}.png" for i in range(13)]},
            {"promo_video_url": "javascript:alert(1)"},
            {"promo_video_url": "not-a-valid-url"},
            {"max_capacity": 0},
            {"max_capacity": 1000001},
            {
                "reg_start_at": (datetime.now(UTC) + timedelta(days=5)).isoformat(),
                "reg_end_at": (datetime.now(UTC) + timedelta(days=2)).isoformat(),
            },
        ]

        for patch in invalid_cases:
            res = client.post("/api/events", json={**base, **patch}, headers=headers)
            assert res.status_code == 422, f"Expected 422 for {patch}, got {res.status_code}: {res.text}"

        # Create valid event with multiple gallery images & promotional video link
        ok = client.post(
            "/api/events",
            json={
                **base,
                "gallery_urls": ["/uploads/events/g1.png", "/uploads/events/g2.png"],
                "promo_video_url": "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
            },
            headers=headers,
        )
        assert ok.status_code == 201
        created = ok.json()
        ev_id = created["id"]
        assert created["gallery_urls"] == ["/uploads/events/g1.png", "/uploads/events/g2.png"]
        assert created["promo_video_url"] == "https://www.youtube.com/watch?v=dQw4w9WgXcQ"

        # Update event with reordered gallery & new promo video link
        upd = client.put(
            f"/api/events/{ev_id}",
            json={
                **base,
                "gallery_urls": ["/uploads/events/g2.png", "/uploads/events/g3.png"],
                "promo_video_url": "https://vimeo.com/123456789",
            },
            headers=headers,
        )
        assert upd.status_code == 200
        assert upd.json()["gallery_urls"] == ["/uploads/events/g2.png", "/uploads/events/g3.png"]
        assert upd.json()["promo_video_url"] == "https://vimeo.com/123456789"

        past_update = client.put(
            f"/api/events/{ev_id}",
            json={**base, "event_date": (date.today() - timedelta(days=2)).isoformat()},
            headers=headers,
        )
        assert past_update.status_code == 422
    finally:
        with SessionLocal() as db:
            db.execute(delete(Organization).where(Organization.email == email))
            db.commit()
