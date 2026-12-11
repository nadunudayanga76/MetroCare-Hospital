import { Router } from 'express';
import { PERMISSIONS } from '../constants/permissions';
import * as labController from '../controllers/lab.controller';
import { authenticate } from '../middlewares/auth.middleware';
import { authorizePermission } from '../middlewares/rbac.middleware';
import { validateRequest } from '../middlewares/validate.middleware';
import {
  createLabRequestSchema,
  createLabTestSchema,
  enterLabResultSchema,
  updateLabStatusSchema
} from '../validators/clinical.validator';

export const labTestRouter = Router();
labTestRouter.use(authenticate);
labTestRouter.get('/', authorizePermission(PERMISSIONS.LAB_TESTS_READ), labController.listLabTests);
labTestRouter.post(
  '/',
  authorizePermission(PERMISSIONS.LAB_TESTS_MANAGE),
  validateRequest(createLabTestSchema),
  labController.createLabTest
);
labTestRouter.patch(
  '/:id',
  authorizePermission(PERMISSIONS.LAB_TESTS_MANAGE),
  labController.updateLabTest
);

export const labRequestRouter = Router();
labRequestRouter.use(authenticate);
labRequestRouter.get(
  '/',
  authorizePermission(PERMISSIONS.LAB_REQUESTS_READ),
  labController.listLabRequests
);
labRequestRouter.post(
  '/',
  authorizePermission(PERMISSIONS.LAB_REQUESTS_CREATE),
  validateRequest(createLabRequestSchema),
  labController.createLabRequest
);
labRequestRouter.patch(
  '/:id/status',
  authorizePermission(PERMISSIONS.LAB_REQUESTS_PROCESS),
  validateRequest(updateLabStatusSchema),
  labController.updateLabRequestStatus
);
labRequestRouter.post(
  '/:id/result',
  authorizePermission(PERMISSIONS.LAB_RESULTS_ENTER),
  validateRequest(enterLabResultSchema),
  labController.enterLabResult
);
labRequestRouter.patch(
  '/:id/verify',
  authorizePermission(PERMISSIONS.LAB_RESULTS_VERIFY),
  labController.verifyLabResult
);
labRequestRouter.get(
  '/:id/report',
  authorizePermission(PERMISSIONS.LAB_RESULTS_READ),
  labController.getLabReport
);
