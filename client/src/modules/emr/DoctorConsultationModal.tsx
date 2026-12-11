import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Activity, FlaskConical, Pill, Stethoscope } from 'lucide-react';
import { extractApiErrorMessage } from '@/api/axiosClient';
import { Badge, StatusBadge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { Input, Select, Textarea } from '@/components/common/Input';
import { Modal } from '@/components/common/Modal';
import { useToast } from '@/contexts/ToastContext';
import { clinicalService } from '@/services/clinical.service';
import { pharmacyBillingService } from '@/services/pharmacyBilling.service';
import { formatDateTime } from '@/utils/formatters';

export interface QueueVisitItem {
  _id: string;
  visitNumber: string;
  status: string;
  chiefComplaint?: string;
  appointmentId?: { _id: string; appointmentNumber: string; scheduledStart: string } | null;
  patientId: {
    _id: string;
    patientId: string;
    firstName: string;
    lastName: string;
    gender?: string;
    bloodGroup?: string;
    medicalOverview?: {
      allergies?: string[];
      chronicConditions?: string[];
    };
  };
}

export const DoctorConsultationModal: React.FC<{
  visit: QueueVisitItem | null;
  onClose: () => void;
}> = ({ visit, onClose }) => {
  const toast = useToast();
  const queryClient = useQueryClient();

  const [chiefComplaint, setChiefComplaint] = useState(visit?.chiefComplaint || '');
  const [symptoms, setSymptoms] = useState('');
  const [bloodPressure, setBloodPressure] = useState('');
  const [heartRate, setHeartRate] = useState('');
  const [temperatureC, setTemperatureC] = useState('');
  const [examinationNotes, setExaminationNotes] = useState('');
  const [diagnosisCode, setDiagnosisCode] = useState('');
  const [diagnosisDescription, setDiagnosisDescription] = useState('');
  const [treatmentPlan, setTreatmentPlan] = useState('');
  const [doctorNotes, setDoctorNotes] = useState('');

  // Optional linked Lab Order & Prescription
  const [orderLab, setOrderLab] = useState(false);
  const [labTestId, setLabTestId] = useState('');
  const [labPriority, setLabPriority] = useState('Routine');

  const [addRx, setAddRx] = useState(false);
  const [medicineId, setMedicineId] = useState('');
  const [dosage, setDosage] = useState('500mg');
  const [frequency, setFrequency] = useState('Twice daily');
  const [durationDays, setDurationDays] = useState('5');
  const [quantityPrescribed, setQuantityPrescribed] = useState('10');

  const patientId = visit?.patientId?._id;

  const historyQuery = useQuery({
    queryKey: ['patient-emr-history', patientId],
    queryFn: () => clinicalService.listMedicalRecords({ patientId, limit: 5 }),
    enabled: Boolean(patientId)
  });

  const labTestsQuery = useQuery({
    queryKey: ['lab-tests-consult'],
    queryFn: () => clinicalService.listLabTests({ limit: 100, isActive: true }),
    enabled: Boolean(visit)
  });

  const medicinesQuery = useQuery({
    queryKey: ['medicines-consult'],
    queryFn: () => pharmacyBillingService.listMedicines({ limit: 100 }),
    enabled: Boolean(visit)
  });

  const submitMutation = useMutation({
    mutationFn: async () => {
      if (!visit || !patientId) throw new Error('No active visit selected');
      if (!chiefComplaint.trim() || !diagnosisDescription.trim()) {
        throw new Error('Chief complaint and primary diagnosis are required');
      }

      // 1. Save Consultation EMR linked to Visit & Appointment
      const emr = await clinicalService.createMedicalRecord({
        patientId,
        outpatientVisitId: visit._id,
        appointmentId: visit.appointmentId?._id || undefined,
        chiefComplaint: chiefComplaint.trim(),
        symptoms: symptoms.trim() || undefined,
        vitals: {
          bloodPressure: bloodPressure || undefined,
          heartRate: heartRate ? Number(heartRate) : undefined,
          temperatureC: temperatureC ? Number(temperatureC) : undefined
        },
        examinationNotes: examinationNotes.trim() || undefined,
        diagnoses: [
          {
            code: diagnosisCode.trim() || undefined,
            description: diagnosisDescription.trim(),
            type: 'Primary'
          }
        ],
        treatmentPlan: treatmentPlan.trim() || undefined,
        doctorNotes: doctorNotes.trim() || undefined
      });

      // 2. Optionally order Laboratory Test linked to Visit & EMR
      if (orderLab && labTestId) {
        await clinicalService.createLabRequest({
          patientId,
          testId: labTestId,
          medicalRecordId: emr._id,
          outpatientVisitId: visit._id,
          priority: labPriority,
          clinicalNotes: `Ordered during ${visit.visitNumber}`
        });
      }

      // 3. Optionally issue Prescription linked to Visit & EMR
      if (addRx && medicineId) {
        const med = (medicinesQuery.data?.data ?? []).find((m) => m._id === medicineId);
        await clinicalService.createPrescription({
          patientId,
          medicalRecordId: emr._id,
          outpatientVisitId: visit._id,
          items: [
            {
              medicineId,
              medicineNameSnapshot: med ? `${med.name} ${med.strength}` : 'Prescribed Medicine',
              dosage,
              frequency,
              durationDays: Number(durationDays) || 5,
              quantityPrescribed: Number(quantityPrescribed) || 10
            }
          ]
        });
      }

      return emr;
    },
    onSuccess: (emr) => {
      toast.success(
        'Consultation Recorded',
        `${emr.recordNumber} linked to ${visit?.visitNumber}${orderLab && labTestId ? ' + Lab Ordered' : ''}${addRx && medicineId ? ' + Prescription Sent' : ''}.`
      );
      void queryClient.invalidateQueries({ queryKey: ['role-dashboard'] });
      void queryClient.invalidateQueries({ queryKey: ['medical-records'] });
      void queryClient.invalidateQueries({ queryKey: ['lab-requests'] });
      void queryClient.invalidateQueries({ queryKey: ['prescriptions'] });
      onClose();
    },
    onError: (err) => toast.error('Consultation Failed', extractApiErrorMessage(err))
  });

  if (!visit) return null;

  const allergies = visit.patientId.medicalOverview?.allergies ?? [];
  const chronic = visit.patientId.medicalOverview?.chronicConditions ?? [];

  return (
    <Modal
      isOpen={Boolean(visit)}
      onClose={onClose}
      title={`Consultation — ${visit.patientId.firstName} ${visit.patientId.lastName}`}
      description={`Visit ${visit.visitNumber} • Patient ${visit.patientId.patientId}${visit.appointmentId ? ` • Appt ${visit.appointmentId.appointmentNumber}` : ''}`}
      size="xl"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="clinical"
            leftIcon={<Stethoscope className="h-4 w-4" />}
            isLoading={submitMutation.isPending}
            onClick={() => submitMutation.mutate()}
          >
            Save Consultation & Orders
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        {/* Patient Medical History Context Banner */}
        <div className="rounded-xl border border-navy-100 bg-navy-50/50 p-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-bold uppercase tracking-wider text-navy-900">
              <Activity className="h-4 w-4 text-clinical-600" />
              Patient Medical History Summary
            </span>
            <div className="flex flex-wrap gap-1.5">
              {visit.patientId.bloodGroup && (
                <Badge variant="danger">Blood: {visit.patientId.bloodGroup}</Badge>
              )}
              {allergies.length > 0 && (
                <Badge variant="warning">Allergies: {allergies.join(', ')}</Badge>
              )}
              {chronic.length > 0 && <Badge variant="info">Chronic: {chronic.join(', ')}</Badge>}
            </div>
          </div>

          <div className="mt-2.5 space-y-1.5">
            {(historyQuery.data?.data ?? []).length === 0 ? (
              <p className="text-slate-500">No prior EMR consultations recorded for this patient.</p>
            ) : (
              historyQuery.data!.data.slice(0, 3).map((rec) => (
                <div
                  key={rec._id}
                  className="flex items-center justify-between rounded-lg bg-white px-3 py-1.5 text-slate-700"
                >
                  <span>
                    <strong>{rec.recordNumber}</strong> — {rec.diagnoses?.[0]?.description || rec.chiefComplaint}
                  </span>
                  <span className="text-slate-400">{formatDateTime(rec.visitDate)}</span>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Consultation Clinical Fields */}
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Chief Complaint"
            required
            placeholder="Primary reason for visit"
            value={chiefComplaint}
            onChange={(e) => setChiefComplaint(e.target.value)}
          />
          <Input
            label="Symptoms"
            placeholder="Fever, cough, fatigue, duration..."
            value={symptoms}
            onChange={(e) => setSymptoms(e.target.value)}
          />
          <div className="grid grid-cols-3 gap-2 sm:col-span-2">
            <Input
              label="Blood Pressure"
              placeholder="120/80"
              value={bloodPressure}
              onChange={(e) => setBloodPressure(e.target.value)}
            />
            <Input
              label="Heart Rate"
              type="number"
              placeholder="76"
              value={heartRate}
              onChange={(e) => setHeartRate(e.target.value)}
            />
            <Input
              label="Temp (°C)"
              type="number"
              step="0.1"
              placeholder="37.0"
              value={temperatureC}
              onChange={(e) => setTemperatureC(e.target.value)}
            />
          </div>
          <Input
            label="Diagnosis Code (Optional)"
            placeholder="J06.9"
            value={diagnosisCode}
            onChange={(e) => setDiagnosisCode(e.target.value)}
          />
          <Input
            label="Primary Diagnosis"
            required
            placeholder="Clinical diagnosis..."
            value={diagnosisDescription}
            onChange={(e) => setDiagnosisDescription(e.target.value)}
          />
          <div className="sm:col-span-2">
            <Textarea
              label="Clinical Observations / Examination"
              rows={2}
              value={examinationNotes}
              onChange={(e) => setExaminationNotes(e.target.value)}
            />
          </div>
          <Textarea
            label="Treatment Plan"
            rows={2}
            value={treatmentPlan}
            onChange={(e) => setTreatmentPlan(e.target.value)}
          />
          <Textarea
            label="Doctor Notes"
            rows={2}
            value={doctorNotes}
            onChange={(e) => setDoctorNotes(e.target.value)}
          />
        </div>

        {/* Optional Step 4: Order Lab Investigation */}
        <div className="rounded-xl border border-slate-200 p-4">
          <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-navy-900">
            <input
              type="checkbox"
              checked={orderLab}
              onChange={(e) => setOrderLab(e.target.checked)}
              className="rounded border-slate-300 text-clinical-600"
            />
            <FlaskConical className="h-4 w-4 text-clinical-600" />
            <span>Request Laboratory Investigation (Optional — Step 4)</span>
          </label>
          {orderLab && (
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <Select
                label="Laboratory Test"
                placeholder="Select lab test..."
                value={labTestId}
                onChange={(e) => setLabTestId(e.target.value)}
                options={(labTestsQuery.data?.data ?? []).map((t) => ({
                  value: t._id,
                  label: `${t.testCode} — ${t.name} ($${t.price})`
                }))}
              />
              <Select
                label="Priority"
                value={labPriority}
                onChange={(e) => setLabPriority(e.target.value)}
                options={[
                  { value: 'Routine', label: 'Routine' },
                  { value: 'Urgent', label: 'Urgent' },
                  { value: 'STAT', label: 'STAT (Emergency)' }
                ]}
              />
            </div>
          )}
        </div>

        {/* Optional Step 5: Issue Digital Prescription */}
        <div className="rounded-xl border border-slate-200 p-4">
          <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-navy-900">
            <input
              type="checkbox"
              checked={addRx}
              onChange={(e) => setAddRx(e.target.checked)}
              className="rounded border-slate-300 text-clinical-600"
            />
            <Pill className="h-4 w-4 text-clinical-600" />
            <span>Issue Digital Prescription to Pharmacy (Optional — Step 5)</span>
          </label>
          {addRx && (
            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              <div className="sm:col-span-3">
                <Select
                  label="Medicine from Pharmacy Catalog"
                  placeholder="Select available medicine..."
                  value={medicineId}
                  onChange={(e) => setMedicineId(e.target.value)}
                  options={(medicinesQuery.data?.data ?? []).map((m) => ({
                    value: m._id,
                    label: `${m.name} (${m.strength}) — Stock: ${m.stockQuantity} • $${m.unitPrice}`
                  }))}
                />
              </div>
              <Input label="Dosage" value={dosage} onChange={(e) => setDosage(e.target.value)} />
              <Input label="Frequency" value={frequency} onChange={(e) => setFrequency(e.target.value)} />
              <div className="grid grid-cols-2 gap-2">
                <Input
                  label="Days"
                  type="number"
                  min={1}
                  value={durationDays}
                  onChange={(e) => setDurationDays(e.target.value)}
                />
                <Input
                  label="Qty"
                  type="number"
                  min={1}
                  value={quantityPrescribed}
                  onChange={(e) => setQuantityPrescribed(e.target.value)}
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
};

export const DoctorQueueBadge: React.FC<{ status: string }> = ({ status }) => (
  <StatusBadge status={status} />
);
