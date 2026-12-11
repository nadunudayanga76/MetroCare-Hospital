import { Request } from 'express';
import { ROLE_CODES } from '../constants/roles';
import { AppointmentModel } from '../models/Appointment.model';
import { DepartmentModel } from '../models/Department.model';
import { DoctorModel, IAvailabilitySlot } from '../models/Doctor.model';
import { UserModel } from '../models/User.model';
import { BadRequestError, ConflictError, ForbiddenError, NotFoundError } from '../utils/AppError';
import { buildPaginationMeta } from '../utils/apiResponse';
import { generateSequentialId } from '../utils/idGenerator';
import { escapeRegex, parsePagination } from '../utils/pagination';
import { recordAuditLog } from './audit.service';

export async function listDoctors(query: Record<string, unknown>) {
  const { page, limit, skip, sort, search } = parsePagination(
    query,
    ['createdAt', 'specialization', 'consultationFee', 'experienceYears'],
    'createdAt',
    'desc'
  );

  const filter: Record<string, unknown> = {};
  if (typeof query.departmentId === 'string' && query.departmentId) {
    filter.departmentId = query.departmentId;
  }
  if (query.isActive === 'true') filter.isActive = true;
  else if (query.isActive === 'false') filter.isActive = false;

  if (search) {
    const safe = escapeRegex(search);
    const matchedUsers = await UserModel.find({
      $or: [
        { firstName: { $regex: safe, $options: 'i' } },
        { lastName: { $regex: safe, $options: 'i' } },
        { email: { $regex: safe, $options: 'i' } }
      ]
    })
      .select('_id')
      .lean();
    const userIds = matchedUsers.map((u) => u._id);

    filter.$or = [
      { doctorCode: { $regex: safe, $options: 'i' } },
      { specialization: { $regex: safe, $options: 'i' } },
      { licenseNumber: { $regex: safe, $options: 'i' } },
      ...(userIds.length > 0 ? [{ userId: { $in: userIds } }] : [])
    ];
  }

  const [items, totalItems] = await Promise.all([
    DoctorModel.find(filter)
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .populate('userId', 'firstName lastName email phone username isActive')
      .populate('departmentId', 'name code')
      .lean(),
    DoctorModel.countDocuments(filter)
  ]);

  return {
    items,
    pagination: buildPaginationMeta(page, limit, totalItems)
  };
}

export async function getDoctorById(id: string) {
  const doctor = await DoctorModel.findById(id)
    .populate('userId', 'firstName lastName email phone username isActive')
    .populate('departmentId', 'name code location')
    .lean();

  if (!doctor) throw new NotFoundError('Doctor profile not found');
  return doctor;
}

export async function createDoctor(
  input: {
    userId: string;
    departmentId: string;
    licenseNumber: string;
    specialization: string;
    qualifications?: string[];
    experienceYears?: number;
    consultationFee: number;
    bio?: string;
    availabilitySchedule?: IAvailabilitySlot[];
  },
  req: Request
) {
  const [user, dept, existingForUser] = await Promise.all([
    UserModel.findById(input.userId).populate('roleId', 'code').lean(),
    DepartmentModel.findById(input.departmentId).lean(),
    DoctorModel.findOne({ userId: input.userId }).lean()
  ]);

  if (!user) throw new NotFoundError('Referenced user account not found');
  const roleCode = (user.roleId as unknown as { code: string })?.code;
  if (roleCode !== ROLE_CODES.DOCTOR) {
    throw new BadRequestError('Doctor profiles can only be linked to users with the Doctor role');
  }
  if (!dept) throw new NotFoundError('Department not found');
  if (existingForUser) throw new ConflictError('A doctor profile already exists for this user');

  const doctorCode = await generateSequentialId('DOC', 4, false);

  const created = await DoctorModel.create({
    doctorCode,
    userId: input.userId,
    departmentId: input.departmentId,
    licenseNumber: input.licenseNumber.trim(),
    specialization: input.specialization.trim(),
    qualifications: input.qualifications ?? [],
    experienceYears: input.experienceYears ?? 0,
    consultationFee: input.consultationFee,
    bio: input.bio,
    ...(input.availabilitySchedule ? { availabilitySchedule: input.availabilitySchedule } : {})
  });

  await UserModel.updateOne({ _id: input.userId }, { $set: { departmentId: input.departmentId } });

  await recordAuditLog({
    req,
    action: 'DOCTOR_CREATED',
    resourceType: 'Doctor',
    resourceId: String(created._id),
    metadata: { doctorCode, specialization: created.specialization }
  });

  return getDoctorById(String(created._id));
}

export async function updateDoctor(
  id: string,
  input: {
    departmentId?: string;
    licenseNumber?: string;
    specialization?: string;
    qualifications?: string[];
    experienceYears?: number;
    consultationFee?: number;
    bio?: string;
    isActive?: boolean;
  },
  req: Request
) {
  const updated = await DoctorModel.findByIdAndUpdate(
    id,
    { $set: input },
    { new: true, runValidators: true }
  );
  if (!updated) throw new NotFoundError('Doctor profile not found');

  if (input.departmentId) {
    await UserModel.updateOne(
      { _id: updated.userId },
      { $set: { departmentId: input.departmentId } }
    );
  }

  await recordAuditLog({
    req,
    action: 'DOCTOR_UPDATED',
    resourceType: 'Doctor',
    resourceId: id,
    metadata: { updatedFields: Object.keys(input) }
  });

  return getDoctorById(id);
}

export async function updateDoctorSchedule(
  id: string,
  input: {
    availabilitySchedule: IAvailabilitySlot[];
    unavailableDates?: Array<{ date: string; reason?: string }>;
  },
  req: Request
) {
  const doctor = await DoctorModel.findById(id);
  if (!doctor) throw new NotFoundError('Doctor profile not found');

  // Object-level check: Doctors can only manage their own schedule
  if (req.user?.roleCode === ROLE_CODES.DOCTOR && req.user.doctorId !== String(doctor._id)) {
    throw new ForbiddenError('Doctors can only update their own schedule');
  }

  doctor.availabilitySchedule = input.availabilitySchedule;
  if (input.unavailableDates) {
    doctor.unavailableDates = input.unavailableDates.map((d) => ({
      date: new Date(d.date),
      reason: d.reason
    }));
  }

  await doctor.save();

  await recordAuditLog({
    req,
    action: 'DOCTOR_SCHEDULE_UPDATED',
    resourceType: 'Doctor',
    resourceId: id
  });

  return getDoctorById(id);
}

export async function getAvailableSlotsForDate(doctorId: string, dateStr: string) {
  const doctor = await DoctorModel.findById(doctorId).lean();
  if (!doctor || !doctor.isActive) {
    throw new NotFoundError('Active doctor not found');
  }

  const targetDate = new Date(`${dateStr}T00:00:00.000Z`);
  if (Number.isNaN(targetDate.getTime())) {
    throw new BadRequestError('Invalid date format. Expected YYYY-MM-DD');
  }

  // Check explicit unavailable dates
  const isBlockedDate = doctor.unavailableDates.some(
    (d) => new Date(d.date).toISOString().slice(0, 10) === dateStr
  );
  if (isBlockedDate) {
    return { date: dateStr, slots: [], reason: 'Doctor is unavailable on this date' };
  }

  const dayOfWeek = targetDate.getUTCDay();
  const daySchedule = doctor.availabilitySchedule.find(
    (s) => s.dayOfWeek === dayOfWeek && s.isAvailable
  );
  if (!daySchedule) {
    return { date: dateStr, slots: [], reason: 'Doctor has no scheduled hours on this day' };
  }

  const [startH, startM] = daySchedule.startTime.split(':').map(Number);
  const [endH, endM] = daySchedule.endTime.split(':').map(Number);
  const slotMs = (daySchedule.slotDurationMinutes || 30) * 60 * 1000;

  const dayStart = new Date(
    Date.UTC(
      targetDate.getUTCFullYear(),
      targetDate.getUTCMonth(),
      targetDate.getUTCDate(),
      startH,
      startM
    )
  );
  const dayEnd = new Date(
    Date.UTC(
      targetDate.getUTCFullYear(),
      targetDate.getUTCMonth(),
      targetDate.getUTCDate(),
      endH,
      endM
    )
  );

  const existingBookings = await AppointmentModel.find({
    doctorId: doctor._id,
    status: { $nin: ['Cancelled', 'No Show'] },
    scheduledStart: { $lt: dayEnd },
    scheduledEnd: { $gt: dayStart }
  })
    .select('scheduledStart scheduledEnd')
    .lean();

  const slots: Array<{ start: string; end: string; available: boolean }> = [];
  for (let t = dayStart.getTime(); t + slotMs <= dayEnd.getTime(); t += slotMs) {
    const slotStart = new Date(t);
    const slotEnd = new Date(t + slotMs);
    const overlaps = existingBookings.some(
      (b) => b.scheduledStart.getTime() < slotEnd.getTime() && b.scheduledEnd.getTime() > slotStart.getTime()
    );
    slots.push({
      start: slotStart.toISOString(),
      end: slotEnd.toISOString(),
      available: !overlaps
    });
  }

  return { date: dateStr, slots };
}
