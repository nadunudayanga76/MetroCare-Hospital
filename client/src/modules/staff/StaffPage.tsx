import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarCheck2, Check, Plus, UserPlus, X } from 'lucide-react';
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
import { coreService } from '@/services/core.service';
import {
  AttendanceItem,
  EmployeeItem,
  LeaveItem,
  staffAnalyticsService
} from '@/services/staffAnalytics.service';
import { formatDate } from '@/utils/formatters';

export const StaffPage: React.FC = () => {
  const { hasPermission } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();

  const [tab, setTab] = useState<'employees' | 'attendance' | 'leaves'>(
    hasPermission('employees:read') ? 'employees' : 'attendance'
  );
  const [empOpen, setEmpOpen] = useState(false);
  const [attOpen, setAttOpen] = useState(false);
  const [leaveOpen, setLeaveOpen] = useState(false);

  const [empForm, setEmpForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    departmentId: '',
    jobTitle: '',
    employmentType: 'Full-Time',
    hireDate: new Date().toISOString().slice(0, 10)
  });

  const [attForm, setAttForm] = useState({
    employeeId: '',
    date: new Date().toISOString().slice(0, 10),
    status: 'Present',
    notes: ''
  });

  const [leaveForm, setLeaveForm] = useState({
    employeeId: '',
    leaveType: 'Annual',
    startDate: new Date().toISOString().slice(0, 10),
    endDate: new Date().toISOString().slice(0, 10),
    reason: ''
  });

  const empQuery = useQuery({
    queryKey: ['employees'],
    queryFn: () => staffAnalyticsService.listEmployees({ limit: 50 }),
    enabled: hasPermission('employees:read')
  });

  const attQuery = useQuery({
    queryKey: ['attendance'],
    queryFn: () => staffAnalyticsService.listAttendance({ limit: 50 }),
    enabled: tab === 'attendance'
  });

  const leaveQuery = useQuery({
    queryKey: ['leaves'],
    queryFn: () => staffAnalyticsService.listLeaves({ limit: 50 }),
    enabled: tab === 'leaves'
  });

  const deptsQuery = useQuery({
    queryKey: ['depts-staff-select'],
    queryFn: () => coreService.listDepartments({ limit: 100 }),
    enabled: empOpen
  });

  const createEmpMutation = useMutation({
    mutationFn: () => staffAnalyticsService.createEmployee(empForm),
    onSuccess: () => {
      toast.success('Employee Registered');
      setEmpOpen(false);
      void queryClient.invalidateQueries({ queryKey: ['employees'] });
    },
    onError: (err) => toast.error('Failed', extractApiErrorMessage(err))
  });

  const recordAttMutation = useMutation({
    mutationFn: () => staffAnalyticsService.recordAttendance(attForm),
    onSuccess: () => {
      toast.success('Attendance Logged');
      setAttOpen(false);
      void queryClient.invalidateQueries({ queryKey: ['attendance'] });
    },
    onError: (err) => toast.error('Failed', extractApiErrorMessage(err))
  });

  const reqLeaveMutation = useMutation({
    mutationFn: () =>
      staffAnalyticsService.requestLeave({
        ...leaveForm,
        employeeId: leaveForm.employeeId || undefined
      }),
    onSuccess: () => {
      toast.success('Leave Request Submitted');
      setLeaveOpen(false);
      void queryClient.invalidateQueries({ queryKey: ['leaves'] });
    },
    onError: (err) => toast.error('Failed', extractApiErrorMessage(err))
  });

  const reviewLeaveMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'Approved' | 'Rejected' }) =>
      staffAnalyticsService.reviewLeave(id, status),
    onSuccess: (_, vars) => {
      toast.success(`Leave ${vars.status}`);
      void queryClient.invalidateQueries({ queryKey: ['leaves'] });
    },
    onError: (err) => toast.error('Review Failed', extractApiErrorMessage(err))
  });

  const empCols: ColumnDef<EmployeeItem>[] = [
    { key: 'code', header: 'Emp #', render: (r) => <span className="font-mono text-xs font-semibold text-navy-900">{r.employeeCode}</span> },
    {
      key: 'name',
      header: 'Employee',
      render: (r) => (
        <div>
          <p className="font-semibold text-slate-900">
            {r.firstName} {r.lastName}
          </p>
          <p className="text-xs text-slate-500">{r.email}</p>
        </div>
      )
    },
    {
      key: 'role',
      header: 'Position & Dept',
      render: (r) => (
        <div>
          <p className="font-medium text-slate-900">{r.jobTitle}</p>
          <p className="text-xs text-slate-500">{r.departmentId?.name}</p>
        </div>
      )
    },
    { key: 'type', header: 'Contract', render: (r) => <Badge variant="neutral">{r.employmentType}</Badge> },
    { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> }
  ];

  const attCols: ColumnDef<AttendanceItem>[] = [
    { key: 'date', header: 'Date', render: (r) => formatDate(r.date) },
    {
      key: 'emp',
      header: 'Employee',
      render: (r) => `${r.employeeId?.firstName} ${r.employeeId?.lastName} (${r.employeeId?.employeeCode})`
    },
    { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
    { key: 'notes', header: 'Notes', render: (r) => r.notes || '—' }
  ];

  const leaveCols: ColumnDef<LeaveItem>[] = [
    {
      key: 'emp',
      header: 'Employee',
      render: (r) => `${r.employeeId?.firstName} ${r.employeeId?.lastName}`
    },
    { key: 'type', header: 'Leave Type', render: (r) => <Badge variant="info">{r.leaveType}</Badge> },
    {
      key: 'dates',
      header: 'Period',
      render: (r) => `${formatDate(r.startDate)} → ${formatDate(r.endDate)} (${r.totalDays}d)`
    },
    { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
    {
      key: 'actions',
      header: 'Review',
      align: 'right',
      render: (r) =>
        r.status === 'Pending' ? (
          <PermissionGate permission="leaves:approve">
            <div className="inline-flex gap-1.5">
              <Button
                size="sm"
                variant="clinical"
                leftIcon={<Check className="h-3.5 w-3.5" />}
                onClick={() => reviewLeaveMutation.mutate({ id: r._id, status: 'Approved' })}
              >
                Approve
              </Button>
              <Button
                size="sm"
                variant="danger"
                leftIcon={<X className="h-3.5 w-3.5" />}
                onClick={() => reviewLeaveMutation.mutate({ id: r._id, status: 'Rejected' })}
              >
                Reject
              </Button>
            </div>
          </PermissionGate>
        ) : (
          <span className="text-xs text-slate-400">Reviewed</span>
        )
    }
  ];

  return (
    <div>
      <PageHeader
        title="Staff, Attendance & Leave Management"
        description="Manage hospital personnel directory, daily attendance tracking, and leave approval workflows."
        actions={
          <>
            <PermissionGate permission="leaves:request">
              <Button variant="outline" leftIcon={<Plus className="h-4 w-4" />} onClick={() => setLeaveOpen(true)}>
                Request Leave
              </Button>
            </PermissionGate>
            <PermissionGate permission="attendance:manage">
              <Button
                variant="outline"
                leftIcon={<CalendarCheck2 className="h-4 w-4" />}
                onClick={() => setAttOpen(true)}
              >
                Log Attendance
              </Button>
            </PermissionGate>
            <PermissionGate permission="employees:manage">
              <Button leftIcon={<UserPlus className="h-4 w-4" />} onClick={() => setEmpOpen(true)}>
                Register Employee
              </Button>
            </PermissionGate>
          </>
        }
      />

      <div className="mb-5 flex gap-2 border-b border-slate-200 pb-3">
        {hasPermission('employees:read') && (
          <button
            type="button"
            onClick={() => setTab('employees')}
            className={`rounded-lg px-4 py-2 text-sm font-medium ${
              tab === 'employees' ? 'bg-navy-900 text-white' : 'bg-white text-slate-600 hover:bg-slate-100'
            }`}
          >
            Employee Directory
          </button>
        )}
        <button
          type="button"
          onClick={() => setTab('attendance')}
          className={`rounded-lg px-4 py-2 text-sm font-medium ${
            tab === 'attendance' ? 'bg-navy-900 text-white' : 'bg-white text-slate-600 hover:bg-slate-100'
          }`}
        >
          Attendance Log
        </button>
        <button
          type="button"
          onClick={() => setTab('leaves')}
          className={`rounded-lg px-4 py-2 text-sm font-medium ${
            tab === 'leaves' ? 'bg-navy-900 text-white' : 'bg-white text-slate-600 hover:bg-slate-100'
          }`}
        >
          Leave Records
        </button>
      </div>

      {tab === 'employees' && (
        <DataTable columns={empCols} data={empQuery.data?.data ?? []} rowKey={(r) => r._id} isLoading={empQuery.isLoading} />
      )}
      {tab === 'attendance' && (
        <DataTable columns={attCols} data={attQuery.data?.data ?? []} rowKey={(r) => r._id} isLoading={attQuery.isLoading} />
      )}
      {tab === 'leaves' && (
        <DataTable columns={leaveCols} data={leaveQuery.data?.data ?? []} rowKey={(r) => r._id} isLoading={leaveQuery.isLoading} />
      )}

      <Modal
        isOpen={empOpen}
        onClose={() => setEmpOpen(false)}
        title="Register Hospital Employee"
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setEmpOpen(false)}>Cancel</Button>
            <Button isLoading={createEmpMutation.isPending} onClick={() => createEmpMutation.mutate()}>Register</Button>
          </>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="First Name" required value={empForm.firstName} onChange={(e) => setEmpForm({ ...empForm, firstName: e.target.value })} />
          <Input label="Last Name" required value={empForm.lastName} onChange={(e) => setEmpForm({ ...empForm, lastName: e.target.value })} />
          <Input label="Email" type="email" required value={empForm.email} onChange={(e) => setEmpForm({ ...empForm, email: e.target.value })} />
          <Input label="Phone" required value={empForm.phone} onChange={(e) => setEmpForm({ ...empForm, phone: e.target.value })} />
          <Select
            label="Department"
            required
            placeholder="Select department..."
            value={empForm.departmentId}
            onChange={(e) => setEmpForm({ ...empForm, departmentId: e.target.value })}
            options={(deptsQuery.data?.data ?? []).map((d) => ({ value: d._id, label: d.name }))}
          />
          <Input label="Job Title" required placeholder="Senior Staff Nurse" value={empForm.jobTitle} onChange={(e) => setEmpForm({ ...empForm, jobTitle: e.target.value })} />
          <Select
            label="Employment Type"
            value={empForm.employmentType}
            onChange={(e) => setEmpForm({ ...empForm, employmentType: e.target.value })}
            options={['Full-Time', 'Part-Time', 'Contract', 'On-Call'].map((t) => ({ value: t, label: t }))}
          />
          <Input label="Hire Date" type="date" required value={empForm.hireDate} onChange={(e) => setEmpForm({ ...empForm, hireDate: e.target.value })} />
        </div>
      </Modal>

      <Modal
        isOpen={attOpen}
        onClose={() => setAttOpen(false)}
        title="Log Daily Attendance"
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setAttOpen(false)}>Cancel</Button>
            <Button isLoading={recordAttMutation.isPending} onClick={() => recordAttMutation.mutate()}>Save</Button>
          </>
        }
      >
        <div className="space-y-4">
          <Select
            label="Employee"
            required
            placeholder="Select employee..."
            value={attForm.employeeId}
            onChange={(e) => setAttForm({ ...attForm, employeeId: e.target.value })}
            options={(empQuery.data?.data ?? []).map((e) => ({
              value: e._id,
              label: `${e.employeeCode} — ${e.firstName} ${e.lastName}`
            }))}
          />
          <Input label="Date" type="date" required value={attForm.date} onChange={(e) => setAttForm({ ...attForm, date: e.target.value })} />
          <Select
            label="Status"
            value={attForm.status}
            onChange={(e) => setAttForm({ ...attForm, status: e.target.value })}
            options={['Present', 'Absent', 'Late', 'Half Day', 'On Leave'].map((s) => ({ value: s, label: s }))}
          />
          <Input label="Notes" value={attForm.notes} onChange={(e) => setAttForm({ ...attForm, notes: e.target.value })} />
        </div>
      </Modal>

      <Modal
        isOpen={leaveOpen}
        onClose={() => setLeaveOpen(false)}
        title="Submit Leave Request"
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setLeaveOpen(false)}>Cancel</Button>
            <Button isLoading={reqLeaveMutation.isPending} onClick={() => reqLeaveMutation.mutate()}>Submit Request</Button>
          </>
        }
      >
        <div className="space-y-4">
          <PermissionGate permission="employees:read">
            <Select
              label="Employee (Optional for Self)"
              placeholder="Own employee profile..."
              value={leaveForm.employeeId}
              onChange={(e) => setLeaveForm({ ...leaveForm, employeeId: e.target.value })}
              options={(empQuery.data?.data ?? []).map((e) => ({
                value: e._id,
                label: `${e.employeeCode} — ${e.firstName} ${e.lastName}`
              }))}
            />
          </PermissionGate>
          <Select
            label="Leave Type"
            value={leaveForm.leaveType}
            onChange={(e) => setLeaveForm({ ...leaveForm, leaveType: e.target.value })}
            options={['Annual', 'Sick', 'Emergency', 'Maternity', 'Paternity', 'Unpaid'].map((t) => ({
              value: t,
              label: t
            }))}
          />
          <Input label="Start Date" type="date" required value={leaveForm.startDate} onChange={(e) => setLeaveForm({ ...leaveForm, startDate: e.target.value })} />
          <Input label="End Date" type="date" required value={leaveForm.endDate} onChange={(e) => setLeaveForm({ ...leaveForm, endDate: e.target.value })} />
          <Textarea label="Reason" required value={leaveForm.reason} onChange={(e) => setLeaveForm({ ...leaveForm, reason: e.target.value })} />
        </div>
      </Modal>
    </div>
  );
};
