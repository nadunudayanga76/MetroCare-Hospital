import { Router } from 'express';
import { checkDatabaseHealth } from '../config/database';
import { env } from '../config/env';
import { sendSuccess } from '../utils/apiResponse';
import { asyncHandler } from '../utils/asyncHandler';

export const healthRouter = Router();

healthRouter.get('/', (req, res) => {
  sendSuccess(
    req,
    res,
    {
      status: 'ok',
      service: 'hms-api',
      hospital: env.HOSPITAL_NAME,
      environment: env.NODE_ENV,
      uptimeSeconds: Math.floor(process.uptime()),
      timestamp: new Date().toISOString()
    },
    'HMS API is running'
  );
});

healthRouter.get(
  '/ready',
  asyncHandler(async (req, res) => {
    const db = await checkDatabaseHealth();
    const statusCode = db.connected ? 200 : 503;

    res.status(statusCode).json({
      success: db.connected,
      message: db.connected ? 'Service and database are ready' : 'Database connection unavailable',
      data: {
        status: db.connected ? 'ready' : 'degraded',
        database: db
      },
      meta: {
        requestId: req.requestId || 'unknown'
      }
    });
  })
);
