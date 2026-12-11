import { Request, Response } from 'express';
import * as pharmacyService from '../services/pharmacy.service';
import { sendSuccess } from '../utils/apiResponse';
import { asyncHandler } from '../utils/asyncHandler';

export const listCategories = asyncHandler(async (req: Request, res: Response) => {
  const data = await pharmacyService.listCategories();
  sendSuccess(req, res, data, 'Medicine categories retrieved');
});

export const createCategory = asyncHandler(async (req: Request, res: Response) => {
  const created = await pharmacyService.createCategory(req.body, req);
  sendSuccess(req, res, created, 'Medicine category created', 201);
});

export const listSuppliers = asyncHandler(async (req: Request, res: Response) => {
  const data = await pharmacyService.listSuppliers();
  sendSuccess(req, res, data, 'Suppliers retrieved');
});

export const createSupplier = asyncHandler(async (req: Request, res: Response) => {
  const created = await pharmacyService.createSupplier(req.body, req);
  sendSuccess(req, res, created, 'Supplier created', 201);
});

export const listMedicines = asyncHandler(async (req: Request, res: Response) => {
  const result = await pharmacyService.listMedicines(req.query as Record<string, unknown>);
  sendSuccess(req, res, result.items, 'Medicines retrieved', 200, result.pagination);
});

export const createMedicine = asyncHandler(async (req: Request, res: Response) => {
  const created = await pharmacyService.createMedicine(req.body, req);
  sendSuccess(req, res, created, 'Medicine registered in inventory', 201);
});

export const updateMedicine = asyncHandler(async (req: Request, res: Response) => {
  const updated = await pharmacyService.updateMedicine(req.params.id, req.body, req);
  sendSuccess(req, res, updated, 'Medicine updated');
});

export const adjustStock = asyncHandler(async (req: Request, res: Response) => {
  const data = await pharmacyService.adjustMedicineStock(req.params.id, req.body, req);
  sendSuccess(req, res, data, 'Stock movement recorded');
});

export const dispensePrescription = asyncHandler(async (req: Request, res: Response) => {
  const data = await pharmacyService.dispensePrescription(req.params.id, req.body, req);
  sendSuccess(req, res, data, 'Prescription dispensed and inventory updated');
});

export const listStockMovements = asyncHandler(async (req: Request, res: Response) => {
  const result = await pharmacyService.listStockMovements(req.query as Record<string, unknown>);
  sendSuccess(req, res, result.items, 'Stock movements retrieved', 200, result.pagination);
});

export const getAlerts = asyncHandler(async (req: Request, res: Response) => {
  const data = await pharmacyService.getPharmacyAlerts();
  sendSuccess(req, res, data, 'Pharmacy alerts retrieved');
});
