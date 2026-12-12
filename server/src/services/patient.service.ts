import { Request } from 'express';
import { Types } from 'mongoose';
import { ROLE_CODES } from '../constants/roles';
import { AdmissionModel } from '../models/Admission.model';
import { AppointmentModel } from '../models/Appointment.model';
import { MedicalRecordModel } from '../models/MedicalRecord.model';
import { OutpatientVisitModel } from '../models/OutpatientVisit.model';
import { PatientModel } from '../models/Patient.model';
import { DocumentCategory, PatientDocumentModel } from '../models/PatientDocument.model';
import { patientRepository } from '../repositories/patient.repository';
import { BadRequestError, ForbiddenError, NotFoundError } from '../utils/AppError';
import { buildPaginationMeta } from '../utils/apiResponse';
import { generateSequentialId } from '../utils/idGenerator';
import { escapeRegex, parsePagination } from '../utils/pagination';
import { recordAuditLog } from './audit.service';
import {
  getExtensionForMime,
  storageService,
  validateFileMagicBytes
} from './storage/storage.service';

const NON_CLINICAL_ROLES = new Set<string>([ROLE_CODES.RECEPTIONIST, ROLE_CODES.ACCOUNTANT]);

async function getAssignedPatientIdsForDoctor(doctorId: string): Promise<Types.ObjectId[]> {
  const [apptPats, visitPats, admPats, emrPats] = await Promise.all([
    AppointmentModel.distinct('patientId', { doctorId }),
    OutpatientVisitModel.distinct('patientId', { doctorId }),
    AdmissionModel.distinct('patientId', { admittingDoctorId: doctorId }),
    MedicalRecordModel.distinct('patientId', { doctorId })
  ]);

  const uniqueMap = new Map<string, Types.ObjectId>();
  for (const pid of [...apptPats, ...visitPats, ...admPats, ...emrPats]) {
    if (pid) uniqueMap.set(String(pid), pid as Types.ObjectId);
  }
  return Array.from(uniqueMap.values());
}

async function assertDoctorCanAccessPatient(patientId: string, req: Request): Promise<void> {
  if (req.user?.roleCode !== ROLE_CODES.DOCTOR) return;
  if (!req.user.doctorId) {
    throw new ForbiddenError('Doctor profile is required to view assigned patients');
  }
  const assignedIds = await getAssignedPatientIdsForDoctor(req.user.doctorId);
  const allowed = assignedIds.some((id) => String(id) === String(patientId));
  if (!allowed) {
    throw new ForbiddenError(
      'Doctors can only view details of patients who have booked or are assigned to them'
    );
  }
}

export async function listPatients(query: Record<string, unknown>, req: Request) {
  const { page, limit, skip, sort, search } = parsePagination(
    query,
    ['createdAt', 'registrationDate', 'firstName', 'lastName', 'patientId'],
    'createdAt',
    'desc'
  );

  const filter: Record<string, unknown> = { isDeleted: false };

  // Strict object-level scoping: Doctors see ONLY patients booked/assigned to them
  if (req.user?.roleCode === ROLE_CODES.DOCTOR) {
    if (!req.user.doctorId) {
      return { items: [], pagination: buildPaginationMeta(page, limit, 0) };
    }
    const assignedIds = await getAssignedPatientIdsForDoctor(req.user.doctorId);
    if (assignedIds.length === 0) {
      return { items: [], pagination: buildPaginationMeta(page, limit, 0) };
    }
    filter._id = { $in: assignedIds };
  }

  if (typeof query.status === 'string' && query.status) {
    filter.status = query.status;
  }
  if (typeof query.gender === 'string' && query.gender) {
    filter.gender = query.gender;
  }
  if (search) {
    const safe = escapeRegex(search);
    filter.$or = [
      { patientId: { $regex: safe, $options: 'i' } },
      { firstName: { $regex: safe, $options: 'i' } },
      { lastName: { $regex: safe, $options: 'i' } },
      { contactNumber: { $regex: safe, $options: 'i' } },
      { email: { $regex: safe, $options: 'i' } }
    ];
  }

  // Strip clinical overview notes for non-clinical roles
  const projection = NON_CLINICAL_ROLES.has(req.user?.roleCode || '')
    ? { 'medicalOverview.notes': 0 }
    : {};

  const [items, totalItems] = await patientRepository.findPaginated(
    filter,
    projection,
    sort,
    skip,
    limit
  );

  return {
    items,
    pagination: buildPaginationMeta(page, limit, totalItems)
  };
}

export async function getPatientById(id: string, req: Request) {
  const patient = await patientRepository.findActiveById(id);
  if (!patient) throw new NotFoundError('Patient not found');

  await assertDoctorCanAccessPatient(String(patient._id), req);

  const isNonClinical = NON_CLINICAL_ROLES.has(req.user?.roleCode || '');

  const [appointments, visits, admissions, documents] = await Promise.all([
    AppointmentModel.find({ patientId: patient._id })
      .sort({ scheduledStart: -1 })
      .limit(10)
      .populate({ path: 'doctorId', populate: { path: 'userId', select: 'firstName lastName' } })
      .populate('departmentId', 'name code')
      .lean(),
    OutpatientVisitModel.find({ patientId: patient._id })
      .sort({ visitDate: -1 })
      .limit(10)
      .populate({ path: 'doctorId', populate: { path: 'userId', select: 'firstName lastName' } })
      .lean(),
    AdmissionModel.find({ patientId: patient._id })
      .sort({ admissionDate: -1 })
      .limit(10)
      .populate('wardId', 'name type')
      .populate('bedId', 'bedNumber')
      .lean(),
    PatientDocumentModel.find({
      patientId: patient._id,
      isDeleted: false,
      ...(isNonClinical ? { isClinical: false } : {})
    })
      .sort({ createdAt: -1 })
      .populate('uploadedBy', 'firstName lastName')
      .lean()
  ]);

  return {
    ...patient,
    ...(isNonClinical
      ? {
          medicalOverview: {
            allergies: patient.medicalOverview?.allergies ?? [],
            chronicConditions: []
          }
        }
      : {}),
    recentAppointments: appointments,
    recentVisits: visits,
    recentAdmissions: admissions,
    documents
  };
}

export async function createPatient(
  input: {
    firstName: string;
    lastName: string;
    dateOfBirth: string | Date;
    gender: 'Male' | 'Female' | 'Other';
    bloodGroup?: string;
    contactNumber: string;
    email?: string;
    address?: Record<string, string | undefined>;
    emergencyContact: { name: string; relationship: string; phone: string };
    medicalOverview?: { allergies?: string[]; chronicConditions?: string[]; notes?: string };
  },
  req: Request
) {
  const patientId = await generateSequentialId('PAT', 6, true);

  const created = await PatientModel.create({
    patientId,
    firstName: input.firstName.trim(),
    lastName: input.lastName.trim(),
    dateOfBirth: new Date(input.dateOfBirth),
    gender: input.gender,
    bloodGroup: input.bloodGroup || 'Unknown',
    contactNumber: input.contactNumber.trim(),
    email: input.email ? input.email.trim().toLowerCase() : undefined,
    address: input.address || {},
    emergencyContact: input.emergencyContact,
    medicalOverview: input.medicalOverview || { allergies: [], chronicConditions: [] },
    registeredBy: req.user!.userId
  });

  await recordAuditLog({
    req,
    action: 'PATIENT_CREATED',
    resourceType: 'Patient',
    resourceId: String(created._id),
    metadata: { patientId: created.patientId }
  });

  return created.toObject();
}

export async function updatePatient(
  id: string,
  input: Record<string, unknown>,
  req: Request
) {
  const updated = await PatientModel.findOneAndUpdate(
    { _id: id, isDeleted: false },
    { $set: input },
    { new: true, runValidators: true }
  ).lean();

  if (!updated) throw new NotFoundError('Patient not found');

  await recordAuditLog({
    req,
    action: 'PATIENT_UPDATED',
    resourceType: 'Patient',
    resourceId: id,
    metadata: { updatedFields: Object.keys(input) }
  });

  return updated;
}

export async function archivePatient(id: string, req: Request) {
  const activeAdmission = await AdmissionModel.findOne({ patientId: id, status: 'Admitted' }).lean();
  if (activeAdmission) {
    throw new BadRequestError('Cannot archive a patient who is currently admitted');
  }

  const archived = await PatientModel.findOneAndUpdate(
    { _id: id, isDeleted: false },
    { $set: { isDeleted: true, status: 'Inactive' } },
    { new: true }
  ).lean();

  if (!archived) throw new NotFoundError('Patient not found');

  await recordAuditLog({
    req,
    action: 'PATIENT_ARCHIVED',
    resourceType: 'Patient',
    resourceId: id
  });

  return archived;
}

export async function uploadPatientDocument(
  patientId: string,
  file: Express.Multer.File | undefined,
  meta: { title: string; category: DocumentCategory; isClinical?: boolean },
  req: Request
) {
  if (!file) {
    throw new BadRequestError('Document file is required');
  }

  const patient = await PatientModel.findOne({ _id: patientId, isDeleted: false }).lean();
  if (!patient) throw new NotFoundError('Patient not found');

  await assertDoctorCanAccessPatient(String(patient._id), req);

  if (!validateFileMagicBytes(file.buffer, file.mimetype)) {
    throw new BadRequestError('File content does not match its declared MIME type');
  }

  const extension = getExtensionForMime(file.mimetype);
  const stored = await storageService.save(file.buffer, extension);

  const isClinical =
    meta.isClinical ?? (meta.category === 'MedicalReport' || meta.category === 'LabExternal');

  const doc = await PatientDocumentModel.create({
    patientId: patient._id,
    category: meta.category,
    title: meta.title.trim(),
    originalName: file.originalname,
    storageKey: stored.storageKey,
    storageProvider: stored.storageProvider,
    mimeType: file.mimetype,
    sizeBytes: stored.sizeBytes,
    isClinical,
    uploadedBy: req.user!.userId
  });

  await recordAuditLog({
    req,
    action: 'PATIENT_DOCUMENT_UPLOADED',
    resourceType: 'PatientDocument',
    resourceId: String(doc._id),
    metadata: { patientId: patient.patientId, category: doc.category, sizeBytes: doc.sizeBytes }
  });

  return doc.toObject();
}

export async function getPatientDocumentForDownload(
  patientId: string,
  docId: string,
  req: Request
) {
  const doc = await PatientDocumentModel.findOne({
    _id: docId,
    patientId,
    isDeleted: false
  }).lean();

  if (!doc) throw new NotFoundError('Document not found');

  await assertDoctorCanAccessPatient(patientId, req);

  if (doc.isClinical && NON_CLINICAL_ROLES.has(req.user?.roleCode || '')) {
    throw new ForbiddenError('Non-clinical roles cannot download clinical patient documents');
  }

  await recordAuditLog({
    req,
    action: 'PATIENT_DOCUMENT_DOWNLOADED',
    resourceType: 'PatientDocument',
    resourceId: String(doc._id),
    metadata: { category: doc.category }
  });

  return {
    doc,
    stream: storageService.readStream(doc.storageKey)
  };
}
