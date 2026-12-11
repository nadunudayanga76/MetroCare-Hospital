import { Request } from 'express';
import { ROLE_CODES } from '../constants/roles';
import { AttendanceModel } from '../models/Attendance.model';
import { EmployeeModel } from '../models/Employee.model';
import { LeaveRecordModel } from '../models/LeaveRecord.model';
import { BadRequestError, ConflictError, ForbiddenError, NotFoundError } from '../utils/AppError';
import { buildPaginationMeta } from '../utils/apiResponse';
import { generateSequentialId } from '../utils/idGenerator';
import { escapeRegex, parsePagination } from '../utils/pagination';
import { recordAuditLog } from './audit.service';
import { createNotification } from './notification.service';

function normalizeUtcMidnight(dateStr: string): Date {
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) throw new BadRequestError('Invalid date');
  return new Date(Date.UTC(parsed.getUTCFullYear(), parsed.getUTCMonth(), parsed.getUTCDate()));
}

// --- Employees ---

export async function listEmployees(query: Record<string, unknown>) {
  const { page, limit, skip, sort, search } = parsePagination(
    query,
    ['firstName', 'hireDate', 'createdAt', 'jobTitle'],
    'createdAt',
    'desc'
  );

  const filter: Record<string, unknown> = {};
  if (typeof query.departmentId === 'string' && query.departmentId) {
    filter.departmentId = query.departmentId;
  }
  if (typeof query.status === 'string' && query.status) {
    filter.status = query.status;
  }
  if (search) {
    const safe = escapeRegex(search);
    filter.$or = [
      { employeeCode: { $regex: safe, $options: 'i' } },
      { firstName: { $regex: safe, $options: 'i' } },
      { lastName: { $regex: safe, $options: 'i' } },
      { email: { $regex: safe, $options: 'i' } },
      { jobTitle: { $regex: safe, $options: 'i' } }
    ];
  }

  const [items, totalItems] = await Promise.all([
    EmployeeModel.find(filter)
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .populate('departmentId', 'name code')
      .populate('userId', 'username email')
      .lean(),
    EmployeeModel.countDocuments(filter)
  ]);

  return { items, pagination: buildPaginationMeta(page, limit, totalItems) };
}

export async function createEmployee(
  input: {
    userId?: string;
    firstName: string;
    lastName: string;
    email: string;
    phone: string;
    departmentId: string;
    jobTitle: string;
    employmentType?: 'Full-Time' | 'Part-Time' | 'Contract' | 'On-Call';
    hireDate: string;
  },
  req: Request
) {
  const employeeCode = await generateSequentialId('EMP', 4, true);

  const created = await EmployeeModel.create({
    employeeCode,
    userId: input.userId || undefined,
    firstName: input.firstName.trim(),
    lastName: input.lastName.trim(),
    email: input.email.trim().toLowerCase(),
    phone: input.phone.trim(),
    departmentId: input.departmentId,
    jobTitle: input.jobTitle.trim(),
    employmentType: input.employmentType || 'Full-Time',
    hireDate: new Date(input.hireDate),
    status: 'Active'
  });

  await recordAuditLog({
    req,
    action: 'EMPLOYEE_CREATED',
    resourceType: 'Employee',
    resourceId: String(created._id),
    metadata: { employeeCode, jobTitle: created.jobTitle }
  });

  return created.toObject();
}

export async function updateEmployee(id: string, input: Record<string, unknown>, req: Request) {
  const updated = await EmployeeModel.findByIdAndUpdate(
    id,
    { $set: input },
    { new: true, runValidators: true }
  ).lean();
  if (!updated) throw new NotFoundError('Employee not found');

  await recordAuditLog({
    req,
    action: 'EMPLOYEE_UPDATED',
    resourceType: 'Employee',
    resourceId: id
  });
  return updated;
}

// --- Attendance ---

export async function listAttendance(query: Record<string, unknown>, req: Request) {
  const { page, limit, skip } = parsePagination(query, ['date'], 'date', 'desc');
  const filter: Record<string, unknown> = {};

  if (req.user?.roleCode !== ROLE_CODES.ADMIN) {
    const ownEmp = await EmployeeModel.findOne({ userId: req.user?.userId }).select('_id').lean();
    if (!ownEmp) return { items: [], pagination: buildPaginationMeta(page, limit, 0) };
    filter.employeeId = ownEmp._id;
  } else if (typeof query.employeeId === 'string' && query.employeeId) {
    filter.employeeId = query.employeeId;
  }

  if (typeof query.status === 'string' && query.status) filter.status = query.status;

  const [items, totalItems] = await Promise.all([
    AttendanceModel.find(filter)
      .sort({ date: -1 })
      .skip(skip)
      .limit(limit)
      .populate('employeeId', 'employeeCode firstName lastName jobTitle')
      .lean(),
    AttendanceModel.countDocuments(filter)
  ]);

  return { items, pagination: buildPaginationMeta(page, limit, totalItems) };
}

export async function recordAttendance(
  input: {
    employeeId: string;
    date: string;
    status: 'Present' | 'Absent' | 'Late' | 'Half Day' | 'On Leave';
    checkInTime?: string;
    checkOutTime?: string;
    notes?: string;
  },
  req: Request
) {
  const emp = await EmployeeModel.findById(input.employeeId).lean();
  if (!emp) throw new NotFoundError('Employee not found');

  const date = normalizeUtcMidnight(input.date);

  const existing = await AttendanceModel.findOne({ employeeId: emp._id, date }).lean();
  if (existing) {
    throw new ConflictError('Attendance for this employee on this date has already been recorded');
  }

  const created = await AttendanceModel.create({
    employeeId: emp._id,
    date,
    status: input.status,
    checkInTime: input.checkInTime ? new Date(input.checkInTime) : new Date(),
    checkOutTime: input.checkOutTime ? new Date(input.checkOutTime) : null,
    notes: input.notes,
    recordedBy: req.user!.userId
  });

  return created.toObject();
}

// --- Leave Management ---

export async function listLeaves(query: Record<string, unknown>, req: Request) {
  const { page, limit, skip } = parsePagination(query, ['startDate', 'createdAt'], 'createdAt', 'desc');
  const filter: Record<string, unknown> = {};

  if (req.user?.roleCode !== ROLE_CODES.ADMIN) {
    const ownEmp = await EmployeeModel.findOne({ userId: req.user?.userId }).select('_id').lean();
    if (!ownEmp) return { items: [], pagination: buildPaginationMeta(page, limit, 0) };
    filter.employeeId = ownEmp._id;
  }
  if (typeof query.status === 'string' && query.status) filter.status = query.status;

  const [items, totalItems] = await Promise.all([
    LeaveRecordModel.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('employeeId', 'employeeCode firstName lastName jobTitle')
      .populate('reviewedBy', 'firstName lastName')
      .lean(),
    LeaveRecordModel.countDocuments(filter)
  ]);

  return { items, pagination: buildPaginationMeta(page, limit, totalItems) };
}

export async function requestLeave(
  input: {
    employeeId?: string;
    leaveType: 'Annual' | 'Sick' | 'Emergency' | 'Maternity' | 'Paternity' | 'Unpaid';
    startDate: string;
    endDate: string;
    reason: string;
  },
  req: Request
) {
  let employeeId = input.employeeId;
  if (req.user?.roleCode !== ROLE_CODES.ADMIN || !employeeId) {
    const ownEmp = await EmployeeModel.findOne({ userId: req.user?.userId }).lean();
    if (!ownEmp) {
      throw new BadRequestError('No employee profile linked to your user account');
    }
    employeeId = String(ownEmp._id);
  }

  const start = normalizeUtcMidnight(input.startDate);
  const end = normalizeUtcMidnight(input.endDate);
  if (end.getTime() < start.getTime()) {
    throw new BadRequestError('Leave end date cannot be earlier than start date');
  }

  const overlap = await LeaveRecordModel.findOne({
    employeeId,
    status: { $in: ['Pending', 'Approved'] },
    startDate: { $lte: end },
    endDate: { $gte: start }
  }).lean();
  if (overlap) {
    throw new ConflictError('An overlapping pending or approved leave request already exists');
  }

  const totalDays = Math.floor((end.getTime() - start.getTime()) / 86400_000) + 1;

  const created = await LeaveRecordModel.create({
    employeeId,
    leaveType: input.leaveType,
    startDate: start,
    endDate: end,
    totalDays,
    reason: input.reason.trim(),
    status: 'Pending'
  });

  return created.toObject();
}

export async function reviewLeave(
  id: string,
  input: { status: 'Approved' | 'Rejected'; reviewComment?: string },
  req: Request
) {
  if (req.user?.roleCode !== ROLE_CODES.ADMIN) {
    throw new ForbiddenError('Only Administrators can approve or reject leave requests');
  }

  const leave = await LeaveRecordModel.findById(id).populate('employeeId', 'userId firstName');
  if (!leave) throw new NotFoundError('Leave request not found');
  if (leave.status !== 'Pending') {
    throw new BadRequestError(`Leave request is already '${leave.status}'`);
  }

  leave.status = input.status;
  leave.reviewedBy = req.user.userId as never;
  leave.reviewedAt = new Date();
  leave.reviewComment = input.reviewComment;
  await leave.save();

  const emp = leave.employeeId as unknown as { userId?: unknown };
  if (emp?.userId) {
    await createNotification({
      recipientUserId: String(emp.userId),
      type: 'LEAVE_STATUS',
      title: `Leave Request ${input.status}`,
      message: `Your ${leave.leaveType} leave request (${leave.totalDays} day(s)) was ${input.status.toLowerCase()}.`,
      resourceType: 'LeaveRecord',
      resourceId: String(leave._id)
    });
  }

  await recordAuditLog({
    req,
    action: 'LEAVE_REVIEWED',
    resourceType: 'LeaveRecord',
    resourceId: id,
    metadata: { status: input.status }
  });

  return leave.toObject();
}
