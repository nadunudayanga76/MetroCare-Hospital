import { Request, Response } from 'express';
import {
  generateReport,
  getRoleDashboardSummary,
  rowsToCsv
} from '../services/analytics.service';
import { sendSuccess } from '../utils/apiResponse';
import { asyncHandler } from '../utils/asyncHandler';

export const getDashboardSummary = asyncHandler(async (req: Request, res: Response) => {
  const summary = await getRoleDashboardSummary(req);
  sendSuccess(req, res, summary, 'Role dashboard metrics retrieved');
});

export const getReport = asyncHandler(async (req: Request, res: Response) => {
  const report = await generateReport(req.params.type, req.query as Record<string, unknown>, req);
  sendSuccess(req, res, report, 'Report generated successfully');
});

export const exportReportCsv = asyncHandler(async (req: Request, res: Response) => {
  const report = await generateReport(req.params.type, req.query as Record<string, unknown>, req);
  const csv = rowsToCsv(report.rows);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="hms-${req.params.type}-report.csv"`
  );
  res.status(200).send(csv);
});
