import { Router } from 'express';
import { PERMISSIONS } from '../constants/permissions';
import * as inpatientController from '../controllers/inpatient.controller';
import { authenticate } from '../middlewares/auth.middleware';
import { authorizePermission } from '../middlewares/rbac.middleware';
import { validateRequest } from '../middlewares/validate.middleware';
import {
  admitPatientSchema,
  createBedSchema,
  createOutpatientVisitSchema,
  createWardSchema,
  dischargePatientSchema,
  transferBedSchema
} from '../validators/core.validator';

export const outpatientRouter = Router();
outpatientRouter.use(authenticate);
outpatientRouter.get('/', authorizePermission(PERMISSIONS.VISITS_READ), inpatientController.listVisits);
outpatientRouter.post(
  '/',
  authorizePermission(PERMISSIONS.VISITS_CREATE),
  validateRequest(createOutpatientVisitSchema),
  inpatientController.createVisit
);
outpatientRouter.get(
  '/:id/journey',
  authorizePermission(PERMISSIONS.VISITS_READ),
  inpatientController.getVisitJourney
);
outpatientRouter.patch(
  '/:id',
  authorizePermission(PERMISSIONS.VISITS_UPDATE),
  inpatientController.updateVisit
);

export const wardRouter = Router();
wardRouter.use(authenticate);
wardRouter.get('/', authorizePermission(PERMISSIONS.WARDS_BEDS_READ), inpatientController.listWards);
wardRouter.post(
  '/',
  authorizePermission(PERMISSIONS.WARDS_BEDS_MANAGE),
  validateRequest(createWardSchema),
  inpatientController.createWard
);

export const bedRouter = Router();
bedRouter.use(authenticate);
bedRouter.get('/', authorizePermission(PERMISSIONS.WARDS_BEDS_READ), inpatientController.listBeds);
bedRouter.post(
  '/',
  authorizePermission(PERMISSIONS.WARDS_BEDS_MANAGE),
  validateRequest(createBedSchema),
  inpatientController.createBed
);

export const admissionRouter = Router();
admissionRouter.use(authenticate);
admissionRouter.get(
  '/',
  authorizePermission(PERMISSIONS.ADMISSIONS_READ),
  inpatientController.listAdmissions
);
admissionRouter.post(
  '/',
  authorizePermission(PERMISSIONS.ADMISSIONS_CREATE),
  validateRequest(admitPatientSchema),
  inpatientController.admit
);
admissionRouter.patch(
  '/:id/transfer',
  authorizePermission(PERMISSIONS.ADMISSIONS_TRANSFER),
  validateRequest(transferBedSchema),
  inpatientController.transfer
);
admissionRouter.post(
  '/:id/discharge',
  authorizePermission(PERMISSIONS.ADMISSIONS_DISCHARGE),
  validateRequest(dischargePatientSchema),
  inpatientController.discharge
);
