import { Router } from 'express';
import * as analyticsController from '../controllers/analytics.controller';
import { authenticate } from '../middlewares/auth.middleware';

export const dashboardRouter = Router();
dashboardRouter.use(authenticate);
dashboardRouter.get('/summary', analyticsController.getDashboardSummary);

export const reportRouter = Router();
reportRouter.use(authenticate);
reportRouter.get('/:type/export', analyticsController.exportReportCsv);
reportRouter.get('/:type', analyticsController.getReport);
