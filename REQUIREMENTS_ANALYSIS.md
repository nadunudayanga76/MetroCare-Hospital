# Requirements Analysis & Module Breakdown — Hospital Management System (HMS)

**Document Version:** 1.0  
**Phase:** Phase 01 — Requirement Analysis and Project Inspection  
**Source Inputs:** `Hospital_system.pdf` (Software Specification Document, 10 pages) & Master Enterprise Engineering Specification

---

## 1. Workspace & Environment Inspection Findings

A full inspection of the workspace `c:\Users\USER\Desktop\Hospital Management System (HMS)` confirmed:

- **Workspace State:** Completely clean greenfield directory (no pre-existing source code, configuration files, or `.git` repository).
- **Local Toolchain Verified:**
  - **OS:** Windows
  - **Node.js:** `v24.13.0`
  - **npm:** `11.6.2`
  - **Git:** `2.52.0.windows.1`
- **Implications:** No legacy code or conflicting dependencies exist to preserve or migrate. Git repository initialization and monorepo/dual-package scaffolding (`client/` and `server/`) will be executed cleanly in **Phase 03**.

---

## 2. Specification Review & Gap Analysis (`Hospital_system.pdf` vs. Enterprise Target)

The attached `Hospital_system.pdf` defines a solid baseline functional specification across 10 core operational areas and 7 user roles. However, transitioning from a conceptual specification to an enterprise-grade MERN platform reveals several critical gaps that this architecture explicitly resolves:

| Domain | `Hospital_system.pdf` Baseline | Identified Gap | Enterprise HMS Resolution |
| :--- | :--- | :--- | :--- |
| **Database Engine** | Lists SQL RDBMS (MySQL, PostgreSQL, SQL Server, Oracle) in §9 and 13 coarse modules in §6. | Technology mismatch with MERN stack; underspecified data model (no wards/beds, stock movements, invoice items, permissions, audit logs). | **MongoDB Atlas** via Mongoose ODM with **27+ normalized collections**, strict schema validation, compound indexes, and ACID transactions for critical multi-document operations (dispensing, billing, bed allocation). |
| **Authentication & Sessions** | Lists Login, Logout, Password Management, Automatic Session Timeout. | Lacks token lifecycle, refresh rotation, brute-force mitigation, forgot/reset password flow, and login activity tracking. | Short-lived JWT access tokens (15m) + rotated HTTP-only refresh token cookies, bcrypt (cost 12), account lockout/rate limiting, idle session timeout, and password reset token flow. |
| **Access Control** | Lists 7 roles and "Access Control". | No granular permission matrix or object-level authorization rules (e.g., Doctor accessing unassigned patients). | Fine-grained `resource:action` RBAC backed by `Roles` and `Permissions` collections + server-side object-level checks + strict self-role-escalation prevention. |
| **EMR & Clinical Integrity** | Lists Diagnosis, Prescriptions, Treatment History, Medical Reports. | No immutability/amendment rules, nursing care records, or clinical provenance protection. | Append-only clinical amendment log (no silent overwrites of finalized records), structured nursing observation records, and strict clinical-role authorization. |
| **Appointments** | Book, Cancel, Reschedule, Status Tracking. | Missing conflict detection, status state machine, and timezone normalization. | Backend slot-overlap validation against doctor schedules and existing bookings, 7-state lifecycle (`Scheduled` → `Confirmed` → `Checked In` → `In Progress` → `Completed` / `Cancelled` / `No Show`), UTC storage with clinic timezone display. |
| **Laboratory** | Requests, Sample Collection, Result Entry, Report Generation. | Missing formal result verification step and end-to-end sample traceability. | 6-state workflow (`Requested` → `Sample Collected` → `Processing` → `Completed` → `Verified` / `Cancelled`) with separate result entry vs. verification attribution and printable lab reports. |
| **Pharmacy** | Medicine Inventory, Prescription Processing, Stock Mgmt, Expiry Monitoring. | Missing stock ledger, supplier tracking, category taxonomy, and negative-stock prevention. | Normalized `Medicines`, `MedicineCategories`, `Suppliers`, and immutable `StockMovements` ledger; atomic stock deduction on dispensing; batch/expiry & low-stock alerts. |
| **Billing & Finance** | Consultation, Lab, Pharmacy, Admission charges; Invoice & Payment recording. | Missing server-side price authority, partial payments, refunds, and financial audit trail. | Backend-computed line items (`InvoiceItems`) from authoritative fee tables/services; partial payment tracking; `Pending` / `Partially Paid` / `Paid` / `Refunded` / `Cancelled` lifecycle; printable invoices & receipts. |
| **Inpatient & Outpatient** | Mentioned in Scope (§1.2) and Admissions in §6. | Not detailed in §3 Functional Requirements; missing Ward/Bed management and double-booking prevention. | Full Outpatient Visit tracking + Inpatient Admissions, Wards, Beds, atomic single-active-allocation enforcement, daily bed charges, and discharge summaries. |
| **User Interface** | Lists 5 screens (Login, Dashboard, Patient, Appointment, Billing). | Insufficient for 7 specialized hospital roles and 12 operational modules. | **23 dedicated screens** including 7 tailored role dashboards, calendar scheduler, clinical EMR workspace, lab workbench, pharmacy POS/inventory, billing desk, and admin audit console. |
| **Notifications & Documents** | Mentions Upload Documents in §3.2; SMS/Email listed as Future Enhancements in §12. | No file storage boundary, validation, or in-app alert mechanism. | Modular storage adapter (external S3-compatible / secure local disk abstraction—never binary blobs in MongoDB) with strict MIME/size validation; in-app `Notifications` center with pluggable Email/SMS provider interface. |

---

## 3. Functional Requirements Specification

### Module 01: Authentication & User Management
- **FR-01.1:** Users authenticate with email/username and password via `POST /api/v1/auth/login`; receive short-lived access token and HTTP-only refresh cookie.
- **FR-01.2:** Users can securely log out (current session or all sessions), revoking refresh tokens server-side.
- **FR-01.3:** Authenticated users can change their own password (requiring current password verification).
- **FR-01.4:** Unauthenticated users can initiate Forgot Password and complete Password Reset via time-limited, single-use hashed tokens.
- **FR-01.5:** Administrators can create, view, update, activate, deactivate, and assign roles to user accounts. Self-registration is disabled for security.
- **FR-01.6:** Users cannot modify their own role or permission set; Administrators cannot deactivate the last active Administrator account.
- **FR-01.7:** System enforces automatic idle session timeout (configurable, default 30 minutes) and logs login/logout/failed-login activity.

### Module 02: Patient Management
- **FR-02.1:** Register new patients with auto-generated unique Patient ID (`PAT-YYYY-NNNNNN`).
- **FR-02.2:** Store demographics (full name, DOB, gender, blood group, contact number, email, address), emergency contact (name, relationship, phone), allergies, chronic conditions, and status (`Active`, `Inactive`, `Deceased`).
- **FR-02.3:** Search patients by Patient ID, name, phone, or email; filter by status/gender/registration date; paginate and sort results.
- **FR-02.4:** View comprehensive patient profile aggregating demographics, appointments, visits, admissions, EMR summary, lab results, prescriptions, and billing status (filtered strictly by the viewer's role permissions).
- **FR-02.5:** Upload, list, download, and soft-delete patient documents (ID scans, referrals, external reports) with MIME/size validation and authorized download endpoints.

### Module 03: Doctor Management
- **FR-03.1:** Register doctor profiles linked to a `User` (role `Doctor`) and `Department`, including medical license number, specialization, qualifications, experience, and standard consultation fee.
- **FR-03.2:** Manage weekly recurring availability schedules (day of week, start/end time, slot duration in minutes, max patients per slot) and date-specific unavailability/exceptions.
- **FR-03.3:** View doctor appointment history, consultation metrics, and current availability slots.

### Module 04: Department Management
- **FR-04.1:** Create, update, and activate/deactivate hospital departments (unique code & name, head of department, location/floor, contact extension).
- **FR-04.2:** View assigned doctors, employees, wards, and department-level operational statistics (active doctors, appointments, admissions).

### Module 05: Appointment Management
- **FR-05.1:** Book appointments selecting Patient, Doctor, Department, Date, Start/End Time, Visit Type (`Consultation`, `Follow-Up`, `Emergency`, `Procedure`), and Reason.
- **FR-05.2:** Backend strictly validates: doctor is active, requested slot falls within doctor's active schedule and not on a leave/exception date, no overlapping non-cancelled appointment exists for the doctor, and no duplicate overlapping booking exists for the patient.
- **FR-05.3:** Support rescheduling (re-running full availability checks) and cancellation (requiring cancellation reason).
- **FR-05.4:** Enforce valid state transitions: `Scheduled` → `Confirmed` → `Checked In` → `In Progress` → `Completed`, plus transitions to `Cancelled` or `No Show` from pre-completion states.
- **FR-05.5:** Provide interactive Calendar View (day/week/month) and filterable table view by doctor, department, status, and date range.

### Module 06: Electronic Medical Records (EMR)
- **FR-06.1:** Doctors create consultation records linked to a patient (and optionally an appointment or admission) containing chief complaint, vitals, clinical examination notes, primary/secondary diagnoses (supporting ICD-10 style codes), treatment plan, and follow-up instructions.
- **FR-06.2:** Nurses record authorized nursing notes, vital signs observations, medication administration logs, and inpatient care updates on assigned patients.
- **FR-06.3:** Doctors issue structured Prescriptions linked to a medical record with line items (medicine reference, dosage, frequency, duration, route, instructions).
- **FR-06.4:** Clinical Integrity Rule: Once finalized, a medical record cannot be silently overwritten or hard-deleted. Modifications append versioned `amendments` (timestamp, author, reason, previous/updated summary) and emit an immutable audit log.
- **FR-06.5:** Cross-reference linked Lab Requests/Results and uploaded Medical Reports within the patient's chronological clinical timeline.

### Module 07: Laboratory Management
- **FR-07.1:** Maintain a catalog of `LaboratoryTests` (test code, name, category, specimen type, reference ranges, turnaround time, authoritative price).
- **FR-07.2:** Doctors create `LabRequests` for a patient (linked to consultation/admission) with priority (`Routine`, `Urgent`, `STAT`) and clinical notes.
- **FR-07.3:** Laboratory Staff manage workflow transitions: `Requested` → `Sample Collected` (recording sample ID, collector, timestamp) → `Processing` → `Completed` (entering quantitative/qualitative parameter values and abnormal flags) → `Verified` (recording verifying lab staff & timestamp) or `Cancelled`.
- **FR-07.4:** Trigger in-app notification to the ordering Doctor when results reach `Verified`.
- **FR-07.5:** Generate structured, printable Laboratory Reports with patient/doctor/sample metadata, reference ranges, and verification signature block.

### Module 08: Pharmacy Management
- **FR-08.1:** Manage `MedicineCategories`, `Suppliers`, and `Medicines` master catalog (generic name, brand name, SKU/code, dosage form, strength, unit price, reorder level, batch number, expiry date, current stock quantity).
- **FR-08.2:** Pharmacists view pending/partially dispensed `Prescriptions`, verify stock and non-expired status, and dispense medicines.
- **FR-08.3:** Atomic Business Rule: Dispensing validates sufficient non-expired stock, deducts quantity from `Medicines`, updates `Prescriptions` dispensing status (`Pending` → `Partially Dispensed` → `Dispensed`), and writes an immutable `StockMovements` record (`Dispense`) inside a database transaction.
- **FR-08.4:** Support stock restocking (`Purchase/Restock`), manual audited adjustments (`Adjustment`, `Damage`, `Expired Write-off`, `Return`) with mandatory reason; negative resulting stock is strictly rejected.
- **FR-08.5:** Automated low-stock (`currentStock <= reorderLevel`) and expiring-soon (configurable threshold, default 30/60/90 days) monitoring and alerts.

### Module 09: Billing & Payment Management
- **FR-09.1:** Accountants generate itemized `Invoices` (`INV-YYYY-NNNNNN`) for patients pulling authoritative unit prices server-side from Doctors (consultation fee), LaboratoryTests, Dispensed Prescriptions/Medicines, Ward/Bed daily rates, or authorized catalog charges. Client-submitted prices/totals are ignored or rejected.
- **FR-09.2:** Support tax calculation, authorized discounts (with reason), subtotal, total, paid amount, and outstanding balance computed exclusively on the server.
- **FR-09.3:** Record `Payments` (`Cash`, `Card`, `Bank Transfer`) including partial payments and refunds; automatically recalculate invoice `paymentStatus` (`Pending`, `Partially Paid`, `Paid`, `Refunded`, `Cancelled`).
- **FR-09.4:** Prevent overpayment beyond remaining balance and prevent modifying line items of finalized/paid invoices.
- **FR-09.5:** Generate printable Invoice and Payment Receipt views (`RCP-YYYY-NNNNNN`).

### Module 10: Inpatient & Outpatient Management
- **FR-10.1 (Outpatient):** Register outpatient visits (walk-in or linked to a Checked-In appointment), track queue/visit status, link consultation EMR, and maintain visit history.
- **FR-10.2 (Wards & Beds):** Manage `Wards` (name, type: General/ICU/NICU/Private/Maternity/Emergency, department, floor, daily bed rate) and `Beds` (bed number, status: `Available`, `Occupied`, `Maintenance`, `Reserved`).
- **FR-10.3 (Inpatient Admissions):** Admit patients with admitting doctor, assigned nurse(s), ward, bed, admission reason, and admission timestamp.
- **FR-10.4 (Bed Exclusivity Rule):** Enforce via unique partial index + transactional check that a bed cannot have more than one active admission (`Admitted`) simultaneously, nor can a patient have two concurrent active admissions.
- **FR-10.5 (Discharge & Transfers):** Support bed transfers (atomically releasing old bed and occupying new bed) and discharge workflows (discharge summary, discharge timestamp, releasing bed, calculating inpatient days for billing).

### Module 11: Staff Management
- **FR-11.1:** Register hospital employees (`EMP-YYYY-NNNN`), optionally linked to a `User` account, with department, job position, employment type, hire date, contact info, and status (`Active`, `On Leave`, `Suspended`, `Terminated`).
- **FR-11.2:** Record daily `Attendance` (check-in, check-out, status: `Present`, `Absent`, `Late`, `Half Day`, `On Leave`) with unique constraint on `(employeeId, date)`.
- **FR-11.3:** Submit, approve, or reject `LeaveRecords` (leave type, start/end date, reason, approver) with overlap validation and automatic attendance reflection.

### Module 12: Reports, Analytics & Notifications
- **FR-12.1:** Role-specific real-time dashboards populated strictly from MongoDB aggregation pipelines (no mock data).
- **FR-12.2:** Nine analytical report suites with date-range, department, and status filters: Patient, Appointment, Doctor, Revenue, Pharmacy, Laboratory, Staff, Admission, and Payment reports.
- **FR-12.3:** Export filtered report data to CSV and formatted print/PDF views.
- **FR-12.4:** In-app Notification Center supporting read/unread state and automated triggers for appointment events, verified lab results, low/expiring pharmacy stock, and payment confirmations.

---

## 4. Non-Functional Requirements (NFR)

| Category | Requirement ID | Target Specification |
| :--- | :--- | :--- |
| **Performance** | NFR-PERF-01 | 95th percentile API response time < 300ms for standard CRUD/paginated queries and < 1,000ms for multi-stage analytics aggregations under normal clinic load. |
| **Performance** | NFR-PERF-02 | All list endpoints must enforce server-side pagination (default limit 20, max limit 100) and leverage MongoDB indexes (zero full collection scans on primary filters). |
| **Scalability** | NFR-SCAL-01 | Stateless Express API using JWT + MongoDB Atlas connection pooling (`maxPoolSize` configurable), enabling horizontal scaling behind a load balancer. |
| **Security** | NFR-SEC-01 | Zero-trust backend authorization: every protected endpoint validates JWT, checks RBAC permission, and enforces object-level scope. |
| **Security** | NFR-SEC-02 | Passwords hashed with `bcrypt` (cost factor ≥ 12); tokens never logged; PHI/PII redacted from structured server logs. |
| **Security** | NFR-SEC-03 | Automatic client + server idle session timeout; login brute-force lockout & API rate limiting; Helmet, strict CORS, Zod validation, and NoSQL/XSS sanitization. |
| **Reliability** | NFR-REL-01 | MongoDB Atlas replica set automated daily backups + weekly full retention policy (plan-dependent limitations explicitly documented in `SECURITY.md`), plus `/api/v1/health` liveness & DB readiness probes. |
| **Data Integrity** | NFR-INT-01 | Multi-document MongoDB transactions for pharmacy stock deduction, bed allocation/discharge, and payment-to-invoice reconciliation. |
| **Usability** | NFR-UX-01 | Responsive enterprise UI supporting desktop (≥ 1280px), tablet (768–1279px), and mobile (< 768px); WCAG 2.1 AA contrast compliance; consistent loading/empty/error states. |
| **Maintainability** | NFR-MNT-01 | Strict TypeScript (`strict: true`) across frontend and backend; ESLint + Prettier enforced; layered architecture (`Route → Auth → RBAC → Validate → Controller → Service → Repository → Model`). |
| **Auditability** | NFR-AUD-01 | Append-only `AuditLogs` capturing actor, role, action, resource type/ID, IP/User-Agent, timestamp, and safe diff metadata for all critical clinical, financial, inventory, and auth events. |

---

## 5. Module Breakdown & Dependency Mapping

```mermaid
flowchart TD
    M01["M01: Auth, Users & RBAC"]
    M04["M04: Departments"]
    M11["M11: Staff Management"]
    M03["M03: Doctors & Schedules"]
    M02["M02: Patients & Documents"]
    M05["M05: Appointments"]
    M10["M10: Outpatient & Inpatient (Wards/Beds)"]
    M06["M06: EMR & Prescriptions"]
    M07["M07: Laboratory"]
    M08["M08: Pharmacy & Inventory"]
    M09["M09: Billing & Payments"]
    M12["M12: Reports, Analytics & Notifications"]
    AUD["Cross-Cutting: Audit Logs"]

    M01 --> M04
    M01 --> M03
    M01 --> M11
    M01 --> M02
    M04 --> M03
    M04 --> M11
    M04 --> M10
    M02 --> M05
    M03 --> M05
    M02 --> M10
    M03 --> M10
    M05 --> M10
    M02 --> M06
    M03 --> M06
    M05 --> M06
    M10 --> M06
    M06 --> M07
    M02 --> M07
    M03 --> M07
    M06 --> M08
    M05 --> M09
    M07 --> M09
    M08 --> M09
    M10 --> M09
    M02 --> M09
    M02 --> M12
    M05 --> M12
    M07 --> M12
    M08 --> M12
    M09 --> M12
    M10 --> M12
    M11 --> M12
    M01 -.-> AUD
    M02 -.-> AUD
    M06 -.-> AUD
    M07 -.-> AUD
    M08 -.-> AUD
    M09 -.-> AUD
```

### Dependency Summary Table

| Module | Depends On | Depended On By | Implementation Phase |
| :--- | :--- | :--- | :--- |
| **M01 Auth & RBAC** | None (Foundation) | All Modules | Phase 04 |
| **M04 Departments** | M01 | M03, M10, M11, M12 | Phase 05 |
| **M02 Patients** | M01 | M05, M06, M07, M08, M09, M10, M12 | Phase 05 |
| **M03 Doctors** | M01, M04 | M05, M06, M07, M09, M10, M12 | Phase 05 |
| **M05 Appointments** | M01, M02, M03, M04 | M06, M09, M10, M12 | Phase 05 |
| **M10 Inpatient/Outpatient** | M01, M02, M03, M04, M05 | M06, M09, M12 | Phase 05 |
| **M06 EMR & Prescriptions** | M01, M02, M03, M05, M10 | M07, M08, M12 | Phase 06 |
| **M07 Laboratory** | M01, M02, M03, M06 | M09, M12 | Phase 06 |
| **M08 Pharmacy** | M01, M02, M06 | M09, M12 | Phase 07 |
| **M09 Billing & Payments** | M01, M02, M03, M05, M07, M08, M10 | M12 | Phase 07 |
| **M11 Staff Management** | M01, M04 | M12 | Phase 08 |
| **M12 Reports & Notifications** | All Operational Modules | End-User Dashboards | Phases 08–09 |

---

## 6. Documented Assumptions & Scope Boundaries

1. **Currency & Tax Configuration:** Default currency is USD (`$`) with configurable tax rate (`DEFAULT_TAX_RATE`, default `0%`) stored in hospital configuration so clinics can localize currency/tax without code changes.
2. **Timezone Handling:** All timestamps are persisted in UTC (`Date` in MongoDB) and formatted according to a configurable hospital timezone (`HOSPITAL_TIMEZONE`, default `UTC`) on the frontend and in daily-boundary aggregations.
3. **Document Storage Provider:** Abstracted behind a `StorageService` interface supporting **S3-compatible cloud storage** (AWS S3 / Cloudflare R2 / MinIO) in production and a **restricted outside-webroot local disk store** for local development/testing. Files are served exclusively through authenticated/authorized streaming endpoints—never public static directories.
4. **Email / SMS Delivery:** In-app notifications are fully implemented. Forgot-password emails and notification dispatches use a pluggable `NotificationTransport` (SMTP via Nodemailer when configured; safe structured console transport in development/test).
5. **Single-Facility Focus (v1):** Architecture targets a single hospital entity with multiple departments and wards, while using clean `departmentId` / `wardId` scoping so future multi-branch (`facilityId`) tenancy can be added cleanly.
6. **Regulatory Disclaimer:** While the system implements strong healthcare-oriented security controls (RBAC, audit logs, encryption in transit, redaction), it is **not certified HIPAA/GDPR/local-healthcare-law compliant** out of the box and requires an independent security, privacy, and regulatory audit before handling real patient data.
7. **Out of Scope for v1 (PDF §12 Future Enhancements):** Native Mobile App, Public Patient Self-Service Portal, Video Telemedicine, Insurance EDI/Claims Clearinghouse, AI Clinical Decision Support, Biometric Hardware Integration.
