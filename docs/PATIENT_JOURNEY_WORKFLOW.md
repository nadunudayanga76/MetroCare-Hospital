# Complete Hospital Patient Journey — End-to-End Operational Workflow

This document describes the fully integrated, end-to-end patient workflow implemented in **MetroCare HMS** (MERN + TypeScript + MongoDB Atlas `Hospital_management_system`). Every stage is connected through foreign-key relationships, backend RBAC, MongoDB transactions, in-app notifications, and audit logs.

---

## 1. Visual End-to-End Flow

```mermaid
flowchart TD
    A["Landing Page (/)"] --> B{"New or Existing User?"}
    B -- "New Patient" --> C["Patient Self-Registration (/register)<br/>Auto PAT-YYYY-NNNNNN + PATIENT Role"]
    B -- "Existing Patient / Staff" --> D["Unified Login (/login)"]
    C --> E["Step 1: Book Appointment<br/>Dept -> Doctor -> Date -> Open Slot<br/>Status: Confirmed (APT-*)"]
    D --> E

    E --> F["Step 2: Patient Check-In (Receptionist)<br/>Status: Checked In<br/>Auto-creates OutpatientVisit (OPD-*, Waiting)<br/>Notifies Assigned Doctor"]

    F --> G["Step 3: Doctor Consultation (Doctor Dashboard)<br/>Checked-In Queue -> Consult Patient Modal<br/>Views History + Records Vitals, Symptoms, Diagnosis, Plan<br/>Creates EMR-* (Status: In Consultation)"]

    G --> H{"Lab Test Required?"}
    H -- "Yes" --> I["Step 4: Laboratory Workflow (Lab Staff)<br/>Requested -> Sample Collected (SMP-*)<br/>-> Processing -> Enter Result -> Verified<br/>Doctor & Patient Notified"]
    H -- "No" --> J

    I --> J{"Medication Required?"}
    G --> J
    J -- "Yes" --> K["Step 5: Pharmacy Dispensing (Pharmacist)<br/>RX-* -> Expiry & Stock Guards<br/>Atomic Stock Deduction + StockMovement<br/>Server-Side Price Snapshot"]
    J -- "No" --> L

    K --> L["Step 6: Invoice Generation (Accountant)<br/>Lookup by OPD-* or PAT-*<br/>Auto-pulls Unbilled Consult + Lab + Rx<br/>Server-Priced INV-* (Status: Pending)"]

    L --> M{"Payment Channel"}
    M -- "Online (Patient Portal)" --> N["Step 7A: Patient Clicks 'Pay Now'<br/>Card / Bank Transfer + Slip Reference<br/>Payment Status: Pending Verification<br/>Accountant Notified"]
    N --> O["Step 7B: Accountant Verification<br/>Reviews Reference -> Verify & Approve / Reject"]
    M -- "Walk-In Cashier Desk" --> P["Step 7: Accountant Records Cash/Card/Bank<br/>Direct Verified Receipt (RCP-*)"]

    O -- "Approved" --> Q{"Full Balance Paid?"}
    O -- "Rejected" --> N
    P --> Q

    Q -- "Partial" --> R["Invoice: Partially Paid<br/>Balance Updated"]
    R --> M
    Q -- "Full ($0 Due)" --> S["Step 8: Auto Completion & History<br/>Invoice: Paid + Receipt (RCP-*)<br/>OutpatientVisit & Appointment -> Completed<br/>Full Traceable Journey + Reports + Audit Logs"]
```

---

## 2. Cross-Department Sequence Diagram

```mermaid
sequenceDiagram
    actor Patient
    actor Receptionist
    actor Doctor
    actor LabStaff as Lab Staff
    actor Pharmacist
    actor Accountant
    database MongoDB as MongoDB Atlas

    Patient->>MongoDB: POST /auth/register-patient (PAT-*)
    Patient->>MongoDB: POST /appointments (APT-*, Confirmed)
    Receptionist->>MongoDB: PATCH /appointments/:id/status (Checked In)
    MongoDB-->>Doctor: Auto-create OPD-* (Waiting) + Notification
    Doctor->>MongoDB: POST /medical-records (EMR-*, linked to OPD-*)
    opt Laboratory Investigation
        Doctor->>MongoDB: POST /lab-requests (LAB-*, linked to OPD-*)
        LabStaff->>MongoDB: Sample Collected -> Processing -> Enter Result -> Verify
        MongoDB-->>Doctor: Verified Lab Result Notification
    end
    opt Prescription & Pharmacy
        Doctor->>MongoDB: POST /prescriptions (RX-*, linked to OPD-*)
        Pharmacist->>MongoDB: POST /pharmacy/prescriptions/:id/dispense (Atomic Stock Update)
    end
    Accountant->>MongoDB: GET /invoices/unbilled-charges/:opdOrPatId
    Accountant->>MongoDB: POST /invoices (Server-Priced INV-*, Pending)
    alt Online Patient Payment + Verification
        Patient->>MongoDB: POST /payments/patient-submit (Pending Verification)
        MongoDB-->>Accountant: Notification (Payment Awaiting Verification)
        Accountant->>MongoDB: PATCH /payments/:id/verify (Approve -> Verified)
        MongoDB-->>Patient: Notification (Receipt RCP-* Issued)
    else Walk-In Hospital Cashier
        Accountant->>MongoDB: POST /payments (Direct Verified RCP-*)
    end
    MongoDB->>MongoDB: Invoice Paid -> Auto-Complete OPD-* & APT-*
    Patient->>MongoDB: Views Complete History, Lab Reports, Rx & Paid Receipts
```

---

## 3. Record Traceability Chain

Every operational record links back to the same patient and visit inside MongoDB (`Hospital_management_system`):

| Stage | Collection | Generated ID | Foreign Keys |
| :--- | :--- | :--- | :--- |
| Registration | `Patients` / `Users` | `PAT-YYYY-NNNNNN` | `Patient.userId -> User._id` |
| Booking | `Appointments` | `APT-YYYY-NNNNNN` | `patientId`, `doctorId`, `departmentId` |
| Check-In | `OutpatientVisits` | `OPD-YYYY-NNNNNN` | `patientId`, `doctorId`, `appointmentId` |
| Consultation | `MedicalRecords` | `EMR-YYYY-NNNNNN` | `patientId`, `doctorId`, `appointmentId`, `outpatientVisitId` |
| Laboratory | `LabRequests` / `LabResults` | `LAB-YYYY-NNNNNN` / `SMP-*` | `patientId`, `doctorId`, `medicalRecordId`, `outpatientVisitId` |
| Pharmacy | `Prescriptions` / `StockMovements` | `RX-YYYY-NNNNNN` | `patientId`, `doctorId`, `medicalRecordId`, `outpatientVisitId` |
| Billing | `Invoices` / `InvoiceItems` | `INV-YYYY-NNNNNN` | `patientId`, `appointmentId`, `outpatientVisitId`, `admissionId` |
| Payment | `Payments` | `RCP-YYYY-NNNNNN` | `invoiceId`, `patientId`, `recordedBy`, `verifiedBy` |

---

## 4. Step-by-Step Operational Guide

### Step 1 — Patient Registration & Appointment Booking
- **Actors:** Patient (self-service) or Receptionist (`reception`).
- **Actions:**
  1. New patients sign up at `/register` with their chosen username (min 2 chars), email, and password (min 8 chars + uppercase, lowercase, number, symbol). The backend hardcodes the `PATIENT` role and generates a unique `PAT-*` ID.
  2. Select **Department → Doctor → Date → Available Time Slot → Reason** and click **Confirm Booking**.
  3. Backend validates doctor working hours and blocks overlapping bookings (`409 SLOT_CONFLICT`), saves the appointment as **`Confirmed`**, and displays a printable **Appointment Confirmation Slip**.

### Step 2 — Patient Check-In
- **Actor:** Receptionist (`reception`).
- **Actions:** Open **Appointments**, locate the confirmed `APT-*` booking, and click **Check In**.
- **Automation:** Transitions appointment to **`Checked In`**, automatically creates a linked `OutpatientVisit` (`OPD-*`, status **`Waiting`**), places the patient in the Doctor's waiting queue, and sends an in-app notification to the assigned Doctor.

### Step 3 — Doctor Consultation
- **Actor:** Doctor (`dr.patel`).
- **Actions:** On the **Doctor Dashboard**, click **Consult Patient** in the **Checked-In Patient Waiting Queue**.
- **Capabilities:**
  - Automatically displays patient medical history (allergies, chronic conditions, previous EMRs).
  - Records Chief Complaint, Symptoms, Vitals, Clinical Observations, Diagnosis, Treatment Plan, and Doctor Notes.
  - Optionally creates linked **Lab Test Orders** (Step 4) and **Digital Prescriptions** (Step 5) from the same consultation modal.
  - Transitions visit to **`In Consultation`** and appointment to **`In Progress`**.

### Step 4 — Laboratory Investigation *(Optional)*
- **Actors:** Laboratory Staff (`labstaff`) → Doctor (`dr.patel`).
- **Lifecycle:** `Requested` → **Collect Sample** (`Sample Collected`, `SMP-*`) → **Start Processing** (`Processing`) → **Enter Result** (`Completed`) → **Verify Result** (`Verified`).
- **Automation:** Verified results appear immediately in the Doctor's **Verified Lab Results Ready** panel and the Patient's portal. Doctors can append versioned EMR amendments without overwriting clinical history.

### Step 5 — Prescription & Pharmacy Processing *(Optional)*
- **Actor:** Pharmacist (`pharmacist`).
- **Actions:** Open **Pharmacy → Prescriptions** and click **Dispense**.
- **Safeguards:** Server atomically deducts medicine stock, blocks expired (`409 MEDICINE_EXPIRED`) or insufficient-stock batches (`409 INSUFFICIENT_STOCK`), records an immutable `StockMovement`, and snapshots server-side pricing.

### Step 6 — Billing & Invoice Generation
- **Actor:** Accountant (`accountant`).
- **Actions:** Open **Billing & Payments → Generate Invoice**, search by **`OPD-*`** Visit ID or **`PAT-*`** Patient ID, select unbilled Consultation, Laboratory, Pharmacy, or Admission charges, and click **Generate Invoice**.
- **Safeguards:** All unit prices, discounts, taxes, and totals are computed strictly on the backend; already-billed items cannot be invoiced twice.

### Step 7 — Payment Processing & Accountant Verification
- **Path A — Online Patient Portal Payment + Accountant Verification:**
  1. **Step 7A (Patient):** From **Patient Dashboard** or **Billing & Payments**, click **Pay Now** on any unpaid invoice, enter amount (full or partial), choose `Card` or `Bank Transfer`, enter the transaction/slip reference, and submit. Payment is saved as **`Pending Verification`** and Accountants are notified.
  2. **Step 7B (Accountant):** From **Accountant Dashboard** (*Patient Payments Awaiting Verification*) or **Billing & Payments → Payment Receipts Ledger**, click **Verify & Approve** (or **Reject**). Approval atomically updates the invoice balance and notifies the patient.
- **Path B — Walk-In Hospital Cashier:**
  - Accountant clicks **Record Payment** directly on the invoice for Cash, Card, or Bank Transfer.

### Step 8 — Automatic Visit Completion, History & Analytics
- Once an invoice reaches **`Paid`** (`$0.00` balance), the linked **`OutpatientVisit` (`OPD-*`)** and **`Appointment` (`APT-*`)** automatically transition to **`Completed`**.
- **Patient Portal:** Patients view only their own medical history, verified lab reports, prescriptions, and printable paid receipts (strict object-level RBAC).
- **Staff Journey View:** Staff open **Inpatient & Wards → Outpatient Visits → View Journey** (`GET /api/v1/outpatient-visits/:id/journey`) to inspect the complete visit timeline filtered by role permissions.
- **Administration (`admin`):** Live hospital KPIs, 9 MongoDB-aggregated reports (CSV/Print export), and PHI-redacted Audit Logs track every action across the lifecycle.
