import { Router } from 'express';
import { PERMISSIONS } from '../constants/permissions';
import * as staffController from '../controllers/staff.controller';
import { authenticate } from '../middlewares/auth.middleware';
import { authorizePermission } from '../middlewares/rbac.middleware';
import { validateRequest } from '../middlewares/validate.middleware';
import {
  createEmployeeSchema,
  recordAttendanceSchema,
  requestLeaveSchema,
  reviewLeaveSchema
} from '../validators/staff.validator';

export const employeeRouter = Router();
employeeRouter.use(authenticate);
employeeRouter.get('/', authorizePermission(PERMISSIONS.EMPLOYEES_READ), staffController.listEmployees);
employeeRouter.post(
  '/',
  authorizePermission(PERMISSIONS.EMPLOYEES_MANAGE),
  validateRequest(createEmployeeSchema),
  staffController.createEmployee
);
employeeRouter.patch(
  '/:id',
  authorizePermission(PERMISSIONS.EMPLOYEES_MANAGE),
  staffController.updateEmployee
);

export const attendanceRouter = Router();
attendanceRouter.use(authenticate);
attendanceRouter.get(
  '/',
  authorizePermission(PERMISSIONS.ATTENDANCE_READ),
  staffController.listAttendance
);
attendanceRouter.post(
  '/',
  authorizePermission(PERMISSIONS.ATTENDANCE_MANAGE),
  validateRequest(recordAttendanceSchema),
  staffController.recordAttendance
);

export const leaveRouter = Router();
leaveRouter.use(authenticate);
leaveRouter.get(
  '/',
  authorizePermission([PERMISSIONS.LEAVES_REQUEST, PERMISSIONS.LEAVES_APPROVE]),
  staffController.listLeaves
);
leaveRouter.post(
  '/',
  authorizePermission(PERMISSIONS.LEAVES_REQUEST),
  validateRequest(requestLeaveSchema),
  staffController.requestLeave
);
leaveRouter.patch(
  '/:id/review',
  authorizePermission(PERMISSIONS.LEAVES_APPROVE),
  validateRequest(reviewLeaveSchema),
  staffController.reviewLeave
);
