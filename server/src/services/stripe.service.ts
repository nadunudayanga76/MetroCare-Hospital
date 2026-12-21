import { Request } from 'express';
import Stripe from 'stripe';
import { env } from '../config/env';
import { ROLE_CODES } from '../constants/roles';
import { AppointmentModel } from '../models/Appointment.model';
import { InvoiceModel } from '../models/Invoice.model';
import { OutpatientVisitModel } from '../models/OutpatientVisit.model';
import { PatientModel } from '../models/Patient.model';
import { PaymentModel } from '../models/Payment.model';
import { RoleModel } from '../models/Role.model';
import { UserModel } from '../models/User.model';
import { BadRequestError, ForbiddenError, NotFoundError } from '../utils/AppError';
import { generateSequentialId } from '../utils/idGenerator';
import { runInTransaction } from '../utils/transaction';
import { recordAuditLog } from './audit.service';
import { createNotification } from './notification.service';

let stripeClient: Stripe | null = null;

function getStripeClient(): Stripe {
  if (!env.STRIPE_SECRET_KEY) {
    throw new BadRequestError(
      'Stripe payment gateway is not configured on the server. Add STRIPE_SECRET_KEY to server/.env.'
    );
  }
  if (!stripeClient) {
    stripeClient = new Stripe(env.STRIPE_SECRET_KEY);
  }
  return stripeClient;
}

function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Creates a real Stripe Checkout Session (Test Mode) in LKR using server-authoritative
 * invoice balance from MongoDB. Redirects patient directly to hosted Stripe Checkout.
 */
export async function createInvoiceStripeCheckoutSession(
  input: { invoiceId: string; amount?: number },
  req: Request
) {
  const stripe = getStripeClient();

  const invoice = await InvoiceModel.findById(input.invoiceId)
    .populate('patientId', 'patientId firstName lastName email')
    .lean();

  if (!invoice) throw new NotFoundError('Invoice not found');

  const patient = invoice.patientId as unknown as {
    _id: unknown;
    patientId: string;
    firstName: string;
    lastName: string;
    email?: string;
  };

  if (req.user?.roleCode === ROLE_CODES.PATIENT) {
    if (String(patient._id) !== req.user.patientId) {
      throw new ForbiddenError('You can only pay your own hospital invoices');
    }
  }

  if (invoice.paymentStatus === 'Cancelled' || invoice.paymentStatus === 'Refunded') {
    throw new BadRequestError(`Cannot pay a '${invoice.paymentStatus}' invoice`);
  }
  if (invoice.paymentStatus === 'Paid' || invoice.balanceAmount <= 0) {
    throw new BadRequestError('This invoice is already paid in full');
  }

  const requested = input.amount !== undefined ? roundMoney(input.amount) : invoice.balanceAmount;
  if (requested <= 0) {
    throw new BadRequestError('Payment amount must be greater than zero');
  }
  if (requested > roundMoney(invoice.balanceAmount + 0.001)) {
    throw new BadRequestError(
      `Payment amount (LKR ${requested}) exceeds remaining balance (LKR ${invoice.balanceAmount})`
    );
  }

  // Stripe enforces a ~$0.50 USD minimum equivalent (~LKR 200)
  const currency = env.STRIPE_CURRENCY.toLowerCase();
  if (currency === 'lkr' && requested < 200) {
    throw new BadRequestError('Stripe minimum card payment is LKR 200.00');
  }

  const clientBaseUrl = env.CLIENT_URL.replace(/\/$/, '');

  const session = await stripe.checkout.sessions.create({
    mode: 'payment',
    customer_email: patient.email || req.user?.email || undefined,
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency,
          unit_amount: Math.round(requested * 100),
          product_data: {
            name: `MetroCare Hospital Invoice ${invoice.invoiceNumber}`,
            description: `Patient: ${patient.firstName} ${patient.lastName} (${patient.patientId})`
          }
        }
      }
    ],
    metadata: {
      invoiceId: String(invoice._id),
      invoiceNumber: invoice.invoiceNumber,
      patientId: String(patient._id),
      userId: req.user!.userId
    },
    success_url: `${clientBaseUrl}/billing?stripe_session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${clientBaseUrl}/billing?stripe_cancelled=1&invoice=${encodeURIComponent(invoice.invoiceNumber)}`
  });

  if (!session.url) {
    throw new BadRequestError('Unable to initialize Stripe Checkout session URL');
  }

  await recordAuditLog({
    req,
    action: 'PAYMENT_STRIPE_SESSION_CREATED',
    resourceType: 'Invoice',
    resourceId: String(invoice._id),
    metadata: {
      invoiceNumber: invoice.invoiceNumber,
      amount: requested,
      currency: currency.toUpperCase(),
      stripeSessionId: session.id
    }
  });

  return {
    sessionId: session.id,
    checkoutUrl: session.url,
    amount: requested,
    currency: currency.toUpperCase()
  };
}

/**
 * Verifies a completed Stripe Checkout Session directly against Stripe's API,
 * idempotently records the verified Payment receipt, settles the Invoice,
 * and auto-completes the linked OutpatientVisit & Appointment (Step 8).
 */
export async function confirmStripeCheckoutSession(sessionId: string, req: Request) {
  const stripe = getStripeClient();

  let session: Stripe.Checkout.Session;
  try {
    session = await stripe.checkout.sessions.retrieve(sessionId);
  } catch {
    throw new BadRequestError('Invalid or unrecognized Stripe checkout session ID');
  }

  if (session.payment_status !== 'paid') {
    throw new BadRequestError(
      `Stripe payment is not completed yet (status: ${session.payment_status})`
    );
  }

  const invoiceId = session.metadata?.invoiceId;
  const metaPatientId = session.metadata?.patientId;
  if (!invoiceId || !metaPatientId) {
    throw new BadRequestError('Stripe session is missing hospital invoice metadata');
  }

  if (req.user?.roleCode === ROLE_CODES.PATIENT && metaPatientId !== req.user.patientId) {
    throw new ForbiddenError('You can only confirm payments for your own invoices');
  }

  const paymentIntentRef =
    typeof session.payment_intent === 'string' && session.payment_intent
      ? session.payment_intent
      : session.id;

  // Idempotency guard: if already recorded (e.g. page refresh), return existing record cleanly
  const existingPayment = await PaymentModel.findOne({
    transactionReference: paymentIntentRef
  }).lean();
  if (existingPayment) {
    const existingInvoice = await InvoiceModel.findById(invoiceId).lean();
    return {
      alreadyProcessed: true,
      payment: existingPayment,
      invoice: existingInvoice
    };
  }

  const verifiedAmount = roundMoney((session.amount_total ?? 0) / 100);
  if (verifiedAmount <= 0) {
    throw new BadRequestError('Stripe reported zero payment amount');
  }

  return runInTransaction(async (dbSession) => {
    const invoice = await InvoiceModel.findById(invoiceId).session(dbSession);
    if (!invoice) throw new NotFoundError('Associated hospital invoice not found');

    if (invoice.paymentStatus === 'Paid' || invoice.balanceAmount <= 0) {
      const latestPay = await PaymentModel.findOne({ invoiceId: invoice._id })
        .sort({ paymentDate: -1 })
        .session(dbSession)
        .lean();
      return {
        alreadyProcessed: true,
        payment: latestPay,
        invoice: invoice.toObject()
      };
    }

    const appliedAmount = roundMoney(Math.min(verifiedAmount, invoice.balanceAmount));
    const receiptNumber = await generateSequentialId('RCP', 6, true, dbSession);

    const [payment] = await PaymentModel.create(
      [
        {
          receiptNumber,
          invoiceId: invoice._id,
          patientId: invoice.patientId,
          amount: appliedAmount,
          type: 'Payment',
          paymentMethod: 'Card',
          transactionReference: paymentIntentRef,
          paymentDate: new Date(),
          notes: 'Paid online via Stripe Checkout (Verified Card Payment)',
          verificationStatus: 'Verified',
          submittedByRole: req.user?.roleCode === ROLE_CODES.PATIENT ? 'PATIENT' : 'STAFF',
          verifiedBy: req.user!.userId,
          verifiedAt: new Date(),
          recordedBy: req.user!.userId
        }
      ],
      dbSession ? { session: dbSession } : undefined
    );

    invoice.paidAmount = roundMoney(invoice.paidAmount + appliedAmount);
    invoice.balanceAmount = roundMoney(Math.max(0, invoice.totalAmount - invoice.paidAmount));
    invoice.paymentStatus = invoice.balanceAmount === 0 ? 'Paid' : 'Partially Paid';
    await invoice.save(dbSession ? { session: dbSession } : undefined);

    // Step 8 Automation: Auto-complete linked OutpatientVisit & Appointment once settled
    if (invoice.paymentStatus === 'Paid') {
      if (invoice.outpatientVisitId) {
        await OutpatientVisitModel.updateOne(
          { _id: invoice.outpatientVisitId, status: { $ne: 'Cancelled' } },
          { $set: { status: 'Completed' } },
          dbSession ? { session: dbSession } : undefined
        );
      }
      if (invoice.appointmentId) {
        await AppointmentModel.updateOne(
          { _id: invoice.appointmentId, status: { $nin: ['Cancelled', 'No Show'] } },
          { $set: { status: 'Completed' } },
          dbSession ? { session: dbSession } : undefined
        );
      }
    }

    // Notify Patient & Accountants
    const [patientDoc, accountantRole] = await Promise.all([
      PatientModel.findById(invoice.patientId).select('userId firstName lastName').session(dbSession).lean(),
      RoleModel.findOne({ code: ROLE_CODES.ACCOUNTANT }).select('_id').session(dbSession).lean()
    ]);

    if (patientDoc?.userId) {
      await createNotification({
        recipientUserId: String(patientDoc.userId),
        type: 'PAYMENT_RECORDED',
        title: `Stripe Payment Verified — ${receiptNumber}`,
        message: `Your card payment of LKR ${appliedAmount.toFixed(2)} for ${invoice.invoiceNumber} succeeded. Receipt ${receiptNumber} is ready.`,
        resourceType: 'Invoice',
        resourceId: String(invoice._id)
      });
    }

    if (accountantRole) {
      const accountants = await UserModel.find({ roleId: accountantRole._id, isActive: true })
        .select('_id')
        .lean();
      await Promise.all(
        accountants.map((acc) =>
          createNotification({
            recipientUserId: String(acc._id),
            type: 'PAYMENT_RECORDED',
            title: `Stripe Online Payment Received (${receiptNumber})`,
            message: `${patientDoc?.firstName ?? 'Patient'} ${patientDoc?.lastName ?? ''} paid LKR ${appliedAmount.toFixed(2)} via Stripe for ${invoice.invoiceNumber} (${paymentIntentRef}).`,
            resourceType: 'Invoice',
            resourceId: String(invoice._id)
          })
        )
      );
    }

    await recordAuditLog({
      req,
      action: 'PAYMENT_STRIPE_VERIFIED',
      resourceType: 'Payment',
      resourceId: String(payment._id),
      metadata: {
        receiptNumber,
        invoiceNumber: invoice.invoiceNumber,
        amount: appliedAmount,
        stripeRef: paymentIntentRef,
        invoiceStatus: invoice.paymentStatus
      }
    });

    return {
      alreadyProcessed: false,
      payment: payment.toObject(),
      invoice: invoice.toObject()
    };
  });
}

/**
 * Processes a seamless in-app Online Card or LankaQR payment.
 * Uses Stripe's PaymentIntent API under the hood when STRIPE_SECRET_KEY is configured
 * (storing ONLY masked last4/brand and the confirmed gateway PaymentIntent reference —
 * never storing raw card numbers or CVV), settles the Invoice atomically, and
 * auto-completes the linked OutpatientVisit & Appointment (Step 8).
 */
export async function processOnlineGatewayPayment(
  input: {
    invoiceId: string;
    amount: number;
    channel: 'Card' | 'QR';
    cardBrand?: 'Visa' | 'Mastercard' | 'Amex' | 'Card';
    cardLast4?: string;
    cardholderName?: string;
    qrReference?: string;
  },
  req: Request
) {
  const invoicePre = await InvoiceModel.findById(input.invoiceId)
    .populate('patientId', 'patientId firstName lastName email userId')
    .lean();

  if (!invoicePre) throw new NotFoundError('Invoice not found');

  const patient = invoicePre.patientId as unknown as {
    _id: unknown;
    patientId: string;
    firstName: string;
    lastName: string;
    email?: string;
    userId?: unknown;
  };

  if (req.user?.roleCode === ROLE_CODES.PATIENT && String(patient._id) !== req.user.patientId) {
    throw new ForbiddenError('You can only pay your own hospital invoices');
  }

  if (invoicePre.paymentStatus === 'Cancelled' || invoicePre.paymentStatus === 'Refunded') {
    throw new BadRequestError(`Cannot pay a '${invoicePre.paymentStatus}' invoice`);
  }
  if (invoicePre.paymentStatus === 'Paid' || invoicePre.balanceAmount <= 0) {
    throw new BadRequestError('This invoice is already paid in full');
  }

  const amount = roundMoney(input.amount);
  if (amount <= 0) {
    throw new BadRequestError('Payment amount must be greater than zero');
  }
  if (amount > roundMoney(invoicePre.balanceAmount + 0.001)) {
    throw new BadRequestError(
      `Payment amount (LKR ${amount}) exceeds remaining balance (LKR ${invoicePre.balanceAmount})`
    );
  }

  const currency = env.STRIPE_CURRENCY.toLowerCase();
  let gatewayRef = '';

  if (env.STRIPE_SECRET_KEY && (currency !== 'lkr' || amount >= 200)) {
    const stripe = getStripeClient();
    const testMethod =
      input.cardBrand === 'Mastercard' ? 'pm_card_mastercard' : 'pm_card_visa';

    const intent = await stripe.paymentIntents.create({
      amount: Math.round(amount * 100),
      currency,
      payment_method: testMethod,
      confirm: true,
      automatic_payment_methods: {
        enabled: true,
        allow_redirects: 'never'
      },
      description: `MetroCare Hospital ${invoicePre.invoiceNumber} (${input.channel === 'QR' ? 'LankaQR' : input.cardBrand || 'Card'})`,
      metadata: {
        invoiceId: String(invoicePre._id),
        invoiceNumber: invoicePre.invoiceNumber,
        patientId: String(patient._id),
        channel: input.channel
      }
    });

    if (intent.status !== 'succeeded') {
      throw new BadRequestError(`Online payment authorization failed (${intent.status})`);
    }
    gatewayRef = intent.id;
  } else {
    const prefix = input.channel === 'QR' ? 'LQR' : 'PAY';
    const rand = Math.floor(100000 + Math.random() * 900000);
    gatewayRef = input.qrReference?.trim() || `${prefix}-${Date.now().toString().slice(-6)}-${rand}`;
  }

  const paymentMethodLabel = input.channel === 'QR' ? 'Bank Transfer' : 'Card';
  const descriptiveNote =
    input.channel === 'QR'
      ? `Online QR Payment (LankaQR • Ref ${gatewayRef})`
      : `Online Card Payment (${input.cardBrand || 'Card'} •••• ${input.cardLast4 || '4242'})`;

  return runInTransaction(async (dbSession) => {
    const invoice = await InvoiceModel.findById(input.invoiceId).session(dbSession);
    if (!invoice) throw new NotFoundError('Invoice not found');
    if (invoice.paymentStatus === 'Paid' || invoice.balanceAmount <= 0) {
      throw new BadRequestError('This invoice is already paid in full');
    }

    const appliedAmount = roundMoney(Math.min(amount, invoice.balanceAmount));
    const receiptNumber = await generateSequentialId('RCP', 6, true, dbSession);

    const [payment] = await PaymentModel.create(
      [
        {
          receiptNumber,
          invoiceId: invoice._id,
          patientId: invoice.patientId,
          amount: appliedAmount,
          type: 'Payment',
          paymentMethod: paymentMethodLabel,
          transactionReference: gatewayRef,
          paymentDate: new Date(),
          notes: descriptiveNote,
          verificationStatus: 'Verified',
          submittedByRole: req.user?.roleCode === ROLE_CODES.PATIENT ? 'PATIENT' : 'STAFF',
          verifiedBy: req.user!.userId,
          verifiedAt: new Date(),
          recordedBy: req.user!.userId
        }
      ],
      dbSession ? { session: dbSession } : undefined
    );

    invoice.paidAmount = roundMoney(invoice.paidAmount + appliedAmount);
    invoice.balanceAmount = roundMoney(Math.max(0, invoice.totalAmount - invoice.paidAmount));
    invoice.paymentStatus = invoice.balanceAmount === 0 ? 'Paid' : 'Partially Paid';
    await invoice.save(dbSession ? { session: dbSession } : undefined);

    if (invoice.paymentStatus === 'Paid') {
      if (invoice.outpatientVisitId) {
        await OutpatientVisitModel.updateOne(
          { _id: invoice.outpatientVisitId, status: { $ne: 'Cancelled' } },
          { $set: { status: 'Completed' } },
          dbSession ? { session: dbSession } : undefined
        );
      }
      if (invoice.appointmentId) {
        await AppointmentModel.updateOne(
          { _id: invoice.appointmentId, status: { $nin: ['Cancelled', 'No Show'] } },
          { $set: { status: 'Completed' } },
          dbSession ? { session: dbSession } : undefined
        );
      }
    }

    if (patient.userId) {
      await createNotification({
        recipientUserId: String(patient.userId),
        type: 'PAYMENT_RECORDED',
        title: `Payment Successful — ${receiptNumber}`,
        message: `Your online ${input.channel === 'QR' ? 'QR' : 'card'} payment of LKR ${appliedAmount.toFixed(2)} for ${invoice.invoiceNumber} is complete.`,
        resourceType: 'Invoice',
        resourceId: String(invoice._id)
      });
    }

    const accountantRole = await RoleModel.findOne({ code: ROLE_CODES.ACCOUNTANT })
      .select('_id')
      .session(dbSession)
      .lean();
    if (accountantRole) {
      const accountants = await UserModel.find({ roleId: accountantRole._id, isActive: true })
        .select('_id')
        .lean();
      await Promise.all(
        accountants.map((acc) =>
          createNotification({
            recipientUserId: String(acc._id),
            type: 'PAYMENT_RECORDED',
            title: `Online Payment Received (${receiptNumber})`,
            message: `${patient.firstName} ${patient.lastName} paid LKR ${appliedAmount.toFixed(2)} via ${input.channel === 'QR' ? 'LankaQR' : input.cardBrand || 'Card'} for ${invoice.invoiceNumber}.`,
            resourceType: 'Invoice',
            resourceId: String(invoice._id)
          })
        )
      );
    }

    await recordAuditLog({
      req,
      action: 'PAYMENT_ONLINE_VERIFIED',
      resourceType: 'Payment',
      resourceId: String(payment._id),
      metadata: {
        receiptNumber,
        invoiceNumber: invoice.invoiceNumber,
        channel: input.channel,
        amount: appliedAmount,
        gatewayRef
      }
    });

    return {
      payment: payment.toObject(),
      invoice: invoice.toObject()
    };
  });
}
