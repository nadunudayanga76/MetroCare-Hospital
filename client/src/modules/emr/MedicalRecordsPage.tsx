import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FileEdit, FilePlus2, FileText, HeartPulse, Pill, Printer } from 'lucide-react';
import { extractApiErrorMessage } from '@/api/axiosClient';
import { Badge, StatusBadge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { Input, Select, Textarea } from '@/components/common/Input';
import { Modal } from '@/components/common/Modal';
import { ColumnDef, DataTable } from '@/components/data-display/DataTable';
import { PageHeader } from '@/components/data-display/PageHeader';
import { PermissionGate } from '@/components/guards/ProtectedRoute';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import {
  clinicalService,
  MedicalRecordItem,
  NursingNoteItem,
  PrescriptionItemRow
} from '@/services/clinical.service';
import { coreService } from '@/services/core.service';
import { formatDateTime } from '@/utils/formatters';
import { printMedicalRecordPdf } from '@/utils/printHospitalDocument';

export const MedicalRecordsPage: React.FC = () => {
  const { hasPermission } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();

  const [tab, setTab] = useState<'emr' | 'prescriptions' | 'nursing'>(
    hasPermission('emr:read') ? 'emr' : 'nursing'
  );

  // Modals
  const [createEmrOpen, setCreateEmrOpen] = useState(false);
  const [reportTarget, setReportTarget] = useState<MedicalRecordItem | null>(null);
  const [amendTarget, setAmendTarget] = useState<MedicalRecordItem | null>(null);
  const [createRxOpen, setCreateRxOpen] = useState(false);
  const [createNurseOpen, setCreateNurseOpen] = useState(false);

  // Forms
  const [emrForm, setEmrForm] = useState({
    patientId: '',
    chiefComplaint: '',
    bloodPressure: '',
    heartRate: '',
    temperatureC: '',
    spo2: '',
    diagnosisCode: '',
    diagnosisDescription: '',
    treatmentPlan: '',
    doctorNotes: ''
  });

  const [amendForm, setAmendForm] = useState({
    reason: '',
    changesSummary: '',
    treatmentPlan: '',
    doctorNotes: ''
  });

  const [rxForm, setRxForm] = useState({
    patientId: '',
    medicalRecordId: '',
    medicineNameSnapshot: '',
    dosage: '500mg',
    frequency: 'Twice daily',
    durationDays: '7',
    quantityPrescribed: '14',
    instructions: ''
  });

  const [nurseForm, setNurseForm] = useState({
    patientId: '',
    bloodPressure: '',
    heartRate: '',
    temperatureC: '',
    spo2: '',
    observationNotes: '',
    careActions: ''
  });

  const emrQuery = useQuery({
    queryKey: ['medical-records'],
    queryFn: () => clinicalService.listMedicalRecords({ limit: 50 }),
    enabled: hasPermission('emr:read')
  });

  const rxQuery = useQuery({
    queryKey: ['prescriptions'],
    queryFn: () => clinicalService.listPrescriptions({ limit: 50 }),
    enabled: tab === 'prescriptions' && hasPermission('prescriptions:read')
  });

  const nurseQuery = useQuery({
    queryKey: ['nursing-notes'],
    queryFn: () => clinicalService.listNursingNotes({ limit: 50 }),
    enabled: tab === 'nursing' && hasPermission('nursing_notes:read')
  });

  const patientsQuery = useQuery({
    queryKey: ['patients-clinical-select'],
    queryFn: () => coreService.listPatients({ limit: 100 }),
    enabled: createEmrOpen || createRxOpen || createNurseOpen
  });

  const createEmrMutation = useMutation({
    mutationFn: () =>
      clinicalService.createMedicalRecord({
        patientId: emrForm.patientId,
        chiefComplaint: emrForm.chiefComplaint,
        vitals: {
          bloodPressure: emrForm.bloodPressure || undefined,
          heartRate: emrForm.heartRate ? Number(emrForm.heartRate) : undefined,
          temperatureC: emrForm.temperatureC ? Number(emrForm.temperatureC) : undefined,
          spo2: emrForm.spo2 ? Number(emrForm.spo2) : undefined
        },
        diagnoses: [
          {
            code: emrForm.diagnosisCode || undefined,
            description: emrForm.diagnosisDescription,
            type: 'Primary'
          }
        ],
        treatmentPlan: emrForm.treatmentPlan || undefined,
        doctorNotes: emrForm.doctorNotes || undefined
      }),
    onSuccess: () => {
      toast.success('Consultation Recorded', 'EMR saved and audited.');
      setCreateEmrOpen(false);
      void queryClient.invalidateQueries({ queryKey: ['medical-records'] });
    },
    onError: (err) => toast.error('EMR Creation Failed', extractApiErrorMessage(err))
  });

  const amendMutation = useMutation({
    mutationFn: () =>
      clinicalService.amendMedicalRecord(amendTarget!._id, {
        reason: amendForm.reason,
        changesSummary: amendForm.changesSummary,
        treatmentPlan: amendForm.treatmentPlan || undefined,
        doctorNotes: amendForm.doctorNotes || undefined
      }),
    onSuccess: () => {
      toast.success('Amendment Appended', 'Versioned clinical amendment recorded.');
      setAmendTarget(null);
      setAmendForm({ reason: '', changesSummary: '', treatmentPlan: '', doctorNotes: '' });
      void queryClient.invalidateQueries({ queryKey: ['medical-records'] });
    },
    onError: (err) => toast.error('Amendment Failed', extractApiErrorMessage(err))
  });

  const createRxMutation = useMutation({
    mutationFn: () =>
      clinicalService.createPrescription({
        patientId: rxForm.patientId,
        medicalRecordId: rxForm.medicalRecordId,
        items: [
          {
            medicineNameSnapshot: rxForm.medicineNameSnapshot,
            dosage: rxForm.dosage,
            frequency: rxForm.frequency,
            durationDays: Number(rxForm.durationDays),
            quantityPrescribed: Number(rxForm.quantityPrescribed),
            instructions: rxForm.instructions || undefined
          }
        ]
      }),
    onSuccess: () => {
      toast.success('Prescription Issued', 'Queued for pharmacy dispensing.');
      setCreateRxOpen(false);
      void queryClient.invalidateQueries({ queryKey: ['prescriptions'] });
    },
    onError: (err) => toast.error('Prescription Failed', extractApiErrorMessage(err))
  });

  const createNurseMutation = useMutation({
    mutationFn: () =>
      clinicalService.createNursingNote({
        patientId: nurseForm.patientId,
        vitals: {
          bloodPressure: nurseForm.bloodPressure || undefined,
          heartRate: nurseForm.heartRate ? Number(nurseForm.heartRate) : undefined,
          temperatureC: nurseForm.temperatureC ? Number(nurseForm.temperatureC) : undefined,
          spo2: nurseForm.spo2 ? Number(nurseForm.spo2) : undefined
        },
        observationNotes: nurseForm.observationNotes,
        careActions: nurseForm.careActions || undefined
      }),
    onSuccess: () => {
      toast.success('Nursing Note Saved');
      setCreateNurseOpen(false);
      void queryClient.invalidateQueries({ queryKey: ['nursing-notes'] });
    },
    onError: (err) => toast.error('Save Failed', extractApiErrorMessage(err))
  });

  const emrCols: ColumnDef<MedicalRecordItem>[] = [
    {
      key: 'recordNumber',
      header: 'EMR #',
      render: (r) => (
        <div>
          <span className="font-mono text-xs font-semibold text-navy-900">{r.recordNumber}</span>
          <p className="text-[11px] text-slate-500">v{r.version}</p>
        </div>
      )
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
      key: 'diagnosis',
      header: 'Primary Diagnosis & Complaint',
      render: (r) => (
        <div className="max-w-xs">
          <p className="truncate font-medium text-slate-900">
            {r.diagnoses?.[0]?.code ? `[${r.diagnoses[0].code}] ` : ''}
            {r.diagnoses?.[0]?.description || '—'}
          </p>
          <p className="truncate text-xs text-slate-500">{r.chiefComplaint}</p>
        </div>
      )
    },
    {
      key: 'doctor',
      header: 'Physician',
      render: (r) => `Dr. ${r.doctorId?.userId?.firstName} ${r.doctorId?.userId?.lastName}`
    },
    {
      key: 'visitDate',
      header: 'Date',
      render: (r) => <span className="text-xs text-slate-600">{formatDateTime(r.visitDate)}</span>
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (r) => (
        <div className="inline-flex items-center gap-1.5">
          <Button
            size="sm"
            variant="ghost"
            leftIcon={<FileText className="h-3.5 w-3.5" />}
            onClick={() => setReportTarget(r)}
          >
            Report
          </Button>
          <PermissionGate permission="emr:amend">
            <Button
              size="sm"
              variant="outline"
              leftIcon={<FileEdit className="h-3.5 w-3.5" />}
              onClick={() => {
                setAmendTarget(r);
                setAmendForm({
                  reason: '',
                  changesSummary: '',
                  treatmentPlan: r.treatmentPlan || '',
                  doctorNotes: r.doctorNotes || ''
                });
              }}
            >
              Amend
            </Button>
          </PermissionGate>
        </div>
      )
    }
  ];

  const rxCols: ColumnDef<PrescriptionItemRow>[] = [
    {
      key: 'prescriptionNumber',
      header: 'Rx #',
      render: (r) => <span className="font-mono text-xs font-semibold text-navy-900">{r.prescriptionNumber}</span>
    },
    {
      key: 'patient',
      header: 'Patient',
      render: (r) => `${r.patientId?.firstName} ${r.patientId?.lastName} (${r.patientId?.patientId})`
    },
    {
      key: 'items',
      header: 'Medications',
      render: (r) => (
        <div className="space-y-0.5 text-xs">
          {r.items.map((item, idx) => (
            <p key={idx} className="font-medium text-slate-800">
              {item.medicineNameSnapshot} — {item.dosage} ({item.frequency}, {item.durationDays}d)
            </p>
          ))}
        </div>
      )
    },
    {
      key: 'status',
      header: 'Dispensing',
      render: (r) => <StatusBadge status={r.status} />
    },
    {
      key: 'createdAt',
      header: 'Issued',
      render: (r) => <span className="text-xs text-slate-600">{formatDateTime(r.createdAt)}</span>
    }
  ];

  const nurseCols: ColumnDef<NursingNoteItem>[] = [
    {
      key: 'recordedAt',
      header: 'Recorded',
      render: (r) => <span className="text-xs text-slate-600">{formatDateTime(r.recordedAt)}</span>
    },
    {
      key: 'patient',
      header: 'Patient',
      render: (r) => `${r.patientId?.firstName} ${r.patientId?.lastName} (${r.patientId?.patientId})`
    },
    {
      key: 'vitals',
      header: 'Vitals',
      render: (r) => (
        <div className="flex flex-wrap gap-1">
          {r.vitals?.bloodPressure && <Badge variant="info">BP {r.vitals.bloodPressure}</Badge>}
          {r.vitals?.heartRate && <Badge variant="clinical">HR {r.vitals.heartRate}</Badge>}
          {r.vitals?.temperatureC && <Badge variant="warning">{r.vitals.temperatureC}°C</Badge>}
          {r.vitals?.spo2 && <Badge variant="success">SpO2 {r.vitals.spo2}%</Badge>}
        </div>
      )
    },
    {
      key: 'observation',
      header: 'Observation & Care',
      render: (r) => (
        <div className="max-w-sm">
          <p className="truncate text-sm text-slate-800">{r.observationNotes}</p>
          {r.careActions && <p className="truncate text-xs text-slate-500">{r.careActions}</p>}
        </div>
      )
    },
    {
      key: 'nurse',
      header: 'Nurse',
      render: (r) => `${r.nurseUserId?.firstName} ${r.nurseUserId?.lastName}`
    }
  ];

  return (
    <div>
      <PageHeader
        title="Electronic Medical Records (EMR)"
        description="Versioned clinical consultations, append-only amendments, prescriptions, and nursing care records."
        actions={
          <>
            <PermissionGate permission="nursing_notes:create">
              <Button
                variant="outline"
                leftIcon={<HeartPulse className="h-4 w-4" />}
                onClick={() => setCreateNurseOpen(true)}
              >
                Add Nursing Note
              </Button>
            </PermissionGate>
            <PermissionGate permission="prescriptions:create">
              <Button
                variant="clinical"
                leftIcon={<Pill className="h-4 w-4" />}
                onClick={() => setCreateRxOpen(true)}
              >
                Issue Prescription
              </Button>
            </PermissionGate>
            <PermissionGate permission="emr:create">
              <Button leftIcon={<FilePlus2 className="h-4 w-4" />} onClick={() => setCreateEmrOpen(true)}>
                New Consultation
              </Button>
            </PermissionGate>
          </>
        }
      />

      <div className="mb-5 flex gap-2 border-b border-slate-200 pb-3">
        {hasPermission('emr:read') && (
          <button
            type="button"
            onClick={() => setTab('emr')}
            className={`rounded-lg px-4 py-2 text-sm font-medium ${
              tab === 'emr' ? 'bg-navy-900 text-white' : 'bg-white text-slate-600 hover:bg-slate-100'
            }`}
          >
            Consultations & Diagnoses
          </button>
        )}
        {hasPermission('prescriptions:read') && (
          <button
            type="button"
            onClick={() => setTab('prescriptions')}
            className={`rounded-lg px-4 py-2 text-sm font-medium ${
              tab === 'prescriptions'
                ? 'bg-navy-900 text-white'
                : 'bg-white text-slate-600 hover:bg-slate-100'
            }`}
          >
            Prescriptions
          </button>
        )}
        {hasPermission('nursing_notes:read') && (
          <button
            type="button"
            onClick={() => setTab('nursing')}
            className={`rounded-lg px-4 py-2 text-sm font-medium ${
              tab === 'nursing' ? 'bg-navy-900 text-white' : 'bg-white text-slate-600 hover:bg-slate-100'
            }`}
          >
            Nursing Observations
          </button>
        )}
      </div>

      {tab === 'emr' && (
        <DataTable
          columns={emrCols}
          data={emrQuery.data?.data ?? []}
          rowKey={(r) => r._id}
          isLoading={emrQuery.isLoading}
          errorMessage={emrQuery.isError ? extractApiErrorMessage(emrQuery.error) : null}
          onRetry={() => void emrQuery.refetch()}
        />
      )}

      {tab === 'prescriptions' && (
        <DataTable
          columns={rxCols}
          data={rxQuery.data?.data ?? []}
          rowKey={(r) => r._id}
          isLoading={rxQuery.isLoading}
        />
      )}

      {tab === 'nursing' && (
        <DataTable
          columns={nurseCols}
          data={nurseQuery.data?.data ?? []}
          rowKey={(r) => r._id}
          isLoading={nurseQuery.isLoading}
        />
      )}

      {/* New Consultation Modal */}
      <Modal
        isOpen={createEmrOpen}
        onClose={() => setCreateEmrOpen(false)}
        title="Record Clinical Consultation"
        size="xl"
        footer={
          <>
            <Button variant="outline" onClick={() => setCreateEmrOpen(false)}>
              Cancel
            </Button>
            <Button isLoading={createEmrMutation.isPending} onClick={() => createEmrMutation.mutate()}>
              Finalize Consultation
            </Button>
          </>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Select
              label="Patient"
              required
              placeholder="Select patient..."
              value={emrForm.patientId}
              onChange={(e) => setEmrForm({ ...emrForm, patientId: e.target.value })}
              options={(patientsQuery.data?.data ?? []).map((p) => ({
                value: p._id,
                label: `${p.patientId} — ${p.firstName} ${p.lastName}`
              }))}
            />
          </div>
          <div className="sm:col-span-2">
            <Input
              label="Chief Complaint"
              required
              placeholder="Persistent cough and mild fever for 3 days"
              value={emrForm.chiefComplaint}
              onChange={(e) => setEmrForm({ ...emrForm, chiefComplaint: e.target.value })}
            />
          </div>
          <Input label="Blood Pressure" placeholder="120/80" value={emrForm.bloodPressure} onChange={(e) => setEmrForm({ ...emrForm, bloodPressure: e.target.value })} />
          <Input label="Heart Rate (bpm)" type="number" value={emrForm.heartRate} onChange={(e) => setEmrForm({ ...emrForm, heartRate: e.target.value })} />
          <Input label="Temperature (°C)" type="number" step="0.1" value={emrForm.temperatureC} onChange={(e) => setEmrForm({ ...emrForm, temperatureC: e.target.value })} />
          <Input label="SpO2 (%)" type="number" value={emrForm.spo2} onChange={(e) => setEmrForm({ ...emrForm, spo2: e.target.value })} />
          <Input label="ICD-10 Code (Optional)" placeholder="J06.9" value={emrForm.diagnosisCode} onChange={(e) => setEmrForm({ ...emrForm, diagnosisCode: e.target.value })} />
          <Input label="Primary Diagnosis" required placeholder="Acute upper respiratory infection" value={emrForm.diagnosisDescription} onChange={(e) => setEmrForm({ ...emrForm, diagnosisDescription: e.target.value })} />
          <div className="sm:col-span-2">
            <Textarea label="Treatment Plan" value={emrForm.treatmentPlan} onChange={(e) => setEmrForm({ ...emrForm, treatmentPlan: e.target.value })} />
          </div>
          <div className="sm:col-span-2">
            <Textarea label="Doctor Clinical Notes" value={emrForm.doctorNotes} onChange={(e) => setEmrForm({ ...emrForm, doctorNotes: e.target.value })} />
          </div>
        </div>
      </Modal>

      {/* Append-Only Amendment Modal */}
      <Modal
        isOpen={Boolean(amendTarget)}
        onClose={() => setAmendTarget(null)}
        title={`Append Clinical Amendment (${amendTarget?.recordNumber || ''})`}
        description="Finalized records are never silently overwritten. This appends an audited versioned amendment."
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setAmendTarget(null)}>
              Cancel
            </Button>
            <Button isLoading={amendMutation.isPending} onClick={() => amendMutation.mutate()}>
              Record Amendment
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Input
            label="Reason for Amendment"
            required
            placeholder="Updated after verified CBC lab result"
            value={amendForm.reason}
            onChange={(e) => setAmendForm({ ...amendForm, reason: e.target.value })}
          />
          <Textarea
            label="Summary of Clinical Changes"
            required
            value={amendForm.changesSummary}
            onChange={(e) => setAmendForm({ ...amendForm, changesSummary: e.target.value })}
          />
          <Textarea
            label="Updated Treatment Plan"
            value={amendForm.treatmentPlan}
            onChange={(e) => setAmendForm({ ...amendForm, treatmentPlan: e.target.value })}
          />
        </div>
      </Modal>

      {/* Issue Prescription Modal */}
      <Modal
        isOpen={createRxOpen}
        onClose={() => setCreateRxOpen(false)}
        title="Issue Prescription"
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setCreateRxOpen(false)}>
              Cancel
            </Button>
            <Button isLoading={createRxMutation.isPending} onClick={() => createRxMutation.mutate()}>
              Issue Prescription
            </Button>
          </>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Select
            label="Patient"
            required
            placeholder="Select patient..."
            value={rxForm.patientId}
            onChange={(e) => setRxForm({ ...rxForm, patientId: e.target.value })}
            options={(patientsQuery.data?.data ?? []).map((p) => ({
              value: p._id,
              label: `${p.patientId} — ${p.firstName} ${p.lastName}`
            }))}
          />
          <Select
            label="Linked Medical Record"
            required
            placeholder="Select consultation..."
            value={rxForm.medicalRecordId}
            onChange={(e) => setRxForm({ ...rxForm, medicalRecordId: e.target.value })}
            options={(emrQuery.data?.data ?? [])
              .filter((r) => !rxForm.patientId || r.patientId?._id === rxForm.patientId)
              .map((r) => ({
                value: r._id,
                label: `${r.recordNumber} — ${r.chiefComplaint.slice(0, 32)}`
              }))}
          />
          <Input
            label="Medicine Name"
            required
            placeholder="Amoxicillin 500mg Capsule"
            value={rxForm.medicineNameSnapshot}
            onChange={(e) => setRxForm({ ...rxForm, medicineNameSnapshot: e.target.value })}
          />
          <Input label="Dosage" required value={rxForm.dosage} onChange={(e) => setRxForm({ ...rxForm, dosage: e.target.value })} />
          <Input label="Frequency" required value={rxForm.frequency} onChange={(e) => setRxForm({ ...rxForm, frequency: e.target.value })} />
          <Input label="Duration (Days)" type="number" min={1} required value={rxForm.durationDays} onChange={(e) => setRxForm({ ...rxForm, durationDays: e.target.value })} />
          <Input label="Quantity Prescribed" type="number" min={1} required value={rxForm.quantityPrescribed} onChange={(e) => setRxForm({ ...rxForm, quantityPrescribed: e.target.value })} />
          <Input label="Instructions" placeholder="Take after meals" value={rxForm.instructions} onChange={(e) => setRxForm({ ...rxForm, instructions: e.target.value })} />
        </div>
      </Modal>

      {/* Nursing Note Modal */}
      <Modal
        isOpen={createNurseOpen}
        onClose={() => setCreateNurseOpen(false)}
        title="Record Nursing Observation"
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setCreateNurseOpen(false)}>
              Cancel
            </Button>
            <Button isLoading={createNurseMutation.isPending} onClick={() => createNurseMutation.mutate()}>
              Save Nursing Note
            </Button>
          </>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Select
              label="Patient"
              required
              placeholder="Select patient..."
              value={nurseForm.patientId}
              onChange={(e) => setNurseForm({ ...nurseForm, patientId: e.target.value })}
              options={(patientsQuery.data?.data ?? []).map((p) => ({
                value: p._id,
                label: `${p.patientId} — ${p.firstName} ${p.lastName}`
              }))}
            />
          </div>
          <Input label="Blood Pressure" placeholder="118/76" value={nurseForm.bloodPressure} onChange={(e) => setNurseForm({ ...nurseForm, bloodPressure: e.target.value })} />
          <Input label="Heart Rate (bpm)" type="number" value={nurseForm.heartRate} onChange={(e) => setNurseForm({ ...nurseForm, heartRate: e.target.value })} />
          <Input label="Temp (°C)" type="number" step="0.1" value={nurseForm.temperatureC} onChange={(e) => setNurseForm({ ...nurseForm, temperatureC: e.target.value })} />
          <Input label="SpO2 (%)" type="number" value={nurseForm.spo2} onChange={(e) => setNurseForm({ ...nurseForm, spo2: e.target.value })} />
          <div className="sm:col-span-2">
            <Textarea label="Clinical Observation" required value={nurseForm.observationNotes} onChange={(e) => setNurseForm({ ...nurseForm, observationNotes: e.target.value })} />
          </div>
          <div className="sm:col-span-2">
            <Textarea label="Care Actions Performed" value={nurseForm.careActions} onChange={(e) => setNurseForm({ ...nurseForm, careActions: e.target.value })} />
          </div>
        </div>
      </Modal>

      {/* Printable Clinical Medical Report Modal */}
      <Modal
        isOpen={Boolean(reportTarget)}
        onClose={() => setReportTarget(null)}
        title={`Medical Consultation Report — ${reportTarget?.recordNumber || ''}`}
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setReportTarget(null)}>
              Close
            </Button>
            <Button
              variant="clinical"
              leftIcon={<Printer className="h-4 w-4" />}
              onClick={() => reportTarget && printMedicalRecordPdf(reportTarget)}
            >
              Print Medical Report
            </Button>
          </>
        }
      >
        {reportTarget && (
          <div className="space-y-4 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div>
                <p className="font-bold text-navy-900">MetroCare Hospital Colombo</p>
                <p className="text-xs text-slate-500">
                  No. 250, Ward Place, Colombo 07 • +94 11 269 1111
                </p>
              </div>
              <div className="text-right">
                <p className="font-mono text-xs font-bold text-navy-900">
                  {reportTarget.recordNumber}
                </p>
                <Badge variant="info">Version v{reportTarget.version}</Badge>
              </div>
            </div>

            <div className="grid gap-3 rounded-xl border border-slate-200 p-4 sm:grid-cols-2">
              <div>
                <p className="text-xs text-slate-500">Patient</p>
                <p className="font-semibold text-navy-900">
                  {reportTarget.patientId?.firstName} {reportTarget.patientId?.lastName}
                </p>
                <p className="font-mono text-xs text-slate-500">
                  {reportTarget.patientId?.patientId}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Attending Physician</p>
                <p className="font-semibold text-navy-900">
                  Dr. {reportTarget.doctorId?.userId?.firstName}{' '}
                  {reportTarget.doctorId?.userId?.lastName}
                </p>
                <p className="text-xs text-slate-500">{formatDateTime(reportTarget.visitDate)}</p>
              </div>
            </div>

            {reportTarget.vitals && (
              <div className="grid grid-cols-2 gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs sm:grid-cols-4">
                <div>
                  <span className="text-slate-500">BP:</span>{' '}
                  <strong>{reportTarget.vitals.bloodPressure || '—'}</strong>
                </div>
                <div>
                  <span className="text-slate-500">HR:</span>{' '}
                  <strong>
                    {reportTarget.vitals.heartRate ? `${reportTarget.vitals.heartRate} bpm` : '—'}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-500">Temp:</span>{' '}
                  <strong>
                    {reportTarget.vitals.temperatureC ? `${reportTarget.vitals.temperatureC} °C` : '—'}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-500">SpO2:</span>{' '}
                  <strong>{reportTarget.vitals.spo2 ? `${reportTarget.vitals.spo2}%` : '—'}</strong>
                </div>
              </div>
            )}

            <div className="space-y-2.5">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Chief Complaint
                </p>
                <p className="mt-0.5 text-slate-800">{reportTarget.chiefComplaint}</p>
              </div>

              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Clinical Diagnoses
                </p>
                <ul className="mt-1 space-y-1">
                  {(reportTarget.diagnoses ?? []).map((d, i) => (
                    <li key={i} className="font-medium text-navy-900">
                      • {d.code ? `[${d.code}] ` : ''}
                      {d.description}
                    </li>
                  ))}
                </ul>
              </div>

              {reportTarget.treatmentPlan && (
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Treatment Plan
                  </p>
                  <p className="mt-0.5 text-slate-700">{reportTarget.treatmentPlan}</p>
                </div>
              )}

              {reportTarget.doctorNotes && (
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Doctor Notes
                  </p>
                  <p className="mt-0.5 text-slate-700">{reportTarget.doctorNotes}</p>
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
