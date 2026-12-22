import React, { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertCircle, LayoutGrid, List, Plus, RefreshCw } from 'lucide-react';
import { AppLayout } from '../components/AppLayout';
import { SearchBar } from '../components/SearchBar';
import { FilterPanel } from '../components/FilterPanel';
import { ReportCard } from '../components/ReportCard';
import { DataTable } from '../components/DataTable';
import { Pagination } from '../components/Pagination';
import { LoadingSkeleton } from '../components/LoadingSkeleton';
import { EmptyState } from '../components/EmptyState';
import { StatusBadge } from '../components/StatusBadge';
import { useAppData } from '../hooks/useAppData';
import { useDebounce } from '../hooks/useDebounce';
import { reportsService, USE_MOCK_DATA } from '../services/campusService';
import { formatDate, formatTime } from '../utils/formatters';

const PAGE_SIZE = 6;

export function BrowseItemsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { reports: fallbackReports } = useAppData();

  const [query, setQuery] = useState('');
  const debouncedQuery = useDebounce(query, 250);
  const [viewMode, setViewMode] = useState('grid');
  const [sortBy, setSortBy] = useState('newest');
  const [page, setPage] = useState(1);

  const [filters, setFilters] = useState({
    type: searchParams.get('type') || 'all',
    category: 'all',
    location: 'all',
    status: 'all',
    date: '',
  });

  const [items, setItems] = useState([]);
  const [totalItems, setTotalItems] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchFromBackend = useCallback(async () => {
    if (USE_MOCK_DATA) {
      const q = debouncedQuery.trim().toLowerCase();
      const list = fallbackReports.filter((r) => {
        if (filters.type !== 'all' && r.type !== filters.type) return false;
        if (filters.category !== 'all' && r.category !== filters.category) return false;
        if (filters.location !== 'all' && r.location !== filters.location) return false;
        if (filters.status !== 'all' && r.status !== filters.status) return false;
        if (filters.date && r.date !== filters.date) return false;
        if (q) {
          const hay = `${r.itemName} ${r.description} ${r.location} ${r.category}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
      setTotalItems(list.length);
      setTotalPages(Math.max(1, Math.ceil(list.length / PAGE_SIZE)));
      setItems(list.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE));
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const res = await reportsService.searchReports({
        q: debouncedQuery.trim() || undefined,
        type: filters.type !== 'all' ? filters.type : undefined,
        category: filters.category !== 'all' ? filters.category : undefined,
        location: filters.location !== 'all' ? filters.location : undefined,
        status: filters.status !== 'all' ? filters.status : undefined,
        date: filters.date || undefined,
        sort: sortBy,
        page,
        limit: PAGE_SIZE,
      });
      setItems(res.reports);
      setTotalItems(res.total);
      setTotalPages(res.totalPages);
    } catch (err) {
      setError(err.message || 'Unable to fetch campus items.');
    } finally {
      setLoading(false);
    }
  }, [debouncedQuery, fallbackReports, filters, page, sortBy]);

  useEffect(() => {
    fetchFromBackend();
  }, [fetchFromBackend]);

  const handleFilterChange = (nextFilters) => {
    setFilters(nextFilters);
    setPage(1);
    if (nextFilters.type !== 'all') {
      setSearchParams({ type: nextFilters.type });
    } else {
      setSearchParams({});
    }
  };

  const resetAll = () => {
    setQuery('');
    setSortBy('newest');
    handleFilterChange({
      type: 'all',
      category: 'all',
      location: 'all',
      status: 'all',
      date: '',
    });
  };

  const tableColumns = [
    {
      key: 'itemName',
      header: 'Item',
      render: (row) => (
        <div className="flex items-center gap-3">
          <img
            src={row.imageUrl}
            alt={row.itemName}
            className="h-10 w-12 rounded-lg border border-[#E2E8F0] object-cover shrink-0"
          />
          <div className="min-w-0">
            <Link
              to={`/items/${row.id}`}
              className="font-semibold text-[#0F172A] hover:text-[#4F46E5] block truncate"
            >
              {row.itemName}
            </Link>
            <span className="text-xs text-[#64748B]">{row.category}</span>
          </div>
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
    { key: 'location', header: 'Location' },
    {
      key: 'date',
      header: 'Date & Time',
      render: (row) => (
        <span className="text-xs text-[#64748B]">
          {formatDate(row.date)} · {formatTime(row.time)}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: 'actions',
      header: '',
      align: 'right',
      render: (row) => (
        <Link
          to={`/items/${row.id}`}
          className="text-xs font-semibold text-[#4F46E5] hover:text-[#4338CA]"
        >
          View
        </Link>
      ),
    },
  ];

  return (
    <AppLayout
      title="Browse Campus Items"
      subtitle="Search active lost and found reports across all campus zones"
      variant="user"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <SearchBar
          value={query}
          onChange={(val) => {
            setQuery(val);
            setPage(1);
          }}
          placeholder="Search by item name, brand, or description..."
          className="w-full sm:max-w-md"
        />

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={sortBy}
            onChange={(e) => {
              setSortBy(e.target.value);
              setPage(1);
            }}
            className="cc-input w-auto py-2 text-xs font-medium"
            aria-label="Sort items"
          >
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="views">Most viewed</option>
          </select>

          <div className="inline-flex rounded-xl border border-[#E2E8F0] bg-white p-1">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`rounded-lg p-1.5 transition-colors ${
                viewMode === 'grid'
                  ? 'bg-[#EEF2FF] text-[#4F46E5]'
                  : 'text-[#64748B] hover:text-[#0F172A]'
              }`}
              aria-label="Grid view"
            >
              <LayoutGrid className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`rounded-lg p-1.5 transition-colors ${
                viewMode === 'list'
                  ? 'bg-[#EEF2FF] text-[#4F46E5]'
                  : 'text-[#64748B] hover:text-[#0F172A]'
              }`}
              aria-label="List view"
            >
              <List className="h-4 w-4" />
            </button>
          </div>

          <Link to="/report-lost" className="cc-btn-primary py-2 text-xs">
            <Plus className="h-3.5 w-3.5" />
            Report Item
          </Link>
        </div>
      </div>

      <FilterPanel filters={filters} onChange={handleFilterChange} onReset={resetAll} />

      {error && (
        <div className="cc-card flex flex-wrap items-center justify-between gap-3 border-red-200 bg-red-50 px-5 py-4">
          <div className="flex items-center gap-2.5 text-sm font-medium text-[#DC2626]">
            <AlertCircle className="h-4 w-4" />
            {error}
          </div>
          <button
            type="button"
            onClick={fetchFromBackend}
            className="cc-btn-secondary py-1.5 text-xs"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </button>
        </div>
      )}

      <div className="flex items-center justify-between text-xs text-[#64748B]">
        <span>
          Found <strong className="text-[#0F172A]">{totalItems}</strong> matching reports
        </span>
      </div>

      {loading ? (
        <LoadingSkeleton variant={viewMode === 'list' ? 'table' : 'cards'} count={6} />
      ) : items.length === 0 ? (
        <EmptyState
          title="No matching items found"
          description="Try broadening your search keywords or resetting active filters."
          actionLabel="Reset Filters"
          onAction={resetAll}
        />
      ) : viewMode === 'list' ? (
        <DataTable columns={tableColumns} data={items} />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {items.map((report) => (
            <ReportCard key={report.id} report={report} />
          ))}
        </div>
      )}

      <Pagination
        currentPage={page}
        totalPages={totalPages}
        totalItems={totalItems}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
      />
    </AppLayout>
  );
}
