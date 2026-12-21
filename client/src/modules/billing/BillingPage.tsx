import React, { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { CheckCircle2, CreditCard, FileText, Plus, Printer, XCircle } from 'lucide-react';
import { extractApiErrorMessage } from '@/api/axiosClient';
import { Badge, StatusBadge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { Input, Select } from '@/components/common/Input';
import { Modal } from '@/components/common/Modal';
import { ColumnDef, DataTable } from '@/components/data-display/DataTable';
import { PageHeader } from '@/components/data-display/PageHeader';
import { PermissionGate } from '@/components/guards/ProtectedRoute';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { PatientPayModal, PayableInvoiceSummary } from '@/modules/billing/PatientPayModal';
import { coreService } from '@/services/core.service';
import {
  InvoiceRow,
  PaymentRow,
  pharmacyBillingService,
  UnbilledCharge
} from '@/services/pharmacyBilling.service';
import { formatCurrency, formatDate, formatDateTime } from '@/utils/formatters';
import { printInvoicePdf } from '@/utils/printInvoicePdf';

export const BillingPage: React.FC = () => {
  const { user } = useAuth();
  const isPatient = user?.roleCode === 'PATIENT';
  const toast = useToast();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const handledStripeRef = useRef<string | null>(null);

  const [tab, setTab] = useState<'invoices' | 'payments'>('invoices');
  const [statusFilter, setStatusFilter] = useState('');
  const [patientPayInvoice, setPatientPayInvoice] = useState<PayableInvoiceSummary | null>(null);
  const [verifyingStripe, setVerifyingStripe] = useState(false);

  // Generate invoice modal
  const [createOpen, setCreateOpen] = useState(false);
  const [selectedPatientId, setSelectedPatientId] = useState('');
  const [lookupCode, setLookupCode] = useState('');
  const [selectedRefs, setSelectedRefs] = useState<string[]>([]);
  const [discountAmount, setDiscountAmount] = useState('0');
  const [taxRate, setTaxRate] = useState('0');

  // Record payment modal
  const [payTarget, setPayTarget] = useState<InvoiceRow | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState('Card');
  const [payRef, setPayRef] = useState('');

  // Printable invoice/receipt view
  const [viewInvoiceId, setViewInvoiceId] = useState<string | null>(null);

  // Handle Stripe Checkout redirect return (?stripe_session_id=... or ?stripe_cancelled=1)
  useEffect(() => {
    const sessionId = searchParams.get('stripe_session_id');
    const cancelled = searchParams.get('stripe_cancelled');

    if (cancelled) {
      toast.info('Stripe Checkout Cancelled', 'No payment was charged. You can retry anytime.');
      setSearchParams({}, { replace: true });
      return;
    }

    if (sessionId && handledStripeRef.current !== sessionId) {
      handledStripeRef.current = sessionId;
      setVerifyingStripe(true);
      pharmacyBillingService
        .confirmStripeCheckout(sessionId)
        .then((res) => {
          toast.success(
            'Stripe Payment Successful',
            res.payment?.receiptNumber
              ? `Verified receipt ${res.payment.receiptNumber} issued and invoice updated.`
              : 'Your Stripe card payment has been verified.'
          );
          void queryClient.invalidateQueries({ queryKey: ['invoices'] });
          void queryClient.invalidateQueries({ queryKey: ['payments'] });
          void queryClient.invalidateQueries({ queryKey: ['role-dashboard'] });
          if (res.invoice?._id) {
            setViewInvoiceId(res.invoice._id);
          }
        })
        .catch((err) => {
          toast.error('Stripe Verification Failed', extractApiErrorMessage(err));
        })
        .finally(() => {
          setVerifyingStripe(false);
          setSearchParams({}, { replace: true });
        });
    }
  }, [queryClient, searchParams, setSearchParams, toast]);

  const invoicesQuery = useQuery({
    queryKey: ['invoices', { statusFilter }],
    queryFn: () =>
      pharmacyBillingService.listInvoices({ limit: 50, paymentStatus: statusFilter || undefined })
  });

  const paymentsQuery = useQuery({
    queryKey: ['payments'],
    queryFn: () => pharmacyBillingService.listPayments({ limit: 50 })
  });

  const pendingVerificationCount = (paymentsQuery.data?.data ?? []).filter(
    (p) => p.verificationStatus === 'Pending Verification'
  ).length;

  const verifyPaymentMutation = useMutation({
    mutationFn: ({ id, decision }: { id: string; decision: 'Approve' | 'Reject' }) =>
      pharmacyBillingService.verifyPayment(id, decision),
    onSuccess: (_, vars) => {
      toast.success(
        vars.decision === 'Approve' ? 'Payment Verified & Approved' : 'Payment Declined',
        vars.decision === 'Approve'
          ? 'Invoice balance updated and receipt verified.'
          : 'Payment submission marked as rejected.'
      );
      void queryClient.invalidateQueries({ queryKey: ['invoices'] });
      void queryClient.invalidateQueries({ queryKey: ['payments'] });
      void queryClient.invalidateQueries({ queryKey: ['role-dashboard'] });
    },
    onError: (err) => toast.error('Verification Failed', extractApiErrorMessage(err))
  });

  const patientsQuery = useQuery({
    queryKey: ['patients-billing-select'],
    queryFn: () => coreService.listPatients({ limit: 100 }),
    enabled: createOpen
  });

  const lookupTarget = lookupCode.trim() || selectedPatientId;

  const unbilledQuery = useQuery({
    queryKey: ['unbilled-charges', lookupTarget],
    queryFn: () => pharmacyBillingService.getUnbilledCharges(lookupTarget),
    enabled: createOpen && Boolean(lookupTarget)
  });

  const invoiceDetailQuery = useQuery({
    queryKey: ['invoice-detail', viewInvoiceId],
    queryFn: () => pharmacyBillingService.getInvoice(viewInvoiceId!),
    enabled: Boolean(viewInvoiceId)
  });

  const createInvoiceMutation = useMutation({
    mutationFn: () => {
      const charges = (unbilledQuery.data?.charges ?? []).filter((c) =>
        selectedRefs.includes(c.referenceId)
      );
      if (charges.length === 0) {
        throw new Error('Select at least one unbilled charge to invoice');
      }
      const resolvedPatientId =
        (unbilledQuery.data?.patient as { _id?: string } | undefined)?._id || selectedPatientId;
      const resolvedVisitId = (
        unbilledQuery.data as unknown as { visit?: { _id?: string } } | undefined
      )?.visit?._id;
      return pharmacyBillingService.createInvoice({
        patientId: resolvedPatientId,
        outpatientVisitId: resolvedVisitId,
        discountAmount: Number(discountAmount) || 0,
        taxRate: Number(taxRate) || 0,
        items: charges.map((c) => ({
          chargeType: c.chargeType,
          referenceModel: c.referenceModel,
          referenceId: c.referenceId
        }))
      });
    },
    onSuccess: () => {
      toast.success('Invoice Generated', 'All line prices calculated authoritatively on the server.');
      setCreateOpen(false);
      setSelectedRefs([]);
      void queryClient.invalidateQueries({ queryKey: ['invoices'] });
    },
    onError: (err) => toast.error('Invoice Creation Failed', extractApiErrorMessage(err))
  });

  const recordPaymentMutation = useMutation({
    mutationFn: () =>
      pharmacyBillingService.recordPayment({
        invoiceId: payTarget!._id,
        amount: Number(payAmount),
        paymentMethod: payMethod,
        transactionReference: payRef || undefined
      }),
    onSuccess: () => {
      toast.success('Payment Recorded', 'Invoice balance and receipt updated.');
      setPayTarget(null);
      setPayAmount('');
      setPayRef('');
      void queryClient.invalidateQueries({ queryKey: ['invoices'] });
      void queryClient.invalidateQueries({ queryKey: ['payments'] });
    },
    onError: (err) => toast.error('Payment Failed', extractApiErrorMessage(err))
  });

  const invoiceCols: ColumnDef<InvoiceRow>[] = [
    {
      key: 'invoiceNumber',
      header: 'Invoice #',
      render: (r) => <span className="font-mono text-xs font-semibold text-navy-900">{r.invoiceNumber}</span>
    },
    {
      key: 'patient',
      header: 'Patient',
      render: (r) => (
        <div>
          <p className="font-semibold text-slate-900">
            {r.patientId?.firstName} {r.patientId?.lastName}
          </p>
          <p className="font-mono text-xs text-slate-500">{r.patientId?.patientId}</p>
        </div>
      )
    },
    {
      key: 'total',
      header: 'Total',
      align: 'right',
      render: (r) => <span className="font-semibold text-slate-900 tabular-nums">{formatCurrency(r.totalAmount)}</span>
    },
    {
      key: 'paid',
      header: 'Paid / Balance',
      align: 'right',
      render: (r) => (
        <div className="tabular-nums">
          <p className="text-xs font-medium text-emerald-700">Paid: {formatCurrency(r.paidAmount)}</p>
          <p className="text-xs font-semibold text-slate-700">Due: {formatCurrency(r.balanceAmount)}</p>
        </div>
      )
    },
    {
      key: 'status',
      header: 'Status',
      render: (r) => <StatusBadge status={r.paymentStatus} />
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (r) => (
        <div className="inline-flex gap-1.5">
          <Button
            size="sm"
            variant="ghost"
            leftIcon={<FileText className="h-3.5 w-3.5" />}
            onClick={() => setViewInvoiceId(r._id)}
          >
            View
          </Button>
          {r.balanceAmount > 0 && r.paymentStatus !== 'Cancelled' && (
            isPatient ? (
              <Button
                size="sm"
                variant="clinical"
                leftIcon={<CreditCard className="h-3.5 w-3.5" />}
                onClick={() => setPatientPayInvoice(r)}
              >
                Pay Now
              </Button>
            ) : (
              <PermissionGate permission="payments:record">
                <Button
                  size="sm"
                  variant="clinical"
                  leftIcon={<CreditCard className="h-3.5 w-3.5" />}
                  onClick={() => {
                    setPayTarget(r);
                    setPayAmount(String(r.balanceAmount));
                  }}
                >
                  Record Payment
                </Button>
              </PermissionGate>
            )
          )}
        </div>
      )
    }
  ];

  const paymentCols: ColumnDef<PaymentRow>[] = [
    { key: 'receipt', header: 'Receipt #', render: (r) => <span className="font-mono text-xs font-semibold text-navy-900">{r.receiptNumber}</span> },
    { key: 'invoice', header: 'Invoice #', render: (r) => <span className="font-mono text-xs">{r.invoiceId?.invoiceNumber}</span> },
    { key: 'patient', header: 'Patient', render: (r) => `${r.patientId?.firstName} ${r.patientId?.lastName}` },
    {
      key: 'method',
      header: 'Method & Ref',
      render: (r) => (
        <div>
          <Badge variant="info">{r.paymentMethod}</Badge>
          {r.transactionReference && (
            <p className="mt-0.5 font-mono text-[11px] text-slate-500">{r.transactionReference}</p>
          )}
        </div>
      )
    },
    {
      key: 'amount',
      header: 'Amount',
      align: 'right',
      render: (r) => (
        <span className={`font-bold tabular-nums ${r.type === 'Refund' ? 'text-red-600' : 'text-emerald-700'}`}>
          {r.type === 'Refund' ? '-' : '+'}
          {formatCurrency(r.amount)}
        </span>
      )
    },
    {
      key: 'verification',
      header: 'Verification',
      render: (r) => {
        const status = r.verificationStatus || 'Verified';
        return (
          <Badge
            variant={
              status === 'Verified'
                ? 'success'
                : status === 'Pending Verification'
                  ? 'warning'
                  : 'danger'
            }
          >
            {status}
          </Badge>
        );
      }
    },
    { key: 'date', header: 'Date', render: (r) => <span className="text-xs text-slate-600">{formatDateTime(r.paymentDate)}</span> },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (r) =>
        r.verificationStatus === 'Pending Verification' ? (
          <PermissionGate permission="payments:record">
            <div className="inline-flex gap-1.5">
              <Button
                size="sm"
                variant="clinical"
                leftIcon={<CheckCircle2 className="h-3.5 w-3.5" />}
                isLoading={verifyPaymentMutation.isPending}
                onClick={() => verifyPaymentMutation.mutate({ id: r._id, decision: 'Approve' })}
              >
                Approve
              </Button>
              <Button
                size="sm"
                variant="danger"
                leftIcon={<XCircle className="h-3.5 w-3.5" />}
                isLoading={verifyPaymentMutation.isPending}
                onClick={() => verifyPaymentMutation.mutate({ id: r._id, decision: 'Reject' })}
              >
                Reject
              </Button>
            </div>
          </PermissionGate>
        ) : (
          <span className="text-xs text-slate-400">—</span>
        )
    }
  ];

  const detail = invoiceDetailQuery.data;

  return (
    <div>
      <PageHeader
        title="Billing & Payment Management"
        description="Server-priced hospital invoicing across consultations, laboratory, pharmacy, and admissions with partial payment & receipt support."
        actions={
          <PermissionGate permission="invoices:create">
            <Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => setCreateOpen(true)}>
              Generate Invoice
            </Button>
          </PermissionGate>
        }
      />

      {verifyingStripe && (
        <div className="mb-4 rounded-xl border border-clinical-200 bg-clinical-50 px-4 py-3 text-sm font-medium text-clinical-800">
          Verifying your Stripe card payment and generating official receipt...
        </div>
      )}

      <div className="mb-5 flex gap-2 border-b border-slate-200 pb-3">
        <button
          type="button"
          onClick={() => setTab('invoices')}
          className={`rounded-lg px-4 py-2 text-sm font-medium ${
            tab === 'invoices' ? 'bg-navy-900 text-white' : 'bg-white text-slate-600 hover:bg-slate-100'
          }`}
        >
          Invoices
        </button>
        <button
          type="button"
          onClick={() => setTab('payments')}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium ${
            tab === 'payments' ? 'bg-navy-900 text-white' : 'bg-white text-slate-600 hover:bg-slate-100'
          }`}
        >
          <span>Payment Receipts Ledger</span>
          {pendingVerificationCount > 0 && (
            <span className="rounded-full bg-amber-500 px-2 py-0.5 text-[11px] font-bold text-white">
              {pendingVerificationCount} Pending
            </span>
          )}
        </button>
      </div>

      {tab === 'invoices' ? (
        <DataTable
          columns={invoiceCols}
          data={invoicesQuery.data?.data ?? []}
          rowKey={(r) => r._id}
          isLoading={invoicesQuery.isLoading}
          filters={
            <select
              aria-label="Filter invoice status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
            >
              <option value="">All Payment Statuses</option>
              {['Pending', 'Partially Paid', 'Paid', 'Refunded', 'Cancelled'].map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          }
        />
      ) : (
        <DataTable
          columns={paymentCols}
          data={paymentsQuery.data?.data ?? []}
          rowKey={(r) => r._id}
          isLoading={paymentsQuery.isLoading}
        />
      )}

      {/* Generate Invoice Modal */}
      <Modal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Generate Patient Invoice"
        description="Select unbilled consultations, lab tests, dispensed prescriptions, or admissions. Unit prices are enforced by the backend."
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button
              isLoading={createInvoiceMutation.isPending}
              disabled={selectedRefs.length === 0}
              onClick={() => createInvoiceMutation.mutate()}
            >
              Generate Invoice
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <Select
              label="Select Patient"
              placeholder="Choose patient..."
              value={selectedPatientId}
              onChange={(e) => {
                setSelectedPatientId(e.target.value);
                setLookupCode('');
                setSelectedRefs([]);
              }}
              options={(patientsQuery.data?.data ?? []).map((p) => ({
                value: p._id,
                label: `${p.patientId} — ${p.firstName} ${p.lastName}`
              }))}
            />
            <Input
              label="Or Search by Visit / Patient ID"
              placeholder="OPD-2026-000001 or PAT-2026-000001"
              value={lookupCode}
              onChange={(e) => {
                setLookupCode(e.target.value);
                setSelectedRefs([]);
              }}
            />
          </div>

          {lookupTarget && (
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                Unbilled Authoritative Charges
              </p>
              {unbilledQuery.isLoading ? (
                <p className="text-xs text-slate-500">Fetching unbilled charges...</p>
              ) : (unbilledQuery.data?.charges ?? []).length === 0 ? (
                <p className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-center text-xs text-slate-500">
                  No unbilled charges found for this patient.
                </p>
              ) : (
                <div className="max-h-56 space-y-2 overflow-y-auto">
                  {unbilledQuery.data!.charges.map((ch: UnbilledCharge) => {
                    const checked = selectedRefs.includes(ch.referenceId);
                    return (
                      <label
                        key={ch.referenceId}
                        className="flex cursor-pointer items-center justify-between rounded-lg border border-slate-200 p-3 text-sm hover:bg-slate-50"
                      >
                        <div className="flex items-center gap-3">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setSelectedRefs((prev) => [...prev, ch.referenceId]);
                              } else {
                                setSelectedRefs((prev) => prev.filter((id) => id !== ch.referenceId));
                              }
                            }}
                            className="rounded border-slate-300 text-clinical-600"
                          />
                          <div>
                            <p className="font-medium text-slate-900">{ch.description}</p>
                            <p className="text-xs text-slate-500">
                              {ch.chargeType} • Qty {ch.quantity} × {formatCurrency(ch.unitPrice)}
                            </p>
                          </div>
                        </div>
                        <span className="font-bold text-navy-900 tabular-nums">
                          {formatCurrency(ch.quantity * ch.unitPrice)}
                        </span>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Authorized Discount (LKR)"
              type="number"
              min={0}
              step="0.01"
              value={discountAmount}
              onChange={(e) => setDiscountAmount(e.target.value)}
            />
            <Input
              label="Tax Rate (%)"
              type="number"
              min={0}
              max={50}
              step="0.1"
              value={taxRate}
              onChange={(e) => setTaxRate(e.target.value)}
            />
          </div>
        </div>
      </Modal>

      {/* Record Payment Modal */}
      <Modal
        isOpen={Boolean(payTarget)}
        onClose={() => setPayTarget(null)}
        title={`Record Payment — ${payTarget?.invoiceNumber || ''}`}
        description={`Outstanding balance: ${formatCurrency(payTarget?.balanceAmount ?? 0)}`}
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setPayTarget(null)}>
              Cancel
            </Button>
            <Button
              variant="clinical"
              isLoading={recordPaymentMutation.isPending}
              onClick={() => recordPaymentMutation.mutate()}
            >
              Record Payment
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Input
            label="Payment Amount (LKR)"
            type="number"
            step="0.01"
            min="0.01"
            max={payTarget?.balanceAmount}
            required
            value={payAmount}
            onChange={(e) => setPayAmount(e.target.value)}
          />
          <Select
            label="Payment Method"
            value={payMethod}
            onChange={(e) => setPayMethod(e.target.value)}
            options={[
              { value: 'Cash', label: 'Cash' },
              { value: 'Card', label: 'Card' },
              { value: 'Bank Transfer', label: 'Bank Transfer' }
            ]}
          />
          <Input
            label="Transaction Reference (Optional)"
            placeholder="TXN-984412"
            value={payRef}
            onChange={(e) => setPayRef(e.target.value)}
          />
        </div>
      </Modal>

      {/* Printable Invoice & Receipt Modal */}
      <Modal
        isOpen={Boolean(viewInvoiceId)}
        onClose={() => setViewInvoiceId(null)}
        title="Hospital Invoice & Payment Receipt"
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setViewInvoiceId(null)}>
              Close
            </Button>
            <Button
              variant="clinical"
              leftIcon={<Printer className="h-4 w-4" />}
              disabled={!detail}
              onClick={() => detail && printInvoicePdf(detail)}
            >
              Print / Save PDF
            </Button>
          </>
        }
      >
        {invoiceDetailQuery.isLoading || !detail ? (
          <p className="py-8 text-center text-sm text-slate-500">Loading invoice...</p>
        ) : (
          <div className="space-y-4 text-sm">
            {/* Branded Deep Navy + Medical Teal Header Preview */}
            <div className="overflow-hidden rounded-xl border border-navy-800">
              <div className="flex flex-wrap items-start justify-between gap-3 bg-navy-900 px-5 py-4 text-white">
                <div>
                  <h3 className="font-display text-lg font-extrabold tracking-tight text-white">
                    MetroCare <span className="text-clinical-400">Hospital Colombo</span>
                  </h3>
                  <p className="mt-0.5 text-[11px] text-slate-300">
                    No. 250, Ward Place, Colombo 07 • +94 11 269 1111 • care@metrocare.lk
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-mono text-sm font-bold text-clinical-300">
                    {detail.invoiceNumber}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-300">
                    Issued {formatDate(detail.issueDate)}
                  </p>
                  <div className="mt-1.5">
                    <StatusBadge status={detail.paymentStatus} />
                  </div>
                </div>
              </div>
              <div className="h-1 bg-gradient-to-r from-clinical-600 via-clinical-400 to-sky-500" />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs">
                <p className="text-[10px] font-bold uppercase tracking-wider text-clinical-700">
                  Billed To
                </p>
                <p className="mt-1 text-sm font-bold text-navy-900">
                  {detail.patientId?.firstName} {detail.patientId?.lastName}
                </p>
                <p className="font-mono text-slate-600">{detail.patientId?.patientId}</p>
                <p className="text-slate-600">{detail.patientId?.contactNumber}</p>
              </div>
              <div className="rounded-xl border border-clinical-200 bg-clinical-50/50 p-3.5 text-xs">
                <p className="text-[10px] font-bold uppercase tracking-wider text-clinical-700">
                  Payment Summary
                </p>
                <div className="mt-1 space-y-1 tabular-nums">
                  <div className="flex justify-between">
                    <span className="text-slate-600">Total Amount</span>
                    <span className="font-bold text-navy-900">
                      {formatCurrency(detail.totalAmount)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">Paid</span>
                    <span className="font-bold text-emerald-700">
                      {formatCurrency(detail.paidAmount)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">Balance Due</span>
                    <span className="font-bold text-navy-900">
                      {formatCurrency(detail.balanceAmount)}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="bg-navy-900 text-white">
                    <th className="px-3 py-2.5 font-semibold">Description</th>
                    <th className="px-3 py-2.5 font-semibold">Category</th>
                    <th className="px-3 py-2.5 text-right font-semibold">Qty</th>
                    <th className="px-3 py-2.5 text-right font-semibold">Unit Price</th>
                    <th className="px-3 py-2.5 text-right font-semibold">Line Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(detail.items ?? []).map((it, idx) => (
                    <tr key={idx} className={idx % 2 === 1 ? 'bg-slate-50/70' : 'bg-white'}>
                      <td className="px-3 py-2.5 font-medium text-navy-900">{it.description}</td>
                      <td className="px-3 py-2.5">
                        <Badge variant="info">{it.chargeType}</Badge>
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums">{it.quantity}</td>
                      <td className="px-3 py-2.5 text-right whitespace-nowrap tabular-nums text-slate-700">
                        {formatCurrency(it.unitPrice)}
                      </td>
                      <td className="px-3 py-2.5 text-right whitespace-nowrap font-semibold tabular-nums text-navy-900">
                        {formatCurrency(it.lineTotal)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="ml-auto max-w-xs overflow-hidden rounded-xl border border-slate-200 text-xs tabular-nums">
              <div className="space-y-1 p-3">
                <div className="flex justify-between">
                  <span className="text-slate-500">Subtotal</span>
                  <span>{formatCurrency(detail.subtotal)}</span>
                </div>
                {detail.discountAmount > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Discount</span>
                    <span>-{formatCurrency(detail.discountAmount)}</span>
                  </div>
                )}
                {detail.taxAmount > 0 && (
                  <div className="flex justify-between">
                    <span className="text-slate-500">Tax</span>
                    <span>{formatCurrency(detail.taxAmount)}</span>
                  </div>
                )}
              </div>
              <div className="flex justify-between bg-navy-900 px-3 py-2.5 text-sm font-bold text-white">
                <span>Total Amount</span>
                <span>{formatCurrency(detail.totalAmount)}</span>
              </div>
              <div className="space-y-1 bg-slate-50 p-3">
                <div className="flex justify-between font-semibold text-emerald-700">
                  <span>Paid</span>
                  <span>{formatCurrency(detail.paidAmount)}</span>
                </div>
                <div className="flex justify-between font-bold text-navy-900">
                  <span>Balance Due</span>
                  <span>{formatCurrency(detail.balanceAmount)}</span>
                </div>
              </div>
            </div>

            {(detail.payments ?? []).length > 0 && (
              <div className="border-t border-slate-200 pt-3">
                <p className="mb-2 text-xs font-semibold uppercase text-slate-500">
                  Payment Receipts
                </p>
                {detail.payments!.map((p) => (
                  <div key={p._id} className="flex justify-between py-1 text-xs">
                    <span>
                      {p.receiptNumber} • {p.paymentMethod} ({formatDateTime(p.paymentDate)})
                    </span>
                    <span className="font-semibold text-emerald-700 tabular-nums">
                      {formatCurrency(p.amount)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </Modal>

      <PatientPayModal
        invoice={patientPayInvoice}
        onClose={() => setPatientPayInvoice(null)}
      />
    </div>
  );
};
