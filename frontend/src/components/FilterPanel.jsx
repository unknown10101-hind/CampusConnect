import React from 'react';
import { Filter, RotateCcw } from 'lucide-react';
import { CAMPUS_LOCATIONS, ITEM_CATEGORIES, REPORT_STATUSES } from '../utils/constants';

export function FilterPanel({
  filters,
  onChange,
  onReset,
  showTypeFilter = true,
  showStatusFilter = true,
  showLocationFilter = true,
}) {
  const update = (key, value) => onChange({ ...filters, [key]: value });

  const hasActiveFilters =
    (filters.type && filters.type !== 'all') ||
    (filters.category && filters.category !== 'all') ||
    (filters.location && filters.location !== 'all') ||
    (filters.status && filters.status !== 'all') ||
    Boolean(filters.date);

  return (
    <div className="cc-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#64748B]">
          <Filter className="h-3.5 w-3.5 text-[#4F46E5]" />
          Filters
        </div>
        {hasActiveFilters && (
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1 text-xs font-medium text-[#4F46E5] hover:text-[#4338CA]"
          >
            <RotateCcw className="h-3 w-3" />
            Reset all
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {showTypeFilter && (
          <div>
            <label className="cc-label">Report Type</label>
            <select
              value={filters.type || 'all'}
              onChange={(e) => update('type', e.target.value)}
              className="cc-input py-2"
            >
              <option value="all">All Types</option>
              <option value="lost">Lost Items</option>
              <option value="found">Found Items</option>
            </select>
          </div>
        )}

        <div>
          <label className="cc-label">Category</label>
          <select
            value={filters.category || 'all'}
            onChange={(e) => update('category', e.target.value)}
            className="cc-input py-2"
          >
            <option value="all">All Categories</option>
            {ITEM_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        {showLocationFilter && (
          <div>
            <label className="cc-label">Campus Location</label>
            <select
              value={filters.location || 'all'}
              onChange={(e) => update('location', e.target.value)}
              className="cc-input py-2"
            >
              <option value="all">All Locations</option>
              {CAMPUS_LOCATIONS.map((loc) => (
                <option key={loc} value={loc}>
                  {loc}
                </option>
              ))}
            </select>
          </div>
        )}

        {showStatusFilter && (
          <div>
            <label className="cc-label">Status</label>
            <select
              value={filters.status || 'all'}
              onChange={(e) => update('status', e.target.value)}
              className="cc-input py-2"
            >
              <option value="all">All Statuses</option>
              {REPORT_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>
        )}

        <div>
          <label className="cc-label">Date</label>
          <input
            type="date"
            value={filters.date || ''}
            onChange={(e) => update('date', e.target.value)}
            className="cc-input py-2"
          />
        </div>
      </div>
    </div>
  );
}
