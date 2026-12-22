import React from 'react';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { useToast } from '../hooks/useToast';

const TOAST_STYLES = {
  success: {
    icon: CheckCircle2,
    border: 'border-emerald-200',
    iconColor: 'text-[#16A34A]',
  },
  error: {
    icon: XCircle,
    border: 'border-red-200',
    iconColor: 'text-[#DC2626]',
  },
  warning: {
    icon: AlertTriangle,
    border: 'border-amber-200',
    iconColor: 'text-[#F59E0B]',
  },
  info: {
    icon: Info,
    border: 'border-indigo-200',
    iconColor: 'text-[#4F46E5]',
  },
};

export function Toast({ toast, onDismiss }) {
  const cfg = TOAST_STYLES[toast.type] || TOAST_STYLES.info;
  const Icon = cfg.icon;

  return (
    <div
      role="status"
      className={`pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-2xl border bg-white p-4 shadow-card-hover ${cfg.border}`}
    >
      <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${cfg.iconColor}`} />
      <div className="min-w-0 flex-1">
        {toast.title && <p className="text-sm font-semibold text-[#0F172A]">{toast.title}</p>}
        {toast.message && <p className="mt-0.5 text-xs text-[#64748B] leading-relaxed">{toast.message}</p>}
      </div>
      <button
        type="button"
        onClick={() => onDismiss(toast.id)}
        className="rounded-lg p-1 text-[#64748B] hover:bg-slate-100 hover:text-[#0F172A]"
        aria-label="Close notification"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}

export function ToastContainer() {
  const { toasts, removeToast } = useToast();

  if (toasts.length === 0) return null;

  return (
    <div className="pointer-events-none fixed bottom-5 right-5 z-50 flex flex-col gap-2.5">
      {toasts.map((toast) => (
        <Toast key={toast.id} toast={toast} onDismiss={removeToast} />
      ))}
    </div>
  );
}
