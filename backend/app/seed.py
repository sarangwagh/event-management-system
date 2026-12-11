"""Idempotent seed script to populate a rich demo workspace for recruiters and reviewers."""

from datetime import UTC, date, datetime, time, timedelta

from sqlalchemy import func, select

from app.core.database import SessionLocal
from app.core.security import hash_password
from app.models.event import Event
from app.models.form_field import FormField
from app.models.landing_page import LandingPage
from app.models.organization import Organization
from app.models.registration import Registration
from app.models.ticket_category import TicketCategory


def _sync_category_counts(db, categories: list[TicketCategory]) -> None:
    """Keep each ticket category's registered_count aligned with seeded registrations."""
    for cat in categories:
        count = db.scalar(
            select(func.count(Registration.id)).where(Registration.ticket_category_id == cat.id)
        )
        cat.registered_count = int(count or 0)


def seed_demo_data() -> None:
    with SessionLocal() as db:
        now_utc = datetime.now(UTC)

        org = db.scalar(select(Organization).where(Organization.email == "demo@campustech.org"))
        if not org:
            org = Organization(
                name="Campus Tech Collective",
                email="demo@campustech.org",
                phone="+91 98765 43210",
                password_hash=hash_password("DemoPassword123!"),
                description=(
                    "Student and developer community hosting annual tech summits, hackathons, "
                    "design workshops, and hands-on engineering labs."
                ),
            )
            db.add(org)
            db.flush()

        # ------------------------------------------------------------------
        # 1. Published flagship offline event (Classic template)
        # ------------------------------------------------------------------
        techfest = db.scalar(select(Event).where(Event.slug == "techfest-2027"))
        if not techfest:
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
                promo_video_url="https://www.youtube.com/watch?v=M7lc1UVf-VE",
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
        elif not techfest.promo_video_url:
            techfest.promo_video_url = "https://www.youtube.com/watch?v=M7lc1UVf-VE"

        existing_tf_fields = {
            f.field_key
            for f in db.scalars(select(FormField).where(FormField.event_id == techfest.id))
        }
        tf_fields_to_add = [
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
            FormField(
                event_id=techfest.id,
                field_key="student_id_card",
                label="Student ID / Resume (Optional PDF or Image)",
                field_type="file_upload",
                is_required=False,
                placeholder=None,
                options=[],
                order_index=6,
            ),
        ]
        for field in tf_fields_to_add:
            if field.field_key not in existing_tf_fields:
                db.add(field)

        tf_cats = list(
            db.scalars(select(TicketCategory).where(TicketCategory.event_id == techfest.id))
        )
        if not tf_cats:
            tf_cats = [
                TicketCategory(
                    event_id=techfest.id,
                    name="General",
                    description="Open admission for developers and professionals",
                    quantity=100,
                    registered_count=0,
                ),
                TicketCategory(
                    event_id=techfest.id,
                    name="Student Pass",
                    description="Free pass for college & university students",
                    quantity=80,
                    registered_count=0,
                ),
                TicketCategory(
                    event_id=techfest.id,
                    name="VIP",
                    description="Front-row seating and speaker roundtable",
                    quantity=20,
                    registered_count=0,
                ),
            ]
            db.add_all(tf_cats)
            db.flush()

        tf_cat_by_name = {c.name: c for c in tf_cats}
        existing_tf_codes = {
            r.registration_code
            for r in db.scalars(select(Registration).where(Registration.event_id == techfest.id))
        }
        tf_registrations = [
            ("REG-TF270001", "Student Pass", "Aarav Mehta", "aarav.mehta@example.com", "+91 98111 22334", "RVCE Bengaluru", "Backend & Databases", ["API Design Lab", "Postgres Tuning"], 11),
            ("REG-TF270002", "General", "Sneha Kulkarni", "sneha.k@example.com", "+91 98222 33445", "FinTech Core", "Frontend & UI", ["React State Patterns"], 9),
            ("REG-TF270003", "VIP", "Kabir Rao", "kabir.rao@example.com", "+91 98333 44556", "DataGrid Systems", "Cloud & DevOps", ["API Design Lab"], 7),
            ("REG-TF270004", "Student Pass", "Diya Sharma", "diya.sharma@example.com", "+91 98444 55667", "PES University", "Frontend & UI", ["React State Patterns"], 6),
            ("REG-TF270005", "General", "Rohan Verma", "rohan.verma@example.com", "+91 98555 66778", "CloudBridge", "Backend & Databases", ["Postgres Tuning"], 5),
            ("REG-TF270006", "Student Pass", "Meera Iyer", "meera.iyer@example.com", "+91 98666 77889", "IIIT Bangalore", "Cloud & DevOps", ["API Design Lab", "Postgres Tuning"], 4),
            ("REG-TF270007", "General", "Arjun Nair", "arjun.nair@example.com", "+91 98777 88990", "StackForge", "Backend & Databases", ["API Design Lab"], 3),
            ("REG-TF270008", "Student Pass", "Neha Joshi", "neha.joshi@example.com", "+91 98888 99001", "BMS College", "Frontend & UI", ["React State Patterns"], 2),
            ("REG-TF270009", "VIP", "Siddharth Kapoor", "siddharth.k@example.com", "+91 98999 00112", "ScaleOps AI", "Cloud & DevOps", ["Postgres Tuning"], 1),
            ("REG-TF270010", "General", "Priya Menon", "priya.menon@example.com", "+91 98101 11223", "PulsePay", "Frontend & UI", ["React State Patterns", "API Design Lab"], 0),
        ]
        for code, tier, name, email, phone, college, track, workshops, days_ago in tf_registrations:
            if code in existing_tf_codes:
                continue
            cat = tf_cat_by_name.get(tier) or tf_cats[0]
            db.add(
                Registration(
                    registration_code=code,
                    event_id=techfest.id,
                    ticket_category_id=cat.id,
                    participant_name=name,
                    participant_email=email,
                    participant_phone=phone,
                    form_responses={
                        "full_name": {"label": "Full Name", "field_type": "short_text", "value": name},
                        "email": {"label": "Email Address", "field_type": "email", "value": email},
                        "phone": {"label": "Phone Number", "field_type": "phone", "value": phone},
                        "college_university": {"label": "College / Company", "field_type": "short_text", "value": college},
                        "preferred_track": {"label": "Preferred Track", "field_type": "dropdown", "value": track},
                        "session_interests": {"label": "Workshops Interested In", "field_type": "checkbox", "value": workshops},
                    },
                    created_at=now_utc - timedelta(days=days_ago),
                )
            )
        db.flush()
        _sync_category_counts(db, tf_cats)

        # ------------------------------------------------------------------
        # 2. Published online event (Spotlight template)
        # ------------------------------------------------------------------
        summit = db.scalar(select(Event).where(Event.slug == "design-systems-summit-2027"))
        if not summit:
            summit = Event(
                organization_id=org.id,
                slug="design-systems-summit-2027",
                name="Design Systems Summit 2027",
                description=(
                    "Interactive online summit covering accessible component libraries, design tokens, "
                    "and React + Tailwind craft at scale."
                ),
                category="Design & Product",
                event_date=date.today() + timedelta(days=28),
                start_time=time(14, 0),
                end_time=time(18, 30),
                venue="Online via Zoom & YouTube Live",
                mode="online",
                organizer_details="Campus Tech Design Guild",
                contact_info="design@campustech.org | +91 98765 43210",
                status="published",
                registrations_open=True,
                max_capacity=120,
                reg_start_at=now_utc - timedelta(days=2),
                reg_end_at=now_utc + timedelta(days=27),
            )
            db.add(summit)
            db.flush()

            db.add(
                LandingPage(
                    event_id=summit.id,
                    template_id="spotlight",
                    headline="Design Systems Summit 2027",
                    subheadline="Live online talks on tokens, accessibility, and multi-brand UI architecture.",
                    highlights=["Live Online", "Free Community Pass", "Q&A with Speakers"],
                    theme_config={
                        "primary_color": "#7c3aed",
                        "accent_color": "#f59e0b",
                        "background_color": "#ffffff",
                        "font_family": "poppins",
                        "appearance": "soft",
                    },
                    sections=[
                        {
                            "id": "sum-about",
                            "type": "about",
                            "title": "Why Attend",
                            "enabled": True,
                            "content": {
                                "body": "Learn how product teams bridge Figma tokens and production React components.",
                                "image_url": None,
                            },
                        },
                        {
                            "id": "sum-schedule",
                            "type": "schedule",
                            "title": "Live Stream Agenda",
                            "enabled": True,
                            "content": {
                                "items": [
                                    {"time": "02:00 PM", "title": "Token Architecture 101", "description": "Naming semantic tokens across light and dark modes."},
                                    {"time": "03:30 PM", "title": "Accessible Dialogs & Forms", "description": "Keyboard navigation and ARIA best practices."},
                                ]
                            },
                        },
                        {
                            "id": "sum-venue",
                            "type": "venue",
                            "title": "Stream Access",
                            "enabled": True,
                            "content": {
                                "venue_name": "Zoom Webinar + YouTube Live",
                                "mode": "online",
                                "instructions": "Join link is sent to registered attendees 24 hours before kickoff.",
                            },
                        },
                    ],
                )
            )
            db.add_all(
                [
                    FormField(event_id=summit.id, field_key="full_name", label="Full Name", field_type="short_text", is_required=True, placeholder="Your name", options=[], order_index=0),
                    FormField(event_id=summit.id, field_key="email", label="Email Address", field_type="email", is_required=True, placeholder="you@company.com", options=[], order_index=1),
                    FormField(event_id=summit.id, field_key="phone", label="Phone Number", field_type="phone", is_required=True, placeholder="+91 98765 43210", options=[], order_index=2),
                    FormField(event_id=summit.id, field_key="role", label="Primary Role", field_type="radio", is_required=True, placeholder=None, options=["Product Designer", "Frontend Engineer", "Student"], order_index=3),
                    FormField(event_id=summit.id, field_key="experience_years", label="Years of Experience", field_type="number", is_required=False, placeholder="2", options=[], order_index=4),
                ]
            )
            c_pass = TicketCategory(event_id=summit.id, name="Community Pass", description="Full live stream & Q&A access", quantity=90, registered_count=0)
            m_pass = TicketCategory(event_id=summit.id, name="Design Mentor Pass", description="Includes breakout critique room", quantity=30, registered_count=0)
            db.add_all([c_pass, m_pass])
            db.flush()

            sum_regs = [
                ("REG-DS270001", c_pass, "Ishaan Bose", "ishaan.bose@example.com", "+91 97111 22334", "Frontend Engineer", "3", 5),
                ("REG-DS270002", c_pass, "Tanvi Deshpande", "tanvi.d@example.com", "+91 97222 33445", "Product Designer", "4", 3),
                ("REG-DS270003", m_pass, "Rhea Kapoor", "rhea.kapoor@example.com", "+91 97333 44556", "Product Designer", "7", 1),
                ("REG-DS270004", c_pass, "Karan Malhotra", "karan.m@example.com", "+91 97444 55667", "Student", "1", 0),
            ]
            for code, cat, name, email, phone, role, yrs, days_ago in sum_regs:
                db.add(
                    Registration(
                        registration_code=code,
                        event_id=summit.id,
                        ticket_category_id=cat.id,
                        participant_name=name,
                        participant_email=email,
                        participant_phone=phone,
                        form_responses={
                            "full_name": {"label": "Full Name", "field_type": "short_text", "value": name},
                            "email": {"label": "Email Address", "field_type": "email", "value": email},
                            "phone": {"label": "Phone Number", "field_type": "phone", "value": phone},
                            "role": {"label": "Primary Role", "field_type": "radio", "value": role},
                            "experience_years": {"label": "Years of Experience", "field_type": "number", "value": yrs},
                        },
                        created_at=now_utc - timedelta(days=days_ago),
                    )
                )
            db.flush()
            _sync_category_counts(db, [c_pass, m_pass])

        # ------------------------------------------------------------------
        # 3. Draft event (Editorial template) so recruiters can test Builder & Publish
        # ------------------------------------------------------------------
        hackathon = db.scalar(select(Event).where(Event.slug == "ai-builders-hackathon-2027"))
        if not hackathon:
            hackathon = Event(
                organization_id=org.id,
                slug="ai-builders-hackathon-2027",
                name="AI Builders Hackathon 2027",
                description=(
                    "12-hour sprint for student and indie teams building practical developer tools "
                    "and open-source AI workflows."
                ),
                category="Hackathon",
                event_date=date.today() + timedelta(days=65),
                start_time=time(9, 0),
                end_time=time(21, 0),
                venue="Startup Hub, Koramangala, Bengaluru",
                mode="offline",
                organizer_details="Campus Tech Collective",
                contact_info="hackathon@campustech.org",
                status="draft",
                registrations_open=True,
                max_capacity=80,
                reg_start_at=now_utc + timedelta(days=1),
                reg_end_at=now_utc + timedelta(days=60),
            )
            db.add(hackathon)
            db.flush()

            db.add(
                LandingPage(
                    event_id=hackathon.id,
                    template_id="editorial",
                    headline="AI Builders Hackathon 2027",
                    subheadline="Ship a working prototype in 12 hours with mentors and peers.",
                    highlights=["Teams of 2-4", "Free Meals & Wi-Fi", "Live Demo Showcase"],
                    theme_config={
                        "primary_color": "#0f766e",
                        "accent_color": "#1e293b",
                        "background_color": "#f8fafc",
                        "font_family": "serif",
                        "appearance": "light",
                    },
                    sections=[
                        {
                            "id": "hack-about",
                            "type": "about",
                            "title": "Hackathon Overview",
                            "enabled": True,
                            "content": {
                                "body": "Bring an idea, form a squad, and present your live build to engineering mentors.",
                                "image_url": None,
                            },
                        },
                        {
                            "id": "hack-venue",
                            "type": "venue",
                            "title": "Venue",
                            "enabled": True,
                            "content": {
                                "venue_name": "Startup Hub, Koramangala, Bengaluru",
                                "mode": "offline",
                                "instructions": "Bring your laptop and charger. Power strips provided at every table.",
                            },
                        },
                    ],
                )
            )
            db.add_all(
                [
                    FormField(event_id=hackathon.id, field_key="full_name", label="Full Name", field_type="short_text", is_required=True, placeholder="Lead builder name", options=[], order_index=0),
                    FormField(event_id=hackathon.id, field_key="email", label="Email Address", field_type="email", is_required=True, placeholder="lead@team.dev", options=[], order_index=1),
                    FormField(event_id=hackathon.id, field_key="phone", label="Phone Number", field_type="phone", is_required=True, placeholder="+91 98765 43210", options=[], order_index=2),
                    FormField(event_id=hackathon.id, field_key="team_name", label="Team Name", field_type="short_text", is_required=False, placeholder="Optional team name", options=[], order_index=3),
                ]
            )
            db.add(
                TicketCategory(
                    event_id=hackathon.id,
                    name="Hacker Pass",
                    description="Single free admission pass for hackathon participants",
                    quantity=80,
                    registered_count=0,
                )
            )

        # ------------------------------------------------------------------
        # 4. Past workshop example so Past & Cancelled tab has stats too
        # ------------------------------------------------------------------
        past_event = db.scalar(select(Event).where(Event.slug == "web-architecture-bootcamp"))
        if not past_event:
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
            db.flush()

        past_cats = list(
            db.scalars(select(TicketCategory).where(TicketCategory.event_id == past_event.id))
        )
        if not past_cats:
            bootcamp_cat = TicketCategory(
                event_id=past_event.id,
                name="Bootcamp Pass",
                description="Free weekend workshop seat",
                quantity=60,
                registered_count=0,
            )
            db.add(bootcamp_cat)
            db.flush()
            past_cats = [bootcamp_cat]

        existing_past_codes = {
            r.registration_code
            for r in db.scalars(select(Registration).where(Registration.event_id == past_event.id))
        }
        past_regs = [
            ("REG-WB260001", "Aditi Rao", "aditi.rao@example.com", "+91 96111 22334", 24),
            ("REG-WB260002", "Devansh Patel", "devansh.p@example.com", "+91 96222 33445", 22),
        ]
        for code, name, email, phone, days_ago in past_regs:
            if code in existing_past_codes:
                continue
            db.add(
                Registration(
                    registration_code=code,
                    event_id=past_event.id,
                    ticket_category_id=past_cats[0].id,
                    participant_name=name,
                    participant_email=email,
                    participant_phone=phone,
                    form_responses={
                        "full_name": {"label": "Full Name", "field_type": "short_text", "value": name},
                        "email": {"label": "Email Address", "field_type": "email", "value": email},
                        "phone": {"label": "Phone Number", "field_type": "phone", "value": phone},
                    },
                    created_at=now_utc - timedelta(days=days_ago),
                )
            )
        db.flush()
        _sync_category_counts(db, past_cats)

        db.commit()
        print("Seeded demo organization (demo@campustech.org / DemoPassword123!) and sample events.")


if __name__ == "__main__":
    seed_demo_data()
