import { Request, Response } from 'express';
import * as labService from '../services/lab.service';
import { sendSuccess } from '../utils/apiResponse';
import { asyncHandler } from '../utils/asyncHandler';

export const listLabTests = asyncHandler(async (req: Request, res: Response) => {
  const result = await labService.listLabTests(req.query as Record<string, unknown>);
  sendSuccess(req, res, result.items, 'Laboratory tests retrieved', 200, result.pagination);
});

export const createLabTest = asyncHandler(async (req: Request, res: Response) => {
  const created = await labService.createLabTest(req.body, req);
  sendSuccess(req, res, created, 'Laboratory test added to catalog', 201);
});

export const updateLabTest = asyncHandler(async (req: Request, res: Response) => {
  const updated = await labService.updateLabTest(req.params.id, req.body, req);
  sendSuccess(req, res, updated, 'Laboratory test updated');
});

export const listLabRequests = asyncHandler(async (req: Request, res: Response) => {
  const result = await labService.listLabRequests(req.query as Record<string, unknown>, req);
  sendSuccess(req, res, result.items, 'Laboratory requests retrieved', 200, result.pagination);
});

export const createLabRequest = asyncHandler(async (req: Request, res: Response) => {
  const created = await labService.createLabRequest(req.body, req);
  sendSuccess(req, res, created, 'Laboratory test requested', 201);
});

export const updateLabRequestStatus = asyncHandler(async (req: Request, res: Response) => {
  const updated = await labService.updateLabRequestStatus(req.params.id, req.body, req);
  sendSuccess(req, res, updated, 'Laboratory request status updated');
});

export const enterLabResult = asyncHandler(async (req: Request, res: Response) => {
  const result = await labService.enterLabResult(req.params.id, req.body, req);
  sendSuccess(req, res, result, 'Laboratory results saved');
});

export const verifyLabResult = asyncHandler(async (req: Request, res: Response) => {
  const data = await labService.verifyLabResult(req.params.id, req);
  sendSuccess(req, res, data, 'Laboratory results verified and ordering physician notified');
});

export const getLabReport = asyncHandler(async (req: Request, res: Response) => {
  const report = await labService.getLabReport(req.params.id);
  sendSuccess(req, res, report, 'Laboratory report retrieved');
});
