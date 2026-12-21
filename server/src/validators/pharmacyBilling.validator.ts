import { z } from 'zod';
import { PAYMENT_METHODS } from '../constants/statuses';

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid ObjectId');
const idParam = z.object({ id: objectId });

export const createCategorySchema = z.object({
  body: z.object({
    name: z.string().trim().min(2).max(100),
    description: z.string().trim().max(300).optional()
  })
});

export const createSupplierSchema = z.object({
  body: z.object({
    code: z.string().trim().min(2).max(20),
    name: z.string().trim().min(2).max(140),
    contactPerson: z.string().trim().optional(),
    phone: z.string().trim().min(5).max(30),
    email: z.string().trim().email().optional().or(z.literal('')),
    address: z.string().trim().optional()
  })
});

export const createMedicineSchema = z.object({
  body: z.object({
    sku: z.string().trim().min(2).max(40),
    name: z.string().trim().min(2).max(140),
    genericName: z.string().trim().min(2).max(140),
    categoryId: objectId,
    supplierId: objectId,
    dosageForm: z.enum([
      'Tablet',
      'Capsule',
      'Syrup',
      'Injection',
      'Ointment',
      'Drops',
      'Inhaler',
      'IV Fluid',
      'Other'
    ]),
    strength: z.string().trim().min(1).max(60),
    batchNumber: z.string().trim().min(1).max(60),
    expiryDate: z.string().refine((v) => !Number.isNaN(Date.parse(v)), 'Valid expiry date required'),
    unitPrice: z.coerce.number().min(0),
    stockQuantity: z.coerce.number().int().min(0),
    reorderLevel: z.coerce.number().int().min(0).default(20),
    storageConditions: z.string().trim().optional()
  })
});

export const stockAdjustmentSchema = z.object({
  params: idParam,
  body: z.object({
    movementType: z.enum(['Purchase', 'Adjustment', 'Return', 'Expired', 'Damaged']),
    quantityDelta: z.coerce.number().int().refine((v) => v !== 0, 'Quantity delta cannot be zero'),
    reason: z.string().trim().min(3).max(300),
    batchNumber: z.string().trim().optional(),
    expiryDate: z.string().optional()
  })
});

export const dispensePrescriptionSchema = z.object({
  params: idParam,
  body: z.object({
    dispenseItems: z
      .array(
        z.object({
          itemIndex: z.coerce.number().int().min(0),
          medicineId: objectId,
          quantity: z.coerce.number().int().min(1)
        })
      )
      .min(1)
  })
});

export const createInvoiceSchema = z.object({
  body: z.object({
    patientId: objectId,
    outpatientVisitId: objectId.optional(),
    dueDate: z.string().optional(),
    discountAmount: z.coerce.number().min(0).optional(),
    discountReason: z.string().trim().max(200).optional(),
    taxRate: z.coerce.number().min(0).max(50).optional(),
    notes: z.string().trim().max(1000).optional(),
    items: z
      .array(
        z.object({
          chargeType: z.enum(['Consultation', 'Laboratory', 'Pharmacy', 'Admission', 'Other']),
          referenceModel: z
            .enum(['Appointment', 'LabRequest', 'Prescription', 'Admission', 'Manual'])
            .optional(),
          referenceId: objectId.optional(),
          description: z.string().trim().optional(),
          quantity: z.coerce.number().int().min(1).optional(),
          manualUnitPrice: z.coerce.number().min(0).optional()
        })
      )
      .min(1, 'Invoice must include at least one billable item')
  })
});

export const recordPaymentSchema = z.object({
  body: z.object({
    invoiceId: objectId,
    amount: z.coerce.number().positive('Payment amount must be greater than zero'),
    paymentMethod: z.enum(PAYMENT_METHODS),
    transactionReference: z.string().trim().max(120).optional(),
    notes: z.string().trim().max(500).optional()
  })
});

export const refundPaymentSchema = z.object({
  params: idParam,
  body: z.object({
    reason: z.string().trim().min(5, 'Refund reason is required').max(300)
  })
});

export const submitPatientPaymentSchema = z.object({
  body: z.object({
    invoiceId: objectId,
    amount: z.coerce.number().positive('Payment amount must be greater than zero'),
    paymentMethod: z.enum(PAYMENT_METHODS),
    transactionReference: z
      .string()
      .trim()
      .min(3, 'Enter a valid transaction or bank slip reference')
      .max(120),
    notes: z.string().trim().max(500).optional()
  })
});

export const verifyPaymentSchema = z.object({
  params: idParam,
  body: z.object({
    decision: z.enum(['Approve', 'Reject']),
    reason: z.string().trim().max(300).optional()
  })
});

export const createStripeCheckoutSchema = z.object({
  body: z.object({
    invoiceId: objectId,
    amount: z.coerce.number().positive('Payment amount must be greater than zero').optional()
  })
});

export const confirmStripeCheckoutSchema = z.object({
  body: z.object({
    sessionId: z.string().trim().min(10, 'Valid Stripe session ID is required').max(200)
  })
});

export const processOnlineGatewayPaymentSchema = z.object({
  body: z.object({
    invoiceId: objectId,
    amount: z.coerce.number().positive('Payment amount must be greater than zero'),
    channel: z.enum(['Card', 'QR']),
    cardBrand: z.enum(['Visa', 'Mastercard', 'Amex', 'Card']).optional(),
    cardLast4: z
      .string()
      .trim()
      .regex(/^\d{4}$/, 'Card last 4 digits must be numeric')
      .optional(),
    cardholderName: z.string().trim().max(100).optional(),
    qrReference: z.string().trim().max(80).optional()
  })
});
