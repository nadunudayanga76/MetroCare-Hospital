# API Architecture & Endpoint Specification — Hospital Management System (HMS)

**Document Version:** 1.0  
**Phase:** Phase 01 — Requirement Analysis and Project Inspection  
**Base URL:** `/api/v1`  
**Interactive Docs (Phase 03+):** `/api/v1/docs` (OpenAPI 3.1 via `swagger-ui-express`)

---

## 1. REST API Design Standards

1. **API Versioning:** All routes are mounted under `/api/v1`. Breaking changes require `/api/v2`.
2. **Resource-Oriented Naming:** Lowercase plural nouns (`patients`, `appointments`, `medical-records`, `lab-requests`), kebab-case multi-word segments, explicit sub-actions for state transitions (`POST /api/v1/appointments/:id/cancel`, `PATCH /api/v1/lab-requests/:id/verify`).
3. **Strict Request Validation:** Every `body`, `query`, and `params` input is validated by Zod middleware prior to reaching controllers. Unknown fields are stripped.
4. **Server-Side Authority:** Financial totals, unit prices, business IDs (`PAT-*`, `INV-*`), timestamps, and actor user IDs are always computed/assigned on the server.

---

## 2. Standardized Response & Error Envelopes

### Success Response (Single Resource / Mutation)
```json
{
  "success": true,
  "message": "Patient registered successfully",
  "data": {
    "id": "65f1a2b3c4d5e6f7a8b9c0d1",
    "patientId": "PAT-2026-000001"
  },
  "meta": {
    "requestId": "req_9a8b7c6d5e"
  }
}
```

### Paginated Collection Response
```json
{
  "success": true,
  "message": "Patients retrieved successfully",
  "data": [],
  "pagination": {
    "page": 1,
    "limit": 20,
    "totalItems": 142,
    "totalPages": 8,
    "hasNextPage": true,
    "hasPrevPage": false
  },
  "meta": {
    "requestId": "req_9a8b7c6d5e"
  }
}
```

### Error Response Envelope
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed",
    "details": [
      {
        "field": "body.scheduledStart",
        "message": "Appointment start time must be in the future"
      }
    ]
  },
  "meta": {
    "requestId": "req_9a8b7c6d5e",
    "timestamp": "2026-12-11T07:05:00.000Z"
  }
}
```

### Standard HTTP Status Codes
- `200 OK` — Successful read, update, or state transition.
- `201 Created` — Successful resource creation.
- `400 Bad Request` — Malformed syntax or invalid domain operation.
- `401 Unauthorized` — Missing, expired, or revoked JWT.
- `403 Forbidden` — Authenticated user lacks RBAC permission or object-level scope.
- `404 Not Found` — Resource does not exist (or hidden for non-authorized scope).
- `409 Conflict` — Unique constraint violation, doctor slot overlap, duplicate active bed allocation, insufficient stock.
- `422 Unprocessable Entity` — Zod schema validation failure.
- `429 Too Many Requests` — Rate limit / login brute-force threshold triggered.
- `500 Internal Server Error` — Unhandled server exception (stack trace never exposed in production).

### Standard Query Parameters for List Endpoints
- `page` (integer ≥ 1, default `1`)
- `limit` (integer 1–100, default `20`)
- `search` (trimmed search string)
- `sortBy` (whitelisted field name per module)
- `sortOrder` (`asc` | `desc`, default `desc`)
- `fromDate` / `toDate` (ISO-8601 UTC date strings)

---

## 3. Complete Endpoint Catalog (`/api/v1`)

### System Health & Metadata
| Method | Endpoint | Auth / Permission | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/health` | Public | Liveness probe (uptime, version) |
| `GET` | `/health/ready` | Public | Readiness probe (MongoDB Atlas ping) |

### Module 01: Authentication, Users & Roles
| Method | Endpoint | Permission | Purpose |
| :--- | :--- | :--- | :--- |
| `POST` | `/auth/login` | Public (Rate-Limited) | Authenticate; returns access token + HTTP-only refresh & CSRF cookies |
| `POST` | `/auth/refresh` | Refresh Cookie + CSRF | Rotate refresh token & issue new access token |
| `POST` | `/auth/logout` | Authenticated | Revoke current refresh token family |
| `POST` | `/auth/logout-all` | Authenticated | Revoke all active sessions & increment `tokenVersion` |
| `GET` | `/auth/me` | Authenticated | Current user profile, role, permissions, linked doctor/employee ID |
| `PATCH` | `/auth/change-password` | Authenticated | Change own password (verifies current password) |
| `POST` | `/auth/forgot-password` | Public (Rate-Limited) | Generate hashed single-use reset token (constant-time safe response) |
| `POST` | `/auth/reset-password` | Public (Rate-Limited) | Verify reset token, update password, revoke active tokens |
| `GET` | `/users` | `users:read` | Paginated user list with role/status filters |
| `POST` | `/users` | `users:create` | Admin registers a new staff user with role |
| `GET` | `/users/:id` | `users:read` | User details & login activity summary |
| `PATCH` | `/users/:id` | `users:update` | Update user details/role (blocks self-role-change) |
| `PATCH` | `/users/:id/status` | `users:deactivate` | Activate or deactivate user account |
| `GET` | `/roles` | `roles:manage` | List roles and assigned permissions |
| `PATCH` | `/roles/:id/permissions` | `roles:manage` | Update role permission assignments (audited) |

### Module 02: Patient Management & Documents
| Method | Endpoint | Permission | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/patients` | `patients:read` | Search, filter, sort, paginate patients (role-scoped) |
| `POST` | `/patients` | `patients:create` | Register patient & auto-generate `PAT-YYYY-NNNNNN` |
| `GET` | `/patients/:id` | `patients:read` | Patient full profile (clinical tabs stripped for non-clinical roles) |
| `PATCH` | `/patients/:id` | `patients:update` | Update patient demographics, contacts, status |
| `DELETE` | `/patients/:id` | `patients:deactivate` | Soft-archive patient record |
| `GET` | `/patients/:id/history` | `patients:read` | Consolidated chronological timeline (visits, EMR, labs, Rx, admissions) |
| `GET` | `/patients/:id/documents` | `patients:documents_read` | List patient documents (clinical docs hidden from Receptionist) |
| `POST` | `/patients/:id/documents` | `patients:documents_upload` | Multipart upload with strict MIME/size validation |
| `GET` | `/patients/:id/documents/:docId/download` | `patients:documents_read` | Authorized secure file download stream |
| `DELETE` | `/patients/:id/documents/:docId` | `patients:documents_upload` | Soft-delete document metadata |

### Module 03: Doctor Management
| Method | Endpoint | Permission | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/doctors` | `doctors:read` | List/search doctors by department, specialization, availability |
| `POST` | `/doctors` | `doctors:create` | Create doctor profile linked to `User` (`DOCTOR`) & `Department` |
| `GET` | `/doctors/:id` | `doctors:read` | Doctor profile, schedule, and consultation fee |
| `PATCH` | `/doctors/:id` | `doctors:update` | Update specialization, department, consultation fee, active status |
| `PUT` | `/doctors/:id/schedule` | `doctors:schedule_manage` | Update weekly schedule & unavailable dates (Doctor: self only) |
| `GET` | `/doctors/:id/available-slots` | `appointments:read` | Compute open booking slots for a given date (`?date=YYYY-MM-DD`) |
| `GET` | `/doctors/:id/appointments` | `appointments:read` | Doctor's appointment history (Doctor: self only) |

### Module 04: Department Management
| Method | Endpoint | Permission | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/departments` | `departments:read` | List departments with optional active filter |
| `POST` | `/departments` | `departments:create` | Create department |
| `GET` | `/departments/:id` | `departments:read` | Department details, assigned doctors, staff, and operational stats |
| `PATCH` | `/departments/:id` | `departments:update` | Update department details or head doctor |
| `PATCH` | `/departments/:id/status` | `departments:deactivate` | Activate/deactivate department |

### Module 05: Appointment Management
| Method | Endpoint | Permission | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/appointments` | `appointments:read` | Paginated & calendar-range appointment list (`fromDate`, `toDate`, `doctorId`, `status`) |
| `POST` | `/appointments` | `appointments:create` | Book appointment (backend schedule & overlap validation) |
| `GET` | `/appointments/:id` | `appointments:read` | Appointment details & status history |
| `PATCH` | `/appointments/:id/reschedule` | `appointments:reschedule` | Reschedule appointment with full conflict re-validation |
| `PATCH` | `/appointments/:id/status` | `appointments:status_update` | Advance workflow status (`Confirmed`, `Checked In`, `In Progress`, `Completed`, `No Show`) |
| `POST` | `/appointments/:id/cancel` | `appointments:cancel` | Cancel appointment with mandatory reason & notification |

### Module 06: Electronic Medical Records (EMR), Nursing Notes & Prescriptions
| Method | Endpoint | Permission | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/medical-records` | `emr:read` | List medical records (filtered by `patientId`, `doctorId`, scoped) |
| `POST` | `/medical-records` | `emr:create` | Doctor creates consultation/diagnosis record |
| `GET` | `/medical-records/:id` | `emr:read` | Full clinical record with amendment history |
| `POST` | `/medical-records/:id/amend` | `emr:amend` | Append versioned clinical amendment (no silent overwrite) |
| `GET` | `/nursing-notes` | `nursing_notes:read` | List nursing observations for patient/admission |
| `POST` | `/nursing-notes` | `nursing_notes:create` | Nurse records vitals, observations & care notes |
| `PATCH` | `/nursing-notes/:id` | `nursing_notes:update` | Nurse updates own note within shift window (audited) |
| `GET` | `/prescriptions` | `prescriptions:read` | List prescriptions (Pharmacist sees dispensing queue) |
| `POST` | `/prescriptions` | `prescriptions:create` | Doctor issues prescription linked to EMR |
| `GET` | `/prescriptions/:id` | `prescriptions:read` | Prescription line items & dispensing status |

### Module 07: Laboratory Management
| Method | Endpoint | Permission | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/lab-tests` | `lab_tests:read` | List laboratory test catalog & authoritative prices |
| `POST` | `/lab-tests` | `lab_tests:manage` | Create laboratory test definition |
| `PATCH` | `/lab-tests/:id` | `lab_tests:manage` | Update test parameters, reference ranges, or price |
| `GET` | `/lab-requests` | `lab_requests:read` | Filter lab requests by status, priority, patient, doctor |
| `POST` | `/lab-requests` | `lab_requests:create` | Doctor orders a lab test |
| `GET` | `/lab-requests/:id` | `lab_requests:read` | Lab request details + attached result |
| `PATCH` | `/lab-requests/:id/status` | `lab_requests:process` | Record sample collection, start processing, or cancel |
| `POST` | `/lab-requests/:id/result` | `lab_results:enter` | Lab staff enters structured test results |
| `PATCH` | `/lab-requests/:id/verify` | `lab_results:verify` | Verify result & trigger Doctor notification |
| `GET` | `/lab-requests/:id/report` | `lab_results:read` | Structured report payload for printable Lab Report view |

### Module 08: Pharmacy Management
| Method | Endpoint | Permission | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` / `POST` / `PATCH` | `/pharmacy/categories` (`/:id`) | `pharmacy:read` / `pharmacy:manage` | Manage medicine categories |
| `GET` / `POST` / `PATCH` | `/pharmacy/suppliers` (`/:id`) | `pharmacy:read` / `pharmacy:manage` | Manage medicine suppliers |
| `GET` | `/pharmacy/medicines` | `pharmacy:read` | Search/filter inventory, low-stock & expiring filters |
| `POST` | `/pharmacy/medicines` | `pharmacy:manage` | Register medicine SKU & initial batch |
| `PATCH` | `/pharmacy/medicines/:id` | `pharmacy:manage` | Update medicine metadata, price, reorder level |
| `POST` | `/pharmacy/medicines/:id/stock-adjustment` | `pharmacy:stock_adjust` | Restock/adjust/write-off inventory (atomic + movement log) |
| `POST` | `/pharmacy/prescriptions/:id/dispense` | `prescriptions:dispense` | Atomically dispense Rx, deduct stock & log movement |
| `GET` | `/pharmacy/stock-movements` | `pharmacy:movements_read` | Filterable immutable stock ledger |
| `GET` | `/pharmacy/alerts` | `pharmacy:read` | Active low-stock and expiring-soon medicine alerts |

### Module 09: Billing & Payment Management
| Method | Endpoint | Permission | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/invoices` | `invoices:read` | List/filter invoices by patient, status, date range |
| `GET` | `/invoices/unbilled-charges/:patientId` | `invoices:create` | Fetch unbilled authoritative consultations, labs, dispensed Rx, admissions |
| `POST` | `/invoices` | `invoices:create` | Generate invoice computing all prices/totals strictly on backend |
| `GET` | `/invoices/:id` | `invoices:read` | Invoice details, line items, and payment history (printable view) |
| `PATCH` | `/invoices/:id/cancel` | `invoices:cancel` | Cancel unpaid invoice (audited) |
| `GET` | `/payments` | `payments:read` | List/filter payment transactions |
| `POST` | `/payments` | `payments:record` | Record full/partial payment (atomic invoice balance update) |
| `POST` | `/payments/:id/refund` | `payments:refund` | Record authorized refund & update invoice status |
| `GET` | `/payments/:id/receipt` | `payments:read` | Structured receipt payload (`RCP-*`) for printing |

### Module 10: Inpatient & Outpatient Management
| Method | Endpoint | Permission | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` / `POST` / `PATCH` | `/outpatient-visits` (`/:id`) | `visits:read` / `visits:create` / `visits:update` | Manage outpatient visits & triage vitals |
| `GET` / `POST` / `PATCH` | `/wards` (`/:id`) | `wards_beds:read` / `wards_beds:manage` | Manage hospital wards & daily rates |
| `GET` / `POST` / `PATCH` | `/beds` (`/:id`) | `wards_beds:read` / `wards_beds:manage` | Manage beds & maintenance status |
| `GET` | `/admissions` | `admissions:read` | List current & historical inpatient admissions |
| `POST` | `/admissions` | `admissions:create` | Admit patient & atomically allocate available bed |
| `GET` | `/admissions/:id` | `admissions:read` | Admission details, bed history, assigned nurses |
| `PATCH` | `/admissions/:id/transfer` | `admissions:transfer` | Atomically transfer patient to another available bed |
| `POST` | `/admissions/:id/discharge` | `admissions:discharge` | Discharge patient, save summary, atomically release bed |

### Module 11: Staff Management
| Method | Endpoint | Permission | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` / `POST` / `GET/:id` / `PATCH/:id` | `/employees` | `employees:read` / `employees:manage` | Employee directory & profile management |
| `GET` / `POST` / `PATCH/:id` | `/attendance` | `attendance:read` / `attendance:manage` | Daily check-in/out & attendance status (Self or Admin) |
| `GET` | `/leaves` | `leaves:request` / `leaves:approve` | List leave requests (Self or Admin full view) |
| `POST` | `/leaves` | `leaves:request` | Submit leave request with overlap check |
| `PATCH` | `/leaves/:id/review` | `leaves:approve` | Admin approves or rejects leave request |

### Module 12: Dashboards, Reports, Notifications & Audit Logs
| Method | Endpoint | Permission | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/dashboards/summary` | Authenticated (Role-Dispatched) | Real-time MongoDB aggregated KPIs tailored to caller's role |
| `GET` | `/reports/:type` | Role-Scoped Report Permission | Types: `patients`, `appointments`, `doctors`, `revenue`, `pharmacy`, `laboratory`, `staff`, `admissions`, `payments` |
| `GET` | `/reports/:type/export` | Role-Scoped Report Permission | Export filtered report as CSV (`?format=csv`) |
| `GET` | `/notifications` | `notifications:read_self` | Paginated in-app notifications + unread count |
| `PATCH` | `/notifications/:id/read` | `notifications:update_self` | Mark notification as read |
| `PATCH` | `/notifications/read-all` | `notifications:update_self` | Mark all caller's notifications as read |
| `GET` | `/audit-logs` | `audit_logs:read` (Admin Only) | Filterable security & clinical audit log viewer |
