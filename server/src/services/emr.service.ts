import { Request } from 'express';
import { ROLE_CODES } from '../constants/roles';
import { AppointmentModel } from '../models/Appointment.model';
import { DoctorModel } from '../models/Doctor.model';
import { MedicalRecordModel } from '../models/MedicalRecord.model';
import { NursingNoteModel } from '../models/NursingNote.model';
import { OutpatientVisitModel } from '../models/OutpatientVisit.model';
import { PatientModel } from '../models/Patient.model';
import { PrescriptionModel } from '../models/Prescription.model';
import { BadRequestError, ForbiddenError, NotFoundError } from '../utils/AppError';
import { buildPaginationMeta } from '../utils/apiResponse';
import { generateSequentialId } from '../utils/idGenerator';
import { parsePagination } from '../utils/pagination';
import { recordAuditLog } from './audit.service';

// --- Medical Records (EMR) ---

export async function listMedicalRecords(query: Record<string, unknown>, req: Request) {
  const { page, limit, skip, sort } = parsePagination(
    query,
    ['visitDate', 'createdAt'],
    'visitDate',
    'desc'
  );

  const filter: Record<string, unknown> = {};
  if (req.user?.roleCode === ROLE_CODES.PATIENT) {
    filter.patientId = req.user.patientId || '000000000000000000000000';
  } else {
    if (typeof query.patientId === 'string' && query.patientId) filter.patientId = query.patientId;
    if (typeof query.doctorId === 'string' && query.doctorId) filter.doctorId = query.doctorId;

    // If Doctor queries global list without patientId, scope to their own consultations
    if (req.user?.roleCode === ROLE_CODES.DOCTOR && req.user.doctorId && !filter.patientId) {
      filter.doctorId = req.user.doctorId;
    }
  }

  const [items, totalItems] = await Promise.all([
    MedicalRecordModel.find(filter)
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .populate('patientId', 'patientId firstName lastName gender dateOfBirth')
      .populate({
        path: 'doctorId',
        populate: { path: 'userId', select: 'firstName lastName' }
      })
      .lean(),
    MedicalRecordModel.countDocuments(filter)
  ]);

  if (req.user?.roleCode === ROLE_CODES.ADMIN) {
    await recordAuditLog({
      req,
      action: 'EMR_VIEWED_BY_ADMIN',
      resourceType: 'MedicalRecord',
      metadata: { resultCount: items.length }
    });
  }

  return { items, pagination: buildPaginationMeta(page, limit, totalItems) };
}

export async function getMedicalRecordById(id: string, req: Request) {
  const record = await MedicalRecordModel.findById(id)
    .populate('patientId', 'patientId firstName lastName gender dateOfBirth bloodGroup')
    .populate({
      path: 'doctorId',
      populate: { path: 'userId', select: 'firstName lastName' }
    })
    .populate('amendments.amendedBy', 'firstName lastName')
    .lean();

  if (!record) throw new NotFoundError('Medical record not found');

  if (
    req.user?.roleCode === ROLE_CODES.PATIENT &&
    String((record.patientId as unknown as { _id: unknown })._id) !== req.user.patientId
  ) {
    throw new ForbiddenError('Patients can only view their own medical records');
  }

  if (req.user?.roleCode === ROLE_CODES.ADMIN) {
    await recordAuditLog({
      req,
      action: 'EMR_VIEWED_BY_ADMIN',
      resourceType: 'MedicalRecord',
      resourceId: id
    });
  }

  return record;
}

export async function createMedicalRecord(
  input: {
    patientId: string;
    appointmentId?: string;
    outpatientVisitId?: string;
    admissionId?: string;
    chiefComplaint: string;
    symptoms?: string;
    vitals?: Record<string, unknown>;
    examinationNotes?: string;
    diagnoses: Array<{ code?: string; description: string; type?: 'Primary' | 'Secondary' }>;
    treatmentPlan?: string;
    doctorNotes?: string;
    followUpDate?: string;
  },
  req: Request
) {
  const doctor = req.user?.doctorId
    ? await DoctorModel.findById(req.user.doctorId).lean()
    : await DoctorModel.findOne({ userId: req.user?.userId }).lean();

  if (!doctor) {
    throw new ForbiddenError('Only registered Doctors with an active Doctor profile may create EMR consultations');
  }

  const patient = await PatientModel.findOne({ _id: input.patientId, isDeleted: false }).lean();
  if (!patient) throw new NotFoundError('Patient not found');

  // Resolve cross-linkage between Appointment and OutpatientVisit automatically
  let resolvedVisitId = input.outpatientVisitId || null;
  let resolvedAppointmentId = input.appointmentId || null;
  if (!resolvedVisitId && resolvedAppointmentId) {
    const visit = await OutpatientVisitModel.findOne({ appointmentId: resolvedAppointmentId })
      .select('_id')
      .lean();
    if (visit) resolvedVisitId = String(visit._id);
  } else if (resolvedVisitId && !resolvedAppointmentId) {
    const visit = await OutpatientVisitModel.findById(resolvedVisitId)
      .select('appointmentId')
      .lean();
    if (visit?.appointmentId) resolvedAppointmentId = String(visit.appointmentId);
  }

  const recordNumber = await generateSequentialId('EMR', 6, true);

  const created = await MedicalRecordModel.create({
    recordNumber,
    patientId: patient._id,
    doctorId: doctor._id,
    appointmentId: resolvedAppointmentId,
    outpatientVisitId: resolvedVisitId,
    admissionId: input.admissionId || null,
    chiefComplaint: input.chiefComplaint.trim(),
    symptoms: input.symptoms?.trim(),
    vitals: input.vitals,
    examinationNotes: input.examinationNotes,
    diagnoses: input.diagnoses.map((d) => ({
      code: d.code,
      description: d.description.trim(),
      type: d.type || 'Primary'
    })),
    treatmentPlan: input.treatmentPlan,
    doctorNotes: input.doctorNotes,
    followUpDate: input.followUpDate ? new Date(input.followUpDate) : null,
    status: 'Finalized',
    version: 1
  });

  // Transition active visit & appointment into consultation automatically
  if (resolvedVisitId) {
    await OutpatientVisitModel.updateOne(
      { _id: resolvedVisitId, status: 'Waiting' },
      { $set: { status: 'In Consultation' } }
    );
  }
  if (resolvedAppointmentId) {
    await AppointmentModel.updateOne(
      { _id: resolvedAppointmentId, status: { $in: ['Confirmed', 'Checked In'] } },
      { $set: { status: 'In Progress' } }
    );
  }

  await recordAuditLog({
    req,
    action: 'EMR_CREATED',
    resourceType: 'MedicalRecord',
    resourceId: String(created._id),
    metadata: { recordNumber, patientId: patient.patientId }
  });

  return getMedicalRecordById(String(created._id), req);
}

/**
 * Clinical integrity: never silently overwrite finalized clinical records.
 * Every update appends a versioned amendment record with reason & author.
 */
export async function amendMedicalRecord(
  id: string,
  input: {
    reason: string;
    changesSummary: string;
    treatmentPlan?: string;
    doctorNotes?: string;
    diagnoses?: Array<{ code?: string; description: string; type?: 'Primary' | 'Secondary' }>;
    followUpDate?: string;
  },
  req: Request
) {
  const record = await MedicalRecordModel.findById(id);
  if (!record) throw new NotFoundError('Medical record not found');

  const doctor = req.user?.doctorId
    ? await DoctorModel.findById(req.user.doctorId).lean()
    : await DoctorModel.findOne({ userId: req.user?.userId }).lean();

  if (!doctor) {
    throw new ForbiddenError('Only registered Doctors may amend clinical records');
  }

  record.version += 1;
  if (input.treatmentPlan !== undefined) record.treatmentPlan = input.treatmentPlan;
  if (input.doctorNotes !== undefined) record.doctorNotes = input.doctorNotes;
  if (input.diagnoses !== undefined) {
    record.diagnoses = input.diagnoses.map((d) => ({
      code: d.code,
      description: d.description.trim(),
      type: d.type || 'Primary'
    }));
  }
  if (input.followUpDate !== undefined) {
    record.followUpDate = input.followUpDate ? new Date(input.followUpDate) : null;
  }

  record.amendments.push({
    version: record.version,
    amendedBy: req.user!.userId as never,
    amendedAt: new Date(),
    reason: input.reason.trim(),
    changesSummary: input.changesSummary.trim()
  });

  await record.save();

  await recordAuditLog({
    req,
    action: 'EMR_AMENDED',
    resourceType: 'MedicalRecord',
    resourceId: id,
    metadata: { recordNumber: record.recordNumber, version: record.version }
  });

  return getMedicalRecordById(id, req);
}

// --- Nursing Notes ---

export async function listNursingNotes(query: Record<string, unknown>) {
  const { page, limit, skip } = parsePagination(query, ['recordedAt'], 'recordedAt', 'desc');
  const filter: Record<string, unknown> = {};
  if (typeof query.patientId === 'string' && query.patientId) filter.patientId = query.patientId;
  if (typeof query.admissionId === 'string' && query.admissionId) {
    filter.admissionId = query.admissionId;
  }

  const [items, totalItems] = await Promise.all([
    NursingNoteModel.find(filter)
      .sort({ recordedAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('patientId', 'patientId firstName lastName')
      .populate('nurseUserId', 'firstName lastName')
      .lean(),
    NursingNoteModel.countDocuments(filter)
  ]);

  return { items, pagination: buildPaginationMeta(page, limit, totalItems) };
}

export async function createNursingNote(
  input: {
    patientId: string;
    admissionId?: string;
    vitals?: Record<string, unknown>;
    observationNotes: string;
    careActions?: string;
    medicationAdministered?: Array<{ medicineName: string; dose: string; notes?: string }>;
  },
  req: Request
) {
  const patient = await PatientModel.findOne({ _id: input.patientId, isDeleted: false }).lean();
  if (!patient) throw new NotFoundError('Patient not found');

  const created = await NursingNoteModel.create({
    patientId: patient._id,
    admissionId: input.admissionId || null,
    nurseUserId: req.user!.userId,
    vitals: input.vitals,
    observationNotes: input.observationNotes.trim(),
    careActions: input.careActions,
    medicationAdministered: (input.medicationAdministered ?? []).map((m) => ({
      ...m,
      administeredAt: new Date()
    }))
  });

  await recordAuditLog({
    req,
    action: 'NURSING_NOTE_CREATED',
    resourceType: 'NursingNote',
    resourceId: String(created._id),
    metadata: { patientId: patient.patientId }
  });

  return NursingNoteModel.findById(created._id)
    .populate('patientId', 'patientId firstName lastName')
    .populate('nurseUserId', 'firstName lastName')
    .lean();
}

// --- Prescriptions ---

export async function listPrescriptions(query: Record<string, unknown>, req: Request) {
  const { page, limit, skip } = parsePagination(query, ['createdAt'], 'createdAt', 'desc');
  const filter: Record<string, unknown> = {};

  if (req.user?.roleCode === ROLE_CODES.PATIENT) {
    filter.patientId = req.user.patientId || '000000000000000000000000';
  } else {
    if (req.user?.roleCode === ROLE_CODES.DOCTOR && req.user.doctorId && !query.patientId) {
      filter.doctorId = req.user.doctorId;
    }
    if (typeof query.patientId === 'string' && query.patientId) filter.patientId = query.patientId;
  }
  if (typeof query.status === 'string' && query.status) filter.status = query.status;

  const [items, totalItems] = await Promise.all([
    PrescriptionModel.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('patientId', 'patientId firstName lastName')
      .populate({
        path: 'doctorId',
        populate: { path: 'userId', select: 'firstName lastName' }
      })
      .populate('medicalRecordId', 'recordNumber chiefComplaint')
      .populate('dispensedBy', 'firstName lastName')
      .lean(),
    PrescriptionModel.countDocuments(filter)
  ]);

  return { items, pagination: buildPaginationMeta(page, limit, totalItems) };
}

export async function createPrescription(
  input: {
    patientId: string;
    medicalRecordId: string;
    outpatientVisitId?: string;
    items: Array<{
      medicineId?: string;
      medicineNameSnapshot: string;
      dosage: string;
      frequency: string;
      durationDays: number;
      quantityPrescribed: number;
      instructions?: string;
    }>;
    notes?: string;
  },
  req: Request
) {
  const doctor = req.user?.doctorId
    ? await DoctorModel.findById(req.user.doctorId).lean()
    : await DoctorModel.findOne({ userId: req.user?.userId }).lean();
  if (!doctor) {
    throw new ForbiddenError('Only registered Doctors may issue prescriptions');
  }

  const record = await MedicalRecordModel.findById(input.medicalRecordId).lean();
  if (!record) throw new NotFoundError('Referenced medical record not found');
  if (String(record.patientId) !== input.patientId) {
    throw new BadRequestError('Medical record does not belong to the specified patient');
  }

  const prescriptionNumber = await generateSequentialId('RX', 6, true);

  const created = await PrescriptionModel.create({
    prescriptionNumber,
    patientId: input.patientId,
    doctorId: doctor._id,
    medicalRecordId: record._id,
    outpatientVisitId: input.outpatientVisitId || record.outpatientVisitId || null,
    items: input.items.map((item) => ({
      medicineId: item.medicineId || null,
      medicineNameSnapshot: item.medicineNameSnapshot.trim(),
      dosage: item.dosage.trim(),
      frequency: item.frequency.trim(),
      durationDays: item.durationDays,
      quantityPrescribed: item.quantityPrescribed,
      quantityDispensed: 0,
      instructions: item.instructions
    })),
    status: 'Pending',
    notes: input.notes
  });

  await recordAuditLog({
    req,
    action: 'PRESCRIPTION_CREATED',
    resourceType: 'Prescription',
    resourceId: String(created._id),
    metadata: { prescriptionNumber, itemCount: created.items.length }
  });

  return PrescriptionModel.findById(created._id)
    .populate('patientId', 'patientId firstName lastName')
    .populate({ path: 'doctorId', populate: { path: 'userId', select: 'firstName lastName' } })
    .lean();
}
