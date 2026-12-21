import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertCircle,
  ArrowRight,
  Building2,
  CalendarDays,
  Check,
  Clock,
  CreditCard,
  Droplets,
  FileText,
  FlaskConical,
  HeartPulse,
  PhoneCall,
  Pill,
  Printer,
  Receipt,
  ShieldAlert,
  Stethoscope,
  Thermometer,
  Wind
} from 'lucide-react';
import { extractApiErrorMessage } from '@/api/axiosClient';
import { StatusBadge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { Card, CardHeader } from '@/components/common/Card';
import { PageHeader } from '@/components/data-display/PageHeader';
import { StatCard } from '@/components/data-display/StatCard';
import { useToast } from '@/contexts/ToastContext';
import { PayableInvoiceSummary } from '@/modules/billing/PatientPayModal';
import { pharmacyBillingService } from '@/services/pharmacyBilling.service';
import { formatCurrency, formatDate, formatDateTime } from '@/utils/formatters';
import { printInvoicePdf } from '@/utils/printInvoicePdf';

export interface PatientDashboardData {
  kpis: Record<string, number>;
  patientProfile?: {
    patientId: string;
    firstName: string;
    lastName: string;
    bloodGroup?: string;
    dateOfBirth?: string;
    gender?: string;
    contactNumber?: string;
    email?: string;
    emergencyContact?: {
      name?: string;
      relationship?: string;
      phone?: string;
    };
    medicalOverview?: {
      allergies?: string[];
      chronicConditions?: string[];
    };
  } | null;
  latestMedicalRecord?: {
    recordNumber: string;
    visitDate: string;
    chiefComplaint?: string;
    vitals?: {
      bloodPressure?: string;
      heartRate?: number;
      temperatureC?: number;
      respiratoryRate?: number;
      spo2?: number;
      weightKg?: number;
    };
    diagnoses?: Array<{ description: string; type?: string }>;
    followUpDate?: string | null;
    doctorId?: { userId?: { firstName?: string; lastName?: string } };
  } | null;
  careJourney?: {
    stage: number;
    statusLabel: string;
    referenceNumber: string;
    doctorName?: string;
    departmentName?: string;
  } | null;
  upcomingAppointments?: Array<{
    _id: string;
    appointmentNumber: string;
    scheduledStart: string;
    status: string;
    reason: string;
    departmentId?: { name?: string };
    doctorId?: { userId?: { firstName: string; lastName: string } };
  }>;
  recentLabRequests?: Array<{
    _id: string;
    requestNumber: string;
    status: string;
    createdAt?: string;
    testId?: { testCode: string; name: string };
    doctorId?: { userId?: { firstName?: string; lastName?: string } };
    result?: {
      parameters?: Array<{
        parameterName: string;
        value: string;
        unit?: string;
        referenceRange?: string;
        flag: string;
      }>;
      interpretation?: string;
      verifiedAt?: string;
    } | null;
  }>;
  recentPrescriptions?: Array<{
    _id: string;
    prescriptionNumber: string;
    status: string;
    createdAt: string;
    doctorId?: { userId?: { firstName?: string; lastName?: string } };
    items: Array<{
      medicineNameSnapshot: string;
      dosage: string;
      frequency: string;
      durationDays?: number;
      instructions?: string;
    }>;
  }>;
  recentInvoices?: Array<{
    _id: string;
    invoiceNumber: string;
    totalAmount: number;
    balanceAmount: number;
    paymentStatus: string;
    issueDate: string;
  }>;
  pendingVerificationPayments?: Array<{
    _id: string;
    receiptNumber: string;
    amount: number;
    paymentMethod: string;
    transactionReference?: string;
    paymentDate: string;
    invoiceId?: { _id: string; invoiceNumber: string };
  }>;
}

interface PatientDashboardSectionProps {
  data: PatientDashboardData;
  userFirstName?: string;
  userLastName?: string;
  fallbackPatientCode?: string;
  onPayInvoice: (invoice: PayableInvoiceSummary) => void;
}

const JOURNEY_STEPS = [
  { step: 1, label: 'Booked' },
  { step: 2, label: 'Checked In' },
  { step: 3, label: 'Consultation' },
  { step: 4, label: 'Lab & Pharmacy' },
  { step: 5, label: 'Billing' },
  { step: 6, label: 'Completed' }
];

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function calculateAge(dob?: string): string | null {
  if (!dob) return null;
  const birth = new Date(dob);
  if (Number.isNaN(birth.getTime())) return null;
  const now = new Date();
  let age = now.getFullYear() - birth.getFullYear();
  const m = now.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < birth.getDate())) age -= 1;
  return age >= 0 ? `${age} yrs` : null;
}

function openBrandedPrintWindow(title: string, bodyHtml: string) {
  const win = window.open('', '_blank', 'width=820,height=920');
  if (!win) return;
  win.document.write(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(title)}</title>
  <style>
    @page { size: A4; margin: 0; }
    * { box-sizing: border-box; }
    body { font-family: 'Segoe UI', Inter, Arial, sans-serif; margin: 0; padding: 14mm; color: #0F2942; background: #fff; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .header { background: linear-gradient(135deg, #0F2942 0%, #163A5C 60%, #0D9488 100%); color: #fff; padding: 20px 24px; border-radius: 14px; display: flex; justify-content: space-between; align-items: center; }
    .brand { font-size: 20px; font-weight: 800; margin: 0; }
    .sub { font-size: 11px; opacity: 0.85; margin-top: 3px; }
    .card { border: 1px solid #E2E8F0; border-radius: 12px; padding: 18px 20px; margin-top: 16px; }
    .grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; font-size: 13px; }
    .label { font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: #64748B; }
    .val { font-weight: 700; margin-top: 2px; color: #0F2942; }
    table { width: 100%; border-collapse: collapse; margin-top: 12px; font-size: 12.5px; }
    th { background: #0F2942; color: #fff; text-align: left; padding: 9px 12px; font-size: 11px; text-transform: uppercase; letter-spacing: 0.05em; }
    td { padding: 9px 12px; border-bottom: 1px solid #E2E8F0; }
    .pill { display: inline-block; padding: 2px 9px; border-radius: 999px; font-size: 11px; font-weight: 700; background: #CCFBF1; color: #0F766E; }
    .footer { margin-top: 24px; padding-top: 12px; border-top: 1px dashed #CBD5E1; font-size: 11px; color: #64748B; text-align: center; }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <p class="brand">MetroCare Hospital Colombo</p>
      <p class="sub">No. 250, Ward Place, Colombo 07, Sri Lanka • 24/7 Care: +94 11 269 1111</p>
    </div>
    <div style="text-align:right">
      <span class="pill" style="background:rgba(255,255,255,0.18);color:#fff;">${escapeHtml(title)}</span>
    </div>
  </div>
  ${bodyHtml}
  <div class="footer">System-generated electronic document from MetroCare HMS Patient Portal — valid without physical signature.</div>
  <script>window.onload = function(){ setTimeout(function(){ window.print(); }, 250); };</script>
</body>
</html>`);
  win.document.close();
}

export const PatientDashboardSection: React.FC<PatientDashboardSectionProps> = ({
  data,
  userFirstName,
  userLastName,
  fallbackPatientCode,
  onPayInvoice
}) => {
  const toast = useToast();
  const [printingInvoiceId, setPrintingInvoiceId] = useState<string | null>(null);

  const k = data.kpis;
  const profile = data.patientProfile;
  const fullName =
    `${profile?.firstName || userFirstName || ''} ${profile?.lastName || userLastName || ''}`.trim();
  const pCode = profile?.patientId || fallbackPatientCode || 'PAT-PORTAL';
  const ageLabel = calculateAge(profile?.dateOfBirth);
  const allergies = profile?.medicalOverview?.allergies ?? [];
  const chronicConditions = profile?.medicalOverview?.chronicConditions ?? [];
  const vitals = data.latestMedicalRecord?.vitals;
  const hasVitals = Boolean(
    vitals &&
      (vitals.bloodPressure ||
        vitals.heartRate ||
        vitals.temperatureC ||
        vitals.spo2 ||
        vitals.weightKg)
  );

  const handlePrintInvoice = async (invoiceId: string) => {
    setPrintingInvoiceId(invoiceId);
    try {
      const fullInvoice = await pharmacyBillingService.getInvoice(invoiceId);
      printInvoicePdf(fullInvoice);
    } catch (err) {
      toast.error('Print Failed', extractApiErrorMessage(err));
    } finally {
      setPrintingInvoiceId(null);
    }
  };

  const handlePrintHealthIdCard = () => {
    openBrandedPrintWindow(
      'Digital Patient Health Card',
      `<div class="card">
        <div class="grid">
          <div><div class="label">Patient Full Name</div><div class="val">${escapeHtml(fullName)}</div></div>
          <div><div class="label">Hospital Patient ID</div><div class="val" style="font-family:monospace">${escapeHtml(pCode)}</div></div>
          <div><div class="label">Blood Group</div><div class="val">${escapeHtml(profile?.bloodGroup || 'Unknown')}</div></div>
          <div><div class="label">Gender / Age</div><div class="val">${escapeHtml([profile?.gender, ageLabel].filter(Boolean).join(' • ') || '—')}</div></div>
          <div><div class="label">Primary Contact</div><div class="val">${escapeHtml(profile?.contactNumber || '—')}</div></div>
          <div><div class="label">Emergency Contact</div><div class="val">${escapeHtml(
            profile?.emergencyContact?.name
              ? `${profile.emergencyContact.name} (${profile.emergencyContact.relationship || 'Contact'}) — ${profile.emergencyContact.phone || ''}`
              : 'Not set'
          )}</div></div>
          <div><div class="label">Known Allergies</div><div class="val">${escapeHtml(allergies.length > 0 ? allergies.join(', ') : 'None recorded')}</div></div>
          <div><div class="label">Chronic Conditions</div><div class="val">${escapeHtml(chronicConditions.length > 0 ? chronicConditions.join(', ') : 'None recorded')}</div></div>
        </div>
      </div>`
    );
  };

  const handlePrintLabReport = (
    lr: NonNullable<PatientDashboardData['recentLabRequests']>[number]
  ) => {
    const rows = (lr.result?.parameters ?? [])
      .map(
        (p) => `<tr>
          <td><strong>${escapeHtml(p.parameterName)}</strong></td>
          <td>${escapeHtml(p.value)} ${escapeHtml(p.unit || '')}</td>
          <td>${escapeHtml(p.referenceRange || '—')}</td>
          <td><span class="pill">${escapeHtml(p.flag)}</span></td>
        </tr>`
      )
      .join('');
    openBrandedPrintWindow(
      `Laboratory Report — ${lr.requestNumber}`,
      `<div class="card">
        <div class="grid">
          <div><div class="label">Patient</div><div class="val">${escapeHtml(fullName)} (${escapeHtml(pCode)})</div></div>
          <div><div class="label">Test Name</div><div class="val">${escapeHtml(lr.testId?.name || 'Diagnostic Test')}</div></div>
          <div><div class="label">Request Reference</div><div class="val" style="font-family:monospace">${escapeHtml(lr.requestNumber)}</div></div>
          <div><div class="label">Report Status</div><div class="val">${escapeHtml(lr.status)}</div></div>
        </div>
        ${
          rows
            ? `<table><thead><tr><th>Parameter</th><th>Result</th><th>Reference Range</th><th>Flag</th></tr></thead><tbody>${rows}</tbody></table>`
            : `<p style="margin-top:14px;font-size:13px;color:#64748B;">Result parameters are pending laboratory verification.</p>`
        }
        ${
          lr.result?.interpretation
            ? `<div style="margin-top:14px;padding:12px;background:#F8FAFC;border-radius:8px;font-size:12.5px;"><strong>Pathologist Interpretation:</strong> ${escapeHtml(lr.result.interpretation)}</div>`
            : ''
        }
      </div>`
    );
  };

  const handlePrintPrescription = (
    rx: NonNullable<PatientDashboardData['recentPrescriptions']>[number]
  ) => {
    const docName = rx.doctorId?.userId
      ? `Dr. ${rx.doctorId.userId.firstName || ''} ${rx.doctorId.userId.lastName || ''}`.trim()
      : 'MetroCare Consultant';
    const rows = rx.items
      .map(
        (item) => `<tr>
          <td><strong>${escapeHtml(item.medicineNameSnapshot)}</strong></td>
          <td>${escapeHtml(item.dosage)}</td>
          <td>${escapeHtml(item.frequency)}</td>
          <td>${escapeHtml(item.durationDays ? `${item.durationDays} days` : 'As directed')}</td>
        </tr>`
      )
      .join('');
    openBrandedPrintWindow(
      `Digital Prescription — ${rx.prescriptionNumber}`,
      `<div class="card">
        <div class="grid">
          <div><div class="label">Patient</div><div class="val">${escapeHtml(fullName)} (${escapeHtml(pCode)})</div></div>
          <div><div class="label">Prescribing Physician</div><div class="val">${escapeHtml(docName)}</div></div>
          <div><div class="label">Prescription #</div><div class="val" style="font-family:monospace">${escapeHtml(rx.prescriptionNumber)}</div></div>
          <div><div class="label">Issued Date</div><div class="val">${escapeHtml(formatDate(rx.createdAt))}</div></div>
        </div>
        <table><thead><tr><th>Medicine</th><th>Dosage</th><th>Frequency</th><th>Duration</th></tr></thead><tbody>${rows}</tbody></table>
      </div>`
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Welcome, ${fullName}`}
        description="Manage your specialist appointments, view verified lab reports & digital prescriptions, and settle bills securely."
        actions={
          <div className="flex flex-wrap items-center gap-2.5">
            <Link to="/appointments">
              <Button variant="clinical" className="whitespace-nowrap">
                Book Appointment
              </Button>
            </Link>
            <Link to="/billing">
              <Button variant="outline" className="whitespace-nowrap">
                My Invoices
              </Button>
            </Link>
          </div>
        }
      />

      {/* 1. Digital Patient Health ID Card & Emergency Profile Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-navy-950 via-navy-900 to-[#0E4A52] p-5 text-white shadow-card sm:p-6">
        <div
          className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-clinical-500/15 blur-3xl"
          aria-hidden="true"
        />
        <div className="relative flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 font-mono text-xs font-semibold text-clinical-200 ring-1 ring-inset ring-white/15">
                <Activity className="h-3.5 w-3.5" />
                {pCode}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-clinical-500/20 px-2.5 py-1 text-xs font-bold text-clinical-100 ring-1 ring-inset ring-clinical-500/30">
                <Droplets className="h-3 w-3" />
                Blood Group: {profile?.bloodGroup || 'Not Set'}
              </span>
              {(profile?.gender || ageLabel) && (
                <span className="rounded-full bg-white/10 px-2.5 py-1 text-xs font-medium text-slate-200">
                  {[profile?.gender, ageLabel].filter(Boolean).join(' • ')}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-1.5 text-xs text-slate-200">
              <span className="inline-flex items-center gap-1.5">
                <ShieldAlert className="h-3.5 w-3.5 text-amber-300" />
                <strong className="text-white">Allergies:</strong>{' '}
                {allergies.length > 0 ? allergies.join(', ') : 'None recorded'}
              </span>
              {chronicConditions.length > 0 && (
                <span className="inline-flex items-center gap-1.5">
                  <AlertCircle className="h-3.5 w-3.5 text-clinical-200" />
                  <strong className="text-white">Conditions:</strong> {chronicConditions.join(', ')}
                </span>
              )}
              {profile?.emergencyContact?.name && (
                <span className="inline-flex items-center gap-1.5">
                  <PhoneCall className="h-3.5 w-3.5 text-clinical-200" />
                  <strong className="text-white">Emergency:</strong> {profile.emergencyContact.name}{' '}
                  {profile.emergencyContact.phone ? `(${profile.emergencyContact.phone})` : ''}
                </span>
              )}
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={handlePrintHealthIdCard}
              leftIcon={<Printer className="h-3.5 w-3.5" />}
              className="whitespace-nowrap border-white/25 bg-white/10 text-white hover:bg-white/20 hover:text-white"
            >
              Print Health ID
            </Button>
            <Link to="/profile">
              <Button
                size="sm"
                variant="outline"
                className="whitespace-nowrap border-white/20 bg-transparent text-slate-100 hover:bg-white/10 hover:text-white"
              >
                Update Profile
              </Button>
            </Link>
          </div>
        </div>
      </div>

      {/* 2. Quick Hospital Services Strip + 24/7 Emergency Hotline */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Link
          to="/doctors"
          className="group flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-card transition-all hover:-translate-y-0.5 hover:border-clinical-500/40 hover:shadow-card-hover"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-navy-50 text-navy-900">
              <Stethoscope className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-navy-900">Find a Specialist</p>
              <p className="text-[11px] text-slate-500">20+ consultant doctors</p>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-clinical-600" />
        </Link>

        <Link
          to="/departments"
          className="group flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-card transition-all hover:-translate-y-0.5 hover:border-clinical-500/40 hover:shadow-card-hover"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-clinical-50 text-clinical-700">
              <Building2 className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-navy-900">Departments</p>
              <p className="text-[11px] text-slate-500">Clinical centers &amp; floors</p>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-clinical-600" />
        </Link>

        <Link
          to="/medical-records"
          className="group flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-card transition-all hover:-translate-y-0.5 hover:border-clinical-500/40 hover:shadow-card-hover"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-50 text-sky-700">
              <FileText className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-navy-900">Medical History</p>
              <p className="text-[11px] text-slate-500">Consultations &amp; notes</p>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-clinical-600" />
        </Link>

        <a
          href="tel:+94112691111"
          className="group flex items-center justify-between rounded-2xl border border-red-200/80 bg-red-50/50 p-4 shadow-card transition-all hover:-translate-y-0.5 hover:border-red-300 hover:bg-red-50"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-100 text-red-700">
              <PhoneCall className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-red-900">24/7 Emergency</p>
              <p className="font-mono text-xs font-semibold text-red-700">+94 11 269 1111</p>
            </div>
          </div>
          <span className="rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-bold uppercase text-red-700">
            Ambulance
          </span>
        </a>
      </div>

      {/* KPI Row */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Upcoming Appointments"
          value={k.upcomingAppointments}
          icon={<CalendarDays className="h-5 w-5" />}
          accent="navy"
        />
        <StatCard
          title="Hospital Visits"
          value={k.totalVisits}
          icon={<Activity className="h-5 w-5" />}
          accent="clinical"
        />
        <StatCard
          title="Verified Lab Reports"
          value={k.verifiedLabReports}
          subtitle={`${k.activePrescriptions} prescriptions`}
          icon={<FlaskConical className="h-5 w-5" />}
          accent="emerald"
        />
        <StatCard
          title="Outstanding Balance"
          value={formatCurrency(k.outstandingBalance)}
          icon={<Receipt className="h-5 w-5" />}
          accent={k.outstandingBalance > 0 ? 'amber' : 'emerald'}
        />
      </div>

      {/* 3. Live Hospital Care Journey Tracker + 4. Latest Clinical Vitals Snapshot */}
      <div className="grid gap-6 lg:grid-cols-12">
        {data.careJourney && (
          <Card className="lg:col-span-7">
            <CardHeader
              title="Latest Hospital Visit Progress"
              description={`${data.careJourney.referenceNumber}${data.careJourney.doctorName ? ` • ${data.careJourney.doctorName}` : ''}${data.careJourney.departmentName ? ` (${data.careJourney.departmentName})` : ''}`}
              action={<StatusBadge status={data.careJourney.stage === 6 ? 'Completed' : 'In Progress'} />}
            />

            <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-6">
              {JOURNEY_STEPS.map((item) => {
                const done = data.careJourney!.stage > item.step || data.careJourney!.stage === 6;
                const current = data.careJourney!.stage === item.step && data.careJourney!.stage < 6;
                return (
                  <div
                    key={item.step}
                    className={`flex flex-col items-center rounded-xl border p-2.5 text-center transition-colors ${
                      done
                        ? 'border-clinical-200 bg-clinical-50/70 text-clinical-800'
                        : current
                          ? 'border-navy-900 bg-navy-900 text-white shadow-sm'
                          : 'border-slate-200 bg-slate-50 text-slate-400'
                    }`}
                  >
                    <span
                      className={`flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold ${
                        done
                          ? 'bg-clinical-600 text-white'
                          : current
                            ? 'bg-clinical-500 text-white'
                            : 'bg-slate-200 text-slate-500'
                      }`}
                    >
                      {done ? <Check className="h-3.5 w-3.5" /> : item.step}
                    </span>
                    <span className="mt-1.5 text-[11px] font-semibold leading-tight">
                      {item.label}
                    </span>
                  </div>
                );
              })}
            </div>
            <p className="mt-3 text-xs text-slate-600">
              Current Stage:{' '}
              <strong className="text-navy-900">{data.careJourney.statusLabel}</strong>
            </p>
          </Card>
        )}

        <Card className={data.careJourney ? 'lg:col-span-5' : 'lg:col-span-12'}>
          <CardHeader
            title="Latest Clinical Vitals"
            description={
              data.latestMedicalRecord
                ? `Recorded ${formatDate(data.latestMedicalRecord.visitDate)}${
                    data.latestMedicalRecord.doctorId?.userId
                      ? ` by Dr. ${data.latestMedicalRecord.doctorId.userId.firstName} ${data.latestMedicalRecord.doctorId.userId.lastName}`
                      : ''
                  }`
                : 'Your most recent consultation measurements'
            }
          />
          {!hasVitals ? (
            <p className="py-5 text-center text-xs text-slate-500">
              Clinical vitals (Blood Pressure, Heart Rate, Temperature, SpO₂) will appear here once
              recorded during a doctor consultation.
            </p>
          ) : (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-2">
                {vitals?.bloodPressure && (
                  <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3">
                    <p className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                      <HeartPulse className="h-3.5 w-3.5 text-clinical-600" />
                      Blood Pressure
                    </p>
                    <p className="mt-1 font-display text-base font-bold text-navy-900">
                      {vitals.bloodPressure}{' '}
                      <span className="text-[11px] font-normal text-slate-500">mmHg</span>
                    </p>
                  </div>
                )}
                {vitals?.heartRate !== undefined && (
                  <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3">
                    <p className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                      <Activity className="h-3.5 w-3.5 text-clinical-600" />
                      Heart Rate
                    </p>
                    <p className="mt-1 font-display text-base font-bold text-navy-900">
                      {vitals.heartRate}{' '}
                      <span className="text-[11px] font-normal text-slate-500">bpm</span>
                    </p>
                  </div>
                )}
                {vitals?.temperatureC !== undefined && (
                  <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3">
                    <p className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                      <Thermometer className="h-3.5 w-3.5 text-clinical-600" />
                      Temperature
                    </p>
                    <p className="mt-1 font-display text-base font-bold text-navy-900">
                      {vitals.temperatureC}{' '}
                      <span className="text-[11px] font-normal text-slate-500">°C</span>
                    </p>
                  </div>
                )}
                {vitals?.spo2 !== undefined && (
                  <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3">
                    <p className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                      <Wind className="h-3.5 w-3.5 text-clinical-600" />
                      SpO₂ Oxygen
                    </p>
                    <p className="mt-1 font-display text-base font-bold text-navy-900">
                      {vitals.spo2}
                      <span className="text-[11px] font-normal text-slate-500">%</span>
                    </p>
                  </div>
                )}
              </div>
              {data.latestMedicalRecord?.diagnoses?.[0] && (
                <p className="rounded-xl bg-clinical-50/70 px-3 py-2 text-xs text-clinical-900">
                  <strong>Latest Diagnosis:</strong>{' '}
                  {data.latestMedicalRecord.diagnoses[0].description}
                </p>
              )}
            </div>
          )}
        </Card>
      </div>

      {/* Upcoming Appointments & Recent Invoices (with Instant PDF Receipt Download) */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader
            title="My Upcoming Appointments"
            description="Confirmed and active scheduled consultations"
            action={
              <Link to="/appointments">
                <Button size="sm" variant="clinical" className="whitespace-nowrap">
                  Book New
                </Button>
              </Link>
            }
          />
          {(data.upcomingAppointments ?? []).length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">
              No upcoming appointments yet. Click &ldquo;Book New&rdquo; to schedule a visit with a
              specialist.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {data.upcomingAppointments!.map((apt) => (
                <div
                  key={apt._id}
                  className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"
                >
                  <div>
                    <p className="font-semibold text-navy-900">
                      Dr. {apt.doctorId?.userId?.firstName} {apt.doctorId?.userId?.lastName}
                      {apt.departmentId?.name ? (
                        <span className="ml-2 text-xs font-normal text-clinical-700">
                          • {apt.departmentId.name}
                        </span>
                      ) : null}
                    </p>
                    <p className="text-xs text-slate-500">
                      {apt.appointmentNumber} • {formatDateTime(apt.scheduledStart)} • {apt.reason}
                    </p>
                  </div>
                  <StatusBadge status={apt.status} />
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader
            title="Recent Invoices & Bills"
            description="Pay pending bills online via Card, LankaQR, or Bank Transfer and download PDF receipts"
          />
          {(data.pendingVerificationPayments ?? []).length > 0 && (
            <div className="mb-3 rounded-xl border border-amber-200 bg-amber-50/80 p-3 text-xs text-amber-900">
              <p className="flex items-center gap-1.5 font-semibold">
                <Clock className="h-3.5 w-3.5 text-amber-700" />
                {data.pendingVerificationPayments!.length} Bank Slip(s) Awaiting Accounts Review
              </p>
              {data.pendingVerificationPayments!.map((pp) => (
                <p key={pp._id} className="mt-1 text-[11px] text-amber-800">
                  {pp.invoiceId?.invoiceNumber} • {formatCurrency(pp.amount)} ({pp.paymentMethod},
                  Ref: <span className="font-mono">{pp.transactionReference}</span>)
                </p>
              ))}
            </div>
          )}
          {(data.recentInvoices ?? []).length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">No invoices generated yet.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {data.recentInvoices!.map((inv) => {
                const hasPending = (data.pendingVerificationPayments ?? []).some(
                  (pp) => pp.invoiceId?._id === inv._id
                );
                return (
                  <div
                    key={inv._id}
                    className="flex flex-wrap items-center justify-between gap-2 py-3 text-xs"
                  >
                    <div>
                      <p className="font-mono font-semibold text-navy-900">{inv.invoiceNumber}</p>
                      <p className="text-slate-500">
                        Total {formatCurrency(inv.totalAmount)} • Due{' '}
                        {formatCurrency(inv.balanceAmount)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <StatusBadge status={inv.paymentStatus} />
                      <Button
                        size="sm"
                        variant="outline"
                        leftIcon={<Printer className="h-3.5 w-3.5" />}
                        isLoading={printingInvoiceId === inv._id}
                        onClick={() => void handlePrintInvoice(inv._id)}
                        title="Print / Save PDF Invoice & Receipt"
                      >
                        PDF
                      </Button>
                      {inv.balanceAmount > 0 && inv.paymentStatus !== 'Cancelled' && (
                        <Button
                          size="sm"
                          variant="clinical"
                          leftIcon={<CreditCard className="h-3.5 w-3.5" />}
                          onClick={() => onPayInvoice(inv)}
                        >
                          {hasPending ? 'Pay Remaining' : 'Pay Now'}
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </div>

      {/* Lab Reports & Prescriptions with 1-Click Print/Download */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader
            title="My Lab Reports"
            description="Diagnostic tests and verified pathology results"
            action={
              <Link to="/laboratory" className="text-xs font-semibold text-clinical-700 hover:underline">
                View All
              </Link>
            }
          />
          {(data.recentLabRequests ?? []).length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">No laboratory requests on file.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {data.recentLabRequests!.map((lr) => (
                <div
                  key={lr._id}
                  className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-navy-900">
                      {lr.testId?.name}{' '}
                      <span className="font-mono text-[11px] font-normal text-slate-500">
                        ({lr.requestNumber})
                      </span>
                    </p>
                    {lr.result?.parameters?.[0] && (
                      <p className="mt-0.5 text-slate-600">
                        {lr.result.parameters[0].parameterName}: {lr.result.parameters[0].value}{' '}
                        {lr.result.parameters[0].unit || ''} ({lr.result.parameters[0].flag})
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <StatusBadge status={lr.status} />
                    {lr.status === 'Verified' && (
                      <Button
                        size="sm"
                        variant="outline"
                        leftIcon={<Printer className="h-3.5 w-3.5" />}
                        onClick={() => handlePrintLabReport(lr)}
                      >
                        Report
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card>
          <CardHeader
            title="My Prescriptions"
            description="Digital prescriptions issued by MetroCare doctors"
            action={
              <Link
                to="/medical-records"
                className="text-xs font-semibold text-clinical-700 hover:underline"
              >
                View All
              </Link>
            }
          />
          {(data.recentPrescriptions ?? []).length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">No prescriptions recorded yet.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {data.recentPrescriptions!.map((rx) => (
                <div
                  key={rx._id}
                  className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
                >
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-1.5 font-mono font-semibold text-navy-900">
                      <Pill className="h-3.5 w-3.5 text-clinical-600" />
                      {rx.prescriptionNumber}
                    </p>
                    <p className="mt-0.5 truncate text-slate-600">
                      {rx.items.map((i) => `${i.medicineNameSnapshot} (${i.dosage})`).join(', ')}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <StatusBadge status={rx.status} />
                    <Button
                      size="sm"
                      variant="outline"
                      leftIcon={<Printer className="h-3.5 w-3.5" />}
                      onClick={() => handlePrintPrescription(rx)}
                    >
                      Print Rx
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
};
