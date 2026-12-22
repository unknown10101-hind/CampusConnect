import React from 'react';
import { Link } from 'react-router-dom';
import { Calendar, Clock, MapPin, Tag, ArrowUpRight } from 'lucide-react';
import { StatusBadge } from './StatusBadge';
import { formatDate, formatTime } from '../utils/formatters';

export function ReportCard({ report, actionLabel = 'View Details', onAction }) {
  return (
    <article className="cc-card-hover flex flex-col overflow-hidden">
      <div className="relative h-40 w-full overflow-hidden bg-slate-100 border-b border-[#E2E8F0]">
        <img
          src={report.imageUrl}
          alt={report.itemName}
          className="h-full w-full object-cover"
          loading="lazy"
        />
        <div className="absolute left-3 top-3 flex items-center gap-1.5">
          <StatusBadge status={report.type} label={report.type === 'lost' ? 'Lost' : 'Found'} />
        </div>
        <div className="absolute right-3 top-3">
          <StatusBadge status={report.status} />
        </div>
      </div>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-2">
          <h3 className="text-sm font-semibold text-[#0F172A] line-clamp-1">{report.itemName}</h3>
        </div>

        <p className="mt-1.5 text-xs leading-relaxed text-[#64748B] line-clamp-2">
          {report.description}
        </p>

        <div className="mt-3.5 space-y-1.5 text-xs text-[#64748B]">
          <div className="flex items-center gap-1.5">
            <Tag className="h-3.5 w-3.5 shrink-0 text-[#4F46E5]" />
            <span className="truncate">{report.category}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-[#64748B]" />
            <span className="truncate">{report.location}</span>
          </div>
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <Calendar className="h-3.5 w-3.5 shrink-0 text-[#64748B]" />
              {formatDate(report.date)}
            </span>
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3.5 w-3.5 shrink-0 text-[#64748B]" />
              {formatTime(report.time)}
            </span>
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between border-t border-[#E2E8F0] pt-3">
          <span className="text-[11px] text-[#64748B] truncate">By {report.reporterName}</span>
          {onAction ? (
            <button
              type="button"
              onClick={() => onAction(report)}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#4F46E5] hover:text-[#4338CA]"
            >
              {actionLabel}
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          ) : (
            <Link
              to={`/items/${report.id}`}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#4F46E5] hover:text-[#4338CA]"
            >
              {actionLabel}
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>
      </div>
    </article>
  );
}
