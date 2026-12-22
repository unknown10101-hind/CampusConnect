import React from 'react';
import { ArrowDownRight, ArrowUpRight } from 'lucide-react';

const TONE_MAP = {
  indigo: 'bg-indigo-50 text-[#4F46E5]',
  purple: 'bg-purple-50 text-[#7C3AED]',
  success: 'bg-emerald-50 text-[#16A34A]',
  warning: 'bg-amber-50 text-[#F59E0B]',
  danger: 'bg-red-50 text-[#DC2626]',
  slate: 'bg-slate-100 text-[#64748B]',
};

export function StatCard({
  title,
  value,
  subtitle,
  icon: Icon,
  tone = 'indigo',
  trend,
  trendDirection = 'up',
  onClick,
}) {
  const Wrapper = onClick ? 'button' : 'div';
  const iconTone = TONE_MAP[tone] || TONE_MAP.indigo;

  return (
    <Wrapper
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={`cc-card p-5 text-left w-full ${
        onClick ? 'hover:border-indigo-200 hover:shadow-card-hover transition-all cursor-pointer' : ''
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-[#64748B]">{title}</p>
          <p className="mt-2 text-2xl font-semibold tracking-tight text-[#0F172A]">{value}</p>
        </div>
        {Icon && (
          <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${iconTone}`}>
            <Icon className="h-5 w-5" />
          </div>
        )}
      </div>

      {(subtitle || trend) && (
        <div className="mt-3 flex items-center justify-between gap-2 text-xs">
          {trend ? (
            <span
              className={`inline-flex items-center gap-0.5 font-medium ${
                trendDirection === 'down' ? 'text-[#DC2626]' : 'text-[#16A34A]'
              }`}
            >
              {trendDirection === 'down' ? (
                <ArrowDownRight className="h-3.5 w-3.5" />
              ) : (
                <ArrowUpRight className="h-3.5 w-3.5" />
              )}
              {trend}
            </span>
          ) : (
            <span />
          )}
          {subtitle && <span className="text-[#64748B] truncate">{subtitle}</span>}
        </div>
      )}
    </Wrapper>
  );
}
