import { InvoiceRow } from '@/services/pharmacyBilling.service';
import { formatCurrency, formatDate, formatDateTime } from '@/utils/formatters';

function escapeHtml(value?: string | number | null): string {
  if (value === undefined || value === null) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getStatusStyles(status: string): { bg: string; border: string; color: string } {
  switch (status) {
    case 'Paid':
      return { bg: '#ECFDF5', border: '#A7F3D0', color: '#047857' };
    case 'Partially Paid':
      return { bg: '#FFFBEB', border: '#FDE68A', color: '#B45309' };
    case 'Cancelled':
    case 'Refunded':
      return { bg: '#FEF2F2', border: '#FECACA', color: '#B91C1C' };
    default:
      return { bg: '#F0F9FF', border: '#BAE6FD', color: '#0369A1' };
  }
}

/**
 * Generates a commercial-grade A4 hospital invoice & payment receipt in the
 * MetroCare Deep Navy (#0F2942) + Medical Teal (#0D9488) theme and invokes the
 * browser's native Print / Save-as-PDF dialog via a clean isolated iframe.
 */
export function printInvoicePdf(invoice: InvoiceRow): void {
  const statusStyle = getStatusStyles(invoice.paymentStatus);
  const patientName =
    `${invoice.patientId?.firstName ?? ''} ${invoice.patientId?.lastName ?? ''}`.trim() || 'Patient';
  const patientCode = invoice.patientId?.patientId || '—';
  const patientPhone = invoice.patientId?.contactNumber || '—';
  const items = invoice.items ?? [];
  const payments = invoice.payments ?? [];

  const itemRowsHtml = items
    .map(
      (it, idx) => `
      <tr class="${idx % 2 === 1 ? 'alt-row' : ''}">
        <td class="col-num">${idx + 1}</td>
        <td class="col-desc">${escapeHtml(it.description)}</td>
        <td class="col-type"><span class="cat-pill">${escapeHtml(it.chargeType)}</span></td>
        <td class="col-qty">${escapeHtml(it.quantity)}</td>
        <td class="col-money">${escapeHtml(formatCurrency(it.unitPrice))}</td>
        <td class="col-money strong">${escapeHtml(formatCurrency(it.lineTotal))}</td>
      </tr>`
    )
    .join('');

  const paymentsHtml =
    payments.length > 0
      ? `
      <section class="payments-section">
        <div class="section-heading">
          <span class="dot"></span>
          <span>Payment Receipts &amp; Transaction History</span>
        </div>
        <table class="data-table compact">
          <thead>
            <tr>
              <th>Receipt #</th>
              <th>Method</th>
              <th>Reference</th>
              <th>Status</th>
              <th>Date &amp; Time</th>
              <th class="right">Amount</th>
            </tr>
          </thead>
          <tbody>
            ${payments
              .map((p) => {
                const verStatus = p.verificationStatus || 'Verified';
                const verClass =
                  verStatus === 'Verified'
                    ? 'ver-ok'
                    : verStatus === 'Pending Verification'
                      ? 'ver-pending'
                      : 'ver-rej';
                return `
                  <tr>
                    <td class="mono strong">${escapeHtml(p.receiptNumber)}</td>
                    <td>${escapeHtml(p.paymentMethod)}</td>
                    <td class="mono">${escapeHtml(p.transactionReference || '—')}</td>
                    <td><span class="ver-pill ${verClass}">${escapeHtml(verStatus)}</span></td>
                    <td>${escapeHtml(formatDateTime(p.paymentDate))}</td>
                    <td class="right strong ${p.type === 'Refund' ? 'text-red' : 'text-teal'}">
                      ${p.type === 'Refund' ? '-' : '+'}${escapeHtml(formatCurrency(p.amount))}
                    </td>
                  </tr>`;
              })
              .join('')}
          </tbody>
        </table>
      </section>`
      : '';

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>MetroCare_Invoice_${escapeHtml(invoice.invoiceNumber)}</title>
  <style>
    @page {
      size: A4;
      margin: 12mm;
    }
    * {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    body {
      margin: 0;
      padding: 0;
      font-family: 'Inter', 'Segoe UI', -apple-system, BlinkMacSystemFont, sans-serif;
      color: #0F172A;
      background: #FFFFFF;
      font-size: 12px;
      line-height: 1.5;
    }
    .sheet {
      max-width: 820px;
      margin: 0 auto;
      border: 1px solid #E2E8F0;
      border-radius: 14px;
      overflow: hidden;
      background: #FFFFFF;
    }
    .header-banner {
      background: linear-gradient(135deg, #0F2942 0%, #163B5C 65%, #0D6E6E 100%);
      color: #FFFFFF;
      padding: 24px 28px;
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 20px;
    }
    .teal-accent-bar {
      height: 4px;
      background: linear-gradient(90deg, #0D9488 0%, #14B8A6 60%, #0284C7 100%);
    }
    .brand-row {
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .logo-box {
      width: 44px;
      height: 44px;
      border-radius: 11px;
      background: rgba(255, 255, 255, 0.14);
      border: 1px solid rgba(255, 255, 255, 0.25);
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }
    .brand-name {
      margin: 0;
      font-size: 20px;
      font-weight: 800;
      letter-spacing: -0.02em;
      color: #FFFFFF;
    }
    .brand-name span {
      color: #5EEAD4;
    }
    .brand-sub {
      margin: 2px 0 0;
      font-size: 10px;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      color: #CBD5E1;
      font-weight: 600;
    }
    .hospital-contact {
      margin-top: 10px;
      font-size: 11px;
      color: #E2E8F0;
      line-height: 1.55;
    }
    .invoice-meta {
      text-align: right;
    }
    .doc-label {
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.16em;
      text-transform: uppercase;
      color: #99F6E4;
      margin: 0;
    }
    .inv-number {
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 18px;
      font-weight: 800;
      color: #FFFFFF;
      margin: 4px 0 6px;
    }
    .meta-dates {
      font-size: 11px;
      color: #CBD5E1;
      margin: 0 0 10px;
    }
    .status-badge {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 4px 12px;
      border-radius: 9999px;
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.04em;
      text-transform: uppercase;
      background: ${statusStyle.bg};
      border: 1px solid ${statusStyle.border};
      color: ${statusStyle.color};
    }
    .body-content {
      padding: 24px 28px;
    }
    .info-grid {
      display: grid;
      grid-template-columns: 1.2fr 1fr;
      gap: 16px;
      margin-bottom: 22px;
    }
    .info-card {
      border: 1px solid #E2E8F0;
      border-radius: 10px;
      padding: 14px 16px;
      background: #F8FAFC;
    }
    .info-card.highlight {
      background: #F0FDFA;
      border-color: #99F6E4;
    }
    .card-label {
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 0.1em;
      text-transform: uppercase;
      color: #0D9488;
      margin: 0 0 6px;
    }
    .patient-name {
      font-size: 15px;
      font-weight: 700;
      color: #0F2942;
      margin: 0;
    }
    .patient-meta {
      margin: 3px 0 0;
      font-size: 11.5px;
      color: #475569;
    }
    .summary-row {
      display: flex;
      justify-content: space-between;
      font-size: 11.5px;
      color: #334155;
      margin-bottom: 4px;
    }
    .summary-row:last-child {
      margin-bottom: 0;
    }
    .section-heading {
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: #0F2942;
      margin-bottom: 10px;
    }
    .section-heading .dot {
      width: 7px;
      height: 7px;
      border-radius: 9999px;
      background: #0D9488;
    }
    .data-table {
      width: 100%;
      border-collapse: collapse;
      border: 1px solid #E2E8F0;
      border-radius: 10px;
      overflow: hidden;
    }
    .data-table thead th {
      background: #0F2942;
      color: #FFFFFF;
      font-size: 10.5px;
      font-weight: 700;
      letter-spacing: 0.05em;
      text-transform: uppercase;
      padding: 10px 12px;
      text-align: left;
    }
    .data-table tbody td {
      padding: 10px 12px;
      border-top: 1px solid #E2E8F0;
      font-size: 12px;
      color: #1E293B;
      vertical-align: middle;
    }
    .data-table.compact tbody td {
      padding: 8px 10px;
      font-size: 11px;
    }
    .alt-row {
      background: #F8FAFC;
    }
    .col-num { width: 32px; color: #64748B; text-align: center; }
    .col-desc { font-weight: 600; color: #0F2942; }
    .col-type { width: 115px; }
    .col-qty { width: 48px; text-align: right; font-variant-numeric: tabular-nums; }
    .col-money { width: 125px; text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
    .right { text-align: right !important; }
    .strong { font-weight: 700; color: #0F2942; }
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 11px; }
    .cat-pill {
      display: inline-block;
      padding: 2px 8px;
      border-radius: 9999px;
      background: #F0FDFA;
      border: 1px solid #CCFBF1;
      color: #0F766E;
      font-size: 10.5px;
      font-weight: 600;
    }
    .totals-wrap {
      margin-top: 18px;
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      gap: 20px;
    }
    .stamp-box {
      flex: 1;
    }
    .paid-stamp {
      display: inline-block;
      border: 2.5px solid #0D9488;
      color: #0F766E;
      background: #F0FDFA;
      padding: 6px 16px;
      border-radius: 8px;
      font-weight: 800;
      font-size: 13px;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      transform: rotate(-3deg);
    }
    .totals-box {
      width: 290px;
      border: 1px solid #E2E8F0;
      border-radius: 10px;
      overflow: hidden;
      background: #FFFFFF;
    }
    .totals-inner {
      padding: 12px 16px;
    }
    .tot-line {
      display: flex;
      justify-content: space-between;
      font-size: 12px;
      padding: 3.5px 0;
      font-variant-numeric: tabular-nums;
      color: #334155;
    }
    .tot-grand {
      background: #0F2942;
      color: #FFFFFF;
      padding: 10px 16px;
      display: flex;
      justify-content: space-between;
      font-size: 14px;
      font-weight: 800;
      font-variant-numeric: tabular-nums;
    }
    .tot-footer {
      background: #F8FAFC;
      padding: 10px 16px;
      border-top: 1px solid #E2E8F0;
    }
    .text-teal { color: #0F766E !important; }
    .text-red { color: #B91C1C !important; }
    .payments-section {
      margin-top: 22px;
    }
    .ver-pill {
      display: inline-block;
      padding: 2px 7px;
      border-radius: 9999px;
      font-size: 10px;
      font-weight: 700;
    }
    .ver-ok { background: #ECFDF5; color: #047857; }
    .ver-pending { background: #FFFBEB; color: #B45309; }
    .ver-rej { background: #FEF2F2; color: #B91C1C; }
    .footer-bar {
      margin-top: 26px;
      padding-top: 16px;
      border-top: 1px dashed #CBD5E1;
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      gap: 20px;
    }
    .footer-note {
      font-size: 10.5px;
      color: #64748B;
      max-width: 440px;
    }
    .signature-box {
      text-align: center;
      width: 190px;
    }
    .sig-line {
      border-top: 1px solid #0F2942;
      margin-bottom: 4px;
    }
    .sig-label {
      font-size: 10.5px;
      font-weight: 600;
      color: #0F2942;
    }
  </style>
</head>
<body>
  <div class="sheet">
    <header class="header-banner">
      <div>
        <div class="brand-row">
          <div class="logo-box">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#5EEAD4" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
              <path d="M22 12h-2.48a2 2 0 0 0-1.93 1.46l-2.35 8.36a.25.25 0 0 1-.48 0L9.24 2.18a.25.25 0 0 0-.48 0l-2.35 8.36A2 2 0 0 1 4.49 12H2" />
            </svg>
          </div>
          <div>
            <h1 class="brand-name">MetroCare <span>HMS</span></h1>
            <p class="brand-sub">MetroCare Hospital Colombo</p>
          </div>
        </div>
        <div class="hospital-contact">
          No. 250, Ward Place, Colombo 07, Sri Lanka<br/>
          24/7 Hotline: +94 11 269 1111 &nbsp;•&nbsp; Email: care@metrocare.lk
        </div>
      </div>

      <div class="invoice-meta">
        <p class="doc-label">Official Invoice &amp; Receipt</p>
        <p class="inv-number">${escapeHtml(invoice.invoiceNumber)}</p>
        <p class="meta-dates">
          Issued: ${escapeHtml(formatDate(invoice.issueDate))}<br/>
          Due Date: ${escapeHtml(formatDate(invoice.dueDate))}
        </p>
        <span class="status-badge">${escapeHtml(invoice.paymentStatus)}</span>
      </div>
    </header>
    <div class="teal-accent-bar"></div>

    <main class="body-content">
      <section class="info-grid">
        <div class="info-card">
          <p class="card-label">Billed To (Patient)</p>
          <p class="patient-name">${escapeHtml(patientName)}</p>
          <p class="patient-meta">
            Patient ID: <strong class="mono">${escapeHtml(patientCode)}</strong><br/>
            Phone: ${escapeHtml(patientPhone)}
          </p>
        </div>
        <div class="info-card highlight">
          <p class="card-label">Payment Summary</p>
          <div class="summary-row">
            <span>Currency</span>
            <strong>Sri Lankan Rupee (LKR)</strong>
          </div>
          <div class="summary-row">
            <span>Invoice Total</span>
            <strong>${escapeHtml(formatCurrency(invoice.totalAmount))}</strong>
          </div>
          <div class="summary-row">
            <span>Amount Paid</span>
            <strong class="text-teal">${escapeHtml(formatCurrency(invoice.paidAmount))}</strong>
          </div>
          <div class="summary-row">
            <span>Balance Due</span>
            <strong>${escapeHtml(formatCurrency(invoice.balanceAmount))}</strong>
          </div>
        </div>
      </section>

      <section>
        <div class="section-heading">
          <span class="dot"></span>
          <span>Itemized Hospital Services</span>
        </div>
        <table class="data-table">
          <thead>
            <tr>
              <th class="col-num">#</th>
              <th>Description</th>
              <th>Category</th>
              <th class="right">Qty</th>
              <th class="right">Unit Price</th>
              <th class="right">Line Total</th>
            </tr>
          </thead>
          <tbody>
            ${itemRowsHtml}
          </tbody>
        </table>
      </section>

      <section class="totals-wrap">
        <div class="stamp-box">
          ${
            invoice.paymentStatus === 'Paid'
              ? '<div class="paid-stamp">✓ Paid in Full</div>'
              : '<p class="footer-note">Please settle any remaining balance at the Accounts Desk or via Online Payment in your MetroCare Patient Portal.</p>'
          }
        </div>
        <div class="totals-box">
          <div class="totals-inner">
            <div class="tot-line">
              <span>Subtotal</span>
              <span>${escapeHtml(formatCurrency(invoice.subtotal))}</span>
            </div>
            ${
              invoice.discountAmount > 0
                ? `<div class="tot-line text-teal">
                    <span>Authorized Discount</span>
                    <span>-${escapeHtml(formatCurrency(invoice.discountAmount))}</span>
                  </div>`
                : ''
            }
            ${
              invoice.taxAmount > 0
                ? `<div class="tot-line">
                    <span>Tax</span>
                    <span>${escapeHtml(formatCurrency(invoice.taxAmount))}</span>
                  </div>`
                : ''
            }
          </div>
          <div class="tot-grand">
            <span>Total Amount</span>
            <span>${escapeHtml(formatCurrency(invoice.totalAmount))}</span>
          </div>
          <div class="tot-footer">
            <div class="tot-line text-teal strong">
              <span>Total Paid</span>
              <span>${escapeHtml(formatCurrency(invoice.paidAmount))}</span>
            </div>
            <div class="tot-line strong">
              <span>Balance Due</span>
              <span>${escapeHtml(formatCurrency(invoice.balanceAmount))}</span>
            </div>
          </div>
        </div>
      </section>

      ${paymentsHtml}

      <footer class="footer-bar">
        <div class="footer-note">
          <strong>MetroCare Hospital Colombo — Official Financial Document</strong><br/>
          All charges are calculated authoritatively by MetroCare HMS. Keep this receipt for medical insurance and clinical follow-up records.
        </div>
        <div class="signature-box">
          <div class="sig-line"></div>
          <div class="sig-label">Authorized Accounts Officer</div>
        </div>
      </footer>
    </main>
  </div>
</body>
</html>`;

  // Render in a hidden isolated iframe so printing never shows background UI or triggers popup blockers
  const existing = document.getElementById('hms-invoice-print-frame');
  if (existing) existing.remove();

  const iframe = document.createElement('iframe');
  iframe.id = 'hms-invoice-print-frame';
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (!doc || !iframe.contentWindow) return;

  doc.open();
  doc.write(html);
  doc.close();

  const win = iframe.contentWindow;
  const triggerPrint = () => {
    win.focus();
    win.print();
    setTimeout(() => iframe.remove(), 1500);
  };

  if (doc.readyState === 'complete') {
    setTimeout(triggerPrint, 120);
  } else {
    iframe.onload = () => setTimeout(triggerPrint, 120);
  }
}
