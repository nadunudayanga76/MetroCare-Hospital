import React, { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { Download, Edit2, Eye, FileUp, Plus } from 'lucide-react';
import { z } from 'zod';
import { extractApiErrorMessage } from '@/api/axiosClient';
import { Badge, StatusBadge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { Input, Select } from '@/components/common/Input';
import { Modal } from '@/components/common/Modal';
import { ColumnDef, DataTable } from '@/components/data-display/DataTable';
import { PageHeader } from '@/components/data-display/PageHeader';
import { PermissionGate } from '@/components/guards/ProtectedRoute';
import { useToast } from '@/contexts/ToastContext';
import { useDebounce } from '@/hooks/useDebounce';
import { coreService, PatientItem } from '@/services/core.service';
import { formatDate, formatDateTime } from '@/utils/formatters';

const patientSchema = z.object({
  firstName: z.string().trim().min(1, 'Required'),
  lastName: z.string().trim().min(1, 'Required'),
  dateOfBirth: z.string().min(4, 'Required'),
  gender: z.enum(['Male', 'Female', 'Other']),
  bloodGroup: z.string().default('Unknown'),
  contactNumber: z.string().trim().min(5, 'Required'),
  email: z.string().trim().email('Valid email').optional().or(z.literal('')),
  street: z.string().trim().optional(),
  city: z.string().trim().optional(),
  emergencyName: z.string().trim().min(1, 'Required'),
  emergencyRelation: z.string().trim().min(1, 'Required'),
  emergencyPhone: z.string().trim().min(5, 'Required'),
  allergies: z.string().optional()
});

type PatientFormValues = z.infer<typeof patientSchema>;

export const PatientsPage: React.FC = () => {
  const toast = useToast();
  const queryClient = useQueryClient();

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<PatientItem | null>(null);
  const [selectedPatientId, setSelectedPatientId] = useState<string | null>(null);
  const [docTitle, setDocTitle] = useState('');
  const [docCategory, setDocCategory] = useState('Identity');
  const [docFile, setDocFile] = useState<File | null>(null);

  const debouncedSearch = useDebounce(search);

  const listQuery = useQuery({
    queryKey: ['patients', { page, search: debouncedSearch, statusFilter }],
    queryFn: () =>
      coreService.listPatients({
        page,
        limit: 15,
        search: debouncedSearch || undefined,
        status: statusFilter || undefined
      })
  });

  const detailQuery = useQuery({
    queryKey: ['patient-detail', selectedPatientId],
    queryFn: () => coreService.getPatient(selectedPatientId!),
    enabled: Boolean(selectedPatientId)
  });

  const form = useForm<PatientFormValues>({
    resolver: zodResolver(patientSchema),
    defaultValues: { gender: 'Male', bloodGroup: 'Unknown' }
  });

  const saveMutation = useMutation({
    mutationFn: (vals: PatientFormValues) => {
      const payload = {
        firstName: vals.firstName,
        lastName: vals.lastName,
        dateOfBirth: vals.dateOfBirth,
        gender: vals.gender,
        bloodGroup: vals.bloodGroup,
        contactNumber: vals.contactNumber,
        email: vals.email || undefined,
        address: { street: vals.street, city: vals.city },
        emergencyContact: {
          name: vals.emergencyName,
          relationship: vals.emergencyRelation,
          phone: vals.emergencyPhone
        },
        medicalOverview: {
          allergies: vals.allergies
            ? vals.allergies
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean)
            : []
        }
      };
      return editing ? coreService.updatePatient(editing._id, payload) : coreService.createPatient(payload);
    },
    onSuccess: () => {
      toast.success(editing ? 'Patient Updated' : 'Patient Registered');
      setFormOpen(false);
      setEditing(null);
      form.reset();
      void queryClient.invalidateQueries({ queryKey: ['patients'] });
    },
    onError: (err) => toast.error('Save Failed', extractApiErrorMessage(err))
  });

  const uploadMutation = useMutation({
    mutationFn: async () => {
      if (!selectedPatientId || !docFile) throw new Error('Select a file to upload');
      const fd = new FormData();
      fd.append('file', docFile);
      fd.append('title', docTitle || docFile.name);
      fd.append('category', docCategory);
      return coreService.uploadPatientDocument(selectedPatientId, fd);
    },
    onSuccess: () => {
      toast.success('Document Uploaded', 'Patient document stored securely.');
      setDocTitle('');
      setDocFile(null);
      void queryClient.invalidateQueries({ queryKey: ['patient-detail', selectedPatientId] });
    },
    onError: (err) => toast.error('Upload Failed', extractApiErrorMessage(err))
  });

  const openCreate = () => {
    setEditing(null);
    form.reset({ gender: 'Male', bloodGroup: 'Unknown' });
    setFormOpen(true);
  };

  const openEdit = (p: PatientItem) => {
    setEditing(p);
    form.reset({
      firstName: p.firstName,
      lastName: p.lastName,
      dateOfBirth: p.dateOfBirth.slice(0, 10),
      gender: p.gender,
      bloodGroup: p.bloodGroup || 'Unknown',
      contactNumber: p.contactNumber,
      email: p.email || '',
      street: p.address?.street || '',
      city: p.address?.city || '',
      emergencyName: p.emergencyContact?.name || '',
      emergencyRelation: p.emergencyContact?.relationship || '',
      emergencyPhone: p.emergencyContact?.phone || '',
      allergies: (p.medicalOverview?.allergies || []).join(', ')
    });
    setFormOpen(true);
  };

  const columns: ColumnDef<PatientItem>[] = [
    {
      key: 'patientId',
      header: 'Patient ID',
      render: (row) => (
        <span className="font-mono text-xs font-semibold text-navy-900 tabular-nums">
          {row.patientId}
        </span>
      )
    },
    {
      key: 'name',
      header: 'Patient Name',
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900">
            {row.firstName} {row.lastName}
          </p>
          <p className="text-xs text-slate-500">
            {row.gender} • DOB {formatDate(row.dateOfBirth)}
          </p>
        </div>
      )
    },
    {
      key: 'bloodGroup',
      header: 'Blood',
      render: (row) => <Badge variant="danger">{row.bloodGroup}</Badge>
    },
    {
      key: 'contact',
      header: 'Contact',
      render: (row) => (
        <div>
          <p className="text-sm text-slate-800">{row.contactNumber}</p>
          <p className="text-xs text-slate-500">{row.email || '—'}</p>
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
      header: 'Actions',
      align: 'right',
      render: (row) => (
        <div className="inline-flex gap-1.5">
          <Button
            variant="ghost"
            size="sm"
            leftIcon={<Eye className="h-3.5 w-3.5" />}
            onClick={() => setSelectedPatientId(row._id)}
          >
            Profile
          </Button>
          <PermissionGate permission="patients:update">
            <Button
              variant="ghost"
              size="sm"
              leftIcon={<Edit2 className="h-3.5 w-3.5" />}
              onClick={() => openEdit(row)}
            >
              Edit
            </Button>
          </PermissionGate>
        </div>
      )
    }
  ];

  const detail = detailQuery.data;

  return (
    <div>
      <PageHeader
        title="Patient Registry"
        description="Register patients, maintain demographics, emergency contacts, and secure medical documents."
        actions={
          <PermissionGate permission="patients:create">
            <Button leftIcon={<Plus className="h-4 w-4" />} onClick={openCreate}>
              Register Patient
            </Button>
          </PermissionGate>
        }
      />

      <DataTable
        columns={columns}
        data={listQuery.data?.data ?? []}
        rowKey={(r) => r._id}
        isLoading={listQuery.isLoading}
        errorMessage={listQuery.isError ? extractApiErrorMessage(listQuery.error) : null}
        onRetry={() => void listQuery.refetch()}
        pagination={listQuery.data?.pagination}
        onPageChange={setPage}
        searchValue={search}
        onSearchChange={(val) => {
          setSearch(val);
          setPage(1);
        }}
        searchPlaceholder="Search by Patient ID, name, phone, or email..."
        filters={
          <select
            aria-label="Filter patient status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
          >
            <option value="">All Statuses</option>
            <option value="Active">Active</option>
            <option value="Inactive">Inactive</option>
            <option value="Deceased">Deceased</option>
          </select>
        }
      />

      {/* Register / Edit Patient Modal */}
      <Modal
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? `Edit Patient (${editing.patientId})` : 'Register New Patient'}
        size="xl"
        footer={
          <>
            <Button variant="outline" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="patient-form" isLoading={saveMutation.isPending}>
              {editing ? 'Save Changes' : 'Register Patient'}
            </Button>
          </>
        }
      >
        <form
          id="patient-form"
          onSubmit={form.handleSubmit((vals) => saveMutation.mutate(vals))}
          className="grid gap-4 sm:grid-cols-2"
        >
          <Input label="First Name" required error={form.formState.errors.firstName?.message} {...form.register('firstName')} />
          <Input label="Last Name" required error={form.formState.errors.lastName?.message} {...form.register('lastName')} />
          <Input label="Date of Birth" type="date" required error={form.formState.errors.dateOfBirth?.message} {...form.register('dateOfBirth')} />
          <Select
            label="Gender"
            required
            options={[
              { value: 'Male', label: 'Male' },
              { value: 'Female', label: 'Female' },
              { value: 'Other', label: 'Other' }
            ]}
            {...form.register('gender')}
          />
          <Select
            label="Blood Group"
            options={['Unknown', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map((bg) => ({
              value: bg,
              label: bg
            }))}
            {...form.register('bloodGroup')}
          />
          <Input label="Contact Number" required error={form.formState.errors.contactNumber?.message} {...form.register('contactNumber')} />
          <Input label="Email Address" type="email" error={form.formState.errors.email?.message} {...form.register('email')} />
          <Input label="Known Allergies (comma-separated)" placeholder="Penicillin, Peanuts" {...form.register('allergies')} />
          <Input label="Street Address" {...form.register('street')} />
          <Input label="City" {...form.register('city')} />
          <div className="sm:col-span-2 border-t border-slate-200 pt-3">
            <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
              Emergency Contact
            </p>
            <div className="grid gap-4 sm:grid-cols-3">
              <Input label="Contact Name" required error={form.formState.errors.emergencyName?.message} {...form.register('emergencyName')} />
              <Input label="Relationship" required error={form.formState.errors.emergencyRelation?.message} {...form.register('emergencyRelation')} />
              <Input label="Phone" required error={form.formState.errors.emergencyPhone?.message} {...form.register('emergencyPhone')} />
            </div>
          </div>
        </form>
      </Modal>

      {/* Patient Full Profile & Secure Documents Modal */}
      <Modal
        isOpen={Boolean(selectedPatientId)}
        onClose={() => setSelectedPatientId(null)}
        title={detail ? `${detail.firstName} ${detail.lastName} (${detail.patientId})` : 'Patient Profile'}
        size="xl"
      >
        {detailQuery.isLoading || !detail ? (
          <p className="py-8 text-center text-sm text-slate-500">Loading patient record...</p>
        ) : (
          <div className="space-y-6">
            <div className="grid gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:grid-cols-3 text-sm">
              <div>
                <p className="text-xs text-slate-500">Demographics</p>
                <p className="font-semibold text-slate-900">
                  {detail.gender} • Blood {detail.bloodGroup}
                </p>
                <p className="text-xs text-slate-600">DOB: {formatDate(detail.dateOfBirth)}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Contact</p>
                <p className="font-semibold text-slate-900">{detail.contactNumber}</p>
                <p className="text-xs text-slate-600">{detail.email || 'No email'}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Emergency Contact</p>
                <p className="font-semibold text-slate-900">
                  {detail.emergencyContact.name} ({detail.emergencyContact.relationship})
                </p>
                <p className="text-xs text-slate-600">{detail.emergencyContact.phone}</p>
              </div>
            </div>

            {/* Secure Documents */}
            <div>
              <h3 className="text-sm font-semibold text-navy-900">Patient Documents</h3>
              <PermissionGate permission="patients:documents_upload">
                <div className="mt-2.5 flex flex-wrap items-end gap-2.5 rounded-lg border border-slate-200 p-3">
                  <div className="min-w-[160px] flex-1">
                    <Input
                      label="Document Title"
                      placeholder="Insurance ID / Referral Letter"
                      value={docTitle}
                      onChange={(e) => setDocTitle(e.target.value)}
                    />
                  </div>
                  <div className="w-40">
                    <Select
                      label="Category"
                      value={docCategory}
                      onChange={(e) => setDocCategory(e.target.value)}
                      options={[
                        { value: 'Identity', label: 'Identity' },
                        { value: 'Consent', label: 'Consent' },
                        { value: 'Referral', label: 'Referral' },
                        { value: 'MedicalReport', label: 'Medical Report' },
                        { value: 'LabExternal', label: 'External Lab' },
                        { value: 'Other', label: 'Other' }
                      ]}
                    />
                  </div>
                  <div>
                    <input
                      type="file"
                      accept=".pdf,.jpg,.jpeg,.png,.docx"
                      onChange={(e) => setDocFile(e.target.files?.[0] || null)}
                      className="block text-xs text-slate-600"
                    />
                  </div>
                  <Button
                    size="sm"
                    disabled={!docFile}
                    isLoading={uploadMutation.isPending}
                    leftIcon={<FileUp className="h-3.5 w-3.5" />}
                    onClick={() => uploadMutation.mutate()}
                  >
                    Upload
                  </Button>
                </div>
              </PermissionGate>

              <div className="mt-3 divide-y divide-slate-100 rounded-lg border border-slate-200">
                {(detail.documents ?? []).length === 0 ? (
                  <p className="p-4 text-center text-xs text-slate-500">No documents attached.</p>
                ) : (
                  detail.documents!.map((doc) => (
                    <div key={doc._id} className="flex items-center justify-between px-4 py-2.5 text-sm">
                      <div>
                        <p className="font-medium text-slate-900">{doc.title}</p>
                        <p className="text-xs text-slate-500">
                          {doc.category} • {(doc.sizeBytes / 1024).toFixed(1)} KB •{' '}
                          {formatDateTime(doc.createdAt)}
                        </p>
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        leftIcon={<Download className="h-3.5 w-3.5" />}
                        onClick={() =>
                          void coreService.downloadPatientDocument(
                            detail._id,
                            doc._id,
                            doc.originalName
                          )
                        }
                      >
                        Download
                      </Button>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Recent Appointments */}
            <div>
              <h3 className="mb-2 text-sm font-semibold text-navy-900">Recent Appointments</h3>
              <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
                {(detail.recentAppointments ?? []).length === 0 ? (
                  <p className="p-4 text-center text-xs text-slate-500">No appointment history.</p>
                ) : (
                  detail.recentAppointments!.map((apt) => (
                    <div key={apt._id} className="flex items-center justify-between px-4 py-2.5 text-sm">
                      <div>
                        <p className="font-medium text-slate-900">
                          {apt.appointmentNumber} — Dr. {apt.doctorId?.userId?.firstName}{' '}
                          {apt.doctorId?.userId?.lastName}
                        </p>
                        <p className="text-xs text-slate-500">
                          {formatDateTime(apt.scheduledStart)} • {apt.reason}
                        </p>
                      </div>
                      <StatusBadge status={apt.status} />
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
