import { Request, Response } from 'express';
import * as billingService from '../services/billing.service';
import { sendSuccess } from '../utils/apiResponse';
import { asyncHandler } from '../utils/asyncHandler';

export const getUnbilledCharges = asyncHandler(async (req: Request, res: Response) => {
  const data = await billingService.getUnbilledChargesForPatient(req.params.patientId);
  sendSuccess(req, res, data, 'Unbilled hospital charges retrieved');
});

export const listInvoices = asyncHandler(async (req: Request, res: Response) => {
  const result = await billingService.listInvoices(req.query as Record<string, unknown>, req);
  sendSuccess(req, res, result.items, 'Invoices retrieved', 200, result.pagination);
});

export const getInvoice = asyncHandler(async (req: Request, res: Response) => {
  const detail = await billingService.getInvoiceDetail(req.params.id, req);
  sendSuccess(req, res, detail, 'Invoice details retrieved');
});

export const createInvoice = asyncHandler(async (req: Request, res: Response) => {
  const created = await billingService.createInvoice(req.body, req);
  sendSuccess(req, res, created, 'Invoice generated successfully', 201);
});

export const cancelInvoice = asyncHandler(async (req: Request, res: Response) => {
  const cancelled = await billingService.cancelInvoice(req.params.id, req);
  sendSuccess(req, res, cancelled, 'Invoice cancelled');
});

export const listPayments = asyncHandler(async (req: Request, res: Response) => {
  const result = await billingService.listPayments(req.query as Record<string, unknown>, req);
  sendSuccess(req, res, result.items, 'Payments retrieved', 200, result.pagination);
});

export const recordPayment = asyncHandler(async (req: Request, res: Response) => {
  const result = await billingService.recordPayment(req.body, req);
  sendSuccess(req, res, result, 'Payment recorded successfully', 201);
});

export const refundPayment = asyncHandler(async (req: Request, res: Response) => {
  const result = await billingService.refundPayment(req.params.id, req.body, req);
  sendSuccess(req, res, result, 'Payment refunded');
});
