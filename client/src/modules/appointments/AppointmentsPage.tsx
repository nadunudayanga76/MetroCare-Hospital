import React, { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { CalendarClock, CalendarDays, CheckCircle2, Clock, List, Plus, Printer, XCircle } from 'lucide-react';
import { extractApiErrorMessage } from '@/api/axiosClient';
import { StatusBadge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { Input, Select, Textarea } from '@/components/common/Input';
import { Modal } from '@/components/common/Modal';
import { ColumnDef, DataTable } from '@/components/data-display/DataTable';
import { PageHeader } from '@/components/data-display/PageHeader';
import { PermissionGate } from '@/components/guards/ProtectedRoute';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { AppointmentItem, coreService } from '@/services/core.service';
import { formatDateTime } from '@/utils/formatters';
import { printAppointmentConfirmationPdf } from '@/utils/printHospitalDocument';

const NEXT_STATUS_ACTION: Record<string, string | undefined> = {
  Scheduled: 'Confirmed',
  Confirmed: 'Checked In',
  'Checked In': 'In Progress',
  'In Progress': 'Completed'
};

export const AppointmentsPage: React.FC = () => {
  const { user, hasPermission } = useAuth();
  const isPatient = user?.roleCode === 'PATIENT';
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();

  const [viewMode, setViewMode] = useState<'list' | 'calendar'>('list');
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState('');
  const [calendarDate, setCalendarDate] = useState(() => new Date().toISOString().slice(0, 10));

  // Book appointment state
  const [bookOpen, setBookOpen] = useState(false);
  const [departmentFilterId, setDepartmentFilterId] = useState('');
  const [patientId, setPatientId] = useState('');
  const [doctorId, setDoctorId] = useState('');
  const [slotDate, setSlotDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [selectedSlot, setSelectedSlot] = useState<{ start: string; end: string } | null>(null);
  const [visitType, setVisitType] = useState('Consultation');
  const [reason, setReason] = useState('');
  const [confirmedAppt, setConfirmedAppt] = useState<AppointmentItem | null>(null);

  // Pre-open booking modal when navigated from Patient Doctor / Department Directory
  useEffect(() => {
    const paramDoctorId = searchParams.get('doctorId');
    const paramDepartmentId = searchParams.get('departmentId');
    if (paramDoctorId || paramDepartmentId) {
      setDepartmentFilterId(paramDepartmentId || '');
      setDoctorId(paramDoctorId || '');
      setSelectedSlot(null);
      setBookOpen(true);
      const next = new URLSearchParams(searchParams);
      next.delete('doctorId');
      next.delete('departmentId');
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  // Cancel modal state
  const [cancelTarget, setCancelTarget] = useState<AppointmentItem | null>(null);
  const [cancelReason, setCancelReason] = useState('');

  // Reschedule modal state
  const [rescheduleTarget, setRescheduleTarget] = useState<AppointmentItem | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [rescheduleSlot, setRescheduleSlot] = useState<{ start: string; end: string } | null>(null);
  const [rescheduleNote, setRescheduleNote] = useState('');

  const appointmentsQuery = useQuery({
    queryKey: ['appointments', { page, statusFilter, viewMode, calendarDate }],
    queryFn: () => {
      if (viewMode === 'calendar') {
        const fromDate = new Date(`${calendarDate}T00:00:00.000Z`).toISOString();
        const toDate = new Date(`${calendarDate}T23:59:59.999Z`).toISOString();
        return coreService.listAppointments({
          page: 1,
          limit: 100,
          fromDate,
          toDate,
          status: statusFilter || undefined
        });
      }
      return coreService.listAppointments({
        page,
        limit: 15,
        status: statusFilter || undefined
      });
    }
  });

  const patientsQuery = useQuery({
    queryKey: ['patients-select'],
    queryFn: () => coreService.listPatients({ limit: 100 }),
    enabled: bookOpen && !isPatient && hasPermission('patients:read')
  });

  const departmentsQuery = useQuery({
    queryKey: ['departments-book-select'],
    queryFn: () => coreService.listDepartments({ limit: 100, isActive: true }),
    enabled: bookOpen
  });

  const doctorsQuery = useQuery({
    queryKey: ['doctors-select', departmentFilterId],
    queryFn: () =>
      coreService.listDoctors({
        limit: 100,
        isActive: true,
        departmentId: departmentFilterId || undefined
      }),
    enabled: bookOpen
  });

  const slotsQuery = useQuery({
    queryKey: ['doctor-slots', doctorId, slotDate],
    queryFn: () => coreService.getAvailableSlots(doctorId, slotDate),
    enabled: bookOpen && Boolean(doctorId && slotDate)
  });

  const rescheduleSlotsQuery = useQuery({
    queryKey: ['doctor-reschedule-slots', rescheduleTarget?.doctorId?._id, rescheduleDate],
    queryFn: () => coreService.getAvailableSlots(rescheduleTarget!.doctorId._id, rescheduleDate),
    enabled: Boolean(rescheduleTarget?.doctorId?._id && rescheduleDate)
  });

  const effectivePatientId = isPatient ? user?.patientId || '' : patientId;

  const bookMutation = useMutation({
    mutationFn: () => {
      if (!effectivePatientId || !doctorId || !selectedSlot || !reason.trim()) {
        throw new Error('Select doctor, available time slot, and enter reason');
      }
      return coreService.bookAppointment({
        patientId: effectivePatientId,
        doctorId,
        scheduledStart: selectedSlot.start,
        scheduledEnd: selectedSlot.end,
        visitType,
        reason: reason.trim()
      });
    },
    onSuccess: (created) => {
      toast.success('Appointment Confirmed', `Booking ${created.appointmentNumber} confirmed.`);
      setBookOpen(false);
      setSelectedSlot(null);
      setReason('');
      setConfirmedAppt(created);
      void queryClient.invalidateQueries({ queryKey: ['appointments'] });
    },
    onError: (err) => toast.error('Booking Failed', extractApiErrorMessage(err))
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      coreService.updateAppointmentStatus(id, status),
    onSuccess: (updated, vars) => {
      const visitNum = (updated as unknown as { visit?: { visitNumber?: string } })?.visit
        ?.visitNumber;
      toast.success(
        `Appointment ${vars.status}`,
        visitNum
          ? `Visit ${visitNum} created and added to Doctor's waiting queue.`
          : `Appointment marked as ${vars.status}.`
      );
      void queryClient.invalidateQueries({ queryKey: ['appointments'] });
      void queryClient.invalidateQueries({ queryKey: ['outpatient-visits'] });
    },
    onError: (err) => toast.error('Update Failed', extractApiErrorMessage(err))
  });

  const cancelMutation = useMutation({
    mutationFn: () => coreService.cancelAppointment(cancelTarget!._id, cancelReason),
    onSuccess: () => {
      toast.success('Appointment Cancelled');
      setCancelTarget(null);
      setCancelReason('');
      void queryClient.invalidateQueries({ queryKey: ['appointments'] });
    },
    onError: (err) => toast.error('Cancellation Failed', extractApiErrorMessage(err))
  });

  const rescheduleMutation = useMutation({
    mutationFn: () => {
      if (!rescheduleTarget || !rescheduleSlot) {
        throw new Error('Select a new available time slot');
      }
      return coreService.rescheduleAppointment(rescheduleTarget._id, {
        scheduledStart: rescheduleSlot.start,
        scheduledEnd: rescheduleSlot.end,
        note: rescheduleNote.trim() || undefined
      });
    },
    onSuccess: (updated) => {
      toast.success(
        'Appointment Rescheduled',
        `${updated.appointmentNumber} moved to ${formatDateTime(updated.scheduledStart)}.`
      );
      setRescheduleTarget(null);
      setRescheduleSlot(null);
      setRescheduleNote('');
      void queryClient.invalidateQueries({ queryKey: ['appointments'] });
    },
    onError: (err) => toast.error('Reschedule Failed', extractApiErrorMessage(err))
  });

  const groupedByHour = useMemo(() => {
    const items = appointmentsQuery.data?.data ?? [];
    return items.sort(
      (a, b) => new Date(a.scheduledStart).getTime() - new Date(b.scheduledStart).getTime()
    );
  }, [appointmentsQuery.data]);

  const columns: ColumnDef<AppointmentItem>[] = [
    {
      key: 'appointmentNumber',
      header: 'Appt #',
      render: (row) => (
        <span className="font-mono text-xs font-semibold text-navy-900">{row.appointmentNumber}</span>
      )
    },
    {
      key: 'scheduledStart',
      header: 'Date & Time',
      render: (row) => (
        <span className="text-sm font-medium text-slate-800 tabular-nums">
          {formatDateTime(row.scheduledStart)}
        </span>
      )
    },
    {
      key: 'patient',
      header: 'Patient',
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900">
            {row.patientId?.firstName} {row.patientId?.lastName}
          </p>
          <p className="font-mono text-xs text-slate-500">{row.patientId?.patientId}</p>
        </div>
      )
    },
    {
      key: 'doctor',
      header: 'Doctor & Dept',
      render: (row) => (
        <div>
          <p className="font-medium text-slate-900">
            Dr. {row.doctorId?.userId?.firstName} {row.doctorId?.userId?.lastName}
          </p>
          <p className="text-xs text-slate-500">{row.departmentId?.name}</p>
        </div>
      )
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => <StatusBadge status={row.status} />
    },
    {
      key: 'actions',
      header: 'Workflow',
      align: 'right',
      render: (row) => {
        const nextStatus = NEXT_STATUS_ACTION[row.status];
        const canCancel = !['Completed', 'Cancelled', 'No Show'].includes(row.status);
        return (
          <div className="inline-flex items-center gap-1.5">
            {nextStatus && (
              <PermissionGate permission="appointments:status_update">
                <Button
                  size="sm"
                  variant="outline"
                  leftIcon={<CheckCircle2 className="h-3.5 w-3.5 text-clinical-600" />}
                  onClick={() => statusMutation.mutate({ id: row._id, status: nextStatus })}
                >
                  {nextStatus}
                </Button>
              </PermissionGate>
            )}
            {canCancel && (
              <PermissionGate permission="appointments:reschedule">
                <Button
                  size="sm"
                  variant="ghost"
                  className="text-navy-700 hover:bg-navy-50"
                  leftIcon={<CalendarClock className="h-3.5 w-3.5" />}
                  onClick={() => {
                    setRescheduleTarget(row);
                    setRescheduleDate(new Date(row.scheduledStart).toISOString().slice(0, 10));
                    setRescheduleSlot(null);
                    setRescheduleNote('');
                  }}
                >
                  Reschedule
                </Button>
              </PermissionGate>
            )}
            {canCancel && (
              <PermissionGate permission="appointments:cancel">
                <Button
                  size="sm"
                  variant="ghost"
                  className="text-red-600 hover:bg-red-50"
                  leftIcon={<XCircle className="h-3.5 w-3.5" />}
                  onClick={() => setCancelTarget(row)}
                >
                  Cancel
                </Button>
              </PermissionGate>
            )}
          </div>
        );
      }
    }
  ];

  return (
    <div>
      <PageHeader
        title="Appointment Scheduling"
        description="Conflict-validated physician bookings, check-in workflow, and daily clinical calendar."
        actions={
          <>
            <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5">
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium ${
                  viewMode === 'list' ? 'bg-navy-900 text-white' : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                <List className="h-3.5 w-3.5" /> List
              </button>
              <button
                type="button"
                onClick={() => setViewMode('calendar')}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium ${
                  viewMode === 'calendar' ? 'bg-navy-900 text-white' : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                <CalendarDays className="h-3.5 w-3.5" /> Day Schedule
              </button>
            </div>
            <PermissionGate permission="appointments:create">
              <Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => setBookOpen(true)}>
                Book Appointment
              </Button>
            </PermissionGate>
          </>
        }
      />

      {viewMode === 'list' ? (
        <DataTable
          columns={columns}
          data={appointmentsQuery.data?.data ?? []}
          rowKey={(r) => r._id}
          isLoading={appointmentsQuery.isLoading}
          errorMessage={appointmentsQuery.isError ? extractApiErrorMessage(appointmentsQuery.error) : null}
          onRetry={() => void appointmentsQuery.refetch()}
          pagination={appointmentsQuery.data?.pagination}
          onPageChange={setPage}
          filters={
            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
            >
              <option value="">All Statuses</option>
              {['Scheduled', 'Confirmed', 'Checked In', 'In Progress', 'Completed', 'Cancelled', 'No Show'].map(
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
        <Card>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
            <div className="flex items-center gap-3">
              <Input
                type="date"
                value={calendarDate}
                onChange={(e) => setCalendarDate(e.target.value)}
                aria-label="Select schedule date"
              />
            </div>
            <p className="text-sm font-medium text-slate-600">
              {groupedByHour.length} appointment(s) scheduled on {calendarDate}
            </p>
          </div>
          {groupedByHour.length === 0 ? (
            <p className="py-12 text-center text-sm text-slate-500">
              No appointments booked on this date.
            </p>
          ) : (
            <div className="space-y-3">
              {groupedByHour.map((apt) => (
                <div
                  key={apt._id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/50 p-4"
                >
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-clinical-50 text-clinical-700">
                      <Clock className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="font-semibold text-navy-900">
                        {new Date(apt.scheduledStart).toISOString().slice(11, 16)} –{' '}
                        {new Date(apt.scheduledEnd).toISOString().slice(11, 16)} UTC •{' '}
                        {apt.patientId?.firstName} {apt.patientId?.lastName}
                      </p>
                      <p className="text-xs text-slate-600">
                        Dr. {apt.doctorId?.userId?.firstName} {apt.doctorId?.userId?.lastName} (
                        {apt.departmentId?.name}) — {apt.reason}
                      </p>
                    </div>
                  </div>
                  <StatusBadge status={apt.status} />
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {/* Book Appointment Modal */}
      <Modal
        isOpen={bookOpen}
        onClose={() => setBookOpen(false)}
        title="Book New Appointment"
        description="Available slots are computed in real time from the doctor's schedule and active bookings."
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setBookOpen(false)}>
              Cancel
            </Button>
            <Button
              isLoading={bookMutation.isPending}
              disabled={!selectedSlot || !effectivePatientId || !doctorId}
              onClick={() => bookMutation.mutate()}
            >
              Confirm Booking
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            {isPatient ? (
              <div className="rounded-xl border border-clinical-200 bg-clinical-50/60 px-3.5 py-2.5 text-sm">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-clinical-700">
                  Booking For
                </p>
                <p className="mt-0.5 font-semibold text-navy-900">
                  {user?.firstName} {user?.lastName}
                </p>
                <p className="font-mono text-xs text-slate-600">{user?.patientCode}</p>
              </div>
            ) : (
              <Select
                label="Patient"
                required
                placeholder="Select patient..."
                value={patientId}
                onChange={(e) => setPatientId(e.target.value)}
                options={(patientsQuery.data?.data ?? []).map((p) => ({
                  value: p._id,
                  label: `${p.patientId} — ${p.firstName} ${p.lastName}`
                }))}
              />
            )}
            <Select
              label="Department"
              placeholder="All departments..."
              value={departmentFilterId}
              onChange={(e) => {
                setDepartmentFilterId(e.target.value);
                setDoctorId('');
                setSelectedSlot(null);
              }}
              options={(departmentsQuery.data?.data ?? []).map((dep) => ({
                value: dep._id,
                label: `${dep.name} (${dep.code})`
              }))}
            />
            <div className="sm:col-span-2">
              <Select
                label="Doctor"
                required
                placeholder="Select doctor..."
                value={doctorId}
                onChange={(e) => {
                  setDoctorId(e.target.value);
                  setSelectedSlot(null);
                }}
                options={(doctorsQuery.data?.data ?? []).map((d) => ({
                  value: d._id,
                  label: `Dr. ${d.userId?.firstName} ${d.userId?.lastName} (${d.specialization})`
                }))}
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Appointment Date (UTC)"
              type="date"
              required
              value={slotDate}
              onChange={(e) => {
                setSlotDate(e.target.value);
                setSelectedSlot(null);
              }}
            />
            <Select
              label="Visit Type"
              value={visitType}
              onChange={(e) => setVisitType(e.target.value)}
              options={[
                { value: 'Consultation', label: 'Consultation' },
                { value: 'Follow-Up', label: 'Follow-Up' },
                { value: 'Emergency', label: 'Emergency' },
                { value: 'Procedure', label: 'Procedure' }
              ]}
            />
          </div>

          {doctorId && slotDate && (
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                Available Time Slots (UTC)
              </p>
              {slotsQuery.isLoading ? (
                <p className="text-xs text-slate-500">Checking doctor availability...</p>
              ) : (slotsQuery.data?.slots ?? []).length === 0 ? (
                <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                  {slotsQuery.data?.reason || 'No slots available on this date.'}
                </p>
              ) : (
                <div className="grid max-h-40 grid-cols-3 gap-2 overflow-y-auto sm:grid-cols-4">
                  {slotsQuery.data!.slots.map((slot) => {
                    const isSelected = selectedSlot?.start === slot.start;
                    return (
                      <button
                        key={slot.start}
                        type="button"
                        disabled={!slot.available}
                        onClick={() => setSelectedSlot(slot)}
                        className={`rounded-lg border px-2.5 py-2 text-xs font-medium tabular-nums transition-colors ${
                          !slot.available
                            ? 'cursor-not-allowed border-slate-100 bg-slate-100 text-slate-400 line-through'
                            : isSelected
                              ? 'border-clinical-600 bg-clinical-600 text-white'
                              : 'border-slate-200 bg-white text-slate-800 hover:border-clinical-500 hover:bg-clinical-50'
                        }`}
                      >
                        {slot.start.slice(11, 16)}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          <Textarea
            label="Reason for Visit"
            required
            placeholder="Describe symptoms or consultation purpose..."
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </div>
      </Modal>

      {/* Appointment Confirmation Slip Modal (Step 1.8) */}
      <Modal
        isOpen={Boolean(confirmedAppt)}
        onClose={() => setConfirmedAppt(null)}
        title="Appointment Confirmation Slip"
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setConfirmedAppt(null)}>
              Close
            </Button>
            <Button
              leftIcon={<Printer className="h-4 w-4" />}
              onClick={() => confirmedAppt && printAppointmentConfirmationPdf(confirmedAppt)}
            >
              Print Confirmation
            </Button>
          </>
        }
      >
        {confirmedAppt && (
          <div className="space-y-3 text-sm">
            <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
              <span className="font-mono text-base font-bold text-navy-900">
                {confirmedAppt.appointmentNumber}
              </span>
              <StatusBadge status={confirmedAppt.status} />
            </div>
            <div className="space-y-1.5 text-xs text-slate-700">
              <p>
                <strong>Patient:</strong> {confirmedAppt.patientId?.firstName}{' '}
                {confirmedAppt.patientId?.lastName} ({confirmedAppt.patientId?.patientId})
              </p>
              <p>
                <strong>Department:</strong> {confirmedAppt.departmentId?.name}
              </p>
              <p>
                <strong>Physician:</strong> Dr. {confirmedAppt.doctorId?.userId?.firstName}{' '}
                {confirmedAppt.doctorId?.userId?.lastName}
              </p>
              <p>
                <strong>Date & Time:</strong> {formatDateTime(confirmedAppt.scheduledStart)}
              </p>
              <p>
                <strong>Reason:</strong> {confirmedAppt.reason}
              </p>
            </div>
          </div>
        )}
      </Modal>

      {/* Cancel Appointment Modal */}
      <Modal
        isOpen={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        title={`Cancel Appointment ${cancelTarget?.appointmentNumber || ''}`}
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setCancelTarget(null)}>
              Keep Appointment
            </Button>
            <Button
              variant="danger"
              disabled={cancelReason.trim().length < 3}
              isLoading={cancelMutation.isPending}
              onClick={() => cancelMutation.mutate()}
            >
              Confirm Cancellation
            </Button>
          </>
        }
      >
        <Textarea
          label="Cancellation Reason"
          required
          placeholder="Patient requested cancellation / doctor emergency..."
          value={cancelReason}
          onChange={(e) => setCancelReason(e.target.value)}
        />
      </Modal>

      {/* Reschedule Appointment Modal */}
      <Modal
        isOpen={Boolean(rescheduleTarget)}
        onClose={() => setRescheduleTarget(null)}
        title={`Reschedule ${rescheduleTarget?.appointmentNumber || 'Appointment'}`}
        description={
          rescheduleTarget
            ? `Dr. ${rescheduleTarget.doctorId?.userId?.firstName} ${rescheduleTarget.doctorId?.userId?.lastName} — choose a new available date and slot.`
            : undefined
        }
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setRescheduleTarget(null)}>
              Cancel
            </Button>
            <Button
              variant="clinical"
              disabled={!rescheduleSlot}
              isLoading={rescheduleMutation.isPending}
              onClick={() => rescheduleMutation.mutate()}
            >
              Confirm Reschedule
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Input
            label="New Appointment Date (UTC)"
            type="date"
            required
            value={rescheduleDate}
            onChange={(e) => {
              setRescheduleDate(e.target.value);
              setRescheduleSlot(null);
            }}
          />

          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
              Available Time Slots (UTC)
            </p>
            {rescheduleSlotsQuery.isLoading ? (
              <p className="text-xs text-slate-500">Checking doctor availability...</p>
            ) : (rescheduleSlotsQuery.data?.slots ?? []).length === 0 ? (
              <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                {rescheduleSlotsQuery.data?.reason || 'No open slots available on this date.'}
              </p>
            ) : (
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                {rescheduleSlotsQuery.data!.slots.map((slot) => {
                  const selected = rescheduleSlot?.start === slot.start;
                  const timeLabel = new Date(slot.start).toISOString().slice(11, 16);
                  return (
                    <button
                      key={slot.start}
                      type="button"
                      disabled={!slot.available}
                      onClick={() => setRescheduleSlot({ start: slot.start, end: slot.end })}
                      className={`rounded-lg border px-2 py-2 text-xs font-medium transition-colors ${
                        !slot.available
                          ? 'cursor-not-allowed border-slate-100 bg-slate-100 text-slate-400 line-through'
                          : selected
                            ? 'border-clinical-600 bg-clinical-600 text-white'
                            : 'border-slate-200 bg-white text-slate-700 hover:border-clinical-400 hover:bg-clinical-50'
                      }`}
                    >
                      {timeLabel}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <Input
            label="Reschedule Note (Optional)"
            placeholder="Reason for rescheduling..."
            value={rescheduleNote}
            onChange={(e) => setRescheduleNote(e.target.value)}
          />
        </div>
      </Modal>
    </div>
  );
};
