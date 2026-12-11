import { Router } from 'express';
import { z } from 'zod';
import { PERMISSIONS } from '../constants/permissions';
import { authenticate } from '../middlewares/auth.middleware';
import { authorizePermission } from '../middlewares/rbac.middleware';
import { validateRequest } from '../middlewares/validate.middleware';
import * as staffService from '../services/staff.service';
import { sendSuccess } from '../utils/apiResponse';
import { asyncHandler } from '../utils/asyncHandler';

const objectId = z.string().regex(/^[a-f\d]{24}$/i);

const createEmployeeSchema = z.object({
  body: z.object({
    userId: objectId.optional(),
    firstName: z.string().trim().min(1),
    lastName: z.string().trim().min(1),
    email: z.string().trim().email(),
    phone: z.string().trim().min(5),
    departmentId: objectId,
    jobTitle: z.string().trim().min(2),
    employmentType: z.enum(['Full-Time', 'Part-Time', 'Contract', 'On-Call']).optional(),
    hireDate: z.string().min(4)
  })
});

const recordAttendanceSchema = z.object({
  body: z.object({
    employeeId: objectId,
    date: z.string().min(8),
    status: z.enum(['Present', 'Absent', 'Late', 'Half Day', 'On Leave']),
    notes: z.string().optional()
  })
});

const requestLeaveSchema = z.object({
  body: z.object({
    employeeId: objectId.optional(),
    leaveType: z.enum(['Annual', 'Sick', 'Emergency', 'Maternity', 'Paternity', 'Unpaid']),
    startDate: z.string().min(8),
    endDate: z.string().min(8),
    reason: z.string().trim().min(3)
  })
});

const reviewLeaveSchema = z.object({
  params: z.object({ id: objectId }),
  body: z.object({
    status: z.enum(['Approved', 'Rejected']),
    reviewComment: z.string().optional()
  })
});

export const employeeRouter = Router();
employeeRouter.use(authenticate);
employeeRouter.get(
  '/',
  authorizePermission(PERMISSIONS.EMPLOYEES_READ),
  asyncHandler(async (req, res) => {
    const r = await staffService.listEmployees(req.query as Record<string, unknown>);
    sendSuccess(req, res, r.items, 'Employees retrieved', 200, r.pagination);
  })
);
employeeRouter.post(
  '/',
  authorizePermission(PERMISSIONS.EMPLOYEES_MANAGE),
  validateRequest(createEmployeeSchema),
  asyncHandler(async (req, res) => {
    const created = await staffService.createEmployee(req.body, req);
    sendSuccess(req, res, created, 'Employee registered', 201);
  })
);
employeeRouter.patch(
  '/:id',
  authorizePermission(PERMISSIONS.EMPLOYEES_MANAGE),
  asyncHandler(async (req, res) => {
    const updated = await staffService.updateEmployee(req.params.id, req.body, req);
    sendSuccess(req, res, updated, 'Employee updated');
  })
);

export const attendanceRouter = Router();
attendanceRouter.use(authenticate);
attendanceRouter.get(
  '/',
  authorizePermission(PERMISSIONS.ATTENDANCE_READ),
  asyncHandler(async (req, res) => {
    const r = await staffService.listAttendance(req.query as Record<string, unknown>, req);
    sendSuccess(req, res, r.items, 'Attendance retrieved', 200, r.pagination);
  })
);
attendanceRouter.post(
  '/',
  authorizePermission(PERMISSIONS.ATTENDANCE_MANAGE),
  validateRequest(recordAttendanceSchema),
  asyncHandler(async (req, res) => {
    const created = await staffService.recordAttendance(req.body, req);
    sendSuccess(req, res, created, 'Attendance recorded', 201);
  })
);

export const leaveRouter = Router();
leaveRouter.use(authenticate);
leaveRouter.get(
  '/',
  authorizePermission([PERMISSIONS.LEAVES_REQUEST, PERMISSIONS.LEAVES_APPROVE]),
  asyncHandler(async (req, res) => {
    const r = await staffService.listLeaves(req.query as Record<string, unknown>, req);
    sendSuccess(req, res, r.items, 'Leave records retrieved', 200, r.pagination);
  })
);
leaveRouter.post(
  '/',
  authorizePermission(PERMISSIONS.LEAVES_REQUEST),
  validateRequest(requestLeaveSchema),
  asyncHandler(async (req, res) => {
    const created = await staffService.requestLeave(req.body, req);
    sendSuccess(req, res, created, 'Leave request submitted', 201);
  })
);
leaveRouter.patch(
  '/:id/review',
  authorizePermission(PERMISSIONS.LEAVES_APPROVE),
  validateRequest(reviewLeaveSchema),
  asyncHandler(async (req, res) => {
    const reviewed = await staffService.reviewLeave(req.params.id, req.body, req);
    sendSuccess(req, res, reviewed, `Leave request ${req.body.status.toLowerCase()}`);
  })
);
