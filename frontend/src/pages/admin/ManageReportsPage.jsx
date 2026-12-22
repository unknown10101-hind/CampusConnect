import React, { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Archive, Eye, Trash2 } from 'lucide-react';
import { AppLayout } from '../../components/AppLayout';
import { SearchBar } from '../../components/SearchBar';
import { FilterPanel } from '../../components/FilterPanel';
import { DataTable } from '../../components/DataTable';
import { StatusBadge } from '../../components/StatusBadge';
import { Modal } from '../../components/Modal';
import { Pagination } from '../../components/Pagination';
import { useAppData } from '../../hooks/useAppData';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';
import { REPORT_STATUSES } from '../../utils/constants';
import { formatDate } from '../../utils/formatters';

const PAGE_SIZE = 7;

export function ManageReportsPage() {
  const [searchParams] = useSearchParams();
  const { reports, updateReportStatus, deleteReport } = useAppData();
  const { user } = useAuth();
  const { showToast } = useToast();

  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [closeTarget, setCloseTarget] = useState(null);
  const [filters, setFilters] = useState({
    type: searchParams.get('type') || 'all',
    category: 'all',
    location: 'all',
    status: 'all',
    date: '',
  });

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return reports.filter((r) => {
      if (filters.type !== 'all' && r.type !== filters.type) return false;
      if (filters.category !== 'all' && r.category !== filters.category) return false;
      if (filters.location !== 'all' && r.location !== filters.location) return false;
      if (filters.status !== 'all' && r.status !== filters.status) return false;
      if (filters.date && r.date !== filters.date) return false;
      if (q) {
        const hay = `${r.itemName} ${r.reporterName} ${r.location} ${r.id}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [filters, query, reports]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const columns = [
    {
      key: 'itemName',
      header: 'Report',
      render: (row) => (
        <div>
          <p className="font-semibold text-[#0F172A]">{row.itemName}</p>
          <p className="text-xs text-[#64748B]">
            {String(row.id).slice(-8)} · By {row.reporterName}
          </p>
        </div>
      ),
    },
    {
      key: 'type',
      header: 'Type',
      render: (row) => (
        <StatusBadge status={row.type} label={row.type === 'lost' ? 'Lost' : 'Found'} />
      ),
    },
    { key: 'category', header: 'Category' },
    {
      key: 'date',
      header: 'Date',
      render: (row) => <span className="text-xs text-[#64748B]">{formatDate(row.date)}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => (
        <select
          value={row.status}
          onChange={async (e) => {
            const next = e.target.value;
            await updateReportStatus(row.id, next, user?.name);
            showToast({
              title: 'Status updated',
              message: `"${row.itemName}" set to ${next}.`,
              type: 'success',
            });
          }}
          className="rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1 text-xs font-medium text-[#0F172A] focus:border-[#4F46E5] focus:outline-none"
        >
          {REPORT_STATUSES.map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (row) => (
        <div className="inline-flex items-center gap-1.5">
          <Link
            to={`/items/${row.id}`}
            className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] px-2.5 py-1 text-xs font-medium text-[#0F172A] hover:bg-slate-50"
          >
            <Eye className="h-3.5 w-3.5" />
            View
          </Link>
          {row.status !== 'Closed' && row.status !== 'Recovered' && (
            <button
              type="button"
              onClick={() => setCloseTarget(row)}
              className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] px-2.5 py-1 text-xs font-medium text-[#64748B] hover:bg-slate-100"
            >
              <Archive className="h-3.5 w-3.5" />
              Close
            </button>
          )}
          <button
            type="button"
            onClick={() => setDeleteTarget(row)}
            className="inline-flex items-center gap-1 rounded-lg bg-red-50 px-2.5 py-1 text-xs font-medium text-[#DC2626] hover:bg-red-100"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Remove
          </button>
        </div>
      ),
    },
  ];

  return (
    <AppLayout
      title="Manage Reports"
      subtitle="Review, update status, close, or remove campus lost and found submissions"
      variant="admin"
    >
      <SearchBar
        value={query}
        onChange={(v) => {
          setQuery(v);
          setPage(1);
        }}
        placeholder="Search reports by title, reporter, location, or report ID..."
        className="max-w-md"
      />

      <FilterPanel
        filters={filters}
        onChange={(next) => {
          setFilters(next);
          setPage(1);
        }}
        onReset={() => {
          setQuery('');
          setFilters({
            type: 'all',
            category: 'all',
            location: 'all',
            status: 'all',
            date: '',
          });
          setPage(1);
        }}
      />

      <DataTable columns={columns} data={paginated} />

      <Pagination
        currentPage={safePage}
        totalPages={totalPages}
        totalItems={filtered.length}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
      />

      <Modal
        isOpen={Boolean(closeTarget)}
        onClose={() => setCloseTarget(null)}
        title="Close Report"
        subtitle="Closes the report from active matching while keeping an audit record."
        footer={
          <>
            <button
              type="button"
              onClick={() => setCloseTarget(null)}
              className="cc-btn-secondary"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={async () => {
                await updateReportStatus(closeTarget.id, 'Closed', user?.name);
                showToast({
                  title: 'Report closed',
                  message: `"${closeTarget.itemName}" marked as Closed.`,
                  type: 'info',
                });
                setCloseTarget(null);
              }}
              className="cc-btn-primary"
            >
              Confirm Close
            </button>
          </>
        }
      >
        <p className="text-sm text-[#0F172A]">
          Close report <strong>{closeTarget?.itemName}</strong>?
        </p>
      </Modal>

      <Modal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Remove Inappropriate Report"
        subtitle="This action permanently removes the report and its match links."
        footer={
          <>
            <button
              type="button"
              onClick={() => setDeleteTarget(null)}
              className="cc-btn-secondary"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={async () => {
                await deleteReport(deleteTarget.id, user?.name);
                showToast({
                  title: 'Report removed',
                  message: `"${deleteTarget.itemName}" has been removed.`,
                  type: 'warning',
                });
                setDeleteTarget(null);
              }}
              className="cc-btn-danger"
            >
              Confirm Remove
            </button>
          </>
        }
      >
        <p className="text-sm text-[#0F172A]">
          Are you sure you want to permanently remove <strong>{deleteTarget?.itemName}</strong>?
        </p>
      </Modal>
    </AppLayout>
  );
}
