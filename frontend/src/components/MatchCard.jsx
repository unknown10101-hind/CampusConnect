import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeftRight,
  CheckCircle2,
  EyeOff,
  Sparkles,
  ThumbsDown,
  XCircle,
} from 'lucide-react';
import { StatusBadge } from './StatusBadge';
import { getConfidenceBadgeStyle } from '../utils/formatters';

function formatPct(val) {
  if (val === null || val === undefined) return 'Skipped';
  return `${Math.round(Number(val) * 100)}%`;
}

export function MatchCard({
  match,
  lostReport,
  foundReport,
  onMarkRelevant,
  onMarkIrrelevant,
  onConfirm,
  onDismiss,
  showAdminActions = false,
}) {
  const lost = match.lostReport || lostReport;
  const found = match.foundReport || foundReport;
  if (!lost || !found) return null;

  const score = match.finalRankingScore ?? match.confidence ?? 0;
  const isReviewed = ['Relevant', 'Irrelevant', 'Confirmed', 'Dismissed'].includes(match.status);

  return (
    <div className="cc-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3.5 border-b border-[#E2E8F0]">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-purple-50 text-[#7C3AED]">
            <Sparkles className="h-4 w-4" />
          </span>
          <span
            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${getConfidenceBadgeStyle(
              score
            )}`}
          >
            {score}% Match Score
          </span>
          <StatusBadge status={match.status} />
        </div>
        <span className="text-xs text-[#64748B]">Match #{String(match.id).slice(-6)}</span>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-[1fr_auto_1fr] md:items-center">
        <Link
          to={`/items/${lost.id}`}
          className="flex items-center gap-3 rounded-xl border border-[#E2E8F0] bg-slate-50/70 p-3 hover:border-indigo-200 transition-colors min-w-0"
        >
          <img
            src={lost.imageUrl}
            alt={lost.itemName}
            className="h-14 w-14 shrink-0 rounded-lg border border-[#E2E8F0] object-cover bg-white"
          />
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-1.5">
              <StatusBadge status="lost" label="Lost" size="xs" />
              <StatusBadge status={lost.aiProcessingStatus || 'Completed'} size="xs" />
            </div>
            <p className="mt-1.5 text-sm font-semibold text-[#0F172A] truncate">{lost.itemName}</p>
            <p className="mt-0.5 text-xs text-[#64748B] truncate">{lost.location}</p>
          </div>
        </Link>

        <div className="flex justify-center">
          <div className="flex h-8 w-8 items-center justify-center rounded-full border border-[#E2E8F0] bg-white text-[#4F46E5]">
            <ArrowLeftRight className="h-4 w-4" />
          </div>
        </div>

        <Link
          to={`/items/${found.id}`}
          className="flex items-center gap-3 rounded-xl border border-[#E2E8F0] bg-slate-50/70 p-3 hover:border-indigo-200 transition-colors min-w-0"
        >
          <img
            src={found.imageUrl}
            alt={found.itemName}
            className="h-14 w-14 shrink-0 rounded-lg border border-[#E2E8F0] object-cover bg-white"
          />
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-1.5">
              <StatusBadge status="found" label="Found" size="xs" />
              <StatusBadge status={found.aiProcessingStatus || 'Completed'} size="xs" />
            </div>
            <p className="mt-1.5 text-sm font-semibold text-[#0F172A] truncate">{found.itemName}</p>
            <p className="mt-0.5 text-xs text-[#64748B] truncate">{found.location}</p>
          </div>
        </Link>
      </div>

      {/* Detailed AI Signal Breakdown */}
      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <div className="rounded-xl border border-[#E2E8F0] bg-slate-50/60 px-3 py-2">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-[#64748B]">
            Description
          </p>
          <p className="mt-0.5 text-xs font-semibold text-[#0F172A]">
            {formatPct(match.descriptionSimilarity)}
          </p>
        </div>
        <div className="rounded-xl border border-[#E2E8F0] bg-slate-50/60 px-3 py-2">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-[#64748B]">
            CLIP Image
          </p>
          <p className="mt-0.5 text-xs font-semibold text-[#0F172A]">
            {match.imageSimilarity === null ? (
              <span className="inline-flex items-center gap-1 text-[#64748B] font-normal">
                <EyeOff className="h-3 w-3" />
                Skipped
              </span>
            ) : (
              formatPct(match.imageSimilarity)
            )}
          </p>
        </div>
        <div className="rounded-xl border border-[#E2E8F0] bg-slate-50/60 px-3 py-2">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-[#64748B]">
            Location (50%)
          </p>
          <p className="mt-0.5 text-xs font-semibold text-[#0F172A]">
            {formatPct(match.locationCompatibility)}
          </p>
        </div>
        <div className="rounded-xl border border-[#E2E8F0] bg-slate-50/60 px-3 py-2">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-[#64748B]">
            Date/Time (50%)
          </p>
          <p className="mt-0.5 text-xs font-semibold text-[#0F172A]">
            {formatPct(match.dateTimeCompatibility)}
          </p>
        </div>
      </div>

      {match.reasons?.length > 0 && (
        <ul className="mt-3.5 space-y-1">
          {match.reasons.map((reason, index) => (
            <li key={index} className="flex items-center gap-2 text-xs text-[#64748B]">
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#7C3AED]" />
              {reason}
            </li>
          ))}
        </ul>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E8F0] pt-3">
        <div className="flex items-center gap-3">
          <Link
            to={`/items/${found.id}`}
            className="text-xs font-semibold text-[#4F46E5] hover:text-[#4338CA]"
          >
            Inspect Found Item
          </Link>
          <Link
            to={`/items/${lost.id}`}
            className="text-xs font-medium text-[#64748B] hover:text-[#0F172A]"
          >
            Inspect Lost Item
          </Link>
        </div>

        {showAdminActions && !isReviewed && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onDismiss?.(match.id)}
              className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] px-2.5 py-1.5 text-xs font-medium text-[#64748B] hover:bg-slate-50 hover:text-[#0F172A]"
            >
              <XCircle className="h-3.5 w-3.5" />
              Dismiss
            </button>
            <button
              type="button"
              onClick={() => (onMarkIrrelevant ? onMarkIrrelevant(match.id) : onDismiss?.(match.id))}
              className="inline-flex items-center gap-1 rounded-lg bg-red-50 px-2.5 py-1.5 text-xs font-medium text-[#DC2626] hover:bg-red-100"
            >
              <ThumbsDown className="h-3.5 w-3.5" />
              Mark Irrelevant
            </button>
            <button
              type="button"
              onClick={() => (onMarkRelevant ? onMarkRelevant(match.id) : onConfirm?.(match.id))}
              className="inline-flex items-center gap-1 rounded-lg bg-[#4F46E5] px-2.5 py-1.5 text-xs font-medium text-white hover:bg-[#4338CA]"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Mark Relevant
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
