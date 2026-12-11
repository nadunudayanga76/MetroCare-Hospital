import { Request } from 'express';
import { ROLE_CODES } from '../constants/roles';
import { LabRequestStatus } from '../constants/statuses';
import { DoctorModel } from '../models/Doctor.model';
import { LabRequestModel } from '../models/LabRequest.model';
import { LabResultModel } from '../models/LabResult.model';
import { LaboratoryTestModel } from '../models/LaboratoryTest.model';
import { MedicalRecordModel } from '../models/MedicalRecord.model';
import { PatientModel } from '../models/Patient.model';
import { BadRequestError, ConflictError, ForbiddenError, NotFoundError } from '../utils/AppError';
import { buildPaginationMeta } from '../utils/apiResponse';
import { generateSequentialId } from '../utils/idGenerator';
import { escapeRegex, parsePagination } from '../utils/pagination';
import { recordAuditLog } from './audit.service';
import { createNotification } from './notification.service';

// --- Lab Test Catalog ---

export async function listLabTests(query: Record<string, unknown>) {
  const { page, limit, skip, search } = parsePagination(query, ['name', 'testCode', 'price'], 'name', 'asc');
  const filter: Record<string, unknown> = {};
  if (query.isActive === 'true') filter.isActive = true;
  if (typeof query.category === 'string' && query.category) filter.category = query.category;
  if (search) {
    const safe = escapeRegex(search);
    filter.$or = [
      { testCode: { $regex: safe, $options: 'i' } },
      { name: { $regex: safe, $options: 'i' } },
      { category: { $regex: safe, $options: 'i' } }
    ];
  }

  const [items, totalItems] = await Promise.all([
    LaboratoryTestModel.find(filter).sort({ name: 1 }).skip(skip).limit(limit).lean(),
    LaboratoryTestModel.countDocuments(filter)
  ]);

  return { items, pagination: buildPaginationMeta(page, limit, totalItems) };
}

export async function createLabTest(
  input: {
    testCode: string;
    name: string;
    category: string;
    specimenType: string;
    price: number;
    turnaroundHours?: number;
    referenceParameters?: Array<{
      parameterName: string;
      unit?: string;
      normalRangeMin?: number;
      normalRangeMax?: number;
      normalText?: string;
    }>;
  },
  req: Request
) {
  const testCode = input.testCode.trim().toUpperCase();
  const exists = await LaboratoryTestModel.findOne({ testCode }).lean();
  if (exists) throw new ConflictError(`Lab test code '${testCode}' already exists`);

  const created = await LaboratoryTestModel.create({
    ...input,
    testCode
  });

  await recordAuditLog({
    req,
    action: 'LAB_TEST_CREATED',
    resourceType: 'LaboratoryTest',
    resourceId: String(created._id),
    metadata: { testCode, price: created.price }
  });

  return created.toObject();
}

export async function updateLabTest(id: string, input: Record<string, unknown>, req: Request) {
  const updated = await LaboratoryTestModel.findByIdAndUpdate(
    id,
    { $set: input },
    { new: true, runValidators: true }
  ).lean();
  if (!updated) throw new NotFoundError('Laboratory test not found');

  await recordAuditLog({
    req,
    action: 'LAB_TEST_UPDATED',
    resourceType: 'LaboratoryTest',
    resourceId: id
  });
  return updated;
}

// --- Lab Requests & Results Workflow ---

export async function listLabRequests(query: Record<string, unknown>, req: Request) {
  const { page, limit, skip } = parsePagination(query, ['createdAt', 'priority'], 'createdAt', 'desc');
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
  if (typeof query.priority === 'string' && query.priority) filter.priority = query.priority;

  const [requests, totalItems] = await Promise.all([
    LabRequestModel.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('patientId', 'patientId firstName lastName gender dateOfBirth')
      .populate({
        path: 'doctorId',
        populate: { path: 'userId', select: 'firstName lastName' }
      })
      .populate('testId', 'testCode name category specimenType price referenceParameters')
      .lean(),
    LabRequestModel.countDocuments(filter)
  ]);

  const requestIds = requests.map((r) => r._id);
  const results = await LabResultModel.find({ labRequestId: { $in: requestIds } })
    .populate('enteredBy', 'firstName lastName')
    .populate('verifiedBy', 'firstName lastName')
    .lean();
  const resultMap = new Map(results.map((res) => [String(res.labRequestId), res]));

  const items = requests.map((r) => ({
    ...r,
    result: resultMap.get(String(r._id)) ?? null
  }));

  return { items, pagination: buildPaginationMeta(page, limit, totalItems) };
}

export async function createLabRequest(
  input: {
    patientId: string;
    testId: string;
    medicalRecordId?: string;
    outpatientVisitId?: string;
    admissionId?: string;
    priority?: 'Routine' | 'Urgent' | 'STAT';
    clinicalNotes?: string;
  },
  req: Request
) {
  const doctor = req.user?.doctorId
    ? await DoctorModel.findById(req.user.doctorId).lean()
    : await DoctorModel.findOne({ userId: req.user?.userId }).lean();
  if (!doctor) {
    throw new ForbiddenError('Only registered Doctors may request laboratory tests');
  }

  const [patient, test] = await Promise.all([
    PatientModel.findOne({ _id: input.patientId, isDeleted: false }).lean(),
    LaboratoryTestModel.findOne({ _id: input.testId, isActive: true }).lean()
  ]);

  if (!patient) throw new NotFoundError('Patient not found');
  if (!test) throw new NotFoundError('Active laboratory test not found');

  let resolvedVisitId = input.outpatientVisitId || null;
  if (!resolvedVisitId && input.medicalRecordId) {
    const rec = await MedicalRecordModel.findById(input.medicalRecordId)
      .select('outpatientVisitId')
      .lean();
    if (rec?.outpatientVisitId) resolvedVisitId = String(rec.outpatientVisitId);
  }

  const requestNumber = await generateSequentialId('LAB', 6, true);

  const created = await LabRequestModel.create({
    requestNumber,
    patientId: patient._id,
    doctorId: doctor._id,
    medicalRecordId: input.medicalRecordId || null,
    outpatientVisitId: resolvedVisitId,
    admissionId: input.admissionId || null,
    testId: test._id,
    priceSnapshot: test.price,
    priority: input.priority || 'Routine',
    clinicalNotes: input.clinicalNotes,
    status: 'Requested'
  });

  await recordAuditLog({
    req,
    action: 'LAB_REQUEST_CREATED',
    resourceType: 'LabRequest',
    resourceId: String(created._id),
    metadata: { requestNumber, testCode: test.testCode, priority: created.priority }
  });

  return LabRequestModel.findById(created._id)
    .populate('patientId', 'patientId firstName lastName')
    .populate('testId', 'testCode name price')
    .lean();
}

export async function updateLabRequestStatus(
  id: string,
  input: { status: LabRequestStatus; sampleId?: string; cancellationReason?: string },
  req: Request
) {
  const labReq = await LabRequestModel.findById(id);
  if (!labReq) throw new NotFoundError('Laboratory request not found');

  if (labReq.status === 'Verified' || labReq.status === 'Cancelled') {
    throw new BadRequestError(`Cannot modify lab request in '${labReq.status}' status`);
  }

  if (input.status === 'Sample Collected') {
    labReq.sampleId = input.sampleId?.trim() || (await generateSequentialId('SMP', 6, true));
    labReq.sampleCollectedAt = new Date();
    labReq.sampleCollectedBy = req.user!.userId as never;
    labReq.assignedLabStaffId = req.user!.userId as never;
  } else if (input.status === 'Processing') {
    labReq.assignedLabStaffId = req.user!.userId as never;
  } else if (input.status === 'Cancelled') {
    labReq.cancellationReason = input.cancellationReason || 'Cancelled by laboratory staff';
  }

  labReq.status = input.status;
  await labReq.save();

  await recordAuditLog({
    req,
    action: 'LAB_REQUEST_STATUS_UPDATED',
    resourceType: 'LabRequest',
    resourceId: id,
    metadata: { status: input.status, sampleId: labReq.sampleId }
  });

  return labReq.toObject();
}

export async function enterLabResult(
  labRequestId: string,
  input: {
    parameters: Array<{
      parameterName: string;
      value: string;
      unit?: string;
      referenceRange?: string;
      flag?: 'Normal' | 'Low' | 'High' | 'Critical';
    }>;
    interpretation?: string;
    remarks?: string;
  },
  req: Request
) {
  const labReq = await LabRequestModel.findById(labRequestId);
  if (!labReq) throw new NotFoundError('Laboratory request not found');
  if (labReq.status === 'Cancelled' || labReq.status === 'Verified') {
    throw new BadRequestError(`Cannot enter results for a '${labReq.status}' lab request`);
  }

  const result = await LabResultModel.findOneAndUpdate(
    { labRequestId: labReq._id },
    {
      $set: {
        patientId: labReq.patientId,
        parameters: input.parameters.map((p) => ({
          ...p,
          flag: p.flag || 'Normal'
        })),
        interpretation: input.interpretation,
        remarks: input.remarks,
        enteredBy: req.user!.userId,
        enteredAt: new Date(),
        isVerified: false
      }
    },
    { upsert: true, new: true, runValidators: true }
  );

  labReq.status = 'Completed';
  await labReq.save();

  await recordAuditLog({
    req,
    action: 'LAB_RESULT_ENTERED',
    resourceType: 'LabResult',
    resourceId: String(result._id),
    metadata: { requestNumber: labReq.requestNumber }
  });

  return result.toObject();
}

export async function verifyLabResult(labRequestId: string, req: Request) {
  const labReq = await LabRequestModel.findById(labRequestId)
    .populate('doctorId', 'userId')
    .populate('patientId', 'patientId firstName lastName')
    .populate('testId', 'name testCode');

  if (!labReq) throw new NotFoundError('Laboratory request not found');

  const result = await LabResultModel.findOne({ labRequestId: labReq._id });
  if (!result) {
    throw new BadRequestError('Results must be entered before verification');
  }

  result.isVerified = true;
  result.verifiedBy = req.user!.userId as never;
  result.verifiedAt = new Date();
  await result.save();

  labReq.status = 'Verified';
  await labReq.save();

  // Notify ordering doctor that verified lab result is ready
  const doctorUserId = (labReq.doctorId as unknown as { userId?: unknown })?.userId;
  const patientInfo = labReq.patientId as unknown as {
    patientId: string;
    firstName: string;
    lastName: string;
  };
  const testInfo = labReq.testId as unknown as { name: string; testCode: string };

  if (doctorUserId) {
    await createNotification({
      recipientUserId: String(doctorUserId),
      type: 'LAB_RESULT_READY',
      title: `Lab Result Verified: ${testInfo.name}`,
      message: `Verified results for ${patientInfo.firstName} ${patientInfo.lastName} (${patientInfo.patientId}) — Request ${labReq.requestNumber} are ready for review.`,
      resourceType: 'LabRequest',
      resourceId: String(labReq._id)
    });
  }

  await recordAuditLog({
    req,
    action: 'LAB_RESULT_VERIFIED',
    resourceType: 'LabResult',
    resourceId: String(result._id),
    metadata: { requestNumber: labReq.requestNumber }
  });

  return { labRequest: labReq.toObject(), result: result.toObject() };
}

export async function getLabReport(labRequestId: string) {
  const labReq = await LabRequestModel.findById(labRequestId)
    .populate('patientId', 'patientId firstName lastName gender dateOfBirth bloodGroup')
    .populate({
      path: 'doctorId',
      populate: { path: 'userId', select: 'firstName lastName' }
    })
    .populate('testId', 'testCode name category specimenType')
    .populate('sampleCollectedBy', 'firstName lastName')
    .lean();

  if (!labReq) throw new NotFoundError('Laboratory request not found');

  const result = await LabResultModel.findOne({ labRequestId: labReq._id })
    .populate('enteredBy', 'firstName lastName')
    .populate('verifiedBy', 'firstName lastName')
    .lean();

  return {
    request: labReq,
    result
  };
}
