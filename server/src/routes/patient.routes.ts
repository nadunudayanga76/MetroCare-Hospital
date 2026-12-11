import { Router } from 'express';
import { PERMISSIONS } from '../constants/permissions';
import * as patientController from '../controllers/patient.controller';
import { authenticate } from '../middlewares/auth.middleware';
import { authorizePermission } from '../middlewares/rbac.middleware';
import { documentUploadMiddleware } from '../middlewares/upload.middleware';
import { validateRequest } from '../middlewares/validate.middleware';
import { createPatientSchema, updatePatientSchema } from '../validators/core.validator';

export const patientRouter = Router();
patientRouter.use(authenticate);

patientRouter.get('/', authorizePermission(PERMISSIONS.PATIENTS_READ), patientController.list);
patientRouter.post(
  '/',
  authorizePermission(PERMISSIONS.PATIENTS_CREATE),
  validateRequest(createPatientSchema),
  patientController.create
);
patientRouter.get('/:id', authorizePermission(PERMISSIONS.PATIENTS_READ), patientController.getOne);
patientRouter.patch(
  '/:id',
  authorizePermission(PERMISSIONS.PATIENTS_UPDATE),
  validateRequest(updatePatientSchema),
  patientController.update
);
patientRouter.delete(
  '/:id',
  authorizePermission(PERMISSIONS.PATIENTS_DEACTIVATE),
  patientController.archive
);
patientRouter.post(
  '/:id/documents',
  authorizePermission(PERMISSIONS.PATIENTS_DOCUMENTS_UPLOAD),
  documentUploadMiddleware.single('file'),
  patientController.uploadDocument
);
patientRouter.get(
  '/:id/documents/:docId/download',
  authorizePermission(PERMISSIONS.PATIENTS_DOCUMENTS_READ),
  patientController.downloadDocument
);
