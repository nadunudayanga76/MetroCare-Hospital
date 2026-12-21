import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, FlaskConical, Plus, Printer, TestTube2 } from 'lucide-react';
import { extractApiErrorMessage } from '@/api/axiosClient';
import { Badge, StatusBadge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { Input, Select, Textarea } from '@/components/common/Input';
import { Modal } from '@/components/common/Modal';
import { ColumnDef, DataTable } from '@/components/data-display/DataTable';
import { PageHeader } from '@/components/data-display/PageHeader';
import { PermissionGate } from '@/components/guards/ProtectedRoute';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { clinicalService, LabRequestItem, LabTestItem } from '@/services/clinical.service';
import { coreService } from '@/services/core.service';
import { formatCurrency, formatDateTime } from '@/utils/formatters';
import { printLabReportPdf } from '@/utils/printHospitalDocument';

export const LaboratoryPage: React.FC = () => {
  const { hasPermission } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();

  const [tab, setTab] = useState<'requests' | 'catalog'>('requests');
  const [statusFilter, setStatusFilter] = useState('');

  // Modals
  const [orderOpen, setOrderOpen] = useState(false);
  const [newTestOpen, setNewTestOpen] = useState(false);
  const [resultTarget, setResultTarget] = useState<LabRequestItem | null>(null);
  const [reportTarget, setReportTarget] = useState<LabRequestItem | null>(null);

  // Forms
  const [orderForm, setOrderForm] = useState({
    patientId: '',
    testId: '',
    priority: 'Routine',
    clinicalNotes: ''
  });
  const [testForm, setTestForm] = useState({
    testCode: '',
    name: '',
    category: 'Hematology',
    specimenType: 'Whole Blood',
    price: '45',
    turnaroundHours: '24'
  });
  const [resultForm, setResultForm] = useState({
    parameterName: 'Result Value',
    value: '',
    unit: '',
    referenceRange: '',
    flag: 'Normal',
    interpretation: ''
  });

  const requestsQuery = useQuery({
    queryKey: ['lab-requests', { statusFilter }],
    queryFn: () =>
      clinicalService.listLabRequests({ limit: 50, status: statusFilter || undefined })
  });

  const testsQuery = useQuery({
    queryKey: ['lab-tests'],
    queryFn: () => clinicalService.listLabTests({ limit: 100 }),
    enabled: hasPermission('lab_tests:read')
  });

  const patientsQuery = useQuery({
    queryKey: ['patients-lab-select'],
    queryFn: () => coreService.listPatients({ limit: 100 }),
    enabled: orderOpen
  });

  const orderMutation = useMutation({
    mutationFn: () => clinicalService.createLabRequest(orderForm),
    onSuccess: () => {
      toast.success('Lab Test Ordered', 'Queued in laboratory workbench.');
      setOrderOpen(false);
      void queryClient.invalidateQueries({ queryKey: ['lab-requests'] });
    },
    onError: (err) => toast.error('Order Failed', extractApiErrorMessage(err))
  });

  const createTestMutation = useMutation({
    mutationFn: () =>
      clinicalService.createLabTest({
        ...testForm,
        price: Number(testForm.price),
        turnaroundHours: Number(testForm.turnaroundHours)
      }),
    onSuccess: () => {
      toast.success('Lab Test Added');
      setNewTestOpen(false);
      void queryClient.invalidateQueries({ queryKey: ['lab-tests'] });
    },
    onError: (err) => toast.error('Save Failed', extractApiErrorMessage(err))
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      clinicalService.updateLabStatus(id, status),
    onSuccess: (_, vars) => {
      toast.success('Lab Status Updated', `Request moved to ${vars.status}.`);
      void queryClient.invalidateQueries({ queryKey: ['lab-requests'] });
    },
    onError: (err) => toast.error('Update Failed', extractApiErrorMessage(err))
  });

  const enterResultMutation = useMutation({
    mutationFn: () =>
      clinicalService.enterLabResult(resultTarget!._id, {
        parameters: [
          {
            parameterName: resultForm.parameterName,
            value: resultForm.value,
            unit: resultForm.unit || undefined,
            referenceRange: resultForm.referenceRange || undefined,
            flag: resultForm.flag
          }
        ],
        interpretation: resultForm.interpretation || undefined
      }),
    onSuccess: () => {
      toast.success('Results Recorded', 'Ready for laboratory verification.');
      setResultTarget(null);
      void queryClient.invalidateQueries({ queryKey: ['lab-requests'] });
    },
    onError: (err) => toast.error('Save Failed', extractApiErrorMessage(err))
  });

  const verifyMutation = useMutation({
    mutationFn: (id: string) => clinicalService.verifyLabResult(id),
    onSuccess: () => {
      toast.success('Result Verified', 'Ordering physician has been notified.');
      void queryClient.invalidateQueries({ queryKey: ['lab-requests'] });
    },
    onError: (err) => toast.error('Verification Failed', extractApiErrorMessage(err))
  });

  const requestCols: ColumnDef<LabRequestItem>[] = [
    {
      key: 'requestNumber',
      header: 'Request #',
      render: (r) => (
        <div>
          <span className="font-mono text-xs font-semibold text-navy-900">{r.requestNumber}</span>
          {r.sampleId && <p className="font-mono text-[11px] text-slate-500">{r.sampleId}</p>}
        </div>
      )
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
      key: 'test',
      header: 'Test & Priority',
      render: (r) => (
        <div>
          <p className="font-medium text-slate-900">{r.testId?.name}</p>
          <Badge variant={r.priority === 'STAT' ? 'danger' : r.priority === 'Urgent' ? 'warning' : 'neutral'}>
            {r.priority}
          </Badge>
        </div>
      )
    },
    {
      key: 'status',
      header: 'Status',
      render: (r) => <StatusBadge status={r.status} />
    },
    {
      key: 'actions',
      header: 'Workbench Actions',
      align: 'right',
      render: (r) => (
        <div className="inline-flex flex-wrap justify-end gap-1.5">
          {r.status === 'Requested' && (
            <PermissionGate permission="lab_requests:process">
              <Button
                size="sm"
                variant="outline"
                leftIcon={<TestTube2 className="h-3.5 w-3.5" />}
                onClick={() => statusMutation.mutate({ id: r._id, status: 'Sample Collected' })}
              >
                Collect Sample
              </Button>
            </PermissionGate>
          )}
          {r.status === 'Sample Collected' && (
            <PermissionGate permission="lab_requests:process">
              <Button
                size="sm"
                variant="outline"
                onClick={() => statusMutation.mutate({ id: r._id, status: 'Processing' })}
              >
                Start Processing
              </Button>
            </PermissionGate>
          )}
          {(r.status === 'Processing' || r.status === 'Sample Collected') && (
            <PermissionGate permission="lab_results:enter">
              <Button
                size="sm"
                variant="clinical"
                onClick={() => {
                  setResultTarget(r);
                  setResultForm({
                    parameterName: r.testId?.name || 'Result',
                    value: '',
                    unit: '',
                    referenceRange: '',
                    flag: 'Normal',
                    interpretation: ''
                  });
                }}
              >
                Enter Result
              </Button>
            </PermissionGate>
          )}
          {r.status === 'Completed' && (
            <PermissionGate permission="lab_results:verify">
              <Button
                size="sm"
                leftIcon={<CheckCircle2 className="h-3.5 w-3.5" />}
                onClick={() => verifyMutation.mutate(r._id)}
              >
                Verify
              </Button>
            </PermissionGate>
          )}
          {r.result && (
            <Button
              size="sm"
              variant="ghost"
              leftIcon={<Printer className="h-3.5 w-3.5" />}
              onClick={() => setReportTarget(r)}
            >
              Report
            </Button>
          )}
        </div>
      )
    }
  ];

  const catalogCols: ColumnDef<LabTestItem>[] = [
    { key: 'testCode', header: 'Code', render: (r) => <Badge variant="info" className="font-mono">{r.testCode}</Badge> },
    { key: 'name', header: 'Test Name', render: (r) => <span className="font-semibold text-slate-900">{r.name}</span> },
    { key: 'category', header: 'Category', render: (r) => r.category },
    { key: 'specimenType', header: 'Specimen', render: (r) => r.specimenType },
    {
      key: 'price',
      header: 'Fee',
      align: 'right',
      render: (r) => <span className="font-semibold tabular-nums">{formatCurrency(r.price)}</span>
    }
  ];

  return (
    <div>
      <PageHeader
        title="Laboratory Management"
        description="Track diagnostic orders, sample collection, structured results, clinical verification, and lab reports."
        actions={
          <>
            <PermissionGate permission="lab_tests:manage">
              <Button variant="outline" leftIcon={<FlaskConical className="h-4 w-4" />} onClick={() => setNewTestOpen(true)}>
                Add Catalog Test
              </Button>
            </PermissionGate>
            <PermissionGate permission="lab_requests:create">
              <Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => setOrderOpen(true)}>
                Order Lab Test
              </Button>
            </PermissionGate>
          </>
        }
      />

      <div className="mb-5 flex gap-2 border-b border-slate-200 pb-3">
        <button
          type="button"
          onClick={() => setTab('requests')}
          className={`rounded-lg px-4 py-2 text-sm font-medium ${
            tab === 'requests' ? 'bg-navy-900 text-white' : 'bg-white text-slate-600 hover:bg-slate-100'
          }`}
        >
          Laboratory Requests Queue
        </button>
        <button
          type="button"
          onClick={() => setTab('catalog')}
          className={`rounded-lg px-4 py-2 text-sm font-medium ${
            tab === 'catalog' ? 'bg-navy-900 text-white' : 'bg-white text-slate-600 hover:bg-slate-100'
          }`}
        >
          Test Catalog & Pricing
        </button>
      </div>

      {tab === 'requests' ? (
        <DataTable
          columns={requestCols}
          data={requestsQuery.data?.data ?? []}
          rowKey={(r) => r._id}
          isLoading={requestsQuery.isLoading}
          filters={
            <select
              aria-label="Filter lab status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
            >
              <option value="">All Statuses</option>
              {['Requested', 'Sample Collected', 'Processing', 'Completed', 'Verified', 'Cancelled'].map(
                (st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                )
              )}
            </select>
          }
        />
      ) : (
        <DataTable
          columns={catalogCols}
          data={testsQuery.data?.data ?? []}
          rowKey={(r) => r._id}
          isLoading={testsQuery.isLoading}
        />
      )}

      {/* Order Lab Test Modal */}
      <Modal
        isOpen={orderOpen}
        onClose={() => setOrderOpen(false)}
        title="Order Laboratory Test"
        footer={
          <>
            <Button variant="outline" onClick={() => setOrderOpen(false)}>
              Cancel
            </Button>
            <Button isLoading={orderMutation.isPending} onClick={() => orderMutation.mutate()}>
              Submit Order
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Select
            label="Patient"
            required
            placeholder="Select patient..."
            value={orderForm.patientId}
            onChange={(e) => setOrderForm({ ...orderForm, patientId: e.target.value })}
            options={(patientsQuery.data?.data ?? []).map((p) => ({
              value: p._id,
              label: `${p.patientId} — ${p.firstName} ${p.lastName}`
            }))}
          />
          <Select
            label="Laboratory Test"
            required
            placeholder="Select test..."
            value={orderForm.testId}
            onChange={(e) => setOrderForm({ ...orderForm, testId: e.target.value })}
            options={(testsQuery.data?.data ?? []).map((t) => ({
              value: t._id,
              label: `${t.testCode} — ${t.name} (${formatCurrency(t.price)})`
            }))}
          />
          <Select
            label="Priority"
            value={orderForm.priority}
            onChange={(e) => setOrderForm({ ...orderForm, priority: e.target.value })}
            options={[
              { value: 'Routine', label: 'Routine' },
              { value: 'Urgent', label: 'Urgent' },
              { value: 'STAT', label: 'STAT (Emergency)' }
            ]}
          />
          <Textarea
            label="Clinical Notes"
            value={orderForm.clinicalNotes}
            onChange={(e) => setOrderForm({ ...orderForm, clinicalNotes: e.target.value })}
          />
        </div>
      </Modal>

      {/* Add Catalog Test Modal */}
      <Modal
        isOpen={newTestOpen}
        onClose={() => setNewTestOpen(false)}
        title="Add Laboratory Test to Catalog"
        footer={
          <>
            <Button variant="outline" onClick={() => setNewTestOpen(false)}>
              Cancel
            </Button>
            <Button isLoading={createTestMutation.isPending} onClick={() => createTestMutation.mutate()}>
              Save Test
            </Button>
          </>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Test Code" required placeholder="CBC" value={testForm.testCode} onChange={(e) => setTestForm({ ...testForm, testCode: e.target.value })} />
          <Input label="Test Name" required placeholder="Complete Blood Count" value={testForm.name} onChange={(e) => setTestForm({ ...testForm, name: e.target.value })} />
          <Input label="Category" required value={testForm.category} onChange={(e) => setTestForm({ ...testForm, category: e.target.value })} />
          <Input label="Specimen Type" required value={testForm.specimenType} onChange={(e) => setTestForm({ ...testForm, specimenType: e.target.value })} />
          <Input label="Price (LKR)" type="number" step="0.01" required value={testForm.price} onChange={(e) => setTestForm({ ...testForm, price: e.target.value })} />
          <Input label="Turnaround (Hours)" type="number" value={testForm.turnaroundHours} onChange={(e) => setTestForm({ ...testForm, turnaroundHours: e.target.value })} />
        </div>
      </Modal>

      {/* Enter Lab Result Modal */}
      <Modal
        isOpen={Boolean(resultTarget)}
        onClose={() => setResultTarget(null)}
        title={`Enter Lab Result (${resultTarget?.requestNumber || ''})`}
        footer={
          <>
            <Button variant="outline" onClick={() => setResultTarget(null)}>
              Cancel
            </Button>
            <Button isLoading={enterResultMutation.isPending} onClick={() => enterResultMutation.mutate()}>
              Save Results
            </Button>
          </>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Parameter" required value={resultForm.parameterName} onChange={(e) => setResultForm({ ...resultForm, parameterName: e.target.value })} />
          <Input label="Observed Value" required placeholder="13.8" value={resultForm.value} onChange={(e) => setResultForm({ ...resultForm, value: e.target.value })} />
          <Input label="Unit" placeholder="g/dL" value={resultForm.unit} onChange={(e) => setResultForm({ ...resultForm, unit: e.target.value })} />
          <Input label="Reference Range" placeholder="12.0 - 16.0" value={resultForm.referenceRange} onChange={(e) => setResultForm({ ...resultForm, referenceRange: e.target.value })} />
          <Select
            label="Flag"
            value={resultForm.flag}
            onChange={(e) => setResultForm({ ...resultForm, flag: e.target.value })}
            options={[
              { value: 'Normal', label: 'Normal' },
              { value: 'Low', label: 'Low' },
              { value: 'High', label: 'High' },
              { value: 'Critical', label: 'Critical' }
            ]}
          />
          <div className="sm:col-span-2">
            <Textarea label="Interpretation / Remarks" value={resultForm.interpretation} onChange={(e) => setResultForm({ ...resultForm, interpretation: e.target.value })} />
          </div>
        </div>
      </Modal>

      {/* Printable Lab Report Modal */}
      <Modal
        isOpen={Boolean(reportTarget)}
        onClose={() => setReportTarget(null)}
        title="Laboratory Diagnostic Report"
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setReportTarget(null)}>
              Close
            </Button>
            <Button
              leftIcon={<Printer className="h-4 w-4" />}
              onClick={() => reportTarget && printLabReportPdf(reportTarget)}
            >
              Print Report
            </Button>
          </>
        }
      >
        {reportTarget && (
          <div className="space-y-4 text-sm">
            <div className="flex items-start justify-between border-b border-slate-200 pb-3">
              <div>
                <h3 className="font-display text-lg font-bold text-navy-900">
                  MetroCare General Hospital — Clinical Laboratory
                </h3>
                <p className="text-xs text-slate-500">
                  Request: {reportTarget.requestNumber} • Sample: {reportTarget.sampleId || 'N/A'}
                </p>
              </div>
              <StatusBadge status={reportTarget.status} />
            </div>

            <div className="grid grid-cols-2 gap-3 rounded-lg bg-slate-50 p-3 text-xs">
              <div>
                <p className="text-slate-500">Patient</p>
                <p className="font-semibold text-slate-900">
                  {reportTarget.patientId?.firstName} {reportTarget.patientId?.lastName} (
                  {reportTarget.patientId?.patientId})
                </p>
              </div>
              <div>
                <p className="text-slate-500">Ordering Physician</p>
                <p className="font-semibold text-slate-900">
                  Dr. {reportTarget.doctorId?.userId?.firstName}{' '}
                  {reportTarget.doctorId?.userId?.lastName}
                </p>
              </div>
            </div>

            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2">Parameter</th>
                  <th className="py-2">Result</th>
                  <th className="py-2">Unit</th>
                  <th className="py-2">Reference Range</th>
                  <th className="py-2">Flag</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(reportTarget.result?.parameters ?? []).map((p, idx) => (
                  <tr key={idx}>
                    <td className="py-2 font-medium text-slate-900">{p.parameterName}</td>
                    <td className="py-2 font-bold text-navy-900 tabular-nums">{p.value}</td>
                    <td className="py-2 text-slate-600">{p.unit || '—'}</td>
                    <td className="py-2 text-slate-600">{p.referenceRange || '—'}</td>
                    <td className="py-2">
                      <Badge
                        variant={
                          p.flag === 'Normal'
                            ? 'success'
                            : p.flag === 'Critical'
                              ? 'danger'
                              : 'warning'
                        }
                      >
                        {p.flag}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {reportTarget.result?.interpretation && (
              <div className="rounded-lg border border-slate-200 p-3">
                <p className="text-xs font-semibold text-slate-500">Clinical Interpretation</p>
                <p className="mt-1 text-slate-800">{reportTarget.result.interpretation}</p>
              </div>
            )}

            <div className="flex justify-between border-t border-slate-200 pt-3 text-xs text-slate-500">
              <span>
                Entered by: {reportTarget.result?.enteredBy?.firstName}{' '}
                {reportTarget.result?.enteredBy?.lastName}
              </span>
              <span>
                Verified by:{' '}
                {reportTarget.result?.verifiedBy
                  ? `${reportTarget.result.verifiedBy.firstName} ${reportTarget.result.verifiedBy.lastName} (${formatDateTime(reportTarget.result.verifiedAt)})`
                  : 'Pending Verification'}
              </span>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
