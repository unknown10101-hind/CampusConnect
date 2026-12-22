import React, { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import { AppLayout } from '../../components/AppLayout';
import { SearchBar } from '../../components/SearchBar';
import { DataTable } from '../../components/DataTable';
import { StatusBadge } from '../../components/StatusBadge';
import { Pagination } from '../../components/Pagination';
import { useAppData } from '../../hooks/useAppData';
import { useToast } from '../../hooks/useToast';
import { formatRelativeTime } from '../../utils/formatters';

const PAGE_SIZE = 8;

export function ActivityLogsPage() {
  const { logs } = useAppData();
  const { showToast } = useToast();

  const [query, setQuery] = useState('');
  const [severity, setSeverity] = useState('all');
  const [entityFilter, setEntityFilter] = useState('all');
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return logs.filter((log) => {
      if (severity !== 'all' && log.severity !== severity) return false;
      if (entityFilter !== 'all' && log.entityType !== entityFilter) return false;
      if (q) {
        const hay = `${log.actor} ${log.role} ${log.action} ${log.target} ${log.entityType || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [entityFilter, logs, query, severity]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const handleExportCsv = () => {
    const header = 'ID,Actor,Role,EntityType,Action,Target,Severity,Timestamp\n';
    const rows = filtered
      .map((l) =>
        [l.id, l.actor, l.role, l.entityType || '', l.action, l.target, l.severity, l.timestamp]
          .map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`)
          .join(',')
      )
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `campusconnect-audit-logs-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    showToast({
      title: 'Audit logs exported',
      message: `Exported ${filtered.length} log entries as CSV.`,
      type: 'success',
    });
  };

  const columns = [
    {
      key: 'actor',
      header: 'Actor',
      render: (row) => (
        <div>
          <p className="font-semibold text-[#0F172A]">{row.actor}</p>
          <p className="text-xs text-[#64748B]">{row.role}</p>
        </div>
      ),
    },
    {
      key: 'entityType',
      header: 'Category',
      render: (row) => (
        <span className="rounded-lg bg-slate-100 px-2 py-0.5 text-xs font-medium text-[#0F172A]">
          {row.entityType || 'System'}
        </span>
      ),
    },
    { key: 'action', header: 'Action' },
    {
      key: 'target',
      header: 'Target',
      render: (row) => (
        <code className="rounded bg-slate-100 px-2 py-0.5 text-xs text-[#0F172A]">
          {row.target}
        </code>
      ),
    },
    {
      key: 'severity',
      header: 'Severity',
      render: (row) => <StatusBadge status={row.severity} />,
    },
    {
      key: 'timestamp',
      header: 'Time',
      align: 'right',
      render: (row) => (
        <span className="text-xs text-[#64748B]">{formatRelativeTime(row.timestamp)}</span>
      ),
    },
  ];

  return (
    <AppLayout
      title="Activity Logs"
      subtitle="Immutable audit trail of AI events, claims, handovers, moderation, and user actions"
      variant="admin"
    >
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <SearchBar
          value={query}
          onChange={(v) => {
            setQuery(v);
            setPage(1);
          }}
          placeholder="Search logs by actor, action, or target..."
          className="w-full lg:max-w-md"
        />

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={entityFilter}
            onChange={(e) => {
              setEntityFilter(e.target.value);
              setPage(1);
            }}
            className="cc-input w-auto py-2 text-xs font-medium"
            aria-label="Filter by entity type"
          >
            <option value="all">All Categories</option>
            <option value="User">User</option>
            <option value="Auth">Auth</option>
            <option value="Report">Report</option>
            <option value="Match">Match</option>
            <option value="Claim">Claim</option>
            <option value="Comment">Comment</option>
          </select>

          <select
            value={severity}
            onChange={(e) => {
              setSeverity(e.target.value);
              setPage(1);
            }}
            className="cc-input w-auto py-2 text-xs font-medium"
            aria-label="Filter by severity"
          >
            <option value="all">All Severities</option>
            <option value="Info">Info</option>
            <option value="Success">Success</option>
            <option value="Warning">Warning</option>
            <option value="Critical">Critical</option>
          </select>

          <button type="button" onClick={handleExportCsv} className="cc-btn-secondary py-2 text-xs">
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      <DataTable columns={columns} data={paginated} />

      <Pagination
        currentPage={safePage}
        totalPages={totalPages}
        totalItems={filtered.length}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
      />
    </AppLayout>
  );
}
