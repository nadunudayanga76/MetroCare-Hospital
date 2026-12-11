# MongoDB Atlas Database Design — Hospital Management System (HMS)

**Document Version:** 1.0  
**Phase:** Phase 01 — Requirement Analysis and Project Inspection  
**Database Engine:** MongoDB Atlas (Mongoose ODM, Strict Mode)

---

## 1. Data Modeling Principles

1. **Normalized Reference-First Architecture:** All 27 core domain collections (plus 5 operational/clinical supporting collections) are separated cleanly using `ObjectId` references rather than stuffing unrelated hospital domains into monolithic documents.
2. **Bounded Documents Only:** No unbounded embedded arrays. Growing sequences (`StockMovements`, `InvoiceItems`, `Payments`, `Attendance`, `AuditLogs`, `NursingNotes`, `PatientDocuments`) live in dedicated collections with indexed foreign keys.
3. **Timestamps & Soft Deletion:** Every domain collection enables `{ timestamps: true }`. Operational/clinical entities use `isActive` / `isDeleted` / `archivedAt` soft-archival rather than hard deletes to preserve referential integrity and legal/audit history.
4. **Immutable Clinical & Financial Ledgers:** `AuditLogs`, `StockMovements`, and finalized `Payments` are append-only. Finalized `MedicalRecords` record edits via an immutable `amendments` sub-log rather than silent overwrites.
5. **Multi-Document ACID Transactions:** Used on MongoDB Atlas replica sets for:
   - Pharmacy prescription dispensing (`Medicines` stock deduction + `Prescription` status update + `StockMovements` ledger entry).
   - Inpatient bed allocation, transfer, and discharge (`Beds` occupancy status + `Admissions` record).
   - Payment recording & refunds (`Payments` creation + `Invoices` paidAmount/balance/status recalculation).
   - Invoice creation (`Invoices` + `InvoiceItems` + marking source items billed).
6. **Atomic Sequential Business IDs:** Managed via a `Counters` collection using atomic `findOneAndUpdate(..., { $inc: { seq: 1 } }, { upsert: true, new: true })` to generate collision-free human-readable IDs (`PAT-YYYY-NNNNNN`, `APT-YYYY-NNNNNN`, `ADM-YYYY-NNNNNN`, `LAB-YYYY-NNNNNN`, `RX-YYYY-NNNNNN`, `INV-YYYY-NNNNNN`, `RCP-YYYY-NNNNNN`, `EMP-YYYY-NNNN`).

---

## 2. Entity-Relationship (ER) Diagram

```mermaid
erDiagram
    ROLES ||--o{ USERS : assigns
    ROLES }o--o{ PERMISSIONS : grants
    USERS ||--o{ REFRESH_TOKENS : owns
    USERS ||--o| DOCTORS : links_to
    USERS ||--o| EMPLOYEES : links_to
    USERS ||--o{ NOTIFICATIONS : receives
    USERS ||--o{ AUDIT_LOGS : performs

    DEPARTMENTS ||--o{ DOCTORS : houses
    DEPARTMENTS ||--o{ EMPLOYEES : employs
    DEPARTMENTS ||--o{ WARDS : manages
    DEPARTMENTS ||--o{ APPOINTMENTS : categorizes

    PATIENTS ||--o{ PATIENT_DOCUMENTS : has
    PATIENTS ||--o{ APPOINTMENTS : books
    PATIENTS ||--o{ OUTPATIENT_VISITS : attends
    PATIENTS ||--o{ ADMISSIONS : admitted_in
    PATIENTS ||--o{ MEDICAL_RECORDS : owns
    PATIENTS ||--o{ NURSING_NOTES : receives
    PATIENTS ||--o{ PRESCRIPTIONS : prescribed
    PATIENTS ||--o{ LAB_REQUESTS : undergoes
    PATIENTS ||--o{ INVOICES : billed_by

    DOCTORS ||--o{ APPOINTMENTS : conducts
    DOCTORS ||--o{ OUTPATIENT_VISITS : treats
    DOCTORS ||--o{ ADMISSIONS : supervises
    DOCTORS ||--o{ MEDICAL_RECORDS : authors
    DOCTORS ||--o{ PRESCRIPTIONS : issues
    DOCTORS ||--o{ LAB_REQUESTS : orders

    WARDS ||--o{ BEDS : contains
    BEDS ||--o{ ADMISSIONS : allocates

    MEDICAL_RECORDS ||--o{ PRESCRIPTIONS : generates
    MEDICAL_RECORDS ||--o{ LAB_REQUESTS : triggers

    LABORATORY_TESTS ||--o{ LAB_REQUESTS : defines
    LAB_REQUESTS ||--o| LAB_RESULTS : produces

    MEDICINE_CATEGORIES ||--o{ MEDICINES : classifies
    SUPPLIERS ||--o{ MEDICINES : supplies
    MEDICINES ||--o{ STOCK_MOVEMENTS : tracks
    PRESCRIPTIONS ||--o{ STOCK_MOVEMENTS : dispenses

    INVOICES ||--o{ INVOICE_ITEMS : contains
    INVOICES ||--o{ PAYMENTS : settled_by

    EMPLOYEES ||--o{ ATTENDANCE : logs
    EMPLOYEES ||--o{ LEAVE_RECORDS : requests
```

---

## 3. Collection Specifications (27 Core + 5 Supporting Collections)

### A. Authentication, RBAC & System Governance

#### 1. `Permissions` (`permissions`)
- `_id`: ObjectId
- `key`: String (`unique`, `required`, e.g., `"patients:create"`, `"emr:amend"`)
- `module`: String (`required`, `index`)
- `description`: String
- `timestamps`: `createdAt`, `updatedAt`

#### 2. `Roles` (`roles`)
- `_id`: ObjectId
- `name`: String (`unique`, `required`, enum: `Administrator`, `Doctor`, `Nurse`, `Receptionist`, `Laboratory Staff`, `Pharmacist`, `Accountant`)
- `code`: String (`unique`, `required`, enum: `ADMIN`, `DOCTOR`, `NURSE`, `RECEPTIONIST`, `LAB_STAFF`, `PHARMACIST`, `ACCOUNTANT`)
- `description`: String
- `permissions`: `[ObjectId]` (ref `Permission`)
- `isSystemRole`: Boolean (`default: true`)
- `timestamps`: `createdAt`, `updatedAt`

#### 3. `Users` (`users`)
- `_id`: ObjectId
- `username`: String (`unique`, `lowercase`, `trim`, `required`)
- `email`: String (`unique`, `lowercase`, `trim`, `required`)
- `passwordHash`: String (`required`, `select: false`)
- `firstName`, `lastName`: String (`required`)
- `phone`: String
- `roleId`: ObjectId (ref `Role`, `required`, `index`)
- `departmentId`: ObjectId (ref `Department`, optional)
- `isActive`: Boolean (`default: true`, `index`)
- `failedLoginAttempts`: Number (`default: 0`)
- `lockUntil`: Date (nullable — brute-force lockout)
- `lastLoginAt`: Date
- `lastLoginIp`: String
- `lastActivityAt`: Date (idle session tracking)
- `passwordChangedAt`: Date
- `passwordResetTokenHash`: String (`select: false`)
- `passwordResetExpiresAt`: Date (`select: false`)
- `tokenVersion`: Number (`default: 0` — bumped on password reset/deactivation to invalidate active access tokens)
- `timestamps`: `createdAt`, `updatedAt`

#### 4. `RefreshTokens` (`refresh_tokens`) *(Supporting)*
- `_id`: ObjectId
- `userId`: ObjectId (ref `User`, `required`, `index`)
- `tokenHash`: String (`unique`, `required` — SHA-256 hash, never raw JWT)
- `familyId`: String (`required`, `index` — detects refresh token reuse attacks)
- `expiresAt`: Date (`required`, TTL index `expireAfterSeconds: 0`)
- `revokedAt`: Date (nullable)
- `replacedByTokenHash`: String (nullable)
- `ipAddress`, `userAgent`: String
- `timestamps`: `createdAt`, `updatedAt`

#### 5. `Counters` (`counters`) *(Supporting)*
- `_id`: String (e.g., `"PAT-2026"`, `"INV-2026"`)
- `seq`: Number (`default: 0`)

---

### B. Patients, Doctors & Departments

#### 6. `Departments` (`departments`)
- `_id`: ObjectId
- `code`: String (`unique`, `uppercase`, `required`, e.g., `"CARD"`, `"ORTH"`)
- `name`: String (`unique`, `required`)
- `description`: String
- `headDoctorId`: ObjectId (ref `Doctor`, optional)
- `location`: String
- `contactExtension`: String
- `isActive`: Boolean (`default: true`, `index`)
- `timestamps`: `createdAt`, `updatedAt`

#### 7. `Patients` (`patients`)
- `_id`: ObjectId
- `patientId`: String (`unique`, `required`, e.g., `"PAT-2026-000001"`)
- `firstName`, `lastName`: String (`required`)
- `dateOfBirth`: Date (`required`)
- `gender`: String (enum: `Male`, `Female`, `Other`, `required`)
- `bloodGroup`: String (enum: `A+`, `A-`, `B+`, `B-`, `AB+`, `AB-`, `O+`, `O-`, `Unknown`)
- `contactNumber`: String (`required`, `index`)
- `email`: String (`lowercase`, `trim`, sparse `index`)
- `address`: `{ street, city, state, postalCode, country }`
- `emergencyContact`: `{ name, relationship, phone }` (`required`)
- `medicalOverview`: `{ allergies: [String], chronicConditions: [String], notes: String }`
- `status`: String (enum: `Active`, `Inactive`, `Deceased`, `default: "Active"`, `index`)
- `registrationDate`: Date (`default: Date.now`)
- `registeredBy`: ObjectId (ref `User`, `required`)
- `isDeleted`: Boolean (`default: false`, `index`)
- `timestamps`: `createdAt`, `updatedAt`

#### 8. `PatientDocuments` (`patient_documents`) *(Supporting)*
- `_id`: ObjectId
- `patientId`: ObjectId (ref `Patient`, `required`, `index`)
- `category`: String (enum: `Identity`, `Referral`, `MedicalReport`, `LabExternal`, `Consent`, `Other`)
- `title`: String (`required`)
- `originalName`: String (`required`)
- `storageKey`: String (`unique`, `required`)
- `storageProvider`: String (enum: `local`, `s3`)
- `mimeType`: String (`required`)
- `sizeBytes`: Number (`required`)
- `isClinical`: Boolean (`default: false` — restricts Receptionist access to clinical documents)
- `uploadedBy`: ObjectId (ref `User`, `required`)
- `isDeleted`: Boolean (`default: false`)
- `timestamps`: `createdAt`, `updatedAt`

#### 9. `Doctors` (`doctors`)
- `_id`: ObjectId
- `doctorCode`: String (`unique`, `required`, e.g., `"DOC-0001"`)
- `userId`: ObjectId (ref `User`, `unique`, `required`)
- `departmentId`: ObjectId (ref `Department`, `required`, `index`)
- `licenseNumber`: String (`unique`, `required`)
- `specialization`: String (`required`, `index`)
- `qualifications`: `[String]`
- `experienceYears`: Number (`min: 0`)
- `consultationFee`: Number (`required`, `min: 0` — authoritative fee used by Billing)
- `bio`: String
- `availabilitySchedule`: `[{ dayOfWeek: 0..6, startTime: "HH:mm", endTime: "HH:mm", slotDurationMinutes: Number, isAvailable: Boolean }]`
- `unavailableDates`: `[{ date: Date, reason: String }]`
- `isActive`: Boolean (`default: true`, `index`)
- `timestamps`: `createdAt`, `updatedAt`

---

### C. Appointments, Outpatient & Inpatient Management

#### 10. `Appointments` (`appointments`)
- `_id`: ObjectId
- `appointmentNumber`: String (`unique`, `required`, e.g., `"APT-2026-000001"`)
- `patientId`: ObjectId (ref `Patient`, `required`, `index`)
- `doctorId`: ObjectId (ref `Doctor`, `required`, `index`)
- `departmentId`: ObjectId (ref `Department`, `required`, `index`)
- `scheduledStart`: Date (`required`, UTC, `index`)
- `scheduledEnd`: Date (`required`, UTC)
- `visitType`: String (enum: `Consultation`, `Follow-Up`, `Emergency`, `Procedure`)
- `reason`: String (`required`)
- `status`: String (enum: `Scheduled`, `Confirmed`, `Checked In`, `In Progress`, `Completed`, `Cancelled`, `No Show`, `default: "Scheduled"`, `index`)
- `statusHistory`: `[{ status, changedBy, changedAt, note }]`
- `cancellationReason`: String
- `consultationFeeSnapshot`: Number (captured from `Doctor.consultationFee` at booking/completion)
- `isBilled`: Boolean (`default: false`)
- `createdBy`: ObjectId (ref `User`, `required`)
- `timestamps`: `createdAt`, `updatedAt`

#### 11. `OutpatientVisits` (`outpatient_visits`) *(Supporting)*
- `_id`: ObjectId
- `visitNumber`: String (`unique`, `required`, e.g., `"OPD-2026-000001"`)
- `patientId`: ObjectId (ref `Patient`, `required`, `index`)
- `doctorId`: ObjectId (ref `Doctor`, `required`, `index`)
- `departmentId`: ObjectId (ref `Department`, `required`)
- `appointmentId`: ObjectId (ref `Appointment`, optional)
- `visitDate`: Date (`default: Date.now`, `index`)
- `chiefComplaint`: String
- `triageVitals`: `{ bloodPressure, heartRate, temperatureC, respiratoryRate, spo2, weightKg }`
- `status`: String (enum: `Waiting`, `In Consultation`, `Completed`, `Cancelled`)
- `registeredBy`: ObjectId (ref `User`, `required`)
- `timestamps`: `createdAt`, `updatedAt`

#### 12. `Wards` (`wards`)
- `_id`: ObjectId
- `code`: String (`unique`, `uppercase`, `required`)
- `name`: String (`unique`, `required`)
- `type`: String (enum: `General`, `ICU`, `NICU`, `Private`, `Semi-Private`, `Maternity`, `Emergency`, `Surgical`)
- `departmentId`: ObjectId (ref `Department`, `required`, `index`)
- `floor`: String
- `dailyRate`: Number (`required`, `min: 0` — authoritative daily charge used by Billing)
- `isActive`: Boolean (`default: true`)
- `timestamps`: `createdAt`, `updatedAt`

#### 13. `Beds` (`beds`)
- `_id`: ObjectId
- `wardId`: ObjectId (ref `Ward`, `required`, `index`)
- `bedNumber`: String (`required`) — unique compound index `{ wardId: 1, bedNumber: 1 }`
- `status`: String (enum: `Available`, `Occupied`, `Maintenance`, `Reserved`, `default: "Available"`, `index`)
- `currentAdmissionId`: ObjectId (ref `Admission`, nullable)
- `isActive`: Boolean (`default: true`)
- `timestamps`: `createdAt`, `updatedAt`

#### 14. `Admissions` (`admissions`)
- `_id`: ObjectId
- `admissionNumber`: String (`unique`, `required`, e.g., `"ADM-2026-000001"`)
- `patientId`: ObjectId (ref `Patient`, `required`, `index`)
- `admittingDoctorId`: ObjectId (ref `Doctor`, `required`, `index`)
- `assignedNurseIds`: `[ObjectId]` (ref `User`)
- `departmentId`: ObjectId (ref `Department`, `required`)
- `wardId`: ObjectId (ref `Ward`, `required`, `index`)
- `bedId`: ObjectId (ref `Bed`, `required`, `index`)
- `admissionDate`: Date (`default: Date.now`, `required`)
- `expectedDischargeDate`: Date
- `dischargeDate`: Date (nullable)
- `admissionReason`: String (`required`)
- `dischargeSummary`: String
- `status`: String (enum: `Admitted`, `Discharged`, `Transferred`, `Cancelled`, `default: "Admitted"`, `index`)
- `dailyRateSnapshot`: Number (`required`, captured from `Ward.dailyRate`)
- `transferHistory`: `[{ fromBedId, toBedId, transferredAt, transferredBy, reason }]`
- `isBilled`: Boolean (`default: false`)
- `admittedBy`, `dischargedBy`: ObjectId (ref `User`)
- `timestamps`: `createdAt`, `updatedAt`
- **Critical Partial Unique Indexes:**
  - `{ bedId: 1 }` with `partialFilterExpression: { status: "Admitted" }` → **database-level guarantee against duplicate active bed allocations**.
  - `{ patientId: 1 }` with `partialFilterExpression: { status: "Admitted" }` → prevents admitting an already-admitted patient concurrently.

---

### D. Clinical: EMR, Nursing Notes & Prescriptions

#### 15. `MedicalRecords` (`medical_records`)
- `_id`: ObjectId
- `recordNumber`: String (`unique`, `required`, e.g., `"EMR-2026-000001"`)
- `patientId`: ObjectId (ref `Patient`, `required`, `index`)
- `doctorId`: ObjectId (ref `Doctor`, `required`, `index`)
- `appointmentId`: ObjectId (ref `Appointment`, optional)
- `outpatientVisitId`: ObjectId (ref `OutpatientVisit`, optional)
- `admissionId`: ObjectId (ref `Admission`, optional)
- `visitDate`: Date (`default: Date.now`, `index`)
- `chiefComplaint`: String (`required`)
- `vitals`: `{ bloodPressure, heartRate, temperatureC, respiratoryRate, spo2, weightKg, heightCm }`
- `examinationNotes`: String
- `diagnoses`: `[{ code: String, description: String, type: "Primary" | "Secondary" }]`
- `treatmentPlan`: String
- `doctorNotes`: String
- `followUpDate`: Date
- `linkedLabRequestIds`: `[ObjectId]` (ref `LabRequest`)
- `linkedDocumentIds`: `[ObjectId]` (ref `PatientDocument`)
- `status`: String (enum: `Draft`, `Finalized`, `default: "Finalized"`)
- `version`: Number (`default: 1`)
- `amendments`: `[{ version, amendedBy, amendedAt, reason, changesSummary }]` (append-only clinical amendment trail)
- `timestamps`: `createdAt`, `updatedAt`

#### 16. `NursingNotes` (`nursing_notes`) *(Supporting)*
- `_id`: ObjectId
- `patientId`: ObjectId (ref `Patient`, `required`, `index`)
- `admissionId`: ObjectId (ref `Admission`, optional, `index`)
- `nurseUserId`: ObjectId (ref `User`, `required`)
- `recordedAt`: Date (`default: Date.now`, `index`)
- `vitals`: `{ bloodPressure, heartRate, temperatureC, respiratoryRate, spo2 }`
- `observationNotes`: String (`required`)
- `careActions`: String
- `medicationAdministered`: `[{ medicineName, dose, administeredAt, notes }]`
- `timestamps`: `createdAt`, `updatedAt`

#### 17. `Prescriptions` (`prescriptions`)
- `_id`: ObjectId
- `prescriptionNumber`: String (`unique`, `required`, e.g., `"RX-2026-000001"`)
- `patientId`: ObjectId (ref `Patient`, `required`, `index`)
- `doctorId`: ObjectId (ref `Doctor`, `required`, `index`)
- `medicalRecordId`: ObjectId (ref `MedicalRecord`, `required`, `index`)
- `items`: `[{ medicineId: ObjectId (ref Medicine), medicineNameSnapshot, dosage, frequency, durationDays, quantityPrescribed, quantityDispensed, instructions }]`
- `status`: String (enum: `Pending`, `Partially Dispensed`, `Dispensed`, `Cancelled`, `default: "Pending"`, `index`)
- `dispensedBy`: ObjectId (ref `User`)
- `dispensedAt`: Date
- `notes`: String
- `isBilled`: Boolean (`default: false`)
- `timestamps`: `createdAt`, `updatedAt`

---

### E. Laboratory Management

#### 18. `LaboratoryTests` (`laboratory_tests`)
- `_id`: ObjectId
- `testCode`: String (`unique`, `uppercase`, `required`, e.g., `"CBC"`, `"LFT"`)
- `name`: String (`required`)
- `category`: String (`required`, `index`, e.g., `Hematology`, `Biochemistry`, `Microbiology`, `Radiology`)
- `specimenType`: String (`required`, e.g., `Whole Blood`, `Serum`, `Urine`)
- `referenceParameters`: `[{ parameterName, unit, normalRangeMin, normalRangeMax, normalText }]`
- `price`: Number (`required`, `min: 0` — authoritative price used by Billing)
- `turnaroundHours`: Number (`default: 24`)
- `isActive`: Boolean (`default: true`, `index`)
- `timestamps`: `createdAt`, `updatedAt`

#### 19. `LabRequests` (`lab_requests`)
- `_id`: ObjectId
- `requestNumber`: String (`unique`, `required`, e.g., `"LAB-2026-000001"`)
- `patientId`: ObjectId (ref `Patient`, `required`, `index`)
- `doctorId`: ObjectId (ref `Doctor`, `required`, `index`)
- `medicalRecordId`: ObjectId (ref `MedicalRecord`, optional)
- `admissionId`: ObjectId (ref `Admission`, optional)
- `testId`: ObjectId (ref `LaboratoryTest`, `required`)
- `priceSnapshot`: Number (`required`, captured from `LaboratoryTest.price`)
- `priority`: String (enum: `Routine`, `Urgent`, `STAT`, `default: "Routine"`)
- `clinicalNotes`: String
- `status`: String (enum: `Requested`, `Sample Collected`, `Processing`, `Completed`, `Verified`, `Cancelled`, `default: "Requested"`, `index`)
- `sampleId`: String (sparse `unique`)
- `sampleCollectedAt`: Date
- `sampleCollectedBy`: ObjectId (ref `User`)
- `assignedLabStaffId`: ObjectId (ref `User`)
- `cancellationReason`: String
- `isBilled`: Boolean (`default: false`)
- `timestamps`: `createdAt`, `updatedAt`

#### 20. `LabResults` (`lab_results`)
- `_id`: ObjectId
- `labRequestId`: ObjectId (ref `LabRequest`, `unique`, `required`)
- `patientId`: ObjectId (ref `Patient`, `required`, `index`)
- `parameters`: `[{ parameterName, value, unit, referenceRange, flag: "Normal" | "Low" | "High" | "Critical" }]`
- `interpretation`: String
- `remarks`: String
- `enteredBy`: ObjectId (ref `User`, `required`)
- `enteredAt`: Date (`default: Date.now`)
- `verifiedBy`: ObjectId (ref `User`)
- `verifiedAt`: Date
- `isVerified`: Boolean (`default: false`, `index`)
- `timestamps`: `createdAt`, `updatedAt`

---

### F. Pharmacy & Inventory Management

#### 21. `MedicineCategories` (`medicine_categories`)
- `_id`: ObjectId
- `name`: String (`unique`, `required`)
- `description`: String
- `isActive`: Boolean (`default: true`)
- `timestamps`: `createdAt`, `updatedAt`

#### 22. `Suppliers` (`suppliers`)
- `_id`: ObjectId
- `code`: String (`unique`, `uppercase`, `required`)
- `name`: String (`required`)
- `contactPerson`: String
- `phone`: String (`required`)
- `email`: String
- `address`: String
- `isActive`: Boolean (`default: true`)
- `timestamps`: `createdAt`, `updatedAt`

#### 23. `Medicines` (`medicines`)
- `_id`: ObjectId
- `sku`: String (`unique`, `uppercase`, `required`)
- `name`: String (`required`, `index`)
- `genericName`: String (`required`, `index`)
- `categoryId`: ObjectId (ref `MedicineCategory`, `required`, `index`)
- `supplierId`: ObjectId (ref `Supplier`, `required`)
- `dosageForm`: String (enum: `Tablet`, `Capsule`, `Syrup`, `Injection`, `Ointment`, `Drops`, `Inhaler`, `IV Fluid`, `Other`)
- `strength`: String (`required`, e.g., `"500mg"`)
- `batchNumber`: String (`required`)
- `expiryDate`: Date (`required`, `index`)
- `unitPrice`: Number (`required`, `min: 0` — authoritative pharmacy price)
- `stockQuantity`: Number (`required`, `min: 0`, `default: 0`)
- `reorderLevel`: Number (`required`, `min: 0`, `default: 20`)
- `storageConditions`: String
- `isActive`: Boolean (`default: true`, `index`)
- `timestamps`: `createdAt`, `updatedAt`

#### 24. `StockMovements` (`stock_movements`) *(Append-Only Ledger)*
- `_id`: ObjectId
- `medicineId`: ObjectId (ref `Medicine`, `required`, `index`)
- `movementType`: String (enum: `Purchase`, `Dispense`, `Adjustment`, `Return`, `Expired`, `Damaged`, `required`, `index`)
- `quantityDelta`: Number (`required` — positive for inflow, negative for outflow)
- `previousStock`: Number (`required`)
- `newStock`: Number (`required`, `min: 0`)
- `unitPriceSnapshot`: Number
- `batchNumber`: String
- `prescriptionId`: ObjectId (ref `Prescription`, optional)
- `supplierId`: ObjectId (ref `Supplier`, optional)
- `reason`: String (`required`)
- `performedBy`: ObjectId (ref `User`, `required`)
- `timestamps`: `createdAt` (immutable)

---

### G. Billing & Payment Management

#### 25. `Invoices` (`invoices`)
- `_id`: ObjectId
- `invoiceNumber`: String (`unique`, `required`, e.g., `"INV-2026-000001"`)
- `patientId`: ObjectId (ref `Patient`, `required`, `index`)
- `appointmentId`: ObjectId (ref `Appointment`, optional)
- `admissionId`: ObjectId (ref `Admission`, optional)
- `issueDate`: Date (`default: Date.now`, `index`)
- `dueDate`: Date (`required`)
- `subtotal`: Number (`required`, `min: 0` — server-calculated)
- `discountAmount`: Number (`default: 0`, `min: 0`)
- `discountReason`: String
- `taxRate`: Number (`default: 0`, `min: 0`)
- `taxAmount`: Number (`default: 0`, `min: 0` — server-calculated)
- `totalAmount`: Number (`required`, `min: 0` — server-calculated)
- `paidAmount`: Number (`default: 0`, `min: 0`)
- `balanceAmount`: Number (`required`, `min: 0` — `totalAmount - paidAmount`)
- `paymentStatus`: String (enum: `Pending`, `Partially Paid`, `Paid`, `Refunded`, `Cancelled`, `default: "Pending"`, `index`)
- `notes`: String
- `createdBy`: ObjectId (ref `User`, `required`)
- `timestamps`: `createdAt`, `updatedAt`

#### 26. `InvoiceItems` (`invoice_items`)
- `_id`: ObjectId
- `invoiceId`: ObjectId (ref `Invoice`, `required`, `index`)
- `chargeType`: String (enum: `Consultation`, `Laboratory`, `Pharmacy`, `Admission`, `Other`, `required`)
- `referenceModel`: String (enum: `Appointment`, `LabRequest`, `Prescription`, `Admission`, `Manual`, optional)
- `referenceId`: ObjectId (optional)
- `description`: String (`required`)
- `quantity`: Number (`required`, `min: 1`)
- `unitPrice`: Number (`required`, `min: 0` — resolved server-side from authoritative source)
- `lineTotal`: Number (`required`, `min: 0` — `quantity * unitPrice`)
- `timestamps`: `createdAt`, `updatedAt`

#### 27. `Payments` (`payments`)
- `_id`: ObjectId
- `receiptNumber`: String (`unique`, `required`, e.g., `"RCP-2026-000001"`)
- `invoiceId`: ObjectId (ref `Invoice`, `required`, `index`)
- `patientId`: ObjectId (ref `Patient`, `required`, `index`)
- `amount`: Number (`required`, `min: 0.01`)
- `type`: String (enum: `Payment`, `Refund`, `default: "Payment"`)
- `paymentMethod`: String (enum: `Cash`, `Card`, `Bank Transfer`, `required`)
- `transactionReference`: String (card last-4 / bank transfer ref)
- `paymentDate`: Date (`default: Date.now`, `index`)
- `notes`: String
- `recordedBy`: ObjectId (ref `User`, `required`)
- `timestamps`: `createdAt`, `updatedAt`

---

### H. Staff, Notifications & Audit Logs

#### 28. `Employees` (`employees`)
- `_id`: ObjectId
- `employeeCode`: String (`unique`, `required`, e.g., `"EMP-2026-0001"`)
- `userId`: ObjectId (ref `User`, sparse `unique`, optional)
- `firstName`, `lastName`: String (`required`)
- `email`: String (`unique`, `lowercase`, `required`)
- `phone`: String (`required`)
- `departmentId`: ObjectId (ref `Department`, `required`, `index`)
- `jobTitle`: String (`required`)
- `employmentType`: String (enum: `Full-Time`, `Part-Time`, `Contract`, `On-Call`)
- `hireDate`: Date (`required`)
- `status`: String (enum: `Active`, `On Leave`, `Suspended`, `Terminated`, `default: "Active"`, `index`)
- `emergencyContact`: `{ name, relationship, phone }`
- `timestamps`: `createdAt`, `updatedAt`

#### 29. `Attendance` (`attendance`)
- `_id`: ObjectId
- `employeeId`: ObjectId (ref `Employee`, `required`)
- `date`: Date (`required` — normalized UTC midnight `YYYY-MM-DDT00:00:00.000Z`)
- `checkInTime`: Date
- `checkOutTime`: Date
- `status`: String (enum: `Present`, `Absent`, `Late`, `Half Day`, `On Leave`, `required`)
- `notes`: String
- `recordedBy`: ObjectId (ref `User`, `required`)
- `timestamps`: `createdAt`, `updatedAt`
- **Unique Compound Index:** `{ employeeId: 1, date: 1 }`

#### 30. `LeaveRecords` (`leave_records`)
- `_id`: ObjectId
- `employeeId`: ObjectId (ref `Employee`, `required`, `index`)
- `leaveType`: String (enum: `Annual`, `Sick`, `Emergency`, `Maternity`, `Paternity`, `Unpaid`, `required`)
- `startDate`: Date (`required`)
- `endDate`: Date (`required`)
- `totalDays`: Number (`required`, `min: 0.5`)
- `reason`: String (`required`)
- `status`: String (enum: `Pending`, `Approved`, `Rejected`, `Cancelled`, `default: "Pending"`, `index`)
- `reviewedBy`: ObjectId (ref `User`)
- `reviewedAt`: Date
- `reviewComment`: String
- `timestamps`: `createdAt`, `updatedAt`

#### 31. `Notifications` (`notifications`)
- `_id`: ObjectId
- `recipientUserId`: ObjectId (ref `User`, `required`, `index`)
- `type`: String (enum: `APPOINTMENT_CONFIRMED`, `APPOINTMENT_CANCELLED`, `LAB_RESULT_READY`, `PHARMACY_LOW_STOCK`, `PHARMACY_EXPIRY_ALERT`, `PAYMENT_RECORDED`, `LEAVE_STATUS`, `SYSTEM`)
- `title`: String (`required`)
- `message`: String (`required`)
- `resourceType`: String
- `resourceId`: ObjectId
- `isRead`: Boolean (`default: false`, `index`)
- `readAt`: Date
- `timestamps`: `createdAt`, `updatedAt`

#### 32. `AuditLogs` (`audit_logs`) *(Append-Only)*
- `_id`: ObjectId
- `actorUserId`: ObjectId (ref `User`, nullable for failed anonymous login attempts, `index`)
- `actorRole`: String
- `action`: String (`required`, `index`, e.g., `AUTH_LOGIN_SUCCESS`, `AUTH_LOGIN_FAILED`, `PATIENT_CREATE`, `EMR_AMEND`, `RX_DISPENSE`, `LAB_RESULT_VERIFY`, `INVOICE_CREATE`, `PAYMENT_RECORD`, `USER_ROLE_CHANGE`)
- `resourceType`: String (`required`, `index`)
- `resourceId`: String
- `status`: String (enum: `SUCCESS`, `FAILURE`, `DENIED`)
- `ipAddress`: String
- `userAgent`: String
- `requestId`: String
- `metadata`: Mixed (strictly safe diff keys/summary — **never passwords, tokens, or raw clinical narrative**)
- `createdAt`: Date (`default: Date.now`, `index`)

---

## 4. Indexing Strategy Summary

| Collection | Key Indexes | Purpose |
| :--- | :--- | :--- |
| `Users` | `{ email: 1 }` (unique), `{ username: 1 }` (unique), `{ roleId: 1, isActive: 1 }` | Fast login & role filtering |
| `RefreshTokens` | `{ tokenHash: 1 }` (unique), `{ expiresAt: 1 }` (TTL), `{ userId: 1, familyId: 1 }` | O(1) rotation & automatic expiry cleanup |
| `Patients` | `{ patientId: 1 }` (unique), `{ lastName: 1, firstName: 1 }`, `{ contactNumber: 1 }`, `{ status: 1, isDeleted: 1 }` | Fast patient search & filtering |
| `Appointments` | `{ doctorId: 1, scheduledStart: 1, scheduledEnd: 1 }`, `{ patientId: 1, scheduledStart: -1 }`, `{ status: 1, scheduledStart: 1 }` | Slot conflict checks & calendar views |
| `Admissions` | Partial unique `{ bedId: 1 }` (`status: "Admitted"`), Partial unique `{ patientId: 1 }` (`status: "Admitted"`), `{ wardId: 1, status: 1 }` | Guarantees zero double-booked beds |
| `Beds` | `{ wardId: 1, bedNumber: 1 }` (unique), `{ wardId: 1, status: 1 }` | Instant ward availability queries |
| `MedicalRecords` | `{ patientId: 1, visitDate: -1 }`, `{ doctorId: 1, visitDate: -1 }` | Chronological patient clinical timeline |
| `LabRequests` | `{ status: 1, priority: 1, createdAt: 1 }`, `{ patientId: 1, createdAt: -1 }`, `{ doctorId: 1, status: 1 }` | Lab workbench queue & doctor review |
| `Medicines` | `{ sku: 1 }` (unique), `{ expiryDate: 1, isActive: 1 }`, `{ stockQuantity: 1, reorderLevel: 1 }` | Expiry & low-stock alert aggregations |
| `Invoices` | `{ invoiceNumber: 1 }` (unique), `{ patientId: 1, issueDate: -1 }`, `{ paymentStatus: 1, dueDate: 1 }` | Financial aging & patient statements |
| `Payments` | `{ invoiceId: 1, paymentDate: -1 }`, `{ paymentDate: -1, type: 1 }` | Revenue reports & reconciliation |
| `Attendance` | `{ employeeId: 1, date: 1 }` (unique), `{ date: -1, status: 1 }` | Prevents duplicate daily records |
| `Notifications` | `{ recipientUserId: 1, isRead: 1, createdAt: -1 }` | Unread notification badge & feed |
| `AuditLogs` | `{ createdAt: -1 }`, `{ actorUserId: 1, createdAt: -1 }`, `{ resourceType: 1, resourceId: 1 }` | Compliance & incident investigation |

---

## 5. MongoDB Atlas Operational & Backup Alignment

- **Connection Pooling:** Configured via Mongoose options (`maxPoolSize: 20`, `minPoolSize: 2`, `serverSelectionTimeoutMS: 5000`, `socketTimeoutMS: 45000`).
- **Database Security:** Dedicated Atlas least-privilege DB user (`readWrite` scoped only to the `hms` database), TLS 1.2+ enforced, IP access list restricted to application egress IPs (never `0.0.0.0/0` in production).
- **Backup & Recovery Tier Transparency:**
  - **Atlas M10+ Dedicated Clusters:** Native Cloud Backup provides automated daily snapshots, weekly full retention policies, and Continuous Cloud Backup (Point-in-Time Recovery).
  - **Atlas M0/M2/M5 Shared/Flex Clusters (Dev/Staging):** Native point-in-time recovery is not available on free M0 tiers; therefore, our repository will document and provide a scheduled `mongodump` encrypted backup script procedure in `DEPLOYMENT_GUIDE.md` and `SECURITY.md` for non-M10 environments.
