import { Router } from 'express';
import { askHospitalAssistant, getPublicHospitalOverview } from '../controllers/public.controller';

export const publicRouter = Router();

publicRouter.get('/overview', getPublicHospitalOverview);
publicRouter.post('/assistant', askHospitalAssistant);
