# Enterprise Hospital Management System (HMS)

A complete, production-structured **MERN + TypeScript** Hospital Management System (`React`, `Vite`, `TypeScript`, `Tailwind CSS`, `Node.js`, `Express.js`, `MongoDB Atlas`, `Mongoose`). Engineered for strict backend-enforced RBAC across 7 hospital roles, clinical record integrity, atomic pharmacy & inpatient bed control, server-priced billing, and real-time MongoDB analytics.

---

## Quick Start (Local Development)

### Prerequisites
- Node.js `>= 20` (tested on `v24.13.0`)
- MongoDB Atlas URI (or local MongoDB instance)

### 1. Configure Environment Variables
Each application maintains its own environment configuration. Copy the respective templates and update `MONGODB_URI` plus JWT secrets:
```bash
cp server/.env.example server/.env
cp client/.env.example client/.env
```

### 2. Install Dependencies
```bash
npm run install:all
```

### 3. Seed Synthetic Sri Lankan Demo Data (Optional — All Roles, LKR Pricing)
```bash
npm --prefix server run seed:demo -- --reset
```

| Role | Username | Email | Demo Password |
| :--- | :--- | :--- | :--- |
| Administrator | `admin` | `admin@metrocare.lk` | `MetroCare@2026!` |
| Doctor (20 seeded) | `dr.chathura` | `dr.chathura@metrocare.lk` | `MetroCare@2026!` |
| Nurse (20 seeded) | `nurse.nadeesha` | `nurse.nadeesha@metrocare.lk` | `MetroCare@2026!` |
| Receptionist | `reception` | `reception@metrocare.lk` | `MetroCare@2026!` |
| Laboratory Staff | `labstaff` | `lab@metrocare.lk` | `MetroCare@2026!` |
| Pharmacist | `pharmacist` | `pharmacy@metrocare.lk` | `MetroCare@2026!` |
| Accountant | `accountant` | `finance@metrocare.lk` | `MetroCare@2026!` |
| Patient Portal | `kasun.patient` | `kasun.wijesekara@example.lk` | `MetroCare@2026!` |

### 4. Run Backend & Frontend
```bash
# Terminal 1 — Express API (http://localhost:5000, Swagger UI at /api/v1/docs)
npm run dev:server

# Terminal 2 — React Vite SPA (http://localhost:5173)
npm run dev:client
```

### 5. Run Verification Suite
```bash
npm run typecheck
npm run lint
npm run build
npm run test
```

---

## Implemented Modules & Capabilities (All 12 Modules)

1. **Authentication & User Management:** Short-lived JWT access tokens (in-memory), rotated `HttpOnly` refresh cookies with family reuse detection, CSRF double-submit verification, `bcrypt(12)`, 5-strike brute-force lockout, forgot/reset password, idle session timeout, Admin user & role-permission management.
2. **Patient Management & Secure Documents:** Auto-generated `PAT-YYYY-NNNNNN` IDs, demographics, allergies, emergency contacts, profile timeline, magic-byte validated document uploads stored outside MongoDB with RBAC download boundaries.
3. **Doctor Management:** Physician credentials, department assignment, authoritative consultation fees, weekly availability schedule editor, and real-time open slot calculation.
4. **Department Management:** Clinical department CRUD, active doctor aggregation, status management.
5. **Appointment Management:** Backend schedule & overlap conflict validation (`409 SLOT_CONFLICT`), 7-state lifecycle, reschedule, cancellation with reason, interactive Day Schedule & List views.
6. **Electronic Medical Records (EMR) & Nursing Notes:** Doctor consultations, diagnoses, vitals, append-only versioned clinical amendments (zero silent overwrites), Nursing observations, and structured Prescriptions.
7. **Laboratory Management:** Test catalog & authoritative pricing, Doctor test orders, sample collection (`SMP-*`), processing, result entry, clinical verification triggering automatic Doctor notifications, and printable Lab Reports.
8. **Pharmacy Management:** Categories, suppliers, medicine inventory, low-stock & expiry monitoring alerts, audited stock adjustments rejecting negative stock, immutable `StockMovements` ledger, and atomic prescription dispensing blocking expired/out-of-stock batches.
9. **Billing & Payment Management:** Unbilled charge discovery across Consultations, Lab, Pharmacy & Admissions, 100% server-authoritative pricing & tax/discount math, partial & full payments (`Cash`, `Card`, `Bank Transfer`), refunds, and printable Invoices & Receipts (`RCP-*`).
10. **Inpatient & Outpatient Management:** Outpatient visits, Wards with daily rates, live Bed Board, and atomic Admissions/Transfers/Discharges protected by partial-unique active bed indexes (`409 BED_OCCUPIED`).
11. **Staff Management:** Employee directory (`EMP-*`), daily Attendance tracking with unique `(employeeId, date)` constraint, and Leave submission/approval workflow.
12. **7 Role Dashboards, 9 Reports & Audit Logs:** Dedicated MongoDB-aggregated dashboards for all 7 roles with Recharts analytics, 9 role-scoped reports with CSV & Print/PDF export, live in-app Notification Center, and PHI-redacted Admin Audit Logs.

---

## Project Structure

```text
Hospital Management System (HMS)/
├── client/        # React + TypeScript + Vite + Tailwind CSS Frontend SPA
├── server/        # Node.js + Express + TypeScript + Mongoose REST API
├── docs/          # Architecture, Database, API, RBAC, Security, Testing & Deployment Docs
├── .gitignore
├── package.json   # Root workspace helper scripts only
└── README.md
```

## Complete Engineering Documentation

- [End-to-End Hospital Patient Journey Workflow](./docs/PATIENT_JOURNEY_WORKFLOW.md)
- [Requirements Analysis & Module Breakdown](./docs/REQUIREMENTS_ANALYSIS.md)
- [System Architecture & Directory Blueprint](./docs/PROJECT_ARCHITECTURE.md)
- [MongoDB Atlas Database Design](./docs/DATABASE_DESIGN.md)
- [API Architecture & Endpoint Specification](./docs/API_DOCUMENTATION.md)
- [RBAC Permission Matrix](./docs/RBAC_PERMISSION_MATRIX.md)
- [Security & Disaster Recovery](./docs/SECURITY.md)
- [UI/UX Design System](./docs/UI_DESIGN_SYSTEM.md)
- [Development Roadmap](./docs/DEVELOPMENT_ROADMAP.md)
- [Testing & QA Report](./docs/TESTING_REPORT.md)
- [Deployment & Operations Guide](./docs/DEPLOYMENT_GUIDE.md)

---

## Regulatory & Production Disclaimer

This system implements strong enterprise healthcare security controls (RBAC, audit logs, PHI redaction, token rotation, server-side financial integrity). It is **not legally certified compliant** with HIPAA, GDPR, or local healthcare regulations out of the box and requires an independent security, privacy, and regulatory compliance review before handling real patient data.
