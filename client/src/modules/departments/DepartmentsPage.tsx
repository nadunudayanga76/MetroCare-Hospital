import React, { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Building2,
  Edit2,
  MapPin,
  Phone,
  Plus,
  Search,
  Stethoscope,
  X
} from 'lucide-react';
import { extractApiErrorMessage } from '@/api/axiosClient';
import { Badge, StatusBadge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { Input, Textarea } from '@/components/common/Input';
import { Modal } from '@/components/common/Modal';
import { ColumnDef, DataTable } from '@/components/data-display/DataTable';
import { PageHeader } from '@/components/data-display/PageHeader';
import { PermissionGate } from '@/components/guards/ProtectedRoute';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { useDebounce } from '@/hooks/useDebounce';
import { departmentFormSchema, DepartmentFormValues } from '@/schemas/core.schema';
import { coreService, DepartmentItem } from '@/services/core.service';

export const DepartmentsPage: React.FC = () => {
  const { user } = useAuth();
  const isPatient = user?.roleCode === 'PATIENT';
  const toast = useToast();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<DepartmentItem | null>(null);
  const debouncedSearch = useDebounce(search);

  const query = useQuery({
    queryKey: ['departments', { page, search: debouncedSearch, isPatient }],
    queryFn: () =>
      coreService.listDepartments({
        page,
        limit: isPatient ? 24 : 15,
        search: debouncedSearch || undefined,
        ...(isPatient ? { isActive: true } : {})
      })
  });

  const form = useForm<DepartmentFormValues>({ resolver: zodResolver(departmentFormSchema) });

  const saveMutation = useMutation({
    mutationFn: (values: DepartmentFormValues) =>
      editing
        ? coreService.updateDepartment(editing._id, {
            name: values.name,
            location: values.location,
            contactExtension: values.contactExtension,
            description: values.description
          })
        : coreService.createDepartment(values),
    onSuccess: () => {
      toast.success(editing ? 'Department Updated' : 'Department Created');
      setModalOpen(false);
      setEditing(null);
      form.reset();
      void queryClient.invalidateQueries({ queryKey: ['departments'] });
    },
    onError: (err) => toast.error('Save Failed', extractApiErrorMessage(err))
  });

  const toggleActive = useMutation({
    mutationFn: (dept: DepartmentItem) =>
      coreService.updateDepartment(dept._id, { isActive: !dept.isActive }),
    onSuccess: () => {
      toast.success('Department Status Updated');
      void queryClient.invalidateQueries({ queryKey: ['departments'] });
    },
    onError: (err) => toast.error('Update Failed', extractApiErrorMessage(err))
  });

  const openCreate = () => {
    setEditing(null);
    form.reset({ code: '', name: '', location: '', contactExtension: '', description: '' });
    setModalOpen(true);
  };

  const openEdit = (dept: DepartmentItem) => {
    setEditing(dept);
    form.reset({
      code: dept.code,
      name: dept.name,
      location: dept.location || '',
      contactExtension: dept.contactExtension || '',
      description: dept.description || ''
    });
    setModalOpen(true);
  };

  /* -------------------------------------------------------------------------- */
  /* PATIENT VIEW: Real-World Clinical Specialties & Departments Directory      */
  /* -------------------------------------------------------------------------- */
  if (isPatient) {
    const departments = query.data?.data ?? [];

    return (
      <div className="space-y-6">
        <PageHeader
          title="Clinical Departments"
          description="Explore MetroCare Hospital's specialized medical centers, floor locations, and consultant teams."
        />

        {/* Clean Search Bar */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-card">
          <div className="relative max-w-lg">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search clinical specialties or wings (e.g., Cardiology, Pediatrics)..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pl-10 pr-9 text-sm text-navy-900 placeholder:text-slate-400 focus:border-clinical-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-clinical-500/20"
            />
            {search && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setPage(1);
                }}
                aria-label="Clear department search"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-navy-900"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        {query.isLoading ? (
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="h-52 animate-pulse rounded-2xl border border-slate-200 bg-white p-5 shadow-card"
              >
                <div className="h-11 w-11 rounded-xl bg-slate-200" />
                <div className="mt-4 h-4 w-2/3 rounded bg-slate-200" />
                <div className="mt-2 h-3 w-full rounded bg-slate-100" />
                <div className="mt-2 h-3 w-4/5 rounded bg-slate-100" />
              </div>
            ))}
          </div>
        ) : query.isError ? (
          <div className="rounded-2xl border border-red-200 bg-red-50/70 p-6 text-center">
            <p className="text-sm font-semibold text-red-800">{extractApiErrorMessage(query.error)}</p>
            <Button variant="outline" size="sm" className="mt-3" onClick={() => void query.refetch()}>
              Try Again
            </Button>
          </div>
        ) : departments.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center shadow-card">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
              <Building2 className="h-6 w-6" />
            </div>
            <h3 className="mt-4 font-display text-base font-bold text-navy-900">
              No departments found
            </h3>
            <p className="mt-1 text-sm text-slate-500">
              Try a different keyword to browse all MetroCare clinical departments.
            </p>
            <Button variant="outline" size="sm" className="mt-4" onClick={() => setSearch('')}>
              Show All Departments
            </Button>
          </div>
        ) : (
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {departments.map((dept) => {
              const count = dept.activeDoctorCount ?? 0;
              return (
                <div
                  key={dept._id}
                  className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:border-clinical-500/40 hover:shadow-card-hover"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-navy-900 text-clinical-200 shadow-sm">
                        <Building2 className="h-5 w-5" />
                      </div>
                      <span className="inline-flex items-center gap-1 rounded-full bg-clinical-50 px-2.5 py-1 text-xs font-semibold text-clinical-700 ring-1 ring-inset ring-clinical-200">
                        <Stethoscope className="h-3 w-3" />
                        {count} {count === 1 ? 'Specialist' : 'Specialists'}
                      </span>
                    </div>

                    <h3 className="mt-4 font-display text-base font-bold text-navy-900 group-hover:text-clinical-700 transition-colors">
                      {dept.name}
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-600 line-clamp-2">
                      {dept.description ||
                        'Comprehensive outpatient consultations, diagnostics, and specialist care.'}
                    </p>

                    <div className="mt-4 space-y-1.5 rounded-xl bg-slate-50/90 p-3 text-xs text-slate-600">
                      {dept.location && (
                        <div className="flex items-center gap-2">
                          <MapPin className="h-3.5 w-3.5 shrink-0 text-clinical-600" />
                          <span className="truncate font-medium text-slate-700">{dept.location}</span>
                        </div>
                      )}
                      {dept.contactExtension && (
                        <div className="flex items-center gap-2">
                          <Phone className="h-3.5 w-3.5 shrink-0 text-clinical-600" />
                          <span>Direct Desk: {dept.contactExtension}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
                    <button
                      type="button"
                      onClick={() =>
                        navigate(`/appointments?departmentId=${encodeURIComponent(dept._id)}`)
                      }
                      className="text-xs font-semibold text-slate-500 transition-colors hover:text-navy-900"
                    >
                      Quick Book
                    </button>
                    <Button
                      variant="clinical"
                      size="sm"
                      rightIcon={<ArrowRight className="h-3.5 w-3.5" />}
                      onClick={() =>
                        navigate(`/doctors?departmentId=${encodeURIComponent(dept._id)}`)
                      }
                    >
                      View Specialists
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  /* -------------------------------------------------------------------------- */
  /* STAFF / ADMIN VIEW: Full Hospital Departments Management Table             */
  /* -------------------------------------------------------------------------- */
  const columns: ColumnDef<DepartmentItem>[] = [
    {
      key: 'code',
      header: 'Code',
      render: (row) => <Badge variant="info" className="font-mono">{row.code}</Badge>
    },
    {
      key: 'name',
      header: 'Department',
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900">{row.name}</p>
          {row.description && (
            <p className="max-w-xs truncate text-xs text-slate-500">{row.description}</p>
          )}
        </div>
      )
    },
    {
      key: 'location',
      header: 'Location / Ext.',
      render: (row) => (
        <span className="text-sm text-slate-600">
          {row.location || '—'} {row.contactExtension ? `(${row.contactExtension})` : ''}
        </span>
      )
    },
    {
      key: 'activeDoctorCount',
      header: 'Active Doctors',
      align: 'center',
      render: (row) => (
        <span className="font-semibold text-navy-900 tabular-nums">
          {row.activeDoctorCount ?? 0}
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
      render: (row) => (
        <PermissionGate permission="departments:update">
          <div className="inline-flex gap-1.5">
            <Button
              variant="ghost"
              size="sm"
              leftIcon={<Edit2 className="h-3.5 w-3.5" />}
              onClick={() => openEdit(row)}
            >
              Edit
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => toggleActive.mutate(row)}
              className={row.isActive ? 'text-red-600' : 'text-emerald-700'}
            >
              {row.isActive ? 'Deactivate' : 'Activate'}
            </Button>
          </div>
        </PermissionGate>
      )
    }
  ];

  return (
    <div>
      <PageHeader
        title="Hospital Departments"
        description="Manage clinical departments, locations, and staffing allocation."
        actions={
          <PermissionGate permission="departments:create">
            <Button leftIcon={<Plus className="h-4 w-4" />} onClick={openCreate}>
              Add Department
            </Button>
          </PermissionGate>
        }
      />

      <DataTable
        columns={columns}
        data={query.data?.data ?? []}
        rowKey={(r) => r._id}
        isLoading={query.isLoading}
        errorMessage={query.isError ? extractApiErrorMessage(query.error) : null}
        onRetry={() => void query.refetch()}
        pagination={query.data?.pagination}
        onPageChange={setPage}
        searchValue={search}
        onSearchChange={(val) => {
          setSearch(val);
          setPage(1);
        }}
        searchPlaceholder="Search departments by name, code, or floor..."
      />

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Department' : 'Create Department'}
        footer={
          <>
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="dept-form" isLoading={saveMutation.isPending}>
              {editing ? 'Save Changes' : 'Create Department'}
            </Button>
          </>
        }
      >
        <form
          id="dept-form"
          onSubmit={form.handleSubmit((vals) => saveMutation.mutate(vals))}
          className="space-y-4"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Department Code"
              required
              disabled={Boolean(editing)}
              placeholder="CARD"
              error={form.formState.errors.code?.message}
              {...form.register('code')}
            />
            <Input
              label="Department Name"
              required
              placeholder="Cardiology"
              error={form.formState.errors.name?.message}
              {...form.register('name')}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Location / Floor" placeholder="Building A, Floor 3" {...form.register('location')} />
            <Input label="Extension" placeholder="Ext. 4100" {...form.register('contactExtension')} />
          </div>
          <Textarea label="Description" placeholder="Scope of clinical services..." {...form.register('description')} />
        </form>
      </Modal>
    </div>
  );
};
