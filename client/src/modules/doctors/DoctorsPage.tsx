import React, { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  CalendarClock,
  Clock,
  GraduationCap,
  Plus,
  Search,
  Stethoscope,
  X
} from 'lucide-react';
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
import { useDebounce } from '@/hooks/useDebounce';
import { doctorFormSchema, DoctorFormValues } from '@/schemas/core.schema';
import { coreService, DoctorItem } from '@/services/core.service';
import { userService } from '@/services/user.service';
import { formatCurrency } from '@/utils/formatters';

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const SHORT_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function summarizeSchedule(schedule: DoctorItem['availabilitySchedule']): {
  daysLabel: string;
  hoursLabel: string;
} {
  const active = (schedule ?? []).filter((s) => s.isAvailable).sort((a, b) => a.dayOfWeek - b.dayOfWeek);
  if (active.length === 0) {
    return { daysLabel: 'By Appointment', hoursLabel: 'Contact reception for slots' };
  }
  const dayIndices = active.map((s) => s.dayOfWeek);
  const isContiguous =
    dayIndices.length >= 3 &&
    dayIndices.every((d, idx) => idx === 0 || d === dayIndices[idx - 1] + 1);
  const daysLabel = isContiguous
    ? `${SHORT_DAYS[dayIndices[0]]} – ${SHORT_DAYS[dayIndices[dayIndices.length - 1]]}`
    : dayIndices.map((d) => SHORT_DAYS[d]).join(', ');
  const first = active[0];
  return {
    daysLabel,
    hoursLabel: `${first.startTime} – ${first.endTime}`
  };
}

function getDoctorInitials(doc: DoctorItem): string {
  const f = doc.userId?.firstName?.[0] ?? '';
  const l = doc.userId?.lastName?.[0] ?? '';
  return (f + l).toUpperCase() || 'DR';
}

export const DoctorsPage: React.FC = () => {
  const { user } = useAuth();
  const isPatient = user?.roleCode === 'PATIENT';
  const toast = useToast();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const selectedDepartmentId = searchParams.get('departmentId') || '';
  const [createOpen, setCreateOpen] = useState(false);
  const [scheduleDoctor, setScheduleDoctor] = useState<DoctorItem | null>(null);
  const [scheduleDraft, setScheduleDraft] = useState<DoctorItem['availabilitySchedule']>([]);
  const debouncedSearch = useDebounce(search);

  const doctorsQuery = useQuery({
    queryKey: [
      'doctors',
      {
        page,
        search: debouncedSearch,
        departmentId: isPatient ? selectedDepartmentId : '',
        isPatient
      }
    ],
    queryFn: () =>
      coreService.listDoctors({
        page,
        limit: isPatient ? 12 : 15,
        search: debouncedSearch || undefined,
        ...(isPatient
          ? {
              isActive: true,
              departmentId: selectedDepartmentId || undefined
            }
          : {})
      })
  });

  const deptsQuery = useQuery({
    queryKey: ['departments-all'],
    queryFn: () => coreService.listDepartments({ limit: 100, isActive: true }),
    enabled: createOpen || isPatient
  });

  const doctorUsersQuery = useQuery({
    queryKey: ['doctor-users'],
    queryFn: () => userService.listUsers({ roleCode: 'DOCTOR', limit: 100 }),
    enabled: createOpen && !isPatient
  });

  const form = useForm<DoctorFormValues>({
    resolver: zodResolver(doctorFormSchema),
    defaultValues: { experienceYears: 5, consultationFee: 3500 }
  });

  const createMutation = useMutation({
    mutationFn: coreService.createDoctor,
    onSuccess: () => {
      toast.success('Doctor Profile Created');
      setCreateOpen(false);
      form.reset();
      void queryClient.invalidateQueries({ queryKey: ['doctors'] });
    },
    onError: (err) => toast.error('Creation Failed', extractApiErrorMessage(err))
  });

  const scheduleMutation = useMutation({
    mutationFn: () =>
      coreService.updateDoctorSchedule(scheduleDoctor!._id, {
        availabilitySchedule: scheduleDraft
      }),
    onSuccess: () => {
      toast.success('Schedule Updated', 'Doctor weekly availability saved.');
      setScheduleDoctor(null);
      void queryClient.invalidateQueries({ queryKey: ['doctors'] });
    },
    onError: (err) => toast.error('Update Failed', extractApiErrorMessage(err))
  });

  const openScheduleModal = (doc: DoctorItem) => {
    setScheduleDoctor(doc);
    const byDay = new Map(doc.availabilitySchedule.map((s) => [s.dayOfWeek, s]));
    const fullWeek = Array.from({ length: 7 }, (_, day) => {
      const existing = byDay.get(day);
      return (
        existing ?? {
          dayOfWeek: day,
          startTime: '09:00',
          endTime: '17:00',
          slotDurationMinutes: 30,
          isAvailable: false
        }
      );
    });
    setScheduleDraft(fullWeek);
  };

  const handleSelectDepartmentFilter = (deptId: string) => {
    setPage(1);
    const next = new URLSearchParams(searchParams);
    if (deptId) {
      next.set('departmentId', deptId);
    } else {
      next.delete('departmentId');
    }
    setSearchParams(next, { replace: true });
  };

  /* -------------------------------------------------------------------------- */
  /* PATIENT VIEW: Real-World Hospital Specialist Directory ("Find a Doctor")   */
  /* -------------------------------------------------------------------------- */
  if (isPatient) {
    const doctors = doctorsQuery.data?.data ?? [];
    const pagination = doctorsQuery.data?.pagination;
    const departments = deptsQuery.data?.data ?? [];
    const activeDeptName = departments.find((d) => d._id === selectedDepartmentId)?.name;

    return (
      <div className="space-y-6">
        <PageHeader
          title="Find a Specialist"
          description="Browse MetroCare consultant doctors, view clinic schedules & consultation fees, and book your appointment online."
        />

        {/* Search & Department Filter Bar */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-card space-y-3.5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search by doctor name or medical specialty (e.g., Cardiology, Pediatrics)..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pl-10 pr-9 text-sm text-navy-900 placeholder:text-slate-400 focus:border-clinical-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-clinical-500/20"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    setPage(1);
                  }}
                  aria-label="Clear search"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-navy-900"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            {(search || selectedDepartmentId) && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setSearch('');
                  handleSelectDepartmentFilter('');
                }}
              >
                Reset Filters
              </Button>
            )}
          </div>

          {/* Horizontal Specialty Filter Pills */}
          {departments.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
              <button
                type="button"
                onClick={() => handleSelectDepartmentFilter('')}
                className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-all ${
                  !selectedDepartmentId
                    ? 'bg-navy-900 text-white shadow-sm'
                    : 'bg-slate-100 text-slate-600 hover:bg-clinical-50 hover:text-clinical-700'
                }`}
              >
                All Departments
              </button>
              {departments.map((dept) => {
                const active = selectedDepartmentId === dept._id;
                return (
                  <button
                    key={dept._id}
                    type="button"
                    onClick={() => handleSelectDepartmentFilter(dept._id)}
                    className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-all ${
                      active
                        ? 'bg-clinical-600 text-white shadow-sm'
                        : 'bg-slate-100 text-slate-600 hover:bg-clinical-50 hover:text-clinical-700'
                    }`}
                  >
                    {dept.name}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Active Result Count */}
        {!doctorsQuery.isLoading && !doctorsQuery.isError && (
          <div className="flex items-center justify-between text-xs text-slate-500">
            <p>
              Showing <span className="font-semibold text-navy-900">{doctors.length}</span> of{' '}
              <span className="font-semibold text-navy-900">{pagination?.totalItems ?? doctors.length}</span>{' '}
              available specialists
              {activeDeptName ? (
                <>
                  {' '}
                  in <span className="font-semibold text-clinical-700">{activeDeptName}</span>
                </>
              ) : null}
            </p>
          </div>
        )}

        {/* Loading State */}
        {doctorsQuery.isLoading ? (
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white p-5 shadow-card"
              >
                <div className="flex items-center gap-3.5">
                  <div className="h-14 w-14 rounded-2xl bg-slate-200" />
                  <div className="flex-1 space-y-2">
                    <div className="h-4 w-3/4 rounded bg-slate-200" />
                    <div className="h-3 w-1/2 rounded bg-slate-100" />
                  </div>
                </div>
                <div className="mt-5 space-y-2.5">
                  <div className="h-3 w-full rounded bg-slate-100" />
                  <div className="h-3 w-2/3 rounded bg-slate-100" />
                </div>
              </div>
            ))}
          </div>
        ) : doctorsQuery.isError ? (
          <div className="rounded-2xl border border-red-200 bg-red-50/70 p-6 text-center">
            <p className="text-sm font-semibold text-red-800">
              {extractApiErrorMessage(doctorsQuery.error)}
            </p>
            <Button
              variant="outline"
              size="sm"
              className="mt-3"
              onClick={() => void doctorsQuery.refetch()}
            >
              Try Again
            </Button>
          </div>
        ) : doctors.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center shadow-card">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
              <Stethoscope className="h-6 w-6" />
            </div>
            <h3 className="mt-4 font-display text-base font-bold text-navy-900">
              No specialists match your search
            </h3>
            <p className="mt-1 text-sm text-slate-500">
              Try searching with a different doctor name or clearing the department filter.
            </p>
            <Button
              variant="outline"
              size="sm"
              className="mt-4"
              onClick={() => {
                setSearch('');
                handleSelectDepartmentFilter('');
              }}
            >
              Show All Specialists
            </Button>
          </div>
        ) : (
          <>
            <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
              {doctors.map((doc) => {
                const { daysLabel, hoursLabel } = summarizeSchedule(doc.availabilitySchedule);
                const fullName = `Dr. ${doc.userId?.firstName ?? ''} ${doc.userId?.lastName ?? ''}`.trim();

                return (
                  <div
                    key={doc._id}
                    className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:border-clinical-500/40 hover:shadow-card-hover"
                  >
                    <div>
                      {/* Top Doctor Identity Row */}
                      <div className="flex items-start gap-3.5">
                        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-navy-900 to-navy-700 font-display text-base font-bold text-clinical-200 shadow-sm ring-2 ring-clinical-100">
                          {getDoctorInitials(doc)}
                        </div>
                        <div className="min-w-0 flex-1">
                          <Badge variant="clinical" className="mb-1.5">
                            {doc.departmentId?.name || 'General Medicine'}
                          </Badge>
                          <h3 className="truncate font-display text-base font-bold text-navy-900 group-hover:text-clinical-700 transition-colors">
                            {fullName}
                          </h3>
                          <p className="mt-0.5 text-xs font-medium text-slate-600 line-clamp-1">
                            {doc.specialization}
                          </p>
                        </div>
                      </div>

                      {/* Qualifications & Experience */}
                      <div className="mt-4 space-y-2 rounded-xl bg-slate-50/90 p-3 text-xs text-slate-600">
                        {doc.qualifications && doc.qualifications.length > 0 && (
                          <div className="flex items-start gap-2">
                            <GraduationCap className="mt-0.5 h-3.5 w-3.5 shrink-0 text-clinical-600" />
                            <span className="line-clamp-1 font-medium text-slate-700">
                              {doc.qualifications.join(' • ')}
                            </span>
                          </div>
                        )}
                        <div className="flex items-center gap-2">
                          <Award className="h-3.5 w-3.5 shrink-0 text-clinical-600" />
                          <span>
                            <strong className="text-navy-900">{doc.experienceYears}+ years</strong> clinical
                            experience
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Clock className="h-3.5 w-3.5 shrink-0 text-clinical-600" />
                          <span className="truncate">
                            <strong className="text-navy-900">{daysLabel}</strong> • {hoursLabel}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Bottom Consultation Fee & Direct Book CTA */}
                    <div className="mt-5 flex items-center justify-between gap-3 border-t border-slate-100 pt-4">
                      <div>
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                          Consultation Fee
                        </p>
                        <p className="font-display text-base font-extrabold text-navy-900 tabular-nums">
                          {formatCurrency(doc.consultationFee)}
                        </p>
                      </div>
                      <Button
                        variant="clinical"
                        size="sm"
                        rightIcon={<ArrowRight className="h-3.5 w-3.5" />}
                        onClick={() =>
                          navigate(
                            `/appointments?doctorId=${encodeURIComponent(doc._id)}&departmentId=${encodeURIComponent(doc.departmentId?._id || '')}`
                          )
                        }
                      >
                        Book Appointment
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Clean Pagination */}
            {pagination && pagination.totalPages > 1 && (
              <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-4 py-3 text-xs shadow-card">
                <span className="text-slate-500">
                  Page <strong className="text-navy-900">{pagination.page}</strong> of{' '}
                  <strong className="text-navy-900">{pagination.totalPages}</strong>
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={!pagination.hasPrevPage}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    Previous
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={!pagination.hasNextPage}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Next
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    );
  }

  /* -------------------------------------------------------------------------- */
  /* STAFF / ADMIN VIEW: Full Physician & Schedule Management Table             */
  /* -------------------------------------------------------------------------- */
  const columns: ColumnDef<DoctorItem>[] = [
    {
      key: 'doctorCode',
      header: 'Code',
      render: (row) => <span className="font-mono text-xs font-semibold text-navy-900">{row.doctorCode}</span>
    },
    {
      key: 'name',
      header: 'Physician',
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900">
            Dr. {row.userId?.firstName} {row.userId?.lastName}
          </p>
          <p className="text-xs text-slate-500">License: {row.licenseNumber}</p>
        </div>
      )
    },
    {
      key: 'department',
      header: 'Department & Specialty',
      render: (row) => (
        <div>
          <Badge variant="clinical">{row.departmentId?.name}</Badge>
          <p className="mt-0.5 text-xs text-slate-600">{row.specialization}</p>
        </div>
      )
    },
    {
      key: 'consultationFee',
      header: 'Consult Fee',
      align: 'right',
      render: (row) => (
        <span className="font-semibold text-slate-900 tabular-nums">
          {formatCurrency(row.consultationFee)}
        </span>
      )
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => <StatusBadge status={row.isActive ? 'Active' : 'Inactive'} />
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (row) => {
        const canEditSchedule =
          user?.roleCode === 'ADMIN' ||
          (user?.roleCode === 'DOCTOR' && row.userId?._id === user.userId);
        return canEditSchedule ? (
          <Button
            variant="outline"
            size="sm"
            leftIcon={<CalendarClock className="h-3.5 w-3.5" />}
            onClick={() => openScheduleModal(row)}
          >
            Schedule
          </Button>
        ) : (
          <span className="text-xs text-slate-400">Read-only</span>
        );
      }
    }
  ];

  return (
    <div>
      <PageHeader
        title="Doctors & Schedules"
        description="Manage physician credentials, department assignments, consultation fees, and weekly clinic hours."
        actions={
          <PermissionGate permission="doctors:create">
            <Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => setCreateOpen(true)}>
              Register Doctor
            </Button>
          </PermissionGate>
        }
      />

      <DataTable
        columns={columns}
        data={doctorsQuery.data?.data ?? []}
        rowKey={(r) => r._id}
        isLoading={doctorsQuery.isLoading}
        errorMessage={doctorsQuery.isError ? extractApiErrorMessage(doctorsQuery.error) : null}
        onRetry={() => void doctorsQuery.refetch()}
        pagination={doctorsQuery.data?.pagination}
        onPageChange={setPage}
        searchValue={search}
        onSearchChange={(val) => {
          setSearch(val);
          setPage(1);
        }}
        searchPlaceholder="Search by doctor name, specialization, or license..."
      />

      <Modal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create Doctor Profile"
        description="Link a Doctor user account to a clinical department and set consultation charges."
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="doctor-form" isLoading={createMutation.isPending}>
              Create Profile
            </Button>
          </>
        }
      >
        <form
          id="doctor-form"
          onSubmit={form.handleSubmit((vals) => createMutation.mutate(vals))}
          className="grid gap-4 sm:grid-cols-2"
        >
          <Select
            label="Doctor User Account"
            required
            placeholder="Select Doctor user..."
            options={(doctorUsersQuery.data?.data ?? []).map((u) => ({
              value: u._id,
              label: `${u.firstName} ${u.lastName} (@${u.username})`
            }))}
            error={form.formState.errors.userId?.message}
            {...form.register('userId')}
          />
          <Select
            label="Department"
            required
            placeholder="Select Department..."
            options={(deptsQuery.data?.data ?? []).map((d) => ({
              value: d._id,
              label: `${d.name} (${d.code})`
            }))}
            error={form.formState.errors.departmentId?.message}
            {...form.register('departmentId')}
          />
          <Input
            label="Medical License Number"
            required
            placeholder="SLMC-10500"
            error={form.formState.errors.licenseNumber?.message}
            {...form.register('licenseNumber')}
          />
          <Input
            label="Specialization"
            required
            placeholder="Interventional Cardiology"
            error={form.formState.errors.specialization?.message}
            {...form.register('specialization')}
          />
          <Input
            label="Experience (Years)"
            type="number"
            min={0}
            error={form.formState.errors.experienceYears?.message}
            {...form.register('experienceYears')}
          />
          <Input
            label="Consultation Fee (LKR)"
            type="number"
            min={0}
            step="0.01"
            required
            error={form.formState.errors.consultationFee?.message}
            {...form.register('consultationFee')}
          />
        </form>
      </Modal>

      <Modal
        isOpen={Boolean(scheduleDoctor)}
        onClose={() => setScheduleDoctor(null)}
        title={
          scheduleDoctor
            ? `Weekly Schedule — Dr. ${scheduleDoctor.userId?.firstName} ${scheduleDoctor.userId?.lastName}`
            : 'Weekly Schedule'
        }
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setScheduleDoctor(null)}>
              Cancel
            </Button>
            <Button isLoading={scheduleMutation.isPending} onClick={() => scheduleMutation.mutate()}>
              Save Schedule
            </Button>
          </>
        }
      >
        <div className="space-y-2.5">
          {scheduleDraft.map((slot, idx) => (
            <div
              key={slot.dayOfWeek}
              className="grid grid-cols-12 items-center gap-2 rounded-lg border border-slate-200 p-2.5 text-sm"
            >
              <label className="col-span-4 flex items-center gap-2 font-medium text-slate-800">
                <input
                  type="checkbox"
                  checked={slot.isAvailable}
                  onChange={(e) => {
                    const next = [...scheduleDraft];
                    next[idx] = { ...slot, isAvailable: e.target.checked };
                    setScheduleDraft(next);
                  }}
                  className="rounded border-slate-300 text-clinical-600"
                />
                <span>{DAY_NAMES[slot.dayOfWeek]}</span>
              </label>
              <input
                type="time"
                disabled={!slot.isAvailable}
                value={slot.startTime}
                onChange={(e) => {
                  const next = [...scheduleDraft];
                  next[idx] = { ...slot, startTime: e.target.value };
                  setScheduleDraft(next);
                }}
                className="col-span-3 rounded border border-slate-300 px-2 py-1 text-xs disabled:bg-slate-100"
              />
              <input
                type="time"
                disabled={!slot.isAvailable}
                value={slot.endTime}
                onChange={(e) => {
                  const next = [...scheduleDraft];
                  next[idx] = { ...slot, endTime: e.target.value };
                  setScheduleDraft(next);
                }}
                className="col-span-3 rounded border border-slate-300 px-2 py-1 text-xs disabled:bg-slate-100"
              />
              <select
                disabled={!slot.isAvailable}
                value={slot.slotDurationMinutes}
                onChange={(e) => {
                  const next = [...scheduleDraft];
                  next[idx] = { ...slot, slotDurationMinutes: Number(e.target.value) };
                  setScheduleDraft(next);
                }}
                className="col-span-2 rounded border border-slate-300 px-1.5 py-1 text-xs disabled:bg-slate-100"
              >
                <option value={15}>15m</option>
                <option value={30}>30m</option>
                <option value={45}>45m</option>
                <option value={60}>60m</option>
              </select>
            </div>
          ))}
        </div>
      </Modal>
    </div>
  );
};
