import { Request, Response } from 'express';
import * as staffService from '../services/staff.service';
import { sendSuccess } from '../utils/apiResponse';
import { asyncHandler } from '../utils/asyncHandler';

export const listEmployees = asyncHandler(async (req: Request, res: Response) => {
  const result = await staffService.listEmployees(req.query as Record<string, unknown>);
  sendSuccess(req, res, result.items, 'Employees retrieved', 200, result.pagination);
});

export const createEmployee = asyncHandler(async (req: Request, res: Response) => {
  const created = await staffService.createEmployee(req.body, req);
  sendSuccess(req, res, created, 'Employee registered', 201);
});

export const updateEmployee = asyncHandler(async (req: Request, res: Response) => {
  const updated = await staffService.updateEmployee(req.params.id, req.body, req);
  sendSuccess(req, res, updated, 'Employee updated');
});

export const listAttendance = asyncHandler(async (req: Request, res: Response) => {
  const result = await staffService.listAttendance(req.query as Record<string, unknown>, req);
  sendSuccess(req, res, result.items, 'Attendance retrieved', 200, result.pagination);
});

export const recordAttendance = asyncHandler(async (req: Request, res: Response) => {
  const created = await staffService.recordAttendance(req.body, req);
  sendSuccess(req, res, created, 'Attendance recorded', 201);
});

export const listLeaves = asyncHandler(async (req: Request, res: Response) => {
  const result = await staffService.listLeaves(req.query as Record<string, unknown>, req);
  sendSuccess(req, res, result.items, 'Leave records retrieved', 200, result.pagination);
});

export const requestLeave = asyncHandler(async (req: Request, res: Response) => {
  const created = await staffService.requestLeave(req.body, req);
  sendSuccess(req, res, created, 'Leave request submitted', 201);
});

export const reviewLeave = asyncHandler(async (req: Request, res: Response) => {
  const reviewed = await staffService.reviewLeave(req.params.id, req.body, req);
  sendSuccess(req, res, reviewed, `Leave request ${String(req.body.status).toLowerCase()}`);
});
