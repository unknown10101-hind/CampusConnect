import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Eye, HelpCircle, ShieldCheck, XCircle } from 'lucide-react';
import { AppLayout } from '../../components/AppLayout';
import { DataTable } from '../../components/DataTable';
import { StatusBadge } from '../../components/StatusBadge';
import { Modal } from '../../components/Modal';
import { SearchBar } from '../../components/SearchBar';
import { useAppData } from '../../hooks/useAppData';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';
import { formatRelativeTime } from '../../utils/formatters';

const CLAIM_TABS = [
  'All',
  'Pending',
  'Under Review',
  'More Info Requested',
  'Approved',
  'Rejected',
  'Completed',
];

export function ManageClaimsPage() {
  const { claims, updateClaimStatus } = useAppData();
  const { user } = useAuth();
  const { showToast } = useToast();

  const [tab, setTab] = useState('All');
  const [query, setQuery] = useState('');
  const [inspecting, setInspecting] = useState(null);
  const [adminNotes, setAdminNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return claims.filter((c) => {
      if (tab !== 'All' && c.status !== tab) return false;
      if (q) {
        const hay = `${c.itemName} ${c.claimantName} ${c.claimantEmail} ${c.verificationCode} ${c.id}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [claims, query, tab]);

  const handleAction = async (claim, status, handoverVerified = false) => {
    if (status === 'More Info Requested' && adminNotes.trim().length < 5) {
      showToast({
        title: 'Notes required',
        message: 'Add a short note specifying what extra proof is needed.',
        type: 'error',
      });
      return;
    }

    setSubmitting(true);
    try {
      await updateClaimStatus(claim.id, status, user?.name, adminNotes, handoverVerified);
      showToast({
        title: handoverVerified ? 'Handover Verified' : `Claim ${status}`,
        message: handoverVerified
          ? `Physical handover confirmed for "${claim.itemName}". Report marked Recovered.`
          : `${claim.claimantName}'s claim for "${claim.itemName}" marked ${status}.`,
        type: status === 'Rejected' ? 'warning' : 'success',
      });
      setAdminNotes('');
      setInspecting(null);
    } catch (err) {
      showToast({
        title: 'Action failed',
        message: err.message || 'Could not update claim.',
        type: 'error',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const columns = [
    {
      key: 'itemName',
      header: 'Claimed Item',
      render: (row) => (
        <div>
          <Link
            to={`/items/${row.reportId}`}
            className="font-semibold text-[#0F172A] hover:text-[#4F46E5]"
          >
            {row.itemName}
          </Link>
          <p className="text-xs text-[#64748B]">{String(row.id).slice(-8)}</p>
        </div>
      ),
    },
    {
      key: 'claimantName',
      header: 'Claimant',
      render: (row) => (
        <div>
          <p className="font-medium text-[#0F172A]">{row.claimantName}</p>
          <p className="text-xs text-[#64748B]">{row.claimantEmail}</p>
        </div>
      ),
    },
    {
      key: 'verificationCode',
      header: 'Verification Code',
      render: (row) => (
        <code className="rounded-lg border border-[#E2E8F0] bg-slate-50 px-2 py-1 text-xs font-semibold text-[#0F172A]">
          {row.verificationCode}
        </code>
      ),
    },
    {
      key: 'handoverVerified',
      header: 'Handover',
      render: (row) => (
        <StatusBadge
          status={row.handoverVerified ? 'Verified' : 'Pending'}
          label={row.handoverVerified ? 'Handover Verified' : 'Awaiting Pickup'}
          size="xs"
        />
      ),
    },
    {
      key: 'submittedAt',
      header: 'Submitted',
      render: (row) => (
        <span className="text-xs text-[#64748B]">{formatRelativeTime(row.submittedAt)}</span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: 'actions',
      header: 'Review',
      align: 'right',
      render: (row) => (
        <button
          type="button"
          onClick={() => {
            setInspecting(row);
            setAdminNotes(row.adminNotes || '');
          }}
          className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] px-2.5 py-1 text-xs font-medium text-[#0F172A] hover:bg-slate-50"
        >
          <Eye className="h-3.5 w-3.5" />
          Verify &amp; Review
        </button>
      ),
    },
  ];

  return (
    <AppLayout
      title="Manage Claims"
      subtitle="Verify ownership evidence, request details, and confirm physical desk handovers"
      variant="admin"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex flex-wrap rounded-xl border border-[#E2E8F0] bg-white p-1">
          {CLAIM_TABS.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                tab === t ? 'bg-[#4F46E5] text-white' : 'text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        <SearchBar
          value={query}
          onChange={setQuery}
          placeholder="Search claims, claimant, or verification code..."
          className="w-full sm:max-w-xs"
        />
      </div>

      <DataTable columns={columns} data={filtered} />

      <Modal
        isOpen={Boolean(inspecting)}
        onClose={() => setInspecting(null)}
        title="Claim Verification & Physical Handover"
        subtitle={inspecting ? `${inspecting.itemName} · ${inspecting.verificationCode}` : ''}
        maxWidth="max-w-2xl"
        footer={
          inspecting && (
            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleAction(inspecting, 'Rejected', false)}
                className="cc-btn-danger py-2 text-xs"
              >
                <XCircle className="h-4 w-4" />
                Reject
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleAction(inspecting, 'More Info Requested', false)}
                className="cc-btn-secondary py-2 text-xs"
              >
                <HelpCircle className="h-4 w-4 text-[#F59E0B]" />
                Request More Info
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleAction(inspecting, 'Approved', false)}
                className="cc-btn-secondary py-2 text-xs text-[#4F46E5]"
              >
                <CheckCircle2 className="h-4 w-4" />
                Approve for Pickup
              </button>
              <button
                type="button"
                disabled={submitting || inspecting.handoverVerified}
                onClick={() => handleAction(inspecting, 'Completed', true)}
                className="cc-btn-primary py-2 text-xs"
              >
                <ShieldCheck className="h-4 w-4" />
                {inspecting.handoverVerified ? 'Handover Verified' : 'Confirm Physical Handover'}
              </button>
            </div>
          )
        }
      >
        {inspecting && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-3 rounded-xl bg-slate-50 p-4 text-xs sm:grid-cols-2">
              <div>
                <p className="text-[#64748B]">Claimant</p>
                <p className="font-semibold text-[#0F172A] mt-0.5">{inspecting.claimantName}</p>
                <p className="text-[#64748B]">{inspecting.claimantEmail}</p>
              </div>
              <div>
                <p className="text-[#64748B]">Campus Identity &amp; Status</p>
                <p className="font-semibold text-[#0F172A] mt-0.5">
                  {inspecting.claimantStudentId || 'Verified Member'}{' '}
                  {inspecting.claimantDepartment ? `· ${inspecting.claimantDepartment}` : ''}
                </p>
                <div className="mt-1 flex items-center gap-1.5">
                  <StatusBadge status={inspecting.status} size="xs" />
                  {inspecting.handoverVerified && (
                    <StatusBadge status="Verified" label="Handover Confirmed" size="xs" />
                  )}
                </div>
              </div>
            </div>

            <div>
              <p className="cc-label">Claim Explanation</p>
              <div className="rounded-xl border border-[#E2E8F0] bg-white p-3.5 text-sm text-[#0F172A] leading-relaxed">
                {inspecting.ownerNotes}
              </div>
            </div>

            {inspecting.identifyingDetails && (
              <div>
                <p className="cc-label">Identifying Details</p>
                <div className="rounded-xl border border-[#E2E8F0] bg-white p-3.5 text-sm text-[#0F172A] leading-relaxed">
                  {inspecting.identifyingDetails}
                </div>
              </div>
            )}

            {inspecting.proofImages?.length > 0 && (
              <div>
                <p className="cc-label">Proof Photographs</p>
                <div className="grid grid-cols-3 gap-2">
                  {inspecting.proofImages.map((img, i) => (
                    <img
                      key={i}
                      src={img.imageUrl}
                      alt={`Proof ${i + 1}`}
                      className="h-24 w-full rounded-xl border border-[#E2E8F0] object-cover"
                    />
                  ))}
                </div>
              </div>
            )}

            <div>
              <label className="cc-label">Admin Verification Notes</label>
              <textarea
                rows={2}
                value={adminNotes}
                onChange={(e) => setAdminNotes(e.target.value)}
                placeholder="Add notes for audit log, extra info request, or physical handover verification..."
                className="cc-input resize-none"
              />
            </div>

            <p className="text-[11px] text-[#64748B]">
              Note: Approving a claim authorizes desk pickup. The report is only marked{' '}
              <strong>Recovered</strong> after you click <strong>Confirm Physical Handover</strong>.
            </p>
          </div>
        )}
      </Modal>
    </AppLayout>
  );
}
