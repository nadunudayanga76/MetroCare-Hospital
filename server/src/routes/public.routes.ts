import { Router } from 'express';
import { getPublicHospitalOverview } from '../controllers/public.controller';

export const publicRouter = Router();

publicRouter.get('/overview', getPublicHospitalOverview);
