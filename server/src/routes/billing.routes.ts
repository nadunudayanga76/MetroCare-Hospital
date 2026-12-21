import { Router } from 'express';
import { PERMISSIONS } from '../constants/permissions';
import * as billingController from '../controllers/billing.controller';
import { authenticate } from '../middlewares/auth.middleware';
import { authorizePermission } from '../middlewares/rbac.middleware';
import { validateRequest } from '../middlewares/validate.middleware';
import {
  confirmStripeCheckoutSchema,
  createInvoiceSchema,
  createStripeCheckoutSchema,
  processOnlineGatewayPaymentSchema,
  recordPaymentSchema,
  refundPaymentSchema,
  submitPatientPaymentSchema,
  verifyPaymentSchema
} from '../validators/pharmacyBilling.validator';

export const invoiceRouter = Router();
invoiceRouter.use(authenticate);

invoiceRouter.get('/', authorizePermission(PERMISSIONS.INVOICES_READ), billingController.listInvoices);
invoiceRouter.get(
  '/unbilled-charges/:patientId',
  authorizePermission(PERMISSIONS.INVOICES_CREATE),
  billingController.getUnbilledCharges
);
invoiceRouter.post(
  '/',
  authorizePermission(PERMISSIONS.INVOICES_CREATE),
  validateRequest(createInvoiceSchema),
  billingController.createInvoice
);
invoiceRouter.get('/:id', authorizePermission(PERMISSIONS.INVOICES_READ), billingController.getInvoice);
invoiceRouter.patch(
  '/:id/cancel',
  authorizePermission(PERMISSIONS.INVOICES_CANCEL),
  billingController.cancelInvoice
);

export const paymentRouter = Router();
paymentRouter.use(authenticate);

paymentRouter.get('/', authorizePermission(PERMISSIONS.PAYMENTS_READ), billingController.listPayments);
paymentRouter.post(
  '/',
  authorizePermission(PERMISSIONS.PAYMENTS_RECORD),
  validateRequest(recordPaymentSchema),
  billingController.recordPayment
);
paymentRouter.post(
  '/patient-submit',
  authorizePermission(PERMISSIONS.PAYMENTS_READ),
  validateRequest(submitPatientPaymentSchema),
  billingController.submitPatientPayment
);
paymentRouter.post(
  '/stripe/checkout-session',
  authorizePermission([PERMISSIONS.PAYMENTS_READ, PERMISSIONS.PAYMENTS_RECORD]),
  validateRequest(createStripeCheckoutSchema),
  billingController.createStripeCheckout
);
paymentRouter.post(
  '/stripe/confirm',
  authorizePermission([PERMISSIONS.PAYMENTS_READ, PERMISSIONS.PAYMENTS_RECORD]),
  validateRequest(confirmStripeCheckoutSchema),
  billingController.confirmStripeCheckout
);
paymentRouter.post(
  '/online-checkout',
  authorizePermission([PERMISSIONS.PAYMENTS_READ, PERMISSIONS.PAYMENTS_RECORD]),
  validateRequest(processOnlineGatewayPaymentSchema),
  billingController.processOnlineGatewayPayment
);
paymentRouter.patch(
  '/:id/verify',
  authorizePermission(PERMISSIONS.PAYMENTS_RECORD),
  validateRequest(verifyPaymentSchema),
  billingController.verifyPatientPayment
);
paymentRouter.post(
  '/:id/refund',
  authorizePermission(PERMISSIONS.PAYMENTS_REFUND),
  validateRequest(refundPaymentSchema),
  billingController.refundPayment
);
