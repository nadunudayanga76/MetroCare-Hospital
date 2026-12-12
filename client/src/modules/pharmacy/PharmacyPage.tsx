import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, ArrowDownUp, CheckCircle2, PackagePlus, Pill } from 'lucide-react';
import { extractApiErrorMessage } from '@/api/axiosClient';
import { Badge, StatusBadge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { Input, Select } from '@/components/common/Input';
import { Modal } from '@/components/common/Modal';
import { ColumnDef, DataTable } from '@/components/data-display/DataTable';
import { PageHeader } from '@/components/data-display/PageHeader';
import { Alert } from '@/components/feedback/Feedback';
import { PermissionGate } from '@/components/guards/ProtectedRoute';
import { useToast } from '@/contexts/ToastContext';
import { useDebounce } from '@/hooks/useDebounce';
import { clinicalService, PrescriptionItemRow } from '@/services/clinical.service';
import {
  MedicineItem,
  pharmacyBillingService,
  StockMovementItem
} from '@/services/pharmacyBilling.service';
import { formatCurrency, formatDate, formatDateTime } from '@/utils/formatters';

export const PharmacyPage: React.FC = () => {
  const toast = useToast();
  const queryClient = useQueryClient();

  const [tab, setTab] = useState<'inventory' | 'prescriptions' | 'movements' | 'setup'>('inventory');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search);

  // Modals
  const [medOpen, setMedOpen] = useState(false);
  const [adjustTarget, setAdjustTarget] = useState<MedicineItem | null>(null);
  const [dispenseTarget, setDispenseTarget] = useState<PrescriptionItemRow | null>(null);
  const [dispenseMedicineId, setDispenseMedicineId] = useState('');
  const [dispenseQty, setDispenseQty] = useState('1');

  // Forms
  const [medForm, setMedForm] = useState({
    sku: '',
    name: '',
    genericName: '',
    categoryId: '',
    supplierId: '',
    dosageForm: 'Tablet',
    strength: '500mg',
    batchNumber: '',
    expiryDate: '',
    unitPrice: '5.00',
    stockQuantity: '100',
    reorderLevel: '20'
  });
  const [adjustForm, setAdjustForm] = useState({
    movementType: 'Purchase',
    quantityDelta: '50',
    reason: ''
  });
  const [catName, setCatName] = useState('');
  const [supForm, setSupForm] = useState({ code: '', name: '', phone: '', email: '' });

  const medsQuery = useQuery({
    queryKey: ['medicines', { search: debouncedSearch }],
    queryFn: () =>
      pharmacyBillingService.listMedicines({ limit: 50, search: debouncedSearch || undefined })
  });
  const alertsQuery = useQuery({
    queryKey: ['pharmacy-alerts'],
    queryFn: () => pharmacyBillingService.getAlerts()
  });
  const rxQuery = useQuery({
    queryKey: ['pharmacy-prescriptions'],
    queryFn: () => clinicalService.listPrescriptions({ limit: 50 }),
    enabled: tab === 'prescriptions'
  });
  const movementsQuery = useQuery({
    queryKey: ['stock-movements'],
    queryFn: () => pharmacyBillingService.listStockMovements({ limit: 50 }),
    enabled: tab === 'movements'
  });
  const categoriesQuery = useQuery({
    queryKey: ['medicine-categories'],
    queryFn: () => pharmacyBillingService.listCategories(),
    enabled: medOpen || tab === 'setup'
  });
  const suppliersQuery = useQuery({
    queryKey: ['medicine-suppliers'],
    queryFn: () => pharmacyBillingService.listSuppliers(),
    enabled: medOpen || tab === 'setup'
  });

  const createMedMutation = useMutation({
    mutationFn: () =>
      pharmacyBillingService.createMedicine({
        ...medForm,
        unitPrice: Number(medForm.unitPrice),
        stockQuantity: Number(medForm.stockQuantity),
        reorderLevel: Number(medForm.reorderLevel)
      }),
    onSuccess: () => {
      toast.success('Medicine Registered');
      setMedOpen(false);
      void queryClient.invalidateQueries({ queryKey: ['medicines'] });
      void queryClient.invalidateQueries({ queryKey: ['pharmacy-alerts'] });
    },
    onError: (err) => toast.error('Save Failed', extractApiErrorMessage(err))
  });

  const adjustMutation = useMutation({
    mutationFn: () =>
      pharmacyBillingService.adjustStock(adjustTarget!._id, {
        movementType: adjustForm.movementType,
        quantityDelta: Number(adjustForm.quantityDelta),
        reason: adjustForm.reason
      }),
    onSuccess: () => {
      toast.success('Stock Adjusted', 'Immutable stock movement logged.');
      setAdjustTarget(null);
      setAdjustForm({ movementType: 'Purchase', quantityDelta: '50', reason: '' });
      void queryClient.invalidateQueries({ queryKey: ['medicines'] });
      void queryClient.invalidateQueries({ queryKey: ['pharmacy-alerts'] });
      void queryClient.invalidateQueries({ queryKey: ['stock-movements'] });
    },
    onError: (err) => toast.error('Adjustment Failed', extractApiErrorMessage(err))
  });

  const dispenseMutation = useMutation({
    mutationFn: () =>
      pharmacyBillingService.dispensePrescription(dispenseTarget!._id, [
        { itemIndex: 0, medicineId: dispenseMedicineId, quantity: Number(dispenseQty) }
      ]),
    onSuccess: () => {
      toast.success('Prescription Dispensed', 'Inventory atomically updated.');
      setDispenseTarget(null);
      void queryClient.invalidateQueries({ queryKey: ['pharmacy-prescriptions'] });
      void queryClient.invalidateQueries({ queryKey: ['medicines'] });
      void queryClient.invalidateQueries({ queryKey: ['pharmacy-alerts'] });
    },
    onError: (err) => toast.error('Dispensing Blocked', extractApiErrorMessage(err))
  });

  const createCatMutation = useMutation({
    mutationFn: () => pharmacyBillingService.createCategory({ name: catName }),
    onSuccess: () => {
      toast.success('Category Added');
      setCatName('');
      void queryClient.invalidateQueries({ queryKey: ['medicine-categories'] });
    },
    onError: (err) => toast.error('Failed', extractApiErrorMessage(err))
  });

  const createSupMutation = useMutation({
    mutationFn: () => pharmacyBillingService.createSupplier(supForm),
    onSuccess: () => {
      toast.success('Supplier Added');
      setSupForm({ code: '', name: '', phone: '', email: '' });
      void queryClient.invalidateQueries({ queryKey: ['medicine-suppliers'] });
    },
    onError: (err) => toast.error('Failed', extractApiErrorMessage(err))
  });

  const medCols: ColumnDef<MedicineItem>[] = [
    {
      key: 'sku',
      header: 'SKU',
      render: (r) => <span className="font-mono text-xs font-semibold text-navy-900">{r.sku}</span>
    },
    {
      key: 'name',
      header: 'Medicine',
      render: (r) => (
        <div>
          <p className="font-semibold text-slate-900">
            {r.name} <span className="font-normal text-slate-500">({r.strength})</span>
          </p>
          <p className="text-xs text-slate-500">
            {r.genericName} • {r.dosageForm} • Batch {r.batchNumber}
          </p>
        </div>
      )
    },
    {
      key: 'stock',
      header: 'Stock',
      align: 'right',
      render: (r) => {
        const low = r.stockQuantity <= r.reorderLevel;
        return (
          <Badge variant={r.stockQuantity === 0 ? 'danger' : low ? 'warning' : 'success'}>
            {r.stockQuantity} units
          </Badge>
        );
      }
    },
    {
      key: 'expiryDate',
      header: 'Expiry',
      render: (r) => {
        const expired = new Date(r.expiryDate).getTime() <= Date.now();
        return (
          <span className={`text-xs font-medium ${expired ? 'text-red-600 font-bold' : 'text-slate-700'}`}>
            {formatDate(r.expiryDate)} {expired ? '(EXPIRED)' : ''}
          </span>
        );
      }
    },
    {
      key: 'unitPrice',
      header: 'Unit Price',
      align: 'right',
      render: (r) => <span className="font-semibold tabular-nums">{formatCurrency(r.unitPrice)}</span>
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (r) => (
        <PermissionGate permission="pharmacy:stock_adjust">
          <Button
            size="sm"
            variant="outline"
            leftIcon={<ArrowDownUp className="h-3.5 w-3.5" />}
            onClick={() => setAdjustTarget(r)}
          >
            Adjust Stock
          </Button>
        </PermissionGate>
      )
    }
  ];

  const rxCols: ColumnDef<PrescriptionItemRow>[] = [
    { key: 'rx', header: 'Rx #', render: (r) => <span className="font-mono text-xs font-semibold text-navy-900">{r.prescriptionNumber}</span> },
    { key: 'patient', header: 'Patient', render: (r) => `${r.patientId?.firstName} ${r.patientId?.lastName}` },
    {
      key: 'meds',
      header: 'Prescribed Item',
      render: (r) =>
        r.items[0] ? `${r.items[0].medicineNameSnapshot} (${r.items[0].quantityDispensed}/${r.items[0].quantityPrescribed})` : '—'
    },
    { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
    {
      key: 'actions',
      header: 'Action',
      align: 'right',
      render: (r) =>
        r.status !== 'Dispensed' && r.status !== 'Cancelled' ? (
          <PermissionGate permission="prescriptions:dispense">
            <Button
              size="sm"
              variant="clinical"
              leftIcon={<CheckCircle2 className="h-3.5 w-3.5" />}
              onClick={() => {
                setDispenseTarget(r);
                setDispenseMedicineId(r.items[0]?.medicineId || '');
                setDispenseQty(
                  String((r.items[0]?.quantityPrescribed || 1) - (r.items[0]?.quantityDispensed || 0))
                );
              }}
            >
              Dispense
            </Button>
          </PermissionGate>
        ) : (
          <span className="text-xs text-slate-400">Fulfilled</span>
        )
    }
  ];

  const movementCols: ColumnDef<StockMovementItem>[] = [
    { key: 'date', header: 'Timestamp', render: (r) => <span className="text-xs text-slate-600">{formatDateTime(r.createdAt)}</span> },
    { key: 'med', header: 'Medicine', render: (r) => `${r.medicineId?.name} (${r.medicineId?.sku})` },
    { key: 'type', header: 'Type', render: (r) => <Badge variant="info">{r.movementType}</Badge> },
    {
      key: 'delta',
      header: 'Delta',
      align: 'right',
      render: (r) => (
        <span className={`font-bold tabular-nums ${r.quantityDelta > 0 ? 'text-emerald-700' : 'text-red-600'}`}>
          {r.quantityDelta > 0 ? `+${r.quantityDelta}` : r.quantityDelta}
        </span>
      )
    },
    { key: 'stock', header: 'Balance', align: 'right', render: (r) => <span className="tabular-nums">{r.newStock}</span> },
    { key: 'reason', header: 'Reason', render: (r) => <span className="text-xs text-slate-600">{r.reason}</span> }
  ];

  const alertCount =
    (alertsQuery.data?.lowStock.length ?? 0) +
    (alertsQuery.data?.expired.length ?? 0) +
    (alertsQuery.data?.expiringSoon.length ?? 0);

  return (
    <div>
      <PageHeader
        title="Pharmacy & Inventory Control"
        description="Manage medicine catalog, stock movements, expiry monitoring, and transactional prescription dispensing."
        actions={
          <PermissionGate permission="pharmacy:manage">
            <Button leftIcon={<PackagePlus className="h-4 w-4" />} onClick={() => setMedOpen(true)}>
              Register Medicine
            </Button>
          </PermissionGate>
        }
      />

      {alertCount > 0 && (
        <Alert variant="warning" title="Inventory & Expiry Alerts" className="mb-5">
          <div className="flex flex-wrap items-center gap-4 text-xs">
            <span className="inline-flex items-center gap-1 font-semibold">
              <AlertTriangle className="h-3.5 w-3.5" /> Low Stock: {alertsQuery.data?.lowStock.length}
            </span>
            <span>Expiring Soon: {alertsQuery.data?.expiringSoon.length}</span>
            <span className="font-semibold text-red-700">
              Expired Batches: {alertsQuery.data?.expired.length}
            </span>
          </div>
        </Alert>
      )}

      <div className="mb-5 flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {(
          [
            ['inventory', 'Medicine Inventory'],
            ['prescriptions', 'Prescription Dispensing'],
            ['movements', 'Stock Ledger'],
            ['setup', 'Categories & Suppliers']
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`rounded-lg px-4 py-2 text-sm font-medium ${
              tab === key ? 'bg-navy-900 text-white' : 'bg-white text-slate-600 hover:bg-slate-100'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'inventory' && (
        <DataTable
          columns={medCols}
          data={medsQuery.data?.data ?? []}
          rowKey={(r) => r._id}
          isLoading={medsQuery.isLoading}
          searchValue={search}
          onSearchChange={setSearch}
          searchPlaceholder="Search medicines by SKU, brand, generic name, or batch..."
        />
      )}

      {tab === 'prescriptions' && (
        <DataTable
          columns={rxCols}
          data={rxQuery.data?.data ?? []}
          rowKey={(r) => r._id}
          isLoading={rxQuery.isLoading}
        />
      )}

      {tab === 'movements' && (
        <DataTable
          columns={movementCols}
          data={movementsQuery.data?.data ?? []}
          rowKey={(r) => r._id}
          isLoading={movementsQuery.isLoading}
        />
      )}

      {tab === 'setup' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-card">
            <h3 className="text-base font-semibold text-navy-900">Medicine Categories</h3>
            <div className="mt-3 flex gap-2">
              <Input
                placeholder="e.g., Antibiotics, Analgesics"
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
              />
              <Button
                disabled={catName.trim().length < 2}
                isLoading={createCatMutation.isPending}
                onClick={() => createCatMutation.mutate()}
              >
                Add
              </Button>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              {(categoriesQuery.data ?? []).map((c) => (
                <Badge key={c._id} variant="clinical">
                  {c.name}
                </Badge>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-card">
            <h3 className="text-base font-semibold text-navy-900">Approved Suppliers</h3>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              <Input placeholder="Code (SUP-01)" value={supForm.code} onChange={(e) => setSupForm({ ...supForm, code: e.target.value })} />
              <Input placeholder="Supplier Name" value={supForm.name} onChange={(e) => setSupForm({ ...supForm, name: e.target.value })} />
              <Input placeholder="Phone" value={supForm.phone} onChange={(e) => setSupForm({ ...supForm, phone: e.target.value })} />
              <Button isLoading={createSupMutation.isPending} onClick={() => createSupMutation.mutate()}>
                Add Supplier
              </Button>
            </div>
            <ul className="mt-4 divide-y divide-slate-100 text-sm">
              {(suppliersQuery.data ?? []).map((s) => (
                <li key={s._id} className="flex justify-between py-2">
                  <span className="font-medium text-slate-900">
                    {s.name} ({s.code})
                  </span>
                  <span className="text-slate-500">{s.phone}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* Register Medicine Modal */}
      <Modal
        isOpen={medOpen}
        onClose={() => setMedOpen(false)}
        title="Register Medicine in Inventory"
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setMedOpen(false)}>
              Cancel
            </Button>
            <Button isLoading={createMedMutation.isPending} onClick={() => createMedMutation.mutate()}>
              Register Medicine
            </Button>
          </>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="SKU" required placeholder="AMOX-500" value={medForm.sku} onChange={(e) => setMedForm({ ...medForm, sku: e.target.value })} />
          <Input label="Brand Name" required placeholder="Amoxil" value={medForm.name} onChange={(e) => setMedForm({ ...medForm, name: e.target.value })} />
          <Input label="Generic Name" required placeholder="Amoxicillin" value={medForm.genericName} onChange={(e) => setMedForm({ ...medForm, genericName: e.target.value })} />
          <Select
            label="Category"
            required
            placeholder="Select category..."
            value={medForm.categoryId}
            onChange={(e) => setMedForm({ ...medForm, categoryId: e.target.value })}
            options={(categoriesQuery.data ?? []).map((c) => ({ value: c._id, label: c.name }))}
          />
          <Select
            label="Supplier"
            required
            placeholder="Select supplier..."
            value={medForm.supplierId}
            onChange={(e) => setMedForm({ ...medForm, supplierId: e.target.value })}
            options={(suppliersQuery.data ?? []).map((s) => ({ value: s._id, label: s.name }))}
          />
          <Select
            label="Dosage Form"
            value={medForm.dosageForm}
            onChange={(e) => setMedForm({ ...medForm, dosageForm: e.target.value })}
            options={['Tablet', 'Capsule', 'Syrup', 'Injection', 'Ointment', 'Drops', 'Inhaler', 'IV Fluid', 'Other'].map(
              (f) => ({ value: f, label: f })
            )}
          />
          <Input label="Strength" required value={medForm.strength} onChange={(e) => setMedForm({ ...medForm, strength: e.target.value })} />
          <Input label="Batch Number" required placeholder="B-2026-01" value={medForm.batchNumber} onChange={(e) => setMedForm({ ...medForm, batchNumber: e.target.value })} />
          <Input label="Expiry Date" type="date" required value={medForm.expiryDate} onChange={(e) => setMedForm({ ...medForm, expiryDate: e.target.value })} />
          <Input label="Unit Price (LKR)" type="number" step="0.01" required value={medForm.unitPrice} onChange={(e) => setMedForm({ ...medForm, unitPrice: e.target.value })} />
          <Input label="Initial Stock Qty" type="number" min={0} required value={medForm.stockQuantity} onChange={(e) => setMedForm({ ...medForm, stockQuantity: e.target.value })} />
          <Input label="Reorder Level" type="number" min={0} required value={medForm.reorderLevel} onChange={(e) => setMedForm({ ...medForm, reorderLevel: e.target.value })} />
        </div>
      </Modal>

      {/* Adjust Stock Modal */}
      <Modal
        isOpen={Boolean(adjustTarget)}
        onClose={() => setAdjustTarget(null)}
        title={`Adjust Stock — ${adjustTarget?.name || ''}`}
        description={`Current available stock: ${adjustTarget?.stockQuantity ?? 0} units`}
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setAdjustTarget(null)}>
              Cancel
            </Button>
            <Button isLoading={adjustMutation.isPending} onClick={() => adjustMutation.mutate()}>
              Record Movement
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Select
            label="Movement Type"
            value={adjustForm.movementType}
            onChange={(e) => setAdjustForm({ ...adjustForm, movementType: e.target.value })}
            options={[
              { value: 'Purchase', label: 'Purchase / Restock (+)' },
              { value: 'Adjustment', label: 'Audit Adjustment (+/-)' },
              { value: 'Damaged', label: 'Damaged Write-Off (-)' },
              { value: 'Expired', label: 'Expired Write-Off (-)' },
              { value: 'Return', label: 'Return' }
            ]}
          />
          <Input
            label="Quantity Change (use negative for deductions)"
            type="number"
            required
            value={adjustForm.quantityDelta}
            onChange={(e) => setAdjustForm({ ...adjustForm, quantityDelta: e.target.value })}
          />
          <Input
            label="Audit Reason"
            required
            placeholder="Supplier invoice #PO-8812"
            value={adjustForm.reason}
            onChange={(e) => setAdjustForm({ ...adjustForm, reason: e.target.value })}
          />
        </div>
      </Modal>

      {/* Dispense Prescription Modal */}
      <Modal
        isOpen={Boolean(dispenseTarget)}
        onClose={() => setDispenseTarget(null)}
        title={`Dispense ${dispenseTarget?.prescriptionNumber || ''}`}
        size="md"
        footer={
          <>
            <Button variant="outline" onClick={() => setDispenseTarget(null)}>
              Cancel
            </Button>
            <Button
              variant="clinical"
              leftIcon={<Pill className="h-4 w-4" />}
              isLoading={dispenseMutation.isPending}
              disabled={!dispenseMedicineId}
              onClick={() => dispenseMutation.mutate()}
            >
              Dispense & Deduct Stock
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-700">
            Prescribed:{' '}
            <strong>{dispenseTarget?.items[0]?.medicineNameSnapshot}</strong> (
            {dispenseTarget?.items[0]?.dosage}, qty {dispenseTarget?.items[0]?.quantityPrescribed})
          </p>
          <Select
            label="Select Non-Expired Inventory Batch"
            required
            placeholder="Choose medicine from stock..."
            value={dispenseMedicineId}
            onChange={(e) => setDispenseMedicineId(e.target.value)}
            options={(medsQuery.data?.data ?? []).map((m) => ({
              value: m._id,
              label: `${m.name} (${m.strength}) — Stock: ${m.stockQuantity} • Exp: ${formatDate(m.expiryDate)}`
            }))}
          />
          <Input
            label="Quantity to Dispense"
            type="number"
            min={1}
            required
            value={dispenseQty}
            onChange={(e) => setDispenseQty(e.target.value)}
          />
        </div>
      </Modal>
    </div>
  );
};
