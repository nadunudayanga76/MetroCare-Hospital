import React, { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { Edit2, Plus } from 'lucide-react';
import { z } from 'zod';
import { extractApiErrorMessage } from '@/api/axiosClient';
import { Badge, StatusBadge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { Input, Textarea } from '@/components/common/Input';
import { Modal } from '@/components/common/Modal';
import { ColumnDef, DataTable } from '@/components/data-display/DataTable';
import { PageHeader } from '@/components/data-display/PageHeader';
import { PermissionGate } from '@/components/guards/ProtectedRoute';
import { useToast } from '@/contexts/ToastContext';
import { useDebounce } from '@/hooks/useDebounce';
import { coreService, DepartmentItem } from '@/services/core.service';

const deptSchema = z.object({
  code: z.string().trim().min(2, 'Code min 2 chars').max(20),
  name: z.string().trim().min(2, 'Name is required').max(100),
  location: z.string().trim().optional(),
  contactExtension: z.string().trim().optional(),
  description: z.string().trim().optional()
});

type DeptValues = z.infer<typeof deptSchema>;

export const DepartmentsPage: React.FC = () => {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<DepartmentItem | null>(null);
  const debouncedSearch = useDebounce(search);

  const query = useQuery({
    queryKey: ['departments', { page, search: debouncedSearch }],
    queryFn: () => coreService.listDepartments({ page, limit: 15, search: debouncedSearch || undefined })
  });

  const form = useForm<DeptValues>({ resolver: zodResolver(deptSchema) });

  const saveMutation = useMutation({
    mutationFn: (values: DeptValues) =>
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
