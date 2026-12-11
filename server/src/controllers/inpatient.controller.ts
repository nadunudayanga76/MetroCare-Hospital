import { Request, Response } from 'express';
import * as inpatientService from '../services/inpatient.service';
import { sendSuccess } from '../utils/apiResponse';
import { asyncHandler } from '../utils/asyncHandler';

export const listVisits = asyncHandler(async (req: Request, res: Response) => {
  const result = await inpatientService.listOutpatientVisits(req.query as Record<string, unknown>, req);
  sendSuccess(req, res, result.items, 'Outpatient visits retrieved', 200, result.pagination);
});

export const createVisit = asyncHandler(async (req: Request, res: Response) => {
  const created = await inpatientService.createOutpatientVisit(req.body, req);
  sendSuccess(req, res, created, 'Outpatient visit registered', 201);
});

export const updateVisit = asyncHandler(async (req: Request, res: Response) => {
  const updated = await inpatientService.updateOutpatientVisit(req.params.id, req.body, req);
  sendSuccess(req, res, updated, 'Outpatient visit updated');
});

export const getVisitJourney = asyncHandler(async (req: Request, res: Response) => {
  const journey = await inpatientService.getOutpatientVisitJourney(req.params.id, req);
  sendSuccess(req, res, journey, 'End-to-end patient visit journey retrieved');
});

export const listWards = asyncHandler(async (req: Request, res: Response) => {
  const wards = await inpatientService.listWards();
  sendSuccess(req, res, wards, 'Wards retrieved');
});

export const createWard = asyncHandler(async (req: Request, res: Response) => {
  const created = await inpatientService.createWard(req.body, req);
  sendSuccess(req, res, created, 'Ward created successfully', 201);
});

export const listBeds = asyncHandler(async (req: Request, res: Response) => {
  const beds = await inpatientService.listBeds(req.query as Record<string, unknown>);
  sendSuccess(req, res, beds, 'Beds retrieved');
});

export const createBed = asyncHandler(async (req: Request, res: Response) => {
  const created = await inpatientService.createBed(req.body, req);
  sendSuccess(req, res, created, 'Bed created successfully', 201);
});

export const listAdmissions = asyncHandler(async (req: Request, res: Response) => {
  const result = await inpatientService.listAdmissions(req.query as Record<string, unknown>, req);
  sendSuccess(req, res, result.items, 'Admissions retrieved', 200, result.pagination);
});

export const admit = asyncHandler(async (req: Request, res: Response) => {
  const created = await inpatientService.admitPatient(req.body, req);
  sendSuccess(req, res, created, 'Patient admitted successfully', 201);
});

export const transfer = asyncHandler(async (req: Request, res: Response) => {
  const updated = await inpatientService.transferAdmissionBed(req.params.id, req.body, req);
  sendSuccess(req, res, updated, 'Patient transferred to new bed');
});

export const discharge = asyncHandler(async (req: Request, res: Response) => {
  const updated = await inpatientService.dischargePatient(req.params.id, req.body, req);
  sendSuccess(req, res, updated, 'Patient discharged successfully');
});
