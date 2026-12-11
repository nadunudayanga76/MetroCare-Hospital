import { IInvoice, InvoiceModel } from '../models/Invoice.model';
import { InvoiceItemModel } from '../models/InvoiceItem.model';
import { PaymentModel } from '../models/Payment.model';
import { BaseRepository } from './base.repository';

class InvoiceRepository extends BaseRepository<IInvoice> {
  constructor() {
    super(InvoiceModel);
  }

  async findFullInvoice(id: string) {
    const invoice = await InvoiceModel.findById(id)
      .populate('patientId', 'patientId firstName lastName contactNumber email address')
      .populate('createdBy', 'firstName lastName')
      .lean();
    if (!invoice) return null;

    const [items, payments] = await Promise.all([
      InvoiceItemModel.find({ invoiceId: invoice._id }).lean(),
      PaymentModel.find({ invoiceId: invoice._id })
        .sort({ paymentDate: -1 })
        .populate('recordedBy', 'firstName lastName')
        .lean()
    ]);

    return { ...invoice, items, payments };
  }
}

export const invoiceRepository = new InvoiceRepository();
