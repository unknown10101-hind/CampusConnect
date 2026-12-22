import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  AtSign,
  Calendar,
  CheckCircle2,
  Clock,
  Flag,
  ImagePlus,
  MapPin,
  MessageSquare,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles,
  Tag,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { AppLayout } from '../components/AppLayout';
import { StatusBadge } from '../components/StatusBadge';
import { MatchCard } from '../components/MatchCard';
import { Modal } from '../components/Modal';
import { EmptyState } from '../components/EmptyState';
import { LoadingSkeleton } from '../components/LoadingSkeleton';
import { useAppData } from '../hooks/useAppData';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { reportsService, USE_MOCK_DATA, userService } from '../services/campusService';
import { formatDate, formatRelativeTime, formatTime } from '../utils/formatters';

function renderCommentWithMentions(content) {
  const parts = String(content || '').split(/(@[a-zA-Z0-9_.-]+)/g);
  return parts.map((part, idx) =>
    part.startsWith('@') ? (
      <span
        key={idx}
        className="rounded bg-[#EEF2FF] px-1 py-0.5 font-medium text-[#4F46E5]"
      >
        {part}
      </span>
    ) : (
      <React.Fragment key={idx}>{part}</React.Fragment>
    )
  );
}

export function ItemDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, isAdmin } = useAuth();
  const { showToast } = useToast();
  const {
    reports,
    matches,
    claims,
    comments: globalComments,
    submitClaim,
    addComment,
    deleteComment,
    reportComment,
    flagReport,
    updateReportStatus,
  } = useAppData();

  const [detailData, setDetailData] = useState(null);
  const [detailLoading, setDetailLoading] = useState(!USE_MOCK_DATA);
  const [detailError, setDetailError] = useState(null);

  const [claimModalOpen, setClaimModalOpen] = useState(false);
  const [ownerNotes, setOwnerNotes] = useState('');
  const [identifyingDetails, setIdentifyingDetails] = useState('');
  const [proofFiles, setProofFiles] = useState([]);
  const [proofPreviews, setProofPreviews] = useState([]);
  const [claimError, setClaimError] = useState('');
  const [submittingClaim, setSubmittingClaim] = useState(false);

  const [commentText, setCommentText] = useState('');
  const [commentError, setCommentError] = useState('');
  const [mentionSuggestions, setMentionSuggestions] = useState([]);
  const [mentionQuery, setMentionQuery] = useState(null);

  const [flagModal, setFlagModal] = useState({ open: false, targetType: 'report', targetId: null });
  const [flagReason, setFlagReason] = useState('');
  const [flagSubmitting, setFlagSubmitting] = useState(false);

  const [deleteCommentTarget, setDeleteCommentTarget] = useState(null);

  const loadDetails = async () => {
    if (USE_MOCK_DATA || !id) {
      setDetailLoading(false);
      return;
    }
    setDetailLoading(true);
    setDetailError(null);
    try {
      const res = await reportsService.fetchReportDetails(id);
      setDetailData(res);
    } catch (err) {
      setDetailError(err.message || 'Unable to load item details.');
    } finally {
      setDetailLoading(false);
    }
  };

  useEffect(() => {
    loadDetails();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  useEffect(() => {
    if (mentionQuery === null || USE_MOCK_DATA) {
      setMentionSuggestions([]);
      return undefined;
    }
    let active = true;
    userService
      .getMentionSuggestions(mentionQuery)
      .then((list) => {
        if (active) setMentionSuggestions(list);
      })
      .catch(() => {
        if (active) setMentionSuggestions([]);
      });
    return () => {
      active = false;
    };
  }, [mentionQuery]);

  if (detailLoading) {
    return (
      <AppLayout title="Loading Item..." subtitle="Fetching report details" variant="user">
        <LoadingSkeleton variant="cards" count={1} />
      </AppLayout>
    );
  }

  if (detailError) {
    return (
      <AppLayout title="Unable to Load Item" subtitle="Error retrieving report" variant="user">
        <div className="cc-card flex flex-wrap items-center justify-between gap-3 border-red-200 bg-red-50 px-5 py-4">
          <div className="flex items-center gap-2.5 text-sm font-medium text-[#DC2626]">
            <AlertCircle className="h-4 w-4" />
            {detailError}
          </div>
          <button type="button" onClick={loadDetails} className="cc-btn-secondary py-1.5 text-xs">
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </button>
        </div>
      </AppLayout>
    );
  }

  const report = detailData?.report || reports.find((r) => r.id === id);

  if (!report) {
    return (
      <AppLayout title="Item Not Found" subtitle="The requested report could not be located">
        <EmptyState
          title="Report not found"
          description="This item report may have been removed or the ID is invalid."
          actionLabel="Back to Browse"
          onAction={() => navigate('/browse')}
        />
      </AppLayout>
    );
  }

  const relatedMatches =
    detailData?.matches ||
    matches.filter((m) => m.lostReportId === report.id || m.foundReportId === report.id);
  const itemComments =
    detailData?.comments || globalComments.filter((c) => c.reportId === report.id);

  const existingClaim = claims.find(
    (c) => c.reportId === report.id && c.claimantId === user?.id
  );
  const isOwner = String(report.reporterId) === String(user?.id);

  const handleProofFileChange = (e) => {
    const selected = Array.from(e.target.files || []).slice(0, 3);
    const valid = selected.filter(
      (f) => ['image/jpeg', 'image/png', 'image/webp'].includes(f.type) && f.size <= 5 * 1024 * 1024
    );
    if (valid.length !== selected.length) {
      setClaimError('Only JPG, PNG, or WebP images up to 5 MB are allowed.');
    } else {
      setClaimError('');
    }
    setProofFiles(valid);
    setProofPreviews(valid.map((file) => URL.createObjectURL(file)));
  };

  const removeProofAt = (index) => {
    setProofFiles((prev) => prev.filter((_, i) => i !== index));
    setProofPreviews((prev) => prev.filter((_, i) => i !== index));
  };

  const handleClaimSubmit = async (e) => {
    e.preventDefault();
    if (ownerNotes.trim().length < 10) {
      setClaimError('Please provide at least 10 characters explaining your claim.');
      return;
    }
    setClaimError('');
    setSubmittingClaim(true);
    try {
      const claim = await submitClaim(
        {
          reportId: report.id,
          itemName: report.itemName,
          ownerNotes,
          identifyingDetails,
          proofFiles,
        },
        user
      );
      showToast({
        title: 'Ownership claim submitted',
        message: `Verification code ${claim.verificationCode} has been generated.`,
        type: 'success',
      });
      setOwnerNotes('');
      setIdentifyingDetails('');
      setProofFiles([]);
      setProofPreviews([]);
      setClaimModalOpen(false);
      await loadDetails();
    } catch (err) {
      setClaimError(err.message || 'Unable to submit claim');
    } finally {
      setSubmittingClaim(false);
    }
  };

  const handleCommentInputChange = (val) => {
    setCommentText(val);
    const match = val.match(/@([a-zA-Z0-9_.-]*)$/);
    if (match) {
      setMentionQuery(match[1]);
    } else {
      setMentionQuery(null);
    }
  };

  const insertMention = (handle) => {
    const replaced = commentText.replace(/@([a-zA-Z0-9_.-]*)$/, `@${handle} `);
    setCommentText(replaced);
    setMentionQuery(null);
  };

  const handleCommentSubmit = async (e) => {
    e.preventDefault();
    if (commentText.trim().length < 2) {
      setCommentError('Comment cannot be empty.');
      return;
    }
    setCommentError('');
    try {
      const created = await addComment(
        {
          reportId: report.id,
          itemName: report.itemName,
          content: commentText,
        },
        user
      );
      if (detailData) {
        setDetailData((prev) => ({
          ...prev,
          comments: [created, ...(prev.comments || [])],
        }));
      }
      setCommentText('');
      setMentionQuery(null);
      showToast({
        title: created.flagged ? 'Comment held for review' : 'Comment posted',
        message: created.flagged
          ? 'Your comment triggered an automated safety check and was queued for moderation.'
          : 'Your note is now visible on this item thread.',
        type: created.flagged ? 'warning' : 'success',
      });
    } catch (err) {
      setCommentError(err.message || 'Unable to post comment.');
    }
  };

  const handleFlagSubmit = async (e) => {
    e.preventDefault();
    if (flagReason.trim().length < 5) {
      showToast({
        title: 'Reason required',
        message: 'Please provide at least 5 characters explaining the issue.',
        type: 'error',
      });
      return;
    }
    setFlagSubmitting(true);
    try {
      if (flagModal.targetType === 'report') {
        await flagReport(flagModal.targetId, flagReason.trim());
        await loadDetails();
      } else {
        await reportComment(flagModal.targetId, flagReason.trim());
        if (detailData) {
          setDetailData((prev) => ({
            ...prev,
            comments: (prev.comments || []).map((c) =>
              c.id === flagModal.targetId ? { ...c, flagged: true, status: 'Flagged' } : c
            ),
          }));
        }
      }
      showToast({
        title: 'Reported for review',
        message: 'Thank you. Campus Safety moderators have been alerted.',
        type: 'info',
      });
      setFlagReason('');
      setFlagModal({ open: false, targetType: 'report', targetId: null });
    } catch (err) {
      showToast({
        title: 'Unable to submit report',
        message: err.message || 'Please try again.',
        type: 'error',
      });
    } finally {
      setFlagSubmitting(false);
    }
  };

  return (
    <AppLayout
      title={report.itemName}
      subtitle={`Report ${report.id} · ${report.category}`}
      variant="user"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="cc-btn-secondary py-2 text-xs"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back
        </button>

        <div className="flex items-center gap-2">
          <StatusBadge
            status={report.type}
            label={report.type === 'lost' ? 'Lost Item' : 'Found Item'}
          />
          <StatusBadge status={report.status} />
          {!isOwner && (
            <button
              type="button"
              onClick={() =>
                setFlagModal({ open: true, targetType: 'report', targetId: report.id })
              }
              className="inline-flex items-center gap-1 rounded-xl border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-medium text-[#64748B] hover:border-red-200 hover:text-[#DC2626]"
            >
              <Flag className="h-3.5 w-3.5" />
              Report Content
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <div className="cc-card overflow-hidden">
            <div className="bg-slate-100 border-b border-[#E2E8F0]">
              <img
                src={report.imageUrl}
                alt={report.itemName}
                className="max-h-80 w-full object-cover"
              />
            </div>

            <div className="p-6 space-y-5">
              <div>
                <h2 className="text-xl font-semibold text-[#0F172A]">{report.itemName}</h2>
                <p className="mt-2 text-sm leading-relaxed text-[#64748B]">{report.description}</p>
              </div>

              <div className="grid grid-cols-1 gap-3 rounded-xl border border-[#E2E8F0] bg-slate-50/70 p-4 sm:grid-cols-2">
                <div className="flex items-center gap-2.5 text-xs text-[#0F172A]">
                  <Tag className="h-4 w-4 text-[#4F46E5]" />
                  <span>
                    <strong className="text-[#64748B] font-medium">Category:</strong>{' '}
                    {report.category}
                  </span>
                </div>
                <div className="flex items-center gap-2.5 text-xs text-[#0F172A]">
                  <MapPin className="h-4 w-4 text-[#4F46E5]" />
                  <span>
                    <strong className="text-[#64748B] font-medium">Location:</strong>{' '}
                    {report.location}
                  </span>
                </div>
                <div className="flex items-center gap-2.5 text-xs text-[#0F172A]">
                  <Calendar className="h-4 w-4 text-[#4F46E5]" />
                  <span>
                    <strong className="text-[#64748B] font-medium">Date:</strong>{' '}
                    {formatDate(report.date)}
                  </span>
                </div>
                <div className="flex items-center gap-2.5 text-xs text-[#0F172A]">
                  <Clock className="h-4 w-4 text-[#4F46E5]" />
                  <span>
                    <strong className="text-[#64748B] font-medium">Approx. Time:</strong>{' '}
                    {formatTime(report.time)}
                  </span>
                </div>
              </div>

              {report.aiTags?.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-[#7C3AED]">
                    <Sparkles className="h-3.5 w-3.5" />
                    AI Tags:
                  </span>
                  {report.aiTags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-lg border border-[#E2E8F0] bg-slate-50 px-2.5 py-1 text-xs text-[#64748B]"
                    >
                      #{tag}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          {relatedMatches.length > 0 && (
            <div className="space-y-3">
              <h3 className="text-base font-semibold text-[#0F172A]">
                Match Candidates ({relatedMatches.length})
              </h3>
              <div className="space-y-4">
                {relatedMatches.map((match) => (
                  <MatchCard
                    key={match.id}
                    match={match}
                    lostReport={reports.find((r) => r.id === match.lostReportId)}
                    foundReport={reports.find((r) => r.id === match.foundReportId)}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Comments Thread */}
          <div className="cc-card p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <MessageSquare className="h-4 w-4 text-[#4F46E5]" />
                <h3 className="text-base font-semibold text-[#0F172A]">
                  Campus Sightings &amp; Comments ({itemComments.length})
                </h3>
              </div>
              <span className="inline-flex items-center gap-1 text-[11px] text-[#64748B]">
                <AtSign className="h-3 w-3 text-[#4F46E5]" />
                Type @ to mention users
              </span>
            </div>

            <form onSubmit={handleCommentSubmit} className="relative space-y-2.5">
              <textarea
                rows={3}
                value={commentText}
                onChange={(e) => handleCommentInputChange(e.target.value)}
                placeholder="Share a helpful sighting, desk drop-off location, or @mention a classmate..."
                className="cc-input resize-none"
              />

              {mentionSuggestions.length > 0 && (
                <div className="rounded-xl border border-[#E2E8F0] bg-white p-1.5 shadow-card-hover space-y-0.5">
                  {mentionSuggestions.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => insertMention(s.handle)}
                      className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs hover:bg-indigo-50"
                    >
                      <span className="font-semibold text-[#0F172A]">
                        {s.name}{' '}
                        <span className="font-normal text-[#4F46E5]">@{s.handle}</span>
                      </span>
                      <span className="text-[11px] text-[#64748B]">{s.department}</span>
                    </button>
                  ))}
                </div>
              )}

              {commentError && (
                <p className="text-xs font-medium text-[#DC2626]">{commentError}</p>
              )}
              <div className="flex justify-end">
                <button type="submit" className="cc-btn-primary py-2 text-xs">
                  <Send className="h-3.5 w-3.5" />
                  Post Comment
                </button>
              </div>
            </form>

            {itemComments.length === 0 ? (
              <p className="text-xs text-[#64748B] pt-2">
                No comments yet. Be the first to share a campus lead.
              </p>
            ) : (
              <ul className="divide-y divide-[#E2E8F0] pt-2">
                {itemComments.map((cmt) => {
                  const isCommentAuthor = String(cmt.authorId) === String(user?.id);
                  return (
                    <li key={cmt.id} className="py-3.5 first:pt-0 last:pb-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#0F172A]">
                          {cmt.authorName}
                        </span>
                        <div className="flex items-center gap-2">
                          {cmt.flagged && <StatusBadge status="Flagged" size="xs" />}
                          <span className="text-[11px] text-[#64748B]">
                            {formatRelativeTime(cmt.createdAt)}
                          </span>
                          {!isCommentAuthor && !cmt.flagged && (
                            <button
                              type="button"
                              onClick={() =>
                                setFlagModal({
                                  open: true,
                                  targetType: 'comment',
                                  targetId: cmt.id,
                                })
                              }
                              title="Report inappropriate comment"
                              className="rounded p-1 text-[#64748B] hover:bg-red-50 hover:text-[#DC2626]"
                            >
                              <Flag className="h-3 w-3" />
                            </button>
                          )}
                          {(isCommentAuthor || isAdmin) && (
                            <button
                              type="button"
                              onClick={() => setDeleteCommentTarget(cmt)}
                              title="Delete comment"
                              className="rounded p-1 text-[#64748B] hover:bg-red-50 hover:text-[#DC2626]"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                      </div>
                      <p className="mt-1.5 text-sm text-[#0F172A]">
                        {renderCommentWithMentions(cmt.content)}
                      </p>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>

        {/* Right Sidebar Actions */}
        <aside className="space-y-5">
          <div className="cc-card p-5 space-y-4">
            <h3 className="text-sm font-semibold text-[#0F172A]">Actions &amp; Verification</h3>

            {report.type === 'found' &&
              report.status !== 'Recovered' &&
              report.status !== 'Closed' && (
                <>
                  {isOwner ? (
                    <div className="rounded-xl border border-[#E2E8F0] bg-slate-50 p-3.5 text-xs text-[#64748B]">
                      You submitted this found report. Other students can submit ownership claims for
                      Campus Safety verification.
                    </div>
                  ) : existingClaim ? (
                    <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-4 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-[#4F46E5]">
                          Claim Submitted
                        </span>
                        <StatusBadge status={existingClaim.status} size="xs" />
                      </div>
                      <p className="text-xs text-[#64748B]">
                        Verification Code:{' '}
                        <strong className="text-[#0F172A]">
                          {existingClaim.verificationCode}
                        </strong>
                      </p>
                      <Link
                        to="/my-activity?tab=claims"
                        className="inline-block text-xs font-semibold text-[#4F46E5] hover:underline"
                      >
                        Track in My Claims →
                      </Link>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setClaimModalOpen(true)}
                      className="cc-btn-primary w-full"
                    >
                      <ShieldCheck className="h-4 w-4" />
                      Claim This Item
                    </button>
                  )}
                </>
              )}

            {isOwner && report.status !== 'Recovered' && (
              <button
                type="button"
                onClick={async () => {
                  try {
                    await updateReportStatus(report.id, 'Recovered', user?.name);
                    await loadDetails();
                    showToast({
                      title: 'Marked as Recovered',
                      message: `"${report.itemName}" has been resolved.`,
                      type: 'success',
                    });
                  } catch (err) {
                    showToast({
                      title: 'Update failed',
                      message: err.message || 'Unable to update report status.',
                      type: 'error',
                    });
                  }
                }}
                className="cc-btn-secondary w-full text-[#16A34A] border-emerald-200 hover:bg-emerald-50"
              >
                <CheckCircle2 className="h-4 w-4" />
                Mark as Recovered
              </button>
            )}

            <div className="border-t border-[#E2E8F0] pt-4 space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                Reported By
              </p>
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-[#64748B]">
                  <User className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[#0F172A] truncate">
                    {report.reporterName}
                  </p>
                  <p className="text-xs text-[#64748B] truncate">
                    {report.reporterDepartment || 'Verified Campus Member'}
                  </p>
                  {(isOwner || isAdmin) && report.reporterEmail && (
                    <p className="text-[11px] text-[#64748B] truncate">{report.reporterEmail}</p>
                  )}
                </div>
              </div>
              <p className="text-[11px] text-[#64748B]">
                Posted {formatRelativeTime(report.createdAt)} · {report.views || 1} views
              </p>
            </div>
          </div>
        </aside>
      </div>

      {/* Ownership Claim Modal */}
      <Modal
        isOpen={claimModalOpen}
        onClose={() => setClaimModalOpen(false)}
        title="Submit Ownership Claim"
        subtitle={`Verify ownership for "${report.itemName}"`}
        footer={
          <>
            <button
              type="button"
              onClick={() => setClaimModalOpen(false)}
              className="cc-btn-secondary"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="claim-form"
              disabled={submittingClaim}
              className="cc-btn-primary"
            >
              {submittingClaim ? 'Submitting...' : 'Submit Claim'}
            </button>
          </>
        }
      >
        <form id="claim-form" onSubmit={handleClaimSubmit} className="space-y-4">
          <div>
            <label htmlFor="ownerNotes" className="cc-label">
              Claim Explanation <span className="text-[#DC2626]">*</span>
            </label>
            <textarea
              id="ownerNotes"
              rows={3}
              value={ownerNotes}
              onChange={(e) => setOwnerNotes(e.target.value)}
              placeholder="Explain where and when you lost this item..."
              className="cc-input resize-none"
            />
          </div>

          <div>
            <label htmlFor="identifyingDetails" className="cc-label">
              Identifying Details (Private to Admins)
            </label>
            <textarea
              id="identifyingDetails"
              rows={2}
              value={identifyingDetails}
              onChange={(e) => setIdentifyingDetails(e.target.value)}
              placeholder="Serial number suffix, hidden stickers, lockscreen wallpaper, or contents inside..."
              className="cc-input resize-none"
            />
          </div>

          <div>
            <label className="cc-label">Optional Proof Photographs (Up to 3)</label>
            <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-[#E2E8F0] bg-slate-50 px-4 py-3 text-xs font-medium text-[#4F46E5] hover:border-indigo-300">
              <ImagePlus className="h-4 w-4" />
              Upload receipt or prior item photos
              <input
                type="file"
                multiple
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={handleProofFileChange}
              />
            </label>

            {proofPreviews.length > 0 && (
              <div className="mt-2.5 grid grid-cols-3 gap-2">
                {proofPreviews.map((src, idx) => (
                  <div key={idx} className="relative rounded-xl border border-[#E2E8F0] overflow-hidden">
                    <img src={src} alt={`Proof ${idx + 1}`} className="h-20 w-full object-cover" />
                    <button
                      type="button"
                      onClick={() => removeProofAt(idx)}
                      className="absolute right-1 top-1 rounded-full bg-white/90 p-0.5 text-[#DC2626] shadow"
                      aria-label="Remove proof photo"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {claimError && <p className="text-xs font-medium text-[#DC2626]">{claimError}</p>}

          <p className="text-xs text-[#64748B]">
            Once submitted, Campus Safety reviews your claim (users cannot approve their own claims)
            and issues a pickup verification code.
          </p>
        </form>
      </Modal>

      {/* Flag Inappropriate Content Modal */}
      <Modal
        isOpen={flagModal.open}
        onClose={() => setFlagModal({ open: false, targetType: 'report', targetId: null })}
        title="Report Inappropriate Content"
        subtitle="Flag spam, scams, or unsafe content for Campus Safety moderation"
        footer={
          <>
            <button
              type="button"
              onClick={() => setFlagModal({ open: false, targetType: 'report', targetId: null })}
              className="cc-btn-secondary"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="flag-form"
              disabled={flagSubmitting}
              className="cc-btn-danger"
            >
              {flagSubmitting ? 'Submitting...' : 'Submit Report'}
            </button>
          </>
        }
      >
        <form id="flag-form" onSubmit={handleFlagSubmit} className="space-y-3">
          <div>
            <label htmlFor="flagReason" className="cc-label">
              Reason for Reporting <span className="text-[#DC2626]">*</span>
            </label>
            <textarea
              id="flagReason"
              rows={3}
              value={flagReason}
              onChange={(e) => setFlagReason(e.target.value)}
              placeholder="Describe why this report or comment should be reviewed..."
              className="cc-input resize-none"
            />
          </div>
        </form>
      </Modal>

      {/* Delete Comment Confirmation */}
      <Modal
        isOpen={Boolean(deleteCommentTarget)}
        onClose={() => setDeleteCommentTarget(null)}
        title="Delete Comment"
        subtitle="Are you sure you want to remove this comment?"
        footer={
          <>
            <button
              type="button"
              onClick={() => setDeleteCommentTarget(null)}
              className="cc-btn-secondary"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={async () => {
                try {
                  await deleteComment(deleteCommentTarget.id);
                  if (detailData) {
                    setDetailData((prev) => ({
                      ...prev,
                      comments: (prev.comments || []).filter(
                        (c) => c.id !== deleteCommentTarget.id
                      ),
                    }));
                  }
                  showToast({
                    title: 'Comment deleted',
                    message: 'Your comment has been removed.',
                    type: 'info',
                  });
                } catch (err) {
                  showToast({
                    title: 'Delete failed',
                    message: err.message || 'Unable to delete comment.',
                    type: 'error',
                  });
                } finally {
                  setDeleteCommentTarget(null);
                }
              }}
              className="cc-btn-danger"
            >
              Delete
            </button>
          </>
        }
      >
        <p className="text-sm text-[#64748B]">
          This action permanently deletes your comment from this thread.
        </p>
      </Modal>
    </AppLayout>
  );
}
