import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, Flag, MessageSquareWarning, Trash2 } from 'lucide-react';
import { AppLayout } from '../../components/AppLayout';
import { StatusBadge } from '../../components/StatusBadge';
import { EmptyState } from '../../components/EmptyState';
import { SearchBar } from '../../components/SearchBar';
import { Modal } from '../../components/Modal';
import { useAppData } from '../../hooks/useAppData';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';
import { formatRelativeTime } from '../../utils/formatters';

export function ModerationPage() {
  const { comments, reports, moderateComment, updateReportStatus, deleteReport } = useAppData();
  const { user } = useAuth();
  const { showToast } = useToast();

  const [filter, setFilter] = useState('flagged');
  const [query, setQuery] = useState('');
  const [removeTarget, setRemoveTarget] = useState(null);

  const flaggedCommentsCount = comments.filter((c) => c.flagged).length;
  const flaggedReports = reports.filter((r) => r.status === 'Flagged');

  const filteredComments = useMemo(() => {
    const q = query.trim().toLowerCase();
    return comments.filter((c) => {
      if (filter === 'flagged' && !c.flagged) return false;
      if (filter === 'approved' && c.flagged) return false;
      if (q) {
        const hay = `${c.authorName} ${c.itemName} ${c.content}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [comments, filter, query]);

  return (
    <AppLayout
      title="Comments & Moderation"
      subtitle="Review reported comments and flagged reports to keep campus threads safe"
      variant="admin"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex flex-wrap rounded-xl border border-[#E2E8F0] bg-white p-1">
          <button
            type="button"
            onClick={() => setFilter('flagged')}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              filter === 'flagged'
                ? 'bg-[#DC2626] text-white'
                : 'text-[#64748B] hover:text-[#0F172A]'
            }`}
          >
            Flagged Comments ({flaggedCommentsCount})
          </button>
          <button
            type="button"
            onClick={() => setFilter('reports')}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              filter === 'reports'
                ? 'bg-[#DC2626] text-white'
                : 'text-[#64748B] hover:text-[#0F172A]'
            }`}
          >
            Flagged Reports ({flaggedReports.length})
          </button>
          <button
            type="button"
            onClick={() => setFilter('all')}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              filter === 'all' ? 'bg-[#4F46E5] text-white' : 'text-[#64748B] hover:text-[#0F172A]'
            }`}
          >
            All Comments ({comments.length})
          </button>
          <button
            type="button"
            onClick={() => setFilter('approved')}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              filter === 'approved'
                ? 'bg-[#4F46E5] text-white'
                : 'text-[#64748B] hover:text-[#0F172A]'
            }`}
          >
            Approved
          </button>
        </div>

        <SearchBar
          value={query}
          onChange={setQuery}
          placeholder="Search comments by author or content..."
          className="w-full sm:max-w-xs"
        />
      </div>

      {filter === 'reports' ? (
        flaggedReports.length === 0 ? (
          <EmptyState
            icon={MessageSquareWarning}
            title="No flagged item reports"
            description="All user-reported item posts have been reviewed."
          />
        ) : (
          <div className="space-y-3">
            {flaggedReports.map((rep) => (
              <div key={rep.id} className="cc-card border-red-200 bg-red-50/20 p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <Link
                        to={`/items/${rep.id}`}
                        className="text-sm font-semibold text-[#0F172A] hover:text-[#4F46E5]"
                      >
                        {rep.itemName}
                      </Link>
                      <StatusBadge status="Flagged" size="xs" />
                    </div>
                    <p className="mt-1 text-xs text-[#64748B]">
                      By {rep.reporterName} · {rep.location}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        await updateReportStatus(rep.id, 'Open', user?.name);
                        showToast({
                          title: 'Report restored',
                          message: `"${rep.itemName}" restored to Open.`,
                          type: 'success',
                        });
                      }}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-xs font-medium text-[#16A34A] hover:bg-emerald-100"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Restore
                    </button>
                    <button
                      type="button"
                      onClick={() => setRemoveTarget({ type: 'report', item: rep })}
                      className="inline-flex items-center gap-1 rounded-lg bg-red-50 px-2.5 py-1.5 text-xs font-medium text-[#DC2626] hover:bg-red-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Remove Report
                    </button>
                  </div>
                </div>
                <p className="mt-3 rounded-xl border border-[#E2E8F0] bg-white p-3.5 text-sm text-[#0F172A]">
                  {rep.description}
                </p>
              </div>
            ))}
          </div>
        )
      ) : filteredComments.length === 0 ? (
        <EmptyState
          icon={MessageSquareWarning}
          title="Moderation queue is clear"
          description="No comments match this moderation filter right now."
        />
      ) : (
        <div className="space-y-3">
          {filteredComments.map((cmt) => (
            <div
              key={cmt.id}
              className={`cc-card p-5 ${cmt.flagged ? 'border-red-200 bg-red-50/20' : ''}`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-[#0F172A]">{cmt.authorName}</span>
                    <StatusBadge status={cmt.status} size="xs" />
                    <span className="text-xs text-[#64748B]">
                      on{' '}
                      <Link
                        to={`/items/${cmt.reportId}`}
                        className="font-medium text-[#4F46E5] hover:underline"
                      >
                        {cmt.itemName}
                      </Link>
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-[#64748B]">
                    {formatRelativeTime(cmt.createdAt)}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {cmt.flagged ? (
                    <button
                      type="button"
                      onClick={async () => {
                        await moderateComment(cmt.id, 'approve', user?.name);
                        showToast({
                          title: 'Comment approved',
                          message: 'Flag cleared and comment published.',
                          type: 'success',
                        });
                      }}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-xs font-medium text-[#16A34A] hover:bg-emerald-100"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Approve
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={async () => {
                        await moderateComment(cmt.id, 'flag', user?.name);
                        showToast({
                          title: 'Comment flagged',
                          message: 'Moved to moderation review queue.',
                          type: 'warning',
                        });
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs font-medium text-[#64748B] hover:text-[#0F172A]"
                    >
                      <Flag className="h-3.5 w-3.5" />
                      Flag
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setRemoveTarget({ type: 'comment', item: cmt })}
                    className="inline-flex items-center gap-1 rounded-lg bg-red-50 px-2.5 py-1.5 text-xs font-medium text-[#DC2626] hover:bg-red-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Remove
                  </button>
                </div>
              </div>

              <p className="mt-3 rounded-xl border border-[#E2E8F0] bg-white p-3.5 text-sm text-[#0F172A]">
                {cmt.content}
              </p>

              {cmt.flagReason && (
                <div className="mt-2.5 flex items-center gap-1.5 text-xs font-medium text-[#DC2626]">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  {cmt.flagReason}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <Modal
        isOpen={Boolean(removeTarget)}
        onClose={() => setRemoveTarget(null)}
        title={removeTarget?.type === 'report' ? 'Remove Flagged Report' : 'Remove Comment'}
        subtitle="This moderation action will be recorded in Activity Logs."
        footer={
          <>
            <button
              type="button"
              onClick={() => setRemoveTarget(null)}
              className="cc-btn-secondary"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={async () => {
                if (removeTarget.type === 'report') {
                  await deleteReport(removeTarget.item.id, user?.name);
                  showToast({
                    title: 'Report removed',
                    message: 'Flagged report deleted permanently.',
                    type: 'warning',
                  });
                } else {
                  await moderateComment(removeTarget.item.id, 'delete', user?.name);
                  showToast({
                    title: 'Comment removed',
                    message: 'Comment deleted permanently.',
                    type: 'warning',
                  });
                }
                setRemoveTarget(null);
              }}
              className="cc-btn-danger"
            >
              Confirm Remove
            </button>
          </>
        }
      >
        <p className="text-sm text-[#0F172A]">
          Are you sure you want to permanently delete this{' '}
          {removeTarget?.type === 'report' ? 'flagged report' : 'comment'}?
        </p>
      </Modal>
    </AppLayout>
  );
}
