import React from 'react';

export function LoadingSkeleton({ variant = 'cards', count = 4 }) {
  if (variant === 'stats') {
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: count }).map((_, idx) => (
          <div key={idx} className="cc-card p-5 animate-pulse">
            <div className="flex items-start justify-between">
              <div className="space-y-2.5 flex-1">
                <div className="h-3 w-24 rounded bg-slate-200" />
                <div className="h-7 w-16 rounded bg-slate-200" />
              </div>
              <div className="h-10 w-10 rounded-xl bg-slate-200" />
            </div>
            <div className="mt-4 h-3 w-32 rounded bg-slate-100" />
          </div>
        ))}
      </div>
    );
  }

  if (variant === 'table') {
    return (
      <div className="cc-card overflow-hidden animate-pulse">
        <div className="border-b border-[#E2E8F0] px-5 py-4">
          <div className="h-4 w-48 rounded bg-slate-200" />
        </div>
        <div className="divide-y divide-[#E2E8F0]">
          {Array.from({ length: count }).map((_, idx) => (
            <div key={idx} className="flex items-center justify-between gap-4 px-5 py-4">
              <div className="h-4 w-1/4 rounded bg-slate-200" />
              <div className="h-4 w-1/5 rounded bg-slate-100" />
              <div className="h-4 w-1/6 rounded bg-slate-100" />
              <div className="h-6 w-20 rounded-full bg-slate-200" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="cc-card overflow-hidden animate-pulse">
          <div className="h-40 bg-slate-200" />
          <div className="p-4 space-y-3">
            <div className="flex justify-between">
              <div className="h-4 w-2/3 rounded bg-slate-200" />
              <div className="h-5 w-16 rounded-full bg-slate-200" />
            </div>
            <div className="h-3 w-full rounded bg-slate-100" />
            <div className="h-3 w-4/5 rounded bg-slate-100" />
          </div>
        </div>
      ))}
    </div>
  );
}
