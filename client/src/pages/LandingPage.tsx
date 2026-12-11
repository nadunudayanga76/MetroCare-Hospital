import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  BarChart3,
  BedDouble,
  BriefcaseMedical,
  Building2,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  Database,
  FileSpreadsheet,
  FlaskConical,
  KeyRound,
  Lock,
  LogIn,
  Menu,
  Pill,
  Receipt,
  ShieldCheck,
  Stethoscope,
  UserCog,
  Users,
  X
} from 'lucide-react';
import { axiosClient } from '@/api/axiosClient';
import { API_ENDPOINTS } from '@/api/endpoints';
import { Button } from '@/components/common/Button';
import { useAuth } from '@/contexts/AuthContext';
import { ApiSuccessResponse } from '@/types/api.types';
import { cn } from '@/utils/cn';

interface ReadyPayload {
  status: string;
  database?: {
    connected: boolean;
    latencyMs?: number;
  };
}

const PLATFORM_MODULES = [
  {
    icon: Users,
    title: 'Patient Registry & Documents',
    description:
      'Sequential patient IDs (PAT-*), full demographics, emergency contacts, allergy tracking, and magic-byte validated document storage.'
  },
  {
    icon: CalendarDays,
    title: 'Smart Appointment Calendar',
    description:
      'Real-time physician slot calculation, backend overlap prevention, rescheduling, and a 7-stage clinical check-in workflow.'
  },
  {
    icon: FileSpreadsheet,
    title: 'Electronic Medical Records',
    description:
      'Structured consultations, ICD-ready diagnoses, nursing observations, and append-only versioned clinical amendments.'
  },
  {
    icon: FlaskConical,
    title: 'Clinical Laboratory Workbench',
    description:
      'Doctor test orders, specimen collection tracking, result entry, verification sign-off, doctor notifications, and printable lab reports.'
  },
  {
    icon: Pill,
    title: 'Pharmacy & Inventory Control',
    description:
      'Batch and expiry monitoring, low-stock alerts, immutable stock ledgers, and transactional prescription dispensing.'
  },
  {
    icon: Receipt,
    title: 'Server-Priced Billing & Receipts',
    description:
      'Authoritative charge aggregation across consultations, labs, pharmacy, and admissions with partial payments, refunds, and receipts.'
  },
  {
    icon: BedDouble,
    title: 'Inpatient Wards & Bed Board',
    description:
      'Live ward occupancy board, outpatient triage visits, atomic single-active-bed allocation, transfers, and discharge summaries.'
  },
  {
    icon: Stethoscope,
    title: 'Physician & Schedule Portal',
    description:
      'Medical licensing, department linkage, consultation fee authority, and customizable weekly clinic availability blocks.'
  },
  {
    icon: Building2,
    title: 'Department Operations',
    description:
      'Hospital clinical unit hierarchy, floor and extension directory, head-of-department assignments, and staffing visibility.'
  },
  {
    icon: BriefcaseMedical,
    title: 'Staff, Attendance & Leaves',
    description:
      'Hospital employee directory, unique daily attendance logging, leave submission workflows, and administrator approval notifications.'
  },
  {
    icon: BarChart3,
    title: 'Role Dashboards & 9 Reports',
    description:
      'Live MongoDB-aggregated KPIs tailored to all 7 roles plus 9 filtered analytical reports with CSV and print/PDF export.'
  },
  {
    icon: ShieldCheck,
    title: 'RBAC Governance & Audit Trail',
    description:
      'Fine-grained backend permission enforcement, object-level patient scoping, and immutable PHI-redacted security audit logs.'
  }
];

const HOSPITAL_ROLES = [
  {
    id: 'ADMIN',
    name: 'Administrator',
    icon: UserCog,
    tagline: 'Hospital-wide governance, analytics, RBAC, and compliance oversight.',
    capabilities: [
      'Provision and manage staff user accounts across all 7 roles',
      'Customize granular role permissions with anti-escalation safeguards',
      'Monitor executive hospital KPIs, revenue trends, and all 9 analytical reports',
      'Inspect immutable security, clinical, and financial audit logs'
    ]
  },
  {
    id: 'DOCTOR',
    name: 'Doctor',
    icon: Stethoscope,
    tagline: 'Focused clinical workspace for consultations, EMR, diagnostics, and prescriptions.',
    capabilities: [
      'Review personal appointment queue and manage weekly clinic availability',
      'Author diagnoses, treatment plans, and versioned append-only EMR amendments',
      'Order laboratory tests and receive instant alerts when results are verified',
      'Issue structured prescriptions routed directly to the pharmacy queue'
    ]
  },
  {
    id: 'NURSE',
    name: 'Nurse',
    icon: Activity,
    tagline: 'Bedside inpatient coordination, vitals tracking, and nursing care records.',
    capabilities: [
      'Monitor active inpatient roster and real-time ward bed occupancy',
      'Record structured vital signs, clinical observations, and care actions',
      'Track medication administration and review authorized care plans',
      'Coordinate smoothly with admitting physicians across inpatient shifts'
    ]
  },
  {
    id: 'RECEPTIONIST',
    name: 'Receptionist',
    icon: CalendarDays,
    tagline: 'High-efficiency front desk for patient intake, bookings, and admissions.',
    capabilities: [
      'Register patients with automatic unique IDs and verified identity documents',
      'Book, reschedule, confirm, and check in conflict-free appointments',
      'Coordinate outpatient triage visits and inpatient bed admissions/discharges',
      'Strictly isolated from sensitive clinical diagnoses and EMR narratives'
    ]
  },
  {
    id: 'LAB_STAFF',
    name: 'Laboratory Staff',
    icon: FlaskConical,
    tagline: 'End-to-end diagnostic workflow from specimen intake to verified reporting.',
    capabilities: [
      'Process prioritized STAT, Urgent, and Routine diagnostic test queues',
      'Track sample collection IDs (SMP-*) and specimen processing milestones',
      'Enter structured parameter values with Normal/Low/High/Critical flags',
      'Verify results to notify ordering doctors and print clinical lab reports'
    ]
  },
  {
    id: 'PHARMACIST',
    name: 'Pharmacist',
    icon: Pill,
    tagline: 'Safe medication dispensing backed by atomic inventory and expiry controls.',
    capabilities: [
      'Dispense pending prescriptions with automatic stock & expiry validation',
      'Prevent dispensing expired batches or exceeding available inventory',
      'Track every restock, adjustment, and dispense in an immutable stock ledger',
      'Monitor proactive low-stock and expiring-soon pharmacy watchlists'
    ]
  },
  {
    id: 'ACCOUNTANT',
    name: 'Accountant',
    icon: Receipt,
    tagline: 'Audited revenue cycle management with zero client-side price tampering.',
    capabilities: [
      'Pull unbilled consultations, lab orders, dispensed meds, and bed stays',
      'Generate server-priced invoices with tax, authorized discounts, and totals',
      'Record Cash, Card, and Bank Transfer full/partial payments and refunds',
      'Print official receipts (RCP-*) and export financial revenue reports'
    ]
  }
];

const WORKFLOW_STEPS = [
  {
    step: '01',
    title: 'Intake & Booking',
    detail: 'Reception registers patient and reserves a conflict-checked physician slot.'
  },
  {
    step: '02',
    title: 'Clinical EMR',
    detail: 'Doctor records vitals, diagnosis, treatment plan, and versioned clinical notes.'
  },
  {
    step: '03',
    title: 'Lab Diagnostics',
    detail: 'Lab collects sample, enters parameters, verifies results, and alerts the doctor.'
  },
  {
    step: '04',
    title: 'Safe Pharmacy',
    detail: 'Pharmacist dispenses non-expired stock with atomic inventory deduction.'
  },
  {
    step: '05',
    title: 'Billing & Analytics',
    detail: 'Accountant issues server-priced invoice, records payment, and updates live KPIs.'
  }
];

const SECURITY_CONTROLS = [
  {
    icon: KeyRound,
    title: 'Short-Lived JWT + Rotated Cookies',
    detail:
      'Access tokens remain strictly in memory while HttpOnly refresh cookies rotate on every request with reuse-attack family revocation.'
  },
  {
    icon: Lock,
    title: 'Zero-Trust Backend RBAC',
    detail:
      'Every protected `/api/v1` endpoint verifies JWT authenticity, granular `resource:action` permissions, and object-level clinical scope.'
  },
  {
    icon: ClipboardCheck,
    title: 'Append-Only Clinical Integrity',
    detail:
      'Finalized EMR consultations cannot be silently overwritten; updates append audited versioned clinical amendments.'
  },
  {
    icon: Database,
    title: 'MongoDB Atlas ACID Safeguards',
    detail:
      'Multi-document transactions and partial unique indexes protect bed occupancy, stock levels, and payment reconciliation.'
  }
];

export const LandingPage: React.FC = () => {
  const { isAuthenticated, user } = useAuth();
  const [activeRoleId, setActiveRoleId] = useState<string>('ADMIN');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const healthQuery = useQuery({
    queryKey: ['landing-system-ready'],
    queryFn: async () => {
      const res = await axiosClient.get<ApiSuccessResponse<ReadyPayload>>(
        API_ENDPOINTS.HEALTH_READY
      );
      return res.data.data;
    },
    retry: 0,
    staleTime: 60_000
  });

  const activeRole =
    HOSPITAL_ROLES.find((r) => r.id === activeRoleId) ?? HOSPITAL_ROLES[0];
  const ActiveRoleIcon = activeRole.icon;

  const isSystemOnline = healthQuery.data?.database?.connected === true;
  const dbLatency = healthQuery.data?.database?.latencyMs;
  const apiDocsUrl = `${(import.meta.env.VITE_API_BASE_URL || '/api/v1').replace(/\/$/, '')}/docs`;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top Navigation */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-navy-900 text-white shadow-sm">
              <Activity className="h-5 w-5 text-clinical-200" />
            </div>
            <div>
              <p className="font-display text-base font-bold leading-tight text-navy-900">
                MetroCare HMS
              </p>
              <p className="text-[11px] font-medium text-slate-500">
                Enterprise Clinical Platform
              </p>
            </div>
          </Link>

          <nav className="hidden items-center gap-7 text-sm font-medium text-slate-600 md:flex">
            <a href="#modules" className="transition-colors hover:text-navy-900">
              Platform Modules
            </a>
            <a href="#roles" className="transition-colors hover:text-navy-900">
              Clinical Roles
            </a>
            <a href="#workflow" className="transition-colors hover:text-navy-900">
              Care Workflow
            </a>
            <a href="#security" className="transition-colors hover:text-navy-900">
              Security & RBAC
            </a>
          </nav>

          <div className="hidden items-center gap-3 md:flex">
            <div
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium',
                isSystemOnline
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : 'border-slate-200 bg-slate-100 text-slate-600'
              )}
            >
              <span
                className={cn(
                  'h-1.5 w-1.5 rounded-full',
                  isSystemOnline ? 'bg-emerald-500' : 'bg-slate-400'
                )}
              />
              <span>{isSystemOnline ? 'System Operational' : 'Connecting...'}</span>
            </div>

            {isAuthenticated && user ? (
              <Link to="/dashboard">
                <Button variant="clinical" rightIcon={<ArrowRight className="h-4 w-4" />}>
                  Open {user.roleName} Portal
                </Button>
              </Link>
            ) : (
              <Link to="/login">
                <Button leftIcon={<LogIn className="h-4 w-4" />}>Staff Portal Login</Button>
              </Link>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((o) => !o)}
            className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 md:hidden"
            aria-label="Toggle navigation menu"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {/* Mobile Nav Drawer */}
        {mobileMenuOpen && (
          <div className="border-t border-slate-200 bg-white px-4 py-4 md:hidden">
            <div className="flex flex-col space-y-3 text-sm font-medium text-slate-700">
              <a href="#modules" onClick={() => setMobileMenuOpen(false)}>
                Platform Modules
              </a>
              <a href="#roles" onClick={() => setMobileMenuOpen(false)}>
                Clinical Roles
              </a>
              <a href="#workflow" onClick={() => setMobileMenuOpen(false)}>
                Care Workflow
              </a>
              <a href="#security" onClick={() => setMobileMenuOpen(false)}>
                Security & RBAC
              </a>
              <div className="pt-2">
                <Link
                  to={isAuthenticated ? '/dashboard' : '/login'}
                  onClick={() => setMobileMenuOpen(false)}
                >
                  <Button className="w-full" leftIcon={<LogIn className="h-4 w-4" />}>
                    {isAuthenticated ? 'Go to Dashboard' : 'Staff Portal Login'}
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        )}
      </header>

      {/* Executive Hero Section */}
      <section className="relative overflow-hidden border-b border-slate-200 bg-white">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-80 bg-gradient-to-b from-navy-50/70 to-transparent"
        />
        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-12 lg:px-8 lg:py-24">
          <div className="lg:col-span-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-clinical-200 bg-clinical-50 px-3 py-1 text-xs font-semibold text-clinical-700">
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>Role-Based Enterprise Hospital Management Platform</span>
            </div>

            <h1 className="mt-5 font-display text-4xl font-extrabold leading-[1.12] tracking-tight text-navy-900 sm:text-5xl">
              Unified hospital operations, built for{' '}
              <span className="text-clinical-600">clinical precision.</span>
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
              Centralize patient intake, conflict-free scheduling, versioned electronic medical
              records, diagnostic laboratory workflows, atomic pharmacy dispensing, and audited
              billing inside one secure multi-role platform.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <Link to={isAuthenticated ? '/dashboard' : '/login'}>
                <Button size="lg" rightIcon={<ArrowRight className="h-4 w-4" />}>
                  {isAuthenticated ? 'Launch Your Dashboard' : 'Sign In to Staff Portal'}
                </Button>
              </Link>
              <a href="#modules">
                <Button variant="outline" size="lg">
                  Explore 12 Modules
                </Button>
              </a>
            </div>

            {/* Key Platform Metrics Strip */}
            <div className="mt-10 grid grid-cols-3 gap-4 border-t border-slate-200 pt-6">
              <div>
                <p className="font-display text-2xl font-bold text-navy-900 tabular-nums">7</p>
                <p className="text-xs font-medium text-slate-500">Tailored Role Workspaces</p>
              </div>
              <div>
                <p className="font-display text-2xl font-bold text-navy-900 tabular-nums">12</p>
                <p className="text-xs font-medium text-slate-500">Integrated HMS Modules</p>
              </div>
              <div>
                <p className="font-display text-2xl font-bold text-navy-900 tabular-nums">32</p>
                <p className="text-xs font-medium text-slate-500">Normalized Atlas Collections</p>
              </div>
            </div>
          </div>

          {/* Right Column: Commercial Clinical Command Center Visual */}
          <div className="lg:col-span-6">
            <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-navy-900 p-5 text-white shadow-modal sm:p-6">
              <div className="flex items-center justify-between border-b border-navy-800 pb-4">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-clinical-600 text-white">
                    <Activity className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="font-display text-sm font-bold text-white">
                      MetroCare Command Console
                    </p>
                    <p className="text-[11px] text-navy-200">
                      Live Telemetry & Clinical Readiness
                    </p>
                  </div>
                </div>
                <span
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold',
                    isSystemOnline
                      ? 'bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-400/30'
                      : 'bg-amber-500/15 text-amber-200 ring-1 ring-amber-400/30'
                  )}
                >
                  <span
                    className={cn(
                      'h-1.5 w-1.5 rounded-full',
                      isSystemOnline ? 'bg-emerald-400' : 'bg-amber-300'
                    )}
                  />
                  {isSystemOnline ? 'MongoDB Atlas Ready' : 'Checking Cluster'}
                </span>
              </div>

              <div className="mt-5 grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-navy-700/80 bg-navy-800/70 p-4">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-navy-200">
                    Database Connection
                  </p>
                  <p className="mt-1.5 font-display text-lg font-bold text-white">
                    {isSystemOnline ? 'Connected (TLS)' : 'Standby'}
                  </p>
                  <p className="mt-1 text-xs text-clinical-200 tabular-nums">
                    {dbLatency !== undefined ? `Atlas Ping: ${dbLatency} ms` : 'Cloud Replica Set'}
                  </p>
                </div>

                <div className="rounded-xl border border-navy-700/80 bg-navy-800/70 p-4">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-navy-200">
                    Access Architecture
                  </p>
                  <p className="mt-1.5 font-display text-lg font-bold text-white">
                    Zero-Trust RBAC
                  </p>
                  <p className="mt-1 text-xs text-clinical-200">
                    JWT + Rotated HttpOnly + CSRF
                  </p>
                </div>
              </div>

              <div className="mt-4 space-y-2.5 rounded-xl border border-navy-700/80 bg-navy-950/50 p-4 text-xs">
                <p className="font-semibold uppercase tracking-wider text-navy-200">
                  Enforced Clinical & Financial Safeguards
                </p>
                {[
                  'Conflict-free physician & patient appointment validation',
                  'Partial-unique database lock preventing double bed allocation',
                  'Append-only versioned EMR amendments & PHI log redaction',
                  'Atomic pharmacy dispensing with expiry & stock protection',
                  '100% server-authoritative invoice calculation & receipt ledger'
                ].map((item) => (
                  <div key={item} className="flex items-start gap-2 text-slate-200">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-clinical-400" />
                    <span>{item}</span>
                  </div>
                ))}
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-navy-800 pt-4">
                <a
                  href={apiDocsUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs font-medium text-clinical-200 hover:text-white hover:underline"
                >
                  OpenAPI / Swagger Docs →
                </a>
                <Link to={isAuthenticated ? '/dashboard' : '/login'}>
                  <Button variant="clinical" size="sm" rightIcon={<ArrowRight className="h-3.5 w-3.5" />}>
                    {isAuthenticated ? 'Continue Session' : 'Staff Sign In'}
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 12 Integrated Hospital Modules Section */}
      <section id="modules" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div className="max-w-2xl">
          <p className="text-xs font-bold uppercase tracking-wider text-clinical-700">
            Complete Clinical & Administrative Suite
          </p>
          <h2 className="mt-2 font-display text-3xl font-bold text-navy-900">
            Twelve interconnected modules. Zero disconnected silos.
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base">
            Every workflow connects directly to live MongoDB Atlas collections with strict server
            validation, real-time notifications, and role-scoped authorization.
          </p>
        </div>

        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {PLATFORM_MODULES.map((mod) => {
            const Icon = mod.icon;
            return (
              <div
                key={mod.title}
                className="group rounded-xl border border-slate-200/90 bg-white p-5 shadow-card transition-all hover:border-clinical-200 hover:shadow-card-hover"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-navy-50 text-navy-900 transition-colors group-hover:bg-clinical-50 group-hover:text-clinical-700">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-base font-semibold text-navy-900">{mod.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{mod.description}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Interactive 7-Role Workspace Explorer */}
      <section id="roles" className="border-y border-slate-200 bg-white py-16 lg:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-wider text-clinical-700">
              Role-Based Access Control (RBAC)
            </p>
            <h2 className="mt-2 font-display text-3xl font-bold text-navy-900">
              Purpose-built workspaces for every hospital team
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base">
              Select a role below to inspect its dedicated dashboard scope and backend-enforced
              clinical permissions.
            </p>
          </div>

          <div className="mt-10 grid gap-6 lg:grid-cols-12">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:col-span-4 lg:grid-cols-1">
              {HOSPITAL_ROLES.map((role) => {
                const Icon = role.icon;
                const isActive = role.id === activeRole.id;
                return (
                  <button
                    key={role.id}
                    type="button"
                    onClick={() => setActiveRoleId(role.id)}
                    className={cn(
                      'flex items-center gap-3 rounded-xl border px-4 py-3 text-left text-sm font-semibold transition-all',
                      isActive
                        ? 'border-navy-900 bg-navy-900 text-white shadow-sm'
                        : 'border-slate-200 bg-slate-50/70 text-slate-700 hover:border-slate-300 hover:bg-slate-100'
                    )}
                  >
                    <Icon
                      className={cn(
                        'h-4 w-4 shrink-0',
                        isActive ? 'text-clinical-200' : 'text-slate-500'
                      )}
                    />
                    <span className="truncate">{role.name}</span>
                  </button>
                );
              })}
            </div>

            <div className="lg:col-span-8">
              <div className="flex h-full flex-col justify-between rounded-2xl border border-slate-200 bg-slate-50/70 p-6 sm:p-8">
                <div>
                  <div className="flex items-center gap-3">
                    <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-clinical-600 text-white shadow-sm">
                      <ActiveRoleIcon className="h-6 w-6" />
                    </div>
                    <div>
                      <span className="font-mono text-xs font-semibold uppercase tracking-wider text-clinical-700">
                        ROLE: {activeRole.id}
                      </span>
                      <h3 className="font-display text-2xl font-bold text-navy-900">
                        {activeRole.name} Workspace
                      </h3>
                    </div>
                  </div>

                  <p className="mt-4 text-sm leading-relaxed text-slate-600 sm:text-base">
                    {activeRole.tagline}
                  </p>

                  <ul className="mt-6 space-y-3">
                    {activeRole.capabilities.map((cap) => (
                      <li
                        key={cap}
                        className="flex items-start gap-2.5 rounded-lg border border-slate-200/80 bg-white px-4 py-3 text-sm text-slate-800 shadow-sm"
                      >
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-clinical-600" />
                        <span>{cap}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-5">
                  <p className="text-xs text-slate-500">
                    Sidebar navigation and every API endpoint dynamically enforce this role&apos;s
                    permission matrix.
                  </p>
                  <Link to={isAuthenticated ? '/dashboard' : '/login'}>
                    <Button variant="clinical" rightIcon={<ArrowRight className="h-4 w-4" />}>
                      Sign In as {activeRole.name}
                    </Button>
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* End-to-End Care Workflow */}
      <section id="workflow" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div className="text-center">
          <p className="text-xs font-bold uppercase tracking-wider text-clinical-700">
            Seamless Patient Lifecycle
          </p>
          <h2 className="mt-2 font-display text-3xl font-bold text-navy-900">
            From registration to reconciled billing in one unified flow
          </h2>
        </div>

        <div className="mt-10 grid gap-4 md:grid-cols-5">
          {WORKFLOW_STEPS.map((item) => (
            <div
              key={item.step}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-card"
            >
              <span className="inline-flex rounded-md bg-clinical-50 px-2.5 py-1 font-mono text-xs font-bold text-clinical-700">
                STEP {item.step}
              </span>
              <h3 className="mt-3 text-base font-bold text-navy-900">{item.title}</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{item.detail}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Enterprise Security Band */}
      <section id="security" className="bg-navy-900 py-16 text-white lg:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-wider text-clinical-200">
              Healthcare-Grade Engineering
            </p>
            <h2 className="mt-2 font-display text-3xl font-bold text-white">
              Security and data integrity enforced at every layer
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-navy-200 sm:text-base">
              Built with strict TypeScript, Zod request validation, Helmet security headers, NoSQL
              injection sanitization, brute-force lockout, and automatic idle session timeouts.
            </p>
          </div>

          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {SECURITY_CONTROLS.map((ctrl) => {
              const Icon = ctrl.icon;
              return (
                <div
                  key={ctrl.title}
                  className="rounded-xl border border-navy-700 bg-navy-800/60 p-5"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-clinical-600/20 text-clinical-200">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 text-base font-semibold text-white">{ctrl.title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-navy-200">{ctrl.detail}</p>
                </div>
              );
            })}
          </div>

          {/* Final Call to Action Card */}
          <div className="mt-12 flex flex-col items-start justify-between gap-6 rounded-2xl border border-navy-700 bg-navy-950/60 p-6 sm:flex-row sm:items-center sm:p-8">
            <div>
              <h3 className="font-display text-xl font-bold text-white sm:text-2xl">
                Ready to access the clinical workspace?
              </h3>
              <p className="mt-1 text-sm text-navy-200">
                Sign in with your authorized hospital credentials to open your role-specific
                dashboard.
              </p>
            </div>
            <Link to={isAuthenticated ? '/dashboard' : '/login'} className="shrink-0">
              <Button variant="clinical" size="lg" rightIcon={<ArrowRight className="h-4 w-4" />}>
                {isAuthenticated ? 'Go to Dashboard' : 'Proceed to Login'}
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white py-8">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-4 px-4 text-xs text-slate-500 sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-clinical-600" />
            <span className="font-semibold text-navy-900">MetroCare HMS</span>
            <span>• Enterprise MERN + TypeScript Hospital Management Platform</span>
          </div>
          <p>
            Authorized personnel only. Independent security & regulatory review required prior to
            live patient PHI deployment.
          </p>
        </div>
      </footer>
    </div>
  );
};
