import { Request, Response } from 'express';
import * as doctorService from '../services/doctor.service';
import { BadRequestError } from '../utils/AppError';
import { sendSuccess } from '../utils/apiResponse';
import { asyncHandler } from '../utils/asyncHandler';

export const list = asyncHandler(async (req: Request, res: Response) => {
  const result = await doctorService.listDoctors(req.query as Record<string, unknown>);
  sendSuccess(req, res, result.items, 'Doctors retrieved', 200, result.pagination);
});

export const getOne = asyncHandler(async (req: Request, res: Response) => {
  const doctor = await doctorService.getDoctorById(req.params.id);
  sendSuccess(req, res, doctor, 'Doctor profile retrieved');
});

export const create = asyncHandler(async (req: Request, res: Response) => {
  const created = await doctorService.createDoctor(req.body, req);
  sendSuccess(req, res, created, 'Doctor profile created successfully', 201);
});

export const update = asyncHandler(async (req: Request, res: Response) => {
  const updated = await doctorService.updateDoctor(req.params.id, req.body, req);
  sendSuccess(req, res, updated, 'Doctor profile updated');
});

export const updateSchedule = asyncHandler(async (req: Request, res: Response) => {
  const updated = await doctorService.updateDoctorSchedule(req.params.id, req.body, req);
  sendSuccess(req, res, updated, 'Doctor schedule updated');
});

export const getAvailableSlots = asyncHandler(async (req: Request, res: Response) => {
  const dateStr = typeof req.query.date === 'string' ? req.query.date : '';
  if (!dateStr) throw new BadRequestError('Query parameter date (YYYY-MM-DD) is required');
  const data = await doctorService.getAvailableSlotsForDate(req.params.id, dateStr);
  sendSuccess(req, res, data, 'Available slots calculated');
});
