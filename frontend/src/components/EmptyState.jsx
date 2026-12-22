import React from 'react';
import { Inbox } from 'lucide-react';

export function EmptyState({
  icon: Icon = Inbox,
  title = 'Nothing here yet',
  description = 'Try adjusting your filters or creating a new entry.',
  actionLabel,
  onAction,
}) {
  return (
    <div className="cc-card flex flex-col items-center justify-center px-6 py-12 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-[#64748B]">
        <Icon className="h-6 w-6" />
      </div>
      <h3 className="mt-4 text-base font-semibold text-[#0F172A]">{title}</h3>
      <p className="mt-1.5 max-w-sm text-sm text-[#64748B]">{description}</p>
      {actionLabel && onAction && (
        <button type="button" onClick={onAction} className="cc-btn-primary mt-5">
          {actionLabel}
        </button>
      )}
    </div>
  );
}
