import React, { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, Building2, CreditCard, Lock, ShieldCheck } from 'lucide-react';
import { extractApiErrorMessage } from '@/api/axiosClient';
import { Button } from '@/components/common/Button';
import { Input, Textarea } from '@/components/common/Input';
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

  const [channel, setChannel] = useState<'stripe' | 'bank'>('stripe');
  const [amount, setAmount] = useState('');
  const [transactionReference, setTransactionReference] = useState('');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (invoice) {
      setChannel('stripe');
      setAmount(String(invoice.balanceAmount));
      setTransactionReference('');
      setNotes('');
    }
  }, [invoice]);

  const stripeMutation = useMutation({
    mutationFn: () => {
      if (!invoice) throw new Error('No invoice selected');
      const numericAmount = Number(amount);
      if (!numericAmount || numericAmount <= 0) {
        throw new Error('Enter a valid payment amount greater than 0');
      }
      return pharmacyBillingService.createStripeCheckout(invoice._id, numericAmount);
    },
    onSuccess: (data) => {
      window.location.href = data.checkoutUrl;
    },
    onError: (err) => toast.error('Stripe Checkout Failed', extractApiErrorMessage(err))
  });

  const bankSubmitMutation = useMutation({
    mutationFn: () => {
      if (!invoice) throw new Error('No invoice selected');
      const numericAmount = Number(amount);
      if (!numericAmount || numericAmount <= 0) {
        throw new Error('Enter a valid payment amount greater than 0');
      }
      if (transactionReference.trim().length < 3) {
        throw new Error('Enter your bank transfer slip reference');
      }
      return pharmacyBillingService.submitPatientPayment({
        invoiceId: invoice._id,
        amount: numericAmount,
        paymentMethod: 'Bank Transfer',
        transactionReference: transactionReference.trim(),
        notes: notes.trim() || undefined
      });
    },
    onSuccess: (created: { receiptNumber?: string }) => {
      toast.success(
        'Bank Slip Submitted for Verification',
        `Reference ${created?.receiptNumber || ''} sent to the Accounts Desk for verification.`
      );
      void queryClient.invalidateQueries({ queryKey: ['role-dashboard'] });
      void queryClient.invalidateQueries({ queryKey: ['invoices'] });
      void queryClient.invalidateQueries({ queryKey: ['payments'] });
      onClose();
    },
    onError: (err) => toast.error('Payment Submission Failed', extractApiErrorMessage(err))
  });

  const numericAmount = Number(amount) || 0;

  return (
    <Modal
      isOpen={Boolean(invoice)}
      onClose={onClose}
      title={invoice ? `Pay Bill — ${invoice.invoiceNumber}` : 'Pay Hospital Bill'}
      description="Pay instantly by card via Stripe Checkout or submit a Bank Transfer slip for Accountant verification."
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          {channel === 'stripe' ? (
            <Button
              variant="clinical"
              leftIcon={<CreditCard className="h-4 w-4" />}
              rightIcon={<ArrowRight className="h-4 w-4" />}
              isLoading={stripeMutation.isPending}
              disabled={numericAmount < 200}
              onClick={() => stripeMutation.mutate()}
            >
              Pay {numericAmount > 0 ? formatCurrency(numericAmount) : ''} with Stripe
            </Button>
          ) : (
            <Button
              variant="clinical"
              leftIcon={<Building2 className="h-4 w-4" />}
              isLoading={bankSubmitMutation.isPending}
              disabled={!amount || transactionReference.trim().length < 3}
              onClick={() => bankSubmitMutation.mutate()}
            >
              Submit Bank Slip
            </Button>
          )}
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

          {/* Payment Channel Switcher */}
          <div className="grid grid-cols-2 gap-2 rounded-xl border border-slate-200 bg-slate-100/80 p-1">
            <button
              type="button"
              onClick={() => setChannel('stripe')}
              className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition-all ${
                channel === 'stripe'
                  ? 'bg-navy-900 text-white shadow-sm'
                  : 'text-slate-600 hover:text-navy-900'
              }`}
            >
              <CreditCard className="h-3.5 w-3.5" />
              Stripe Card (Instant)
            </button>
            <button
              type="button"
              onClick={() => setChannel('bank')}
              className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition-all ${
                channel === 'bank'
                  ? 'bg-navy-900 text-white shadow-sm'
                  : 'text-slate-600 hover:text-navy-900'
              }`}
            >
              <Building2 className="h-3.5 w-3.5" />
              Bank Transfer Slip
            </button>
          </div>

          <Input
            label="Payment Amount (LKR)"
            type="number"
            step="0.01"
            min={channel === 'stripe' ? '200' : '0.01'}
            max={String(invoice.balanceAmount)}
            required
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            helperText={
              channel === 'stripe'
                ? 'Full or partial payment supported (Stripe minimum: LKR 200.00).'
                : 'You may pay the full balance or submit a partial bank transfer.'
            }
          />

          {channel === 'stripe' ? (
            <div className="space-y-3">
              <div className="rounded-xl border border-clinical-200 bg-clinical-50/70 p-3.5 text-xs text-slate-700">
                <p className="flex items-center gap-1.5 font-semibold text-navy-900">
                  <Lock className="h-3.5 w-3.5 text-clinical-600" />
                  Secured by Stripe Checkout (Test Mode — LKR)
                </p>
                <p className="mt-1 text-slate-600">
                  You will be redirected to Stripe&apos;s official hosted payment page. After payment,
                  your receipt is verified automatically and your visit is marked completed.
                </p>
                <div className="mt-2.5 rounded-lg border border-clinical-200/80 bg-white px-3 py-2 font-mono text-[11px] text-navy-900">
                  Test Card: <strong>4242 4242 4242 4242</strong> • Exp: <strong>12/29</strong> •
                  CVC: <strong>123</strong>
                </div>
              </div>
            </div>
          ) : (
            <>
              <Input
                label="Bank Transfer Slip / Reference Number"
                required
                placeholder="e.g., BOC-SLIP-2026-881 or COMB-TRF-442"
                value={transactionReference}
                onChange={(e) => setTransactionReference(e.target.value)}
              />

              <Textarea
                label="Notes (Optional)"
                rows={2}
                placeholder="Bank name, branch, or payment remarks..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />

              <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs text-amber-900">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                <span>
                  Bank transfers appear as <strong>Pending Verification</strong> until an Accountant
                  verifies the slip and updates your invoice to <strong>Paid</strong>.
                </span>
              </div>
            </>
          )}
        </div>
      )}
    </Modal>
  );
};
