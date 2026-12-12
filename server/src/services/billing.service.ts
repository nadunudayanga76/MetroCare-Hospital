import { Request } from 'express';
import { env } from '../config/env';
import { ROLE_CODES } from '../constants/roles';
import { PaymentMethod } from '../constants/statuses';
import { AdmissionModel } from '../models/Admission.model';
import { AppointmentModel } from '../models/Appointment.model';
import { InvoiceModel } from '../models/Invoice.model';
import { ChargeType, InvoiceItemModel } from '../models/InvoiceItem.model';
import { LabRequestModel } from '../models/LabRequest.model';
import { OutpatientVisitModel } from '../models/OutpatientVisit.model';
import { PatientModel } from '../models/Patient.model';
import { PaymentModel } from '../models/Payment.model';
import { PrescriptionModel } from '../models/Prescription.model';
import { RoleModel } from '../models/Role.model';
import { UserModel } from '../models/User.model';
import { invoiceRepository } from '../repositories/invoice.repository';
import { BadRequestError, ConflictError, ForbiddenError, NotFoundError } from '../utils/AppError';
import { buildPaginationMeta } from '../utils/apiResponse';
import { generateSequentialId } from '../utils/idGenerator';
import { parsePagination } from '../utils/pagination';
import { runInTransaction } from '../utils/transaction';
import { recordAuditLog } from './audit.service';
import { createNotification } from './notification.service';

function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

export async function getUnbilledChargesForPatient(patientOrVisitIdentifier: string) {
  const trimmed = patientOrVisitIdentifier.trim();
  let patient = null;
  let visit = null;

  if (/^OPD-/i.test(trimmed)) {
    visit = await OutpatientVisitModel.findOne({ visitNumber: trimmed.toUpperCase() }).lean();
    if (!visit) throw new NotFoundError(`Visit '${trimmed}' not found`);
    patient = await PatientModel.findOne({ _id: visit.patientId, isDeleted: false }).lean();
  } else if (/^PAT-/i.test(trimmed)) {
    patient = await PatientModel.findOne({
      patientId: trimmed.toUpperCase(),
      isDeleted: false
    }).lean();
  } else if (/^[a-f\d]{24}$/i.test(trimmed)) {
    patient = await PatientModel.findOne({ _id: trimmed, isDeleted: false }).lean();
    if (!patient) {
      visit = await OutpatientVisitModel.findById(trimmed).lean();
      if (visit) {
        patient = await PatientModel.findOne({ _id: visit.patientId, isDeleted: false }).lean();
      }
    }
  }

  if (!patient) throw new NotFoundError('Patient or visit not found');

  const [appointments, labRequests, prescriptions, admissions] = await Promise.all([
    AppointmentModel.find({
      patientId: patient._id,
      isBilled: false,
      status: { $nin: ['Cancelled', 'No Show'] }
    })
      .populate({ path: 'doctorId', populate: { path: 'userId', select: 'firstName lastName' } })
      .lean(),
    LabRequestModel.find({
      patientId: patient._id,
      isBilled: false,
      status: { $ne: 'Cancelled' }
    })
      .populate('testId', 'name testCode price')
      .lean(),
    PrescriptionModel.find({
      patientId: patient._id,
      isBilled: false,
      status: { $in: ['Dispensed', 'Partially Dispensed'] }
    }).lean(),
    AdmissionModel.find({
      patientId: patient._id,
      isBilled: false,
      status: { $in: ['Admitted', 'Discharged'] }
    })
      .populate('wardId', 'name code dailyRate')
      .lean()
  ]);

  const charges = [
    ...appointments.map((a) => ({
      chargeType: 'Consultation' as ChargeType,
      referenceModel: 'Appointment' as const,
      referenceId: String(a._id),
      description: `Consultation (${a.appointmentNumber})`,
      quantity: 1,
      unitPrice: a.consultationFeeSnapshot
    })),
    ...labRequests.map((l) => {
      const test = l.testId as unknown as { name: string; testCode: string };
      return {
        chargeType: 'Laboratory' as ChargeType,
        referenceModel: 'LabRequest' as const,
        referenceId: String(l._id),
        description: `Lab Test: ${test?.name || 'Diagnostic'} (${l.requestNumber})`,
        quantity: 1,
        unitPrice: l.priceSnapshot
      };
    }),
    ...prescriptions.map((rx) => {
      const totalRxPrice = rx.items.reduce(
        (sum, item) => sum + item.quantityDispensed * (item.unitPriceSnapshot || 0),
        0
      );
      return {
        chargeType: 'Pharmacy' as ChargeType,
        referenceModel: 'Prescription' as const,
        referenceId: String(rx._id),
        description: `Pharmacy Dispensing (${rx.prescriptionNumber})`,
        quantity: 1,
        unitPrice: roundMoney(totalRxPrice)
      };
    }),
    ...admissions.map((adm) => {
      const end = adm.dischargeDate ? new Date(adm.dischargeDate) : new Date();
      const days = Math.max(
        1,
        Math.ceil((end.getTime() - new Date(adm.admissionDate).getTime()) / 86400_000)
      );
      const ward = adm.wardId as unknown as { name: string };
      return {
        chargeType: 'Admission' as ChargeType,
        referenceModel: 'Admission' as const,
        referenceId: String(adm._id),
        description: `Inpatient Stay: ${ward?.name || 'Ward'} (${adm.admissionNumber})`,
        quantity: days,
        unitPrice: adm.dailyRateSnapshot
      };
    })
  ];

  return { patient, visit, charges };
}

export async function listInvoices(query: Record<string, unknown>, req?: Request) {
  const { page, limit, skip, sort } = parsePagination(
    query,
    ['issueDate', 'dueDate', 'totalAmount', 'createdAt'],
    'issueDate',
    'desc'
  );

  const filter: Record<string, unknown> = {};
  if (req?.user?.roleCode === ROLE_CODES.PATIENT) {
    filter.patientId = req.user.patientId || '000000000000000000000000';
  } else if (typeof query.patientId === 'string' && query.patientId) {
    filter.patientId = query.patientId;
  }
  if (typeof query.paymentStatus === 'string' && query.paymentStatus) {
    filter.paymentStatus = query.paymentStatus;
  }

  const [items, totalItems] = await Promise.all([
    InvoiceModel.find(filter)
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .populate('patientId', 'patientId firstName lastName contactNumber')
      .populate('createdBy', 'firstName lastName')
      .lean(),
    InvoiceModel.countDocuments(filter)
  ]);

  return { items, pagination: buildPaginationMeta(page, limit, totalItems) };
}

export async function getInvoiceDetail(id: string, req?: Request) {
  const detail = await invoiceRepository.findFullInvoice(id);
  if (!detail) throw new NotFoundError('Invoice not found');

  if (req?.user?.roleCode === ROLE_CODES.PATIENT) {
    const invPatient = detail.patientId as unknown as { _id?: unknown } | unknown;
    const invPatientId =
      typeof invPatient === 'object' && invPatient !== null && '_id' in invPatient
        ? String((invPatient as { _id: unknown })._id)
        : String(invPatient);
    if (invPatientId !== req.user.patientId) {
      throw new ForbiddenError('Patients can only view their own invoices');
    }
  }

  return detail;
}

/**
 * Generates an invoice computing EVERY price and total strictly on the server.
 * Client-supplied unitPrice/total values for Appointment, LabRequest, Prescription,
 * and Admission references are completely ignored in favor of authoritative DB values.
 */
export async function createInvoice(
  input: {
    patientId: string;
    outpatientVisitId?: string;
    dueDate?: string;
    discountAmount?: number;
    discountReason?: string;
    taxRate?: number;
    notes?: string;
    items: Array<{
      chargeType: ChargeType;
      referenceModel?: 'Appointment' | 'LabRequest' | 'Prescription' | 'Admission' | 'Manual';
      referenceId?: string;
      description?: string;
      quantity?: number;
      manualUnitPrice?: number;
    }>;
  },
  req: Request
) {
  return runInTransaction(async (session) => {
    const patient = await PatientModel.findOne({ _id: input.patientId, isDeleted: false })
      .session(session)
      .lean();
    if (!patient) throw new NotFoundError('Patient not found');

    let linkedAppointmentId: string | null = null;
    let linkedVisitId: string | null = input.outpatientVisitId || null;
    let linkedAdmissionId: string | null = null;

    const resolvedItems: Array<{
      chargeType: ChargeType;
      referenceModel: 'Appointment' | 'LabRequest' | 'Prescription' | 'Admission' | 'Manual';
      referenceId: string | null;
      description: string;
      quantity: number;
      unitPrice: number;
      lineTotal: number;
    }> = [];

    for (const rawItem of input.items) {
      if (rawItem.referenceModel === 'Appointment' && rawItem.referenceId) {
        const appt = await AppointmentModel.findOne({
          _id: rawItem.referenceId,
          patientId: patient._id
        }).session(session);
        if (!appt) throw new NotFoundError('Referenced appointment not found for patient');
        if (appt.isBilled) throw new ConflictError(`Appointment ${appt.appointmentNumber} is already billed`);

        const unitPrice = roundMoney(appt.consultationFeeSnapshot);
        resolvedItems.push({
          chargeType: 'Consultation',
          referenceModel: 'Appointment',
          referenceId: String(appt._id),
          description: `Consultation (${appt.appointmentNumber})`,
          quantity: 1,
          unitPrice,
          lineTotal: unitPrice
        });
        appt.isBilled = true;
        await appt.save(session ? { session } : undefined);
        linkedAppointmentId = linkedAppointmentId || String(appt._id);
        if (!linkedVisitId) {
          const v = await OutpatientVisitModel.findOne({ appointmentId: appt._id })
            .select('_id')
            .session(session)
            .lean();
          if (v) linkedVisitId = String(v._id);
        }
      } else if (rawItem.referenceModel === 'LabRequest' && rawItem.referenceId) {
        const lab = await LabRequestModel.findOne({
          _id: rawItem.referenceId,
          patientId: patient._id
        })
          .populate('testId', 'name')
          .session(session);
        if (!lab) throw new NotFoundError('Referenced lab request not found for patient');
        if (lab.isBilled) throw new ConflictError(`Lab request ${lab.requestNumber} is already billed`);

        const unitPrice = roundMoney(lab.priceSnapshot);
        const testName = (lab.testId as unknown as { name?: string })?.name || 'Laboratory Test';
        resolvedItems.push({
          chargeType: 'Laboratory',
          referenceModel: 'LabRequest',
          referenceId: String(lab._id),
          description: `Lab: ${testName} (${lab.requestNumber})`,
          quantity: 1,
          unitPrice,
          lineTotal: unitPrice
        });
        lab.isBilled = true;
        await lab.save(session ? { session } : undefined);
        if (!linkedVisitId && lab.outpatientVisitId) {
          linkedVisitId = String(lab.outpatientVisitId);
        }
      } else if (rawItem.referenceModel === 'Prescription' && rawItem.referenceId) {
        const rx = await PrescriptionModel.findOne({
          _id: rawItem.referenceId,
          patientId: patient._id
        }).session(session);
        if (!rx) throw new NotFoundError('Referenced prescription not found for patient');
        if (rx.isBilled) throw new ConflictError(`Prescription ${rx.prescriptionNumber} is already billed`);

        const rxTotal = roundMoney(
          rx.items.reduce(
            (sum, it) => sum + it.quantityDispensed * (it.unitPriceSnapshot || 0),
            0
          )
        );
        if (rxTotal <= 0) {
          throw new BadRequestError(`Prescription ${rx.prescriptionNumber} has no dispensed billable items`);
        }

        resolvedItems.push({
          chargeType: 'Pharmacy',
          referenceModel: 'Prescription',
          referenceId: String(rx._id),
          description: `Pharmacy Dispensing (${rx.prescriptionNumber})`,
          quantity: 1,
          unitPrice: rxTotal,
          lineTotal: rxTotal
        });
        rx.isBilled = true;
        await rx.save(session ? { session } : undefined);
        if (!linkedVisitId && rx.outpatientVisitId) {
          linkedVisitId = String(rx.outpatientVisitId);
        }
      } else if (rawItem.referenceModel === 'Admission' && rawItem.referenceId) {
        const adm = await AdmissionModel.findOne({
          _id: rawItem.referenceId,
          patientId: patient._id
        })
          .populate('wardId', 'name')
          .session(session);
        if (!adm) throw new NotFoundError('Referenced admission not found for patient');
        if (adm.isBilled) throw new ConflictError(`Admission ${adm.admissionNumber} is already billed`);

        const end = adm.dischargeDate ? new Date(adm.dischargeDate) : new Date();
        const days = Math.max(
          1,
          Math.ceil((end.getTime() - new Date(adm.admissionDate).getTime()) / 86400_000)
        );
        const unitPrice = roundMoney(adm.dailyRateSnapshot);
        const wardName = (adm.wardId as unknown as { name?: string })?.name || 'Ward';
        resolvedItems.push({
          chargeType: 'Admission',
          referenceModel: 'Admission',
          referenceId: String(adm._id),
          description: `Inpatient Stay: ${wardName} (${adm.admissionNumber})`,
          quantity: days,
          unitPrice,
          lineTotal: roundMoney(days * unitPrice)
        });
        adm.isBilled = true;
        await adm.save(session ? { session } : undefined);
        linkedAdmissionId = linkedAdmissionId || String(adm._id);
      } else if (rawItem.chargeType === 'Other') {
        if (!rawItem.description || rawItem.manualUnitPrice === undefined || rawItem.manualUnitPrice < 0) {
          throw new BadRequestError('Manual hospital charge requires description and non-negative unit price');
        }
        const qty = Math.max(1, Math.floor(rawItem.quantity || 1));
        const unitPrice = roundMoney(rawItem.manualUnitPrice);
        resolvedItems.push({
          chargeType: 'Other',
          referenceModel: 'Manual',
          referenceId: null,
          description: rawItem.description.trim(),
          quantity: qty,
          unitPrice,
          lineTotal: roundMoney(qty * unitPrice)
        });
      } else {
        throw new BadRequestError(
          `Charge type '${rawItem.chargeType}' must reference an authoritative hospital record`
        );
      }
    }

    const subtotal = roundMoney(resolvedItems.reduce((sum, i) => sum + i.lineTotal, 0));
    const discountAmount = roundMoney(Math.max(0, input.discountAmount || 0));
    if (discountAmount > subtotal) {
      throw new BadRequestError('Discount amount cannot exceed invoice subtotal');
    }

    const taxable = roundMoney(subtotal - discountAmount);
    const taxRate = input.taxRate !== undefined ? input.taxRate : env.DEFAULT_TAX_RATE;
    const taxAmount = roundMoney((taxable * taxRate) / 100);
    const totalAmount = roundMoney(taxable + taxAmount);

    const invoiceNumber = await generateSequentialId('INV', 6, true, session);
    const dueDate = input.dueDate
      ? new Date(input.dueDate)
      : new Date(Date.now() + 14 * 86400_000);

    const [invoice] = await InvoiceModel.create(
      [
        {
          invoiceNumber,
          patientId: patient._id,
          appointmentId: linkedAppointmentId,
          outpatientVisitId: linkedVisitId,
          admissionId: linkedAdmissionId,
          issueDate: new Date(),
          dueDate,
          subtotal,
          discountAmount,
          discountReason: input.discountReason,
          taxRate,
          taxAmount,
          totalAmount,
          paidAmount: 0,
          balanceAmount: totalAmount,
          paymentStatus: totalAmount === 0 ? 'Paid' : 'Pending',
          notes: input.notes,
          createdBy: req.user!.userId
        }
      ],
      session ? { session } : undefined
    );

    await InvoiceItemModel.create(
      resolvedItems.map((it) => ({
        invoiceId: invoice._id,
        ...it
      })),
      session ? { session, ordered: true } : undefined
    );

    await recordAuditLog({
      req,
      action: 'INVOICE_CREATED',
      resourceType: 'Invoice',
      resourceId: String(invoice._id),
      metadata: { invoiceNumber, totalAmount, itemCount: resolvedItems.length }
    });

    return {
      ...invoice.toObject(),
      items: resolvedItems
    };
  });
}

export async function cancelInvoice(invoiceId: string, req: Request) {
  const invoice = await InvoiceModel.findById(invoiceId);
  if (!invoice) throw new NotFoundError('Invoice not found');
  if (invoice.paidAmount > 0) {
    throw new BadRequestError('Cannot cancel an invoice that already has recorded payments; issue a refund instead');
  }
  invoice.paymentStatus = 'Cancelled';
  invoice.balanceAmount = 0;
  await invoice.save();

  await recordAuditLog({
    req,
    action: 'INVOICE_CANCELLED',
    resourceType: 'Invoice',
    resourceId: invoiceId,
    metadata: { invoiceNumber: invoice.invoiceNumber }
  });

  return invoice.toObject();
}

export async function listPayments(query: Record<string, unknown>, req?: Request) {
  const { page, limit, skip } = parsePagination(query, ['paymentDate', 'amount'], 'paymentDate', 'desc');
  const filter: Record<string, unknown> = {};
  if (req?.user?.roleCode === ROLE_CODES.PATIENT) {
    filter.patientId = req.user.patientId || '000000000000000000000000';
  }
  if (typeof query.invoiceId === 'string' && query.invoiceId) filter.invoiceId = query.invoiceId;
  if (typeof query.paymentMethod === 'string' && query.paymentMethod) {
    filter.paymentMethod = query.paymentMethod;
  }
  if (typeof query.verificationStatus === 'string' && query.verificationStatus) {
    filter.verificationStatus = query.verificationStatus;
  }

  const [items, totalItems] = await Promise.all([
    PaymentModel.find(filter)
      .sort({ paymentDate: -1 })
      .skip(skip)
      .limit(limit)
      .populate('invoiceId', 'invoiceNumber totalAmount balanceAmount paymentStatus')
      .populate('patientId', 'patientId firstName lastName')
      .populate('recordedBy', 'firstName lastName')
      .populate('verifiedBy', 'firstName lastName')
      .lean(),
    PaymentModel.countDocuments(filter)
  ]);

  return { items, pagination: buildPaginationMeta(page, limit, totalItems) };
}

export async function recordPayment(
  input: {
    invoiceId: string;
    amount: number;
    paymentMethod: PaymentMethod;
    transactionReference?: string;
    notes?: string;
  },
  req: Request
) {
  return runInTransaction(async (session) => {
    const invoice = await InvoiceModel.findById(input.invoiceId).session(session);
    if (!invoice) throw new NotFoundError('Invoice not found');

    if (invoice.paymentStatus === 'Cancelled' || invoice.paymentStatus === 'Refunded') {
      throw new BadRequestError(`Cannot record payment on a '${invoice.paymentStatus}' invoice`);
    }
    if (invoice.paymentStatus === 'Paid' || invoice.balanceAmount <= 0) {
      throw new BadRequestError('Invoice is already paid in full');
    }

    const amount = roundMoney(input.amount);
    if (amount <= 0) throw new BadRequestError('Payment amount must be greater than zero');
    if (amount > roundMoney(invoice.balanceAmount + 0.001)) {
      throw new BadRequestError(
        `Payment amount (LKR ${amount}) exceeds remaining balance (LKR ${invoice.balanceAmount})`
      );
    }

    const receiptNumber = await generateSequentialId('RCP', 6, true, session);

    const [payment] = await PaymentModel.create(
      [
        {
          receiptNumber,
          invoiceId: invoice._id,
          patientId: invoice.patientId,
          amount,
          type: 'Payment',
          paymentMethod: input.paymentMethod,
          transactionReference: input.transactionReference,
          paymentDate: new Date(),
          notes: input.notes,
          recordedBy: req.user!.userId
        }
      ],
      session ? { session } : undefined
    );

    invoice.paidAmount = roundMoney(invoice.paidAmount + amount);
    invoice.balanceAmount = roundMoney(Math.max(0, invoice.totalAmount - invoice.paidAmount));
    invoice.paymentStatus = invoice.balanceAmount === 0 ? 'Paid' : 'Partially Paid';
    await invoice.save(session ? { session } : undefined);

    // Step 8 Automation: Mark linked outpatient visit & appointment Completed once settled
    if (invoice.paymentStatus === 'Paid') {
      if (invoice.outpatientVisitId) {
        await OutpatientVisitModel.updateOne(
          { _id: invoice.outpatientVisitId, status: { $ne: 'Cancelled' } },
          { $set: { status: 'Completed' } },
          session ? { session } : undefined
        );
      }
      if (invoice.appointmentId) {
        await AppointmentModel.updateOne(
          { _id: invoice.appointmentId, status: { $nin: ['Cancelled', 'No Show'] } },
          { $set: { status: 'Completed' } },
          session ? { session } : undefined
        );
      }
    }

    await recordAuditLog({
      req,
      action: 'PAYMENT_RECORDED',
      resourceType: 'Payment',
      resourceId: String(payment._id),
      metadata: {
        receiptNumber,
        invoiceNumber: invoice.invoiceNumber,
        amount,
        paymentMethod: input.paymentMethod,
        invoiceStatus: invoice.paymentStatus
      }
    });

    return { payment: payment.toObject(), invoice: invoice.toObject() };
  });
}

export async function refundPayment(
  paymentId: string,
  input: { reason: string },
  req: Request
) {
  return runInTransaction(async (session) => {
    const original = await PaymentModel.findById(paymentId).session(session);
    if (!original) throw new NotFoundError('Payment record not found');
    if (original.type !== 'Payment') {
      throw new BadRequestError('Only completed payment entries can be refunded');
    }

    const invoice = await InvoiceModel.findById(original.invoiceId).session(session);
    if (!invoice) throw new NotFoundError('Associated invoice not found');

    const receiptNumber = await generateSequentialId('RCP', 6, true, session);
    const [refund] = await PaymentModel.create(
      [
        {
          receiptNumber,
          invoiceId: invoice._id,
          patientId: invoice.patientId,
          amount: original.amount,
          type: 'Refund',
          paymentMethod: original.paymentMethod,
          transactionReference: `REFUND:${original.receiptNumber}`,
          paymentDate: new Date(),
          notes: input.reason.trim(),
          recordedBy: req.user!.userId
        }
      ],
      session ? { session } : undefined
    );

    invoice.paidAmount = roundMoney(Math.max(0, invoice.paidAmount - original.amount));
    invoice.balanceAmount = roundMoney(Math.max(0, invoice.totalAmount - invoice.paidAmount));
    invoice.paymentStatus = invoice.paidAmount === 0 ? 'Refunded' : 'Partially Paid';
    await invoice.save(session ? { session } : undefined);

    await recordAuditLog({
      req,
      action: 'PAYMENT_REFUNDED',
      resourceType: 'Payment',
      resourceId: String(refund._id),
      metadata: { originalReceipt: original.receiptNumber, amount: original.amount }
    });

    return { refund: refund.toObject(), invoice: invoice.toObject() };
  });
}

/**
 * Step 7A: Patient submits an online payment from their Patient Portal.
 * The payment starts in 'Pending Verification' so an Accountant must verify it
 * before the invoice is settled and the visit is completed.
 */
export async function submitPatientPayment(
  input: {
    invoiceId: string;
    amount: number;
    paymentMethod: PaymentMethod;
    transactionReference: string;
    notes?: string;
  },
  req: Request
) {
  if (req.user?.roleCode !== ROLE_CODES.PATIENT || !req.user.patientId) {
    throw new ForbiddenError('Only logged-in Patients may submit portal payments through this endpoint');
  }

  const invoice = await InvoiceModel.findById(input.invoiceId);
  if (!invoice) throw new NotFoundError('Invoice not found');

  if (String(invoice.patientId) !== req.user.patientId) {
    throw new ForbiddenError('You can only submit payments for your own invoices');
  }

  if (invoice.paymentStatus === 'Cancelled' || invoice.paymentStatus === 'Refunded') {
    throw new BadRequestError(`Cannot submit payment on a '${invoice.paymentStatus}' invoice`);
  }
  if (invoice.paymentStatus === 'Paid' || invoice.balanceAmount <= 0) {
    throw new BadRequestError('This invoice is already paid in full');
  }

  const amount = roundMoney(input.amount);
  if (amount <= 0) throw new BadRequestError('Payment amount must be greater than zero');

  // Guard against submitting more than remaining balance across pending submissions
  const pendingAgg = await PaymentModel.aggregate([
    {
      $match: {
        invoiceId: invoice._id,
        type: 'Payment',
        verificationStatus: 'Pending Verification'
      }
    },
    { $group: { _id: null, pendingTotal: { $sum: '$amount' } } }
  ]);
  const alreadyPending = roundMoney(pendingAgg[0]?.pendingTotal ?? 0);
  const availableToSubmit = roundMoney(invoice.balanceAmount - alreadyPending);

  if (amount > roundMoney(availableToSubmit + 0.001)) {
    throw new BadRequestError(
      alreadyPending > 0
        ? `You already have LKR ${alreadyPending} pending accountant verification. Maximum additional amount is LKR ${Math.max(0, availableToSubmit)}.`
        : `Payment amount (LKR ${amount}) exceeds remaining balance (LKR ${invoice.balanceAmount})`
    );
  }

  const receiptNumber = await generateSequentialId('RCP', 6, true);
  const payment = await PaymentModel.create({
    receiptNumber,
    invoiceId: invoice._id,
    patientId: invoice.patientId,
    amount,
    type: 'Payment',
    paymentMethod: input.paymentMethod,
    transactionReference: input.transactionReference.trim(),
    paymentDate: new Date(),
    notes: input.notes?.trim(),
    verificationStatus: 'Pending Verification',
    submittedByRole: 'PATIENT',
    recordedBy: req.user.userId
  });

  // Notify active Accountants so they can verify & approve the patient's payment
  const accountantRole = await RoleModel.findOne({ code: ROLE_CODES.ACCOUNTANT }).select('_id').lean();
  if (accountantRole) {
    const accountants = await UserModel.find({ roleId: accountantRole._id, isActive: true })
      .select('_id')
      .lean();
    await Promise.all(
      accountants.map((acc) =>
        createNotification({
          recipientUserId: String(acc._id),
          type: 'PAYMENT_RECORDED',
          title: `Patient Payment Pending Verification (${receiptNumber})`,
          message: `${req.user!.firstName} ${req.user!.lastName} submitted LKR ${amount.toFixed(2)} via ${input.paymentMethod} (Ref: ${input.transactionReference.trim()}) for ${invoice.invoiceNumber}.`,
          resourceType: 'Payment',
          resourceId: String(payment._id)
        })
      )
    );
  }

  await recordAuditLog({
    req,
    action: 'PAYMENT_SUBMITTED_BY_PATIENT',
    resourceType: 'Payment',
    resourceId: String(payment._id),
    metadata: {
      receiptNumber,
      invoiceNumber: invoice.invoiceNumber,
      amount,
      paymentMethod: input.paymentMethod
    }
  });

  return payment.toObject();
}

/**
 * Step 7B: Accountant verifies (Approves or Rejects) a patient-submitted payment.
 * Approving updates the Invoice balance atomically and auto-completes the linked Visit when Paid.
 */
export async function verifyPatientPayment(
  paymentId: string,
  input: { decision: 'Approve' | 'Reject'; reason?: string },
  req: Request
) {
  return runInTransaction(async (session) => {
    const payment = await PaymentModel.findById(paymentId).session(session);
    if (!payment) throw new NotFoundError('Payment submission not found');

    if (payment.verificationStatus !== 'Pending Verification') {
      throw new BadRequestError(`Payment has already been '${payment.verificationStatus}'`);
    }

    const invoice = await InvoiceModel.findById(payment.invoiceId).session(session);
    if (!invoice) throw new NotFoundError('Associated invoice not found');

    const patient = await PatientModel.findById(invoice.patientId).select('userId').session(session).lean();

    if (input.decision === 'Reject') {
      payment.verificationStatus = 'Rejected';
      payment.verifiedBy = req.user!.userId as never;
      payment.verifiedAt = new Date();
      payment.rejectionReason = input.reason?.trim() || 'Payment reference could not be verified by accounts desk';
      await payment.save(session ? { session } : undefined);

      if (patient?.userId) {
        await createNotification({
          recipientUserId: String(patient.userId),
          type: 'PAYMENT_RECORDED',
          title: `Payment Declined (${invoice.invoiceNumber})`,
          message: `Your payment submission (${payment.receiptNumber}) was not approved: ${payment.rejectionReason}`,
          resourceType: 'Invoice',
          resourceId: String(invoice._id)
        });
      }

      await recordAuditLog({
        req,
        action: 'PAYMENT_REJECTED',
        resourceType: 'Payment',
        resourceId: String(payment._id),
        metadata: { receiptNumber: payment.receiptNumber, reason: payment.rejectionReason }
      });

      return { payment: payment.toObject(), invoice: invoice.toObject() };
    }

    // Approve decision
    if (invoice.paymentStatus === 'Cancelled' || invoice.paymentStatus === 'Refunded') {
      throw new BadRequestError(`Cannot verify payment for a '${invoice.paymentStatus}' invoice`);
    }
    if (payment.amount > roundMoney(invoice.balanceAmount + 0.001)) {
      throw new BadRequestError(
        `Submitted amount (LKR ${payment.amount}) exceeds current remaining balance (LKR ${invoice.balanceAmount})`
      );
    }

    payment.verificationStatus = 'Verified';
    payment.verifiedBy = req.user!.userId as never;
    payment.verifiedAt = new Date();
    await payment.save(session ? { session } : undefined);

    invoice.paidAmount = roundMoney(invoice.paidAmount + payment.amount);
    invoice.balanceAmount = roundMoney(Math.max(0, invoice.totalAmount - invoice.paidAmount));
    invoice.paymentStatus = invoice.balanceAmount === 0 ? 'Paid' : 'Partially Paid';
    await invoice.save(session ? { session } : undefined);

    // Step 8 Automation: Mark linked outpatient visit & appointment Completed once settled
    if (invoice.paymentStatus === 'Paid') {
      if (invoice.outpatientVisitId) {
        await OutpatientVisitModel.updateOne(
          { _id: invoice.outpatientVisitId, status: { $ne: 'Cancelled' } },
          { $set: { status: 'Completed' } },
          session ? { session } : undefined
        );
      }
      if (invoice.appointmentId) {
        await AppointmentModel.updateOne(
          { _id: invoice.appointmentId, status: { $nin: ['Cancelled', 'No Show'] } },
          { $set: { status: 'Completed' } },
          session ? { session } : undefined
        );
      }
    }

    if (patient?.userId) {
      await createNotification({
        recipientUserId: String(patient.userId),
        type: 'PAYMENT_RECORDED',
        title: `Payment Verified — Receipt ${payment.receiptNumber}`,
        message: `Your payment of LKR ${payment.amount.toFixed(2)} for ${invoice.invoiceNumber} has been verified. Invoice status: ${invoice.paymentStatus}.`,
        resourceType: 'Invoice',
        resourceId: String(invoice._id)
      });
    }

    await recordAuditLog({
      req,
      action: 'PAYMENT_VERIFIED',
      resourceType: 'Payment',
      resourceId: String(payment._id),
      metadata: {
        receiptNumber: payment.receiptNumber,
        invoiceNumber: invoice.invoiceNumber,
        amount: payment.amount,
        invoiceStatus: invoice.paymentStatus
      }
    });

    return { payment: payment.toObject(), invoice: invoice.toObject() };
  });
}
