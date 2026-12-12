import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  BedDouble,
  Building2,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock,
  FileSpreadsheet,
  FlaskConical,
  Globe,
  HeartPulse,
  LogIn,
  Mail,
  MapPin,
  Menu,
  Phone,
  Pill,
  Quote,
  Receipt,
  ShieldCheck,
  Stethoscope,
  UserCheck,
  Users,
  X
} from 'lucide-react';
import { axiosClient } from '@/api/axiosClient';
import { API_ENDPOINTS } from '@/api/endpoints';
import heroDoctorsImg from '@/assets/landing/hero-doctors.jpg';
import aboutTeamImg from '@/assets/landing/about-team.jpg';
import caseDiagnosticsImg from '@/assets/landing/case-diagnostics.jpg';
import caseConsultationImg from '@/assets/landing/case-consultation.jpg';
import caseRadiologyImg from '@/assets/landing/case-radiology.jpg';
import doctor1Img from '@/assets/landing/doctor-1.jpg';
import doctor2Img from '@/assets/landing/doctor-2.jpg';
import doctor3Img from '@/assets/landing/doctor-3.jpg';
import { Button } from '@/components/common/Button';
import { useAuth } from '@/contexts/AuthContext';
import { ApiSuccessResponse } from '@/types/api.types';
import { cn } from '@/utils/cn';

interface PublicOverviewPayload {
  hospitalName: string;
  database?: {
    connected: boolean;
    latencyMs?: number;
  };
  stats: {
    departmentsCount: number;
    doctorsCount: number;
    wardsCount: number;
    totalBeds: number;
    availableBeds: number;
    labTestsCount: number;
  };
  departments: Array<{
    _id: string;
    code: string;
    name: string;
    description?: string;
    location?: string;
  }>;
  doctors: Array<{
    id: string;
    doctorCode: string;
    fullName: string;
    specialization: string;
    department: string;
    experienceYears: number;
  }>;
}

const FEATURED_SERVICES = [
  {
    icon: BedDouble,
    accentClass: 'bg-navy-50 text-navy-900',
    title: 'Emergency & Inpatient Care',
    points: [
      '24/7 Admissions & Ward Bed Board',
      'Atomic Single-Active-Bed Protection',
      'Structured Nursing Vitals & Care Logs'
    ]
  },
  {
    icon: FlaskConical,
    accentClass: 'bg-clinical-50 text-clinical-700',
    title: 'Diagnostic Laboratory',
    points: [
      'STAT, Urgent & Routine Test Orders',
      'Sample Tracking & Clinical Verification',
      'Instant Doctor Alerts & Printable Reports'
    ]
  },
  {
    icon: HeartPulse,
    accentClass: 'bg-sky-50 text-sky-700',
    title: 'Clinical EMR & Pharmacy',
    points: [
      'Append-Only Versioned Patient EMR',
      'Expiry-Safe Atomic Prescription Dispensing',
      'Server-Priced Invoices & Payment Receipts'
    ]
  }
];

const EXTRA_HMS_MODULES = [
  { icon: Users, name: 'Patient Registry & Secure Documents', desc: 'Unique PAT-* IDs, emergency contacts, and magic-byte validated uploads.' },
  { icon: CalendarDays, name: 'Conflict-Free Appointment Calendar', desc: 'Real-time open slots with backend double-booking prevention.' },
  { icon: Stethoscope, name: 'Physician & Schedule Management', desc: 'Weekly clinic rosters, specializations, and authoritative consult fees.' },
  { icon: Building2, name: 'Department Operations', desc: 'Clinical unit directory, floor mapping, and staffing visibility.' },
  { icon: Receipt, name: 'Billing & Revenue Cycle', desc: 'Consult, Lab, Pharmacy, and Admission invoicing with partial payments.' },
  { icon: Pill, name: 'Inventory & Stock Ledger', desc: 'Low-stock alerts, supplier catalog, and immutable stock movements.' },
  { icon: FileSpreadsheet, name: '7 Role Dashboards & 9 Reports', desc: 'Live MongoDB aggregations with Recharts, CSV, and print/PDF export.' },
  { icon: ShieldCheck, name: 'Zero-Trust RBAC & Audit Trail', desc: 'Short-lived JWT, rotated HttpOnly cookies, and PHI-redacted audit logs.' }
];

const CARE_SHOWCASE = [
  {
    image: caseDiagnosticsImg,
    category: 'Clinical Pathology & Lab',
    title: 'Rapid Diagnostic Sample Verification',
    aspect: 'aspect-[4/3]'
  },
  {
    image: caseConsultationImg,
    category: 'Outpatient & Family Medicine',
    title: 'Compassionate Connected Patient Care',
    aspect: 'aspect-[4/3]'
  },
  {
    image: caseRadiologyImg,
    category: 'Cardiology & Imaging',
    title: 'Precision Multidisciplinary Consultations',
    aspect: 'aspect-[4/3]'
  },
  {
    image: aboutTeamImg,
    category: 'Electronic Medical Records',
    title: 'Real-Time Bedside Clinical Collaboration',
    aspect: 'aspect-[4/3]'
  }
];

const FALLBACK_DOCTORS = [
  {
    name: 'Dr. Chathura Jayawardena',
    specialty: 'Interventional Cardiology',
    department: 'Cardiology',
    image: doctor1Img
  },
  {
    name: 'Dr. Dilini Wickramasinghe',
    specialty: 'Consultant Physician (Internal Medicine)',
    department: 'General Medicine',
    image: doctor2Img
  },
  {
    name: 'Dr. Kasun Bandara',
    specialty: 'Consultant Pediatrician',
    department: 'Pediatrics',
    image: doctor3Img
  }
];

const TEAM_FEEDBACKS = [
  {
    quote:
      'Having real-time appointment conflict checks, append-only EMR history, and instant verified lab notifications inside one workspace has transformed how our consultants deliver patient care.',
    author: 'Dr. Chathura Jayawardena',
    role: 'Senior Consultant Cardiologist',
    avatar: doctor1Img
  },
  {
    quote:
      'Our laboratory scientists track every specimen from sample collection to verification without paper slips, and doctors are alerted the moment diagnostic reports are signed off.',
    author: 'Dinesh Lakmal',
    role: 'Chief Medical Laboratory Technologist',
    avatar: doctor3Img
  },
  {
    quote:
      'Server-priced LKR invoicing automatically pulls consultations, lab investigations, dispensed medicines, and ward stays so our billing desk issues accurate receipts with zero discrepancies.',
    author: 'Dr. Dilini Wickramasinghe',
    role: 'Consultant Physician, General Medicine',
    avatar: doctor2Img
  }
];

const CARE_PROCESS_STEPS = [
  {
    icon: UserCheck,
    title: 'Patient Intake & Registration',
    description:
      'Front desk registers the patient with an automated unique PAT-* identifier, demographics, emergency contacts, and verified documents.'
  },
  {
    icon: Stethoscope,
    title: 'Choose Specialist & Open Slot',
    description:
      'Browse hospital departments and active physician schedules to reserve a conflict-validated consultation slot in real time.'
  },
  {
    icon: FileSpreadsheet,
    title: 'Consultation, EMR & Lab Verification',
    description:
      'Physicians record diagnoses, order lab diagnostics, review verified lab reports, and issue structured digital prescriptions.'
  },
  {
    icon: Receipt,
    title: 'Pharmacy Dispensing & Audited Billing',
    description:
      'Pharmacists dispense non-expired inventory atomically while accountants generate server-priced invoices and payment receipts.'
  }
];

const HOSPITAL_INSIGHTS = [
  {
    image: caseRadiologyImg,
    badge: 'Clinical EMR',
    author: 'Medical Board',
    category: 'Patient Safety',
    title: 'Append-Only Clinical Records for Safer Care',
    summary:
      'Finalized consultations preserve complete versioned amendment histories so care teams always see accurate clinical context.'
  },
  {
    image: caseDiagnosticsImg,
    badge: 'Lab & Pharmacy',
    author: 'Operations Team',
    category: 'Automation',
    title: 'Real-Time Lab Verification & Expiry Control',
    summary:
      'Automated doctor alerts on verified lab results paired with strict pharmacy stock and expiry safeguards protect every patient.'
  },
  {
    image: caseConsultationImg,
    badge: '7-Role RBAC',
    author: 'Administration',
    category: 'Security',
    title: 'Role-Scoped Access Across Every Department',
    summary:
      'Dedicated workspaces for Doctors, Nurses, Receptionists, Lab Staff, Pharmacists, Accountants, and Administrators.'
  }
];

const LANDING_NAV_LINKS = [
  { id: 'home', label: 'Home' },
  { id: 'services', label: 'Services' },
  { id: 'about', label: 'About Us' },
  { id: 'doctors', label: 'Doctors' },
  { id: 'process', label: 'Process' },
  { id: 'updates', label: 'Insights' }
] as const;

export const LandingPage: React.FC = () => {
  const { isAuthenticated, user } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showAllModules, setShowAllModules] = useState(false);
  const [feedbackIdx, setFeedbackIdx] = useState(0);
  const [activeNav, setActiveNav] = useState<string>('home');

  const overviewQuery = useQuery({
    queryKey: ['public-hospital-overview'],
    queryFn: async () => {
      const res = await axiosClient.get<ApiSuccessResponse<PublicOverviewPayload>>(
        API_ENDPOINTS.PUBLIC_OVERVIEW
      );
      return res.data.data;
    },
    retry: 0,
    staleTime: 60_000
  });

  const overview = overviewQuery.data;
  const hospitalName = overview?.hospitalName || 'MetroCare General Hospital';
  const isOnline = overview?.database?.connected === true;
  const apiDocsUrl = `${(import.meta.env.VITE_API_BASE_URL || '/api/v1').replace(/\/$/, '')}/docs`;

  // Merge live MongoDB Atlas specialist names with studio portraits seamlessly
  const specialistCards = FALLBACK_DOCTORS.map((fallback, idx) => {
    const liveDoc = overview?.doctors?.[idx];
    if (liveDoc) {
      return {
        name: liveDoc.fullName,
        specialty: liveDoc.specialization,
        department: liveDoc.department,
        image: fallback.image
      };
    }
    return fallback;
  });

  const currentFeedback = TEAM_FEEDBACKS[feedbackIdx];

  const handlePrevFeedback = () =>
    setFeedbackIdx((i) => (i === 0 ? TEAM_FEEDBACKS.length - 1 : i - 1));
  const handleNextFeedback = () =>
    setFeedbackIdx((i) => (i === TEAM_FEEDBACKS.length - 1 ? 0 : i + 1));

  return (
    <div id="home" className="min-h-screen bg-white text-slate-900">
      {/* Clean Minimal Top Navigation (matching reference layout in Navy + Medical Teal theme) */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-18 max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6 lg:px-8">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-navy-900 text-white shadow-sm">
              <Activity className="h-5 w-5 text-clinical-200" />
            </div>
            <div>
              <p className="font-display text-lg font-extrabold leading-none text-navy-900">
                MetroCare <span className="text-clinical-600">HMS</span>
              </p>
              <p className="mt-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Hospital Management System
              </p>
            </div>
          </Link>

          <nav className="hidden items-center gap-1.5 text-sm font-medium text-slate-600 md:flex">
            {LANDING_NAV_LINKS.map((item) => {
              const isActive = activeNav === item.id;
              return (
                <a
                  key={item.id}
                  href={`#${item.id}`}
                  onClick={() => setActiveNav(item.id)}
                  className={cn(
                    'group relative rounded-full px-3.5 py-2 transition-all duration-300 ease-out',
                    'hover:bg-clinical-50/90 hover:text-clinical-700',
                    isActive ? 'bg-clinical-50/70 text-clinical-700 font-semibold' : 'text-slate-600'
                  )}
                >
                  <span className="relative z-10">{item.label}</span>
                  <span
                    className={cn(
                      'pointer-events-none absolute inset-x-3.5 bottom-1 h-[2px] origin-center rounded-full bg-clinical-600 transition-transform duration-300 ease-out',
                      isActive ? 'scale-x-100' : 'scale-x-0 group-hover:scale-x-100'
                    )}
                  />
                </a>
              );
            })}
          </nav>

          <div className="hidden items-center gap-3 md:flex">
            <span
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold',
                isOnline
                  ? 'border-clinical-200 bg-clinical-50 text-clinical-700'
                  : 'border-slate-200 bg-slate-50 text-slate-500'
              )}
            >
              <span
                className={cn(
                  'h-1.5 w-1.5 rounded-full',
                  isOnline ? 'bg-clinical-600' : 'bg-slate-400'
                )}
              />
              {isOnline ? 'Portal Online' : 'HMS Portal'}
            </span>

            <Link to={isAuthenticated ? '/dashboard' : '/login'}>
              <Button
                variant="primary"
                className="rounded-full px-5"
                leftIcon={<LogIn className="h-4 w-4" />}
              >
                {isAuthenticated && user ? `${user.roleName} Portal` : 'Login'}
              </Button>
            </Link>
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

        {mobileMenuOpen && (
          <div className="border-t border-slate-200 bg-white px-4 py-4 md:hidden">
            <div className="flex flex-col space-y-1.5 text-sm font-medium text-slate-700">
              {LANDING_NAV_LINKS.map((item) => (
                <a
                  key={item.id}
                  href={`#${item.id}`}
                  onClick={() => {
                    setActiveNav(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={cn(
                    'rounded-lg px-3 py-2 transition-colors duration-200 hover:bg-clinical-50 hover:text-clinical-700',
                    activeNav === item.id && 'bg-clinical-50 font-semibold text-clinical-700'
                  )}
                >
                  {item.label}
                </a>
              ))}
              <Link
                to={isAuthenticated ? '/dashboard' : '/login'}
                onClick={() => setMobileMenuOpen(false)}
              >
                <Button className="mt-2 w-full rounded-full" leftIcon={<LogIn className="h-4 w-4" />}>
                  {isAuthenticated ? 'Open Dashboard' : 'Login'}
                </Button>
              </Link>
            </div>
          </div>
        )}
      </header>

      {/* SECTION 1: Centered Editorial Hero with Studio Medical Team Portrait */}
      <section className="relative overflow-hidden bg-gradient-to-b from-navy-50/75 via-slate-50/60 to-white pt-12 sm:pt-16">
        <div className="mx-auto max-w-6xl px-4 text-center sm:px-6 lg:px-8">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-clinical-700">
            BEST HOSPITAL MANAGEMENT EXPERIENCE
          </p>
          <h1 className="mx-auto mt-3 max-w-3xl font-display text-4xl font-extrabold leading-[1.12] tracking-tight text-navy-900 sm:text-5xl lg:text-[54px]">
            Providing Top-Level Connected{' '}
            <span className="text-clinical-600">Hospital Care</span>
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-base">
            {hospitalName} unifies patient registration, specialist scheduling, electronic medical
            records, clinical laboratories, pharmacy inventory, and audited billing in one secure
            platform.
          </p>

          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <Link to={isAuthenticated ? '/dashboard' : '/login'}>
              <Button
                size="lg"
                className="rounded-full px-7"
                rightIcon={<ArrowRight className="h-4 w-4" />}
              >
                {isAuthenticated ? 'Open My Portal' : 'Book Appointment / Login'}
              </Button>
            </Link>
            {!isAuthenticated ? (
              <Link to="/register">
                <Button variant="outline" size="lg" className="rounded-full px-6">
                  Create Patient Account
                </Button>
              </Link>
            ) : (
              <a href="#services">
                <Button variant="outline" size="lg" className="rounded-full px-6">
                  Explore Hospital Services
                </Button>
              </a>
            )}
          </div>

          {/* Framed Editorial Hero Portrait */}
          <div className="relative mx-auto mt-10 max-w-4xl">
            <div className="overflow-hidden rounded-t-3xl border border-b-0 border-slate-200/80 bg-white shadow-modal">
              <img
                src={heroDoctorsImg}
                alt="MetroCare General Hospital specialist physicians"
                className="h-[260px] w-full object-cover object-top sm:h-[360px] lg:h-[420px]"
              />
            </div>
          </div>
        </div>

        {/* Full-Width Navy & Teal Continuously Scrolling Status & Emergency Ribbon */}
        <div className="hms-marquee-wrapper relative overflow-hidden border-y border-navy-800 bg-navy-900 text-white">
          <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-12 bg-gradient-to-r from-navy-900 to-transparent" />
          <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-12 bg-gradient-to-l from-navy-900 to-transparent" />
          <div className="hms-marquee-track py-3.5 text-xs font-medium sm:text-sm">
            {[0, 1].map((dupIdx) => (
              <div
                key={dupIdx}
                aria-hidden={dupIdx === 1}
                className="flex shrink-0 items-center gap-8 pr-8 whitespace-nowrap"
              >
                <span className="inline-flex items-center gap-2">
                  <Phone className="h-4 w-4 text-clinical-400" />
                  <span>24/7 Emergency Desk: +94 11 269 1111</span>
                </span>
                <span className="h-1.5 w-1.5 rounded-full bg-clinical-400/70" />
                <span className="inline-flex items-center gap-2">
                  <Mail className="h-4 w-4 text-clinical-400" />
                  <span>Email: care@metrocare.lk</span>
                </span>
                <span className="h-1.5 w-1.5 rounded-full bg-clinical-400/70" />
                <span className="inline-flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-clinical-400" />
                  <span>
                    {overview
                      ? `${overview.stats.departmentsCount} Clinical Departments • ${overview.stats.doctorsCount} Specialist Doctors`
                      : '10 Clinical Departments • 20 Specialist Doctors'}
                  </span>
                </span>
                <span className="h-1.5 w-1.5 rounded-full bg-clinical-400/70" />
                <span className="inline-flex items-center gap-2">
                  <BedDouble className="h-4 w-4 text-clinical-400" />
                  <span>
                    {overview
                      ? `${overview.stats.totalBeds} Ward Beds (${overview.stats.availableBeds} Available Live)`
                      : '24/7 ICU & Inpatient Bed Management'}
                  </span>
                </span>
                <span className="h-1.5 w-1.5 rounded-full bg-clinical-400/70" />
                <span className="inline-flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-clinical-400" />
                  <span>No. 250, Ward Place, Colombo 07, Sri Lanka</span>
                </span>
                <span className="h-1.5 w-1.5 rounded-full bg-clinical-400/70" />
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION 2: Services We Provide (3-Card Grid + Expandable Full 12 Modules) */}
      <section id="services" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-clinical-200 bg-clinical-50 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-clinical-700">
              <span className="h-1.5 w-1.5 rounded-full bg-clinical-600" />
              Our Services
            </span>
            <h2 className="mt-3 font-display text-3xl font-bold text-navy-900 sm:text-4xl">
              Services We Provide
            </h2>
          </div>

          <Button
            variant="outline"
            onClick={() => setShowAllModules((prev) => !prev)}
            className="border-navy-200 text-navy-900 hover:bg-navy-50"
          >
            {showAllModules ? 'Show Core Services' : 'View All 12 HMS Modules'}
          </Button>
        </div>

        <div className="mt-9 grid gap-6 md:grid-cols-3">
          {FEATURED_SERVICES.map((svc) => {
            const Icon = svc.icon;
            return (
              <div
                key={svc.title}
                className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-6 shadow-card transition-all hover:border-clinical-300 hover:shadow-card-hover"
              >
                <div>
                  <div
                    className={cn(
                      'flex h-12 w-12 items-center justify-center rounded-xl',
                      svc.accentClass
                    )}
                  >
                    <Icon className="h-6 w-6" />
                  </div>
                  <h3 className="mt-5 font-display text-xl font-bold text-navy-900">
                    {svc.title}
                  </h3>

                  <ul className="mt-4 space-y-2.5 border-t border-slate-100 pt-4 text-sm text-slate-600">
                    {svc.points.map((point) => (
                      <li key={point} className="flex items-center justify-between gap-2">
                        <span>{point}</span>
                        <Check className="h-4 w-4 shrink-0 text-clinical-600" />
                      </li>
                    ))}
                  </ul>
                </div>

                <Link
                  to={isAuthenticated ? '/dashboard' : '/login'}
                  className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-navy-900 transition-colors hover:text-clinical-700"
                >
                  <span>Explore Portal</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            );
          })}
        </div>

        {/* Expandable Full HMS Module Directory */}
        {showAllModules && (
          <div className="mt-6 grid gap-4 rounded-2xl border border-slate-200 bg-slate-50/80 p-6 sm:grid-cols-2 lg:grid-cols-4">
            {EXTRA_HMS_MODULES.map((m) => {
              const Icon = m.icon;
              return (
                <div key={m.name} className="rounded-xl border border-slate-200 bg-white p-4">
                  <div className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4 text-clinical-600" />
                    <h4 className="text-sm font-bold text-navy-900">{m.name}</h4>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{m.desc}</p>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* SECTION 3: About Us — Split Editorial Photo + Floating Metric Card */}
      <section id="about" className="bg-slate-50/90 py-16 lg:py-22">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
          <div className="relative lg:col-span-6">
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white p-2 shadow-card">
              <img
                src={aboutTeamImg}
                alt="MetroCare physician and nurse reviewing clinical records"
                className="aspect-[4/3] w-full rounded-xl object-cover"
              />
            </div>

            {/* Floating Clinical Stat Badge (matching sample top-left badge) */}
            <div className="absolute left-5 top-5 rounded-xl border border-slate-200/90 bg-white/95 px-4 py-3 shadow-modal backdrop-blur">
              <div className="flex items-center gap-3">
                <span className="font-display text-3xl font-extrabold text-clinical-600 tabular-nums">
                  24/7
                </span>
                <div className="text-xs font-semibold leading-tight text-navy-900">
                  <p>Clinical</p>
                  <p className="text-slate-500">Operations</p>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-clinical-200 bg-white px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-clinical-700">
              <span className="h-1.5 w-1.5 rounded-full bg-clinical-600" />
              About MetroCare HMS
            </span>

            <h2 className="mt-3 font-display text-3xl font-bold leading-tight text-navy-900 sm:text-4xl">
              Precision Technology for Modern Patient Care
            </h2>

            <p className="mt-4 text-sm leading-relaxed text-slate-600 sm:text-base">
              Built on an enterprise MERN and TypeScript architecture backed by MongoDB Atlas,
              MetroCare HMS empowers doctors, nurses, lab scientists, pharmacists, receptionists,
              and accountants with real-time clinical visibility and strict role-based security.
            </p>

            <ul className="mt-6 space-y-3 text-sm font-medium text-slate-700">
              <li className="flex items-center gap-2.5">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-clinical-600" />
                <span>Outpatient Specialist Clinics: Monday – Friday, 8:00 AM – 8:00 PM</span>
              </li>
              <li className="flex items-center gap-2.5">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-clinical-600" />
                <span>Clinical Diagnostics & Pharmacy: Daily, 6:00 AM – 10:00 PM</span>
              </li>
              <li className="flex items-center gap-2.5">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-clinical-600" />
                <span>Emergency Ward, ICU & Inpatient Admissions: Open 24 Hours / 7 Days</span>
              </li>
            </ul>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link to={isAuthenticated ? '/dashboard' : '/register'}>
                <Button variant="clinical" size="lg">
                  {isAuthenticated ? 'Enter Workspace' : 'Register as Patient'}
                </Button>
              </Link>
              <Link to="/login" className="text-sm font-semibold text-navy-800 hover:text-clinical-700 hover:underline">
                Already registered? Login →
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 4: Specialized Hospital Care (2x2 Editorial Photo Grid — matching "Our Recent Cases") */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div className="text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-clinical-200 bg-clinical-50 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-clinical-700">
            <span className="h-1.5 w-1.5 rounded-full bg-clinical-600" />
            Clinical Excellence
          </span>
          <h2 className="mt-3 font-display text-3xl font-bold text-navy-900 sm:text-4xl">
            Integrated Care Across Every Department
          </h2>
        </div>

        <div className="mt-10 grid gap-7 sm:grid-cols-2">
          {CARE_SHOWCASE.map((item) => (
            <div key={item.title} className="group">
              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 shadow-card">
                <img
                  src={item.image}
                  alt={item.title}
                  className={cn(
                    item.aspect,
                    'w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]'
                  )}
                />
              </div>
              <p className="mt-3 text-xs font-semibold uppercase tracking-wider text-clinical-700">
                {item.category}
              </p>
              <h3 className="mt-1 font-display text-lg font-bold text-navy-900">{item.title}</h3>
            </div>
          ))}
        </div>
      </section>

      {/* SECTION 5: Meet Our Specialist Doctors (3-Column Studio Portrait Grid) */}
      <section id="doctors" className="bg-slate-50/90 py-16 lg:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-clinical-200 bg-white px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-clinical-700">
              <span className="h-1.5 w-1.5 rounded-full bg-clinical-600" />
              Medical Team
            </span>
            <h2 className="mt-3 font-display text-3xl font-bold text-navy-900 sm:text-4xl">
              Meet Our Specialist Doctors
            </h2>
          </div>

          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {specialistCards.map((doc) => (
              <div key={doc.name} className="text-center">
                <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white p-2 shadow-card">
                  <img
                    src={doc.image}
                    alt={doc.name}
                    className="aspect-[3/4] w-full rounded-xl object-cover object-top"
                  />
                </div>
                <div className="mt-4">
                  <h3 className="font-display text-lg font-bold text-navy-900">
                    {doc.name}{' '}
                    <span className="text-xs font-medium text-slate-500">{doc.department}</span>
                  </h3>
                  <p className="mt-0.5 text-xs font-medium text-clinical-700">{doc.specialty}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION 6: Clinical Team Feedback Carousel (matching "Patients Feedbacks") */}
      <section className="mx-auto max-w-5xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-clinical-200 bg-clinical-50 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-clinical-700">
              <span className="h-1.5 w-1.5 rounded-full bg-clinical-600" />
              Clinical Impact
            </span>
            <h2 className="mt-3 font-display text-3xl font-bold text-navy-900 sm:text-4xl">
              Trusted by Care Teams
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrevFeedback}
              aria-label="Previous feedback"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 text-slate-600 transition-colors hover:border-navy-900 hover:text-navy-900"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={handleNextFeedback}
              aria-label="Next feedback"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 text-slate-600 transition-colors hover:border-navy-900 hover:text-navy-900"
            >
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="mt-7 rounded-2xl border border-navy-100 bg-navy-50/50 p-7 sm:p-9">
          <p className="font-display text-lg font-semibold leading-relaxed text-navy-900 sm:text-xl">
            &ldquo;{currentFeedback.quote}&rdquo;
          </p>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          {TEAM_FEEDBACKS.map((fb, idx) => {
            const active = idx === feedbackIdx;
            return (
              <button
                key={fb.author}
                type="button"
                onClick={() => setFeedbackIdx(idx)}
                className={cn(
                  'flex items-center justify-between rounded-xl border px-4 py-3 text-left transition-all',
                  active
                    ? 'border-clinical-600 bg-clinical-50/70 shadow-sm'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                )}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={fb.avatar}
                    alt={fb.author}
                    className="h-10 w-10 shrink-0 rounded-full object-cover object-top"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-navy-900">{fb.author}</p>
                    <p className="truncate text-xs text-slate-500">{fb.role}</p>
                  </div>
                </div>
                <Quote
                  className={cn(
                    'h-5 w-5 shrink-0',
                    active ? 'text-clinical-600' : 'text-slate-300'
                  )}
                />
              </button>
            );
          })}
        </div>
      </section>

      {/* SECTION 7: How It Works — Appointment & Care Process Timeline */}
      <section id="process" className="bg-slate-50/90 py-16 lg:py-20">
        <div className="mx-auto grid max-w-7xl items-start gap-12 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
          <div className="lg:col-span-5">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-clinical-200 bg-white px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-clinical-700">
              <span className="h-1.5 w-1.5 rounded-full bg-clinical-600" />
              How It Works
            </span>
            <h2 className="mt-3 font-display text-3xl font-bold text-navy-900 sm:text-4xl">
              Appointment & Care Process
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-slate-600 sm:text-base">
              Every step from initial patient check-in through laboratory verification, pharmacy
              dispensing, and billing reconciliation is synchronized in real time across your
              hospital roles.
            </p>

            <div className="mt-7">
              <Link to={isAuthenticated ? '/dashboard' : '/login'}>
                <Button size="lg" rightIcon={<ArrowRight className="h-4 w-4" />}>
                  {isAuthenticated ? 'Go to Dashboard' : 'Sign In to Begin'}
                </Button>
              </Link>
            </div>
          </div>

          <div className="space-y-5 lg:col-span-7">
            {CARE_PROCESS_STEPS.map((step, idx) => {
              const Icon = step.icon;
              return (
                <div
                  key={step.title}
                  className="relative flex gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-card"
                >
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-clinical-200 bg-clinical-50 text-clinical-700">
                    <Icon className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Step 0{idx + 1}
                    </p>
                    <h3 className="mt-0.5 font-display text-base font-bold text-navy-900">
                      {step.title}
                    </h3>
                    <p className="mt-1 text-sm leading-relaxed text-slate-600">
                      {step.description}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* SECTION 8: Hospital Highlights & Updates (3-Column News/Insights Grid) */}
      <section id="updates" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div className="text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-clinical-200 bg-clinical-50 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-clinical-700">
            <span className="h-1.5 w-1.5 rounded-full bg-clinical-600" />
            Platform Capabilities
          </span>
          <h2 className="mt-3 font-display text-3xl font-bold text-navy-900 sm:text-4xl">
            Clinical Highlights & System Safeguards
          </h2>
        </div>

        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {HOSPITAL_INSIGHTS.map((card) => (
            <article
              key={card.title}
              className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card transition-shadow hover:shadow-card-hover"
            >
              <div className="relative">
                <img
                  src={card.image}
                  alt={card.title}
                  className="aspect-[16/10] w-full object-cover"
                />
                <span className="absolute bottom-3 left-3 rounded-lg bg-white/95 px-2.5 py-1 text-xs font-bold text-navy-900 shadow-sm">
                  {card.badge}
                </span>
              </div>

              <div className="flex flex-1 flex-col justify-between p-5">
                <div>
                  <div className="flex items-center gap-3 text-xs text-slate-500">
                    <span>By {card.author}</span>
                    <span>•</span>
                    <span className="inline-flex items-center gap-1 text-clinical-700 font-medium">
                      <Clock className="h-3.5 w-3.5" />
                      {card.category}
                    </span>
                  </div>
                  <h3 className="mt-2.5 font-display text-lg font-bold leading-snug text-navy-900">
                    {card.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">{card.summary}</p>
                </div>

                <div className="mt-5">
                  <Link to={isAuthenticated ? '/dashboard' : '/login'}>
                    <Button variant="outline" size="sm" className="border-clinical-600 text-clinical-700 hover:bg-clinical-50">
                      Open Portal
                    </Button>
                  </Link>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Bottom Contact Banner Strip */}
      <div className="bg-navy-900 text-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-4 text-xs font-medium sm:px-6 sm:text-sm lg:px-8">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <span className="inline-flex items-center gap-2">
              <Phone className="h-4 w-4 text-clinical-400" />
              Call Us: +94 11 269 1111
            </span>
            <span className="inline-flex items-center gap-2">
              <Mail className="h-4 w-4 text-clinical-400" />
              Email: care@metrocare.lk
            </span>
          </div>
          <div className="flex items-center gap-2.5">
            {!isAuthenticated && (
              <Link to="/register">
                <Button variant="outline" size="sm" className="border-white/30 bg-white/10 text-white hover:bg-white/20">
                  Patient Sign Up
                </Button>
              </Link>
            )}
            <Link to={isAuthenticated ? '/dashboard' : '/login'}>
              <Button variant="clinical" size="sm" rightIcon={<ArrowRight className="h-3.5 w-3.5" />}>
                {isAuthenticated ? 'Go to Dashboard' : 'Login'}
              </Button>
            </Link>
          </div>
        </div>
      </div>

      {/* Clean 3-Column Commercial Footer */}
      <footer className="bg-slate-50 pt-14 pb-8 text-slate-600">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-10 pb-10 md:grid-cols-12">
            <div className="md:col-span-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-navy-900 text-white">
                  <Activity className="h-5 w-5 text-clinical-200" />
                </div>
                <span className="font-display text-lg font-extrabold text-navy-900">
                  MetroCare <span className="text-clinical-600">HMS</span>
                </span>
              </div>
              <p className="mt-3 max-w-xs text-xs leading-relaxed text-slate-500">
                Enterprise MERN + TypeScript Hospital Management System engineered for clinical
                safety, role-based security, and real-time operational visibility.
              </p>
            </div>

            <div className="md:col-span-4">
              <h4 className="font-display text-sm font-bold text-navy-900">Hospital Platform</h4>
              <div className="mt-3 grid grid-cols-2 gap-y-2 text-xs">
                <a href="#home" className="hover:text-navy-900">Home</a>
                <a href="#services" className="hover:text-navy-900">Services</a>
                <a href="#about" className="hover:text-navy-900">About Us</a>
                <a href="#doctors" className="hover:text-navy-900">Specialists</a>
                <a href="#process" className="hover:text-navy-900">Care Process</a>
                <Link to="/login" className="font-semibold text-clinical-700 hover:underline">
                  Login
                </Link>
                <Link to="/register" className="font-semibold text-navy-900 hover:underline">
                  Patient Sign Up
                </Link>
                <a href={apiDocsUrl} target="_blank" rel="noreferrer" className="hover:text-navy-900">
                  API Docs
                </a>
                <Link to="/forgot-password" className="hover:text-navy-900">
                  Reset Password
                </Link>
              </div>
            </div>

            <div className="md:col-span-4">
              <h4 className="font-display text-sm font-bold text-navy-900">Contact Info</h4>
              <ul className="mt-3 space-y-2 text-xs">
                <li className="flex items-center gap-2">
                  <Mail className="h-3.5 w-3.5 text-clinical-600" />
                  <span>care@metrocare.lk</span>
                </li>
                <li className="flex items-center gap-2">
                  <Phone className="h-3.5 w-3.5 text-clinical-600" />
                  <span>+94 11 269 1111</span>
                </li>
                <li className="flex items-center gap-2">
                  <Globe className="h-3.5 w-3.5 text-clinical-600" />
                  <span>MetroCare Clinical Portal (v1.0)</span>
                </li>
                <li className="flex items-center gap-2">
                  <MapPin className="h-3.5 w-3.5 text-clinical-600" />
                  <span>No. 250, Ward Place, Colombo 07, Sri Lanka</span>
                </li>
              </ul>
            </div>
          </div>

          <div className="flex flex-col items-start justify-between gap-2 border-t border-slate-200 pt-6 text-xs text-slate-500 sm:flex-row sm:items-center">
            <p>© {new Date().getFullYear()} {hospitalName}. All rights reserved.</p>
            <p>Patient &amp; Clinical Portal • Role-Based Access &amp; Audit Logging Active</p>
          </div>
        </div>
      </footer>
    </div>
  );
};
