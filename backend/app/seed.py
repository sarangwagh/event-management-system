"""Idempotent seed script to populate a demo organization, events, and sample registrations."""

from datetime import UTC, date, datetime, time, timedelta

from sqlalchemy import select

from app.core.database import SessionLocal
from app.core.security import hash_password
from app.models.event import Event
from app.models.form_field import FormField
from app.models.landing_page import LandingPage
from app.models.organization import Organization
from app.models.registration import Registration
from app.models.ticket_category import TicketCategory


def seed_demo_data() -> None:
    with SessionLocal() as db:
        existing_org = db.scalar(
            select(Organization).where(Organization.email == "demo@campustech.org")
        )
        if existing_org:
            print("Demo data already seeded (demo@campustech.org).")
            return

        org = Organization(
            name="Campus Tech Collective",
            email="demo@campustech.org",
            phone="+91 98765 43210",
            password_hash=hash_password("DemoPassword123!"),
            description=(
                "Student and developer community hosting annual tech summits, hackathons, "
                "and hands-on engineering workshops."
            ),
        )
        db.add(org)
        db.flush()

        now_utc = datetime.now(UTC)

        # 1. Published upcoming flagship event
        techfest = Event(
            organization_id=org.id,
            slug="techfest-2027",
            name="TechFest 2027",
            description=(
                "Join 300+ builders, students, and engineers for a full day of architecture "
                "talks, live system-design workshops, and lightning demos."
            ),
            category="Technology Conference",
            event_date=date.today() + timedelta(days=45),
            start_time=time(9, 30),
            end_time=time(17, 30),
            venue="Innovation Auditorium, Bengaluru",
            mode="offline",
            organizer_details="Organized by Campus Tech Collective",
            contact_info="events@campustech.org | +91 98765 43210",
            status="published",
            registrations_open=True,
            max_capacity=200,
            reg_start_at=now_utc - timedelta(days=1),
            reg_end_at=now_utc + timedelta(days=44),
        )
        db.add(techfest)
        db.flush()

        db.add(
            LandingPage(
                event_id=techfest.id,
                template_id="classic",
                headline="TechFest 2027 — Build Systems That Scale",
                subheadline=(
                    "A free, community-driven developer summit featuring hands-on workshops, "
                    "engineering leaders, and live project showcases."
                ),
                highlights=[
                    "100% Free Admission",
                    "6 Expert Engineering Sessions",
                    "Hands-on Cloud & AI Labs",
                    "Networking Lunch Included",
                ],
                theme_config={
                    "primary_color": "#2563eb",
                    "accent_color": "#0f172a",
                    "background_color": "#ffffff",
                    "font_family": "inter",
                    "appearance": "light",
                },
                sections=[
                    {
                        "id": "sec-about",
                        "type": "about",
                        "title": "About the Event",
                        "enabled": True,
                        "content": {
                            "body": (
                                "TechFest 2027 brings together university developers and industry "
                                "engineers to explore backend reliability, frontend craft, and "
                                "practical system architecture."
                            ),
                            "image_url": None,
                        },
                    },
                    {
                        "id": "sec-schedule",
                        "type": "schedule",
                        "title": "Event Schedule",
                        "enabled": True,
                        "content": {
                            "items": [
                                {
                                    "time": "09:30 AM",
                                    "title": "Registration & Morning Coffee",
                                    "description": "Check in with your registration ID and meet fellow builders.",
                                },
                                {
                                    "time": "10:30 AM",
                                    "title": "Keynote: Designing Resilient APIs",
                                    "description": "Transactions, locking, and graceful degradation in real apps.",
                                },
                                {
                                    "time": "02:00 PM",
                                    "title": "Hands-On Full-Stack Workshop",
                                    "description": "Build and deploy a live React + FastAPI workflow.",
                                },
                            ]
                        },
                    },
                    {
                        "id": "sec-speakers",
                        "type": "speakers",
                        "title": "Speakers / Guests",
                        "enabled": True,
                        "content": {
                            "items": [
                                {
                                    "name": "Ananya Deshmukh",
                                    "role": "Staff Backend Engineer, CloudScale",
                                    "bio": "Focuses on high-throughput PostgreSQL workloads and distributed systems.",
                                    "image_url": None,
                                },
                                {
                                    "name": "Vikram Nair",
                                    "role": "Principal Frontend Architect",
                                    "bio": "Specializes in accessible design systems and React performance.",
                                    "image_url": None,
                                },
                            ]
                        },
                    },
                    {
                        "id": "sec-sponsors",
                        "type": "sponsors",
                        "title": "Sponsors",
                        "enabled": True,
                        "content": {
                            "items": [
                                {"name": "DevCloud Labs", "tier": "Gold Sponsor", "logo_url": None},
                                {"name": "OpenStack Guild", "tier": "Community Partner", "logo_url": None},
                            ]
                        },
                    },
                    {
                        "id": "sec-venue",
                        "type": "venue",
                        "title": "Venue Details",
                        "enabled": True,
                        "content": {
                            "venue_name": "Innovation Auditorium, Bengaluru",
                            "mode": "offline",
                            "instructions": "Gate 2 check-in opens at 09:00 AM. Carry your confirmation ID.",
                        },
                    },
                    {
                        "id": "sec-faqs",
                        "type": "faqs",
                        "title": "FAQs",
                        "enabled": True,
                        "content": {
                            "items": [
                                {
                                    "question": "Is registration really free?",
                                    "answer": "Yes. All ticket tiers are free, with limited seats per category.",
                                },
                                {
                                    "question": "Should I bring a laptop?",
                                    "answer": "Yes, bringing a laptop is recommended for the afternoon workshop.",
                                },
                            ]
                        },
                    },
                    {
                        "id": "sec-contact",
                        "type": "contact",
                        "title": "Contact Information",
                        "enabled": True,
                        "content": {
                            "organizer": "Campus Tech Collective",
                            "contact": "events@campustech.org | +91 98765 43210",
                            "note": "Reach out for accessibility requests or group passes.",
                        },
                    },
                ],
            )
        )

        db.add_all(
            [
                FormField(
                    event_id=techfest.id,
                    field_key="full_name",
                    label="Full Name",
                    field_type="short_text",
                    is_required=True,
                    placeholder="Jane Doe",
                    options=[],
                    order_index=0,
                ),
                FormField(
                    event_id=techfest.id,
                    field_key="email",
                    label="Email Address",
                    field_type="email",
                    is_required=True,
                    placeholder="jane@example.com",
                    options=[],
                    order_index=1,
                ),
                FormField(
                    event_id=techfest.id,
                    field_key="phone",
                    label="Phone Number",
                    field_type="phone",
                    is_required=True,
                    placeholder="+91 98765 43210",
                    options=[],
                    order_index=2,
                ),
                FormField(
                    event_id=techfest.id,
                    field_key="college_university",
                    label="College / Company",
                    field_type="short_text",
                    is_required=False,
                    placeholder="Institution or employer",
                    options=[],
                    order_index=3,
                ),
                FormField(
                    event_id=techfest.id,
                    field_key="preferred_track",
                    label="Preferred Track",
                    field_type="dropdown",
                    is_required=True,
                    placeholder=None,
                    options=["Backend & Databases", "Frontend & UI", "Cloud & DevOps"],
                    order_index=4,
                ),
                FormField(
                    event_id=techfest.id,
                    field_key="session_interests",
                    label="Workshops Interested In",
                    field_type="checkbox",
                    is_required=False,
                    placeholder=None,
                    options=["API Design Lab", "React State Patterns", "Postgres Tuning"],
                    order_index=5,
                ),
            ]
        )

        general = TicketCategory(
            event_id=techfest.id,
            name="General",
            description="Open admission for developers and professionals",
            quantity=100,
            registered_count=1,
        )
        student = TicketCategory(
            event_id=techfest.id,
            name="Student Pass",
            description="Free pass for college & university students",
            quantity=80,
            registered_count=1,
        )
        vip = TicketCategory(
            event_id=techfest.id,
            name="VIP",
            description="Front-row seating and speaker roundtable",
            quantity=20,
            registered_count=1,
        )
        db.add_all([general, student, vip])
        db.flush()

        db.add_all(
            [
                Registration(
                    registration_code="REG-TF270001",
                    event_id=techfest.id,
                    ticket_category_id=student.id,
                    participant_name="Aarav Mehta",
                    participant_email="aarav.mehta@example.com",
                    participant_phone="+91 98111 22334",
                    form_responses={
                        "full_name": {"label": "Full Name", "field_type": "short_text", "value": "Aarav Mehta"},
                        "email": {"label": "Email Address", "field_type": "email", "value": "aarav.mehta@example.com"},
                        "phone": {"label": "Phone Number", "field_type": "phone", "value": "+91 98111 22334"},
                        "college_university": {"label": "College / Company", "field_type": "short_text", "value": "RVCE Bengaluru"},
                        "preferred_track": {"label": "Preferred Track", "field_type": "dropdown", "value": "Backend & Databases"},
                        "session_interests": {"label": "Workshops Interested In", "field_type": "checkbox", "value": ["API Design Lab", "Postgres Tuning"]},
                    },
                ),
                Registration(
                    registration_code="REG-TF270002",
                    event_id=techfest.id,
                    ticket_category_id=general.id,
                    participant_name="Sneha Kulkarni",
                    participant_email="sneha.k@example.com",
                    participant_phone="+91 98222 33445",
                    form_responses={
                        "full_name": {"label": "Full Name", "field_type": "short_text", "value": "Sneha Kulkarni"},
                        "email": {"label": "Email Address", "field_type": "email", "value": "sneha.k@example.com"},
                        "phone": {"label": "Phone Number", "field_type": "phone", "value": "+91 98222 33445"},
                        "college_university": {"label": "College / Company", "field_type": "short_text", "value": "FinTech Core"},
                        "preferred_track": {"label": "Preferred Track", "field_type": "dropdown", "value": "Frontend & UI"},
                        "session_interests": {"label": "Workshops Interested In", "field_type": "checkbox", "value": ["React State Patterns"]},
                    },
                ),
                Registration(
                    registration_code="REG-TF270003",
                    event_id=techfest.id,
                    ticket_category_id=vip.id,
                    participant_name="Kabir Rao",
                    participant_email="kabir.rao@example.com",
                    participant_phone="+91 98333 44556",
                    form_responses={
                        "full_name": {"label": "Full Name", "field_type": "short_text", "value": "Kabir Rao"},
                        "email": {"label": "Email Address", "field_type": "email", "value": "kabir.rao@example.com"},
                        "phone": {"label": "Phone Number", "field_type": "phone", "value": "+91 98333 44556"},
                        "college_university": {"label": "College / Company", "field_type": "short_text", "value": "DataGrid Systems"},
                        "preferred_track": {"label": "Preferred Track", "field_type": "dropdown", "value": "Cloud & DevOps"},
                        "session_interests": {"label": "Workshops Interested In", "field_type": "checkbox", "value": ["API Design Lab"]},
                    },
                ),
            ]
        )

        # 2. Past workshop example so dashboard Upcoming vs Past tabs both show data
        past_event = Event(
            organization_id=org.id,
            slug="web-architecture-bootcamp",
            name="Web Architecture Bootcamp",
            description="Completed weekend workshop on REST APIs and PostgreSQL indexing.",
            category="Workshop",
            event_date=date.today() - timedelta(days=20),
            start_time=time(10, 0),
            end_time=time(16, 0),
            venue="Online via Zoom",
            mode="online",
            organizer_details="Campus Tech Collective",
            contact_info="events@campustech.org",
            status="published",
            registrations_open=False,
            max_capacity=60,
            reg_start_at=now_utc - timedelta(days=40),
            reg_end_at=now_utc - timedelta(days=21),
        )
        db.add(past_event)
        db.commit()
        print("Seeded demo organization (demo@campustech.org / DemoPassword123!) and sample events.")


if __name__ == "__main__":
    seed_demo_data()
