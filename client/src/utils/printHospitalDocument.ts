import { LabRequestItem, MedicalRecordItem } from '@/services/clinical.service';
import { AppointmentItem } from '@/services/core.service';
import { formatCurrency, formatDateTime } from '@/utils/formatters';

function esc(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function openBrandedDocument(docTitle: string, badgeLabel: string, bodyHtml: string): void {
  const win = window.open('', '_blank', 'width=860,height=960');
  if (!win) {
    window.print();
    return;
  }

  win.document.write(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>${esc(docTitle)}</title>
  <style>
    @page { size: A4; margin: 0; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 13mm 14mm;
      font-family: 'Segoe UI', Inter, Arial, sans-serif;
      color: #0F2942;
      background: #FFFFFF;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .sheet { border: 1px solid #E2E8F0; border-radius: 16px; overflow: hidden; }
    .banner {
      background: linear-gradient(135deg, #091A2B 0%, #0F2942 58%, #0F766E 100%);
      color: #FFFFFF;
      padding: 20px 24px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 16px;
    }
    .brand { margin: 0; font-size: 20px; font-weight: 800; letter-spacing: -0.02em; }
    .brand span { color: #5EEAD4; }
    .sub { margin: 4px 0 0; font-size: 11px; color: #CBD5E1; }
    .badge {
      display: inline-block;
      padding: 5px 12px;
      border-radius: 999px;
      background: rgba(20, 184, 166, 0.22);
      border: 1px solid rgba(94, 234, 212, 0.45);
      color: #CCFBF1;
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.06em;
    }
    .accent { height: 4px; background: linear-gradient(90deg, #0D9488 0%, #14B8A6 55%, #0284C7 100%); }
    .body { padding: 20px 24px; }
    .meta-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 12px;
      background: #F8FAFC;
      border: 1px solid #E2E8F0;
      border-radius: 12px;
      padding: 14px 16px;
      margin-bottom: 16px;
    }
    .meta-grid-4 {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 10px;
      margin-bottom: 16px;
    }
    .kpi {
      border: 1px solid #E2E8F0;
      border-radius: 10px;
      padding: 10px 12px;
      background: #F8FAFC;
    }
    .label {
      font-size: 10px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      color: #64748B;
    }
    .val { font-size: 13px; font-weight: 700; color: #0F2942; margin-top: 3px; }
    .mono { font-family: Consolas, Menlo, monospace; }
    .section { margin-top: 14px; }
    .section-title {
      font-size: 11px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      color: #0F766E;
      margin: 0 0 8px;
    }
    .box {
      border: 1px solid #E2E8F0;
      border-radius: 10px;
      padding: 12px 14px;
      font-size: 12.5px;
      line-height: 1.55;
      color: #1E293B;
      background: #FFFFFF;
    }
    table { width: 100%; border-collapse: collapse; margin-top: 8px; font-size: 12px; }
    th {
      background: #0F2942;
      color: #FFFFFF;
      text-align: left;
      padding: 8px 10px;
      font-size: 10.5px;
      text-transform: uppercase;
      letter-spacing: 0.05em;
    }
    td { padding: 8px 10px; border-bottom: 1px solid #E2E8F0; color: #1E293B; }
    tr:nth-child(even) td { background: #F8FAFC; }
    .pill {
      display: inline-block;
      padding: 2px 8px;
      border-radius: 999px;
      font-size: 10.5px;
      font-weight: 700;
      background: #CCFBF1;
      color: #0F766E;
    }
    .pill-warn { background: #FEF3C7; color: #B45309; }
    .pill-crit { background: #FEE2E2; color: #B91C1C; }
    .footer {
      border-top: 1px dashed #CBD5E1;
      padding: 12px 24px;
      font-size: 10.5px;
      color: #64748B;
      display: flex;
      justify-content: space-between;
      align-items: center;
      background: #F8FAFC;
    }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="banner">
      <div>
        <p class="brand">MetroCare <span>Hospital Colombo</span></p>
        <p class="sub">No. 250, Ward Place, Colombo 07, Sri Lanka • 24/7 Desk: +94 11 269 1111 • care@metrocare.lk</p>
      </div>
      <span class="badge">${esc(badgeLabel)}</span>
    </div>
    <div class="accent"></div>
    <div class="body">${bodyHtml}</div>
    <div class="footer">
      <span>System-generated electronic hospital document — valid without physical signature.</span>
      <span>Printed: ${esc(formatDateTime(new Date().toISOString()))}</span>
    </div>
  </div>
  <script>
    window.onload = function () {
      setTimeout(function () { window.print(); }, 220);
    };
  </script>
</body>
</html>`);
  win.document.close();
}

export function printAppointmentConfirmationPdf(appt: AppointmentItem): void {
  const patientName = `${appt.patientId?.firstName ?? ''} ${appt.patientId?.lastName ?? ''}`.trim();
  const doctorName = `Dr. ${appt.doctorId?.userId?.firstName ?? ''} ${appt.doctorId?.userId?.lastName ?? ''}`.trim();

  openBrandedDocument(
    `Appointment Confirmation — ${appt.appointmentNumber}`,
    'Appointment Slip',
    `<div class="meta-grid">
      <div><div class="label">Appointment Reference</div><div class="val mono">${esc(appt.appointmentNumber)}</div></div>
      <div><div class="label">Status</div><div class="val"><span class="pill">${esc(appt.status)}</span></div></div>
      <div><div class="label">Patient Name</div><div class="val">${esc(patientName)} (${esc(appt.patientId?.patientId)})</div></div>
      <div><div class="label">Clinical Department</div><div class="val">${esc(appt.departmentId?.name)}</div></div>
      <div><div class="label">Consultant Physician</div><div class="val">${esc(doctorName)}</div></div>
      <div><div class="label">Scheduled Date &amp; Time</div><div class="val">${esc(formatDateTime(appt.scheduledStart))}</div></div>
      <div><div class="label">Visit Type</div><div class="val">${esc(appt.visitType)}</div></div>
      <div><div class="label">Consultation Fee</div><div class="val">${esc(formatCurrency(appt.consultationFeeSnapshot ?? 0))}</div></div>
    </div>
    <div class="section">
      <p class="section-title">Reason for Visit</p>
      <div class="box">${esc(appt.reason || 'General Specialist Consultation')}</div>
    </div>
    <div class="section">
      <div class="box" style="background:#F0FDFA;border-color:#99F6E4;color:#0F766E;">
        <strong>Arrival Instructions:</strong> Please arrive 15 minutes before your scheduled slot and present this confirmation slip (or your digital Patient ID) at the Ground Floor Express Check-In Desk.
      </div>
    </div>`
  );
}

export function printLabReportPdf(report: LabRequestItem): void {
  const patientName = `${report.patientId?.firstName ?? ''} ${report.patientId?.lastName ?? ''}`.trim();
  const doctorName = `Dr. ${report.doctorId?.userId?.firstName ?? ''} ${report.doctorId?.userId?.lastName ?? ''}`.trim();
  const rows = (report.result?.parameters ?? [])
    .map((p) => {
      const pillClass =
        p.flag === 'Critical' ? 'pill pill-crit' : p.flag === 'Normal' ? 'pill' : 'pill pill-warn';
      return `<tr>
        <td><strong>${esc(p.parameterName)}</strong></td>
        <td><strong>${esc(p.value)}</strong></td>
        <td>${esc(p.unit || '—')}</td>
        <td>${esc(p.referenceRange || '—')}</td>
        <td><span class="${pillClass}">${esc(p.flag)}</span></td>
      </tr>`;
    })
    .join('');

  const enteredBy = report.result?.enteredBy
    ? `${report.result.enteredBy.firstName} ${report.result.enteredBy.lastName}`
    : '—';
  const verifiedBy = report.result?.verifiedBy
    ? `${report.result.verifiedBy.firstName} ${report.result.verifiedBy.lastName} (${formatDateTime(report.result.verifiedAt)})`
    : 'Pending Verification';

  openBrandedDocument(
    `Laboratory Report — ${report.requestNumber}`,
    'Clinical Lab Report',
    `<div class="meta-grid">
      <div><div class="label">Request Reference</div><div class="val mono">${esc(report.requestNumber)}</div></div>
      <div><div class="label">Sample ID &amp; Status</div><div class="val mono">${esc(report.sampleId || 'N/A')} &nbsp;<span class="pill">${esc(report.status)}</span></div></div>
      <div><div class="label">Patient</div><div class="val">${esc(patientName)} (${esc(report.patientId?.patientId)})</div></div>
      <div><div class="label">Ordering Physician</div><div class="val">${esc(doctorName)}</div></div>
      <div><div class="label">Diagnostic Investigation</div><div class="val">${esc(report.testId?.name)} (${esc(report.testId?.testCode)})</div></div>
      <div><div class="label">Priority</div><div class="val">${esc(report.priority)}</div></div>
    </div>
    <div class="section">
      <p class="section-title">Diagnostic Parameters &amp; Reference Ranges</p>
      <table>
        <thead><tr><th>Parameter</th><th>Result</th><th>Unit</th><th>Reference Range</th><th>Flag</th></tr></thead>
        <tbody>${rows || '<tr><td colspan="5">No parameter values recorded yet.</td></tr>'}</tbody>
      </table>
    </div>
    ${
      report.result?.interpretation
        ? `<div class="section"><p class="section-title">Pathologist Interpretation</p><div class="box">${esc(report.result.interpretation)}</div></div>`
        : ''
    }
    <div class="meta-grid" style="margin-top:16px;margin-bottom:0;">
      <div><div class="label">Analyzed By (MLT)</div><div class="val">${esc(enteredBy)}</div></div>
      <div><div class="label">Verified By</div><div class="val">${esc(verifiedBy)}</div></div>
    </div>`
  );
}

export function printMedicalRecordPdf(record: MedicalRecordItem): void {
  const patientName = `${record.patientId?.firstName ?? ''} ${record.patientId?.lastName ?? ''}`.trim();
  const doctorName = `Dr. ${record.doctorId?.userId?.firstName ?? ''} ${record.doctorId?.userId?.lastName ?? ''}`.trim();
  const diagnosesHtml = (record.diagnoses ?? [])
    .map(
      (d) =>
        `<li style="margin-bottom:4px;"><strong>${d.code ? `[${esc(d.code)}] ` : ''}${esc(d.description)}</strong> <span class="pill">${esc(d.type)}</span></li>`
    )
    .join('');

  const vitalsHtml = record.vitals
    ? `<div class="section">
        <p class="section-title">Recorded Clinical Vitals</p>
        <div class="meta-grid-4">
          <div class="kpi"><div class="label">Blood Pressure</div><div class="val">${esc(record.vitals.bloodPressure || '—')}</div></div>
          <div class="kpi"><div class="label">Heart Rate</div><div class="val">${record.vitals.heartRate ? `${esc(record.vitals.heartRate)} bpm` : '—'}</div></div>
          <div class="kpi"><div class="label">Temperature</div><div class="val">${record.vitals.temperatureC ? `${esc(record.vitals.temperatureC)} °C` : '—'}</div></div>
          <div class="kpi"><div class="label">SpO₂</div><div class="val">${record.vitals.spo2 ? `${esc(record.vitals.spo2)}%` : '—'}</div></div>
        </div>
      </div>`
    : '';

  openBrandedDocument(
    `Medical Consultation Report — ${record.recordNumber}`,
    `Clinical EMR v${record.version}`,
    `<div class="meta-grid">
      <div><div class="label">EMR Record Number</div><div class="val mono">${esc(record.recordNumber)}</div></div>
      <div><div class="label">Consultation Date</div><div class="val">${esc(formatDateTime(record.visitDate))}</div></div>
      <div><div class="label">Patient</div><div class="val">${esc(patientName)} (${esc(record.patientId?.patientId)})</div></div>
      <div><div class="label">Attending Physician</div><div class="val">${esc(doctorName)}</div></div>
    </div>
    ${vitalsHtml}
    <div class="section">
      <p class="section-title">Chief Complaint &amp; Presentation</p>
      <div class="box">${esc(record.chiefComplaint)}</div>
    </div>
    <div class="section">
      <p class="section-title">Clinical Diagnoses</p>
      <div class="box"><ul style="margin:0;padding-left:18px;">${diagnosesHtml || '<li>None recorded</li>'}</ul></div>
    </div>
    ${
      record.treatmentPlan
        ? `<div class="section"><p class="section-title">Treatment Plan</p><div class="box">${esc(record.treatmentPlan)}</div></div>`
        : ''
    }
    ${
      record.doctorNotes
        ? `<div class="section"><p class="section-title">Physician Clinical Notes</p><div class="box">${esc(record.doctorNotes)}</div></div>`
        : ''
    }`
  );
}

export function printAnalyticsReportPdf(params: {
  reportLabel: string;
  fromDate?: string;
  toDate?: string;
  summary: Record<string, number | string>;
  rows: Array<Record<string, unknown>>;
}): void {
  const { reportLabel, fromDate, toDate, summary, rows } = params;
  const cols = rows.length > 0 ? Object.keys(rows[0]) : [];
  const summaryHtml = Object.entries(summary)
    .map(
      ([k, v]) =>
        `<div class="kpi"><div class="label">${esc(k.replace(/([A-Z])/g, ' $1'))}</div><div class="val">${esc(v)}</div></div>`
    )
    .join('');

  const headHtml = cols.map((c) => `<th>${esc(c.replace(/([A-Z])/g, ' $1'))}</th>`).join('');
  const bodyRows = rows
    .slice(0, 150)
    .map(
      (r) =>
        `<tr>${cols
          .map((c) => {
            const val = r[c];
            return `<td>${esc(typeof val === 'object' && val !== null ? JSON.stringify(val) : (val ?? '—'))}</td>`;
          })
          .join('')}</tr>`
    )
    .join('');

  const periodText =
    fromDate || toDate ? `${fromDate || 'Start'} to ${toDate || 'Present'}` : 'All Available Records';

  openBrandedDocument(
    `${reportLabel} — MetroCare Hospital`,
    'Management Report',
    `<div class="meta-grid">
      <div><div class="label">Report Category</div><div class="val">${esc(reportLabel)}</div></div>
      <div><div class="label">Reporting Period</div><div class="val">${esc(periodText)}</div></div>
    </div>
    <div class="section">
      <p class="section-title">Key Summary Metrics</p>
      <div class="meta-grid-4">${summaryHtml}</div>
    </div>
    <div class="section">
      <p class="section-title">Detailed Records (${rows.length} rows${rows.length > 150 ? ' — showing first 150' : ''})</p>
      <table>
        <thead><tr>${headHtml || '<th>Details</th>'}</tr></thead>
        <tbody>${bodyRows || '<tr><td>No records matched the selected period.</td></tr>'}</tbody>
      </table>
    </div>`
  );
}
