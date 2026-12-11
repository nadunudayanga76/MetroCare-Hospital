import { Router } from 'express';
import { PERMISSIONS } from '../constants/permissions';
import * as pharmacyController from '../controllers/pharmacy.controller';
import { authenticate } from '../middlewares/auth.middleware';
import { authorizePermission } from '../middlewares/rbac.middleware';
import { validateRequest } from '../middlewares/validate.middleware';
import {
  createCategorySchema,
  createMedicineSchema,
  createSupplierSchema,
  dispensePrescriptionSchema,
  stockAdjustmentSchema
} from '../validators/pharmacyBilling.validator';

export const pharmacyRouter = Router();
pharmacyRouter.use(authenticate);

pharmacyRouter.get(
  '/categories',
  authorizePermission(PERMISSIONS.PHARMACY_READ),
  pharmacyController.listCategories
);
pharmacyRouter.post(
  '/categories',
  authorizePermission(PERMISSIONS.PHARMACY_MANAGE),
  validateRequest(createCategorySchema),
  pharmacyController.createCategory
);

pharmacyRouter.get(
  '/suppliers',
  authorizePermission(PERMISSIONS.PHARMACY_READ),
  pharmacyController.listSuppliers
);
pharmacyRouter.post(
  '/suppliers',
  authorizePermission(PERMISSIONS.PHARMACY_MANAGE),
  validateRequest(createSupplierSchema),
  pharmacyController.createSupplier
);

pharmacyRouter.get(
  '/medicines',
  authorizePermission(PERMISSIONS.PHARMACY_READ),
  pharmacyController.listMedicines
);
pharmacyRouter.post(
  '/medicines',
  authorizePermission(PERMISSIONS.PHARMACY_MANAGE),
  validateRequest(createMedicineSchema),
  pharmacyController.createMedicine
);
pharmacyRouter.patch(
  '/medicines/:id',
  authorizePermission(PERMISSIONS.PHARMACY_MANAGE),
  pharmacyController.updateMedicine
);
pharmacyRouter.post(
  '/medicines/:id/stock-adjustment',
  authorizePermission(PERMISSIONS.PHARMACY_STOCK_ADJUST),
  validateRequest(stockAdjustmentSchema),
  pharmacyController.adjustStock
);

pharmacyRouter.post(
  '/prescriptions/:id/dispense',
  authorizePermission(PERMISSIONS.PRESCRIPTIONS_DISPENSE),
  validateRequest(dispensePrescriptionSchema),
  pharmacyController.dispensePrescription
);

pharmacyRouter.get(
  '/stock-movements',
  authorizePermission(PERMISSIONS.PHARMACY_MOVEMENTS_READ),
  pharmacyController.listStockMovements
);
pharmacyRouter.get(
  '/alerts',
  authorizePermission(PERMISSIONS.PHARMACY_READ),
  pharmacyController.getAlerts
);
