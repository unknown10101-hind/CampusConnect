import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, CheckCheck, CheckCircle2, MessageSquare, ShieldCheck, Sparkles } from 'lucide-react';
import { AppLayout } from '../components/AppLayout';
import { EmptyState } from '../components/EmptyState';
import { useAppData } from '../hooks/useAppData';
import { useToast } from '../hooks/useToast';
import { formatRelativeTime } from '../utils/formatters';

const TYPE_ICON = {
  match: { icon: Sparkles, bg: 'bg-purple-50 text-[#7C3AED]' },
  claim: { icon: ShieldCheck, bg: 'bg-indigo-50 text-[#4F46E5]' },
  comment: { icon: MessageSquare, bg: 'bg-amber-50 text-[#F59E0B]' },
  success: { icon: CheckCircle2, bg: 'bg-emerald-50 text-[#16A34A]' },
};

export function NotificationsPage() {
  const { notifications, markNotificationRead, markAllNotificationsRead } = useAppData();
  const { showToast } = useToast();
  const [filter, setFilter] = useState('all');

  const unreadCount = notifications.filter((n) => !n.read).length;
  const visible =
    filter === 'unread' ? notifications.filter((n) => !n.read) : notifications;

  return (
    <AppLayout
      title="Notifications"
      subtitle="Real-time AI match alerts, claim updates, and campus replies"
      variant="user"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-[#E2E8F0] bg-white p-1">
          <button
            type="button"
            onClick={() => setFilter('all')}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              filter === 'all' ? 'bg-[#4F46E5] text-white' : 'text-[#64748B] hover:text-[#0F172A]'
            }`}
          >
            All ({notifications.length})
          </button>
          <button
            type="button"
            onClick={() => setFilter('unread')}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              filter === 'unread'
                ? 'bg-[#4F46E5] text-white'
                : 'text-[#64748B] hover:text-[#0F172A]'
            }`}
          >
            Unread ({unreadCount})
          </button>
        </div>

        {unreadCount > 0 && (
          <button
            type="button"
            onClick={() => {
              markAllNotificationsRead();
              showToast({
                title: 'All caught up',
                message: 'All notifications marked as read.',
                type: 'success',
              });
            }}
            className="cc-btn-secondary py-2 text-xs"
          >
            <CheckCheck className="h-3.5 w-3.5 text-[#4F46E5]" />
            Mark All Read
          </button>
        )}
      </div>

      {visible.length === 0 ? (
        <EmptyState
          icon={Bell}
          title={filter === 'unread' ? 'No unread notifications' : 'No notifications yet'}
          description="When CampusConnect AI finds a match or an admin reviews your claim, updates appear here."
        />
      ) : (
        <div className="cc-card divide-y divide-[#E2E8F0] overflow-hidden">
          {visible.map((item) => {
            const meta = TYPE_ICON[item.type] || TYPE_ICON.match;
            const Icon = meta.icon;
            return (
              <div
                key={item.id}
                className={`flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between ${
                  item.read ? 'bg-white' : 'bg-indigo-50/35'
                }`}
              >
                <div className="flex items-start gap-3.5">
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${meta.bg}`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-semibold text-[#0F172A]">{item.title}</p>
                      {!item.read && (
                        <span className="rounded-full bg-[#4F46E5] px-2 py-0.5 text-[10px] font-semibold text-white">
                          New
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-[#64748B]">{item.message}</p>
                    <p className="mt-1.5 text-[11px] text-slate-400">
                      {formatRelativeTime(item.createdAt)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 pl-13 sm:pl-0">
                  {!item.read && (
                    <button
                      type="button"
                      onClick={() => markNotificationRead(item.id)}
                      className="rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-medium text-[#64748B] hover:text-[#0F172A]"
                    >
                      Mark read
                    </button>
                  )}
                  {item.link && (
                    <Link
                      to={item.link}
                      onClick={() => markNotificationRead(item.id)}
                      className="cc-btn-primary py-1.5 px-3 text-xs"
                    >
                      {item.type === 'match' ? 'View Match' : 'Open'}
                    </Link>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </AppLayout>
  );
}
