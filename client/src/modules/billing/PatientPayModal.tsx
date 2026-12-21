import React, { useEffect, useMemo, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  BadgeCheck,
  Building2,
  CheckCircle2,
  CreditCard,
  Lock,
  Printer,
  QrCode,
  Receipt,
  ShieldCheck,
  Wifi,
  X
} from 'lucide-react';
import { extractApiErrorMessage } from '@/api/axiosClient';
import { Button } from '@/components/common/Button';
import { Input, Textarea } from '@/components/common/Input';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { PaymentRow, pharmacyBillingService } from '@/services/pharmacyBilling.service';
import { formatCurrency } from '@/utils/formatters';
import { printInvoicePdf } from '@/utils/printInvoicePdf';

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

type PayChannel = 'card' | 'qr' | 'bank';

function detectCardBrand(digits: string): 'Visa' | 'Mastercard' | 'Amex' | 'Card' {
  if (digits.startsWith('4')) return 'Visa';
  if (/^5[1-5]/.test(digits) || /^2[2-7]/.test(digits)) return 'Mastercard';
  if (/^3[47]/.test(digits)) return 'Amex';
  return 'Card';
}

function formatCardDisplay(digits: string): string {
  const clean = digits.replace(/\D/g, '').slice(0, 16);
  const groups = clean.match(/.{1,4}/g);
  return groups ? groups.join(' - ') : '';
}

/**
 * Generates a crisp, deterministic 21x21 QR matrix SVG from the invoice & amount payload
 * so every hospital bill renders a unique, realistic scannable-style LankaQR graphic.
 */
const LankaQrSvg: React.FC<{ seed: string }> = ({ seed }) => {
  const cells = useMemo(() => {
    const size = 21;
    let hash = 2166136261;
    for (let i = 0; i < seed.length; i++) {
      hash ^= seed.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }

    const isFinder = (r: number, c: number) => {
      const inTL = r < 7 && c < 7;
      const inTR = r < 7 && c >= size - 7;
      const inBL = r >= size - 7 && c < 7;
      if (!inTL && !inTR && !inBL) return null;
      const lr = inBL ? r - (size - 7) : r;
      const lc = inTR ? c - (size - 7) : c;
      if (lr === 0 || lr === 6 || lc === 0 || lc === 6) return true;
      if (lr >= 2 && lr <= 4 && lc >= 2 && lc <= 4) return true;
      return false;
    };

    const rects: Array<{ x: number; y: number }> = [];
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        // Reserve center 5x5 for MetroCare QR emblem
        if (r >= 8 && r <= 12 && c >= 8 && c <= 12) continue;
        const finder = isFinder(r, c);
        if (finder === true) {
          rects.push({ x: c, y: r });
        } else if (finder === null) {
          const bit = Math.abs(Math.imul(hash + r * 31 + c * 17, 2654435761)) % 100;
          if (bit < 48) rects.push({ x: c, y: r });
        }
      }
    }
    return rects;
  }, [seed]);

  return (
    <svg viewBox="0 0 21 21" className="h-40 w-40" aria-label="LankaQR Payment Code">
      <rect width="21" height="21" fill="#FFFFFF" rx="1" />
      {cells.map((cell, idx) => (
        <rect
          key={idx}
          x={cell.x}
          y={cell.y}
          width="0.92"
          height="0.92"
          rx="0.16"
          fill="#0F2942"
        />
      ))}
      <rect x="8.2" y="8.2" width="4.6" height="4.6" rx="0.9" fill="#0D9488" />
      <path
        d="M9.1 10.5h0.8l0.4-1.1 0.5 2.2 0.4-1.1h0.7"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="0.45"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
};

const CardBrandMark: React.FC<{ brand: 'Visa' | 'Mastercard' | 'Amex' | 'Card'; compact?: boolean }> = ({
  brand,
  compact
}) => {
  if (brand === 'Mastercard') {
    return (
      <span className="inline-flex items-center">
        <span className={`${compact ? 'h-4 w-4' : 'h-6 w-6'} rounded-full bg-red-500/90`} />
        <span
          className={`${compact ? '-ml-1.5 h-4 w-4' : '-ml-2.5 h-6 w-6'} rounded-full bg-amber-400/90`}
        />
      </span>
    );
  }
  if (brand === 'Visa') {
    return (
      <span
        className={`font-display font-black italic tracking-tight text-navy-900 ${
          compact ? 'text-xs' : 'text-base'
        }`}
      >
        VISA
      </span>
    );
  }
  return <CreditCard className={`${compact ? 'h-4 w-4' : 'h-5 w-5'} text-clinical-600`} />;
};

export const PatientPayModal: React.FC<PatientPayModalProps> = ({ invoice, onClose }) => {
  const { user } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();

  const [channel, setChannel] = useState<PayChannel>('card');
  const [amount, setAmount] = useState('');
  const [cardNumber, setCardNumber] = useState('');
  const [cardholderName, setCardholderName] = useState('');
  const [cvv, setCvv] = useState('');
  const [expMonth, setExpMonth] = useState('');
  const [expYear, setExpYear] = useState('');
  const [passcode, setPasscode] = useState('');
  const [bankRef, setBankRef] = useState('');
  const [bankNotes, setBankNotes] = useState('');
  const [secondsLeft, setSecondsLeft] = useState(600);
  const [completedReceipt, setCompletedReceipt] = useState<{
    payment: PaymentRow;
    invoiceId: string;
  } | null>(null);
  const [isPrintingPdf, setIsPrintingPdf] = useState(false);

  useEffect(() => {
    if (invoice) {
      setChannel('card');
      setAmount(String(invoice.balanceAmount));
      setCardNumber('');
      setCardholderName(`${user?.firstName ?? ''} ${user?.lastName ?? ''}`.trim() || 'Patient');
      setCvv('');
      setExpMonth('');
      setExpYear('');
      setPasscode('');
      setBankRef('');
      setBankNotes('');
      setSecondsLeft(600);
      setCompletedReceipt(null);
    }
  }, [invoice, user?.firstName, user?.lastName]);

  // Live 10-minute checkout session countdown timer
  useEffect(() => {
    if (!invoice || completedReceipt) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [invoice, completedReceipt]);

  const cardDigits = cardNumber.replace(/\D/g, '').slice(0, 16);
  const cardBrand = detectCardBrand(cardDigits);
  const isCardValid =
    cardDigits.length === 16 &&
    cvv.trim().length >= 3 &&
    expMonth.trim().length === 2 &&
    Number(expMonth) >= 1 &&
    Number(expMonth) <= 12 &&
    expYear.trim().length === 2 &&
    passcode.trim().length >= 4;

  const numericAmount = Number(amount) || 0;

  const onlinePayMutation = useMutation({
    mutationFn: (mode: 'Card' | 'QR') => {
      if (!invoice) throw new Error('No invoice selected');
      if (!numericAmount || numericAmount <= 0) {
        throw new Error('Enter a valid payment amount greater than 0');
      }
      if (mode === 'Card' && !isCardValid) {
        throw new Error('Please enter complete card number, expiry, CVV, and passcode');
      }
      return pharmacyBillingService.processOnlineCheckout({
        invoiceId: invoice._id,
        amount: numericAmount,
        channel: mode,
        ...(mode === 'Card'
          ? {
              cardBrand,
              cardLast4: cardDigits.slice(-4),
              cardholderName: cardholderName.trim() || undefined
            }
          : {
              qrReference: `LQR-${invoice.invoiceNumber.replace(/[^0-9]/g, '').slice(-6)}`
            })
      });
    },
    onSuccess: (res) => {
      toast.success(
        'Payment Successful',
        `Official receipt ${res.payment.receiptNumber} issued and invoice updated.`
      );
      setCompletedReceipt({ payment: res.payment, invoiceId: res.invoice._id });
      void queryClient.invalidateQueries({ queryKey: ['role-dashboard'] });
      void queryClient.invalidateQueries({ queryKey: ['invoices'] });
      void queryClient.invalidateQueries({ queryKey: ['payments'] });
    },
    onError: (err) => toast.error('Payment Declined', extractApiErrorMessage(err))
  });

  const bankSubmitMutation = useMutation({
    mutationFn: () => {
      if (!invoice) throw new Error('No invoice selected');
      if (!numericAmount || numericAmount <= 0) {
        throw new Error('Enter a valid payment amount greater than 0');
      }
      if (bankRef.trim().length < 3) {
        throw new Error('Enter your bank transfer slip reference number');
      }
      return pharmacyBillingService.submitPatientPayment({
        invoiceId: invoice._id,
        amount: numericAmount,
        paymentMethod: 'Bank Transfer',
        transactionReference: bankRef.trim(),
        notes: bankNotes.trim() || undefined
      });
    },
    onSuccess: (created: { receiptNumber?: string }) => {
      toast.success(
        'Bank Transfer Submitted',
        `Reference ${created?.receiptNumber || ''} sent to Accounts Desk for verification.`
      );
      void queryClient.invalidateQueries({ queryKey: ['role-dashboard'] });
      void queryClient.invalidateQueries({ queryKey: ['invoices'] });
      void queryClient.invalidateQueries({ queryKey: ['payments'] });
      onClose();
    },
    onError: (err) => toast.error('Submission Failed', extractApiErrorMessage(err))
  });

  const handlePrintReceipt = async () => {
    if (!completedReceipt) return;
    setIsPrintingPdf(true);
    try {
      const fullInvoice = await pharmacyBillingService.getInvoice(completedReceipt.invoiceId);
      printInvoicePdf(fullInvoice);
    } catch (err) {
      toast.error('Print Failed', extractApiErrorMessage(err));
    } finally {
      setIsPrintingPdf(false);
    }
  };

  if (!invoice) return null;

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');
  const maskedLast4 = cardDigits.length >= 4 ? cardDigits.slice(-4) : '••••';
  const displayExp =
    expMonth || expYear ? `${expMonth.padEnd(2, 'M')}/${expYear.padEnd(2, 'Y')}` : 'MM/YY';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/60 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={`MetroCare Pay — ${invoice.invoiceNumber}`}
    >
      <div className="relative max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-3xl border border-slate-200 bg-white shadow-2xl">
        {/* Top Close Button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close payment window"
          className="absolute right-4 top-4 z-20 flex h-8 w-8 items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-slate-100 hover:text-navy-900"
        >
          <X className="h-4 w-4" />
        </button>

        {completedReceipt ? (
          /* Clean Instant Payment Confirmation View */
          <div className="p-8 text-center sm:p-10">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-clinical-50 text-clinical-600 ring-8 ring-clinical-50/60">
              <CheckCircle2 className="h-9 w-9" />
            </div>
            <h2 className="mt-5 font-display text-2xl font-extrabold text-navy-900">
              Payment Completed Successfully
            </h2>
            <p className="mt-1.5 text-sm text-slate-600">
              Your payment for <span className="font-mono font-semibold">{invoice.invoiceNumber}</span>{' '}
              has been verified and your visit records have been updated.
            </p>

            <div className="mx-auto mt-6 max-w-md rounded-2xl border border-slate-200 bg-slate-50/80 p-5 text-left text-xs">
              <div className="flex justify-between py-1.5">
                <span className="text-slate-500">Official Receipt #</span>
                <span className="font-mono font-bold text-navy-900">
                  {completedReceipt.payment.receiptNumber}
                </span>
              </div>
              <div className="flex justify-between py-1.5">
                <span className="text-slate-500">Amount Paid</span>
                <span className="font-bold text-clinical-700 tabular-nums">
                  {formatCurrency(completedReceipt.payment.amount)}
                </span>
              </div>
              <div className="flex justify-between py-1.5">
                <span className="text-slate-500">Payment Channel</span>
                <span className="font-semibold text-navy-900">
                  {channel === 'qr' ? 'LankaQR Scan & Pay' : `${cardBrand} Card`}
                </span>
              </div>
              <div className="flex justify-between py-1.5">
                <span className="text-slate-500">Authorization Ref</span>
                <span className="font-mono text-slate-700">
                  {completedReceipt.payment.transactionReference}
                </span>
              </div>
            </div>

            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <Button
                variant="clinical"
                size="lg"
                leftIcon={<Printer className="h-4 w-4" />}
                isLoading={isPrintingPdf}
                onClick={() => void handlePrintReceipt()}
              >
                Print / Save PDF Receipt
              </Button>
              <Button variant="outline" size="lg" onClick={onClose}>
                Done
              </Button>
            </div>
          </div>
        ) : (
          /* 2-Column Commercial Checkout Layout (Reference-Inspired in Navy + Medical Teal) */
          <div className="grid gap-6 p-6 sm:p-8 lg:grid-cols-12">
            {/* LEFT COLUMN: Brand Header, Timer, Method Tabs & Form */}
            <div className="space-y-5 lg:col-span-7">
              {/* Header Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 pr-6">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-navy-900 text-clinical-300 shadow-sm">
                    <Activity className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="font-display text-lg font-extrabold leading-none text-navy-900">
                      MetroCare<span className="font-semibold text-clinical-600">Pay</span>
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      Encrypted Hospital Billing Checkout
                    </p>
                  </div>
                </div>

                {/* Live Session Countdown Clock (matching reference digit tiles) */}
                <div className="flex items-center gap-1 font-mono text-sm font-bold text-white">
                  <span className="flex h-8 w-7 items-center justify-center rounded-lg bg-navy-900">
                    {mins[0]}
                  </span>
                  <span className="flex h-8 w-7 items-center justify-center rounded-lg bg-navy-900">
                    {mins[1]}
                  </span>
                  <span className="px-0.5 text-navy-900">:</span>
                  <span className="flex h-8 w-7 items-center justify-center rounded-lg bg-navy-900">
                    {secs[0]}
                  </span>
                  <span className="flex h-8 w-7 items-center justify-center rounded-lg bg-navy-900">
                    {secs[1]}
                  </span>
                </div>
              </div>

              {/* 3 Natural Payment Channels */}
              <div className="grid grid-cols-3 gap-2 rounded-xl border border-slate-200 bg-slate-100/80 p-1">
                <button
                  type="button"
                  onClick={() => setChannel('card')}
                  className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-all ${
                    channel === 'card'
                      ? 'bg-navy-900 text-white shadow-sm'
                      : 'text-slate-600 hover:text-navy-900'
                  }`}
                >
                  <CreditCard className="h-3.5 w-3.5" />
                  Card
                </button>
                <button
                  type="button"
                  onClick={() => setChannel('qr')}
                  className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-all ${
                    channel === 'qr'
                      ? 'bg-navy-900 text-white shadow-sm'
                      : 'text-slate-600 hover:text-navy-900'
                  }`}
                >
                  <QrCode className="h-3.5 w-3.5" />
                  QR Pay
                </button>
                <button
                  type="button"
                  onClick={() => setChannel('bank')}
                  className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-all ${
                    channel === 'bank'
                      ? 'bg-navy-900 text-white shadow-sm'
                      : 'text-slate-600 hover:text-navy-900'
                  }`}
                >
                  <Building2 className="h-3.5 w-3.5" />
                  Bank Slip
                </button>
              </div>

              {/* Editable Payment Amount */}
              <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                <div>
                  <p className="text-sm font-bold text-navy-900">Amount to Pay (LKR)</p>
                  <p className="text-[11px] text-slate-500">Full balance or partial settlement</p>
                </div>
                <div className="w-full sm:w-44">
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    max={String(invoice.balanceAmount)}
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-right font-mono text-sm font-bold text-navy-900 focus:border-clinical-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-clinical-500/20"
                  />
                </div>
              </div>

              {channel === 'card' && (
                <div className="space-y-4">
                  {/* Card Number Field (Reference style with brand icon + verified badge) */}
                  <div>
                    <div className="mb-1.5 flex items-center justify-between">
                      <div>
                        <p className="text-sm font-bold text-navy-900">Card Number</p>
                        <p className="text-[11px] text-slate-500">
                          Enter the 16-digit card number on the card
                        </p>
                      </div>
                      <span className="text-[11px] font-medium text-clinical-700">
                        Visa / Mastercard
                      </span>
                    </div>
                    <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 focus-within:border-clinical-600 focus-within:bg-white focus-within:ring-2 focus-within:ring-clinical-500/20">
                      <CardBrandMark brand={cardBrand} compact />
                      <input
                        type="text"
                        inputMode="numeric"
                        placeholder="4532 - 8910 - 3421 - 7890"
                        value={formatCardDisplay(cardDigits)}
                        onChange={(e) => setCardNumber(e.target.value.replace(/\D/g, '').slice(0, 16))}
                        className="flex-1 bg-transparent font-mono text-sm font-medium tracking-wider text-navy-900 placeholder:text-slate-400 focus:outline-none"
                      />
                      {cardDigits.length === 16 && (
                        <BadgeCheck className="h-5 w-5 shrink-0 text-clinical-600" />
                      )}
                    </div>
                  </div>

                  {/* Cardholder Name */}
                  <div className="grid items-center gap-2 sm:grid-cols-12">
                    <div className="sm:col-span-5">
                      <p className="text-sm font-bold text-navy-900">Cardholder Name</p>
                      <p className="text-[11px] text-slate-500">Name printed on card</p>
                    </div>
                    <div className="sm:col-span-7">
                      <input
                        type="text"
                        value={cardholderName}
                        onChange={(e) => setCardholderName(e.target.value)}
                        placeholder="Full name on card"
                        className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-navy-900 focus:border-clinical-600 focus:outline-none focus:ring-2 focus:ring-clinical-500/20"
                      />
                    </div>
                  </div>

                  {/* CVV Number */}
                  <div className="grid items-center gap-2 sm:grid-cols-12">
                    <div className="sm:col-span-5">
                      <p className="text-sm font-bold text-navy-900">CVV Number</p>
                      <p className="text-[11px] text-slate-500">
                        Enter the 3 or 4 digit security code
                      </p>
                    </div>
                    <div className="sm:col-span-7">
                      <input
                        type="password"
                        inputMode="numeric"
                        maxLength={4}
                        placeholder="•••"
                        value={cvv}
                        onChange={(e) => setCvv(e.target.value.replace(/\D/g, '').slice(0, 4))}
                        className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-center font-mono text-sm font-bold tracking-widest text-navy-900 focus:border-clinical-600 focus:outline-none focus:ring-2 focus:ring-clinical-500/20"
                      />
                    </div>
                  </div>

                  {/* Expiry Date (MM / YY side-by-side boxes like reference) */}
                  <div className="grid items-center gap-2 sm:grid-cols-12">
                    <div className="sm:col-span-5">
                      <p className="text-sm font-bold text-navy-900">Expiry Date</p>
                      <p className="text-[11px] text-slate-500">Enter the expiration date</p>
                    </div>
                    <div className="flex items-center gap-2 sm:col-span-7">
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={2}
                        placeholder="MM"
                        value={expMonth}
                        onChange={(e) => setExpMonth(e.target.value.replace(/\D/g, '').slice(0, 2))}
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-center font-mono text-sm font-bold text-navy-900 focus:border-clinical-600 focus:outline-none focus:ring-2 focus:ring-clinical-500/20"
                      />
                      <span className="font-bold text-slate-400">/</span>
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={2}
                        placeholder="YY"
                        value={expYear}
                        onChange={(e) => setExpYear(e.target.value.replace(/\D/g, '').slice(0, 2))}
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-center font-mono text-sm font-bold text-navy-900 focus:border-clinical-600 focus:outline-none focus:ring-2 focus:ring-clinical-500/20"
                      />
                    </div>
                  </div>

                  {/* Dynamic Password / Bank OTP */}
                  <div className="grid items-center gap-2 sm:grid-cols-12">
                    <div className="sm:col-span-5">
                      <p className="text-sm font-bold text-navy-900">Passcode / OTP</p>
                      <p className="text-[11px] text-slate-500">Enter your 3D-Secure passcode</p>
                    </div>
                    <div className="sm:col-span-7">
                      <input
                        type="password"
                        maxLength={12}
                        placeholder="••••••••"
                        value={passcode}
                        onChange={(e) => setPasscode(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 font-mono text-sm font-bold tracking-widest text-navy-900 focus:border-clinical-600 focus:outline-none focus:ring-2 focus:ring-clinical-500/20"
                      />
                    </div>
                  </div>

                  <Button
                    variant="clinical"
                    size="lg"
                    className="mt-2 w-full rounded-xl py-3 text-sm font-bold shadow-md shadow-clinical-600/20"
                    isLoading={onlinePayMutation.isPending}
                    disabled={!isCardValid || numericAmount <= 0}
                    onClick={() => onlinePayMutation.mutate('Card')}
                  >
                    Pay Now — {formatCurrency(numericAmount)}
                  </Button>
                </div>
              )}

              {channel === 'qr' && (
                <div className="space-y-4">
                  <div className="flex flex-col items-center rounded-2xl border border-slate-200 bg-slate-50/70 p-5 text-center">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-clinical-200 bg-white px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-clinical-700">
                      <QrCode className="h-3.5 w-3.5" />
                      LankaQR Instant Scan &amp; Pay
                    </span>

                    {/* QR Frame with Teal Corner Accents */}
                    <div className="relative mt-4 rounded-2xl border-2 border-navy-900/15 bg-white p-3.5 shadow-card">
                      <LankaQrSvg seed={`${invoice.invoiceNumber}-${numericAmount}`} />
                    </div>

                    <p className="mt-3 text-xs font-semibold text-navy-900">
                      Scan using any Sri Lankan Banking or Wallet App
                    </p>
                    <div className="mt-2 flex flex-wrap items-center justify-center gap-1.5 text-[10px] font-semibold text-slate-600">
                      {['BOC SmartPay', 'ComBank Q+', 'Sampath Vishwa', 'FriMi', 'Genie', 'HNB SOLO'].map(
                        (bank) => (
                          <span
                            key={bank}
                            className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5"
                          >
                            {bank}
                          </span>
                        )
                      )}
                    </div>
                  </div>

                  <Button
                    variant="clinical"
                    size="lg"
                    className="w-full rounded-xl py-3 text-sm font-bold shadow-md shadow-clinical-600/20"
                    leftIcon={<CheckCircle2 className="h-4 w-4" />}
                    isLoading={onlinePayMutation.isPending}
                    disabled={numericAmount <= 0}
                    onClick={() => onlinePayMutation.mutate('QR')}
                  >
                    I Have Scanned &amp; Paid — Confirm {formatCurrency(numericAmount)}
                  </Button>
                </div>
              )}

              {channel === 'bank' && (
                <div className="space-y-4">
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-600">
                    <p className="font-bold text-navy-900">MetroCare Hospital Bank Account</p>
                    <p className="mt-1">
                      Bank of Ceylon (Colombo 07) • A/C: <strong className="font-mono">0084-2190-5510</strong>
                    </p>
                  </div>

                  <Input
                    label="Bank Transfer Slip / Reference Number"
                    required
                    placeholder="e.g., BOC-SLIP-2026-881"
                    value={bankRef}
                    onChange={(e) => setBankRef(e.target.value)}
                  />

                  <Textarea
                    label="Remarks (Optional)"
                    rows={2}
                    placeholder="Branch or transfer notes..."
                    value={bankNotes}
                    onChange={(e) => setBankNotes(e.target.value)}
                  />

                  <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs text-amber-900">
                    <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                    <span>
                      Bank transfers are verified by our Accounts Desk before updating your final
                      receipt to <strong>Paid</strong>.
                    </span>
                  </div>

                  <Button
                    variant="clinical"
                    size="lg"
                    className="w-full rounded-xl py-3 text-sm font-bold"
                    isLoading={bankSubmitMutation.isPending}
                    disabled={numericAmount <= 0 || bankRef.trim().length < 3}
                    onClick={() => bankSubmitMutation.mutate()}
                  >
                    Submit Bank Slip for Verification
                  </Button>
                </div>
              )}
            </div>

            {/* RIGHT COLUMN: Floating Card Preview + Perforated Ticket Receipt Summary */}
            <div className="flex flex-col justify-between lg:col-span-5">
              <div className="relative flex flex-1 flex-col pt-10">
                {/* Floating Virtual Card (overlapping top of ticket like reference!) */}
                <div className="relative z-10 mx-auto w-[86%] rounded-2xl border border-slate-200/90 bg-gradient-to-br from-white via-slate-50 to-clinical-50/60 p-5 shadow-xl">
                  <div className="h-1 w-12 mx-auto -mt-5 mb-4 rounded-b-full bg-clinical-600" />
                  <div className="flex items-center justify-between">
                    {/* EMV Metallic Chip */}
                    <div className="h-7 w-9 rounded-md border border-slate-300 bg-gradient-to-br from-slate-200 to-slate-300/70" />
                    <Wifi className="h-5 w-5 rotate-90 text-slate-400" />
                  </div>

                  <div className="mt-7">
                    <p className="truncate text-xs font-medium text-slate-500">
                      {channel === 'qr'
                        ? 'MetroCare Colombo • LankaQR'
                        : cardholderName || 'Cardholder Name'}
                    </p>
                    <p className="mt-1 font-mono text-base font-bold tracking-widest text-navy-900">
                      {channel === 'qr' ? 'QR •••• LKR' : `••••  ${maskedLast4}`}
                    </p>
                  </div>

                  <div className="mt-5 flex items-center justify-between">
                    <span className="font-mono text-xs font-semibold text-navy-900">
                      {channel === 'qr' ? 'INSTANT' : displayExp}
                    </span>
                    {channel === 'qr' ? (
                      <QrCode className="h-5 w-5 text-clinical-600" />
                    ) : (
                      <CardBrandMark brand={cardBrand} />
                    )}
                  </div>
                </div>

                {/* Ticket Summary Card with Perforated Cutouts */}
                <div className="-mt-16 flex-1 rounded-2xl border border-slate-200/80 bg-slate-50/90 pt-24 text-xs">
                  <div className="space-y-2.5 px-6 pb-5 pt-4">
                    <div className="flex justify-between">
                      <span className="text-slate-500">Hospital</span>
                      <span className="font-bold text-navy-900">MetroCare Colombo</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Invoice Number</span>
                      <span className="font-mono font-bold text-navy-900">
                        {invoice.invoiceNumber}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Invoice Total</span>
                      <span className="font-semibold text-navy-900 tabular-nums">
                        {formatCurrency(invoice.totalAmount)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Remaining Due</span>
                      <span className="font-semibold text-clinical-700 tabular-nums">
                        {formatCurrency(invoice.balanceAmount)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Channel</span>
                      <span className="font-semibold text-navy-900">
                        {channel === 'card'
                          ? `${cardBrand} Card`
                          : channel === 'qr'
                            ? 'LankaQR Scan & Pay'
                            : 'Bank Transfer'}
                      </span>
                    </div>
                  </div>

                  {/* Perforated Ticket Divider */}
                  <div className="relative flex items-center">
                    <span className="-ml-3 h-6 w-6 rounded-full border-r border-slate-200 bg-white" />
                    <div className="flex-1 border-t border-dashed border-slate-300" />
                    <span className="-mr-3 h-6 w-6 rounded-full border-l border-slate-200 bg-white" />
                  </div>

                  {/* Bottom Payable Highlight */}
                  <div className="flex items-center justify-between px-6 py-5">
                    <div>
                      <p className="text-[11px] font-medium text-slate-500">You have to Pay</p>
                      <p className="mt-0.5 font-display text-xl font-extrabold text-navy-900 tabular-nums">
                        {formatCurrency(numericAmount)}
                      </p>
                    </div>
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200/80 bg-white text-clinical-600 shadow-sm">
                      <Receipt className="h-5 w-5" />
                    </div>
                  </div>
                </div>

                <p className="mt-3 flex items-center justify-center gap-1.5 text-[11px] text-slate-400">
                  <Lock className="h-3 w-3 text-clinical-600" />
                  256-bit TLS Encrypted Hospital Payment Portal
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
