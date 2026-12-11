import { Request } from 'express';
import { ERROR_CODES } from '../constants/errorCodes';
import { ROLE_CODES } from '../constants/roles';
import { AppointmentStatus } from '../constants/statuses';
import { AppointmentModel } from '../models/Appointment.model';
import { DoctorModel } from '../models/Doctor.model';
import { OutpatientVisitModel } from '../models/OutpatientVisit.model';
import { PatientModel } from '../models/Patient.model';
import { appointmentRepository } from '../repositories/appointment.repository';
import { BadRequestError, ConflictError, ForbiddenError, NotFoundError } from '../utils/AppError';
import { buildPaginationMeta } from '../utils/apiResponse';
import { generateSequentialId } from '../utils/idGenerator';
import { parsePagination } from '../utils/pagination';
import { recordAuditLog } from './audit.service';
import { createNotification } from './notification.service';

const ALLOWED_TRANSITIONS: Record<AppointmentStatus, AppointmentStatus[]> = {
  Scheduled: ['Confirmed', 'Checked In', 'Cancelled', 'No Show'],
  Confirmed: ['Checked In', 'In Progress', 'Cancelled', 'No Show'],
  'Checked In': ['In Progress', 'Cancelled', 'No Show'],
  'In Progress': ['Completed', 'Cancelled'],
  Completed: [],
  Cancelled: [],
  'No Show': []
};

async function validateAppointmentAvailability(params: {
  doctorId: string;
  patientId: string;
  scheduledStart: Date;
  scheduledEnd: Date;
  excludeAppointmentId?: string;
}) {
  const { doctorId, patientId, scheduledStart, scheduledEnd, excludeAppointmentId } = params;

  if (scheduledEnd.getTime() <= scheduledStart.getTime()) {
    throw new BadRequestError('Appointment end time must be after start time');
  }

  const doctor = await DoctorModel.findById(doctorId).lean();
  if (!doctor || !doctor.isActive) {
    throw new NotFoundError('Selected doctor is not active or does not exist');
  }

  const dateStr = scheduledStart.toISOString().slice(0, 10);
  const blocked = doctor.unavailableDates.some(
    (d) => new Date(d.date).toISOString().slice(0, 10) === dateStr
  );
  if (blocked) {
    throw new ConflictError('Doctor is marked unavailable on this date', ERROR_CODES.SLOT_CONFLICT);
  }

  // Validate against doctor's weekly working hours if schedule is defined
  if (doctor.availabilitySchedule.length > 0) {
    const dow = scheduledStart.getUTCDay();
    const sched = doctor.availabilitySchedule.find((s) => s.dayOfWeek === dow && s.isAvailable);
    if (!sched) {
      throw new ConflictError(
        'Doctor is not scheduled to work on the requested day',
        ERROR_CODES.SLOT_CONFLICT
      );
    }
    const [sH, sM] = sched.startTime.split(':').map(Number);
    const [eH, eM] = sched.endTime.split(':').map(Number);
    const reqStartMin = scheduledStart.getUTCHours() * 60 + scheduledStart.getUTCMinutes();
    const reqEndMin = scheduledEnd.getUTCHours() * 60 + scheduledEnd.getUTCMinutes();
    const schedStartMin = sH * 60 + sM;
    const schedEndMin = eH * 60 + eM;

    if (reqStartMin < schedStartMin || reqEndMin > schedEndMin) {
      throw new ConflictError(
        `Requested time falls outside doctor's scheduled hours (${sched.startTime}–${sched.endTime} UTC)`,
        ERROR_CODES.SLOT_CONFLICT
      );
    }
  }

  const { doctorConflict, patientConflict } = await appointmentRepository.findOverlappingBookings({
    doctorId,
    patientId,
    scheduledStart,
    scheduledEnd,
    excludeAppointmentId
  });

  if (doctorConflict) {
    throw new ConflictError(
      'Doctor already has a conflicting appointment during this time slot',
      ERROR_CODES.SLOT_CONFLICT
    );
  }

  if (patientConflict) {
    throw new ConflictError(
      'Patient already has another overlapping appointment during this time slot',
      ERROR_CODES.SLOT_CONFLICT
    );
  }

  return doctor;
}

export async function listAppointments(query: Record<string, unknown>, req: Request) {
  const { page, limit, skip, sort } = parsePagination(
    query,
    ['scheduledStart', 'createdAt', 'status'],
    'scheduledStart',
    'asc'
  );

  const filter: Record<string, unknown> = {};

  // Object-level scoping: Doctors see their own appointments; Patients see ONLY their own
  if (req.user?.roleCode === ROLE_CODES.PATIENT) {
    filter.patientId = req.user.patientId || '000000000000000000000000';
  } else {
    if (req.user?.roleCode === ROLE_CODES.DOCTOR && req.user.doctorId) {
      filter.doctorId = req.user.doctorId;
    } else if (typeof query.doctorId === 'string' && query.doctorId) {
      filter.doctorId = query.doctorId;
    }

    if (typeof query.patientId === 'string' && query.patientId) {
      filter.patientId = query.patientId;
    }
  }
  if (typeof query.departmentId === 'string' && query.departmentId) {
    filter.departmentId = query.departmentId;
  }
  if (typeof query.status === 'string' && query.status) {
    filter.status = query.status;
  }
  if (typeof query.fromDate === 'string' || typeof query.toDate === 'string') {
    const range: Record<string, Date> = {};
    if (typeof query.fromDate === 'string' && query.fromDate) {
      range.$gte = new Date(query.fromDate);
    }
    if (typeof query.toDate === 'string' && query.toDate) {
      range.$lte = new Date(query.toDate);
    }
    if (Object.keys(range).length > 0) {
      filter.scheduledStart = range;
    }
  }

  const [items, totalItems] = await Promise.all([
    AppointmentModel.find(filter)
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .populate('patientId', 'patientId firstName lastName contactNumber')
      .populate({
        path: 'doctorId',
        populate: { path: 'userId', select: 'firstName lastName' }
      })
      .populate('departmentId', 'name code')
      .lean(),
    AppointmentModel.countDocuments(filter)
  ]);

  return {
    items,
    pagination: buildPaginationMeta(page, limit, totalItems)
  };
}

export async function getAppointmentById(id: string, req: Request) {
  const appt = await AppointmentModel.findById(id)
    .populate('patientId', 'patientId firstName lastName contactNumber gender dateOfBirth')
    .populate({
      path: 'doctorId',
      populate: { path: 'userId', select: 'firstName lastName email' }
    })
    .populate('departmentId', 'name code')
    .populate('statusHistory.changedBy', 'firstName lastName')
    .lean();

  if (!appt) throw new NotFoundError('Appointment not found');

  if (
    req.user?.roleCode === ROLE_CODES.DOCTOR &&
    req.user.doctorId &&
    String((appt.doctorId as unknown as { _id: unknown })._id) !== req.user.doctorId
  ) {
    throw new ForbiddenError('Doctors can only view their own appointments');
  }

  if (
    req.user?.roleCode === ROLE_CODES.PATIENT &&
    String((appt.patientId as unknown as { _id: unknown })._id) !== req.user.patientId
  ) {
    throw new ForbiddenError('Patients can only view their own appointments');
  }

  return appt;
}

export async function bookAppointment(
  input: {
    patientId?: string;
    doctorId: string;
    scheduledStart: string;
    scheduledEnd: string;
    visitType?: 'Consultation' | 'Follow-Up' | 'Emergency' | 'Procedure';
    reason: string;
  },
  req: Request
) {
  const effectivePatientId =
    req.user?.roleCode === ROLE_CODES.PATIENT ? req.user.patientId : input.patientId;

  if (!effectivePatientId) {
    throw new BadRequestError('Patient ID is required to book an appointment');
  }

  const patient = await PatientModel.findOne({ _id: effectivePatientId, isDeleted: false }).lean();
  if (!patient) throw new NotFoundError('Patient not found');

  const start = new Date(input.scheduledStart);
  const end = new Date(input.scheduledEnd);

  const doctor = await validateAppointmentAvailability({
    doctorId: input.doctorId,
    patientId: effectivePatientId,
    scheduledStart: start,
    scheduledEnd: end
  });

  const appointmentNumber = await generateSequentialId('APT', 6, true);

  const created = await AppointmentModel.create({
    appointmentNumber,
    patientId: patient._id,
    doctorId: doctor._id,
    departmentId: doctor.departmentId,
    scheduledStart: start,
    scheduledEnd: end,
    visitType: input.visitType || 'Consultation',
    reason: input.reason.trim(),
    status: 'Confirmed',
    statusHistory: [
      {
        status: 'Confirmed',
        changedBy: req.user!.userId,
        changedAt: new Date(),
        note: 'Appointment booked and confirmed'
      }
    ],
    consultationFeeSnapshot: doctor.consultationFee,
    createdBy: req.user!.userId
  });

  await recordAuditLog({
    req,
    action: 'APPOINTMENT_BOOKED',
    resourceType: 'Appointment',
    resourceId: String(created._id),
    metadata: { appointmentNumber, doctorId: String(doctor._id) }
  });

  return getAppointmentById(String(created._id), req);
}

export async function rescheduleAppointment(
  id: string,
  input: { scheduledStart: string; scheduledEnd: string; note?: string },
  req: Request
) {
  const appt = await AppointmentModel.findById(id);
  if (!appt) throw new NotFoundError('Appointment not found');

  if (req.user?.roleCode === ROLE_CODES.PATIENT && String(appt.patientId) !== req.user.patientId) {
    throw new ForbiddenError('Patients can only reschedule their own appointments');
  }

  if (['Completed', 'Cancelled', 'No Show'].includes(appt.status)) {
    throw new BadRequestError(`Cannot reschedule an appointment in '${appt.status}' status`);
  }

  const start = new Date(input.scheduledStart);
  const end = new Date(input.scheduledEnd);

  await validateAppointmentAvailability({
    doctorId: String(appt.doctorId),
    patientId: String(appt.patientId),
    scheduledStart: start,
    scheduledEnd: end,
    excludeAppointmentId: String(appt._id)
  });

  appt.scheduledStart = start;
  appt.scheduledEnd = end;
  appt.status = 'Scheduled';
  appt.statusHistory.push({
    status: 'Scheduled',
    changedBy: req.user!.userId as never,
    changedAt: new Date(),
    note: input.note || 'Appointment rescheduled'
  });
  await appt.save();

  await recordAuditLog({
    req,
    action: 'APPOINTMENT_RESCHEDULED',
    resourceType: 'Appointment',
    resourceId: id
  });

  return getAppointmentById(id, req);
}

export async function updateAppointmentStatus(
  id: string,
  status: AppointmentStatus,
  note: string | undefined,
  req: Request
) {
  const appt = await AppointmentModel.findById(id);
  if (!appt) throw new NotFoundError('Appointment not found');

  if (
    req.user?.roleCode === ROLE_CODES.DOCTOR &&
    req.user.doctorId &&
    String(appt.doctorId) !== req.user.doctorId
  ) {
    throw new ForbiddenError('Doctors can only update status for their own appointments');
  }

  if (appt.status === status) {
    return getAppointmentById(id, req);
  }

  const allowed = ALLOWED_TRANSITIONS[appt.status];
  if (!allowed.includes(status)) {
    throw new BadRequestError(`Cannot transition appointment from '${appt.status}' to '${status}'`);
  }

  appt.status = status;
  appt.statusHistory.push({
    status,
    changedBy: req.user!.userId as never,
    changedAt: new Date(),
    note
  });
  await appt.save();

  // Step 2 Automation: Checking in an appointment automatically creates a linked OutpatientVisit
  // and places the patient in the Doctor's waiting queue.
  let linkedVisit = null;
  if (status === 'Checked In') {
    linkedVisit = await OutpatientVisitModel.findOne({ appointmentId: appt._id }).lean();
    if (!linkedVisit) {
      const visitNumber = await generateSequentialId('OPD', 6, true);
      const createdVisit = await OutpatientVisitModel.create({
        visitNumber,
        patientId: appt.patientId,
        doctorId: appt.doctorId,
        departmentId: appt.departmentId,
        appointmentId: appt._id,
        visitDate: new Date(),
        chiefComplaint: appt.reason,
        status: 'Waiting',
        registeredBy: req.user!.userId
      });
      linkedVisit = createdVisit.toObject();

      const doctorDoc = await DoctorModel.findById(appt.doctorId).select('userId').lean();
      if (doctorDoc?.userId) {
        await createNotification({
          recipientUserId: String(doctorDoc.userId),
          type: 'APPOINTMENT_CONFIRMED',
          title: `Patient Checked In (${visitNumber})`,
          message: `Appointment ${appt.appointmentNumber} has checked in and is now in your consultation waiting queue.`,
          resourceType: 'OutpatientVisit',
          resourceId: String(createdVisit._id)
        });
      }
    }
  } else if (status === 'In Progress') {
    await OutpatientVisitModel.updateOne(
      { appointmentId: appt._id },
      { $set: { status: 'In Consultation' } }
    );
  } else if (status === 'Completed') {
    await OutpatientVisitModel.updateOne(
      { appointmentId: appt._id },
      { $set: { status: 'Completed' } }
    );
  } else if (status === 'Cancelled' || status === 'No Show') {
    await OutpatientVisitModel.updateOne(
      { appointmentId: appt._id },
      { $set: { status: 'Cancelled' } }
    );
  }

  await recordAuditLog({
    req,
    action: 'APPOINTMENT_STATUS_UPDATED',
    resourceType: 'Appointment',
    resourceId: id,
    metadata: { status, ...(linkedVisit ? { visitNumber: linkedVisit.visitNumber } : {}) }
  });

  const detail = await getAppointmentById(id, req);
  return { ...detail, visit: linkedVisit };
}

export async function cancelAppointment(id: string, reason: string, req: Request) {
  const appt = await AppointmentModel.findById(id);
  if (!appt) throw new NotFoundError('Appointment not found');

  if (req.user?.roleCode === ROLE_CODES.PATIENT && String(appt.patientId) !== req.user.patientId) {
    throw new ForbiddenError('Patients can only cancel their own appointments');
  }

  if (['Completed', 'Cancelled'].includes(appt.status)) {
    throw new BadRequestError(`Appointment is already '${appt.status}'`);
  }

  appt.status = 'Cancelled';
  appt.cancellationReason = reason.trim();
  appt.statusHistory.push({
    status: 'Cancelled',
    changedBy: req.user!.userId as never,
    changedAt: new Date(),
    note: reason.trim()
  });
  await appt.save();

  await recordAuditLog({
    req,
    action: 'APPOINTMENT_CANCELLED',
    resourceType: 'Appointment',
    resourceId: id,
    metadata: { reason: appt.cancellationReason }
  });

  return getAppointmentById(id, req);
}
