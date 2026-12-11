# EventCraft — Event Management & Registration Platform

A full-stack, multi-tenant web application where organizations register, create events, build custom no-code event landing pages, configure dynamic registration forms and free ticket categories, publish public event links, collect participant registrations, and manage or export attendee records from an analytics dashboard.

## Demo Walkthrough

[![Watch the EventCraft Demo Walkthrough](https://img.youtube.com/vi/0F73r25fQ_M/hqdefault.jpg)](https://youtu.be/0F73r25fQ_M)

> **[Watch the full demo walkthrough on YouTube](https://youtu.be/0F73r25fQ_M)**

---

## Tech Stack & Architecture Rationale

- **Frontend — React 18 + TypeScript + Vite + Tailwind CSS + React Hook Form + Zod**
  - **Why React + TypeScript?** Strong static type checking (`tsc -b`) keeps landing page templates, section schemas, dynamic form configurations, and FastAPI responses aligned at compile time.
  - **Shared UI Components**: The exact same `LandingPageRenderer` and `DynamicFormFields` components power both the organizer live preview modals and the public `/event/:slug` experience, eliminating visual drift.
  - **Validation & Client Documents**: React Hook Form + Zod provide immediate field-level validation (`onBlur` feedback and strict character/format caps), while `jspdf` and `qrcode` generate styled A4 **Ticket QR PDFs** directly in the browser without adding PDF server load.
- **Backend — FastAPI (Python 3.12+) + Pydantic v2 + PyJWT + `pwdlib` (Argon2)**
  - **Why FastAPI + Dependency Injection?** Reusable FastAPI dependencies (`get_current_org`, `get_owned_event`) enforce multi-tenant isolation consistently on every authenticated route, verifying JWT revocation (`revoked_tokens` table) and server-side event ownership (`organization_id`) rather than trusting frontend filters.
  - **Dual Validation**: Pydantic v2 schemas paired with custom dynamic form validators verify every registration payload, file attachment, and landing page section server-side.
- **Database — PostgreSQL 16 + SQLAlchemy 2.0 + Alembic**
  - **Why PostgreSQL?** Event management is strongly relational (`organizations -> events -> landing_pages / form_fields / ticket_categories -> registrations`), and ticket capacity requires transactional concurrency safety (`SELECT ... FOR UPDATE`) so simultaneous public registrations never oversell seats or categories.
  - **Relational + `JSONB` Hybrid**: Structured entities and indexed columns live in relational tables for fast filtering and foreign-key integrity, while `landing_pages.sections`, `events.gallery_urls`, and `registrations.form_responses` use PostgreSQL `JSONB` for flexible no-code configuration and participant answer snapshots.
- **File Storage — Local Disk behind `StorageProvider`**
  - Public assets (organization logos, event banners/logos, gallery photos, section images) live under `backend/uploads/` (served via `/uploads`).
  - Sensitive participant form uploads (`file_upload` answers) are stored separately in `backend/private_uploads/` outside `/uploads` and streamed only to the authenticated owning organization via `/api/events/{event_id}/files/{file_ref}`.
  - Every upload passes extension, MIME type, file size (`<= 5 MB`), and file header magic-byte verification (`PNG`, `JPEG`, `WebP`, `PDF`), behind an abstract `StorageProvider` interface ready to swap for S3 or Cloudinary.
- **Email & Inline QR — Python `aiosmtplib` + `segno`**
  - Transactional HTML confirmation emails are dispatched asynchronously in FastAPI `BackgroundTasks` with an inline `segno`-generated Ticket QR PNG (`Content-ID`) and theme styling matching the event. When `SMTP_HOST` is omitted locally, a formatted text preview is safely logged to stdout so local testing works with zero external setup.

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
        jsonb gallery_urls
        string promo_video_url
        string status
        bool registrations_open
        int max_capacity
        timestamptz reg_start_at
        timestamptz reg_end_at
        timestamptz created_at
        timestamptz updated_at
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
        timestamptz updated_at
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

    REVOKED_TOKENS {
        string jti PK
        timestamptz expires_at
        timestamptz revoked_at
    }
```

---

## Local Setup Instructions

### Prerequisites
- **Docker Desktop** (for local PostgreSQL 16) or an accessible PostgreSQL 16 server
- **Python 3.12+**
- **Node.js 20+** and **npm**

### 1. Configure Environment Variables
Copy `.env.example` to `.env` at the repository root and update secrets/SMTP settings as needed:

```bash
cp .env.example .env
```

All supported environment variables are documented in [.env.example](.env.example):
- **Database**: `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `DATABASE_URL` (defaults to Docker PostgreSQL on `localhost:5434`)
- **Auth**: `JWT_SECRET_KEY`, `JWT_ALGORITHM`, `ACCESS_TOKEN_EXPIRE_MINUTES`
- **CORS / App URL**: `CORS_ORIGINS`, `FRONTEND_URL`
- **Storage**: `UPLOAD_DIR`, `PRIVATE_UPLOAD_DIR`, `MAX_UPLOAD_SIZE_MB`
- **SMTP Email**: `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `EMAIL_FROM` (leave `SMTP_HOST` empty in local dev for stdout preview logging, or configure Brevo / Mailtrap / Gmail SMTP credentials with a verified sender address)
- **Frontend**: `VITE_API_BASE_URL`

### 2. Start PostgreSQL
From the repository root:

```bash
docker compose up -d
```

### 3. Set Up & Start the Backend (FastAPI)
```bash
cd backend
python -m venv .venv

# Windows PowerShell:
.\.venv\Scripts\Activate.ps1
# macOS / Linux:
# source .venv/bin/activate

pip install -r requirements.txt
alembic upgrade head
python -m app.seed
uvicorn app.main:app --reload
```

- API Base URL: `http://localhost:8000`
- Health Check: `http://localhost:8000/api/health`
- Interactive OpenAPI Docs: `http://localhost:8000/docs`

### 4. Set Up & Start the Frontend (React + Vite)
In a separate terminal from the repository root:

```bash
cd frontend
npm install
npm run dev
```

- Frontend App URL: `http://localhost:5173`

### 5. Run Verification Checks
```bash
# Backend integration tests (runs against PostgreSQL and cleans up test rows)
cd backend
.\.venv\Scripts\pytest.exe -v

# Frontend TypeScript check + production bundle build
cd frontend
npm run build
```

---

## Deploying to Render

This repository includes a Render Blueprint ([render.yaml](render.yaml)) that provisions:
1. **`eventcraft-db`** — Managed PostgreSQL database
2. **`eventcraft-api`** — FastAPI web service (`backend/`) running `alembic upgrade head`, optional idempotent demo seeding (`AUTO_SEED_DEMO=true`), and `uvicorn`
3. **`eventcraft-web`** — Vite static site (`frontend/dist`) with SPA rewrite rules (`/* -> /index.html`) and `VITE_API_BASE_URL` automatically wired to `eventcraft-api`

### Blueprint Deploy Steps
1. Push this repository to GitHub and in the Render Dashboard choose **New -> Blueprint**, then select the repo.
2. During Blueprint setup (or right after the first deploy), set the following environment variables on **`eventcraft-api`**:
   - `CORS_ORIGINS`: Your deployed frontend URL (e.g. `https://eventcraft-web.onrender.com`)
   - `FRONTEND_URL`: Your deployed frontend URL (e.g. `https://eventcraft-web.onrender.com`)
   - *(Optional for live emails)* `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, and verified `EMAIL_FROM`
3. Note on Render Free instances: local disk storage (`backend/uploads/` and `backend/private_uploads/`) is ephemeral across restarts/redeploys unless a Render Persistent Disk or a cloud `StorageProvider` (S3/Cloudinary) is attached.

---

## Test Credentials

After running `python -m app.seed`, sign in at `http://localhost:5173/login`:

- **Organization Name**: `Campus Tech Collective`
- **Organization Email**: `demo@campustech.org`
- **Password**: `DemoPassword123!`
- **Seeded Public Event URL**: `http://localhost:5173/event/techfest-2027` (plus past sample event `Web Architecture Bootcamp` under the Past & Cancelled dashboard tab)
- **Platform Admin Account**: *Not applicable — Module 10 (Platform Admin Panel) was intentionally skipped, so no admin role or credentials exist.*

---

## Features Completed, Skipped & Known Issues

### Completed Core Modules (Modules 1–9 & 11)
- **Module 1 — Organization Auth & Multi-Tenant Isolation**: Organization registration (name, email, phone, password, optional logo upload, description) with Argon2 hashing, JWT login/logout with server-side `revoked_tokens` invalidation, and strict server-side ownership checks (`401`/`403`) ensuring zero unauthenticated or cross-organization access to events, participant lists, or private uploads.
- **Module 2 — Organization Dashboard**: KPI cards (`Total Events`, `Active Published`, `Registrations`, `Seat Fill Rate`), `Upcoming` vs. `Past & Cancelled` tabs, search & status filter, event cards with fill progress bars and `Public Page` / `Builder` / `Stats` actions, plus a `Recent Registrations` feed.
- **Module 3 — Event Creation & Studio Flow**: Step-by-step Event Studio (`1. Details & Media` -> `2. Tickets & Capacity` -> `3. Registration Form` -> `4. Event Public Page` -> `5. Preview & Publish`) with client (`onBlur` + live re-validation + `maxLength` guards) and server Pydantic validation, image uploads, and readable auto-generated slugs.
- **Module 4 — No-Code Landing Page Builder**: Custom headline, subheadline, highlights badge list, hero banner, all 7 structured section types (`about`, `schedule`, `speakers`, `sponsors`, `venue`, `faqs`, `contact`) with section-level image uploads and strict input bounds, enable/disable toggles, primary/accent/background colors, font family & appearance controls, and a responsive Desktop / Tablet / Mobile preview modal.
- **Module 5 — Dynamic Registration Form Builder**: Quick-add presets plus custom questions supporting `short_text`, `long_text`, `email`, `phone`, `number`, `dropdown`, `radio`, `checkbox`, `date`, and `file_upload` (`PDF` / image up to 5 MB), mandatory toggles, custom options, auto-scroll to newly added fields, and a live Form Preview modal.
- **Module 6 — Ticket Categories & Capacity Rules**: Multiple free ticket categories (e.g., General, Student Pass, VIP), automatic seat sync when only one category exists, multi-tier sum bounded by `max_capacity`, registration open/close window validation (cannot open in past; must end on/before event start), live remaining counts, and automatic registration closures when capacity fills, registration closes, event starts, or host closes/cancels/unpublishes/deletes the event.
- **Module 7 — Event Publishing & Public Pages**: Clean `/event/:slug` public pages accessible without login, publish/unpublish/close/reopen/cancel lifecycle controls, and responsive event showcase layout with modal registration dialog.
- **Module 8 — Participant Registration, Confirmation & Email**: Row-locked atomic registration (`SELECT ... FOR UPDATE`), per-event duplicate email and phone guard (`409 Conflict`), unique `REG-...` confirmation ID, celebratory one-time confirmation page, and transactional Brevo / SMTP confirmation emails with stdout fallback when `SMTP_HOST` is blank.
- **Module 9 — Event Management & Export (`Stats`)**: Per-event KPIs, category capacity breakdown, searchable & filterable participant table (by name, email, phone, registration ID, ticket category, and date range), full response detail modal with authenticated private attachment downloads, and CSV export with spreadsheet formula-injection sanitization.
- **Module 11 — Sitewide UI/UX & Responsiveness**: Responsive navigation, auto-dismissing dismissible status banners, loading skeletons, empty states, clear inline validation errors, and clean desktop/tablet/mobile layouts.

### Completed Bonus Features
- **3 Distinct Landing Page Templates**: Visual wireframe selector in the builder and responsive public layouts for `classic` (Conference Showcase), `spotlight` (Festival Spotlight), and `editorial` (Editorial Dossier).
- **Drag-and-Drop Section Reordering**: Drag-and-drop handles in the Landing Page Builder alongside Up/Down controls.
- **Multiple Event Gallery Images & Promotional Video Link**: Upload and curate up to 12 event gallery images with public lightbox browsing, plus an optional promotional video link (YouTube, Vimeo, direct MP4, or styled external video card).
- **Private Participant File Upload Field (`file_upload`)**: Optional form field accepting strictly PDF or image files (`<= 5 MB`) verified via magic bytes, stored outside public `/uploads`, and accessible only to the owning organization via `/api/events/{event_id}/files/{file_ref}`.
- **Downloadable QR-Code Ticket PDF & Inline Email QR**: One-time registration confirmation screen lets attendees download an A4 PDF pass containing a scannable Ticket QR code (`jspdf` + `qrcode`), while confirmation emails embed an inline `segno` QR PNG (`Content-ID`) with no reusable confirmation link.
- **Registrations-Over-Time Analytics Chart**: Interactive Line/Bar chart on the organization dashboard with `7D`, `14D`, and `30D` ranges and hover/tap daily breakdowns.

### Features Skipped / Not Built
- **Module 10 — Platform Admin Panel**: Intentionally skipped so core multi-tenant organizer/visitor reliability and requested high-value bonus workflows remain solid and well-tested. There is no platform-wide admin login, event moderation console, or cross-organization analytics view.
- **Custom Per-Field Min/Max Validation Rules UI**: Form builders enforce sensible fixed platform limits by field type (short/long text length caps, finite numbers, 7–15 digit phone format, strict 5 MB PDF/image cap) rather than a custom per-question regex or min/max rule editor.

### Known Issues & Limitations
- **Local Disk Storage**: Uploaded media (`backend/uploads/`) and private form files (`backend/private_uploads/`) live on the local filesystem rather than cloud object storage. Deploying to ephemeral containers without a persistent disk volume requires implementing a cloud `StorageProvider` (e.g., S3 or Cloudinary).
- **SMTP Relay Sender Requirements**: Providers such as Brevo require `EMAIL_FROM` to be a verified sender address (using `.local` defaults or unauthenticated freemail domains can trigger spam/DMARC warnings or relay rejection). When `SMTP_HOST` is omitted, emails are logged to stdout rather than sent externally.
- **Ephemeral Confirmation Receipt URL**: Because the confirmation view displays participant contact details without requiring participant authentication, revisiting or refreshing `/event/:slug/confirmation/:registrationCode` directly does not re-fetch participant PII from the API; attendees rely on the instant **Download Ticket QR** PDF button and confirmation email.

---

## Assumptions Made

1. **Free Events Only**: No payment gateway, currency, or ticket pricing fields are modeled; every ticket category is free.
2. **Slug Collision Handling**: Event slugs are generated cleanly from the event title (e.g., `techfest-2027`), with numeric suffixes (`-2`, `-3`, ...) appended automatically if a slug already exists.
3. **Cancel vs. Delete Semantics**: Cancelling an event transitions `status` to `"cancelled"`, immediately closes registrations, and preserves registered attendee records for review and CSV export. Deleting an event requires confirmation and permanently cascades event records and associated private participant attachments.
4. **Hybrid Searchable Storage**: Full form answers and field-label snapshots live in `registrations.form_responses` (`JSONB`) so future form edits never corrupt historical submissions, while `participant_name`, `participant_email`, and `participant_phone` are promoted to indexed columns for fast search and duplicate prevention.
5. **Single-Event Duplicate Guard**: Each email address and normalized phone number may register at most once per event (`409 Conflict` on repeat registration).
6. **Single-Category Capacity Sync**: When an event defines only one free ticket category, that category's seat quota stays synced to event `max_capacity`; with multiple categories, their combined quantities cannot exceed `max_capacity`.
7. **Privacy-First Confirmation & File Access**: The public confirmation GET route is disabled so unauthenticated URL guessing cannot expose attendee PII. Confirmation data is held briefly in router navigation state (immediately scrubbed from browser `history.state`), and uploaded registration documents remain private to the owning organization.
8. **Active Events Metric & Timezones**: Dashboard "Active Published" counts published events whose `event_date >= today`. Registration windows (`reg_start_at`, `reg_end_at`) and creation timestamps are stored in UTC in PostgreSQL and formatted in the visitor/organizer's browser timezone on the frontend.
