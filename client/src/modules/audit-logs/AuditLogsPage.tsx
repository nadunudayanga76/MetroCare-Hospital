import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { axiosClient, extractApiErrorMessage } from '@/api/axiosClient';
import { API_ENDPOINTS } from '@/api/endpoints';
import { Badge } from '@/components/common/Badge';
import { ColumnDef, DataTable } from '@/components/data-display/DataTable';
import { PageHeader } from '@/components/data-display/PageHeader';
import { useDebounce } from '@/hooks/useDebounce';
import { ApiSuccessResponse } from '@/types/api.types';
import { formatDateTime } from '@/utils/formatters';

interface AuditLogRow {
  _id: string;
  actorUserId?: {
    username: string;
    firstName: string;
    lastName: string;
  } | null;
  actorRole?: string;
  action: string;
  resourceType: string;
  resourceId?: string;
  status: 'SUCCESS' | 'FAILURE' | 'DENIED';
  ipAddress?: string;
  createdAt: string;
}

export const AuditLogsPage: React.FC = () => {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const debouncedSearch = useDebounce(search);

  const query = useQuery({
    queryKey: ['audit-logs', { page, search: debouncedSearch, statusFilter }],
    queryFn: async () => {
      const res = await axiosClient.get<ApiSuccessResponse<AuditLogRow[]>>(
        API_ENDPOINTS.AUDIT_LOGS,
        {
          params: {
            page,
            limit: 20,
            search: debouncedSearch || undefined,
            status: statusFilter || undefined
          }
        }
      );
      return { data: res.data.data, pagination: res.data.pagination! };
    }
  });

  const columns: ColumnDef<AuditLogRow>[] = [
    {
      key: 'createdAt',
      header: 'Timestamp',
      render: (row) => (
        <span className="text-xs font-medium text-slate-600 tabular-nums">
          {formatDateTime(row.createdAt)}
        </span>
      )
    },
    {
      key: 'actor',
      header: 'Actor',
      render: (row) =>
        row.actorUserId ? (
          <div>
            <p className="text-sm font-medium text-slate-900">
              {row.actorUserId.firstName} {row.actorUserId.lastName}
            </p>
            <p className="text-xs text-slate-500">
              @{row.actorUserId.username} {row.actorRole ? `• ${row.actorRole}` : ''}
            </p>
          </div>
        ) : (
          <span className="text-xs text-slate-500">System / Anonymous</span>
        )
    },
    {
      key: 'action',
      header: 'Action',
      render: (row) => (
        <span className="font-mono text-xs font-semibold text-navy-900">{row.action}</span>
      )
    },
    {
      key: 'resource',
      header: 'Resource',
      render: (row) => (
        <div>
          <p className="text-xs font-semibold text-slate-800">{row.resourceType}</p>
          {row.resourceId && <p className="font-mono text-[11px] text-slate-500">{row.resourceId}</p>}
        </div>
      )
    },
    {
      key: 'status',
      header: 'Outcome',
      render: (row) => (
        <Badge
          variant={
            row.status === 'SUCCESS' ? 'success' : row.status === 'DENIED' ? 'danger' : 'warning'
          }
          withDot
        >
          {row.status}
        </Badge>
      )
    },
    {
      key: 'ipAddress',
      header: 'IP Address',
      render: (row) => <span className="font-mono text-xs text-slate-500">{row.ipAddress || '—'}</span>
    }
  ];

  return (
    <div>
      <PageHeader
        title="Security & Clinical Audit Logs"
        description="Immutable, PHI-redacted trail of authentication, RBAC, clinical, pharmacy, and financial events."
      />
      <DataTable
        columns={columns}
        data={query.data?.data ?? []}
        rowKey={(row) => row._id}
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
        searchPlaceholder="Filter by action or resource..."
        filters={
          <select
            aria-label="Filter by outcome"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
          >
            <option value="">All Outcomes</option>
            <option value="SUCCESS">Success</option>
            <option value="FAILURE">Failure</option>
            <option value="DENIED">Denied</option>
          </select>
        }
      />
    </div>
  );
};
