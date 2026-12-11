import { env } from '../config/env';
import { logger } from '../config/logger';
import { ROLE_CODES } from '../constants/roles';
import { RoleModel } from '../models/Role.model';
import { UserModel } from '../models/User.model';
import { medicineRepository } from '../repositories/medicine.repository';
import { createBulkNotifications } from '../services/notification.service';

/**
 * Scans pharmacy inventory for expiring-soon and expired batches and sends
 * in-app alerts to active Pharmacists and Administrators.
 */
export async function runPharmacyAlertScan(): Promise<void> {
  try {
    const horizon = new Date(Date.now() + env.PHARMACY_EXPIRY_ALERT_DAYS * 86400_000);
    const { lowStock, expiringSoon, expired } = await medicineRepository.findAlertBuckets(horizon);

    if (lowStock.length === 0 && expiringSoon.length === 0 && expired.length === 0) {
      return;
    }

    const roles = await RoleModel.find({
      code: { $in: [ROLE_CODES.PHARMACIST, ROLE_CODES.ADMIN] }
    })
      .select('_id')
      .lean();

    const recipients = await UserModel.find({
      roleId: { $in: roles.map((r) => r._id) },
      isActive: true
    })
      .select('_id')
      .lean();

    const recipientIds = recipients.map((u) => String(u._id));
    if (recipientIds.length === 0) return;

    if (expired.length > 0 || expiringSoon.length > 0) {
      await createBulkNotifications(recipientIds, {
        type: 'PHARMACY_EXPIRY_ALERT',
        title: 'Daily Pharmacy Expiry Review',
        message: `${expired.length} expired batch(es) and ${expiringSoon.length} batch(es) expiring within ${env.PHARMACY_EXPIRY_ALERT_DAYS} days require attention.`
      });
    }

    logger.info(
      {
        lowStockCount: lowStock.length,
        expiringSoonCount: expiringSoon.length,
        expiredCount: expired.length
      },
      'Completed scheduled pharmacy alert scan'
    );
  } catch (err) {
    logger.error({ err }, 'Scheduled pharmacy alert scan failed');
  }
}
