import { Router } from 'express';
import { authenticate } from '../middlewares/auth.middleware';
import {
  generateReport,
  getRoleDashboardSummary,
  rowsToCsv
} from '../services/analytics.service';
import { sendSuccess } from '../utils/apiResponse';
import { asyncHandler } from '../utils/asyncHandler';

export const dashboardRouter = Router();
dashboardRouter.use(authenticate);
dashboardRouter.get(
  '/summary',
  asyncHandler(async (req, res) => {
    const summary = await getRoleDashboardSummary(req);
    sendSuccess(req, res, summary, 'Role dashboard metrics retrieved');
  })
);

export const reportRouter = Router();
reportRouter.use(authenticate);

reportRouter.get(
  '/:type/export',
  asyncHandler(async (req, res) => {
    const report = await generateReport(req.params.type, req.query as Record<string, unknown>, req);
    const csv = rowsToCsv(report.rows);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="hms-${req.params.type}-report.csv"`
    );
    res.status(200).send(csv);
  })
);

reportRouter.get(
  '/:type',
  asyncHandler(async (req, res) => {
    const report = await generateReport(req.params.type, req.query as Record<string, unknown>, req);
    sendSuccess(req, res, report, 'Report generated successfully');
  })
);
