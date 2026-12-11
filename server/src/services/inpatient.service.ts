import { Request } from 'express';
import { ERROR_CODES } from '../constants/errorCodes';
import { ROLE_CODES } from '../constants/roles';
import { AdmissionModel } from '../models/Admission.model';
import { AppointmentModel } from '../models/Appointment.model';
import { BedModel } from '../models/Bed.model';
import { DoctorModel } from '../models/Doctor.model';
import { InvoiceModel } from '../models/Invoice.model';
import { InvoiceItemModel } from '../models/InvoiceItem.model';
import { LabRequestModel } from '../models/LabRequest.model';
import { LabResultModel } from '../models/LabResult.model';
import { MedicalRecordModel } from '../models/MedicalRecord.model';
import { OutpatientVisitModel } from '../models/OutpatientVisit.model';
import { PatientModel } from '../models/Patient.model';
import { PaymentModel } from '../models/Payment.model';
import { PrescriptionModel } from '../models/Prescription.model';
import { WardModel } from '../models/Ward.model';
import { BadRequestError, ConflictError, ForbiddenError, NotFoundError } from '../utils/AppError';
import { buildPaginationMeta } from '../utils/apiResponse';
import { generateSequentialId } from '../utils/idGenerator';
import { parsePagination } from '../utils/pagination';
import { runInTransaction } from '../utils/transaction';
import { recordAuditLog } from './audit.service';

// --- Outpatient Visits ---

export async function listOutpatientVisits(query: Record<string, unknown>, req: Request) {
  const { page, limit, skip, sort } = parsePagination(
    query,
    ['visitDate', 'createdAt', 'status'],
    'visitDate',
    'desc'
  );

  const filter: Record<string, unknown> = {};
  if (req.user?.roleCode === ROLE_CODES.PATIENT) {
    filter.patientId = req.user.patientId || '000000000000000000000000';
  } else {
    if (req.user?.roleCode === ROLE_CODES.DOCTOR && req.user.doctorId) {
      filter.doctorId = req.user.doctorId;
    } else if (typeof query.doctorId === 'string' && query.doctorId) {
      filter.doctorId = query.doctorId;
    }
    if (typeof query.patientId === 'string' && query.patientId) filter.patientId = query.patientId;
  }
  if (typeof query.status === 'string' && query.status) filter.status = query.status;

  const [items, totalItems] = await Promise.all([
    OutpatientVisitModel.find(filter)
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .populate('patientId', 'patientId firstName lastName')
      .populate({ path: 'doctorId', populate: { path: 'userId', select: 'firstName lastName' } })
      .populate('departmentId', 'name code')
      .lean(),
    OutpatientVisitModel.countDocuments(filter)
  ]);

  return { items, pagination: buildPaginationMeta(page, limit, totalItems) };
}

export async function createOutpatientVisit(
  input: {
    patientId: string;
    doctorId: string;
    appointmentId?: string;
    chiefComplaint?: string;
    triageVitals?: Record<string, unknown>;
  },
  req: Request
) {
  const [patient, doctor] = await Promise.all([
    PatientModel.findOne({ _id: input.patientId, isDeleted: false }).lean(),
    DoctorModel.findById(input.doctorId).lean()
  ]);
  if (!patient) throw new NotFoundError('Patient not found');
  if (!doctor || !doctor.isActive) throw new NotFoundError('Active doctor not found');

  const visitNumber = await generateSequentialId('OPD', 6, true);
  const created = await OutpatientVisitModel.create({
    visitNumber,
    patientId: patient._id,
    doctorId: doctor._id,
    departmentId: doctor.departmentId,
    appointmentId: input.appointmentId || null,
    chiefComplaint: input.chiefComplaint,
    triageVitals: input.triageVitals,
    registeredBy: req.user!.userId
  });

  await recordAuditLog({
    req,
    action: 'OUTPATIENT_VISIT_CREATED',
    resourceType: 'OutpatientVisit',
    resourceId: String(created._id),
    metadata: { visitNumber }
  });

  return created.toObject();
}

export async function updateOutpatientVisit(
  id: string,
  input: { status?: string; chiefComplaint?: string; triageVitals?: Record<string, unknown> },
  req: Request
) {
  const updated = await OutpatientVisitModel.findByIdAndUpdate(
    id,
    { $set: input },
    { new: true, runValidators: true }
  ).lean();
  if (!updated) throw new NotFoundError('Outpatient visit not found');

  if (input.status === 'Completed' && updated.appointmentId) {
    await AppointmentModel.updateOne(
      { _id: updated.appointmentId, status: { $nin: ['Cancelled', 'No Show'] } },
      { $set: { status: 'Completed' } }
    );
  }

  await recordAuditLog({
    req,
    action: 'OUTPATIENT_VISIT_UPDATED',
    resourceType: 'OutpatientVisit',
    resourceId: id,
    metadata: { status: updated.status }
  });
  return updated;
}

/**
 * Returns the complete end-to-end traceable patient journey for an OutpatientVisit,
 * respecting RBAC boundaries (clinical narrative stripped for non-clinical roles).
 */
export async function getOutpatientVisitJourney(visitId: string, req: Request) {
  const visit = await OutpatientVisitModel.findById(visitId)
    .populate('patientId', 'patientId firstName lastName gender dateOfBirth bloodGroup contactNumber medicalOverview')
    .populate({ path: 'doctorId', populate: { path: 'userId', select: 'firstName lastName' } })
    .populate('departmentId', 'name code')
    .populate('appointmentId')
    .lean();

  if (!visit) throw new NotFoundError('Outpatient visit not found');

  if (
    req.user?.roleCode === ROLE_CODES.PATIENT &&
    String((visit.patientId as unknown as { _id: unknown })._id) !== req.user.patientId
  ) {
    throw new ForbiddenError('Patients can only view their own visit journey');
  }

  const isClinical = [
    ROLE_CODES.ADMIN,
    ROLE_CODES.DOCTOR,
    ROLE_CODES.NURSE,
    ROLE_CODES.PATIENT
  ].includes(req.user!.roleCode as never);

  const appointmentId = visit.appointmentId
    ? (visit.appointmentId as unknown as { _id: unknown })._id
    : null;

  const [medicalRecords, labRequests, prescriptions, invoices] = await Promise.all([
    isClinical
      ? MedicalRecordModel.find({
          $or: [
            { outpatientVisitId: visit._id },
            ...(appointmentId ? [{ appointmentId }] : [])
          ]
        })
          .sort({ createdAt: -1 })
          .lean()
      : Promise.resolve([]),
    LabRequestModel.find({
      $or: [{ outpatientVisitId: visit._id }]
    })
      .populate('testId', 'testCode name price')
      .lean(),
    PrescriptionModel.find({ outpatientVisitId: visit._id }).lean(),
    InvoiceModel.find({
      $or: [
        { outpatientVisitId: visit._id },
        ...(appointmentId ? [{ appointmentId }] : [])
      ]
    }).lean()
  ]);

  const labReqIds = labRequests.map((l) => l._id);
  const labResults = isClinical
    ? await LabResultModel.find({ labRequestId: { $in: labReqIds } }).lean()
    : [];
  const resMap = new Map(labResults.map((r) => [String(r.labRequestId), r]));

  const invIds = invoices.map((i) => i._id);
  const [invoiceItems, payments] = await Promise.all([
    InvoiceItemModel.find({ invoiceId: { $in: invIds } }).lean(),
    PaymentModel.find({ invoiceId: { $in: invIds } }).sort({ paymentDate: -1 }).lean()
  ]);

  return {
    visit,
    medicalRecords,
    labRequests: labRequests.map((l) => ({
      ...l,
      result: resMap.get(String(l._id)) ?? null
    })),
    prescriptions,
    invoices: invoices.map((inv) => ({
      ...inv,
      items: invoiceItems.filter((it) => String(it.invoiceId) === String(inv._id)),
      payments: payments.filter((p) => String(p.invoiceId) === String(inv._id))
    }))
  };
}

// --- Wards & Beds ---

export async function listWards() {
  const wards = await WardModel.find().populate('departmentId', 'name code').sort({ name: 1 }).lean();
  const bedStats = await BedModel.aggregate([
    { $match: { isActive: true } },
    {
      $group: {
        _id: { wardId: '$wardId', status: '$status' },
        count: { $sum: 1 }
      }
    }
  ]);

  const statMap = new Map<string, { total: number; available: number; occupied: number }>();
  for (const row of bedStats) {
    const wid = String(row._id.wardId);
    const entry = statMap.get(wid) || { total: 0, available: 0, occupied: 0 };
    entry.total += row.count as number;
    if (row._id.status === 'Available') entry.available += row.count as number;
    if (row._id.status === 'Occupied') entry.occupied += row.count as number;
    statMap.set(wid, entry);
  }

  return wards.map((w) => ({
    ...w,
    bedSummary: statMap.get(String(w._id)) || { total: 0, available: 0, occupied: 0 }
  }));
}

export async function createWard(
  input: {
    code: string;
    name: string;
    type: string;
    departmentId: string;
    floor?: string;
    dailyRate: number;
  },
  req: Request
) {
  const created = await WardModel.create({
    ...input,
    code: input.code.trim().toUpperCase(),
    name: input.name.trim()
  });
  await recordAuditLog({
    req,
    action: 'WARD_CREATED',
    resourceType: 'Ward',
    resourceId: String(created._id),
    metadata: { code: created.code }
  });
  return created.toObject();
}

export async function listBeds(query: Record<string, unknown>) {
  const filter: Record<string, unknown> = { isActive: true };
  if (typeof query.wardId === 'string' && query.wardId) filter.wardId = query.wardId;
  if (typeof query.status === 'string' && query.status) filter.status = query.status;

  return BedModel.find(filter)
    .populate('wardId', 'name code type dailyRate')
    .populate({
      path: 'currentAdmissionId',
      select: 'admissionNumber patientId admissionDate',
      populate: { path: 'patientId', select: 'patientId firstName lastName' }
    })
    .sort({ bedNumber: 1 })
    .lean();
}

export async function createBed(
  input: { wardId: string; bedNumber: string; status?: 'Available' | 'Maintenance' | 'Reserved' },
  req: Request
) {
  const ward = await WardModel.findById(input.wardId).lean();
  if (!ward) throw new NotFoundError('Ward not found');

  const created = await BedModel.create({
    wardId: ward._id,
    bedNumber: input.bedNumber.trim().toUpperCase(),
    status: input.status || 'Available'
  });

  await recordAuditLog({
    req,
    action: 'BED_CREATED',
    resourceType: 'Bed',
    resourceId: String(created._id),
    metadata: { wardCode: ward.code, bedNumber: created.bedNumber }
  });

  return created.toObject();
}

// --- Inpatient Admissions (Atomic Bed Exclusivity) ---

export async function listAdmissions(query: Record<string, unknown>, req: Request) {
  const { page, limit, skip, sort } = parsePagination(
    query,
    ['admissionDate', 'createdAt', 'status'],
    'admissionDate',
    'desc'
  );

  const filter: Record<string, unknown> = {};
  if (req.user?.roleCode === ROLE_CODES.DOCTOR && req.user.doctorId) {
    filter.admittingDoctorId = req.user.doctorId;
  }
  if (typeof query.status === 'string' && query.status) filter.status = query.status;
  if (typeof query.wardId === 'string' && query.wardId) filter.wardId = query.wardId;
  if (typeof query.patientId === 'string' && query.patientId) filter.patientId = query.patientId;

  const [items, totalItems] = await Promise.all([
    AdmissionModel.find(filter)
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .populate('patientId', 'patientId firstName lastName gender contactNumber')
      .populate({
        path: 'admittingDoctorId',
        populate: { path: 'userId', select: 'firstName lastName' }
      })
      .populate('wardId', 'name code type dailyRate')
      .populate('bedId', 'bedNumber status')
      .populate('assignedNurseIds', 'firstName lastName')
      .lean(),
    AdmissionModel.countDocuments(filter)
  ]);

  return { items, pagination: buildPaginationMeta(page, limit, totalItems) };
}

export async function admitPatient(
  input: {
    patientId: string;
    admittingDoctorId: string;
    assignedNurseIds?: string[];
    wardId: string;
    bedId: string;
    expectedDischargeDate?: string;
    admissionReason: string;
  },
  req: Request
) {
  return runInTransaction(async (session) => {
    const [patient, doctor, ward, bed] = await Promise.all([
      PatientModel.findOne({ _id: input.patientId, isDeleted: false }).session(session).lean(),
      DoctorModel.findById(input.admittingDoctorId).session(session).lean(),
      WardModel.findById(input.wardId).session(session).lean(),
      BedModel.findById(input.bedId).session(session)
    ]);

    if (!patient) throw new NotFoundError('Patient not found');
    if (!doctor || !doctor.isActive) throw new NotFoundError('Active admitting doctor not found');
    if (!ward || !ward.isActive) throw new NotFoundError('Active ward not found');
    if (!bed || !bed.isActive) throw new NotFoundError('Bed not found');
    if (String(bed.wardId) !== String(ward._id)) {
      throw new BadRequestError('Selected bed does not belong to the specified ward');
    }

    if (bed.status !== 'Available' || bed.currentAdmissionId) {
      throw new ConflictError(
        `Bed ${bed.bedNumber} is currently ${bed.status} and cannot be allocated`,
        ERROR_CODES.BED_OCCUPIED
      );
    }

    const existingPatientAdmission = await AdmissionModel.findOne({
      patientId: patient._id,
      status: 'Admitted'
    })
      .session(session)
      .lean();
    if (existingPatientAdmission) {
      throw new ConflictError('Patient already has an active inpatient admission');
    }

    const admissionNumber = await generateSequentialId('ADM', 6, true, session);

    const [created] = await AdmissionModel.create(
      [
        {
          admissionNumber,
          patientId: patient._id,
          admittingDoctorId: doctor._id,
          assignedNurseIds: input.assignedNurseIds ?? [],
          departmentId: ward.departmentId,
          wardId: ward._id,
          bedId: bed._id,
          admissionDate: new Date(),
          expectedDischargeDate: input.expectedDischargeDate
            ? new Date(input.expectedDischargeDate)
            : null,
          admissionReason: input.admissionReason.trim(),
          status: 'Admitted',
          dailyRateSnapshot: ward.dailyRate,
          admittedBy: req.user!.userId
        }
      ],
      session ? { session } : undefined
    );

    bed.status = 'Occupied';
    bed.currentAdmissionId = created._id as never;
    await bed.save(session ? { session } : undefined);

    await recordAuditLog({
      req,
      action: 'PATIENT_ADMITTED',
      resourceType: 'Admission',
      resourceId: String(created._id),
      metadata: { admissionNumber, wardCode: ward.code, bedNumber: bed.bedNumber }
    });

    return AdmissionModel.findById(created._id)
      .session(session)
      .populate('patientId', 'patientId firstName lastName')
      .populate('wardId', 'name code type')
      .populate('bedId', 'bedNumber status')
      .lean();
  });
}

export async function transferAdmissionBed(
  admissionId: string,
  input: { targetBedId: string; reason: string },
  req: Request
) {
  return runInTransaction(async (session) => {
    const admission = await AdmissionModel.findById(admissionId).session(session);
    if (!admission) throw new NotFoundError('Admission not found');
    if (admission.status !== 'Admitted') {
      throw new BadRequestError('Only active admissions can transfer beds');
    }

    const [oldBed, newBed] = await Promise.all([
      BedModel.findById(admission.bedId).session(session),
      BedModel.findById(input.targetBedId).session(session)
    ]);

    if (!newBed || !newBed.isActive) throw new NotFoundError('Target bed not found');
    if (newBed.status !== 'Available' || newBed.currentAdmissionId) {
      throw new ConflictError(
        `Target bed ${newBed.bedNumber} is not available`,
        ERROR_CODES.BED_OCCUPIED
      );
    }

    if (oldBed) {
      oldBed.status = 'Available';
      oldBed.currentAdmissionId = null;
      await oldBed.save(session ? { session } : undefined);
    }

    newBed.status = 'Occupied';
    newBed.currentAdmissionId = admission._id as never;
    await newBed.save(session ? { session } : undefined);

    const newWard = await WardModel.findById(newBed.wardId).session(session).lean();

    admission.transferHistory.push({
      fromBedId: admission.bedId,
      toBedId: newBed._id as never,
      transferredAt: new Date(),
      transferredBy: req.user!.userId as never,
      reason: input.reason.trim()
    });
    admission.bedId = newBed._id as never;
    admission.wardId = newBed.wardId;
    if (newWard) admission.dailyRateSnapshot = newWard.dailyRate;

    await admission.save(session ? { session } : undefined);

    await recordAuditLog({
      req,
      action: 'BED_TRANSFERRED',
      resourceType: 'Admission',
      resourceId: admissionId,
      metadata: { targetBedNumber: newBed.bedNumber }
    });

    return admission.toObject();
  });
}

export async function dischargePatient(
  admissionId: string,
  input: { dischargeSummary: string },
  req: Request
) {
  return runInTransaction(async (session) => {
    const admission = await AdmissionModel.findById(admissionId).session(session);
    if (!admission) throw new NotFoundError('Admission not found');
    if (admission.status !== 'Admitted') {
      throw new BadRequestError('Patient is already discharged or admission is inactive');
    }

    admission.status = 'Discharged';
    admission.dischargeDate = new Date();
    admission.dischargeSummary = input.dischargeSummary.trim();
    admission.dischargedBy = req.user!.userId as never;
    await admission.save(session ? { session } : undefined);

    await BedModel.updateOne(
      { _id: admission.bedId },
      { $set: { status: 'Available', currentAdmissionId: null } },
      session ? { session } : undefined
    );

    await recordAuditLog({
      req,
      action: 'PATIENT_DISCHARGED',
      resourceType: 'Admission',
      resourceId: admissionId,
      metadata: { admissionNumber: admission.admissionNumber }
    });

    return admission.toObject();
  });
}
