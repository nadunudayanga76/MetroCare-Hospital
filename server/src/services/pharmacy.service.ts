import { Request } from 'express';
import { env } from '../config/env';
import { ERROR_CODES } from '../constants/errorCodes';
import { ROLE_CODES } from '../constants/roles';
import { MedicineModel } from '../models/Medicine.model';
import { MedicineCategoryModel } from '../models/MedicineCategory.model';
import { PrescriptionModel } from '../models/Prescription.model';
import { RoleModel } from '../models/Role.model';
import { StockMovementModel, StockMovementType } from '../models/StockMovement.model';
import { SupplierModel } from '../models/Supplier.model';
import { UserModel } from '../models/User.model';
import { BadRequestError, ConflictError, NotFoundError } from '../utils/AppError';
import { buildPaginationMeta } from '../utils/apiResponse';
import { escapeRegex, parsePagination } from '../utils/pagination';
import { runInTransaction } from '../utils/transaction';
import { recordAuditLog } from './audit.service';
import { createBulkNotifications } from './notification.service';

// --- Categories & Suppliers ---

export async function listCategories() {
  return MedicineCategoryModel.find().sort({ name: 1 }).lean();
}

export async function createCategory(
  input: { name: string; description?: string },
  req: Request
) {
  const created = await MedicineCategoryModel.create({
    name: input.name.trim(),
    description: input.description
  });
  await recordAuditLog({
    req,
    action: 'MEDICINE_CATEGORY_CREATED',
    resourceType: 'MedicineCategory',
    resourceId: String(created._id)
  });
  return created.toObject();
}

export async function listSuppliers() {
  return SupplierModel.find().sort({ name: 1 }).lean();
}

export async function createSupplier(
  input: {
    code: string;
    name: string;
    contactPerson?: string;
    phone: string;
    email?: string;
    address?: string;
  },
  req: Request
) {
  const created = await SupplierModel.create({
    ...input,
    code: input.code.trim().toUpperCase(),
    name: input.name.trim()
  });
  await recordAuditLog({
    req,
    action: 'SUPPLIER_CREATED',
    resourceType: 'Supplier',
    resourceId: String(created._id)
  });
  return created.toObject();
}

// --- Medicines Inventory ---

export async function listMedicines(query: Record<string, unknown>) {
  const { page, limit, skip, sort, search } = parsePagination(
    query,
    ['name', 'stockQuantity', 'expiryDate', 'unitPrice', 'createdAt'],
    'name',
    'asc'
  );

  const filter: Record<string, unknown> = {};
  if (typeof query.categoryId === 'string' && query.categoryId) filter.categoryId = query.categoryId;
  if (query.lowStock === 'true') {
    filter.$expr = { $lte: ['$stockQuantity', '$reorderLevel'] };
  }
  if (query.expiringSoon === 'true') {
    const horizon = new Date(Date.now() + env.PHARMACY_EXPIRY_ALERT_DAYS * 86400_000);
    filter.expiryDate = { $lte: horizon };
  }
  if (search) {
    const safe = escapeRegex(search);
    filter.$or = [
      { sku: { $regex: safe, $options: 'i' } },
      { name: { $regex: safe, $options: 'i' } },
      { genericName: { $regex: safe, $options: 'i' } },
      { batchNumber: { $regex: safe, $options: 'i' } }
    ];
  }

  const [items, totalItems] = await Promise.all([
    MedicineModel.find(filter)
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .populate('categoryId', 'name')
      .populate('supplierId', 'name code')
      .lean(),
    MedicineModel.countDocuments(filter)
  ]);

  return { items, pagination: buildPaginationMeta(page, limit, totalItems) };
}

export async function createMedicine(
  input: {
    sku: string;
    name: string;
    genericName: string;
    categoryId: string;
    supplierId: string;
    dosageForm: string;
    strength: string;
    batchNumber: string;
    expiryDate: string;
    unitPrice: number;
    stockQuantity: number;
    reorderLevel: number;
    storageConditions?: string;
  },
  req: Request
) {
  return runInTransaction(async (session) => {
    const sku = input.sku.trim().toUpperCase();
    const existing = await MedicineModel.findOne({ sku }).session(session).lean();
    if (existing) throw new ConflictError(`Medicine SKU '${sku}' already exists`);

    const [created] = await MedicineModel.create(
      [
        {
          ...input,
          sku,
          expiryDate: new Date(input.expiryDate)
        }
      ],
      session ? { session } : undefined
    );

    if (input.stockQuantity > 0) {
      await StockMovementModel.create(
        [
          {
            medicineId: created._id,
            movementType: 'Purchase',
            quantityDelta: input.stockQuantity,
            previousStock: 0,
            newStock: input.stockQuantity,
            unitPriceSnapshot: created.unitPrice,
            batchNumber: created.batchNumber,
            supplierId: created.supplierId,
            reason: 'Initial inventory registration',
            performedBy: req.user!.userId
          }
        ],
        session ? { session } : undefined
      );
    }

    await recordAuditLog({
      req,
      action: 'MEDICINE_CREATED',
      resourceType: 'Medicine',
      resourceId: String(created._id),
      metadata: { sku, stockQuantity: input.stockQuantity }
    });

    return created.toObject();
  });
}

export async function updateMedicine(id: string, input: Record<string, unknown>, req: Request) {
  // Never permit direct un-audited stockQuantity overwrites through metadata update
  const safeUpdate = { ...input };
  delete safeUpdate.stockQuantity;

  const updated = await MedicineModel.findByIdAndUpdate(
    id,
    { $set: safeUpdate },
    { new: true, runValidators: true }
  ).lean();

  if (!updated) throw new NotFoundError('Medicine not found');

  await recordAuditLog({
    req,
    action: 'MEDICINE_UPDATED',
    resourceType: 'Medicine',
    resourceId: id
  });

  return updated;
}

async function notifyLowStockIfNeeded(medicine: {
  _id: unknown;
  name: string;
  sku: string;
  stockQuantity: number;
  reorderLevel: number;
}) {
  if (medicine.stockQuantity > medicine.reorderLevel) return;
  const roles = await RoleModel.find({ code: { $in: [ROLE_CODES.PHARMACIST, ROLE_CODES.ADMIN] } })
    .select('_id')
    .lean();
  const users = await UserModel.find({
    roleId: { $in: roles.map((r) => r._id) },
    isActive: true
  })
    .select('_id')
    .lean();

  await createBulkNotifications(
    users.map((u) => String(u._id)),
    {
      type: 'PHARMACY_LOW_STOCK',
      title: `Low Stock Alert: ${medicine.name}`,
      message: `${medicine.name} (${medicine.sku}) has ${medicine.stockQuantity} units remaining (reorder level: ${medicine.reorderLevel}).`,
      resourceType: 'Medicine',
      resourceId: String(medicine._id)
    }
  );
}

export async function adjustMedicineStock(
  medicineId: string,
  input: {
    movementType: StockMovementType;
    quantityDelta: number;
    reason: string;
    batchNumber?: string;
    expiryDate?: string;
  },
  req: Request
) {
  if (input.quantityDelta === 0) {
    throw new BadRequestError('Quantity delta cannot be zero');
  }

  return runInTransaction(async (session) => {
    const med = await MedicineModel.findById(medicineId).session(session);
    if (!med) throw new NotFoundError('Medicine not found');

    const previousStock = med.stockQuantity;
    const newStock = previousStock + input.quantityDelta;
    if (newStock < 0) {
      throw new ConflictError(
        `Invalid stock adjustment: cannot reduce stock below zero (available: ${previousStock})`,
        ERROR_CODES.INSUFFICIENT_STOCK
      );
    }

    med.stockQuantity = newStock;
    if (input.batchNumber) med.batchNumber = input.batchNumber.trim();
    if (input.expiryDate) med.expiryDate = new Date(input.expiryDate);
    await med.save(session ? { session } : undefined);

    const [movement] = await StockMovementModel.create(
      [
        {
          medicineId: med._id,
          movementType: input.movementType,
          quantityDelta: input.quantityDelta,
          previousStock,
          newStock,
          unitPriceSnapshot: med.unitPrice,
          batchNumber: med.batchNumber,
          reason: input.reason.trim(),
          performedBy: req.user!.userId
        }
      ],
      session ? { session } : undefined
    );

    await recordAuditLog({
      req,
      action: 'PHARMACY_STOCK_ADJUSTED',
      resourceType: 'Medicine',
      resourceId: String(med._id),
      metadata: {
        sku: med.sku,
        movementType: input.movementType,
        quantityDelta: input.quantityDelta,
        newStock
      }
    });

    void notifyLowStockIfNeeded(med);

    return { medicine: med.toObject(), movement: movement.toObject() };
  });
}

export async function dispensePrescription(
  prescriptionId: string,
  input: {
    dispenseItems: Array<{
      itemIndex: number;
      medicineId: string;
      quantity: number;
    }>;
  },
  req: Request
) {
  return runInTransaction(async (session) => {
    const prescription = await PrescriptionModel.findById(prescriptionId).session(session);
    if (!prescription) throw new NotFoundError('Prescription not found');
    if (prescription.status === 'Dispensed' || prescription.status === 'Cancelled') {
      throw new BadRequestError(`Prescription is already '${prescription.status}'`);
    }

    const now = new Date();
    const touchedMedicines: Array<{
      _id: unknown;
      name: string;
      sku: string;
      stockQuantity: number;
      reorderLevel: number;
    }> = [];

    for (const dItem of input.dispenseItems) {
      const rxItem = prescription.items[dItem.itemIndex];
      if (!rxItem) {
        throw new BadRequestError(`Invalid prescription item index ${dItem.itemIndex}`);
      }

      const remaining = rxItem.quantityPrescribed - rxItem.quantityDispensed;
      if (dItem.quantity <= 0 || dItem.quantity > remaining) {
        throw new BadRequestError(
          `Cannot dispense ${dItem.quantity} for '${rxItem.medicineNameSnapshot}' (remaining: ${remaining})`
        );
      }

      const med = await MedicineModel.findOne({ _id: dItem.medicineId, isActive: true }).session(
        session
      );
      if (!med) throw new NotFoundError('Selected inventory medicine not found or inactive');

      if (med.expiryDate.getTime() <= now.getTime()) {
        throw new ConflictError(
          `Cannot dispense expired medicine '${med.name}' (expired ${med.expiryDate.toISOString().slice(0, 10)})`,
          ERROR_CODES.MEDICINE_EXPIRED
        );
      }

      if (med.stockQuantity < dItem.quantity) {
        throw new ConflictError(
          `Insufficient stock for '${med.name}' (available: ${med.stockQuantity}, requested: ${dItem.quantity})`,
          ERROR_CODES.INSUFFICIENT_STOCK
        );
      }

      const previousStock = med.stockQuantity;
      med.stockQuantity = previousStock - dItem.quantity;
      await med.save(session ? { session } : undefined);

      rxItem.medicineId = med._id as never;
      rxItem.quantityDispensed += dItem.quantity;
      rxItem.unitPriceSnapshot = med.unitPrice;

      await StockMovementModel.create(
        [
          {
            medicineId: med._id,
            movementType: 'Dispense',
            quantityDelta: -dItem.quantity,
            previousStock,
            newStock: med.stockQuantity,
            unitPriceSnapshot: med.unitPrice,
            batchNumber: med.batchNumber,
            prescriptionId: prescription._id,
            reason: `Dispensed for ${prescription.prescriptionNumber}`,
            performedBy: req.user!.userId
          }
        ],
        session ? { session } : undefined
      );

      touchedMedicines.push(med);
    }

    const allDispensed = prescription.items.every(
      (item) => item.quantityDispensed >= item.quantityPrescribed
    );
    prescription.status = allDispensed ? 'Dispensed' : 'Partially Dispensed';
    prescription.dispensedBy = req.user!.userId as never;
    prescription.dispensedAt = now;
    await prescription.save(session ? { session } : undefined);

    await recordAuditLog({
      req,
      action: 'PRESCRIPTION_DISPENSED',
      resourceType: 'Prescription',
      resourceId: String(prescription._id),
      metadata: {
        prescriptionNumber: prescription.prescriptionNumber,
        status: prescription.status
      }
    });

    for (const m of touchedMedicines) {
      void notifyLowStockIfNeeded(m);
    }

    return prescription.toObject();
  });
}

export async function listStockMovements(query: Record<string, unknown>) {
  const { page, limit, skip } = parsePagination(query, ['createdAt'], 'createdAt', 'desc');
  const filter: Record<string, unknown> = {};
  if (typeof query.medicineId === 'string' && query.medicineId) filter.medicineId = query.medicineId;
  if (typeof query.movementType === 'string' && query.movementType) {
    filter.movementType = query.movementType;
  }

  const [items, totalItems] = await Promise.all([
    StockMovementModel.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('medicineId', 'sku name strength')
      .populate('performedBy', 'firstName lastName')
      .populate('prescriptionId', 'prescriptionNumber')
      .lean(),
    StockMovementModel.countDocuments(filter)
  ]);

  return { items, pagination: buildPaginationMeta(page, limit, totalItems) };
}

export async function getPharmacyAlerts() {
  const now = new Date();
  const soonDate = new Date(Date.now() + env.PHARMACY_EXPIRY_ALERT_DAYS * 86400_000);

  const [lowStock, expiringSoon, expired] = await Promise.all([
    MedicineModel.find({
      isActive: true,
      $expr: { $lte: ['$stockQuantity', '$reorderLevel'] }
    })
      .select('sku name stockQuantity reorderLevel expiryDate')
      .sort({ stockQuantity: 1 })
      .lean(),
    MedicineModel.find({
      isActive: true,
      expiryDate: { $gt: now, $lte: soonDate }
    })
      .select('sku name batchNumber stockQuantity expiryDate')
      .sort({ expiryDate: 1 })
      .lean(),
    MedicineModel.find({
      isActive: true,
      expiryDate: { $lte: now }
    })
      .select('sku name batchNumber stockQuantity expiryDate')
      .sort({ expiryDate: 1 })
      .lean()
  ]);

  return { lowStock, expiringSoon, expired };
}
