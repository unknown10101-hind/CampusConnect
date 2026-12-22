import React from 'react';

const STATUS_STYLES = {
  // Report types
  lost: 'bg-red-50 text-[#DC2626] border-red-200',
  found: 'bg-emerald-50 text-[#16A34A] border-emerald-200',

  // Report & Claim statuses
  open: 'bg-indigo-50 text-[#4F46E5] border-indigo-200',
  matched: 'bg-purple-50 text-[#7C3AED] border-purple-200',
  'claim pending': 'bg-amber-50 text-amber-700 border-amber-200',
  pending: 'bg-amber-50 text-amber-700 border-amber-200',
  'under review': 'bg-indigo-50 text-[#4F46E5] border-indigo-200',
  'more info requested': 'bg-amber-50 text-amber-700 border-amber-200',
  'pending review': 'bg-amber-50 text-amber-700 border-amber-200',
  suggested: 'bg-indigo-50 text-[#4F46E5] border-indigo-200',
  relevant: 'bg-emerald-50 text-[#16A34A] border-emerald-200',
  irrelevant: 'bg-red-50 text-[#DC2626] border-red-200',
  queued: 'bg-amber-50 text-amber-700 border-amber-200',
  failed: 'bg-red-50 text-[#DC2626] border-red-200',
  recovered: 'bg-emerald-50 text-[#16A34A] border-emerald-200',
  approved: 'bg-emerald-50 text-[#16A34A] border-emerald-200',
  completed: 'bg-emerald-50 text-[#16A34A] border-emerald-200',
  confirmed: 'bg-emerald-50 text-[#16A34A] border-emerald-200',
  verified: 'bg-emerald-50 text-[#16A34A] border-emerald-200',
  active: 'bg-emerald-50 text-[#16A34A] border-emerald-200',
  success: 'bg-emerald-50 text-[#16A34A] border-emerald-200',
  rejected: 'bg-red-50 text-[#DC2626] border-red-200',
  dismissed: 'bg-slate-100 text-[#64748B] border-slate-200',
  closed: 'bg-slate-100 text-[#64748B] border-slate-200',
  suspended: 'bg-red-50 text-[#DC2626] border-red-200',
  deactivated: 'bg-slate-200 text-[#64748B] border-slate-300',
  flagged: 'bg-red-50 text-[#DC2626] border-red-200',
  critical: 'bg-red-50 text-[#DC2626] border-red-200',
  warning: 'bg-amber-50 text-amber-700 border-amber-200',
  info: 'bg-slate-100 text-[#64748B] border-slate-200',
  admin: 'bg-purple-50 text-[#7C3AED] border-purple-200',
  student: 'bg-slate-100 text-[#0F172A] border-slate-200',
};

export function StatusBadge({ status, label, size = 'sm' }) {
  const key = String(status || '').toLowerCase();
  const style = STATUS_STYLES[key] || 'bg-slate-100 text-[#64748B] border-slate-200';
  const padding = size === 'xs' ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-0.5 text-xs';

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border font-medium capitalize leading-5 ${padding} ${style}`}
    >
      {label || status}
    </span>
  );
}
