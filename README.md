<div align="center">

# 🏥 MetroCare Hospital Colombo — Hospital Management System (HMS)

### *Enterprise-Grade Full-Stack MERN + TypeScript Healthcare Administration & Patient Care Platform*

[![Live Website](https://img.shields.io/badge/🌐_Live_Application-MetroCare_Hospital-0D9488?style=for-the-badge)](https://metro-care-hospital.vercel.app)
[![Backend API](https://img.shields.io/badge/⚡_REST_API-Render_Cloud-0F2942?style=for-the-badge)](https://metrocare-hospital.onrender.com/api/v1/health/ready)
[![Support Chatbot](https://img.shields.io/badge/🤖_24%2F7_Chatbot-Live_MongoDB_Assistant-0284C7?style=for-the-badge)](#built-in-247-hospital-support-chatbot)
[![TypeScript](https://img.shields.io/badge/TypeScript-Strict_Mode-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](#tech-stack)
[![MongoDB Atlas](https://img.shields.io/badge/MongoDB_Atlas-27_Collections-47A248?style=for-the-badge&logo=mongodb&logoColor=white)](#tech-stack)
[![Tests Passing](https://img.shields.io/badge/Tests-14%2F14_Passing-15803D?style=for-the-badge&logo=vitest&logoColor=white)](#verification--testing)

<br />

<img src="./assets/landing-page.png" alt="MetroCare Hospital Colombo — Live Landing Page" width="100%" style="border-radius: 14px;" />

</div>

---

## ✨ Overview

**MetroCare Hospital Colombo (HMS)** is a complete, production-deployed **MERN + TypeScript** enterprise healthcare platform built with clean modular architecture, strict server-enforced **Role-Based Access Control (RBAC)** across **7 hospital roles + a dedicated Patient Portal**, end-to-end clinical traceability, atomic pharmacy & ward bed management, server-authoritative **LKR** billing, white-labeled **Card / LankaQR / Bank Transfer** online checkout, branded **A4 PDF** clinical & financial printing, and live **MongoDB Atlas** analytics.

- 🌍 **Live Frontend (Vercel):** [https://metro-care-hospital.vercel.app](https://metro-care-hospital.vercel.app)
- ⚙️ **Live API Health (Render):** [https://metrocare-hospital.onrender.com/api/v1/health/ready](https://metrocare-hospital.onrender.com/api/v1/health/ready)

---

## 🛠️ Tech Stack

### 🎨 Frontend
![React](https://img.shields.io/badge/React_18-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)
![React Router](https://img.shields.io/badge/React_Router-CA4245?style=for-the-badge&logo=reactrouter&logoColor=white)
![TanStack Query](https://img.shields.io/badge/TanStack_Query-FF4154?style=for-the-badge&logo=reactquery&logoColor=white)
![React Hook Form](https://img.shields.io/badge/React_Hook_Form-EC5990?style=for-the-badge&logo=reacthookform&logoColor=white)
![Zod](https://img.shields.io/badge/Zod-3E67B1?style=for-the-badge&logo=zod&logoColor=white)
![Recharts](https://img.shields.io/badge/Recharts-0D9488?style=for-the-badge&logo=chartdotjs&logoColor=white)
![Axios](https://img.shields.io/badge/Axios-5A29E4?style=for-the-badge&logo=axios&logoColor=white)
![Lucide Icons](https://img.shields.io/badge/Lucide_Icons-0F2942?style=for-the-badge&logo=lucide&logoColor=white)

### ⚙️ Backend & API
![Node.js](https://img.shields.io/badge/Node.js-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)
![Express.js](https://img.shields.io/badge/Express.js-000000?style=for-the-badge&logo=express&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![JWT](https://img.shields.io/badge/JWT_Auth-000000?style=for-the-badge&logo=jsonwebtokens&logoColor=white)
![Swagger](https://img.shields.io/badge/Swagger_OpenAPI-85EA2D?style=for-the-badge&logo=swagger&logoColor=black)
![Pino](https://img.shields.io/badge/Pino_Logger-687634?style=for-the-badge&logo=pino&logoColor=white)
![Helmet](https://img.shields.io/badge/Helmet_Security-0F2942?style=for-the-badge&logo=shieldsdotio&logoColor=white)

### 🗄️ Database & Payments
![MongoDB Atlas](https://img.shields.io/badge/MongoDB_Atlas-47A248?style=for-the-badge&logo=mongodb&logoColor=white)
![Mongoose](https://img.shields.io/badge/Mongoose_ODM-880000?style=for-the-badge&logo=mongoose&logoColor=white)
![Stripe](https://img.shields.io/badge/Stripe_PaymentIntents-635BFF?style=for-the-badge&logo=stripe&logoColor=white)

### 🧪 Testing, Quality & Cloud Hosting
![Vitest](https://img.shields.io/badge/Vitest-6E9F18?style=for-the-badge&logo=vitest&logoColor=white)
![Supertest](https://img.shields.io/badge/Supertest-0F2942?style=for-the-badge&logo=testinglibrary&logoColor=white)
![ESLint](https://img.shields.io/badge/ESLint-4B32C3?style=for-the-badge&logo=eslint&logoColor=white)
![Prettier](https://img.shields.io/badge/Prettier-F7B93E?style=for-the-badge&logo=prettier&logoColor=black)
![Vercel](https://img.shields.io/badge/Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white)
![Render](https://img.shields.io/badge/Render-46E3B7?style=for-the-badge&logo=render&logoColor=black)

---

## 🔄 End-to-End Hospital Patient Journey

Every department operates on connected MongoDB records with full traceability from initial appointment booking through final verified receipt:

```mermaid
flowchart LR
    A["1. Registration & Booking<br/>(PAT-* → APT-*)"] --> B["2. Front Desk Check-In<br/>(Auto OPD-* Visit)"]
    B --> C["3. Doctor Consultation<br/>(EMR, Vitals & Diagnosis)"]
    C --> D["4. Laboratory Tests<br/>(SMP-* → Verified Report)"]
    C --> E["5. Digital Prescription<br/>(RX-* → Pharmacy Dispense)"]
    D --> F["6. Server-Priced Invoice<br/>(INV-* in LKR)"]
    E --> F
    F --> G["7. Online / Desk Payment<br/>(Card, LankaQR, Bank, Cash)"]
    G --> H["8. Visit Completed<br/>(PDF Receipt & History)"]
```

---

## 👥 Role-Based Access Control (7 Staff Roles + Patient Portal)

| Role | Workspace Highlights |
| :--- | :--- |
| 👑 **Administrator** | System-wide executive analytics, user & role-permission administration, departments, doctors, staff HR, all 9 reports, and PHI-redacted audit logs. |
| 🩺 **Doctor** | Assigned-patient scoped registry, live Checked-In Waiting Queue, append-only versioned EMR consultations, vitals, prescriptions, lab orders, and weekly schedule control. |
| 👩‍⚕️ **Nurse** | Active inpatient roster, ward bed board monitoring, clinical vitals, and structured nursing care notes. |
| 🛎️ **Receptionist** | Patient registration (`PAT-*`), conflict-free appointment booking/rescheduling, one-click Express Check-In (`OPD-*`), and inpatient admission/discharge workflows. |
| 🧪 **Laboratory Staff** | Diagnostic specimen queue (`SMP-*`), test processing, result entry, clinical verification with automatic doctor alerts, and branded A4 Lab Reports. |
| 💊 **Pharmacist** | Medicine catalog, expiry & low-stock watchlists, immutable stock ledger, and atomic prescription dispensing blocking expired or out-of-stock batches. |
| 💳 **Accountant** | Unbilled charge aggregation (Consult, Lab, Pharmacy, Ward), server-priced LKR invoicing, Bank Transfer slip verification (`Approve` / `Reject`), and revenue reports. |
| 🧑 **Patient Portal** | Self-registration, Digital Patient Health ID Card, live Visit Progress Tracker, Latest Vitals snapshot, Find a Specialist & Department directories, online Card/LankaQR/Bank checkout, and 1-click PDF downloads. |

---

## 🧩 Complete 12-Module Feature Set

1. **Authentication & Security:** Short-lived JWT access tokens (in-memory), rotated `HttpOnly` refresh cookies with token-family reuse detection, cross-domain CSRF protection, `bcrypt(12)`, 5-strike brute-force lockout, password reset, and `Ctrl+K` quick navigation.
2. **Patient Management & Secure Documents:** Auto-generated `PAT-YYYY-NNNNNN` IDs, allergies, emergency contacts, profile timeline, and magic-byte validated document uploads with RBAC download enforcement.
3. **Doctor & Schedule Management:** 20 Sri Lankan specialist profiles, SLMC license numbers, LKR consultation fees, weekly schedule builder, and real-time open slot computation.
4. **Department Management:** 10 active clinical departments with wing/floor locations, direct desk extensions, and active specialist counts.
5. **Appointment Scheduling:** Backend overlap conflict guard (`409 SLOT_CONFLICT`), 7-state lifecycle, reschedule, cancellation, Day Schedule & List views, and branded PDF confirmation slips.
6. **Electronic Medical Records (EMR):** Append-only versioned clinical records (zero silent overwrites), recorded vitals, ICD diagnoses, treatment plans, nursing notes, and printable medical reports.
7. **Laboratory Management:** 12 diagnostic test panels, STAT/Urgent/Routine priority orders, sample tracking, pathologist verification, automatic doctor notifications, and branded Lab Report PDFs.
8. **Pharmacy Inventory & Dispensing:** Categories, Sri Lankan suppliers, real-time stock alerts, expiry monitoring, immutable `StockMovements` ledger, and atomic prescription dispensing.
9. **Billing & Online Payments (`MetroCarePay`):** Authoritative backend LKR pricing, partial & full payment support, white-labeled 2-column Card (backed by Stripe PaymentIntents), LankaQR, Bank Transfer Slip verification, and branded A4 PDF Receipts.
10. **Inpatient & Outpatient Care:** Connected `OPD-*` visits, 6 Wards / 24 Beds live Bed Board, and atomic admissions/transfers/discharges protected by partial-unique active bed indexes (`409 BED_OCCUPIED`).
11. **Staff & HR Management:** 52 Sri Lankan hospital staff records (`EMP-*`), daily Attendance tracking, and Leave request/approval workflow.
12. **Dashboards, Analytics & Live Support Assistant:** 8 role-specific live MongoDB dashboards with Recharts charts, 9 role-scoped reports (CSV + PDF), live Notification Center, Audit Logs, and a MongoDB-connected **24/7 MetroCare Support Chat Assistant**.

---

## 🤖 Built-In 24/7 Hospital Support Chatbot

MetroCare Hospital includes a custom, **100% free floating Customer Support Chatbot** (`HospitalSupportWidget` + `POST /api/v1/public/assistant`) connected directly to live **MongoDB Atlas** collections — requiring zero paid third-party chatbot subscriptions:

| Capability | Live Database Grounding |
| :--- | :--- |
| 👨‍⚕️ **Doctor & Specialist Lookup** | Searches all active consultants by name, specialty, or department with real LKR consultation fees, qualifications, and experience. |
| 📅 **Appointment Booking Guidance** | Walks patients step-by-step through registration, specialist selection, slot reservation, and check-in with direct portal links. |
| 🏥 **Departments & Ward Availability** | Returns live clinical department floor locations, desk extensions, and real-time Ward / ICU bed availability. |
| 🧪 **Laboratory Test Catalog & Fees** | Answers diagnostic test inquiries with real LKR test pricing, specimen types, and turnaround times. |
| 💊 **Pharmacy & Medicine Inquiry** | Checks active medicine catalog, dosage forms, and real-time stock status without exposing sensitive patient data. |
| 📞 **24/7 Emergency & Call Center** | Instantly surfaces Colombo 07 address, visiting hours, 24/7 ambulance hotline (`+94 11 269 1111`), and clickable quick-action buttons. |

---

## 🔑 Demo Credentials (Pre-Seeded Sri Lankan Dataset — LKR)

> **Common Demo Password:** `MetroCare@2026!`

| Role | Name | Username | Email |
| :--- | :--- | :--- | :--- |
| **Administrator** | Sanjeewa Wickramaratne | `admin` | `admin@metrocare.lk` |
| **Doctor** *(20 seeded)* | Dr. Chathura Jayawardena | `dr.chathura` | `dr.chathura@metrocare.lk` |
| **Nurse** *(20 seeded)* | Nadeesha Kumari | `nurse.nadeesha` | `nurse.nadeesha@metrocare.lk` |
| **Receptionist** | Amaya Gunawardena | `reception` | `reception@metrocare.lk` |
| **Laboratory Staff** | Dinesh Lakmal | `labstaff` | `lab@metrocare.lk` |
| **Pharmacist** | Tharushi Nanayakkara | `pharmacist` | `pharmacy@metrocare.lk` |
| **Accountant** | Nalin Amarasinghe | `accountant` | `finance@metrocare.lk` |
| **Patient Portal** | Kasun Wijesekara | `kasun.patient` | `kasun.wijesekara@example.lk` |

*(Patients can also self-register a brand-new account directly at `/register`.)*

---

## 🚀 Local Development Setup

### Prerequisites
- **Node.js** `>= 20`
- **MongoDB Atlas** cluster URI (or local MongoDB instance)

### 1. Clone & Configure Environment Files
```bash
git clone https://github.com/nadunudayanga76/MetroCare-Hospital.git
cd MetroCare-Hospital

cp server/.env.example server/.env
cp client/.env.example client/.env
```
Update `MONGODB_URI`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, and (optionally) `STRIPE_SECRET_KEY` / `STRIPE_PUBLISHABLE_KEY` in `server/.env`.

### 2. Install Dependencies & Seed Demo Data
```bash
npm run install:all

# Optional: Seed 10 departments, 20 doctors, 20 nurses, 15 patients, 24 beds, lab & pharmacy data
npm --prefix server run seed:demo -- --reset
```

### 3. Run Backend & Frontend
```bash
# Terminal 1 — Express REST API (http://localhost:5000 | Swagger Docs: /api/v1/docs)
npm run dev:server

# Terminal 2 — React + Vite Frontend (http://localhost:5173)
npm run dev:client
```

---

## ✅ Verification & Testing

```bash
npm run typecheck   # Strict TypeScript checks (client + server)
npm run lint        # ESLint checks across both workspaces
npm run test        # Vitest + Supertest integration & UI tests (14/14 passing)
npm run build       # Production TypeScript & Vite bundle builds
```

---

## 📁 Project Structure

```text
MetroCare-Hospital/
├── assets/                 # README preview screenshots
├── client/                 # React + TypeScript + Vite + Tailwind CSS SPA
│   ├── public/             # Static assets & Netlify SPA _redirects
│   ├── src/
│   │   ├── api/            # Axios client, token refresh & CSRF interceptors
│   │   ├── components/     # Reusable UI, DataTable, Modal, Support Chat
│   │   ├── contexts/       # AuthContext & ToastContext
│   │   ├── layouts/        # AuthLayout & DashboardLayout (Sidebar + Ctrl+K)
│   │   ├── modules/        # Feature-based HMS modules (12 modules)
│   │   ├── pages/          # Landing, Login, Register, Forgot/Reset Password
│   │   ├── routes/         # ProtectedRoute & PermissionGate routing
│   │   ├── schemas/        # Zod frontend validation schemas
│   │   ├── services/       # Typed API service modules
│   │   └── utils/          # LKR formatters & Branded A4 PDF printers
│   └── vercel.json         # Vercel SPA rewrite configuration
├── server/                 # Node.js + Express + TypeScript + Mongoose API
│   └── src/
│       ├── config/         # Env validation, MongoDB pooling, CORS, Logger, Swagger
│       ├── constants/      # 7 Roles + Patient RBAC permission matrix & error codes
│       ├── controllers/    # Thin HTTP request handlers
│       ├── jobs/           # Automated pharmacy low-stock & expiry monitor
│       ├── middlewares/    # JWT Auth, RBAC, CSRF, Zod Validate, Sanitize, RateLimit
│       ├── models/         # 27 indexed Mongoose schemas
│       ├── repositories/   # Database data-access layer
│       ├── routes/         # Versioned /api/v1 route definitions
│       ├── seeds/          # RBAC & Sri Lankan synthetic hospital seeder
│       ├── services/       # Core clinical, pharmacy, billing & Stripe business logic
│       ├── tests/          # Supertest + Vitest end-to-end integration tests
│       └── validators/     # Zod request validation schemas
├── package.json            # Root workspace helper scripts
└── README.md
```

---

## ⚠️ Regulatory & Production Notice

This project implements strong enterprise application security practices (RBAC, audit logs, PHI redaction, refresh token rotation, CSRF verification, and server-side financial calculations). It is **not certified compliant** with HIPAA, GDPR, or local medical data regulations out of the box and must undergo an independent security, privacy, and regulatory audit before handling real patient health records.

---

<div align="center">

**Built with ❤️ using MERN + TypeScript**

</div>
