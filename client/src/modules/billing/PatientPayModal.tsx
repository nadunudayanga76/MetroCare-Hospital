import React, { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { CreditCard, ShieldCheck } from 'lucide-react';
import { extractApiErrorMessage } from '@/api/axiosClient';
import { Button } from '@/components/common/Button';
import { Input, Select, Textarea } from '@/components/common/Input';
import { Modal } from '@/components/common/Modal';
import { useToast } from '@/contexts/ToastContext';
import { pharmacyBillingService } from '@/services/pharmacyBilling.service';
import { formatCurrency } from '@/utils/formatters';

export interface PayableInvoiceSummary {
  _id: string;
  invoiceNumber: string;
  totalAmount: number;
  balanceAmount: number;
  paymentStatus: string;
}

interface PatientPayModalProps {
  invoice: PayableInvoiceSummary | null;
  onClose: () => void;
}

export const PatientPayModal: React.FC<PatientPayModalProps> = ({ invoice, onClose }) => {
  const toast = useToast();
  const queryClient = useQueryClient();

  const [amount, setAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('Card');
  const [transactionReference, setTransactionReference] = useState('');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (invoice) {
      setAmount(String(invoice.balanceAmount));
      setPaymentMethod('Card');
      setTransactionReference('');
      setNotes('');
    }
  }, [invoice]);

  const submitMutation = useMutation({
    mutationFn: () => {
      if (!invoice) throw new Error('No invoice selected');
      const numericAmount = Number(amount);
      if (!numericAmount || numericAmount <= 0) {
        throw new Error('Enter a valid payment amount greater than 0');
      }
      if (transactionReference.trim().length < 3) {
        throw new Error('Enter your card transaction ID or bank transfer slip reference');
      }
      return pharmacyBillingService.submitPatientPayment({
        invoiceId: invoice._id,
        amount: numericAmount,
        paymentMethod,
        transactionReference: transactionReference.trim(),
        notes: notes.trim() || undefined
      });
    },
    onSuccess: (created: { receiptNumber?: string }) => {
      toast.success(
        'Payment Submitted for Verification',
        `Reference ${created?.receiptNumber || ''} sent to the Accounts Desk for verification.`
      );
      void queryClient.invalidateQueries({ queryKey: ['role-dashboard'] });
      void queryClient.invalidateQueries({ queryKey: ['invoices'] });
      void queryClient.invalidateQueries({ queryKey: ['payments'] });
      onClose();
    },
    onError: (err) => toast.error('Payment Submission Failed', extractApiErrorMessage(err))
  });

  return (
    <Modal
      isOpen={Boolean(invoice)}
      onClose={onClose}
      title={invoice ? `Pay Bill — ${invoice.invoiceNumber}` : 'Pay Hospital Bill'}
      description="Submit your online payment details. An Accountant will verify and issue your final receipt."
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="clinical"
            leftIcon={<CreditCard className="h-4 w-4" />}
            isLoading={submitMutation.isPending}
            disabled={!amount || transactionReference.trim().length < 3}
            onClick={() => submitMutation.mutate()}
          >
            Submit Payment
          </Button>
        </>
      }
    >
      {invoice && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-sm">
            <div>
              <p className="text-xs text-slate-500">Invoice Total</p>
              <p className="font-bold text-navy-900 tabular-nums">
                {formatCurrency(invoice.totalAmount)}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Remaining Balance</p>
              <p className="font-bold text-clinical-700 tabular-nums">
                {formatCurrency(invoice.balanceAmount)}
              </p>
            </div>
          </div>

          <Input
            label="Payment Amount (LKR)"
            type="number"
            step="0.01"
            min="0.01"
            max={String(invoice.balanceAmount)}
            required
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            helperText="You may pay the full balance or submit a partial payment."
          />

          <Select
            label="Payment Method"
            required
            value={paymentMethod}
            onChange={(e) => setPaymentMethod(e.target.value)}
            options={[
              { value: 'Card', label: 'Credit / Debit Card (Online)' },
              { value: 'Bank Transfer', label: 'Bank Transfer / Online Banking' }
            ]}
          />

          <Input
            label="Transaction ID / Bank Slip Reference"
            required
            placeholder="e.g., TXN-884512 or BOC-SLIP-2026"
            value={transactionReference}
            onChange={(e) => setTransactionReference(e.target.value)}
          />

          <Textarea
            label="Notes (Optional)"
            rows={2}
            placeholder="Bank name or payment remarks..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />

          <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs text-amber-900">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
            <span>
              Your payment will appear as <strong>Pending Verification</strong> until an Accountant
              verifies the reference and updates your invoice to <strong>Paid</strong>.
            </span>
          </div>
        </div>
      )}
    </Modal>
  );
};
