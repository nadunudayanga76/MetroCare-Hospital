import { Router } from 'express';
import { PERMISSIONS } from '../constants/permissions';
import * as apptController from '../controllers/appointment.controller';
import { authenticate } from '../middlewares/auth.middleware';
import { authorizePermission } from '../middlewares/rbac.middleware';
import { validateRequest } from '../middlewares/validate.middleware';
import {
  bookAppointmentSchema,
  cancelAppointmentSchema,
  rescheduleAppointmentSchema,
  updateAppointmentStatusSchema
} from '../validators/core.validator';

export const appointmentRouter = Router();
appointmentRouter.use(authenticate);

appointmentRouter.get('/', authorizePermission(PERMISSIONS.APPOINTMENTS_READ), apptController.list);
appointmentRouter.post(
  '/',
  authorizePermission(PERMISSIONS.APPOINTMENTS_CREATE),
  validateRequest(bookAppointmentSchema),
  apptController.book
);
appointmentRouter.get(
  '/:id',
  authorizePermission(PERMISSIONS.APPOINTMENTS_READ),
  apptController.getOne
);
appointmentRouter.patch(
  '/:id/reschedule',
  authorizePermission(PERMISSIONS.APPOINTMENTS_RESCHEDULE),
  validateRequest(rescheduleAppointmentSchema),
  apptController.reschedule
);
appointmentRouter.patch(
  '/:id/status',
  authorizePermission(PERMISSIONS.APPOINTMENTS_STATUS_UPDATE),
  validateRequest(updateAppointmentStatusSchema),
  apptController.updateStatus
);
appointmentRouter.post(
  '/:id/cancel',
  authorizePermission(PERMISSIONS.APPOINTMENTS_CANCEL),
  validateRequest(cancelAppointmentSchema),
  apptController.cancel
);
