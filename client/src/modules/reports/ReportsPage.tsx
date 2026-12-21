import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download, Printer } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { extractApiErrorMessage } from '@/api/axiosClient';
import { Button } from '@/components/common/Button';
import { Card, CardHeader } from '@/components/common/Card';
import { Input } from '@/components/common/Input';
import { PageHeader } from '@/components/data-display/PageHeader';
import { Alert, Spinner } from '@/components/feedback/Feedback';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { staffAnalyticsService } from '@/services/staffAnalytics.service';
import { printAnalyticsReportPdf } from '@/utils/printHospitalDocument';

const ALL_REPORTS: Array<{ key: string; label: string; perms: string[] }> = [
  { key: 'patients', label: 'Patient Report', perms: ['reports:clinical', 'reports:system_overview'] },
  { key: 'appointments', label: 'Appointment Report', perms: ['reports:clinical', 'reports:system_overview'] },
  { key: 'doctors', label: 'Doctor Report', perms: ['reports:clinical', 'reports:system_overview'] },
  { key: 'revenue', label: 'Revenue Report', perms: ['reports:financial', 'reports:system_overview'] },
  { key: 'payments', label: 'Payment Report', perms: ['reports:financial', 'reports:system_overview'] },
  { key: 'pharmacy', label: 'Pharmacy Report', perms: ['reports:pharmacy', 'reports:system_overview'] },
  { key: 'laboratory', label: 'Laboratory Report', perms: ['reports:laboratory', 'reports:system_overview'] },
  { key: 'admissions', label: 'Admission Report', perms: ['reports:clinical', 'reports:system_overview'] },
  { key: 'staff', label: 'Staff Report', perms: ['reports:staff', 'reports:system_overview'] }
];

export const ReportsPage: React.FC = () => {
  const { hasPermission } = useAuth();
  const toast = useToast();

  const allowedReports = useMemo(
    () => ALL_REPORTS.filter((r) => hasPermission(r.perms)),
    [hasPermission]
  );

  const [activeType, setActiveType] = useState(allowedReports[0]?.key || 'patients');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const query = useQuery({
    queryKey: ['report', activeType, fromDate, toDate],
    queryFn: () =>
      staffAnalyticsService.getReport(activeType, {
        fromDate: fromDate || undefined,
        toDate: toDate || undefined
      }),
    enabled: Boolean(activeType)
  });

  const handleExportCsv = async () => {
    try {
      await staffAnalyticsService.downloadReportCsv(activeType, {
        fromDate: fromDate || undefined,
        toDate: toDate || undefined
      });
      toast.success('Export Ready', `Downloaded hms-${activeType}-report.csv`);
    } catch (err) {
      toast.error('Export Failed', extractApiErrorMessage(err));
    }
  };

  const rows = query.data?.rows ?? [];
  const columns = rows.length > 0 ? Object.keys(rows[0]) : [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reports & Analytics Studio"
        description="Real-time operational, clinical, pharmacy, laboratory, and financial analytics computed from MongoDB."
        actions={
          <div className="no-print flex gap-2">
            <Button
              variant="outline"
              leftIcon={<Download className="h-4 w-4" />}
              onClick={() => void handleExportCsv()}
            >
              Export CSV
            </Button>
            <Button
              leftIcon={<Printer className="h-4 w-4" />}
              onClick={() =>
                printAnalyticsReportPdf({
                  reportLabel:
                    allowedReports.find((r) => r.key === activeType)?.label || 'Hospital Report',
                  fromDate,
                  toDate,
                  summary: query.data?.summary ?? {},
                  rows
                })
              }
            >
              Print / PDF
            </Button>
          </div>
        }
      />

      <div className="no-print flex flex-wrap items-end justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-card">
        <div className="flex flex-wrap gap-1.5">
          {allowedReports.map((rep) => (
            <button
              key={rep.key}
              type="button"
              onClick={() => setActiveType(rep.key)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                activeType === rep.key
                  ? 'bg-navy-900 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {rep.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-end gap-3">
          <div className="w-40">
            <Input label="From Date" type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
          </div>
          <div className="w-40">
            <Input label="To Date" type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} />
          </div>
        </div>
      </div>

      {query.isLoading ? (
        <div className="flex items-center justify-center gap-3 py-16">
          <Spinner />
          <span className="text-sm text-slate-600">Aggregating live database report...</span>
        </div>
      ) : query.isError ? (
        <Alert variant="error" title="Report Generation Failed">
          {extractApiErrorMessage(query.error)}
        </Alert>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            {Object.entries(query.data?.summary ?? {}).map(([key, val]) => (
              <Card key={key} padding="sm">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  {key.replace(/([A-Z])/g, ' $1')}
                </p>
                <p className="mt-1 font-display text-2xl font-bold text-navy-900 tabular-nums">
                  {String(val)}
                </p>
              </Card>
            ))}
          </div>

          {(query.data?.chart ?? []).length > 0 && (
            <Card>
              <CardHeader title="Visual Breakdown" />
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={query.data!.chart}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                    <YAxis tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Bar dataKey="value" fill="#0D9488" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>
          )}

          <Card padding="none">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                <thead className="bg-slate-50 font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    {columns.map((col) => (
                      <th key={col} className="whitespace-nowrap px-4 py-3">
                        {col}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {rows.length === 0 ? (
                    <tr>
                      <td colSpan={Math.max(columns.length, 1)} className="px-4 py-10 text-center text-slate-500">
                        No records match the selected date range.
                      </td>
                    </tr>
                  ) : (
                    rows.map((row, idx) => (
                      <tr key={idx} className="hover:bg-slate-50">
                        {columns.map((col) => (
                          <td key={col} className="whitespace-nowrap px-4 py-2.5 text-slate-700 tabular-nums">
                            {String(row[col] ?? '—')}
                          </td>
                        ))}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}
    </div>
  );
};
