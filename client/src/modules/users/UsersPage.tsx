import React, { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { Edit2, Plus, Power, Shield } from 'lucide-react';
import { z } from 'zod';
import { extractApiErrorMessage } from '@/api/axiosClient';
import { Badge, StatusBadge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { Input, Select } from '@/components/common/Input';
import { ConfirmDialog, Modal } from '@/components/common/Modal';
import { ColumnDef, DataTable } from '@/components/data-display/DataTable';
import { PageHeader } from '@/components/data-display/PageHeader';
import { ROLE_LABELS, RoleCode } from '@/constants/roles';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { useDebounce } from '@/hooks/useDebounce';
import { userService } from '@/services/user.service';
import { RoleWithPermissions, UserListItem } from '@/types/auth.types';
import { formatDateTime } from '@/utils/formatters';

const createUserFormSchema = z.object({
  firstName: z.string().trim().min(1, 'First name is required'),
  lastName: z.string().trim().min(1, 'Last name is required'),
  username: z
    .string()
    .trim()
    .min(3, 'Minimum 3 characters')
    .regex(/^[a-zA-Z0-9._-]+$/, 'Letters, numbers, dots, underscores, hyphens only'),
  email: z.string().trim().email('Valid email required'),
  phone: z.string().trim().optional(),
  roleCode: z.string().min(1, 'Select a role'),
  password: z
    .string()
    .min(10, 'Min 10 characters')
    .regex(/[A-Z]/, 'Include uppercase')
    .regex(/[a-z]/, 'Include lowercase')
    .regex(/[0-9]/, 'Include number')
    .regex(/[^A-Za-z0-9]/, 'Include symbol')
});

const editUserFormSchema = z.object({
  firstName: z.string().trim().min(1, 'First name is required'),
  lastName: z.string().trim().min(1, 'Last name is required'),
  email: z.string().trim().email('Valid email required'),
  phone: z.string().trim().optional(),
  roleCode: z.string().min(1, 'Select a role')
});

type CreateUserValues = z.infer<typeof createUserFormSchema>;
type EditUserValues = z.infer<typeof editUserFormSchema>;

const ROLE_OPTIONS = Object.entries(ROLE_LABELS).map(([value, label]) => ({ value, label }));

export const UsersPage: React.FC = () => {
  const { user: currentUser } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [sortBy, setSortBy] = useState('createdAt');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  const [createOpen, setCreateOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserListItem | null>(null);
  const [statusTarget, setStatusTarget] = useState<UserListItem | null>(null);
  const [rolesModalOpen, setRolesModalOpen] = useState(false);
  const [selectedRole, setSelectedRole] = useState<RoleWithPermissions | null>(null);
  const [selectedPerms, setSelectedPerms] = useState<string[]>([]);

  const debouncedSearch = useDebounce(search);

  const usersQuery = useQuery({
    queryKey: ['users', { page, search: debouncedSearch, roleFilter, statusFilter, sortBy, sortOrder }],
    queryFn: () =>
      userService.listUsers({
        page,
        limit: 15,
        search: debouncedSearch || undefined,
        roleCode: roleFilter || undefined,
        isActive: statusFilter || undefined,
        sortBy,
        sortOrder
      })
  });

  const rolesQuery = useQuery({
    queryKey: ['roles'],
    queryFn: () => userService.listRoles(),
    enabled: rolesModalOpen
  });

  const createForm = useForm<CreateUserValues>({
    resolver: zodResolver(createUserFormSchema),
    defaultValues: { roleCode: 'RECEPTIONIST' }
  });

  const editForm = useForm<EditUserValues>({
    resolver: zodResolver(editUserFormSchema)
  });

  const createMutation = useMutation({
    mutationFn: userService.createUser,
    onSuccess: () => {
      toast.success('User Created', 'New hospital user account has been created.');
      setCreateOpen(false);
      createForm.reset();
      void queryClient.invalidateQueries({ queryKey: ['users'] });
    },
    onError: (err) => toast.error('Creation Failed', extractApiErrorMessage(err))
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: EditUserValues }) =>
      userService.updateUser(id, payload),
    onSuccess: () => {
      toast.success('User Updated', 'User account details have been saved.');
      setEditingUser(null);
      void queryClient.invalidateQueries({ queryKey: ['users'] });
    },
    onError: (err) => toast.error('Update Failed', extractApiErrorMessage(err))
  });

  const toggleStatusMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      userService.toggleStatus(id, isActive),
    onSuccess: (_, vars) => {
      toast.success(
        vars.isActive ? 'Account Activated' : 'Account Deactivated',
        'User access status updated immediately.'
      );
      setStatusTarget(null);
      void queryClient.invalidateQueries({ queryKey: ['users'] });
    },
    onError: (err) => toast.error('Action Failed', extractApiErrorMessage(err))
  });

  const updateRoleMutation = useMutation({
    mutationFn: ({ roleId, keys }: { roleId: string; keys: string[] }) =>
      userService.updateRolePermissions(roleId, keys),
    onSuccess: () => {
      toast.success('Permissions Updated', 'Role permissions saved and audited.');
      void queryClient.invalidateQueries({ queryKey: ['roles'] });
    },
    onError: (err) => toast.error('Update Failed', extractApiErrorMessage(err))
  });

  const openEditModal = (u: UserListItem) => {
    setEditingUser(u);
    editForm.reset({
      firstName: u.firstName,
      lastName: u.lastName,
      email: u.email,
      phone: u.phone || '',
      roleCode: u.roleId?.code || 'RECEPTIONIST'
    });
  };

  const handleSort = (field: string) => {
    if (sortBy === field) {
      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(field);
      setSortOrder('asc');
    }
  };

  const columns: ColumnDef<UserListItem>[] = [
    {
      key: 'firstName',
      header: 'User',
      sortable: true,
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900">
            {row.firstName} {row.lastName}
          </p>
          <p className="text-xs text-slate-500">@{row.username}</p>
        </div>
      )
    },
    {
      key: 'email',
      header: 'Contact',
      sortable: true,
      render: (row) => (
        <div>
          <p className="text-slate-800">{row.email}</p>
          <p className="text-xs text-slate-500">{row.phone || '—'}</p>
        </div>
      )
    },
    {
      key: 'role',
      header: 'Role',
      render: (row) => (
        <Badge variant="clinical">
          {row.roleId?.name || ROLE_LABELS[row.roleId?.code as RoleCode] || 'Unknown'}
        </Badge>
      )
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => <StatusBadge status={row.isActive ? 'Active' : 'Inactive'} />
    },
    {
      key: 'lastLoginAt',
      header: 'Last Login',
      sortable: true,
      render: (row) => <span className="text-xs text-slate-600">{formatDateTime(row.lastLoginAt)}</span>
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (row) => {
        const isSelf = row._id === currentUser?.userId;
        return (
          <div className="inline-flex items-center gap-1.5">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => openEditModal(row)}
              leftIcon={<Edit2 className="h-3.5 w-3.5" />}
            >
              Edit
            </Button>
            <Button
              variant="ghost"
              size="sm"
              disabled={isSelf && row.isActive}
              onClick={() => setStatusTarget(row)}
              className={row.isActive ? 'text-red-600 hover:bg-red-50' : 'text-emerald-700 hover:bg-emerald-50'}
              leftIcon={<Power className="h-3.5 w-3.5" />}
            >
              {row.isActive ? 'Deactivate' : 'Activate'}
            </Button>
          </div>
        );
      }
    }
  ];

  return (
    <div>
      <PageHeader
        title="Users & Role Permissions"
        description="Manage hospital staff accounts, role assignments, and RBAC permission matrices."
        actions={
          <>
            <Button
              variant="outline"
              leftIcon={<Shield className="h-4 w-4" />}
              onClick={() => setRolesModalOpen(true)}
            >
              Manage Roles & RBAC
            </Button>
            <Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => setCreateOpen(true)}>
              New User Account
            </Button>
          </>
        }
      />

      <DataTable
        columns={columns}
        data={usersQuery.data?.data ?? []}
        rowKey={(row) => row._id}
        isLoading={usersQuery.isLoading}
        errorMessage={usersQuery.isError ? extractApiErrorMessage(usersQuery.error) : null}
        onRetry={() => void usersQuery.refetch()}
        pagination={usersQuery.data?.pagination}
        onPageChange={setPage}
        searchValue={search}
        onSearchChange={(val) => {
          setSearch(val);
          setPage(1);
        }}
        searchPlaceholder="Search by name, username, or email..."
        sortBy={sortBy}
        sortOrder={sortOrder}
        onSortChange={handleSort}
        filters={
          <>
            <select
              aria-label="Filter by role"
              value={roleFilter}
              onChange={(e) => {
                setRoleFilter(e.target.value);
                setPage(1);
              }}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-sky-500 focus:outline-none"
            >
              <option value="">All Roles</option>
              {ROLE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-sky-500 focus:outline-none"
            >
              <option value="">All Statuses</option>
              <option value="true">Active</option>
              <option value="false">Inactive</option>
            </select>
          </>
        }
      />

      {/* Create User Modal */}
      <Modal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Register New Hospital User"
        description="Provision an authenticated account and assign its system role."
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              form="create-user-form"
              isLoading={createMutation.isPending}
            >
              Create Account
            </Button>
          </>
        }
      >
        <form
          id="create-user-form"
          onSubmit={createForm.handleSubmit((vals) => createMutation.mutate(vals))}
          className="grid gap-4 sm:grid-cols-2"
          noValidate
        >
          <Input
            label="First Name"
            required
            error={createForm.formState.errors.firstName?.message}
            {...createForm.register('firstName')}
          />
          <Input
            label="Last Name"
            required
            error={createForm.formState.errors.lastName?.message}
            {...createForm.register('lastName')}
          />
          <Input
            label="Username"
            required
            error={createForm.formState.errors.username?.message}
            {...createForm.register('username')}
          />
          <Input
            label="Work Email"
            type="email"
            required
            error={createForm.formState.errors.email?.message}
            {...createForm.register('email')}
          />
          <Input
            label="Phone Number"
            error={createForm.formState.errors.phone?.message}
            {...createForm.register('phone')}
          />
          <Select
            label="System Role"
            required
            options={ROLE_OPTIONS}
            error={createForm.formState.errors.roleCode?.message}
            {...createForm.register('roleCode')}
          />
          <div className="sm:col-span-2">
            <Input
              label="Temporary Password"
              type="password"
              required
              helperText="Minimum 10 characters with uppercase, lowercase, number, and symbol."
              error={createForm.formState.errors.password?.message}
              {...createForm.register('password')}
            />
          </div>
        </form>
      </Modal>

      {/* Edit User Modal */}
      <Modal
        isOpen={Boolean(editingUser)}
        onClose={() => setEditingUser(null)}
        title="Edit User Account"
        description={editingUser ? `Updating @${editingUser.username}` : undefined}
        size="md"
        footer={
          <>
            <Button variant="outline" onClick={() => setEditingUser(null)}>
              Cancel
            </Button>
            <Button type="submit" form="edit-user-form" isLoading={updateMutation.isPending}>
              Save Changes
            </Button>
          </>
        }
      >
        <form
          id="edit-user-form"
          onSubmit={editForm.handleSubmit((vals) => {
            if (!editingUser) return;
            updateMutation.mutate({ id: editingUser._id, payload: vals });
          })}
          className="space-y-4"
          noValidate
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="First Name"
              required
              error={editForm.formState.errors.firstName?.message}
              {...editForm.register('firstName')}
            />
            <Input
              label="Last Name"
              required
              error={editForm.formState.errors.lastName?.message}
              {...editForm.register('lastName')}
            />
          </div>
          <Input
            label="Work Email"
            type="email"
            required
            error={editForm.formState.errors.email?.message}
            {...editForm.register('email')}
          />
          <Input
            label="Phone Number"
            error={editForm.formState.errors.phone?.message}
            {...editForm.register('phone')}
          />
          <Select
            label="System Role"
            required
            disabled={editingUser?._id === currentUser?.userId}
            helperText={
              editingUser?._id === currentUser?.userId
                ? 'Security policy prevents modifying your own role.'
                : undefined
            }
            options={ROLE_OPTIONS}
            error={editForm.formState.errors.roleCode?.message}
            {...editForm.register('roleCode')}
          />
        </form>
      </Modal>

      {/* Activate / Deactivate Confirmation */}
      <ConfirmDialog
        isOpen={Boolean(statusTarget)}
        onClose={() => setStatusTarget(null)}
        onConfirm={() => {
          if (!statusTarget) return;
          toggleStatusMutation.mutate({
            id: statusTarget._id,
            isActive: !statusTarget.isActive
          });
        }}
        title={statusTarget?.isActive ? 'Deactivate User Account' : 'Activate User Account'}
        message={
          statusTarget?.isActive
            ? `Deactivating ${statusTarget.firstName} ${statusTarget.lastName} will immediately revoke all active sessions.`
            : `Restore system login access for ${statusTarget?.firstName} ${statusTarget?.lastName}?`
        }
        confirmLabel={statusTarget?.isActive ? 'Deactivate' : 'Activate'}
        variant={statusTarget?.isActive ? 'danger' : 'primary'}
        isLoading={toggleStatusMutation.isPending}
      />

      {/* Roles & Permissions Modal */}
      <Modal
        isOpen={rolesModalOpen}
        onClose={() => {
          setRolesModalOpen(false);
          setSelectedRole(null);
        }}
        title="Role-Based Access Control (RBAC)"
        description="Inspect or customize granular permissions assigned to each hospital role."
        size="xl"
      >
        {rolesQuery.isLoading ? (
          <p className="py-8 text-center text-sm text-slate-500">Loading role permission matrix...</p>
        ) : (
          <div className="grid gap-5 md:grid-cols-12">
            <div className="space-y-1.5 md:col-span-4">
              {(rolesQuery.data?.roles ?? []).map((role) => (
                <button
                  key={role._id}
                  type="button"
                  onClick={() => {
                    setSelectedRole(role);
                    setSelectedPerms(role.permissions.map((p) => p.key));
                  }}
                  className={`w-full rounded-lg border p-3 text-left transition-colors ${
                    selectedRole?._id === role._id
                      ? 'border-clinical-500 bg-clinical-50 text-navy-900'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <p className="text-sm font-semibold">{role.name}</p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {role.permissions.length} permissions granted
                  </p>
                </button>
              ))}
            </div>

            <div className="md:col-span-8">
              {selectedRole ? (
                <div className="space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                    <div>
                      <h3 className="text-base font-semibold text-navy-900">{selectedRole.name}</h3>
                      <p className="text-xs text-slate-500">{selectedRole.description}</p>
                    </div>
                    <Button
                      size="sm"
                      isLoading={updateRoleMutation.isPending}
                      onClick={() =>
                        updateRoleMutation.mutate({
                          roleId: selectedRole._id,
                          keys: selectedPerms
                        })
                      }
                    >
                      Save Permissions
                    </Button>
                  </div>

                  <div className="grid max-h-[380px] gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
                    {(rolesQuery.data?.allPermissions ?? []).map((perm) => {
                      const checked = selectedPerms.includes(perm.key);
                      return (
                        <label
                          key={perm._id}
                          className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-slate-200 p-2.5 text-xs hover:bg-slate-50"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setSelectedPerms((prev) => [...prev, perm.key]);
                              } else {
                                setSelectedPerms((prev) => prev.filter((k) => k !== perm.key));
                              }
                            }}
                            className="mt-0.5 rounded border-slate-300 text-clinical-600 focus:ring-clinical-500"
                          />
                          <div>
                            <p className="font-mono font-semibold text-slate-800">{perm.key}</p>
                            <p className="text-slate-500">{perm.description}</p>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="flex h-full items-center justify-center rounded-lg border border-dashed border-slate-200 p-8 text-sm text-slate-500">
                  Select a hospital role on the left to review or edit its permissions.
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
