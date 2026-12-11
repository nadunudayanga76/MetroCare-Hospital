import { logger } from '../config/logger';
import { runPharmacyAlertScan } from './pharmacyAlerts.job';

const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;
let intervalHandle: NodeJS.Timeout | null = null;

export function startBackgroundJobs(): void {
  if (intervalHandle) return;
  intervalHandle = setInterval(() => {
    void runPharmacyAlertScan();
  }, TWENTY_FOUR_HOURS_MS);
  intervalHandle.unref();
  logger.info('Background jobs scheduler started (pharmacy alert scan every 24h)');
}

export function stopBackgroundJobs(): void {
  if (intervalHandle) {
    clearInterval(intervalHandle);
    intervalHandle = null;
    logger.info('Background jobs scheduler stopped');
  }
}
