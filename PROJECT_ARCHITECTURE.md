# System Architecture & Project Directory Structure — Hospital Management System (HMS)

**Document Version:** 1.0  
**Phase:** Phase 01 — Requirement Analysis and Project Inspection

---

## 1. High-Level Architectural Overview

This Hospital Management System implements the 4-tier architecture defined in `Hospital_system.pdf` §5, modernized into an enterprise-grade, type-safe **MERN (MongoDB Atlas, Express.js, React, Node.js)** platform with strict TypeScript across both client and server.

```mermaid
flowchart TB
    subgraph Presentation["1. Presentation Layer (React + Vite + TypeScript + Tailwind CSS)"]
        UI["Role-Based Dashboards & 23 Module Screens"]
        RQ["TanStack Query (Server State & Caching)"]
        RHF["React Hook Form + Zod Validation"]
        AX["Axios API Client (Silent Refresh & CSRF Header)"]
        UI --> RQ
        UI --> RHF
        RQ --> AX
    end

    subgraph Application["2. Application / API Layer (Node.js + Express + TypeScript)"]
        SEC["Helmet, CORS, Rate Limiter, NoSQL Sanitizer, Request ID"]
        RTR["Versioned REST Router (/api/v1/*) + Swagger/OpenAPI"]
        AUTH["JWT Auth Middleware + RBAC Permission Guard"]
        VAL["Zod Request Validation Middleware"]
        CTRL["Thin HTTP Controllers"]
        ERR["Centralized Error Handler & Standard Response Envelope"]
        SEC --> RTR --> AUTH --> VAL --> CTRL --> ERR
    end

    subgraph Business["3. Business Logic Layer"]
        SVC["Domain Services (SOLID, Transaction Orchestration, Object-Level Auth)"]
        AUD["Audit Logging Service (Append-Only, PHI-Redacted)"]
        NOTIF["Notification Service (In-App + Pluggable Email/SMS Adapters)"]
        STOR["Document Storage Adapter (S3-Compatible / Local Private Disk)"]
        JOBS["Scheduled Jobs (Expiry Alerts, Low Stock Alerts, Token Cleanup)"]
        SVC --> AUD
        SVC --> NOTIF
        SVC --> STOR
    end

    subgraph Database["4. Database & External Infrastructure Layer"]
        REPO["Repositories & Mongoose ODM Models (27+ Collections)"]
        ATLAS[("MongoDB Atlas Cluster (Indexes, Aggregations, ACID Transactions)")]
        OBJ[("External Encrypted File Storage (S3 / Private Volume)")]
        REPO --> ATLAS
        STOR --> OBJ
    end

    AX -- "HTTPS / REST JSON + HTTP-Only Cookies" --> SEC
    CTRL --> SVC
    SVC --> REPO
    JOBS --> SVC
```

---

## 2. Backend Request Lifecycle

Every API request follows a deterministic, auditable pipeline with strict separation of concerns—business logic is never embedded inside Express route handlers:

```text
HTTP Request
  │
  ├─► 1. Global Security & Telemetry Middlewares
  │       • Request Correlation ID (X-Request-Id)
  │       • Helmet Security Headers & Strict CORS
  │       • Rate Limiting (Global + Stricter Auth Limiter)
  │       • Cookie Parser & JSON Body Parser (size-capped)
  │       • NoSQL Injection Key Sanitizer & Request Logger (PHI-redacted)
  │
  ├─► 2. Versioned Route Matching (/api/v1/<module>)
  │
  ├─► 3. Authentication Middleware (authenticate)
  │       • Verifies Bearer JWT Access Token (signature, expiry, issuer)
  │       • Confirms user exists, is Active, and session/tokenVersion matches
  │       • Attaches req.user { userId, role, permissions, departmentId }
  │
  ├─► 4. Authorization Middleware (authorizePermission / authorizeRole)
  │       • Checks required granular permission (e.g., "emr:create")
  │       • Rejects unauthorized requests with HTTP 403 Forbidden
  │
  ├─► 5. Input Validation Middleware (validateRequest)
  │       • Parses & coerces req.body, req.query, req.params with Zod
  │       • Strips unknown fields; returns structured HTTP 422 on failure
  │
  ├─► 6. Thin Controller
  │       • Extracts typed inputs & req.user context
  │       • Invokes Domain Service; formats standardized JSON envelope
  │
  ├─► 7. Domain Service (Business Logic Layer)
  │       • Enforces Object-Level Authorization (e.g., Doctor owns/assigned patient)
  │       • Executes domain invariants (slot conflict check, stock check, server-side pricing)
  │       • Opens MongoDB ClientSession/Transaction when mutating multiple collections
  │       • Emits Audit Logs & Domain Notifications
  │
  ├─► 8. Repository / Mongoose Model Layer
  │       • Encapsulates MongoDB queries, lean projections, pagination, and aggregations
  │
  └─► 9. Centralized Error Middleware
          • Maps AppError, ZodError, Mongoose Validation/DuplicateKey/CastError
          • Hides internal stack traces in production; logs with correlation ID
```

---

## 3. Frontend Architecture

### 3.1 Core Stack & State Separation
- **Server State (`TanStack Query`):** Owns all API data fetching, caching, background refetching, optimistic UI where safe, pagination keys, and query invalidation after mutations.
- **Client / Session State (`AuthContext` + `UIContext`):** Holds in-memory access token (never stored in `localStorage` to mitigate XSS token theft), authenticated user profile/permissions, active sidebar state, and idle timeout countdown.
- **Form State (`React Hook Form` + `Zod`):** Shared schema conventions matching backend validators for immediate field-level validation, dirty-state warnings, and submission locking.
- **HTTP Layer (`Axios`):** Central instance configured with `withCredentials: true`, automatic Bearer token injection, `X-CSRF-Token` header attachment for state-changing requests, and a single-flight response interceptor that transparently refreshes expired access tokens via `POST /api/v1/auth/refresh` before retrying queued requests.

### 3.2 UI/UX Design System Architecture
- **Visual Direction:** Clean commercial healthcare administration platform.
- **Design Tokens (Tailwind CSS):**
  - Primary: Deep Navy Blue (`#0F2942` / `navy-900`) — navigation rail, primary actions, headers.
  - Secondary: Medical Teal (`#0D9488` / `teal-600`) — clinical accents, active badges, secondary CTAs.
  - Accent: Soft Blue (`#E0F2FE` / `sky-100` & `#0284C7` / `sky-600`) — subtle highlights, focus rings, active nav pills.
  - Surface / Background: Off-White (`#F8FAFC` / `slate-50`) with crisp White (`#FFFFFF`) cards, `1px` `#E2E8F0` borders, and subtle shadows.
  - Semantic Statuses: Success (`#15803D`), Warning (`#B45309`), Error (`#B91C1C`), Info (`#0369A1`).
- **Reusable Component Primitives:**
  - `AppShell` (collapsible responsive sidebar dynamically built from `user.permissions`, top header with global search, breadcrumb trail, notification popover, profile dropdown, mobile drawer).
  - `DataTable` (server-side pagination, sorting, search debounce, multi-facet filters, column visibility, loading skeletons, empty state, row actions).
  - `StatusBadge`, `StatCard`, `PageHeader`, `ModalDialog`, `ConfirmDialog`, `Drawer`, `FormField`, `DateRangePicker`, `FileUploader`, `PrintableReportWrapper`.
- **23 Planned Screens:** Login, Forgot/Reset Password, 7 Role-Specific Dashboards (Admin, Doctor, Nurse, Receptionist, Lab Staff, Pharmacist, Accountant), Patients, Doctors, Departments, Appointments Calendar, Medical Records (EMR), Laboratory, Pharmacy Inventory, Billing & Payments, Inpatient/Outpatient (Wards/Beds/Admissions), Staff (Employees/Attendance/Leave), Reports & Analytics, User Management, Audit Logs, Profile & Settings.

---

## 4. Cross-Cutting Architectural Patterns

### 4.1 Centralized Error Handling & API Envelopes
- Every custom domain failure throws a typed `AppError(statusCode, code, message, details?)` subclass (`BadRequestError`, `UnauthorizedError`, `ForbiddenError`, `NotFoundError`, `ConflictError`, `UnprocessableEntityError`).
- Every HTTP response conforms to a strict envelope (documented in `API_DOCUMENTATION.md`) so the frontend handles success, paginated collections, and field validation errors uniformly.

### 4.2 Extensible Notification Architecture
- Domain services call `notificationService.notify({ recipientIds, type, title, message, resourceType, resourceId, channels })`.
- **v1 Channels:** Persisted in-app `Notifications` collection polled/invalidated via TanStack Query.
- **Modular Future Adapters:** `IEmailProvider` (SMTP/SendGrid/SES) and `ISmsProvider` (Twilio/SNS) registered via environment flags without altering domain services.

### 4.3 Secure Document Management Architecture
- Binary files (patient IDs, referrals, scanned medical reports) are **never** stored inside MongoDB documents.
- `StorageService` validates MIME type (magic-byte + extension allowlist: PDF, JPEG, PNG, DOCX), enforces max file size (default 10 MB), sanitizes filenames into UUID keys, uploads to S3-compatible object storage (or private outside-webroot folder in dev), and stores only metadata (`storageKey`, `originalName`, `mimeType`, `sizeBytes`, `uploadedBy`, `patientId`) in MongoDB.
- Downloads stream through an authenticated, RBAC- and object-level-authorized backend endpoint with `Content-Disposition: attachment` and `X-Content-Type-Options: nosniff`.

### 4.4 Observability, Health Checks & Background Jobs
- **Structured Logging:** `pino` JSON logging with automatic redaction paths (`req.headers.authorization`, `req.headers.cookie`, `*.password`, `*.token`, `*.diagnosis`, `*.clinicalNotes`).
- **Health Endpoints:** `GET /api/v1/health` (liveness) and `GET /api/v1/health/ready` (verifies MongoDB Atlas ping and storage adapter readiness).
- **Scheduled Jobs (`node-cron` or guarded interval runner):** Daily expiry & low-stock alert scanner, expired refresh-token/reset-token cleanup (backed by MongoDB TTL indexes).

---

## 5. Complete Project Directory Structure

```text
Hospital Management System (HMS)/
├── README.md                          # Project overview, setup, and doc index
├── REQUIREMENTS_ANALYSIS.md           # Phase 01 functional/NFR analysis & module dependencies
├── PROJECT_ARCHITECTURE.md            # System architecture & directory blueprint (this file)
├── DATABASE_DESIGN.md                 # MongoDB Atlas 27+ collections, ER diagram, indexes
├── API_DOCUMENTATION.md               # /api/v1 REST contracts, envelopes, OpenAPI spec plan
├── RBAC_PERMISSION_MATRIX.md          # 7-role permission matrix & object-level rules
├── SECURITY.md                        # Security controls, threat model, backup/DR plan
├── DEVELOPMENT_ROADMAP.md             # 11-phase execution plan & live progress tracker
├── TESTING_REPORT.md                  # Created in Phase 10 with real test execution metrics
├── DEPLOYMENT_GUIDE.md                # Created in Phase 11 with production deployment guide
├── .env.example                       # Root environment template (no secrets)
├── .gitignore                         # Ignores .env, node_modules, dist, uploads, coverage
│
├── client/                            # Frontend SPA (React + Vite + TypeScript + Tailwind)
│   ├── index.html
│   ├── package.json
│   ├── tsconfig.json
│   ├── tsconfig.app.json
│   ├── tsconfig.node.json
│   ├── vite.config.ts
│   ├── tailwind.config.ts
│   ├── postcss.config.js
│   ├── eslint.config.js
│   ├── .prettierrc
│   ├── .env.example
│   ├── e2e/                           # Playwright end-to-end tests (Phase 10)
│   │   ├── playwright.config.ts
│   │   ├── fixtures/
│   │   └── specs/
│   │       ├── full-clinical-workflow.spec.ts
│   │       └── rbac-security.spec.ts
│   └── src/
│       ├── main.tsx
│       ├── App.tsx
│       ├── index.css
│       ├── assets/                    # Logos, clinical SVG illustrations
│       ├── api/
│       │   ├── axiosClient.ts         # Axios instance, refresh queue, CSRF header
│       │   └── endpoints.ts           # Typed API path constants
│       ├── constants/
│       │   ├── roles.ts               # Role & permission constants synced with server
│       │   ├── navigation.ts          # Permission-gated sidebar configuration
│       │   └── statuses.ts            # Status enums & badge color mappings
│       ├── contexts/
│       │   ├── AuthContext.tsx        # In-memory token, login/logout, idle timeout
│       │   └── ToastContext.tsx       # Standardized user notifications
│       ├── hooks/
│       │   ├── useAuth.ts
│       │   ├── usePermission.ts
│       │   ├── useDebounce.ts
│       │   ├── useIdleTimeout.ts
│       │   └── usePagination.ts
│       ├── layouts/
│       │   ├── AuthLayout.tsx         # Clean clinical auth shell
│       │   └── DashboardLayout.tsx    # Sidebar, top bar, breadcrumbs, notifications
│       ├── components/
│       │   ├── common/                # Button, Input, Select, Badge, Card, Modal, ConfirmDialog
│       │   ├── data-display/          # DataTable, StatCard, EmptyState, Skeleton, Timeline
│       │   ├── feedback/              # ErrorBoundary, AlertBanner, LoadingSpinner
│       │   ├── forms/                 # FormField, DateTimePicker, FileUploader
│       │   ├── charts/                # Recharts wrappers (RevenueChart, TrendChart, PieChart)
│       │   └── guards/                # ProtectedRoute, PermissionGate, RoleGate
│       ├── routes/
│       │   └── AppRouter.tsx          # Lazy-loaded routes + role dashboard resolver
│       ├── schemas/                   # Shared client-side Zod form validation schemas
│       ├── services/                  # Typed API service functions per module
│       ├── types/                     # Shared TypeScript interfaces & API response types
│       ├── utils/                     # Currency, timezone date formatting, CSV export, print
│       ├── pages/                     # Top-level route pages (Login, ForgotPassword, NotFound, Forbidden)
│       └── modules/                   # Feature-based business modules
│           ├── dashboards/            # 7 role-specific dashboards (Admin, Doctor, Nurse, etc.)
│           ├── users/                 # User & role administration
│           ├── patients/              # Patient registry, profile, document uploads
│           ├── doctors/               # Doctor profiles & weekly schedule manager
│           ├── departments/           # Department CRUD & staffing stats
│           ├── appointments/          # Interactive calendar & appointment management
│           ├── emr/                   # Consultations, diagnoses, amendments, nursing notes, Rx
│           ├── laboratory/            # Test catalog, requests, sample & result verification, report print
│           ├── pharmacy/              # Categories, suppliers, medicines, dispensing, stock ledger
│           ├── billing/               # Invoices, payments, receipts, financial summary
│           ├── inpatient/             # Outpatient visits, wards, beds, admissions, discharge
│           ├── staff/                 # Employees, attendance tracker, leave approvals
│           ├── reports/               # 9 analytics reports + charts + CSV/PDF export
│           ├── notifications/         # In-app notification center
│           ├── audit-logs/            # Admin security & compliance audit viewer
│           └── profile/               # User profile, change password, session info
│
└── server/                            # Backend REST API (Node.js + Express + TypeScript + Mongoose)
    ├── package.json
    ├── tsconfig.json
    ├── vitest.config.ts
    ├── eslint.config.js
    ├── .prettierrc
    ├── .env.example
    └── src/
        ├── server.ts                  # Bootstrap, DB connect, graceful shutdown
        ├── app.ts                     # Express app factory (testable via Supertest)
        ├── config/
        │   ├── env.ts                 # Zod-validated environment configuration
        │   ├── database.ts            # MongoDB Atlas connection & pooling
        │   ├── logger.ts              # Pino logger with PHI/PII redaction
        │   ├── swagger.ts             # OpenAPI 3.1 / Swagger UI config
        │   └── cors.ts                # Origin allowlist & credential config
        ├── constants/
        │   ├── roles.ts               # Canonical 7 roles
        │   ├── permissions.ts         # Canonical granular permissions & role defaults
        │   ├── statuses.ts            # Appointment, Lab, Pharmacy, Billing, Admission enums
        │   └── errorCodes.ts          # Standardized machine-readable error codes
        ├── types/
        │   ├── express.d.ts           # Augmented Request (user, requestId)
        │   ├── api.types.ts           # Pagination, sort, response envelope types
        │   └── domain.types.ts        # Shared domain DTOs
        ├── utils/
        │   ├── AppError.ts            # Typed error hierarchy
        │   ├── asyncHandler.ts        # Express async error wrapper
        │   ├── apiResponse.ts         # Standardized JSON response helpers
        │   ├── pagination.ts          # Safe pagination & sort parser
        │   ├── idGenerator.ts         # Atomic counter-based IDs (PAT-, INV-, RCP-, EMP-)
        │   ├── crypto.ts              # bcrypt, JWT sign/verify, SHA-256 token hashing
        │   └── transaction.ts         # MongoDB session/transaction helper
        ├── middlewares/
        │   ├── requestId.middleware.ts
        │   ├── auth.middleware.ts     # JWT verification & active-user check
        │   ├── rbac.middleware.ts     # Granular permission & role enforcement
        │   ├── validate.middleware.ts # Zod schema validation middleware
        │   ├── rateLimit.middleware.ts# Auth & API rate limiters
        │   ├── csrf.middleware.ts     # Origin/CSRF verification for cookie endpoints
        │   ├── sanitize.middleware.ts # NoSQL operator stripping ($ / .)
        │   ├── upload.middleware.ts   # Multer memory/temp validation (MIME & size)
        │   └── error.middleware.ts    # Centralized error handler
        ├── models/                    # 27+ Mongoose schemas & indexes
        │   ├── Counter.model.ts
        │   ├── Role.model.ts
        │   ├── Permission.model.ts
        │   ├── User.model.ts
        │   ├── RefreshToken.model.ts
        │   ├── Patient.model.ts
        │   ├── PatientDocument.model.ts
        │   ├── Department.model.ts
        │   ├── Doctor.model.ts
        │   ├── Appointment.model.ts
        │   ├── OutpatientVisit.model.ts
        │   ├── Ward.model.ts
        │   ├── Bed.model.ts
        │   ├── Admission.model.ts
        │   ├── MedicalRecord.model.ts
        │   ├── NursingNote.model.ts
        │   ├── Prescription.model.ts
        │   ├── LaboratoryTest.model.ts
        │   ├── LabRequest.model.ts
        │   ├── LabResult.model.ts
        │   ├── MedicineCategory.model.ts
        │   ├── Supplier.model.ts
        │   ├── Medicine.model.ts
        │   ├── StockMovement.model.ts
        │   ├── Invoice.model.ts
        │   ├── InvoiceItem.model.ts
        │   ├── Payment.model.ts
        │   ├── Employee.model.ts
        │   ├── Attendance.model.ts
        │   ├── LeaveRecord.model.ts
        │   ├── Notification.model.ts
        │   └── AuditLog.model.ts
        ├── repositories/              # Data access layer per domain
        ├── services/                  # Business logic, transactions, object-level auth
        │   ├── storage/               # IStorageProvider, LocalPrivateStorage, S3Storage
        │   ├── notifications/         # In-app + pluggable Email/SMS transport interfaces
        │   └── ...                    # auth, user, patient, doctor, department, appointment, etc.
        ├── controllers/               # Thin HTTP controllers per domain
        ├── validators/                # Zod schemas for every endpoint
        ├── routes/
        │   ├── index.ts               # Mounts all /api/v1/* module routers + /health
        │   └── *.routes.ts            # Module route definitions
        ├── jobs/
        │   ├── pharmacyAlerts.job.ts  # Daily low-stock & expiry notification job
        │   └── index.ts
        ├── seeds/
        │   ├── seedRolesAndPermissions.ts # Idempotent RBAC bootstrap
        │   └── seedDemoData.ts        # Realistic synthetic dataset for all 7 roles
        └── tests/
            ├── setup.ts               # Test DB setup (MongoDB Memory Server / test URI)
            ├── unit/                  # Service, util, pricing, conflict-detection unit tests
            └── integration/           # Supertest API, Auth, RBAC, and workflow tests
```
