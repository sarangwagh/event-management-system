# EventCraft — Event Management & Registration Platform

A full-stack multi-tenant web application where organizations sign up, create events, build custom no-code event landing pages, configure dynamic registration forms and free ticket categories, publish public event links, collect registrations, and manage/export participants from a dashboard.

---

## Tech Stack & Rationale

- **Frontend — React + TypeScript + Vite + Tailwind CSS**
  - Strong static typing (`tsc -b`) catches mismatches between builder state, dynamic form schemas, and API payloads early.
  - Component-driven UI allows sharing the exact same `LandingPageRenderer` and `DynamicFormFields` components across both the live builder preview and the public `/event/:slug` page.
  - Tailwind CSS enables clean, responsive mobile/tablet/desktop layouts without CSS bloat.
- **Backend — FastAPI (Python 3.12) + Pydantic v2**
  - Clean dependency injection (`get_current_org`, `get_owned_event`) enforces server-side multi-tenant isolation consistently across every organizer endpoint.
  - Pydantic v2 provides strict request validation alongside custom server-side validation for dynamic form fields.
- **Database — PostgreSQL + SQLAlchemy 2.0 + Alembic**
  - **Why PostgreSQL?** The platform has clear relational ownership (`organizations -> events -> ticket_categories / form_fields -> registrations`) and strict concurrency requirements: free ticket quotas and event capacity must never oversell under concurrent visitors (`SELECT ... FOR UPDATE`).
  - PostgreSQL `JSONB` pairs with relational tables cleanly: structured landing page sections (`landing_pages.sections`) and custom participant responses (`registrations.form_responses`) remain flexible, while promoted contact columns (`participant_name`, `participant_email`, `participant_phone`) keep dashboard search and filtering fast and indexed.
- **File Storage — Local Disk behind `StorageProvider`**
  - Uploaded organization logos, event banners/logos, and landing-page images are validated (type, size, UUID filenames) and stored under `backend/uploads/` via a `StorageProvider` interface so S3 or Cloudinary can replace local disk later without changing route handlers.
- **Email — Python `aiosmtplib` (Mailtrap / Gmail SMTP sandbox + dev log fallback)**
  - Confirmation emails are dispatched asynchronously in FastAPI `BackgroundTasks`. When `SMTP_HOST` is omitted in local development, the rendered email payload is logged to stdout so registrations never fail.

---

## Database Schema (ER Diagram)

```mermaid
erDiagram
    ORGANIZATIONS ||--o{ EVENTS : owns
    EVENTS ||--|| LANDING_PAGES : configures
    EVENTS ||--o{ FORM_FIELDS : defines
    EVENTS ||--o{ TICKET_CATEGORIES : offers
    EVENTS ||--o{ REGISTRATIONS : collects
    TICKET_CATEGORIES ||--o{ REGISTRATIONS : categorizes

    ORGANIZATIONS {
        int id PK
        string name
        string email UK
        string phone
        string password_hash
        string logo_url
        text description
        bool is_active
        timestamptz created_at
    }

    EVENTS {
        int id PK
        int organization_id FK
        string slug UK
        string name
        text description
        string category
        date event_date
        time start_time
        time end_time
        string venue
        string mode
        text organizer_details
        string contact_info
        string banner_url
        string logo_url
        string status
        bool registrations_open
        int max_capacity
        timestamptz reg_start_at
        timestamptz reg_end_at
    }

    LANDING_PAGES {
        int id PK
        int event_id FK
        string template_id
        string headline
        string subheadline
        jsonb highlights
        jsonb theme_config
        jsonb sections
    }

    FORM_FIELDS {
        int id PK
        int event_id FK
        string field_key
        string label
        string field_type
        bool is_required
        string placeholder
        jsonb options
        int order_index
    }

    TICKET_CATEGORIES {
        int id PK
        int event_id FK
        string name
        string description
        int quantity
        int registered_count
    }

    REGISTRATIONS {
        int id PK
        string registration_code UK
        int event_id FK
        int ticket_category_id FK
        string participant_name
        string participant_email
        string participant_phone
        jsonb form_responses
        timestamptz created_at
    }
```

---

## Local Setup Instructions

### Prerequisites
- Docker Desktop (for PostgreSQL) or a local PostgreSQL 16 instance
- Python 3.12+
- Node.js 20+ and npm

### 1. Configure Environment Variables
Copy `.env.example` to `.env` at the repository root and adjust values if needed (for example, add Mailtrap or Gmail SMTP credentials for live confirmation emails):

```bash
cp .env.example .env
```

All environment variables are documented in `.env.example`:
- `DATABASE_URL` (default points to Docker PostgreSQL on `localhost:5434`)
- `JWT_SECRET_KEY`, `JWT_ALGORITHM`, `ACCESS_TOKEN_EXPIRE_MINUTES`
- `CORS_ORIGINS`, `FRONTEND_URL`
- `UPLOAD_DIR`, `MAX_UPLOAD_SIZE_MB`
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `EMAIL_FROM`
- `VITE_API_BASE_URL`

### 2. Start PostgreSQL
```bash
docker compose up -d
```

### 3. Set Up & Run the Backend (FastAPI)
```bash
cd backend
python -m venv .venv
# Windows PowerShell:
.\.venv\Scripts\Activate.ps1
# macOS/Linux:
# source .venv/bin/activate

pip install -r requirements.txt
alembic upgrade head
python -m app.seed
uvicorn app.main:app --reload
```
The API runs on `http://localhost:8000` (OpenAPI docs at `http://localhost:8000/docs`).

### 4. Set Up & Run the Frontend (React + Vite)
In a new terminal from the repository root:
```bash
cd frontend
npm install
npm run dev
```
The frontend runs on `http://localhost:5173`.

### 5. Run Verification Checks
```bash
# Backend integration tests (runs against PostgreSQL and cleans up test rows)
cd backend
.\.venv\Scripts\pytest.exe -v

# Frontend production type-check & build
cd frontend
npm run build
```

---

## Test Credentials

After running `python -m app.seed`, sign in at `http://localhost:5173/login`:

- **Organization Email**: `demo@campustech.org`
- **Password**: `DemoPassword123!`
- **Seeded Public Event URL**: `http://localhost:5173/event/techfest-2027`

---

## Features Completed, Skipped & Known Issues

### Completed (Core Modules 1–9 + Module 11 UI/UX)
- **Module 1 — Organization Auth & Isolation**: Sign-up with logo upload, Argon2 password hashing, JWT login/logout, and strict server-side ownership checks (`403` on cross-org access).
- **Module 2 — Organization Dashboard**: Total events, active published events, total registrations, upcoming vs. past/cancelled lists, recent registrations feed, and quick event creation.
- **Module 3 — Event Creation**: Full details (`name`, `description`, `category`, `date`, `start_time`, `end_time`, `venue`, `online/offline`, `organizer_details`, `contact_info`), banner/logo uploads, and readable slug generation.
- **Module 4 — Landing Page Builder**: Custom headings, subheadline, highlights, hero banner & section image uploads, all 7 section types (`About`, `Schedule`, `Speakers`, `Sponsors`, `Venue`, `FAQs`, `Contact`), add/remove/hide/reorder (up/down), color/font/appearance customization, and live WYSIWYG preview.
- **Module 5 — Dynamic Registration Form Builder**: Quick-add presets + custom fields across all 9 required types (`short_text`, `long_text`, `email`, `phone`, `number`, `dropdown`, `radio`, `checkbox`, `date`), mandatory toggle, custom options, and dual client/server validation.
- **Module 6 — Ticket Categories & Capacity**: Multiple free ticket categories, per-category quantities, event-level `max_capacity`, registration start/end dates, live seat counts, and automatic cutoffs.
- **Module 7 — Publishing & Public Link**: Unique `/event/:slug` URLs accessible without login, publish/unpublish/close registration controls.
- **Module 8 — Participant Registration**: Concurrency-safe booking (`SELECT ... FOR UPDATE`), full answer persistence, unique `REG-...` code, confirmation page, and SMTP confirmation email with dev log fallback.
- **Module 9 — Event Management Dashboard**: Per-event stats, category breakdown, participant table with full response modal, search by name/email/phone/ID, filters by ticket category and date range, formula-safe CSV export, and edit/close/publish/cancel/delete actions.
- **Module 11 — UI/UX**: Responsive layouts across mobile, tablet, and desktop; loading, empty, and error states; step-by-step Event Studio.

### Intentionally Skipped (Deferred Bonus Scope)
Per assignment guidance (*"Finish the Core modules first; Bonus items earn extra credit"*), optional Bonus items were kept out of this initial Core release:
- Module 10 Platform Admin Panel
- Downloadable QR-code ticket PDF/PNG
- Multiple landing page layout templates & drag-and-drop reordering (Up/Down buttons implemented)
- Multiple event gallery images & promotional video link
- Form file-upload field & custom min/max range rules
- Registrations-over-time analytics chart

### Known Limitations
- Local file uploads are stored on local disk (`backend/uploads/`) rather than remote object storage; deploying to ephemeral containers without persistent disk requires swapping in an S3/Cloudinary `StorageProvider`.
- When `SMTP_HOST` is not configured, confirmation emails are logged to the backend console rather than delivered over the internet.

---

## Key Design Assumptions

1. **Free Events Only**: No payment gateway or pricing fields are included; all ticket tiers are free.
2. **Slug Collision Handling**: Event slugs are derived from the event name (e.g., `techfest-2027`); duplicate names automatically receive an incremental suffix (`techfest-2027-2`, `techfest-2027-3`, etc.).
3. **Cancel vs. Delete Semantics**: Cancelling an event marks `status = "cancelled"`, closes registrations immediately, and preserves participant records for reference/export; deleting an event permanently removes the event and its child records after explicit confirmation.
4. **Hybrid Searchable Registration Storage**: Full dynamic form answers (along with field label snapshots) are stored in `registrations.form_responses` (`JSONB`), while participant name, email, and phone are extracted into indexed columns to keep search and filtering fast.
5. **Active Events Metric**: "Active Published Events" on the organization dashboard counts published events whose `event_date >= today`.
6. **Timezones**: Registration windows (`reg_start_at`, `reg_end_at`) and creation timestamps are stored in UTC in PostgreSQL and formatted in the user's browser timezone on the frontend.
