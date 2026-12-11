import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BedDouble, Eye, LogOut, Plus } from 'lucide-react';
import { extractApiErrorMessage } from '@/api/axiosClient';
import { Badge, StatusBadge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { Input, Select, Textarea } from '@/components/common/Input';
import { Modal } from '@/components/common/Modal';
import { ColumnDef, DataTable } from '@/components/data-display/DataTable';
import { PageHeader } from '@/components/data-display/PageHeader';
import { PermissionGate } from '@/components/guards/ProtectedRoute';
import { useToast } from '@/contexts/ToastContext';
import { AdmissionItem, coreService, OutpatientVisitItem } from '@/services/core.service';
import { formatCurrency, formatDateTime } from '@/utils/formatters';

export const InpatientPage: React.FC = () => {
  const toast = useToast();
  const queryClient = useQueryClient();

  const [tab, setTab] = useState<'admissions' | 'wards' | 'outpatient'>('admissions');
  const [admitOpen, setAdmitOpen] = useState(false);
  const [wardOpen, setWardOpen] = useState(false);
  const [bedOpen, setBedOpen] = useState(false);
  const [dischargeTarget, setDischargeTarget] = useState<AdmissionItem | null>(null);
  const [dischargeSummary, setDischargeSummary] = useState('');
  const [journeyVisitId, setJourneyVisitId] = useState<string | null>(null);

  // Form states
  const [admitForm, setAdmitForm] = useState({
    patientId: '',
    admittingDoctorId: '',
    wardId: '',
    bedId: '',
    admissionReason: ''
  });
  const [wardForm, setWardForm] = useState({
    code: '',
    name: '',
    type: 'General',
    departmentId: '',
    floor: '',
    dailyRate: '250'
  });
  const [bedForm, setBedForm] = useState({ wardId: '', bedNumber: '' });

  const admissionsQuery = useQuery({
    queryKey: ['admissions'],
    queryFn: () => coreService.listAdmissions({ limit: 50 })
  });
  const wardsQuery = useQuery({
    queryKey: ['wards'],
    queryFn: () => coreService.listWards()
  });
  const bedsQuery = useQuery({
    queryKey: ['beds'],
    queryFn: () => coreService.listBeds()
  });
  const visitsQuery = useQuery({
    queryKey: ['outpatient-visits'],
    queryFn: () => coreService.listVisits({ limit: 50 }),
    enabled: tab === 'outpatient'
  });
  const journeyQuery = useQuery({
    queryKey: ['visit-journey', journeyVisitId],
    queryFn: () => coreService.getVisitJourney(journeyVisitId!),
    enabled: Boolean(journeyVisitId)
  });
  const patientsQuery = useQuery({
    queryKey: ['patients-all'],
    queryFn: () => coreService.listPatients({ limit: 100 }),
    enabled: admitOpen
  });
  const doctorsQuery = useQuery({
    queryKey: ['doctors-all'],
    queryFn: () => coreService.listDoctors({ limit: 100 }),
    enabled: admitOpen
  });
  const deptsQuery = useQuery({
    queryKey: ['depts-all'],
    queryFn: () => coreService.listDepartments({ limit: 100 }),
    enabled: wardOpen
  });

  const admitMutation = useMutation({
    mutationFn: () => coreService.admitPatient(admitForm),
    onSuccess: () => {
      toast.success('Patient Admitted', 'Bed allocated atomically.');
      setAdmitOpen(false);
      setAdmitForm({ patientId: '', admittingDoctorId: '', wardId: '', bedId: '', admissionReason: '' });
      void queryClient.invalidateQueries({ queryKey: ['admissions'] });
      void queryClient.invalidateQueries({ queryKey: ['beds'] });
      void queryClient.invalidateQueries({ queryKey: ['wards'] });
    },
    onError: (err) => toast.error('Admission Failed', extractApiErrorMessage(err))
  });

  const dischargeMutation = useMutation({
    mutationFn: () => coreService.dischargePatient(dischargeTarget!._id, dischargeSummary),
    onSuccess: () => {
      toast.success('Patient Discharged', 'Bed released back to Available.');
      setDischargeTarget(null);
      setDischargeSummary('');
      void queryClient.invalidateQueries({ queryKey: ['admissions'] });
      void queryClient.invalidateQueries({ queryKey: ['beds'] });
      void queryClient.invalidateQueries({ queryKey: ['wards'] });
    },
    onError: (err) => toast.error('Discharge Failed', extractApiErrorMessage(err))
  });

  const createWardMutation = useMutation({
    mutationFn: () =>
      coreService.createWard({ ...wardForm, dailyRate: Number(wardForm.dailyRate) }),
    onSuccess: () => {
      toast.success('Ward Created');
      setWardOpen(false);
      void queryClient.invalidateQueries({ queryKey: ['wards'] });
    },
    onError: (err) => toast.error('Ward Creation Failed', extractApiErrorMessage(err))
  });

  const createBedMutation = useMutation({
    mutationFn: () => coreService.createBed(bedForm),
    onSuccess: () => {
      toast.success('Bed Added');
      setBedOpen(false);
      setBedForm({ wardId: '', bedNumber: '' });
      void queryClient.invalidateQueries({ queryKey: ['beds'] });
      void queryClient.invalidateQueries({ queryKey: ['wards'] });
    },
    onError: (err) => toast.error('Bed Creation Failed', extractApiErrorMessage(err))
  });

  const availableBedsForWard = (bedsQuery.data ?? []).filter(
    (b) => b.status === 'Available' && (!admitForm.wardId || b.wardId?._id === admitForm.wardId)
  );

  const admissionCols: ColumnDef<AdmissionItem>[] = [
    {
      key: 'admissionNumber',
      header: 'Admission #',
      render: (r) => <span className="font-mono text-xs font-semibold text-navy-900">{r.admissionNumber}</span>
    },
    {
      key: 'patient',
      header: 'Patient',
      render: (r) => (
        <div>
          <p className="font-semibold text-slate-900">
            {r.patientId?.firstName} {r.patientId?.lastName}
          </p>
          <p className="font-mono text-xs text-slate-500">{r.patientId?.patientId}</p>
        </div>
      )
    },
    {
      key: 'wardBed',
      header: 'Ward & Bed',
      render: (r) => (
        <div>
          <p className="font-medium text-slate-900">{r.wardId?.name}</p>
          <p className="text-xs text-slate-500">
            Bed {r.bedId?.bedNumber} • {formatCurrency(r.dailyRateSnapshot)}/day
          </p>
        </div>
      )
    },
    {
      key: 'admitted',
      header: 'Admitted',
      render: (r) => <span className="text-xs text-slate-600">{formatDateTime(r.admissionDate)}</span>
    },
    {
      key: 'status',
      header: 'Status',
      render: (r) => <StatusBadge status={r.status} />
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (r) =>
        r.status === 'Admitted' ? (
          <PermissionGate permission="admissions:discharge">
            <Button
              size="sm"
              variant="outline"
              leftIcon={<LogOut className="h-3.5 w-3.5" />}
              onClick={() => setDischargeTarget(r)}
            >
              Discharge
            </Button>
          </PermissionGate>
        ) : (
          <span className="text-xs text-slate-400">Closed</span>
        )
    }
  ];

  const visitCols: ColumnDef<OutpatientVisitItem>[] = [
    {
      key: 'visitNumber',
      header: 'Visit #',
      render: (r) => <span className="font-mono text-xs font-semibold text-navy-900">{r.visitNumber}</span>
    },
    {
      key: 'patient',
      header: 'Patient',
      render: (r) => `${r.patientId?.firstName} ${r.patientId?.lastName} (${r.patientId?.patientId})`
    },
    {
      key: 'doctor',
      header: 'Doctor',
      render: (r) => `Dr. ${r.doctorId?.userId?.firstName} ${r.doctorId?.userId?.lastName}`
    },
    {
      key: 'visitDate',
      header: 'Date',
      render: (r) => formatDateTime(r.visitDate)
    },
    {
      key: 'status',
      header: 'Status',
      render: (r) => <StatusBadge status={r.status} />
    },
    {
      key: 'journey',
      header: 'Traceability',
      align: 'right',
      render: (r) => (
        <Button
          size="sm"
          variant="outline"
          leftIcon={<Eye className="h-3.5 w-3.5" />}
          onClick={() => setJourneyVisitId(r._id)}
        >
          View Journey
        </Button>
      )
    }
  ];

  return (
    <div>
      <PageHeader
        title="Inpatient, Wards & Outpatient Operations"
        description="Manage inpatient admissions, real-time ward bed allocation, discharges, and outpatient visits."
        actions={
          <>
            <PermissionGate permission="wards_beds:manage">
              <Button variant="outline" onClick={() => setWardOpen(true)}>
                New Ward
              </Button>
              <Button variant="outline" onClick={() => setBedOpen(true)}>
                Add Bed
              </Button>
            </PermissionGate>
            <PermissionGate permission="admissions:create">
              <Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => setAdmitOpen(true)}>
                Admit Patient
              </Button>
            </PermissionGate>
          </>
        }
      />

      <div className="mb-5 flex gap-2 border-b border-slate-200 pb-3">
        {(
          [
            ['admissions', 'Inpatient Admissions'],
            ['wards', 'Ward & Bed Board'],
            ['outpatient', 'Outpatient Visits']
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
              tab === key ? 'bg-navy-900 text-white' : 'bg-white text-slate-600 hover:bg-slate-100'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'admissions' && (
        <DataTable
          columns={admissionCols}
          data={admissionsQuery.data?.data ?? []}
          rowKey={(r) => r._id}
          isLoading={admissionsQuery.isLoading}
          errorMessage={admissionsQuery.isError ? extractApiErrorMessage(admissionsQuery.error) : null}
          onRetry={() => void admissionsQuery.refetch()}
        />
      )}

      {tab === 'wards' && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {(wardsQuery.data ?? []).map((ward) => (
              <Card key={ward._id}>
                <div className="flex items-start justify-between">
                  <div>
                    <Badge variant="info" className="font-mono">
                      {ward.code}
                    </Badge>
                    <h3 className="mt-2 text-base font-bold text-navy-900">{ward.name}</h3>
                    <p className="text-xs text-slate-500">
                      {ward.type} • {ward.departmentId?.name} • {formatCurrency(ward.dailyRate)}/day
                    </p>
                  </div>
                  <BedDouble className="h-5 w-5 text-clinical-600" />
                </div>
                <div className="mt-4 grid grid-cols-3 gap-2 rounded-lg bg-slate-50 p-2.5 text-center text-xs">
                  <div>
                    <p className="text-slate-500">Total</p>
                    <p className="font-bold text-slate-900 tabular-nums">{ward.bedSummary.total}</p>
                  </div>
                  <div>
                    <p className="text-slate-500">Available</p>
                    <p className="font-bold text-emerald-700 tabular-nums">{ward.bedSummary.available}</p>
                  </div>
                  <div>
                    <p className="text-slate-500">Occupied</p>
                    <p className="font-bold text-amber-700 tabular-nums">{ward.bedSummary.occupied}</p>
                  </div>
                </div>
              </Card>
            ))}
          </div>

          <Card>
            <h3 className="mb-3 text-sm font-semibold text-navy-900">Live Bed Matrix</h3>
            <div className="grid gap-2.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
              {(bedsQuery.data ?? []).map((bed) => (
                <div
                  key={bed._id}
                  className={`rounded-lg border p-3 text-xs ${
                    bed.status === 'Available'
                      ? 'border-emerald-200 bg-emerald-50/60'
                      : bed.status === 'Occupied'
                        ? 'border-amber-200 bg-amber-50/70'
                        : 'border-slate-200 bg-slate-100'
                  }`}
                >
                  <div className="flex items-center justify-between font-bold text-slate-900">
                    <span>{bed.bedNumber}</span>
                    <StatusBadge status={bed.status} />
                  </div>
                  <p className="mt-1 truncate text-slate-600">{bed.wardId?.name}</p>
                  {bed.currentAdmissionId?.patientId && (
                    <p className="mt-1 truncate font-medium text-navy-900">
                      {bed.currentAdmissionId.patientId.firstName}{' '}
                      {bed.currentAdmissionId.patientId.lastName}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {tab === 'outpatient' && (
        <DataTable
          columns={visitCols}
          data={visitsQuery.data?.data ?? []}
          rowKey={(r) => r._id}
          isLoading={visitsQuery.isLoading}
        />
      )}

      {/* Admit Patient Modal */}
      <Modal
        isOpen={admitOpen}
        onClose={() => setAdmitOpen(false)}
        title="Admit Inpatient"
        description="Allocates a single active bed atomically and captures daily ward charges."
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setAdmitOpen(false)}>
              Cancel
            </Button>
            <Button isLoading={admitMutation.isPending} onClick={() => admitMutation.mutate()}>
              Confirm Admission
            </Button>
          </>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Select
            label="Patient"
            required
            placeholder="Select patient..."
            value={admitForm.patientId}
            onChange={(e) => setAdmitForm({ ...admitForm, patientId: e.target.value })}
            options={(patientsQuery.data?.data ?? []).map((p) => ({
              value: p._id,
              label: `${p.patientId} — ${p.firstName} ${p.lastName}`
            }))}
          />
          <Select
            label="Admitting Doctor"
            required
            placeholder="Select doctor..."
            value={admitForm.admittingDoctorId}
            onChange={(e) => setAdmitForm({ ...admitForm, admittingDoctorId: e.target.value })}
            options={(doctorsQuery.data?.data ?? []).map((d) => ({
              value: d._id,
              label: `Dr. ${d.userId?.firstName} ${d.userId?.lastName}`
            }))}
          />
          <Select
            label="Ward"
            required
            placeholder="Select ward..."
            value={admitForm.wardId}
            onChange={(e) => setAdmitForm({ ...admitForm, wardId: e.target.value, bedId: '' })}
            options={(wardsQuery.data ?? []).map((w) => ({
              value: w._id,
              label: `${w.name} (${w.bedSummary.available} available)`
            }))}
          />
          <Select
            label="Available Bed"
            required
            placeholder="Select available bed..."
            value={admitForm.bedId}
            onChange={(e) => setAdmitForm({ ...admitForm, bedId: e.target.value })}
            options={availableBedsForWard.map((b) => ({
              value: b._id,
              label: `${b.bedNumber} (${b.wardId?.code})`
            }))}
          />
          <div className="sm:col-span-2">
            <Textarea
              label="Reason for Admission"
              required
              value={admitForm.admissionReason}
              onChange={(e) => setAdmitForm({ ...admitForm, admissionReason: e.target.value })}
            />
          </div>
        </div>
      </Modal>

      {/* Discharge Modal */}
      <Modal
        isOpen={Boolean(dischargeTarget)}
        onClose={() => setDischargeTarget(null)}
        title={`Discharge ${dischargeTarget?.admissionNumber || ''}`}
        size="md"
        footer={
          <>
            <Button variant="outline" onClick={() => setDischargeTarget(null)}>
              Cancel
            </Button>
            <Button
              disabled={dischargeSummary.trim().length < 5}
              isLoading={dischargeMutation.isPending}
              onClick={() => dischargeMutation.mutate()}
            >
              Complete Discharge
            </Button>
          </>
        }
      >
        <Textarea
          label="Discharge Summary & Follow-up Notes"
          required
          rows={4}
          value={dischargeSummary}
          onChange={(e) => setDischargeSummary(e.target.value)}
        />
      </Modal>

      {/* Create Ward Modal */}
      <Modal
        isOpen={wardOpen}
        onClose={() => setWardOpen(false)}
        title="Create Hospital Ward"
        footer={
          <>
            <Button variant="outline" onClick={() => setWardOpen(false)}>
              Cancel
            </Button>
            <Button isLoading={createWardMutation.isPending} onClick={() => createWardMutation.mutate()}>
              Create Ward
            </Button>
          </>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Ward Code" required placeholder="ICU-A" value={wardForm.code} onChange={(e) => setWardForm({ ...wardForm, code: e.target.value })} />
          <Input label="Ward Name" required placeholder="Cardiac ICU" value={wardForm.name} onChange={(e) => setWardForm({ ...wardForm, name: e.target.value })} />
          <Select
            label="Ward Type"
            value={wardForm.type}
            onChange={(e) => setWardForm({ ...wardForm, type: e.target.value })}
            options={['General', 'ICU', 'NICU', 'Private', 'Semi-Private', 'Maternity', 'Emergency', 'Surgical'].map(
              (t) => ({ value: t, label: t })
            )}
          />
          <Select
            label="Department"
            required
            placeholder="Select department..."
            value={wardForm.departmentId}
            onChange={(e) => setWardForm({ ...wardForm, departmentId: e.target.value })}
            options={(deptsQuery.data?.data ?? []).map((d) => ({ value: d._id, label: d.name }))}
          />
          <Input label="Floor" placeholder="Floor 2" value={wardForm.floor} onChange={(e) => setWardForm({ ...wardForm, floor: e.target.value })} />
          <Input label="Daily Rate (USD)" type="number" required value={wardForm.dailyRate} onChange={(e) => setWardForm({ ...wardForm, dailyRate: e.target.value })} />
        </div>
      </Modal>

      {/* End-to-End Visit Journey Traceability Modal (Step 8) */}
      <Modal
        isOpen={Boolean(journeyVisitId)}
        onClose={() => setJourneyVisitId(null)}
        title="Complete Patient Visit Journey"
        description="End-to-end linked clinical, laboratory, pharmacy, and billing traceability"
        size="lg"
      >
        {journeyQuery.isLoading || !journeyQuery.data ? (
          <p className="py-8 text-center text-sm text-slate-500">Loading visit journey...</p>
        ) : (
          <div className="space-y-4 text-xs">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
              <p className="font-bold text-navy-900">
                Visit {journeyQuery.data.visit.visitNumber} •{' '}
                {journeyQuery.data.visit.patientId?.firstName}{' '}
                {journeyQuery.data.visit.patientId?.lastName} (
                {journeyQuery.data.visit.patientId?.patientId})
              </p>
              <p className="mt-1 text-slate-600">
                Status: <strong>{journeyQuery.data.visit.status}</strong> • Appointment:{' '}
                {journeyQuery.data.visit.appointmentId?.appointmentNumber || 'Walk-in'}
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-lg border border-slate-200 p-3">
                <p className="font-bold text-navy-900">
                  EMR Consultations ({journeyQuery.data.medicalRecords.length})
                </p>
                {journeyQuery.data.medicalRecords.map((m: { _id: string; recordNumber: string; chiefComplaint: string }) => (
                  <p key={m._id} className="mt-1 text-slate-600">
                    {m.recordNumber}: {m.chiefComplaint}
                  </p>
                ))}
              </div>

              <div className="rounded-lg border border-slate-200 p-3">
                <p className="font-bold text-navy-900">
                  Laboratory Orders ({journeyQuery.data.labRequests.length})
                </p>
                {journeyQuery.data.labRequests.map((l: { _id: string; requestNumber: string; status: string; testId?: { name: string } }) => (
                  <p key={l._id} className="mt-1 text-slate-600">
                    {l.requestNumber} ({l.testId?.name}) — {l.status}
                  </p>
                ))}
              </div>

              <div className="rounded-lg border border-slate-200 p-3">
                <p className="font-bold text-navy-900">
                  Prescriptions ({journeyQuery.data.prescriptions.length})
                </p>
                {journeyQuery.data.prescriptions.map((p: { _id: string; prescriptionNumber: string; status: string }) => (
                  <p key={p._id} className="mt-1 text-slate-600">
                    {p.prescriptionNumber} — {p.status}
                  </p>
                ))}
              </div>

              <div className="rounded-lg border border-slate-200 p-3">
                <p className="font-bold text-navy-900">
                  Invoices & Payments ({journeyQuery.data.invoices.length})
                </p>
                {journeyQuery.data.invoices.map((i: { _id: string; invoiceNumber: string; totalAmount: number; paymentStatus: string }) => (
                  <p key={i._id} className="mt-1 text-slate-600">
                    {i.invoiceNumber}: {formatCurrency(i.totalAmount)} ({i.paymentStatus})
                  </p>
                ))}
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Add Bed Modal */}
      <Modal
        isOpen={bedOpen}
        onClose={() => setBedOpen(false)}
        title="Add Bed to Ward"
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setBedOpen(false)}>
              Cancel
            </Button>
            <Button isLoading={createBedMutation.isPending} onClick={() => createBedMutation.mutate()}>
              Add Bed
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Select
            label="Ward"
            required
            placeholder="Select ward..."
            value={bedForm.wardId}
            onChange={(e) => setBedForm({ ...bedForm, wardId: e.target.value })}
            options={(wardsQuery.data ?? []).map((w) => ({ value: w._id, label: `${w.name} (${w.code})` }))}
          />
          <Input
            label="Bed Number"
            required
            placeholder="ICU-01"
            value={bedForm.bedNumber}
            onChange={(e) => setBedForm({ ...bedForm, bedNumber: e.target.value })}
          />
        </div>
      </Modal>
    </div>
  );
};
