# Role-Based Access Control (RBAC) Permission Matrix — Hospital Management System (HMS)

**Document Version:** 1.0  
**Phase:** Phase 01 — Requirement Analysis and Project Inspection

---

## 1. Authorization Philosophy & Enforcement Rules

The HMS implements **Defense-in-Depth Authorization** combining **Role-Based Access Control (RBAC)** with **Object-Level Access Control (OBAC / ABAC)**:

1. **Zero Frontend Trust:** Frontend route guards and sidebar visibility strictly improve UX. Every protected API endpoint independently validates JWT authenticity, checks required permission(s) via `authorizePermission(...)`, and enforces object ownership/assignment in the Service layer.
2. **Principle of Least Privilege:** Every role receives only the minimum permissions necessary to perform its clinical or operational duties.
3. **Database-Backed Permissions:** Roles (`Roles` collection) map to canonical `resource:action` permissions (`Permissions` collection), seeded idempotently at startup and cached safely with cache invalidation on role updates.
4. **Anti-Privilege-Escalation Guardrails:**
   - No user may update their own `roleId`, `permissions`, or `isActive` status—even an Administrator cannot self-demote or deactivate the last active Administrator.
   - Only Administrators may create users, assign roles, or view system-wide audit logs.
   - Clinical records (EMR diagnoses, prescriptions, verified lab results) can never be authored by administrative or financial roles (Receptionist, Accountant).

---

## 2. The Seven System Roles

| Role Code | Display Name | Primary Scope |
| :--- | :--- | :--- |
| `ADMIN` | Administrator | Full system administration, user/role management, departments, staff, analytics, audit logs, settings. |
| `DOCTOR` | Doctor | Assigned patients, consultations, EMR diagnoses, prescriptions, lab test requests/results, own schedule & appointments. |
| `NURSE` | Nurse | Assigned patients (especially inpatients), vitals, nursing notes, care observations, ward/bed occupancy views. |
| `RECEPTIONIST` | Receptionist | Patient registration/demographics, appointments, outpatient visits, admission/discharge admin coordination. |
| `LAB_STAFF` | Laboratory Staff | Lab test catalog viewing, lab requests queue, sample collection, result entry, verification, lab reports. |
| `PHARMACIST` | Pharmacist | Medicine categories, suppliers, inventory, stock movements, expiry/low-stock alerts, prescription dispensing. |
| `ACCOUNTANT` | Accountant | Invoices, consultation/lab/pharmacy/admission billing, payment recording, refunds, financial & revenue reports. |

---

## 3. Master RBAC Permission Matrix

**Legend:**
- `Full` — Unrestricted access to the action across the hospital.
- `Scoped` — Access restricted by **Object-Level Authorization** (detailed in §4).
- `Self` — Access restricted strictly to the authenticated user's own profile/schedule/records.
- `Read-Only` — View/list access only (no mutation).
- `—` — Strictly Denied (HTTP `403 Forbidden`).

| Module | Permission Key | Admin | Doctor | Nurse | Receptionist | Lab Staff | Pharmacist | Accountant |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Auth & Profile** | `profile:read_self` / `profile:update_self` | Self | Self | Self | Self | Self | Self | Self |
| **Users & Roles** | `users:read` | Full | — | — | — | — | — | — |
| | `users:create` / `users:update` / `users:deactivate` | Full | — | — | — | — | — | — |
| | `roles:manage` | Full | — | — | — | — | — | — |
| **Patients** | `patients:read` | Full | Scoped | Scoped | Full | Scoped | Scoped | Scoped |
| | `patients:create` / `patients:update` | Full | — | — | Full | — | — | — |
| | `patients:deactivate` | Full | — | — | — | — | — | — |
| | `patients:documents_read` | Full | Scoped | Scoped | Scoped | Scoped | — | — |
| | `patients:documents_upload` | Full | Scoped | Scoped | Full | Scoped | — | — |
| **Doctors** | `doctors:read` | Full | Full | Full | Full | Read-Only | Read-Only | Read-Only |
| | `doctors:create` / `doctors:update` / `doctors:deactivate` | Full | — | — | — | — | — | — |
| | `doctors:schedule_manage` | Full | Self | — | — | — | — | — |
| **Departments** | `departments:read` | Full | Full | Full | Full | Full | Full | Full |
| | `departments:create` / `departments:update` / `departments:deactivate` | Full | — | — | — | — | — | — |
| **Appointments** | `appointments:read` | Full | Scoped | Scoped | Full | — | — | Scoped |
| | `appointments:create` / `appointments:reschedule` / `appointments:cancel` | Full | Scoped | — | Full | — | — | — |
| | `appointments:status_update` | Full | Scoped | Scoped | Full | — | — | — |
| **Outpatient & Inpatient** | `visits:read` | Full | Scoped | Scoped | Full | — | — | Scoped |
| | `visits:create` / `visits:update` | Full | Scoped | Scoped | Full | — | — | — |
| | `wards_beds:read` | Full | Full | Full | Full | — | — | Full |
| | `wards_beds:manage` | Full | — | — | — | — | — | — |
| | `admissions:read` | Full | Scoped | Scoped | Full | — | — | Full |
| | `admissions:create` / `admissions:transfer` / `admissions:discharge` | Full | Scoped | — | Full | — | — | — |
| **EMR & Nursing** | `emr:read` | Full* | Scoped | Scoped | — | — | — | — |
| | `emr:create` / `emr:amend` | — | Scoped | — | — | — | — | — |
| | `nursing_notes:read` | Full* | Scoped | Scoped | — | — | — | — |
| | `nursing_notes:create` / `nursing_notes:update` | — | — | Scoped | — | — | — | — |
| **Prescriptions** | `prescriptions:read` | Full* | Scoped | Scoped | — | — | Full | Scoped |
| | `prescriptions:create` | — | Scoped | — | — | — | — | — |
| | `prescriptions:dispense` | — | — | — | — | — | Full | — |
| **Laboratory** | `lab_tests:read` | Full | Full | Full | Read-Only | Full | — | Full |
| | `lab_tests:manage` | Full | — | — | — | Full | — | — |
| | `lab_requests:read` | Full | Scoped | Scoped | — | Full | — | Scoped |
| | `lab_requests:create` | — | Scoped | — | — | — | — | — |
| | `lab_requests:process` (collect sample, update status) | — | — | — | — | Full | — | — |
| | `lab_results:enter` / `lab_results:verify` | — | — | — | — | Full | — | — |
| | `lab_results:read` | Full* | Scoped | Scoped | — | Full | — | — |
| **Pharmacy** | `pharmacy:read` (medicines, categories, suppliers) | Full | Read-Only | Read-Only | — | — | Full | Read-Only |
| | `pharmacy:manage` (catalog, categories, suppliers) | Full | — | — | — | — | Full | — |
| | `pharmacy:stock_adjust` | Full | — | — | — | — | Full | — |
| | `pharmacy:movements_read` | Full | — | — | — | — | Full | Read-Only |
| **Billing & Payments** | `invoices:read` | Full | — | — | Scoped | — | — | Full |
| | `invoices:create` / `invoices:update` / `invoices:cancel` | Full | — | — | — | — | — | Full |
| | `payments:read` / `payments:record` / `payments:refund` | Full | — | — | — | — | — | Full |
| **Staff & HR** | `employees:read` / `employees:manage` | Full | — | — | — | — | — | — |
| | `attendance:read` / `attendance:manage` | Full | Self | Self | Self | Self | Self | Self |
| | `leaves:request` | Self | Self | Self | Self | Self | Self | Self |
| | `leaves:approve` | Full | — | — | — | — | — | — |
| **Reports & Analytics** | `reports:system_overview` | Full | — | — | — | — | — | — |
| | `reports:clinical` (patient, appointment, doctor, admission) | Full | Scoped | — | Scoped | — | — | — |
| | `reports:laboratory` | Full | — | — | — | Full | — | — |
| | `reports:pharmacy` | Full | — | — | — | — | Full | — |
| | `reports:financial` (revenue, payment) | Full | — | — | — | — | — | Full |
| | `reports:staff` | Full | — | — | — | — | — | — |
| **Audit & System** | `audit_logs:read` | Full | — | — | — | — | — | — |
| | `notifications:read_self` / `notifications:update_self` | Self | Self | Self | Self | Self | Self | Self |
| | `system:settings_manage` | Full | — | — | — | — | — | — |

> **\*Note on Administrator Clinical Read Access:** Administrators can view operational metadata and audit trails for governance, while clinical creation/amendment (`emr:create`, `emr:amend`, `prescriptions:create`, `lab_results:enter/verify`, `nursing_notes:create`) is reserved strictly for licensed clinical/technical roles (`Doctor`, `Nurse`, `Lab Staff`). Any admin access to clinical records is logged in `AuditLogs`.

---

## 4. Object-Level & Contextual Authorization Rules

RBAC permissions alone are insufficient in healthcare. The Service layer enforces these mandatory contextual checks:

1. **Doctor Scope (`DOCTOR`):**
   - **Assigned Patients:** A Doctor can access full clinical history (`EMR`, `Prescriptions`, `LabResults`, `NursingNotes`, clinical documents) only for patients who have an appointment, outpatient visit, active/past admission, or prior consultation assigned to that Doctor (or same department consultation referral).
   - **Appointments & Schedules:** A Doctor can view and update status (`In Progress`, `Completed`, `No Show`) only for appointments where `appointment.doctorId === req.user.doctorProfileId`, and can manage only their own weekly schedule.
   - **EMR Amendments:** Only the authoring Doctor (or a Doctor assigned to the patient's active care episode) may submit a clinical amendment; original record snapshots remain immutable.

2. **Nurse Scope (`NURSE`):**
   - **Assigned Patients & Inpatients:** Nurses can view patient demographics, vitals, active prescriptions (for administration verification), and record `NursingNotes` for patients in their assigned ward/department or explicitly listed in `admission.assignedNurseIds`.
   - **No Diagnostic or Prescribing Authority:** Nurses cannot create medical diagnoses, issue prescriptions, or order lab tests.

3. **Receptionist Scope (`RECEPTIONIST`):**
   - **Demographics vs. Clinical Boundary:** Receptionists have full access to patient demographics, contact/emergency details, administrative documents (ID cards, consent forms), appointments, outpatient check-ins, and admission/discharge administrative workflows.
   - **Zero Clinical Access:** Receptionist endpoints and serializers strip clinical fields (`EMR`, diagnoses, doctor notes, lab results, prescriptions). Even if a Receptionist guesses a `/api/v1/medical-records/:id` URL, the backend returns `403 Forbidden`.

4. **Laboratory Staff Scope (`LAB_STAFF`):**
   - Can view minimal patient identifiers (Patient ID, name, DOB, gender) strictly for patients referenced by a `LabRequest`.
   - Cannot view unrelated patient EMRs, billing records, or pharmacy inventory.
   - Verification guardrail: When configuring dual-check mode (optional setting), the staff member verifying a result is explicitly recorded alongside the technician who entered it.

5. **Pharmacist Scope (`PHARMACIST`):**
   - Can view minimal patient identifiers strictly for patients with prescriptions to dispense.
   - Cannot edit diagnosis or alter prescribed drug/dosage—only record dispensed quantity, batch dispensed, and pharmacist notes.

6. **Accountant Scope (`ACCOUNTANT`):**
   - Can view minimal patient demographics plus billable metadata (appointment fee, lab test line items, dispensed medicine items, admission bed days) to generate invoices and record payments.
   - Cannot read sensitive clinical notes, diagnoses, or lab parameter values.

7. **Self-Service Scope (All Authenticated Roles):**
   - Every user can view their own `User` profile, change their own password, view their own `Attendance` and `LeaveRecords`, submit leave requests, and manage their own `Notifications`.

---

## 5. Implementation Pattern (Backend & Frontend)

### Backend Middleware Composition Example
```typescript
// Example: Doctor creating a medical record
router.post(
  '/',
  authenticate,                                   // 1. Valid JWT + Active User
  authorizePermission('emr:create'),              // 2. Role has emr:create (Doctor only)
  validateRequest(createMedicalRecordSchema),     // 3. Zod validation
  medicalRecordController.create                  // 4. Service enforces Doctor-Patient assignment
);
```

### Frontend Enforcement
- `ProtectedRoute`: Redirects unauthenticated users to `/login` (preserving intended destination).
- `PermissionGate`: Conditionally renders buttons, tabs, and action menus based on `usePermission('invoices:create')`.
- `navigation.ts`: Builds sidebar links dynamically so users never see dead/unauthorized modules.
- Direct URL access to an unauthorized frontend route displays a dedicated `403 Access Denied` screen while the backend simultaneously refuses any API calls.
