import { Router } from 'express';
import { PERMISSIONS } from '../constants/permissions';
import * as doctorController from '../controllers/doctor.controller';
import { authenticate } from '../middlewares/auth.middleware';
import { authorizePermission } from '../middlewares/rbac.middleware';
import { validateRequest } from '../middlewares/validate.middleware';
import {
  createDoctorSchema,
  updateDoctorScheduleSchema,
  updateDoctorSchema
} from '../validators/core.validator';

export const doctorRouter = Router();
doctorRouter.use(authenticate);

doctorRouter.get('/', authorizePermission(PERMISSIONS.DOCTORS_READ), doctorController.list);
doctorRouter.post(
  '/',
  authorizePermission(PERMISSIONS.DOCTORS_CREATE),
  validateRequest(createDoctorSchema),
  doctorController.create
);
doctorRouter.get('/:id', authorizePermission(PERMISSIONS.DOCTORS_READ), doctorController.getOne);
doctorRouter.patch(
  '/:id',
  authorizePermission(PERMISSIONS.DOCTORS_UPDATE),
  validateRequest(updateDoctorSchema),
  doctorController.update
);
doctorRouter.put(
  '/:id/schedule',
  authorizePermission(PERMISSIONS.DOCTORS_SCHEDULE_MANAGE),
  validateRequest(updateDoctorScheduleSchema),
  doctorController.updateSchedule
);
doctorRouter.get(
  '/:id/available-slots',
  authorizePermission(PERMISSIONS.APPOINTMENTS_READ),
  doctorController.getAvailableSlots
);
