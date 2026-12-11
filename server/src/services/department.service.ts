import { Request } from 'express';
import { AdmissionModel } from '../models/Admission.model';
import { AppointmentModel } from '../models/Appointment.model';
import { DepartmentModel } from '../models/Department.model';
import { DoctorModel } from '../models/Doctor.model';
import { ConflictError, NotFoundError } from '../utils/AppError';
import { buildPaginationMeta } from '../utils/apiResponse';
import { escapeRegex, parsePagination } from '../utils/pagination';
import { recordAuditLog } from './audit.service';

export async function listDepartments(query: Record<string, unknown>) {
  const { page, limit, skip, sort, search } = parsePagination(
    query,
    ['name', 'code', 'createdAt'],
    'name',
    'asc'
  );

  const filter: Record<string, unknown> = {};
  if (query.isActive === 'true') filter.isActive = true;
  else if (query.isActive === 'false') filter.isActive = false;

  if (search) {
    const safe = escapeRegex(search);
    filter.$or = [
      { name: { $regex: safe, $options: 'i' } },
      { code: { $regex: safe, $options: 'i' } },
      { location: { $regex: safe, $options: 'i' } }
    ];
  }

  const [departments, totalItems] = await Promise.all([
    DepartmentModel.find(filter)
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .populate({
        path: 'headDoctorId',
        populate: { path: 'userId', select: 'firstName lastName email' }
      })
      .lean(),
    DepartmentModel.countDocuments(filter)
  ]);

  const deptIds = departments.map((d) => d._id);
  const doctorCounts = await DoctorModel.aggregate([
    { $match: { departmentId: { $in: deptIds }, isActive: true } },
    { $group: { _id: '$departmentId', count: { $sum: 1 } } }
  ]);
  const countMap = new Map(doctorCounts.map((c) => [String(c._id), c.count as number]));

  const enriched = departments.map((d) => ({
    ...d,
    activeDoctorCount: countMap.get(String(d._id)) ?? 0
  }));

  return {
    items: enriched,
    pagination: buildPaginationMeta(page, limit, totalItems)
  };
}

export async function getDepartmentById(id: string) {
  const dept = await DepartmentModel.findById(id)
    .populate({
      path: 'headDoctorId',
      populate: { path: 'userId', select: 'firstName lastName email' }
    })
    .lean();

  if (!dept) throw new NotFoundError('Department not found');

  const [doctors, activeAdmissions, totalAppointments] = await Promise.all([
    DoctorModel.find({ departmentId: dept._id })
      .populate('userId', 'firstName lastName email phone')
      .lean(),
    AdmissionModel.countDocuments({ departmentId: dept._id, status: 'Admitted' }),
    AppointmentModel.countDocuments({ departmentId: dept._id })
  ]);

  return {
    ...dept,
    doctors,
    stats: {
      doctorCount: doctors.length,
      activeAdmissions,
      totalAppointments
    }
  };
}

export async function createDepartment(
  input: {
    code: string;
    name: string;
    description?: string;
    headDoctorId?: string | null;
    location?: string;
    contactExtension?: string;
  },
  req: Request
) {
  const code = input.code.trim().toUpperCase();
  const existing = await DepartmentModel.findOne({
    $or: [{ code }, { name: { $regex: `^${escapeRegex(input.name.trim())}$`, $options: 'i' } }]
  }).lean();
  if (existing) {
    throw new ConflictError('A department with this code or name already exists');
  }

  const created = await DepartmentModel.create({
    ...input,
    code,
    name: input.name.trim(),
    headDoctorId: input.headDoctorId || null
  });

  await recordAuditLog({
    req,
    action: 'DEPARTMENT_CREATED',
    resourceType: 'Department',
    resourceId: String(created._id),
    metadata: { code: created.code, name: created.name }
  });

  return created.toObject();
}

export async function updateDepartment(
  id: string,
  input: {
    name?: string;
    description?: string;
    headDoctorId?: string | null;
    location?: string;
    contactExtension?: string;
    isActive?: boolean;
  },
  req: Request
) {
  const updated = await DepartmentModel.findByIdAndUpdate(
    id,
    { $set: input },
    { new: true, runValidators: true }
  ).lean();

  if (!updated) throw new NotFoundError('Department not found');

  await recordAuditLog({
    req,
    action: 'DEPARTMENT_UPDATED',
    resourceType: 'Department',
    resourceId: id,
    metadata: { updatedFields: Object.keys(input) }
  });

  return updated;
}
