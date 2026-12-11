# Deployment & Operations Guide — Hospital Management System (HMS)

**Document Version:** 1.0  
**Target Stack:** Node.js 20/24 LTS • Express + TypeScript • React + Vite SPA • MongoDB Atlas

---

## 1. MongoDB Atlas Setup

1. **Create Cluster:** Provision a MongoDB Atlas cluster (**M10+ Dedicated** recommended for production to enable Continuous Cloud Backup / Point-in-Time Recovery and dedicated IOPS).
2. **Create Least-Privilege Database User:**
   - Go to **Database Access → Add New Database User**.
   - Grant **Read and write to any database** scoped specifically to the `hms` database (`readWrite@hms`). Never use `atlasAdmin` in application runtime credentials.
3. **Configure Network Access:**
   - Add only your backend server/VPC static egress IP addresses (never leave `0.0.0.0/0` enabled in production).
4. **Connection String:** Copy the SRV URI into `server/.env` as `MONGODB_URI`.
5. **Indexes:** Mongoose builds all unique, compound, partial-unique (`Admissions.bedId` / `Admissions.patientId`), and TTL (`RefreshTokens.expiresAt`) indexes automatically on startup.

---

## 2. Environment Configuration

1. Copy `server/.env.example` to `server/.env` and `client/.env.example` to `client/.env` (never commit either `.env` file to Git).
2. Generate high-entropy 64-byte secrets for production:
   ```bash
   node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
   ```
3. Set production security flags in `server/.env`:
   ```env
   NODE_ENV=production
   COOKIE_SECURE=true
   COOKIE_SAME_SITE=strict
   CLIENT_URL=https://hms.yourhospital.org
   STORAGE_PROVIDER=s3
   MAIL_PROVIDER=smtp
   ```

---

## 3. Initial Database Seeding (RBAC & Synthetic Demo Data)

- **Production Bootstrap (Roles & Permissions Only):**
  Starting the server automatically executes `seedRolesAndPermissions()` idempotently, creating all 7 roles and granular permissions. Provision your first Administrator account via a one-time bootstrap script or secure MongoDB Atlas shell insert with a `bcrypt(12)` hash.
- **Staging / Demo Environment (Synthetic Dataset Across All 7 Roles):**
  ```bash
  npm --prefix server run seed:demo
  ```
  This creates realistic synthetic hospital records and 7 demo accounts (all using temporary dev password `MetroCare@2026!`):
  - `admin` (Administrator)
  - `dr.patel` (Doctor — Cardiology)
  - `nurse.claire` (Nurse)
  - `reception` (Receptionist)
  - `labstaff` (Laboratory Staff)
  - `pharmacist` (Pharmacist)
  - `accountant` (Accountant)

---

## 4. Production Build & Reverse Proxy Architecture

```bash
# 1. Install dependencies
npm run install:all

# 2. Build both backend (server/dist) and frontend (client/dist)
npm run build

# 3. Start backend behind process manager (PM2 / systemd / Docker)
npm --prefix server run start
```

### Recommended Nginx Topology
- Serve `client/dist/` over HTTPS (TLS 1.2/1.3) with SPA fallback (`try_files $uri $uri/ /index.html;`).
- Reverse proxy `/api/` to `http://127.0.0.1:5000` forwarding `X-Forwarded-For`, `X-Forwarded-Proto`, and `Host`.
- Configure external uptime monitoring against:
  - `GET /api/v1/health` (Liveness)
  - `GET /api/v1/health/ready` (MongoDB Atlas connectivity check — alerts on HTTP `503`)

---

## 5. Backup, Recovery & Disaster Recovery Operations

- **Atlas M10+ Dedicated Clusters:** Enable **Cloud Backup** with daily snapshots (14-day retention), weekly snapshots (12-week retention), and **Continuous Cloud Backup (PITR)**.
- **Atlas M0/M2/M5 Non-Production Clusters:** Native PITR is not supported; schedule an automated encrypted `mongodump --uri="$MONGODB_URI" --archive --gzip` cron job to private object storage.
- **Quarterly Recovery Drill:** Restore the latest snapshot to an isolated Atlas staging cluster, point a staging API instance at it, verify `/api/v1/health/ready` returns `200`, and cross-check record counts on `Patients`, `MedicalRecords`, `Invoices`, `Payments`, and `AuditLogs`.

---

## 6. Pre-Production Security & Regulatory Checklist

- [ ] Strong unique `JWT_ACCESS_SECRET` & `JWT_REFRESH_SECRET` rotated per environment
- [ ] `COOKIE_SECURE=true` over HTTPS with HSTS enabled
- [ ] Atlas IP allowlist locked to production egress IPs
- [ ] External S3-compatible private bucket configured for patient documents (server-side encryption enabled)
- [ ] Independent security penetration test, privacy review, and applicable healthcare regulatory review (e.g., HIPAA / GDPR / local Ministry of Health compliance) completed before onboarding real patient PHI.
