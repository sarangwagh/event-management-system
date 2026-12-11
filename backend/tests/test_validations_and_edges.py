from datetime import UTC, date, datetime, time, timedelta
import io
import uuid

from fastapi.testclient import TestClient
from sqlalchemy import delete

from app.core.database import SessionLocal
from app.main import app
from app.models.organization import Organization
from app.services.storage import storage_provider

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

        # 2. LandingPage validations: unknown template, whitespace headline, blank section title, unsafe URL
        assert (
            client.put(
                f"/api/events/{ev_id}/landing-page",
                json={"template_id": "unknown-tpl", "headline": "Summit", "sections": []},
                headers=headers,
            ).status_code
            == 422
        )
        for valid_tpl in ("spotlight", "editorial"):
            ok_tpl = client.put(
                f"/api/events/{ev_id}/landing-page",
                json={"template_id": valid_tpl, "headline": "Summit", "sections": []},
                headers=headers,
            )
            assert ok_tpl.status_code == 200
            assert ok_tpl.json()["template_id"] == valid_tpl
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
        # Per-section field validations across all 7 section types
        invalid_sections = [
            {"id": "about", "type": "about", "title": "About", "enabled": True, "content": {"body": "   "}},
            {"id": "sched", "type": "schedule", "title": "Schedule", "enabled": True, "content": {"items": []}},
            {
                "id": "sched2",
                "type": "schedule",
                "title": "Schedule",
                "enabled": True,
                "content": {"items": [{"time": "", "title": "Opening"}]},
            },
            {
                "id": "spk",
                "type": "speakers",
                "title": "Speakers",
                "enabled": True,
                "content": {"items": [{"name": "Ananya", "role": "   "}]},
            },
            {
                "id": "spn",
                "type": "sponsors",
                "title": "Sponsors",
                "enabled": True,
                "content": {"items": [{"name": "   ", "tier": "Gold"}]},
            },
            {
                "id": "ven",
                "type": "venue",
                "title": "Venue",
                "enabled": True,
                "content": {"venue_name": "Main Hall", "mode": "hybrid"},
            },
            {
                "id": "ven2",
                "type": "venue",
                "title": "Venue",
                "enabled": True,
                "content": {"venue_name": "javascript:alert(1)", "mode": "online"},
            },
            {"id": "faq1", "type": "faqs", "title": "FAQs", "enabled": True, "content": {"items": []}},
            {
                "id": "faq2",
                "type": "faqs",
                "title": "FAQs",
                "enabled": True,
                "content": {"items": [{"question": "Q?", "answer": ""}]},
            },
            {
                "id": "cnt",
                "type": "contact",
                "title": "Contact",
                "enabled": True,
                "content": {"organizer": "Org Team", "contact": "abc"},
            },
        ]
        for bad_sec in invalid_sections:
            assert (
                client.put(
                    f"/api/events/{ev_id}/landing-page",
                    json={"headline": "Summit 2027", "sections": [bad_sec]},
                    headers=headers,
                ).status_code
                == 422
            )

        valid_all_sections = [
            {"id": "s-about", "type": "about", "title": "About", "enabled": True, "content": {"body": "Detailed event overview here."}},
            {"id": "s-sched", "type": "schedule", "title": "Schedule", "enabled": True, "content": {"items": [{"time": "10:00", "title": "Keynote", "description": "Opening"}]}},
            {"id": "s-spk", "type": "speakers", "title": "Speakers", "enabled": True, "content": {"items": [{"name": "Asha Rao", "role": "Engineer", "bio": "Builds systems"}]}},
            {"id": "s-spn", "type": "sponsors", "title": "Sponsors", "enabled": True, "content": {"items": [{"name": "CloudCorp", "tier": "Gold"}]}},
            {"id": "s-ven", "type": "venue", "title": "Venue", "enabled": True, "content": {"venue_name": "Auditorium B", "mode": "offline", "instructions": "Gate 2"}},
            {"id": "s-faq", "type": "faqs", "title": "FAQs", "enabled": True, "content": {"items": [{"question": "Is it free?", "answer": "Yes, completely free."}]}},
            {"id": "s-cnt", "type": "contact", "title": "Contact", "enabled": True, "content": {"organizer": "Campus Org", "contact": "org@example.com", "note": "Reach out anytime"}},
        ]
        assert (
            client.put(
                f"/api/events/{ev_id}/landing-page",
                json={"headline": "Summit 2027", "sections": valid_all_sections},
                headers=headers,
            ).status_code
            == 200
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

        # 4. Ticket validations: duplicate category names, capacity >= sum of tiers, & window bounds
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
        today_start_iso = (
            datetime.now().astimezone().replace(hour=0, minute=0, second=0, microsecond=0).isoformat()
        )
        # Max event capacity cannot be < sum of tier seats (5 + 6 = 11 > 10)
        assert (
            client.put(
                f"/api/events/{ev_id}/tickets",
                json={
                    "max_capacity": 10,
                    "reg_start_at": today_start_iso,
                    "reg_end_at": (now_utc + timedelta(days=10)).isoformat(),
                    "categories": [
                        {"name": "General", "quantity": 5},
                        {"name": "VIP", "quantity": 6},
                    ],
                },
                headers=headers,
            ).status_code
            == 422
        )
        # Registration closes cannot be after event start date & time (2027-09-01 10:00)
        assert (
            client.put(
                f"/api/events/{ev_id}/tickets",
                json={
                    "max_capacity": 10,
                    "reg_start_at": today_start_iso,
                    "reg_end_at": "2027-09-02T12:00:00Z",
                    "categories": [
                        {"name": "General", "quantity": 5},
                        {"name": "VIP", "quantity": 5},
                    ],
                },
                headers=headers,
            ).status_code
            == 422
        )
        # Registration opens date cannot be in the past (< today)
        assert (
            client.put(
                f"/api/events/{ev_id}/tickets",
                json={
                    "max_capacity": 10,
                    "reg_start_at": (now_utc - timedelta(days=2)).isoformat(),
                    "reg_end_at": (now_utc + timedelta(days=10)).isoformat(),
                    "categories": [
                        {"name": "General", "quantity": 5},
                        {"name": "VIP", "quantity": 5},
                    ],
                },
                headers=headers,
            ).status_code
            == 422
        )
        # Registration opens must be before event start date & time
        assert (
            client.put(
                f"/api/events/{ev_id}/tickets",
                json={
                    "max_capacity": 10,
                    "reg_start_at": "2027-09-01T15:00:00Z",
                    "reg_end_at": "2027-09-01T16:00:00Z",
                    "categories": [
                        {"name": "General", "quantity": 5},
                        {"name": "VIP", "quantity": 5},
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
                "reg_start_at": today_start_iso,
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
                    "reg_start_at": today_start_iso,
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
        today_start_local = datetime.combine(date.today(), time(0, 0), tzinfo=datetime.now().astimezone().tzinfo)
        expired_end_utc = now_utc - timedelta(minutes=2)
        if expired_end_utc <= today_start_local.astimezone(UTC):
            # Around midnight, advance end slightly past today 00:00 then simulate past
            expired_end_utc = today_start_local.astimezone(UTC) + timedelta(seconds=1)
        client.put(
            f"/api/events/{ev_id}/tickets",
            json={
                "max_capacity": 10,
                "reg_start_at": today_start_local.astimezone(UTC).isoformat(),
                "reg_end_at": expired_end_utc.isoformat(),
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


def test_registration_closes_on_all_lifecycle_and_capacity_triggers() -> None:
    suffix = uuid.uuid4().hex[:6]
    email = f"close-{suffix}@example.com"
    now_utc = datetime.now(UTC)

    try:
        tok = client.post(
            "/api/auth/signup",
            data={
                "name": "Closure Test Org",
                "email": email,
                "phone": "+91 9876543210",
                "password": "Password123!",
            },
        ).json()["access_token"]
        headers = {"Authorization": f"Bearer {tok}"}

        ev = client.post(
            "/api/events",
            json={
                "name": f"Closure Event {suffix}",
                "description": "Verifying all registration closing conditions.",
                "category": "Tech",
                "event_date": (date.today() + timedelta(days=5)).isoformat(),
                "start_time": "10:00:00",
                "end_time": "17:00:00",
                "venue": "Main Hall",
                "mode": "offline",
                "organizer_details": "Closure Org",
                "contact_info": "closure@example.com",
            },
            headers=headers,
        ).json()
        ev_id = ev["id"]
        slug = ev["slug"]

        tkt = client.put(
            f"/api/events/{ev_id}/tickets",
            json={
                "max_capacity": 1,
                "reg_start_at": datetime.now()
                .astimezone()
                .replace(hour=0, minute=0, second=0, microsecond=0)
                .isoformat(),
                "reg_end_at": (now_utc + timedelta(days=2)).isoformat(),
                "categories": [{"name": "Standard", "quantity": 1}],
            },
            headers=headers,
        ).json()
        tier_id = tkt["categories"][0]["id"]

        client.patch(
            f"/api/events/{ev_id}/status",
            json={"status": "published", "registrations_open": True},
            headers=headers,
        )

        reg_payload = {
            "ticket_category_id": tier_id,
            "responses": {
                "full_name": "First Attendee",
                "email": "first@example.com",
                "phone": "+91 9876543210",
            },
        }

        # 1. Host manually closes registration -> blocked
        client.patch(
            f"/api/events/{ev_id}/status",
            json={"registrations_open": False},
            headers=headers,
        )
        assert client.get(f"/api/public/events/{slug}").json()["availability"]["status_code"] == "closed"
        assert client.post(f"/api/public/events/{slug}/register", json=reg_payload).status_code == 409

        # Reopen for remaining checks
        client.patch(
            f"/api/events/{ev_id}/status",
            json={"registrations_open": True},
            headers=headers,
        )

        # 2. Event start time has passed -> closed even if reg_end_at is still in the future
        past_local = datetime.now() - timedelta(minutes=15)
        if past_local.date() == date.today():
            past_date_str = past_local.date().isoformat()
            past_start_str = past_local.strftime("%H:%M:%S")
        else:
            # Handle the edge case of running within the first 15 minutes after midnight.
            past_date_str = date.today().isoformat()
            past_start_str = "00:00:00"

        update_res = client.put(
            f"/api/events/{ev_id}",
            json={
                "name": ev["name"],
                "description": ev["description"],
                "category": ev["category"],
                "event_date": past_date_str,
                "start_time": past_start_str,
                "end_time": "23:59:00",
                "venue": ev["venue"],
                "mode": ev["mode"],
                "organizer_details": ev["organizer_details"],
                "contact_info": ev["contact_info"],
            },
            headers=headers,
        )
        assert update_res.status_code == 200
        pub_started = client.get(f"/api/public/events/{slug}").json()
        assert pub_started["availability"]["is_open"] is False
        assert pub_started["availability"]["status_code"] == "event_started"
        assert client.post(f"/api/public/events/{slug}/register", json=reg_payload).status_code == 409

        # Move event back to the future -> registration opens again
        client.put(
            f"/api/events/{ev_id}",
            json={
                "name": ev["name"],
                "description": ev["description"],
                "category": ev["category"],
                "event_date": (date.today() + timedelta(days=5)).isoformat(),
                "start_time": "10:00:00",
                "end_time": "17:00:00",
                "venue": ev["venue"],
                "mode": ev["mode"],
                "organizer_details": ev["organizer_details"],
                "contact_info": ev["contact_info"],
            },
            headers=headers,
        )

        # 3. Event max capacity reached -> 1st succeeds, 2nd blocked with 409
        assert client.post(f"/api/public/events/{slug}/register", json=reg_payload).status_code == 201
        pub_full = client.get(f"/api/public/events/{slug}").json()
        assert pub_full["availability"]["is_open"] is False
        assert pub_full["availability"]["status_code"] == "sold_out"
        assert (
            client.post(
                f"/api/public/events/{slug}/register",
                json={
                    "ticket_category_id": tier_id,
                    "responses": {
                        "full_name": "Second Attendee",
                        "email": "second@example.com",
                        "phone": "+91 9876543211",
                    },
                },
            ).status_code
            == 409
        )

        # Increase capacity for status closure & duplicate identity checks
        client.put(
            f"/api/events/{ev_id}/tickets",
            json={
                "max_capacity": 5,
                "reg_start_at": datetime.now()
                .astimezone()
                .replace(hour=0, minute=0, second=0, microsecond=0)
                .isoformat(),
                "reg_end_at": (now_utc + timedelta(days=2)).isoformat(),
                "categories": [{"id": tier_id, "name": "Standard", "quantity": 5}],
            },
            headers=headers,
        )

        # Duplicate email (case-insensitive) on same event -> 409
        dup_email_res = client.post(
            f"/api/public/events/{slug}/register",
            json={
                "ticket_category_id": tier_id,
                "responses": {
                    "full_name": "Duplicate Email",
                    "email": "FIRST@example.com",
                    "phone": "+91 9999900001",
                },
            },
        )
        assert dup_email_res.status_code == 409
        assert "email" in dup_email_res.json()["detail"]["fields"]

        # Duplicate phone (normalized digits across formatting) on same event -> 409
        dup_phone_res = client.post(
            f"/api/public/events/{slug}/register",
            json={
                "ticket_category_id": tier_id,
                "responses": {
                    "full_name": "Duplicate Phone",
                    "email": "unique-email@example.com",
                    "phone": "+919876543210",
                },
            },
        )
        assert dup_phone_res.status_code == 409
        assert "phone" in dup_phone_res.json()["detail"]["fields"]

        # Same email & phone on a DIFFERENT event is still allowed
        ev2 = client.post(
            "/api/events",
            json={
                "name": f"Second Event {suffix}",
                "description": "Verifying duplicate checks stay scoped to a single event.",
                "category": "Tech",
                "event_date": (date.today() + timedelta(days=6)).isoformat(),
                "start_time": "11:00:00",
                "end_time": "16:00:00",
                "venue": "Hall B",
                "mode": "offline",
                "organizer_details": "Closure Org",
                "contact_info": "closure@example.com",
            },
            headers=headers,
        ).json()
        tkt2 = client.put(
            f"/api/events/{ev2['id']}/tickets",
            json={
                "max_capacity": 5,
                "reg_start_at": datetime.now()
                .astimezone()
                .replace(hour=0, minute=0, second=0, microsecond=0)
                .isoformat(),
                "reg_end_at": (now_utc + timedelta(days=2)).isoformat(),
                "categories": [{"name": "Standard", "quantity": 5}],
            },
            headers=headers,
        ).json()
        client.patch(
            f"/api/events/{ev2['id']}/status",
            json={"status": "published", "registrations_open": True},
            headers=headers,
        )
        assert (
            client.post(
                f"/api/public/events/{ev2['slug']}/register",
                json={
                    "ticket_category_id": tkt2["categories"][0]["id"],
                    "responses": {
                        "full_name": "First Attendee",
                        "email": "first@example.com",
                        "phone": "+91 9876543210",
                    },
                },
            ).status_code
            == 201
        )

        # 4. Event unpublished (draft) -> 404 on public view & registration
        client.patch(
            f"/api/events/{ev_id}/status",
            json={"status": "draft"},
            headers=headers,
        )
        assert client.get(f"/api/public/events/{slug}").status_code == 404
        assert client.post(f"/api/public/events/{slug}/register", json=reg_payload).status_code == 404

        # Republish before testing cancel & delete
        client.patch(
            f"/api/events/{ev_id}/status",
            json={"status": "published", "registrations_open": True},
            headers=headers,
        )

        # 5. Event cancelled -> closed & blocked
        client.patch(
            f"/api/events/{ev_id}/status",
            json={"status": "cancelled"},
            headers=headers,
        )
        pub_cancelled = client.get(f"/api/public/events/{slug}").json()
        assert pub_cancelled["availability"]["is_open"] is False
        assert pub_cancelled["availability"]["status_code"] == "cancelled"
        assert client.post(f"/api/public/events/{slug}/register", json=reg_payload).status_code == 409

        # 6. Event deleted -> 404 on public view & registration
        assert client.delete(f"/api/events/{ev_id}", headers=headers).status_code == 204
        assert client.get(f"/api/public/events/{slug}").status_code == 404
        assert client.post(f"/api/public/events/{slug}/register", json=reg_payload).status_code == 404
    finally:
        with SessionLocal() as db:
            db.execute(delete(Organization).where(Organization.email == email))
            db.commit()


def test_form_file_upload_strict_pdf_or_image_5mb_and_privacy() -> None:
    suffix = uuid.uuid4().hex[:6]
    owner_email = f"upload-owner-{suffix}@example.com"
    other_email = f"upload-other-{suffix}@example.com"
    now_utc = datetime.now(UTC)
    ev_id: int | None = None

    try:
        owner_tok = client.post(
            "/api/auth/signup",
            data={
                "name": "Upload Owner Org",
                "email": owner_email,
                "phone": "+91 9876543210",
                "password": "Password123!",
            },
        ).json()["access_token"]
        other_tok = client.post(
            "/api/auth/signup",
            data={
                "name": "Other Org",
                "email": other_email,
                "phone": "+91 9876543211",
                "password": "Password123!",
            },
        ).json()["access_token"]
        owner_headers = {"Authorization": f"Bearer {owner_tok}"}
        other_headers = {"Authorization": f"Bearer {other_tok}"}

        ev = client.post(
            "/api/events",
            json={
                "name": f"File Upload Event {suffix}",
                "description": "Testing strict PDF/image 5MB upload field.",
                "category": "Tech",
                "event_date": (date.today() + timedelta(days=5)).isoformat(),
                "start_time": "10:00:00",
                "end_time": "17:00:00",
                "venue": "Main Hall",
                "mode": "offline",
                "organizer_details": "Owner Org",
                "contact_info": "owner@example.com",
            },
            headers=owner_headers,
        ).json()
        ev_id = ev["id"]
        slug = ev["slug"]

        assert (
            client.put(
                f"/api/events/{ev_id}/form-fields",
                json={
                    "fields": [
                        {"field_key": "full_name", "label": "Full Name", "field_type": "short_text", "is_required": True},
                        {"field_key": "email", "label": "Email", "field_type": "email", "is_required": True},
                        {"field_key": "resume_doc", "label": "Resume / ID", "field_type": "file_upload", "is_required": True},
                    ]
                },
                headers=owner_headers,
            ).status_code
            == 200
        )

        tkt = client.put(
            f"/api/events/{ev_id}/tickets",
            json={
                "max_capacity": 10,
                "reg_start_at": datetime.now()
                .astimezone()
                .replace(hour=0, minute=0, second=0, microsecond=0)
                .isoformat(),
                "reg_end_at": (now_utc + timedelta(days=2)).isoformat(),
                "categories": [{"name": "Standard", "quantity": 10}],
            },
            headers=owner_headers,
        ).json()
        tier_id = tkt["categories"][0]["id"]

        client.patch(
            f"/api/events/{ev_id}/status",
            json={"status": "published", "registrations_open": True},
            headers=owner_headers,
        )

        # Reject non-PDF/non-image file types, spoofed headers, and >5 MB files
        assert (
            client.post(
                f"/api/public/events/{slug}/upload",
                files={"file": ("notes.txt", io.BytesIO(b"hello world"), "text/plain")},
            ).status_code
            == 400
        )
        assert (
            client.post(
                f"/api/public/events/{slug}/upload",
                files={"file": ("spoof.pdf", io.BytesIO(b"not actually a pdf"), "application/pdf")},
            ).status_code
            == 400
        )
        oversized_pdf = b"%PDF-1.4\n" + (b"0" * (5 * 1024 * 1024 + 10))
        assert (
            client.post(
                f"/api/public/events/{slug}/upload",
                files={"file": ("huge.pdf", io.BytesIO(oversized_pdf), "application/pdf")},
            ).status_code
            == 400
        )

        # Reject forged file reference during registration submission
        assert (
            client.post(
                f"/api/public/events/{slug}/register",
                json={
                    "ticket_category_id": tier_id,
                    "responses": {
                        "full_name": "Forger",
                        "email": "forger@example.com",
                        "resume_doc": "../secret.pdf",
                    },
                },
            ).status_code
            == 422
        )

        # Accept valid PDF <= 5 MB and valid image
        valid_pdf = b"%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF"
        up_pdf = client.post(
            f"/api/public/events/{slug}/upload",
            files={"file": ("resume.pdf", io.BytesIO(valid_pdf), "application/pdf")},
        )
        assert up_pdf.status_code == 200
        file_ref = up_pdf.json()["file_ref"]
        file_name = up_pdf.json()["file_name"]
        assert file_name == "resume.pdf"

        tiny_png = (
            b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01"
            b"\x08\x06\x00\x00\x00\x1f\x15c4\x00\x00\x00\nIDATx\x9cc\x00\x01\x00"
            b"\x00\x05\x00\x01\r\n-\xb4\x00\x00\x00\x00IEND\xaeB`\x82"
        )
        up_img = client.post(
            f"/api/public/events/{slug}/upload",
            files={"file": ("id.png", io.BytesIO(tiny_png), "image/png")},
        )
        assert up_img.status_code == 200

        # Submit registration with valid uploaded PDF reference
        reg_res = client.post(
            f"/api/public/events/{slug}/register",
            json={
                "ticket_category_id": tier_id,
                "responses": {
                    "full_name": "Candidate A",
                    "email": "candidate@example.com",
                    "resume_doc": f"{file_ref}|{file_name}",
                },
            },
        )
        assert reg_res.status_code == 201
        assert reg_res.json()["form_responses"]["resume_doc"]["value"] == file_ref
        assert reg_res.json()["form_responses"]["resume_doc"]["file_name"] == "resume.pdf"

        # Private attachment cannot be accessed unauthenticated or by another org
        assert client.get(f"/api/events/{ev_id}/files/{file_ref}").status_code == 401
        assert client.get(f"/api/events/{ev_id}/files/{file_ref}", headers=other_headers).status_code == 403

        # Owning org can fetch private attachment safely with nosniff header
        owner_dl = client.get(f"/api/events/{ev_id}/files/{file_ref}", headers=owner_headers)
        assert owner_dl.status_code == 200
        assert owner_dl.headers.get("x-content-type-options") == "nosniff"
        assert owner_dl.content == valid_pdf
    finally:
        if ev_id is not None:
            storage_provider.delete_event_documents(ev_id)
        with SessionLocal() as db:
            db.execute(delete(Organization).where(Organization.email.in_([owner_email, other_email])))
            db.commit()
