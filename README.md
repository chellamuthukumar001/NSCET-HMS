<div align="center">
  <img src="frontend/public/nscet-logo.png" alt="Nadar Saraswathi College of Engineering & Technology Logo" width="115" />
  <h1>NSCET Integrated Hostel Management System</h1>
  <p>
    <strong>Nadar Saraswathi College of Engineering &amp; Technology · Vadapudupatti, Annanji (PO), Theni – 625531</strong>
  </p>
  <p>
    A centralized, role-based web platform digitizing student admissions, live bed mapping, 2-session attendance, fee receipts &amp; concessions, leave &amp; visitor gates, SLA complaints, mess billing, and institutional analytics.
  </p>

  <p>
    <img src="https://img.shields.io/badge/Frontend-React%2019%20%2B%20Vite%208-2563eb?style=for-the-badge&logo=react&logoColor=white" alt="React 19" />
    <img src="https://img.shields.io/badge/Styling-Tailwind%20CSS%204-0284c7?style=for-the-badge&logo=tailwindcss&logoColor=white" alt="Tailwind CSS 4" />
    <img src="https://img.shields.io/badge/Backend-Express%205%20%2B%20Node.js-164b9a?style=for-the-badge&logo=express&logoColor=white" alt="Express 5" />
    <img src="https://img.shields.io/badge/Database-MySQL%208-0f766e?style=for-the-badge&logo=mysql&logoColor=white" alt="MySQL 8" />
  </p>

  <p>
    <a href="#-quick-start">Quick Start</a> •
    <a href="#-interactive-feature-explorer">Features</a> •
    <a href="#-architecture">Architecture</a> •
    <a href="#-nscet-fee-structure-2026-27">Fee Structure</a> •
    <a href="#-user-roles--rbac">User Roles</a> •
    <a href="#-interactive-api-reference">API Reference</a> •
    <a href="#-verification--testing">Testing</a>
  </p>
</div>

---

## Campus UI & Highlights

- **Split Atmospheric Login & Campus Branding**: Featuring NSCET aerial campus photography (`frontend/public/nscet-campus.jpg`) and official crest (`frontend/public/nscet-logo.png`) in a blue glass-accented sign-in experience.
- **Glassmorphic Workspace & Sidebar**: Deep-blue frosted sidebar (`w-64` / collapsible rail `76px`), `Ctrl+K` Quick Jump palette, inline navigation filter, and layered frosted cards over an NSCET watermarked blueprint canvas.
- **Student & Admin Profile Photos**: Students can upload, update, or remove their own JPG/PNG profile photograph directly from **My Profile**, synced across their header avatar, Student 360 profile, attendance roster, and live bed map.
- **Proposal-Aligned Operations**: Implements all proposal roles, term-wise fee calculations, PDF fee receipts, scholarship/concession approval workflow, absence alerts, parent channel logging, monthly/semester reports, and consolidated **Management** & **Accounts** dashboards.

---

## Interactive Feature Explorer

<details open>
<summary><b>1. Student Registration, Photos &amp; Hostel Admission</b></summary>

- **Dual Institution Wings**: Supports **NSCET College** (Department, Year, Semester, Section, Batch, Quota, CGPA, Faculty Advisor) and **NS-CBSE School** (Class 6–12, Section, School Admission No., Local Guardian, Health & Allergy profile).
- **Profile Photograph Upload**: Self-service photo upload/removal from **My Profile** (`POST/DELETE /api/students/:id/photo`, JPG/PNG up to 2 MB with magic-byte inspection).
- **Document Workflow**: Multipart upload (`id_proof`, `admission_letter`, `address_proof`, `photo`, `medical_certificate`, `income_certificate`) → verification → advisory eligibility checks → warden approval → auto fee assignment → bed allocation → admission confirmation.
- **Admission History**: Chronological application & transfer history stored per student.

</details>

<details>
<summary><b>2. Live Bed Availability, Hostels &amp; Allocation Engine</b></summary>

- **Visual Floor Grid & Bed Directory**: Switch between visual `Hostel → Floor → Room → Bed` cards and a flat searchable bed matrix with KPI summary cards and clickable status filter pills (`Available`, `Occupied`, `Reserved`, `Maintenance`, `Blocked`).
- **Room & Bed Drawer**: Per-room occupancy bar, inline **Assign Student** modal for waiting admissions, **Transfer bed** shortcut, **`Reserve` / `Maintenance` / `Block` / `Release`** bed lifecycle controls, and per-bed allocation history (`GET /api/beds/:id/history`).
- **Strict Concurrency & Integrity**: MySQL row-level locking (`FOR UPDATE`) and generated-column unique keys guarantee **one student per bed**, **one active bed per student**, and occupancy never exceeding capacity.

</details>

<details>
<summary><b>3. Two-Session Attendance, Absence Alerts &amp; Exception Center</b></summary>

- **Daily Roll-Call & Morning/Evening Sessions**: Configurable session cutoff times and late-entry tracking; approved leaves auto-convert into leave statuses.
- **Automated Absence Alerts**: When enabled in **Operational Policies**, marking a resident absent dispatches alerts to the student and linked parent accounts via their configured channel (`in_app`, `sms`, or `email` log).
- **Exception Center**: Flags un-marked rooms, repeated absences, low monthly attendance, and overdue leave returns with investigate/resolve tracking.

</details>

<details>
<summary><b>4. Hostel Fee Management, Concessions &amp; Official PDF Receipts</b></summary>

- **Annual, Term I, Term I Renewal &amp; Term II Billing**: Computes exact NSCET payables (new admissions include one-time Application & Caution Deposit; odd-semester renewals exclude one-time charges; even semester bills Term II components).
- **Student-Wise &amp; Batch Assignment**: Assign V2 or legacy structures to all matching residents or specific picked students.
- **PDF Receipts &amp; Ledger**: Instant official receipt PDF download (`GET /api/payments/:id/receipt`) generated via `pdfkit`, plus overpayment and duplicate transaction ID protection.
- **Concession Approval Queue**: Submit scholarship, merit, financial-aid, or waiver adjustments for institutional approval (`PATCH /api/fees/concessions/:id/approve|reject`).

</details>

<details>
<summary><b>5. Leave, Visitors, Complaints, Mess Billing &amp; Reporting</b></summary>

- **Leave &amp; Gate Tracking**: Online leave application with expected-return timestamp, warden approval/rejection, gate departure/return logging, and overdue return alerts.
- **Visitor Register &amp; Security Desk**: Visitor check-in/out with ID proof, visiting hours enforcement with remarked override, and live inside-campus presence board.
- **Complaints &amp; Maintenance**: Categories include `electrical`, `plumbing`, `sanitation`, `room`, `cleaning`, `internet`, `furniture`, `food`, and `security`, with photo proof uploads, keyword category/priority suggestion, SLA tracking, escalation, and resolution remarks.
- **Mess Billing &amp; NSCET Food Price List**: View & manage official Food Price List rates (effective `2026-07-11`), weekly mess menus, and monthly mess billing PDFs.
- **Reports &amp; Dashboards**: Consolidated **Management Overview**, **Accounts Desk**, and exportable **CSV / Excel / PDF** reports (`daily-status`, `occupancy`, `attendance`, `monthly-collections`, `semester-collections`, `fees`, `payments`, `leaves`, `complaints`, `pending-complaints`, `visitors`, `exits`).

</details>

---

## Architecture

```mermaid
flowchart LR
  UI["React 19 + Vite 8 + Tailwind CSS 4<br/>(Glassmorphic RBAC Portals)"] -->|/api & /uploads proxy| API["Node.js + Express 5 REST API<br/>(JWT + Zod + Multer + PDFKit + ExcelJS)"]
  API --> DB[("MySQL 8 Database<br/>Transactions, Check Constraints & Triggers")]
  JOBS["Background Scheduler<br/>(SLA, Overdue Leave, Fee Alerts, Exceptions)"] --> DB
  API --> UPLOADS["Local Persistent Storage<br/>(backend/uploads)"]
```

### Admission to Bed Allocation Workflow

```mermaid
flowchart LR
  S["Submitted + Docs"] --> DV["Documents Verified"] --> EL["Eligibility Checked"] --> AP["Approved"] --> FA["Fee Auto-Assigned"] --> AL["Bed Allocated (TX Lock)"] --> CF["Confirmed Resident"]
```

<details>
<summary><b>Project Directory Layout</b></summary>

```text
Hostel/
├── backend/
│   ├── db/
│   │   ├── schema.sql                # Core schema, FKs, CHECKs & unique constraints
│   │   ├── triggers.sql              # Immutable audit_logs & payments triggers
│   │   ├── migrate.js                # Incremental migration runner (001–012)
│   │   └── migrations/               # Forward & rollback SQL migrations (001–012)
│   ├── src/
│   │   ├── app.js / server.js        # Express app, /uploads static & scheduled jobs
│   │   ├── config/                   # db pool, env, permissions.js (RBAC matrix)
│   │   ├── middleware/               # auth.js, validate.js, upload.js, error.js
│   │   ├── modules/                  # Domain routes & services per module
│   │   ├── services/                 # audit, notify (+ parent comms), settings
│   │   └── utils/                    # list, scope, respond, helpers, AppError
│   └── tests/                        # run_all_tests.js (Steps 1–11 verification)
└── frontend/
    ├── public/                       # nscet-logo.png, nscet-campus.jpg
    └── src/
        ├── components/               # Glass UI primitives, FeeLedger, Charts
        ├── context/                  # AuthContext
        ├── features/                 # Feature-scoped pages across 9 user roles
        ├── layouts/                  # AuthLayout (split login), AppLayout (glass sidebar)
        └── routes/                   # navigation.js, ProtectedRoute.jsx
```

</details>

---

## NSCET Fee Structure (2026-27)

Seeded via migration `012_nscet_fee_format_and_food_rates.sql` to match the official **NSCET Boys Hostel Fee Structure (2026-27)** & **Food Price List (Effective 11.07.2026)**:

| Category Tier (3-Sharing) | App Fee (One-Time) | Caution Deposit (One-Time) | Term I (Odd Sem) | Term II (Even Sem) | Annual Grand Total |
|---|---:|---:|---:|---:|---:|
| **Budget Category** (Ordinary Room) | ₹300 | ₹2,500 | ₹36,800 | ₹33,000 | **₹69,800** |
| **Elite Category** (Non-AC Attached Toilet) | ₹300 | ₹5,000 | ₹47,300 | ₹41,000 | **₹88,300** |
| **Premium Category** (AC Attached Toilet) | ₹300 | ₹10,000 | ₹72,300 | ₹60,000 | **₹1,32,300** |

> *Note: Application Fee (₹300) and Caution Deposit are remitted at admission time only. Odd-semester renewals automatically exclude one-time admission & caution charges.*

<details>
<summary><b>Daily Tariff &amp; Food Price List (Effective 11.07.2026)</b></summary>

| Section | Item | Existing | Revised | Unit |
|---|---|---:|---:|---|
| Boys Hostel Food Price List | Tea / Coffee / Vadai | ₹10 / ₹12 / ₹8 | ₹10 / ₹12 / ₹8 | per cup / pc |
| Boys Hostel Food Price List | Morning Tiffin / Night Dinner | ₹40 | **₹50** | per meal |
| Boys Hostel Food Price List | Veg. Lunch | ₹60 | ₹60 | per meal |
| Boys Hostel Food Price List | Non-Veg Lunch (Chicken / Mutton) | ₹100 / ₹120 | **₹120 / ₹150** | per meal |
| Monthly & Daily Tariff | Staff & Students Monthly Lunch | ₹1,200 | **₹1,500** | per month |
| Monthly & Daily Tariff | Room, Food & Accommodation | ₹300 | ₹300 | per day |
| Monthly & Daily Tariff | Room Accommodation Only | ₹150 | ₹150 | per day |

</details>

---

## User Roles & RBAC

Defined in [backend/src/config/permissions.js](backend/src/config/permissions.js) and synced to MySQL (`roles`, `permissions`, `role_permissions`):

| Role | Scope | Core Responsibilities |
|---|---|---|
| **Super Administrator** (`super_admin`) | Institutional | System configuration, user/role management, policies, full operations & audit logs |
| **Hostel Administrator** (`hostel_admin`) | Institutional | Admissions, room/bed operations, concession approvals, departments & reports |
| **Hostel Warden** (`warden`) | Assigned Hostels | Daily/session attendance, Exception Center, leave approvals, complaints & maintenance |
| **Accounts Personnel** (`accounts`) | Institutional | Fee structures, student fee assignments, payment receipts & collection reports |
| **Hostel Staff** (`staff`) | Assigned Hostels | Assigned maintenance/complaints, attendance assistance, visitor & gate returns |
| **Security Staff** (`security`) | Assigned Hostels | Security Desk, visitor check-in/out & leave gate departures/returns |
| **Management** (`management`) | Institutional (Read-Only) | Consolidated Management Dashboard, occupancy, strength & financial analytics |
| **Student** (`student`) | Self | My Profile + Photo upload, room/attendance/fees view, complaints, leave & visitor passes |
| **Parent / Guardian** (`parent`) | Linked Ward(s) | Read-only child dashboard, live attendance/fee/leave status & parent notifications |

<details>
<summary><b>Development Demo Accounts (Quick Sign-In)</b></summary>

> In development mode (`npm run dev`), clicking **or quick sign in with role** on the login page pre-fills these demo credentials:

| Role | Email | Password |
|---|---|---|
| Super Admin | `admin@demo.college.edu` | `Admin@123` |
| Hostel Admin | `hostel.admin@demo.college.edu` | `HostelAdmin@123` |
| Hostel Warden | `warden.boys@demo.college.edu` | `Warden@123` |
| Accounts | `accounts@demo.college.edu` | `Accounts@123` |
| Hostel Staff | `electrician@demo.college.edu` | `Staff@123` |
| Security Staff | `security.boys@demo.college.edu` | `Security@123` |
| Management | `management@demo.college.edu` | `Management@123` |
| Student | `arun.104001@demo.college.edu` | `Student@123` |
| Parent | `parent.711123104001@demo.college.edu` | `Parent@123` |

</details>

---

## Quick Start

**Prerequisites:** Node.js 20+ and MySQL 8.0+ running locally.

```bash
# 1. Backend API
cd backend
npm install
cp .env.example .env           # configure DB_HOST, DB_USER, DB_PASSWORD, DB_NAME, JWT_SECRET
npm run db:migrate             # apply incremental schema, seed data & role/permission updates (001–012)
npm run dev                    # API listening on http://localhost:5000

# 2. Frontend App (new terminal)
cd frontend
npm install
npm run dev                    # Vite dev server on http://localhost:5173 (proxies /api & /uploads)
```

<details>
<summary><b>Environment Variables Reference</b></summary>

**`backend/.env`**
- `NODE_ENV` (`development` | `production`)
- `PORT` (`5000`)
- `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`
- `JWT_SECRET`, `JWT_EXPIRES_IN` (`8h`)
- `CORS_ORIGIN`, `FRONTEND_URL` (`http://localhost:5173`)
- `UPLOAD_DIR` (`uploads`), `MAX_UPLOAD_MB` (`2`)
- `JOBS_ENABLED` (`true`), `JOBS_INTERVAL_MINUTES` (`10`)

</details>

---

## Interactive API Reference

All routes are mounted under `/api`. Authenticated requests pass `Authorization: Bearer <token>`.

<details>
<summary><b>Auth &amp; Users</b></summary>

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/auth/login` · `/auth/logout` | Sign in (returns `token`, `user` incl. `photoUrl`) / revoke tokens |
| `GET` | `/auth/me` | Current identity, role, permissions & student photo |
| `POST` | `/auth/forgot-password` · `/reset-password` · `/change-password` | Password lifecycle endpoints |
| `GET/POST/PUT` | `/users`, `/users/:id`, `/users/:id/status` | Staff/role administration (`9` roles) & hostel scoping |

</details>

<details>
<summary><b>Hostels, Floors, Rooms &amp; Beds</b></summary>

| Method | Endpoint | Description |
|---|---|---|
| `GET/POST/PUT` | `/hostels`, `/hostels/:id`, `/hostels/:id/floors` | Hostel blocks, floors, staff & health scores |
| `GET/POST/PUT` | `/rooms`, `/rooms/available`, `/rooms/:id` | Room inventory, amenities & auto-created beds |
| `PATCH` | `/rooms/:id/status` | Switch room status (`active`, `maintenance`, `blocked`, `inactive`) |
| `GET` | `/beds/available` | Free beds filterable by hostel, gender, room type & category |
| `GET` | `/beds/map` | Full hierarchy with `search`, `roomCategory`, `bedStatus`, per-floor & hostel summaries |
| `GET` | `/beds/:id/history` | Allocation history for a specific bed |
| `PATCH` | `/beds/:id/status` | Set bed status (`available`, `reserved`, `maintenance`, `blocked`) |

</details>

<details>
<summary><b>Students, Admissions, Allocations &amp; Exits</b></summary>

| Method | Endpoint | Description |
|---|---|---|
| `GET/POST/PUT` | `/students`, `/students/me`, `/students/:id` | Student 360 records, NSCET & NS-CBSE profiles |
| `POST/DELETE` | `/students/:id/photo` | Upload / remove student profile photo (students & admins) |
| `PUT` | `/students/me/profile` | Student self-service contact, guardian & medical updates |
| `POST/GET/PATCH` | `/applications`, `/applications/:id/...` | Application submission, doc verification, eligibility & approval |
| `POST/GET` | `/allocations`, `/allocations/suggest`, `/allocations/pending` | Transactional bed assignment, ranking, transfer & vacate |
| `POST/GET/PATCH` | `/exits`, `/exits/:id/inspect\|clear\|reject\|cancel` | Clearance workflow & PDF settlement statement |

</details>

<details>
<summary><b>Attendance, Leave, Complaints, Visitors &amp; Mess</b></summary>

| Method | Endpoint | Description |
|---|---|---|
| `GET/POST` | `/attendance/roster`, `/attendance`, `/attendance/exceptions` | Daily attendance, absence alerts & exception tracking |
| `GET/POST` | `/attendance/sessions/...` | 2-session (Morning & Evening) rosters & day/month/block reports |
| `POST/GET/PATCH` | `/leaves`, `/leaves/:id/approve\|reject\|depart\|return` | Leave lifecycle with expected-return & overdue tracking |
| `POST/GET/PATCH` | `/complaints`, `/complaints/:id/assign\|status`, `/maintenance` | Categorized tickets (`electrical`, `plumbing`, `sanitation`, `room`, etc.) & SLA |
| `POST/GET` | `/visitors`, `/visitors/:id/check-in\|check-out` | Visitor entry/exit, overstay detection & security desk |
| `GET/PUT/POST` | `/mess/menu/...`, `/mess/price-list`, `/mess/billing` | Menus, NSCET food tariff table & mess billing PDFs |

</details>

<details>
<summary><b>Fees, Concessions, Receipts, Dashboards &amp; Reports</b></summary>

| Method | Endpoint | Description |
|---|---|---|
| `GET/POST/PUT` | `/fees/structures`, `/fees/structures-v2` | Legacy & NSCET Term I / Term II fee structure definitions |
| `POST/GET` | `/fees/assign`, `/fees`, `/fees/alerts`, `/fees/ledger/:studentId` | Student-wise assignment, ledger & overdue alerts |
| `POST/GET/PATCH` | `/fees/:id/concessions`, `/fees/concessions`, `/fees/concessions/:id/approve\|reject` | Scholarship/concession approval workflow |
| `POST/GET` | `/payments`, `/payments/:id/receipt` | Immutable payments & official Fee Payment Receipt PDF download |
| `GET` | `/dashboard/command\|management\|accounts\|student\|security\|staff` | Role-tailored dashboards |
| `GET` | `/reports/daily-status`, `/reports/:type?format=json\|csv\|xlsx\|pdf` | Exportable operational, collection & pending complaint reports |
| `GET/PUT` | `/settings`, `/notifications`, `/notifications/parent-communications`, `/audit` | Policies, parent communication logs & audit trail |

</details>

---

## Verification & Testing

Run the full live MySQL integration verification suite (`Steps 1–11`) and frontend quality checks:

```bash
# 1. Run backend 11-step regression & proposal feature suite
node backend/tests/run_all_tests.js

# 2. Lint and production-build the frontend
cd frontend
npm run lint
npm run build
```

All 11 verification modules pass against the migrated MySQL schema:
- Admission Quota, CGPA & Photos
- Student Types (`NSCET` & `NS-CBSE`)
- Blocks, Ground Floor Rooms & Fee Structure V2
- Layered Admission Flow & Auto Fee Assignment
- Student Dashboard, Mess Menu, Leave/OD & Visitors
- 2-Session Attendance (Morning & Evening)
- Mess Billing (Student & Staff) with PDF
- Maintenance & Complaints with Image Proof
- Exit / Vacate Workflow with Settlement Statement PDF
- Guest Room Allocation (Zero Fee Guaranteed)
- Proposal Roles, Receipt PDFs, Concessions, Sanitation/Room Complaints & Reports
