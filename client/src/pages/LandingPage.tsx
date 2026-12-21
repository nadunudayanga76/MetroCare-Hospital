import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  Award,
  BedDouble,
  Building2,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock,
  FlaskConical,
  HeartPulse,
  LogIn,
  Mail,
  MapPin,
  Menu,
  Phone,
  Pill,
  Quote,
  Receipt,
  Search,
  ShieldCheck,
  Stethoscope,
  UserCheck,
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
import processJourneyImg from '@/assets/landing/process-journey.jpg';
import { Button } from '@/components/common/Button';
import { useAuth } from '@/contexts/AuthContext';
import { ApiSuccessResponse } from '@/types/api.types';
import { cn } from '@/utils/cn';
import { formatCurrency } from '@/utils/formatters';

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
    contactExtension?: string;
  }>;
  doctors: Array<{
    id: string;
    doctorCode: string;
    fullName: string;
    specialization: string;
    departmentId?: string;
    department: string;
    experienceYears: number;
    consultationFee?: number;
    qualifications?: string[];
  }>;
}

const FEATURED_SERVICES = [
  {
    icon: BedDouble,
    accentClass: 'bg-navy-50 text-navy-900',
    title: '24/7 Emergency & Inpatient Care',
    points: [
      'Round-the-clock Accident & Emergency Trauma Unit',
      'Dedicated Cardiac ICU, Surgical & Private Wards',
      'Continuous Specialist Nursing & Bedside Monitoring'
    ]
  },
  {
    icon: FlaskConical,
    accentClass: 'bg-clinical-50 text-clinical-700',
    title: 'Accredited Diagnostic Laboratory',
    points: [
      'Same-day Biochemistry, Hematology & Microbiology',
      'Pathologist-Verified Digital Lab Reports Online',
      'Priority STAT Testing & Urgent Cardiac Panels'
    ]
  },
  {
    icon: HeartPulse,
    accentClass: 'bg-sky-50 text-sky-700',
    title: 'Specialist Clinics & 24/7 Pharmacy',
    points: [
      'Online Doctor Channelling Across 10 Specialties',
      'Verified Hospital Pharmacy & Digital Prescriptions',
      'Transparent LKR Billing with Card & LankaQR Pay'
    ]
  }
];

const FALLBACK_DEPARTMENTS = [
  { _id: 'card', code: 'CARD', name: 'Cardiology', location: 'Tower A, Floor 3', description: 'Interventional cardiology, echocardiography, and comprehensive heart care.' },
  { _id: 'gmed', code: 'GMED', name: 'General Medicine', location: 'Tower A, Floor 2', description: 'Internal medicine, chronic illness management, and adult primary care.' },
  { _id: 'pedi', code: 'PEDI', name: 'Pediatrics & Neonatology', location: 'Tower B, Floor 2', description: 'Child healthcare, immunization clinics, and newborn intensive care.' },
  { _id: 'obgy', code: 'OBGY', name: 'Obstetrics & Gynecology', location: 'Tower B, Floor 3', description: 'Maternity care, antenatal clinics, and women’s specialist surgery.' },
  { _id: 'orth', code: 'ORTH', name: 'Orthopedic Surgery', location: 'Tower A, Floor 4', description: 'Joint replacement, sports injury care, and trauma orthopedics.' },
  { _id: 'neur', code: 'NEUR', name: 'Neurology', location: 'Tower A, Floor 5', description: 'Stroke response, neuro-diagnostics, and migraine/epilepsy clinics.' },
  { _id: 'derm', code: 'DERM', name: 'Dermatology', location: 'Tower C, Floor 1', description: 'Clinical dermatology, allergy testing, and skin therapeutics.' },
  { _id: 'ent', code: 'ENT', name: 'ENT & Head-Neck Surgery', location: 'Tower C, Floor 2', description: 'Ear, nose, throat consultations, audiology, and endoscopic procedures.' }
];

const CARE_SHOWCASE = [
  {
    image: caseDiagnosticsImg,
    category: 'Clinical Pathology & Diagnostics',
    title: 'Fast, Pathologist-Verified Laboratory Testing',
    aspect: 'aspect-[4/3]'
  },
  {
    image: caseConsultationImg,
    category: 'Outpatient & Family Medicine',
    title: 'Compassionate Patient-Centered Consultations',
    aspect: 'aspect-[4/3]'
  },
  {
    image: caseRadiologyImg,
    category: 'Cardiology & Imaging',
    title: 'Advanced Heart Care & Multidisciplinary Specialists',
    aspect: 'aspect-[4/3]'
  },
  {
    image: aboutTeamImg,
    category: '24/7 Inpatient & Nursing Care',
    title: 'Coordinated Bedside Care Around the Clock',
    aspect: 'aspect-[4/3]'
  }
];

const FALLBACK_DOCTORS = [
  {
    id: '',
    departmentId: '',
    name: 'Dr. Chathura Jayawardena',
    specialty: 'Senior Consultant Interventional Cardiologist',
    department: 'Cardiology',
    experienceYears: 18,
    image: doctor1Img
  },
  {
    id: '',
    departmentId: '',
    name: 'Dr. Dilini Wickramasinghe',
    specialty: 'Senior Consultant Physician (Internal Medicine)',
    department: 'General Medicine',
    experienceYears: 16,
    image: doctor2Img
  },
  {
    id: '',
    departmentId: '',
    name: 'Dr. Kasun Bandara',
    specialty: 'Consultant Pediatrician',
    department: 'Pediatrics & Neonatology',
    experienceYears: 14,
    image: doctor3Img
  }
];

const PATIENT_AND_CLINICAL_TESTIMONIALS = [
  {
    quote:
      'Booking my cardiology consultation online took less than two minutes. I checked in smoothly at Ward Place, received my verified blood test reports on my phone the same afternoon, and settled my bill with zero queues.',
    author: 'Kasun Wijesekara',
    role: 'Cardiology Outpatient • Nugegoda',
    avatar: doctor1Img
  },
  {
    quote:
      'Our diagnostic laboratory works closely with every consultant so blood work, lipid profiles, and cardiac panels are verified rapidly and shared directly with both the doctor and the patient.',
    author: 'Dinesh Lakmal',
    role: 'Chief Medical Laboratory Technologist',
    avatar: doctor3Img
  },
  {
    quote:
      'From antenatal clinics to pediatric follow-ups, having our family’s medical history, prescriptions, and lab results organized in one patient portal gives us complete peace of mind.',
    author: 'Dr. Dilini Wickramasinghe',
    role: 'Senior Consultant Physician, General Medicine',
    avatar: doctor2Img
  }
];

const CARE_PROCESS_STEPS = [
  {
    icon: UserCheck,
    title: 'Create Your Patient Profile',
    description:
      'Register online in seconds to receive your digital MetroCare Patient Health ID, emergency contact profile, and secure medical history access.'
  },
  {
    icon: Stethoscope,
    title: 'Choose Your Specialist & Time Slot',
    description:
      'Browse our 10 clinical departments and 20+ senior consultants to reserve a confirmed appointment slot at a time convenient for you.'
  },
  {
    icon: FlaskConical,
    title: 'Consultation & Diagnostic Reports',
    description:
      'Meet your specialist at Colombo 07, complete any laboratory investigations on-site, and access verified lab reports directly on your portal.'
  },
  {
    icon: Receipt,
    title: 'Pharmacy Collection & Easy Online Payment',
    description:
      'Collect dispensed medications from our hospital pharmacy and settle your itemized LKR bill online via Card, LankaQR, or Bank Transfer.'
  }
];

const HEALTH_HIGHLIGHTS = [
  {
    image: caseRadiologyImg,
    badge: 'Heart Health',
    author: 'Cardiology Unit',
    category: 'Preventive Care',
    title: 'Comprehensive Executive & Cardiac Screening Packages',
    summary:
      'Early detection of hypertension, cholesterol, and coronary risk through 12-lead ECG, lipid panels, and consultant cardiologist reviews.'
  },
  {
    image: caseDiagnosticsImg,
    badge: 'Diagnostics',
    author: 'Laboratory Services',
    category: 'Fast Results',
    title: 'Same-Day Verified Blood Tests & Digital Lab Reports',
    summary:
      'Track your laboratory investigations from sample collection to verification and download official PDF reports straight from your patient portal.'
  },
  {
    image: caseConsultationImg,
    badge: 'Family Care',
    author: 'Medical Board',
    category: '24/7 Care',
    title: 'Round-the-Clock Emergency, Maternity & Pediatric Units',
    summary:
      'Dedicated specialist teams, ICU facilities, and 24/7 ambulance response ready whenever you and your loved ones need urgent care.'
  }
];

const LANDING_NAV_LINKS = [
  { id: 'home', label: 'Home' },
  { id: 'services', label: 'Services' },
  { id: 'about', label: 'About Us' },
  { id: 'doctors', label: 'Doctors' },
  { id: 'process', label: 'How It Works' },
  { id: 'updates', label: 'Health Hub' }
] as const;

export const LandingPage: React.FC = () => {
  const { isAuthenticated, user } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showAllDepartments, setShowAllDepartments] = useState(false);
  const [feedbackIdx, setFeedbackIdx] = useState(0);
  const [activeNav, setActiveNav] = useState<string>('home');
  const [quickSearch, setQuickSearch] = useState('');
  const [quickDept, setQuickDept] = useState('');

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
  const liveDepartments =
    overview?.departments && overview.departments.length > 0
      ? overview.departments
      : FALLBACK_DEPARTMENTS;

  const specialistCards = FALLBACK_DOCTORS.map((fallback, idx) => {
    const liveDoc = overview?.doctors?.[idx];
    if (liveDoc) {
      return {
        id: liveDoc.id,
        departmentId: liveDoc.departmentId || '',
        name: liveDoc.fullName,
        specialty: liveDoc.specialization,
        department: liveDoc.department,
        experienceYears: liveDoc.experienceYears,
        image: fallback.image
      };
    }
    return fallback;
  });

  const matchingQuickDoctors = useMemo(() => {
    const allDocs = overview?.doctors ?? [];
    if (!quickSearch.trim() && !quickDept) return [];
    const q = quickSearch.trim().toLowerCase();
    return allDocs
      .filter((doc) => {
        const matchesDept = !quickDept || doc.department === quickDept;
        const matchesQuery =
          !q ||
          doc.fullName.toLowerCase().includes(q) ||
          doc.specialization.toLowerCase().includes(q) ||
          doc.department.toLowerCase().includes(q);
        return matchesDept && matchesQuery;
      })
      .slice(0, 6);
  }, [overview?.doctors, quickSearch, quickDept]);

  const currentFeedback = PATIENT_AND_CLINICAL_TESTIMONIALS[feedbackIdx];

  const handlePrevFeedback = () =>
    setFeedbackIdx((i) => (i === 0 ? PATIENT_AND_CLINICAL_TESTIMONIALS.length - 1 : i - 1));
  const handleNextFeedback = () =>
    setFeedbackIdx((i) => (i === PATIENT_AND_CLINICAL_TESTIMONIALS.length - 1 ? 0 : i + 1));

  const getBookingLink = (doctorId?: string, departmentId?: string) => {
    if (!isAuthenticated) return '/login';
    const params = new URLSearchParams();
    if (doctorId) params.set('doctorId', doctorId);
    if (departmentId) params.set('departmentId', departmentId);
    const qs = params.toString();
    return qs ? `/appointments?${qs}` : '/appointments';
  };

  const renderHospitalTickerRibbon = () => (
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
              <Phone className="h-4 w-4 text-clinical-200" />
              <span>24/7 Emergency &amp; Ambulance: +94 11 269 1111</span>
            </span>
            <span className="h-1.5 w-1.5 rounded-full bg-clinical-500" />
            <span className="inline-flex items-center gap-2">
              <Mail className="h-4 w-4 text-clinical-200" />
              <span>Patient Care Desk: care@metrocare.lk</span>
            </span>
            <span className="h-1.5 w-1.5 rounded-full bg-clinical-500" />
            <span className="inline-flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-clinical-200" />
              <span>
                {overview
                  ? `${overview.stats.departmentsCount} Clinical Departments • ${overview.stats.doctorsCount} Senior Consultants`
                  : '10 Clinical Departments • 20 Senior Consultants'}
              </span>
            </span>
            <span className="h-1.5 w-1.5 rounded-full bg-clinical-500" />
            <span className="inline-flex items-center gap-2">
              <BedDouble className="h-4 w-4 text-clinical-200" />
              <span>
                {overview
                  ? `${overview.stats.totalBeds} Ward & ICU Beds (${overview.stats.availableBeds} Available Now)`
                  : '24/7 ICU & Inpatient Bed Availability'}
              </span>
            </span>
            <span className="h-1.5 w-1.5 rounded-full bg-clinical-500" />
            <span className="inline-flex items-center gap-2">
              <MapPin className="h-4 w-4 text-clinical-200" />
              <span>No. 250, Ward Place, Colombo 07, Sri Lanka</span>
            </span>
            <span className="h-1.5 w-1.5 rounded-full bg-clinical-500" />
          </div>
        ))}
      </div>
    </div>
  );

  return (
    <div id="home" className="min-h-screen bg-white text-slate-900">
      {/* Clean Top Navigation */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-navy-900 text-white shadow-sm">
              <Activity className="h-5 w-5 text-clinical-200" />
            </div>
            <div>
              <p className="font-display text-lg font-extrabold leading-none text-navy-900">
                MetroCare <span className="text-clinical-600">Hospital</span>
              </p>
              <p className="mt-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Colombo 07 • Sri Lanka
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
                    isActive ? 'bg-clinical-50/70 font-semibold text-clinical-700' : 'text-slate-600'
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
            <a
              href="tel:+94112691111"
              className="hidden items-center gap-1.5 rounded-full border border-clinical-200 bg-clinical-50 px-3 py-1.5 text-xs font-semibold text-clinical-700 transition-colors hover:bg-clinical-100 lg:inline-flex"
            >
              <Phone className="h-3.5 w-3.5" />
              <span>24/7: +94 11 269 1111</span>
            </a>

            <Link to={isAuthenticated ? '/dashboard' : '/login'}>
              <Button
                variant="primary"
                className="rounded-full px-5 transition-all duration-300 ease-out hover:-translate-y-0.5 hover:bg-clinical-600 hover:shadow-md hover:shadow-clinical-600/25 active:translate-y-0"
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
          <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-clinical-700">
            <span
              className={cn(
                'h-2 w-2 rounded-full',
                isOnline ? 'bg-clinical-600' : 'bg-slate-400'
              )}
            />
            TRUSTED MULTISPECIALTY CARE IN COLOMBO 07
          </p>
          <h1 className="mx-auto mt-3 max-w-3xl font-display text-4xl font-extrabold leading-[1.12] tracking-tight text-navy-900 sm:text-5xl lg:text-[54px]">
            Providing Top-Level Connected{' '}
            <span className="text-clinical-600">Hospital Care</span>
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-base">
            {hospitalName} brings together Sri Lanka&apos;s leading medical consultants, 24/7
            emergency &amp; inpatient units, accredited laboratory diagnostics, and instant online
            doctor channelling for you and your family.
          </p>

          <div className="mt-7 flex flex-wrap items-center justify-center gap-3.5">
            <Link to={isAuthenticated ? '/dashboard' : '/login'} className="group">
              <Button
                size="lg"
                className="rounded-full px-7 transition-all duration-300 ease-out hover:-translate-y-0.5 hover:bg-clinical-600 hover:shadow-lg hover:shadow-clinical-600/25 active:translate-y-0"
                rightIcon={
                  <ArrowRight className="h-4 w-4 transition-transform duration-300 ease-out group-hover:translate-x-1" />
                }
              >
                {isAuthenticated ? 'Open My Portal' : 'Book Appointment / Login'}
              </Button>
            </Link>
            {!isAuthenticated ? (
              <Link to="/register">
                <Button
                  variant="outline"
                  size="lg"
                  className="rounded-full border-navy-200 bg-white px-6 text-navy-900 transition-all duration-300 ease-out hover:-translate-y-0.5 hover:border-clinical-600 hover:bg-clinical-50 hover:text-clinical-700 hover:shadow-md hover:shadow-clinical-600/15 active:translate-y-0"
                >
                  Create Patient Account
                </Button>
              </Link>
            ) : (
              <a href="#services">
                <Button
                  variant="outline"
                  size="lg"
                  className="rounded-full border-navy-200 bg-white px-6 text-navy-900 transition-all duration-300 ease-out hover:-translate-y-0.5 hover:border-clinical-600 hover:bg-clinical-50 hover:text-clinical-700 hover:shadow-md hover:shadow-clinical-600/15 active:translate-y-0"
                >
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
        {renderHospitalTickerRibbon()}
      </section>

      {/* REAL-WORLD QUICK CHANNEL / FIND A DOCTOR BAR + LIVE HOSPITAL STATS */}
      <section className="mx-auto max-w-7xl px-4 pt-10 sm:px-6 lg:px-8">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card sm:p-6">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
            <div className="shrink-0 lg:pr-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-clinical-700">
                Instant e-Channelling
              </p>
              <h2 className="font-display text-lg font-bold text-navy-900">Find a Specialist</h2>
            </div>

            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={quickSearch}
                onChange={(e) => setQuickSearch(e.target.value)}
                placeholder="Search doctor name or specialty (e.g., Cardiology, Pediatrics, Dr. Chathura)..."
                aria-label="Search specialist doctor"
                className="w-full rounded-xl border border-slate-200 bg-slate-50/80 py-2.5 pl-10 pr-9 text-sm text-navy-900 placeholder:text-slate-400 focus:border-clinical-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-clinical-500/20"
              />
              {quickSearch && (
                <button
                  type="button"
                  onClick={() => setQuickSearch('')}
                  aria-label="Clear doctor search"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-navy-900"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            <select
              value={quickDept}
              onChange={(e) => setQuickDept(e.target.value)}
              aria-label="Filter by clinical department"
              className="rounded-xl border border-slate-200 bg-slate-50/80 px-3.5 py-2.5 text-sm font-medium text-navy-900 focus:border-clinical-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-clinical-500/20 lg:w-60"
            >
              <option value="">All Clinical Departments</option>
              {liveDepartments.map((d) => (
                <option key={d._id} value={d.name}>
                  {d.name}
                </option>
              ))}
            </select>

            <Link to={isAuthenticated ? '/doctors' : '/login'} className="shrink-0">
              <Button variant="clinical" className="w-full whitespace-nowrap rounded-xl lg:w-auto">
                {isAuthenticated ? 'Browse All Doctors' : 'Channel a Doctor'}
              </Button>
            </Link>
          </div>

          {/* Live Matching Specialists Dropdown Panel */}
          {(quickSearch.trim() || quickDept) && (
            <div className="mt-4 border-t border-slate-100 pt-4">
              {matchingQuickDoctors.length === 0 ? (
                <p className="text-center text-xs text-slate-500">
                  No consultants matched your search. Try another specialty or clear filters.
                </p>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {matchingQuickDoctors.map((doc) => (
                    <div
                      key={doc.id}
                      className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 text-xs transition-colors hover:border-clinical-500/40 hover:bg-white"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="rounded-full bg-clinical-50 px-2.5 py-0.5 text-[10px] font-bold text-clinical-700">
                            {doc.department}
                          </span>
                          <span className="font-semibold text-navy-900 tabular-nums">
                            {doc.consultationFee ? formatCurrency(doc.consultationFee) : 'LKR 4,000+'}
                          </span>
                        </div>
                        <p className="mt-2 font-display text-sm font-bold text-navy-900">
                          {doc.fullName}
                        </p>
                        <p className="mt-0.5 text-slate-600 line-clamp-1">{doc.specialization}</p>
                      </div>
                      <div className="mt-3 flex items-center justify-between border-t border-slate-200/70 pt-2.5">
                        <span className="text-[11px] text-slate-500">
                          {doc.experienceYears}+ yrs experience
                        </span>
                        <Link
                          to={getBookingLink(doc.id, doc.departmentId)}
                          className="inline-flex items-center gap-1 font-semibold text-clinical-700 hover:underline"
                        >
                          <span>Book Now</span>
                          <ArrowRight className="h-3 w-3" />
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Live Hospital Trust Metrics Strip */}
        <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="flex items-center gap-3.5 rounded-2xl border border-slate-200/90 bg-slate-50/60 p-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-navy-900 text-clinical-200">
              <Stethoscope className="h-5 w-5" />
            </div>
            <div>
              <p className="font-display text-2xl font-extrabold text-navy-900 tabular-nums">
                {overview ? `${overview.stats.doctorsCount}+` : '20+'}
              </p>
              <p className="text-xs font-medium text-slate-600">Specialist Consultants</p>
            </div>
          </div>

          <div className="flex items-center gap-3.5 rounded-2xl border border-slate-200/90 bg-slate-50/60 p-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-clinical-600 text-white">
              <Building2 className="h-5 w-5" />
            </div>
            <div>
              <p className="font-display text-2xl font-extrabold text-navy-900 tabular-nums">
                {overview ? overview.stats.departmentsCount : 10}
              </p>
              <p className="text-xs font-medium text-slate-600">Clinical Departments</p>
            </div>
          </div>

          <div className="flex items-center gap-3.5 rounded-2xl border border-slate-200/90 bg-slate-50/60 p-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-navy-900 text-clinical-200">
              <BedDouble className="h-5 w-5" />
            </div>
            <div>
              <p className="font-display text-2xl font-extrabold text-navy-900 tabular-nums">
                {overview ? `${overview.stats.totalBeds}` : '24'}
              </p>
              <p className="text-xs font-medium text-slate-600">Ward &amp; ICU Beds</p>
            </div>
          </div>

          <div className="flex items-center gap-3.5 rounded-2xl border border-slate-200/90 bg-slate-50/60 p-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-clinical-600 text-white">
              <FlaskConical className="h-5 w-5" />
            </div>
            <div>
              <p className="font-display text-2xl font-extrabold text-navy-900 tabular-nums">
                {overview ? `${overview.stats.labTestsCount}+` : '12+'}
              </p>
              <p className="text-xs font-medium text-slate-600">Diagnostic Lab Panels</p>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 2: Services We Provide (3-Card Grid + Live 10 Clinical Departments) */}
      <section id="services" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-clinical-200 bg-clinical-50 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-clinical-700">
              <span className="h-1.5 w-1.5 rounded-full bg-clinical-600" />
              Centres of Excellence
            </span>
            <h2 className="mt-3 font-display text-3xl font-bold text-navy-900 sm:text-4xl">
              Services We Provide
            </h2>
          </div>

          <Button
            variant="outline"
            onClick={() => setShowAllDepartments((prev) => !prev)}
            className="border-navy-200 text-navy-900 hover:bg-navy-50"
          >
            {showAllDepartments
              ? 'Hide Clinical Departments'
              : `View All ${liveDepartments.length} Clinical Departments`}
          </Button>
        </div>

        <div className="mt-9 grid gap-6 md:grid-cols-3">
          {FEATURED_SERVICES.map((svc) => {
            const Icon = svc.icon;
            return (
              <div
                key={svc.title}
                className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-6 shadow-card transition-all hover:border-clinical-500/40 hover:shadow-card-hover"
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
                  to={isAuthenticated ? '/appointments' : '/login'}
                  className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-navy-900 transition-colors hover:text-clinical-700"
                >
                  <span>Book Consultation</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            );
          })}
        </div>

        {/* Expandable Live Clinical Departments Directory */}
        {showAllDepartments && (
          <div className="mt-6 grid gap-4 rounded-2xl border border-slate-200 bg-slate-50/80 p-6 sm:grid-cols-2 lg:grid-cols-4">
            {liveDepartments.map((dept) => (
              <div
                key={dept._id}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 transition-colors hover:border-clinical-500/40"
              >
                <div>
                  <div className="flex items-center gap-2.5">
                    <Building2 className="h-4 w-4 shrink-0 text-clinical-600" />
                    <h4 className="text-sm font-bold text-navy-900">{dept.name}</h4>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600 line-clamp-2">
                    {dept.description ||
                      'Specialist consultations, inpatient care, and modern diagnostics.'}
                  </p>
                </div>
                <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 text-[11px]">
                  <span className="text-slate-500">{dept.location || 'Main Clinical Wing'}</span>
                  <Link
                    to={getBookingLink(undefined, dept._id)}
                    className="font-semibold text-clinical-700 hover:underline"
                  >
                    Book →
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* SECTION 3: About Us — Split Editorial Photo + Floating 24/7 Care Badge */}
      <section id="about" className="bg-slate-50/90 py-16 lg:py-20">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
          <div className="relative lg:col-span-6">
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white p-2 shadow-card">
              <img
                src={aboutTeamImg}
                alt="MetroCare physician and nurse reviewing patient care plan"
                className="aspect-[4/3] w-full rounded-xl object-cover"
              />
            </div>

            <div className="absolute left-5 top-5 rounded-xl border border-slate-200/90 bg-white/95 px-4 py-3 shadow-modal backdrop-blur">
              <div className="flex items-center gap-3">
                <span className="font-display text-3xl font-extrabold text-clinical-600 tabular-nums">
                  24/7
                </span>
                <div className="text-xs font-semibold leading-tight text-navy-900">
                  <p>Emergency</p>
                  <p className="text-slate-500">&amp; ICU Care</p>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-clinical-200 bg-white px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-clinical-700">
              <span className="h-1.5 w-1.5 rounded-full bg-clinical-600" />
              About MetroCare Hospital
            </span>

            <h2 className="mt-3 font-display text-3xl font-bold leading-tight text-navy-900 sm:text-4xl">
              Compassionate Specialists &amp; Modern Clinical Care
            </h2>

            <p className="mt-4 text-sm leading-relaxed text-slate-600 sm:text-base">
              Located in the heart of Colombo 07, {hospitalName} combines senior board-certified
              consultants, modern diagnostic laboratories, 24-hour pharmacy services, and seamless
              digital patient records so every visit is fast, transparent, and reassuring.
            </p>

            <ul className="mt-6 space-y-3 text-sm font-medium text-slate-700">
              <li className="flex items-center gap-2.5">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-clinical-600" />
                <span>Outpatient Specialist Clinics: Monday – Saturday, 8:00 AM – 8:00 PM</span>
              </li>
              <li className="flex items-center gap-2.5">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-clinical-600" />
                <span>Diagnostic Laboratory &amp; Hospital Pharmacy: Daily, 6:00 AM – 10:00 PM</span>
              </li>
              <li className="flex items-center gap-2.5">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-clinical-600" />
                <span>Emergency Unit, ICU &amp; Inpatient Admissions: Open 24 Hours / 7 Days</span>
              </li>
            </ul>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link to={isAuthenticated ? '/dashboard' : '/register'}>
                <Button variant="clinical" size="lg">
                  {isAuthenticated ? 'Open Patient Portal' : 'Register as Patient'}
                </Button>
              </Link>
              <Link
                to="/login"
                className="text-sm font-semibold text-navy-800 hover:text-clinical-700 hover:underline"
              >
                Already registered? Login →
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 4: Specialized Hospital Care (2x2 Editorial Photo Grid) */}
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
            <p className="mx-auto mt-2 max-w-xl text-sm text-slate-600">
              Senior Sri Lankan consultants across Cardiology, Internal Medicine, Pediatrics,
              Orthopedics, Neurology, and more.
            </p>
          </div>

          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {specialistCards.map((doc) => (
              <div
                key={doc.name}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-3 text-center shadow-card transition-all hover:-translate-y-0.5 hover:shadow-card-hover"
              >
                <div>
                  <div className="overflow-hidden rounded-xl bg-slate-100">
                    <img
                      src={doc.image}
                      alt={doc.name}
                      className="aspect-[3/4] w-full object-cover object-top"
                    />
                  </div>
                  <div className="px-2 pt-4">
                    <span className="inline-flex items-center gap-1 rounded-full bg-clinical-50 px-2.5 py-0.5 text-[11px] font-semibold text-clinical-700">
                      <Award className="h-3 w-3" />
                      {doc.department} • {doc.experienceYears}+ yrs
                    </span>
                    <h3 className="mt-2 font-display text-lg font-bold text-navy-900">
                      {doc.name}
                    </h3>
                    <p className="mt-0.5 text-xs font-medium text-slate-600">{doc.specialty}</p>
                  </div>
                </div>

                <div className="mt-4 px-2 pb-1">
                  <Link to={getBookingLink(doc.id, doc.departmentId)}>
                    <Button
                      variant="outline"
                      size="sm"
                      className="w-full rounded-xl border-navy-200 text-navy-900 hover:border-clinical-600 hover:bg-clinical-50 hover:text-clinical-700"
                      rightIcon={<CalendarDays className="h-3.5 w-3.5" />}
                    >
                      Book Consultation
                    </Button>
                  </Link>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-9 text-center">
            <Link to={isAuthenticated ? '/doctors' : '/login'}>
              <Button variant="clinical" size="lg" rightIcon={<ArrowRight className="h-4 w-4" />}>
                View All {overview ? overview.stats.doctorsCount : 20} Specialists
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* SECTION 6: Patient & Clinical Care Stories Carousel */}
      <section className="mx-auto max-w-5xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-clinical-200 bg-clinical-50 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-clinical-700">
              <span className="h-1.5 w-1.5 rounded-full bg-clinical-600" />
              Patient Experience
            </span>
            <h2 className="mt-3 font-display text-3xl font-bold text-navy-900 sm:text-4xl">
              Trusted by Patients &amp; Care Teams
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
          {PATIENT_AND_CLINICAL_TESTIMONIALS.map((fb, idx) => {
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
                <div className="flex min-w-0 items-center gap-3">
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

      {/* SECTION 7: How It Works — Patient Care Journey */}
      <section id="process" className="bg-slate-50/90 py-16 lg:py-20">
        <div className="mx-auto grid max-w-7xl items-start gap-12 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
          <div className="lg:col-span-5">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-clinical-200 bg-white px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-clinical-700">
              <span className="h-1.5 w-1.5 rounded-full bg-clinical-600" />
              How It Works
            </span>
            <h2 className="mt-3 font-display text-3xl font-bold text-navy-900 sm:text-4xl">
              Your Seamless Hospital Visit Journey
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-slate-600 sm:text-base">
              From online specialist booking to laboratory diagnostics, pharmacy collection, and
              digital payment receipts, every step of your care is connected in one place.
            </p>

            <div className="mt-7">
              <Link to={isAuthenticated ? '/dashboard' : '/register'}>
                <Button size="lg" rightIcon={<ArrowRight className="h-4 w-4" />}>
                  {isAuthenticated ? 'Go to Dashboard' : 'Get Started Today'}
                </Button>
              </Link>
            </div>

            <div className="relative mt-8 overflow-hidden rounded-2xl border border-slate-200 bg-white p-2 shadow-card">
              <img
                src={processJourneyImg}
                alt="MetroCare Hospital reception desk welcoming a patient for express check-in"
                className="aspect-[4/3] w-full rounded-xl object-cover"
              />
              <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between rounded-xl border border-white/60 bg-white/95 px-3.5 py-2.5 shadow-md backdrop-blur">
                <div className="flex items-center gap-2 text-xs font-semibold text-navy-900">
                  <span className="h-2 w-2 rounded-full bg-clinical-600" />
                  <span>Express Front Desk Check-In</span>
                </div>
                <span className="text-[11px] font-medium text-clinical-700">Colombo 07 Lobby</span>
              </div>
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

      {/* SECTION 8: Health Hub & Hospital Facilities */}
      <section id="updates" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div className="text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-clinical-200 bg-clinical-50 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-clinical-700">
            <span className="h-1.5 w-1.5 rounded-full bg-clinical-600" />
            Health Hub
          </span>
          <h2 className="mt-3 font-display text-3xl font-bold text-navy-900 sm:text-4xl">
            Preventive Care &amp; Hospital Facilities
          </h2>
        </div>

        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {HEALTH_HIGHLIGHTS.map((card) => (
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
                    <span>{card.author}</span>
                    <span>•</span>
                    <span className="inline-flex items-center gap-1 font-medium text-clinical-700">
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
                  <Link to={isAuthenticated ? '/appointments' : '/login'}>
                    <Button
                      variant="outline"
                      size="sm"
                      className="border-clinical-600 text-clinical-700 hover:bg-clinical-50"
                    >
                      Book Now
                    </Button>
                  </Link>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Bottom Continuously Scrolling Contact & Emergency Ribbon */}
      {renderHospitalTickerRibbon()}

      {/* Clean 3-Column Commercial Hospital Footer */}
      <footer className="bg-slate-50 pt-14 pb-8 text-slate-600">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-10 pb-10 md:grid-cols-12">
            <div className="md:col-span-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-navy-900 text-white">
                  <Activity className="h-5 w-5 text-clinical-200" />
                </div>
                <span className="font-display text-lg font-extrabold text-navy-900">
                  MetroCare <span className="text-clinical-600">Hospital</span>
                </span>
              </div>
              <p className="mt-3 max-w-xs text-xs leading-relaxed text-slate-500">
                Trusted multispecialty hospital in Colombo 07 offering 24/7 emergency response,
                specialist consultations, accredited diagnostics, and compassionate inpatient care.
              </p>
              <div className="mt-4 inline-flex items-center gap-2 rounded-full bg-white px-3 py-1.5 text-[11px] font-semibold text-navy-900 ring-1 ring-slate-200">
                <Pill className="h-3.5 w-3.5 text-clinical-600" />
                <span>24/7 Hospital Pharmacy &amp; Lab Services</span>
              </div>
            </div>

            <div className="md:col-span-4">
              <h4 className="font-display text-sm font-bold text-navy-900">Quick Links</h4>
              <div className="mt-3 grid grid-cols-2 gap-y-2 text-xs">
                <a href="#home" className="hover:text-navy-900">Home</a>
                <a href="#services" className="hover:text-navy-900">Services</a>
                <a href="#about" className="hover:text-navy-900">About Us</a>
                <a href="#doctors" className="hover:text-navy-900">Specialists</a>
                <a href="#process" className="hover:text-navy-900">How It Works</a>
                <a href="#updates" className="hover:text-navy-900">Health Hub</a>
                <Link to="/login" className="font-semibold text-clinical-700 hover:underline">
                  Patient &amp; Staff Login
                </Link>
                <Link to="/register" className="font-semibold text-navy-900 hover:underline">
                  Patient Sign Up
                </Link>
                <Link to="/forgot-password" className="hover:text-navy-900">
                  Reset Password
                </Link>
              </div>
            </div>

            <div className="md:col-span-4">
              <h4 className="font-display text-sm font-bold text-navy-900">Contact &amp; Visiting Hours</h4>
              <ul className="mt-3 space-y-2 text-xs">
                <li className="flex items-center gap-2">
                  <Phone className="h-3.5 w-3.5 text-clinical-600" />
                  <span>24/7 Hotline: +94 11 269 1111</span>
                </li>
                <li className="flex items-center gap-2">
                  <Mail className="h-3.5 w-3.5 text-clinical-600" />
                  <span>care@metrocare.lk</span>
                </li>
                <li className="flex items-center gap-2">
                  <Clock className="h-3.5 w-3.5 text-clinical-600" />
                  <span>Ward Visiting: Daily 11:00 AM – 1:00 PM &amp; 5:00 PM – 7:00 PM</span>
                </li>
                <li className="flex items-center gap-2">
                  <MapPin className="h-3.5 w-3.5 text-clinical-600" />
                  <span>No. 250, Ward Place, Colombo 07, Sri Lanka</span>
                </li>
              </ul>
            </div>
          </div>

          <div className="flex items-center justify-center border-t border-slate-200 pt-6 text-xs text-slate-500 sm:justify-start">
            <p>© {new Date().getFullYear()} {hospitalName}. All rights reserved.</p>
          </div>
        </div>
      </footer>
    </div>
  );
};
