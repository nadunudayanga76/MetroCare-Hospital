import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  BedDouble,
  BriefcaseMedical,
  CalendarDays,
  CheckCircle2,
  Clock,
  CreditCard,
  DollarSign,
  FlaskConical,
  Pill,
  Receipt,
  Stethoscope,
  Users,
  XCircle
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import { extractApiErrorMessage } from '@/api/axiosClient';
import { StatusBadge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { Card, CardHeader } from '@/components/common/Card';
import { PageHeader } from '@/components/data-display/PageHeader';
import { StatCard } from '@/components/data-display/StatCard';
import { Alert, Spinner } from '@/components/feedback/Feedback';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { PatientPayModal, PayableInvoiceSummary } from '@/modules/billing/PatientPayModal';
import {
  DoctorConsultationModal,
  QueueVisitItem
} from '@/modules/emr/DoctorConsultationModal';
import { pharmacyBillingService } from '@/services/pharmacyBilling.service';
import { staffAnalyticsService } from '@/services/staffAnalytics.service';
import { formatCurrency, formatDateTime } from '@/utils/formatters';

const CHART_COLORS = ['#0F2942', '#0D9488', '#0284C7', '#D97706', '#15803D', '#DC2626', '#64748B'];

export const RoleDashboardPage: React.FC = () => {
  const { user } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [activeConsultVisit, setActiveConsultVisit] = useState<QueueVisitItem | null>(null);
  const [patientPayInvoice, setPatientPayInvoice] = useState<PayableInvoiceSummary | null>(null);

  const verifyPaymentMutation = useMutation({
    mutationFn: ({ id, decision }: { id: string; decision: 'Approve' | 'Reject' }) =>
      pharmacyBillingService.verifyPayment(id, decision),
    onSuccess: (_, vars) => {
      toast.success(
        vars.decision === 'Approve' ? 'Payment Verified & Approved' : 'Payment Declined',
        vars.decision === 'Approve'
          ? 'Invoice balance updated and patient notified.'
          : 'Patient has been notified that the submission was declined.'
      );
      void queryClient.invalidateQueries({ queryKey: ['role-dashboard'] });
      void queryClient.invalidateQueries({ queryKey: ['invoices'] });
      void queryClient.invalidateQueries({ queryKey: ['payments'] });
    },
    onError: (err) => toast.error('Verification Failed', extractApiErrorMessage(err))
  });

  const query = useQuery({
    queryKey: ['role-dashboard', user?.roleCode],
    queryFn: () => staffAnalyticsService.getDashboardSummary(),
    enabled: Boolean(user)
  });

  if (query.isLoading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center gap-3">
        <Spinner size="md" />
        <span className="text-sm font-medium text-slate-600">
          Loading live MongoDB analytics for {user?.roleName} Dashboard...
        </span>
      </div>
    );
  }

  if (query.isError || !query.data) {
    return (
      <Alert variant="error" title="Dashboard Unavailable">
        {extractApiErrorMessage(query.error, 'Could not load dashboard metrics.')}
      </Alert>
    );
  }

  const data = query.data as {
    role: string;
    kpis: Record<string, number>;
    charts?: Record<string, Array<{ name?: string; month?: string; value?: number; revenue?: number }>>;
    upcomingAppointments?: Array<{
      _id: string;
      appointmentNumber: string;
      scheduledStart: string;
      status: string;
      reason: string;
      patientId?: { patientId: string; firstName: string; lastName: string };
      doctorId?: { userId?: { firstName: string; lastName: string } };
    }>;
    checkedInQueue?: QueueVisitItem[];
    recentVerifiedLabs?: Array<{
      _id: string;
      requestNumber: string;
      patientId?: { patientId: string; firstName: string; lastName: string };
      testId?: { testCode: string; name: string };
      result?: {
        parameters?: Array<{ parameterName: string; value: string; unit?: string; flag: string }>;
        interpretation?: string;
      } | null;
    }>;
    activeAdmissions?: Array<{
      _id: string;
      admissionNumber: string;
      admissionDate: string;
      patientId?: { patientId: string; firstName: string; lastName: string };
      wardId?: { name: string; type: string };
      bedId?: { bedNumber: string };
    }>;
    patientProfile?: {
      patientId: string;
      firstName: string;
      lastName: string;
      bloodGroup?: string;
    } | null;
    recentVisits?: Array<{
      _id: string;
      visitNumber: string;
      visitDate: string;
      status: string;
      chiefComplaint?: string;
      doctorId?: { userId?: { firstName: string; lastName: string } };
      departmentId?: { name: string };
    }>;
    recentLabRequests?: Array<{
      _id: string;
      requestNumber: string;
      status: string;
      testId?: { testCode: string; name: string };
      result?: {
        parameters?: Array<{ parameterName: string; value: string; unit?: string; flag: string }>;
      } | null;
    }>;
    recentPrescriptions?: Array<{
      _id: string;
      prescriptionNumber: string;
      status: string;
      createdAt: string;
      items: Array<{ medicineNameSnapshot: string; dosage: string; frequency: string }>;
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
    pendingVerifications?: Array<{
      _id: string;
      receiptNumber: string;
      amount: number;
      paymentMethod: string;
      transactionReference?: string;
      paymentDate: string;
      invoiceId?: { _id: string; invoiceNumber: string; balanceAmount: number };
      patientId?: { patientId: string; firstName: string; lastName: string };
    }>;
  };

  const k = data.kpis;

  // 1. ADMINISTRATOR DASHBOARD
  if (data.role === 'ADMIN') {
    const revSeries = data.charts?.monthlyRevenue ?? [];
    const aptSeries = data.charts?.appointmentsByStatus ?? [];
    return (
      <div className="space-y-6">
        <PageHeader
          title="Executive Hospital Overview"
          description="Live hospital-wide KPIs aggregated directly from MongoDB Atlas across clinical, lab, pharmacy, and financial operations."
          actions={
            <Link to="/reports">
              <Button variant="clinical">Open Analytics Studio</Button>
            </Link>
          }
        />

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard title="Total Patients" value={k.totalPatients} icon={<Users className="h-5 w-5" />} accent="navy" />
          <StatCard
            title="Today's Appointments"
            value={k.todaysAppointments}
            subtitle={`${k.completedAppointments} completed all-time`}
            icon={<CalendarDays className="h-5 w-5" />}
            accent="clinical"
          />
          <StatCard
            title="Current Inpatients"
            value={k.currentInpatients}
            subtitle={`${k.totalDoctors} active doctors • ${k.totalEmployees} staff`}
            icon={<BedDouble className="h-5 w-5" />}
            accent="sky"
          />
          <StatCard
            title="Net Collected Revenue"
            value={formatCurrency(k.totalRevenue)}
            subtitle={`Receivables: ${formatCurrency(k.outstandingBalance)}`}
            icon={<DollarSign className="h-5 w-5" />}
            accent="emerald"
          />
          <StatCard title="Active Doctors" value={k.totalDoctors} icon={<Stethoscope className="h-5 w-5" />} accent="navy" />
          <StatCard title="Active Employees" value={k.totalEmployees} icon={<BriefcaseMedical className="h-5 w-5" />} accent="sky" />
          <StatCard title="Pending Lab Requests" value={k.pendingLabRequests} icon={<FlaskConical className="h-5 w-5" />} accent="amber" />
          <StatCard title="Pharmacy Stock/Expiry Alerts" value={k.pharmacyAlerts} icon={<AlertTriangle className="h-5 w-5" />} accent="red" />
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-7">
            <CardHeader title="Monthly Revenue Collection" description="Verified hospital payments grouped by month" />
            <div className="h-72">
              {revSeries.length === 0 ? (
                <p className="flex h-full items-center justify-center text-sm text-slate-400">
                  No payment history recorded yet.
                </p>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={revSeries}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                    <YAxis tick={{ fontSize: 12 }} />
                    <Tooltip formatter={(v: number) => formatCurrency(v)} />
                    <Area type="monotone" dataKey="revenue" stroke="#0D9488" fill="#CCFBF1" strokeWidth={2} />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </div>
          </Card>

          <Card className="lg:col-span-5">
            <CardHeader title="Appointments by Status" description="Distribution across booking lifecycle" />
            <div className="h-72">
              {aptSeries.length === 0 ? (
                <p className="flex h-full items-center justify-center text-sm text-slate-400">
                  No appointments scheduled yet.
                </p>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={aptSeries} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={90} label>
                      {aptSeries.map((_, idx) => (
                        <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </div>
          </Card>
        </div>
      </div>
    );
  }

  // 2. DOCTOR DASHBOARD
  if (data.role === 'DOCTOR') {
    return (
      <div className="space-y-6">
        <PageHeader
          title={`Dr. ${user?.firstName} ${user?.lastName} — Clinical Workspace`}
          description="Your live appointments queue, EMR consultations, prescriptions, and diagnostic lab tracking."
          actions={
            <div className="flex gap-2">
              <Link to="/medical-records"><Button variant="clinical">Open EMR</Button></Link>
              <Link to="/laboratory"><Button variant="outline">Lab Results</Button></Link>
            </div>
          }
        />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard title="Today's Appointments" value={k.todaysAppointments} subtitle={`${k.totalAppointments} total assigned`} icon={<CalendarDays className="h-5 w-5" />} accent="navy" />
          <StatCard title="Consultations (EMR)" value={k.totalConsultations} icon={<Activity className="h-5 w-5" />} accent="clinical" />
          <StatCard title="Verified Lab Results" value={k.verifiedLabs} subtitle={`${k.pendingLabs} in progress`} icon={<FlaskConical className="h-5 w-5" />} accent="emerald" />
          <StatCard title="Prescriptions Issued" value={k.issuedPrescriptions} icon={<Pill className="h-5 w-5" />} accent="sky" />
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-7">
            <CardHeader
              title="Checked-In Patient Waiting Queue"
              description="Patients checked in by reception ready for consultation (Steps 2–5)"
            />
            {(data.checkedInQueue ?? []).length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-500">
                No checked-in patients currently waiting.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {data.checkedInQueue!.map((visit) => (
                  <div
                    key={visit._id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
                  >
                    <div>
                      <p className="font-semibold text-navy-900">
                        {visit.patientId?.firstName} {visit.patientId?.lastName}{' '}
                        <span className="font-mono text-xs text-slate-500">
                          ({visit.patientId?.patientId})
                        </span>
                      </p>
                      <p className="text-xs text-slate-500">
                        Visit {visit.visitNumber} • {visit.chiefComplaint || 'General consultation'}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge status={visit.status} />
                      <Button
                        size="sm"
                        variant="clinical"
                        onClick={() => setActiveConsultVisit(visit)}
                      >
                        Consult Patient
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card className="lg:col-span-5">
            <CardHeader
              title="Verified Lab Results Ready"
              description="Signed-off diagnostic reports for your review"
            />
            {(data.recentVerifiedLabs ?? []).length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-500">
                No verified lab results yet.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {data.recentVerifiedLabs!.map((lab) => (
                  <div key={lab._id} className="py-3 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-navy-900">
                        {lab.testId?.name} ({lab.requestNumber})
                      </span>
                      <StatusBadge status="Verified" />
                    </div>
                    <p className="mt-0.5 text-slate-600">
                      {lab.patientId?.firstName} {lab.patientId?.lastName} •{' '}
                      {lab.result?.parameters?.[0]
                        ? `${lab.result.parameters[0].parameterName}: ${lab.result.parameters[0].value} ${lab.result.parameters[0].unit || ''} (${lab.result.parameters[0].flag})`
                        : 'Report ready'}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>

        <Card>
          <CardHeader title="Upcoming Patient Appointments" description="Assigned clinical schedule" />
          {(data.upcomingAppointments ?? []).length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">No upcoming appointments queued.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {data.upcomingAppointments!.map((apt) => (
                <div key={apt._id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                  <div>
                    <p className="font-semibold text-slate-900">
                      {apt.patientId?.firstName} {apt.patientId?.lastName}{' '}
                      <span className="font-mono text-xs text-slate-500">({apt.patientId?.patientId})</span>
                    </p>
                    <p className="text-xs text-slate-500">
                      {formatDateTime(apt.scheduledStart)} • {apt.reason}
                    </p>
                  </div>
                  <StatusBadge status={apt.status} />
                </div>
              ))}
            </div>
          )}
        </Card>

        <DoctorConsultationModal
          visit={activeConsultVisit}
          onClose={() => setActiveConsultVisit(null)}
        />
      </div>
    );
  }

  // 3. NURSE DASHBOARD
  if (data.role === 'NURSE') {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Nursing Station Dashboard"
          description="Monitor active inpatients, ward bed occupancy, and daily nursing care observations."
          actions={<Link to="/medical-records"><Button variant="clinical">Record Nursing Note</Button></Link>}
        />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard title="Active Inpatients" value={k.currentInpatients} icon={<BedDouble className="h-5 w-5" />} accent="clinical" />
          <StatCard title="Occupied Beds" value={k.occupiedBeds} icon={<Activity className="h-5 w-5" />} accent="amber" />
          <StatCard title="Available Beds" value={k.availableBeds} icon={<CheckCircle2 className="h-5 w-5" />} accent="emerald" />
          <StatCard title="Nursing Notes Today" value={k.notesToday} icon={<Users className="h-5 w-5" />} accent="navy" />
        </div>
        <Card>
          <CardHeader title="Active Inpatient Roster" description="Patients currently admitted in hospital wards" />
          {(data.activeAdmissions ?? []).length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">No active inpatients at this time.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {data.activeAdmissions!.map((adm) => (
                <div key={adm._id} className="flex items-center justify-between py-3 text-sm">
                  <div>
                    <p className="font-semibold text-slate-900">
                      {adm.patientId?.firstName} {adm.patientId?.lastName} ({adm.patientId?.patientId})
                    </p>
                    <p className="text-xs text-slate-500">
                      {adm.wardId?.name} • Bed {adm.bedId?.bedNumber} • Admitted {formatDateTime(adm.admissionDate)}
                    </p>
                  </div>
                  <StatusBadge status="Admitted" />
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    );
  }

  // 4. RECEPTIONIST DASHBOARD
  if (data.role === 'RECEPTIONIST') {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Front Desk & Reception Dashboard"
          description="Patient registration desk, appointment check-ins, and inpatient bed availability."
          actions={
            <div className="flex gap-2">
              <Link to="/patients"><Button>Register Patient</Button></Link>
              <Link to="/appointments"><Button variant="clinical">Book Appointment</Button></Link>
            </div>
          }
        />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard title="Registered Patients" value={k.totalPatients} icon={<Users className="h-5 w-5" />} accent="navy" />
          <StatCard title="Today's Appointments" value={k.todaysAppointments} icon={<CalendarDays className="h-5 w-5" />} accent="clinical" />
          <StatCard title="Checked-In Queue" value={k.checkedInCount} icon={<CheckCircle2 className="h-5 w-5" />} accent="amber" />
          <StatCard title="Available Ward Beds" value={k.availableBeds} icon={<BedDouble className="h-5 w-5" />} accent="emerald" />
        </div>
        <Card>
          <CardHeader title="Active Front Desk Schedule" />
          {(data.upcomingAppointments ?? []).length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">No upcoming bookings.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {data.upcomingAppointments!.map((apt) => (
                <div key={apt._id} className="flex items-center justify-between py-3 text-sm">
                  <div>
                    <p className="font-semibold text-slate-900">
                      {apt.patientId?.firstName} {apt.patientId?.lastName} — Dr. {apt.doctorId?.userId?.firstName} {apt.doctorId?.userId?.lastName}
                    </p>
                    <p className="text-xs text-slate-500">{formatDateTime(apt.scheduledStart)} • {apt.appointmentNumber}</p>
                  </div>
                  <StatusBadge status={apt.status} />
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    );
  }

  // 5. LABORATORY STAFF DASHBOARD
  if (data.role === 'LAB_STAFF') {
    const labSeries = data.charts?.statusBreakdown ?? [];
    return (
      <div className="space-y-6">
        <PageHeader
          title="Clinical Laboratory Dashboard"
          description="Monitor specimen queue, in-progress diagnostics, and results awaiting verification."
          actions={<Link to="/laboratory"><Button variant="clinical">Open Lab Workbench</Button></Link>}
        />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <StatCard title="New Requests" value={k.requested} icon={<FlaskConical className="h-5 w-5" />} accent="sky" />
          <StatCard title="Samples Collected" value={k.sampleCollected} icon={<Activity className="h-5 w-5" />} accent="amber" />
          <StatCard title="Processing" value={k.processing} icon={<FlaskConical className="h-5 w-5" />} accent="clinical" />
          <StatCard title="Awaiting Verify" value={k.awaitingVerification} icon={<AlertTriangle className="h-5 w-5" />} accent="navy" />
          <StatCard title="Verified Today" value={k.verifiedToday} icon={<CheckCircle2 className="h-5 w-5" />} accent="emerald" />
        </div>
        <Card>
          <CardHeader title="Laboratory Pipeline Distribution" />
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={labSeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="value" fill="#0D9488" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>
    );
  }

  // 6. PHARMACIST DASHBOARD
  if (data.role === 'PHARMACIST') {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Pharmacy Operations Dashboard"
          description="Real-time inventory health, expiry watchlists, and pending prescription dispensing queue."
          actions={<Link to="/pharmacy"><Button variant="clinical">Open Pharmacy Inventory</Button></Link>}
        />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <StatCard title="Active Medicine SKUs" value={k.totalMedicines} icon={<Pill className="h-5 w-5" />} accent="navy" />
          <StatCard title="Pending Prescriptions" value={k.pendingPrescriptions} subtitle={`${k.dispensedTotal} dispensed all-time`} icon={<Activity className="h-5 w-5" />} accent="clinical" />
          <StatCard title="Low Stock Items" value={k.lowStockCount} icon={<AlertTriangle className="h-5 w-5" />} accent="amber" />
          <StatCard title="Expiring Soon" value={k.expiringSoonCount} icon={<AlertTriangle className="h-5 w-5" />} accent="amber" />
          <StatCard title="Expired Batches" value={k.expiredCount} icon={<AlertTriangle className="h-5 w-5" />} accent="red" />
        </div>
      </div>
    );
  }

  // 7. PATIENT PORTAL DASHBOARD
  if (data.role === 'PATIENT') {
    const pCode = data.patientProfile?.patientId || user?.patientCode || 'PAT-PORTAL';
    return (
      <div className="space-y-6">
        <PageHeader
          title={`Welcome, ${user?.firstName} ${user?.lastName}`}
          description={`Patient ID: ${pCode} — Book doctor appointments and track your visits, verified lab reports, prescriptions, and bills.`}
          actions={
            <div className="flex gap-2">
              <Link to="/appointments">
                <Button variant="clinical">Book Appointment</Button>
              </Link>
              <Link to="/billing">
                <Button variant="outline">My Invoices</Button>
              </Link>
            </div>
          }
        />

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

        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-7">
            <CardHeader
              title="My Upcoming Appointments"
              description="Confirmed and active scheduled consultations"
              action={
                <Link to="/appointments">
                  <Button size="sm" variant="clinical">
                    Book New
                  </Button>
                </Link>
              }
            />
            {(data.upcomingAppointments ?? []).length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-500">
                No upcoming appointments yet. Click &ldquo;Book New&rdquo; to schedule a visit with a specialist.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {data.upcomingAppointments!.map((apt) => (
                  <div key={apt._id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                    <div>
                      <p className="font-semibold text-navy-900">
                        Dr. {apt.doctorId?.userId?.firstName} {apt.doctorId?.userId?.lastName}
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
            <CardHeader title="Recent Invoices & Bills" description="Pay pending bills online for accountant verification" />
            {(data.pendingVerificationPayments ?? []).length > 0 && (
              <div className="mb-3 rounded-xl border border-amber-200 bg-amber-50/80 p-3 text-xs text-amber-900">
                <p className="flex items-center gap-1.5 font-semibold">
                  <Clock className="h-3.5 w-3.5 text-amber-700" />
                  {data.pendingVerificationPayments!.length} Payment(s) Awaiting Accountant Verification
                </p>
                {data.pendingVerificationPayments!.map((pp) => (
                  <p key={pp._id} className="mt-1 text-[11px] text-amber-800">
                    {pp.invoiceId?.invoiceNumber} • {formatCurrency(pp.amount)} ({pp.paymentMethod}, Ref:{' '}
                    <span className="font-mono">{pp.transactionReference}</span>)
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
                    <div key={inv._id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-xs">
                      <div>
                        <p className="font-mono font-semibold text-navy-900">{inv.invoiceNumber}</p>
                        <p className="text-slate-500">
                          Total {formatCurrency(inv.totalAmount)} • Due {formatCurrency(inv.balanceAmount)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <StatusBadge status={inv.paymentStatus} />
                        {inv.balanceAmount > 0 && inv.paymentStatus !== 'Cancelled' && (
                          <Button
                            size="sm"
                            variant="clinical"
                            leftIcon={<CreditCard className="h-3.5 w-3.5" />}
                            onClick={() => setPatientPayInvoice(inv)}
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

        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader title="My Lab Reports" description="Diagnostic tests and verified results" />
            {(data.recentLabRequests ?? []).length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-500">No laboratory requests on file.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {data.recentLabRequests!.map((lr) => (
                  <div key={lr._id} className="flex items-center justify-between py-2.5 text-xs">
                    <div>
                      <p className="font-semibold text-navy-900">
                        {lr.testId?.name} ({lr.requestNumber})
                      </p>
                      {lr.result?.parameters?.[0] && (
                        <p className="text-slate-600">
                          {lr.result.parameters[0].parameterName}: {lr.result.parameters[0].value}{' '}
                          {lr.result.parameters[0].unit || ''} ({lr.result.parameters[0].flag})
                        </p>
                      )}
                    </div>
                    <StatusBadge status={lr.status} />
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card>
            <CardHeader title="My Prescriptions" description="Digital prescriptions issued by doctors" />
            {(data.recentPrescriptions ?? []).length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-500">No prescriptions recorded yet.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {data.recentPrescriptions!.map((rx) => (
                  <div key={rx._id} className="flex items-center justify-between py-2.5 text-xs">
                    <div>
                      <p className="font-mono font-semibold text-navy-900">{rx.prescriptionNumber}</p>
                      <p className="text-slate-600">
                        {rx.items.map((i) => `${i.medicineNameSnapshot} (${i.dosage})`).join(', ')}
                      </p>
                    </div>
                    <StatusBadge status={rx.status} />
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>

        <PatientPayModal
          invoice={patientPayInvoice}
          onClose={() => setPatientPayInvoice(null)}
        />
      </div>
    );
  }

  // 8. ACCOUNTANT DASHBOARD
  const byCharge = data.charts?.byChargeType ?? [];
  const revMonthly = data.charts?.monthlyRevenue ?? [];
  const pendingVerifs = data.pendingVerifications ?? [];
  return (
    <div className="space-y-6">
      <PageHeader
        title="Hospital Finance & Billing Dashboard"
        description="Real-time revenue collections, patient payment verifications, receivables tracking, and service-line billing breakdowns."
        actions={
          <div className="flex gap-2">
            <Link to="/billing"><Button variant="clinical">Manage Invoices</Button></Link>
            <Link to="/reports"><Button variant="outline">Financial Reports</Button></Link>
          </div>
        }
      />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard title="Net Collected Revenue" value={formatCurrency(k.totalCollected)} icon={<DollarSign className="h-5 w-5" />} accent="emerald" />
        <StatCard title="Outstanding Receivables" value={formatCurrency(k.outstandingReceivables)} icon={<Receipt className="h-5 w-5" />} accent="amber" />
        <StatCard title="Open / Partial Invoices" value={k.openInvoicesCount} icon={<Activity className="h-5 w-5" />} accent="navy" />
        <StatCard
          title="Pending Verifications"
          value={k.pendingVerificationsCount ?? pendingVerifs.length}
          subtitle="Patient portal payments"
          icon={<Clock className="h-5 w-5" />}
          accent={pendingVerifs.length > 0 ? 'amber' : 'clinical'}
        />
      </div>

      {pendingVerifs.length > 0 && (
        <Card className="border-amber-200 bg-amber-50/40">
          <CardHeader
            title="Patient Payments Awaiting Accountant Verification"
            description="Review transaction references submitted via the Patient Portal and approve or decline."
          />
          <div className="divide-y divide-amber-200/70">
            {pendingVerifs.map((p) => (
              <div
                key={p._id}
                className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
              >
                <div>
                  <p className="font-semibold text-navy-900">
                    {p.patientId?.firstName} {p.patientId?.lastName}{' '}
                    <span className="font-mono text-xs text-slate-500">
                      ({p.patientId?.patientId})
                    </span>{' '}
                    — <span className="text-emerald-700">{formatCurrency(p.amount)}</span>
                  </p>
                  <p className="text-xs text-slate-600">
                    Invoice <span className="font-mono font-semibold">{p.invoiceId?.invoiceNumber}</span> •{' '}
                    {p.paymentMethod} • Ref:{' '}
                    <span className="font-mono font-semibold text-navy-900">
                      {p.transactionReference || 'N/A'}
                    </span>{' '}
                    • {formatDateTime(p.paymentDate)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="clinical"
                    leftIcon={<CheckCircle2 className="h-3.5 w-3.5" />}
                    isLoading={verifyPaymentMutation.isPending}
                    onClick={() => verifyPaymentMutation.mutate({ id: p._id, decision: 'Approve' })}
                  >
                    Verify &amp; Approve
                  </Button>
                  <Button
                    size="sm"
                    variant="danger"
                    leftIcon={<XCircle className="h-3.5 w-3.5" />}
                    isLoading={verifyPaymentMutation.isPending}
                    onClick={() => verifyPaymentMutation.mutate({ id: p._id, decision: 'Reject' })}
                  >
                    Reject
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Billed Revenue by Department / Service" />
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={byCharge}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip formatter={(v: number) => formatCurrency(v)} />
                <Bar dataKey="value" fill="#0F2942" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <Card>
          <CardHeader title="Monthly Payment Collections" />
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={revMonthly}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip formatter={(v: number) => formatCurrency(v)} />
                <Area type="monotone" dataKey="revenue" stroke="#0D9488" fill="#CCFBF1" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>
    </div>
  );
};
