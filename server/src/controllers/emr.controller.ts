import { Request, Response } from 'express';
import * as emrService from '../services/emr.service';
import { sendSuccess } from '../utils/apiResponse';
import { asyncHandler } from '../utils/asyncHandler';

export const listMedicalRecords = asyncHandler(async (req: Request, res: Response) => {
  const result = await emrService.listMedicalRecords(req.query as Record<string, unknown>, req);
  sendSuccess(req, res, result.items, 'Medical records retrieved', 200, result.pagination);
});

export const getMedicalRecord = asyncHandler(async (req: Request, res: Response) => {
  const record = await emrService.getMedicalRecordById(req.params.id, req);
  sendSuccess(req, res, record, 'Medical record retrieved');
});

export const createMedicalRecord = asyncHandler(async (req: Request, res: Response) => {
  const created = await emrService.createMedicalRecord(req.body, req);
  sendSuccess(req, res, created, 'Medical record created successfully', 201);
});

export const amendMedicalRecord = asyncHandler(async (req: Request, res: Response) => {
  const amended = await emrService.amendMedicalRecord(req.params.id, req.body, req);
  sendSuccess(req, res, amended, 'Clinical amendment recorded');
});

export const listNursingNotes = asyncHandler(async (req: Request, res: Response) => {
  const result = await emrService.listNursingNotes(req.query as Record<string, unknown>);
  sendSuccess(req, res, result.items, 'Nursing notes retrieved', 200, result.pagination);
});

export const createNursingNote = asyncHandler(async (req: Request, res: Response) => {
  const created = await emrService.createNursingNote(req.body, req);
  sendSuccess(req, res, created, 'Nursing note recorded', 201);
});

export const listPrescriptions = asyncHandler(async (req: Request, res: Response) => {
  const result = await emrService.listPrescriptions(req.query as Record<string, unknown>, req);
  sendSuccess(req, res, result.items, 'Prescriptions retrieved', 200, result.pagination);
});

export const createPrescription = asyncHandler(async (req: Request, res: Response) => {
  const created = await emrService.createPrescription(req.body, req);
  sendSuccess(req, res, created, 'Prescription issued successfully', 201);
});
