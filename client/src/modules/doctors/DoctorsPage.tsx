import React, { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { CalendarClock, Plus } from 'lucide-react';
import { z } from 'zod';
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
import { coreService, DoctorItem } from '@/services/core.service';
import { userService } from '@/services/user.service';
import { formatCurrency } from '@/utils/formatters';

const doctorSchema = z.object({
  userId: z.string().min(1, 'Select a Doctor user account'),
  departmentId: z.string().min(1, 'Select a department'),
  licenseNumber: z.string().trim().min(3, 'License required'),
  specialization: z.string().trim().min(2, 'Specialization required'),
  experienceYears: z.coerce.number().min(0),
  consultationFee: z.coerce.number().min(0)
});

type DoctorValues = z.infer<typeof doctorSchema>;
const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export const DoctorsPage: React.FC = () => {
  const { user } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [scheduleDoctor, setScheduleDoctor] = useState<DoctorItem | null>(null);
  const [scheduleDraft, setScheduleDraft] = useState<DoctorItem['availabilitySchedule']>([]);
  const debouncedSearch = useDebounce(search);

  const doctorsQuery = useQuery({
    queryKey: ['doctors', { page, search: debouncedSearch }],
    queryFn: () => coreService.listDoctors({ page, limit: 15, search: debouncedSearch || undefined })
  });

  const deptsQuery = useQuery({
    queryKey: ['departments-all'],
    queryFn: () => coreService.listDepartments({ limit: 100 }),
    enabled: createOpen
  });

  const doctorUsersQuery = useQuery({
    queryKey: ['doctor-users'],
    queryFn: () => userService.listUsers({ roleCode: 'DOCTOR', limit: 100 }),
    enabled: createOpen
  });

  const form = useForm<DoctorValues>({
    resolver: zodResolver(doctorSchema),
    defaultValues: { experienceYears: 5, consultationFee: 100 }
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
            placeholder="MD-2026-8821"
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
            label="Consultation Fee (USD)"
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
