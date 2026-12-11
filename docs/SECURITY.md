# Security Architecture, Auditability & Disaster Recovery — Hospital Management System (HMS)

**Document Version:** 1.0  
**Phase:** Phase 01 — Requirement Analysis and Project Inspection

> **Important Regulatory & Compliance Notice:**  
> This Hospital Management System implements defense-in-depth engineering controls appropriate for healthcare software. However, **this codebase does not claim legal compliance (e.g., HIPAA, GDPR, HITECH, or local healthcare privacy statutes) and is not certified for production use with real Protected Health Information (PHI) without an independent security assessment, privacy impact assessment, organizational BAA/infrastructure hardening, and applicable healthcare-regulatory review.**

---

## 1. Threat Model & Core Security Objectives

Because an HMS stores sensitive clinical information (PHI) and hospital financial ledgers, the architecture prioritizes five core security properties:

1. **Confidentiality:** Prevent unauthorized disclosure of patient records, diagnoses, lab results, and credentials (zero clinical leakage to non-clinical roles; PHI redacted from logs).
2. **Integrity:** Prevent unauthorized tampering with medical records, prescriptions, pharmacy inventory, and invoice/payment amounts (append-only amendments, server-side pricing, ACID transactions).
3. **Authentication & Session Safety:** Eliminate credential stuffing, token replay, XSS token exfiltration, and abandoned workstation sessions.
4. **Accountability:** Maintain an immutable, actor-attributed audit trail for all security, clinical, inventory, and financial mutations.
5. **Availability & Recoverability:** Protect against data loss through Atlas replica sets, scheduled backups, health monitoring, and documented disaster recovery procedures.

---

## 2. Authentication & Token Security Architecture

| Control | Implementation Standard |
| :--- | :--- |
| **Password Hashing** | `bcrypt` with cost factor `12` (never MD5/SHA1/plaintext). Strong password policy enforced via Zod (min 10 chars, upper, lower, digit, symbol). |
| **Access Token (JWT)** | Short-lived (`15m`), signed with `HS256` using high-entropy `JWT_ACCESS_SECRET` (≥ 32 bytes). Stored **only in React memory** (never `localStorage` or `sessionStorage`). Payload carries `{ sub, role, tv }` (user ID, role code, `tokenVersion`)—no sensitive PHI. |
| **Refresh Token Rotation** | Opaque/JWT refresh token (`7d`), stored strictly in an `HttpOnly`, `Secure` (in production), `SameSite=Strict` (or `Lax` when cross-subdomain HTTPS) cookie scoped to `/api/v1/auth`. Only its **SHA-256 hash** is saved in MongoDB `RefreshTokens`. |
| **Reuse Detection** | Each login starts a `familyId`. Every `/auth/refresh` rotates the token and marks the previous one `revokedAt`. If a previously revoked token is replayed, the **entire token family is immediately revoked**, forcing re-login and writing a high-severity `AuditLog`. |
| **Immediate Revocation** | Password change, password reset, account deactivation, or "Log out all devices" increments `User.tokenVersion` and revokes all active `RefreshTokens`. `auth.middleware` rejects any access token whose `tv` does not match the database. |
| **Password Reset** | Generates 32-byte cryptographically random token (`crypto.randomBytes`), stores only its SHA-256 hash with a 15-minute expiry, and returns identical HTTP `200` messages regardless of whether the email exists (prevents user enumeration). |
| **Automatic Session Timeout** | Client-side idle tracker warns after 25 min and auto-logs out at 30 min (`SESSION_IDLE_TIMEOUT_MINUTES`). Backend simultaneously validates `User.lastActivityAt` on refresh and protected calls so idle sessions expire server-side even if the browser tab is bypassed. |

---

## 3. Protection Against Common Web & API Attacks

1. **Brute-Force & Rate Limiting (`express-rate-limit`):**
   - Global API limiter: e.g., `200 requests / 15 min` per IP.
   - Strict Auth limiter (`/auth/login`, `/auth/forgot-password`, `/auth/reset-password`): `10 attempts / 15 min` per IP.
   - Account-level lockout: `5` consecutive failed logins lock the account for `15 minutes` (`User.lockUntil`) and emit `AUTH_ACCOUNT_LOCKED`.
2. **CSRF Protection:**
   - Because refresh tokens travel via HTTP-only cookies, cookie-authenticated endpoints (`/auth/refresh`, `/auth/logout`) enforce both strict `Origin`/`Referer` allowlist verification and a **Double-Submit CSRF token** (`X-CSRF-Token` header matching a non-HttpOnly `csrf_token` cookie set on login).
3. **NoSQL Injection Prevention:**
   - Strict Zod validation rejects unexpected object structures (`$gt`, `$ne`, `$where`) in request bodies, queries, and params.
   - Global `sanitize.middleware` strips any keys starting with `$` or containing `.` from `req.body`, `req.query`, and `req.params`.
   - Regex searches escape all user input metacharacters before building queries.
4. **XSS & Security Headers (`helmet`):**
   - `Helmet` configures `Content-Security-Policy`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, and `Strict-Transport-Security` (in HTTPS production).
   - React auto-escapes JSX output; `dangerouslySetInnerHTML` is strictly prohibited.
5. **CORS Policy:**
   - Explicit allowlist driven by `CLIENT_URL` environment variable with `credentials: true`. Wildcard `*` origin is strictly forbidden.
6. **File Upload Hardening:**
   - Allowlist MIME types (`application/pdf`, `image/jpeg`, `image/png`, `application/vnd.openxmlformats-officedocument.wordprocessingml.document`) verified against file signature/magic bytes (not just filename extension).
   - Strict file size ceiling (`MAX_UPLOAD_SIZE_MB`, default `10 MB`).
   - Uploaded files renamed to random UUIDs, stored outside webroot / in private S3 bucket, never executed, and streamed only after backend RBAC + object-level authorization checks.
7. **Financial Tampering Defense:**
   - Billing endpoints never accept client-submitted unit prices or invoice totals. Prices are resolved exclusively from authoritative database records (`Doctor.consultationFee`, `LaboratoryTest.price`, `Medicine.unitPrice`, `Ward.dailyRate`).

---

## 4. Audit Logging & Sensitive Data Redaction

### Audited Events (Append-Only `AuditLogs`)
- **Authentication:** `AUTH_LOGIN_SUCCESS`, `AUTH_LOGIN_FAILED`, `AUTH_ACCOUNT_LOCKED`, `AUTH_LOGOUT`, `AUTH_TOKEN_REUSE_DETECTED`, `AUTH_PASSWORD_CHANGED`, `AUTH_PASSWORD_RESET`.
- **Governance & RBAC:** `USER_CREATED`, `USER_UPDATED`, `USER_STATUS_CHANGED`, `USER_ROLE_CHANGED`, `ROLE_PERMISSIONS_UPDATED`.
- **Patients & Clinical:** `PATIENT_CREATED`, `PATIENT_UPDATED`, `PATIENT_DOCUMENT_UPLOADED`, `PATIENT_DOCUMENT_DOWNLOADED`, `EMR_CREATED`, `EMR_AMENDED`, `EMR_VIEWED_BY_ADMIN`, `PRESCRIPTION_CREATED`, `LAB_RESULT_ENTERED`, `LAB_RESULT_VERIFIED`.
- **Pharmacy & Finance:** `PHARMACY_STOCK_ADJUSTED`, `PRESCRIPTION_DISPENSED`, `INVOICE_CREATED`, `INVOICE_CANCELLED`, `PAYMENT_RECORDED`, `PAYMENT_REFUNDED`.
- **Inpatient:** `PATIENT_ADMITTED`, `BED_TRANSFERRED`, `PATIENT_DISCHARGED`.

### Log Redaction Rules
- Application logs (`pino`) explicitly redact: `password`, `passwordHash`, `currentPassword`, `newPassword`, `accessToken`, `refreshToken`, `authorization`, `cookie`, `resetToken`, `diagnoses`, `doctorNotes`, `examinationNotes`, `observationNotes`.
- `AuditLogs.metadata` stores field names changed, entity IDs, and non-clinical deltas (e.g., `{ amendedVersion: 2, reasonCategory: "Correction" }`) rather than duplicating sensitive clinical prose.

---

## 5. Secrets & Environment Management

- All secrets (`MONGODB_URI`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, SMTP/S3 credentials) are loaded exclusively via environment variables and validated at boot by `server/src/config/env.ts` (Zod fail-fast on missing or weak secrets).
- `.env` files, private keys, and local uploaded files are listed in `.gitignore` and never committed.
- `.env.example` documents every required variable with safe placeholder values.

---

## 6. Backup, Recovery & Disaster Recovery Strategy

Aligned with `Hospital_system.pdf` §10 and MongoDB Atlas capabilities:

| Backup Tier | Schedule & Retention | Execution Mechanism |
| :--- | :--- | :--- |
| **Daily Automated Backup** | Every 24 hours (02:00 UTC), retained 14 days | **MongoDB Atlas M10+ Cloud Backup** (native daily snapshot). *Fallback for M0/M2/M5 dev/staging:* scheduled `mongodump --archive --gzip` encrypted with AES-256 and pushed to private object storage. |
| **Weekly Full Backup** | Every Sunday (03:00 UTC), retained 12 weeks | **MongoDB Atlas M10+ Snapshot Policy** (weekly snapshot retention). *Fallback:* weekly full `mongodump` archive with SHA-256 checksum verification. |
| **Point-in-Time Recovery (PITR)** | Continuous oplog replay (1-minute granularity) | Available on **MongoDB Atlas M10+ with Continuous Cloud Backup enabled** (explicitly documented as a plan-dependent feature; not available on M0 Free Tier). |
| **Document Storage Backup** | Continuous versioning + cross-region replication | S3 bucket versioning and lifecycle policies (for production S3 storage). |

### Recovery Objectives & Drill Procedure
- **Target RPO (Atlas M10+ PITR):** ≤ 5 minutes (or ≤ 24 hours on daily-snapshot-only plans).
- **Target RTO:** ≤ 60 minutes (restore snapshot to staging/target cluster, verify `GET /api/v1/health/ready`, run integrity smoke checks on `Invoices`/`Payments`/`Admissions`/`AuditLogs`, switch connection string).
- **Monitoring:** `/api/v1/health` and `/api/v1/health/ready` monitored externally; MongoDB Atlas Alerts configured for replica lag, connection pool saturation (>80%), disk usage (>80%), and query execution time spikes.
