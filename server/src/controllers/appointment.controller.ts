import { Request, Response } from 'express';
import { AppointmentStatus } from '../constants/statuses';
import * as appointmentService from '../services/appointment.service';
import { sendSuccess } from '../utils/apiResponse';
import { asyncHandler } from '../utils/asyncHandler';

export const list = asyncHandler(async (req: Request, res: Response) => {
  const result = await appointmentService.listAppointments(req.query as Record<string, unknown>, req);
  sendSuccess(req, res, result.items, 'Appointments retrieved', 200, result.pagination);
});

export const getOne = asyncHandler(async (req: Request, res: Response) => {
  const appt = await appointmentService.getAppointmentById(req.params.id, req);
  sendSuccess(req, res, appt, 'Appointment details retrieved');
});

export const book = asyncHandler(async (req: Request, res: Response) => {
  const created = await appointmentService.bookAppointment(req.body, req);
  sendSuccess(req, res, created, 'Appointment booked successfully', 201);
});

export const reschedule = asyncHandler(async (req: Request, res: Response) => {
  const updated = await appointmentService.rescheduleAppointment(req.params.id, req.body, req);
  sendSuccess(req, res, updated, 'Appointment rescheduled');
});

export const updateStatus = asyncHandler(async (req: Request, res: Response) => {
  const { status, note } = req.body as { status: AppointmentStatus; note?: string };
  const updated = await appointmentService.updateAppointmentStatus(req.params.id, status, note, req);
  sendSuccess(req, res, updated, `Appointment marked as ${status}`);
});

export const cancel = asyncHandler(async (req: Request, res: Response) => {
  const { reason } = req.body as { reason: string };
  const updated = await appointmentService.cancelAppointment(req.params.id, reason, req);
  sendSuccess(req, res, updated, 'Appointment cancelled');
});
