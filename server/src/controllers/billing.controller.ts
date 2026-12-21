import { Request, Response } from 'express';
import * as billingService from '../services/billing.service';
import * as stripeService from '../services/stripe.service';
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

export const submitPatientPayment = asyncHandler(async (req: Request, res: Response) => {
  const payment = await billingService.submitPatientPayment(req.body, req);
  sendSuccess(req, res, payment, 'Payment submitted and awaiting accountant verification', 201);
});

export const verifyPatientPayment = asyncHandler(async (req: Request, res: Response) => {
  const result = await billingService.verifyPatientPayment(req.params.id, req.body, req);
  const msg =
    req.body.decision === 'Approve'
      ? 'Payment verified and invoice updated'
      : 'Payment submission declined';
  sendSuccess(req, res, result, msg);
});

export const refundPayment = asyncHandler(async (req: Request, res: Response) => {
  const result = await billingService.refundPayment(req.params.id, req.body, req);
  sendSuccess(req, res, result, 'Payment refunded');
});

export const createStripeCheckout = asyncHandler(async (req: Request, res: Response) => {
  const result = await stripeService.createInvoiceStripeCheckoutSession(req.body, req);
  sendSuccess(req, res, result, 'Stripe checkout session initialized', 201);
});

export const confirmStripeCheckout = asyncHandler(async (req: Request, res: Response) => {
  const result = await stripeService.confirmStripeCheckoutSession(req.body.sessionId, req);
  sendSuccess(req, res, result, 'Online payment verified and receipt recorded');
});

export const processOnlineGatewayPayment = asyncHandler(async (req: Request, res: Response) => {
  const result = await stripeService.processOnlineGatewayPayment(req.body, req);
  sendSuccess(req, res, result, 'Online payment completed and official receipt issued', 201);
});
