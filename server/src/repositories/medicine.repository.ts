import { IMedicine, MedicineModel } from '../models/Medicine.model';
import { BaseRepository } from './base.repository';

class MedicineRepository extends BaseRepository<IMedicine> {
  constructor() {
    super(MedicineModel);
  }

  async findAlertBuckets(expiryHorizon: Date) {
    const now = new Date();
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
        expiryDate: { $gt: now, $lte: expiryHorizon }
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
}

export const medicineRepository = new MedicineRepository();
