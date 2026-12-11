import { Router } from 'express';
import { PERMISSIONS } from '../constants/permissions';
import * as emrController from '../controllers/emr.controller';
import { authenticate } from '../middlewares/auth.middleware';
import { authorizePermission } from '../middlewares/rbac.middleware';
import { validateRequest } from '../middlewares/validate.middleware';
import {
  amendMedicalRecordSchema,
  createMedicalRecordSchema,
  createNursingNoteSchema,
  createPrescriptionSchema
} from '../validators/clinical.validator';

export const medicalRecordRouter = Router();
medicalRecordRouter.use(authenticate);
medicalRecordRouter.get('/', authorizePermission(PERMISSIONS.EMR_READ), emrController.listMedicalRecords);
medicalRecordRouter.post(
  '/',
  authorizePermission(PERMISSIONS.EMR_CREATE),
  validateRequest(createMedicalRecordSchema),
  emrController.createMedicalRecord
);
medicalRecordRouter.get('/:id', authorizePermission(PERMISSIONS.EMR_READ), emrController.getMedicalRecord);
medicalRecordRouter.post(
  '/:id/amend',
  authorizePermission(PERMISSIONS.EMR_AMEND),
  validateRequest(amendMedicalRecordSchema),
  emrController.amendMedicalRecord
);

export const nursingNoteRouter = Router();
nursingNoteRouter.use(authenticate);
nursingNoteRouter.get(
  '/',
  authorizePermission(PERMISSIONS.NURSING_NOTES_READ),
  emrController.listNursingNotes
);
nursingNoteRouter.post(
  '/',
  authorizePermission(PERMISSIONS.NURSING_NOTES_CREATE),
  validateRequest(createNursingNoteSchema),
  emrController.createNursingNote
);

export const prescriptionRouter = Router();
prescriptionRouter.use(authenticate);
prescriptionRouter.get(
  '/',
  authorizePermission(PERMISSIONS.PRESCRIPTIONS_READ),
  emrController.listPrescriptions
);
prescriptionRouter.post(
  '/',
  authorizePermission(PERMISSIONS.PRESCRIPTIONS_CREATE),
  validateRequest(createPrescriptionSchema),
  emrController.createPrescription
);
