import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  CheckCircle2,
  Edit3,
  Eye,
  FileSearch,
  PackagePlus,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { AppLayout } from '../components/AppLayout';
import { DataTable } from '../components/DataTable';
import { StatusBadge } from '../components/StatusBadge';
import { EmptyState } from '../components/EmptyState';
import { Modal } from '../components/Modal';
import { ImageUploader } from '../components/ImageUploader';
import { useAppData } from '../hooks/useAppData';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import {
  CAMPUS_LOCATIONS,
  EDITABLE_REPORT_STATUSES,
  ITEM_CATEGORIES,
} from '../utils/constants';
import { formatDate, formatRelativeTime } from '../utils/formatters';

export function MyActivityPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const rawTab = searchParams.get('tab');
  const activeTab =
    rawTab === 'claims' ? 'claims' : rawTab === 'found' ? 'found' : 'lost';

  const navigate = useNavigate();
  const { user } = useAuth();
  const {
    myReports,
    reports,
    claims,
    updateReport,
    updateReportStatus,
    deleteReport,
  } = useAppData();
  const { showToast } = useToast();

  const [editingReport, setEditingReport] = useState(null);
  const [editForm, setEditForm] = useState({
    itemName: '',
    category: '',
    description: '',
    location: '',
    date: '',
    time: '',
  });
  const [editImageFile, setEditImageFile] = useState(null);
  const [editImagePreview, setEditImagePreview] = useState('');
  const [editImageError, setEditImageError] = useState(null);
  const [savingEdit, setSavingEdit] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [resolveTarget, setResolveTarget] = useState(null);

  const sourceReports =
    myReports.length > 0
      ? myReports
      : reports.filter((r) => String(r.reporterId) === String(user?.id));

  const myLostReports = sourceReports.filter((r) => r.type === 'lost');
  const myFoundReports = sourceReports.filter((r) => r.type === 'found');
  const myClaims = claims.filter((c) => String(c.claimantId) === String(user?.id));

  const openEditModal = (row) => {
    setEditingReport(row);
    setEditForm({
      itemName: row.itemName,
      category: row.category,
      description: row.description,
      location: row.location,
      date: row.date,
      time: row.time,
    });
    setEditImageFile(null);
    setEditImagePreview(row.imageUrl || '');
    setEditImageError(null);
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    if (editForm.itemName.trim().length < 3 || editForm.description.trim().length < 10) {
      showToast({
        title: 'Validation error',
        message: 'Item name (3+ chars) and description (10+ chars) are required.',
        type: 'error',
      });
      return;
    }
    setSavingEdit(true);
    try {
      await updateReport(editingReport.id, {
        ...editForm,
        imageFile: editImageFile || undefined,
      });
      showToast({
        title: 'Report updated',
        message: `"${editForm.itemName}" saved to MongoDB.`,
        type: 'success',
      });
      setEditingReport(null);
    } catch (err) {
      showToast({
        title: 'Update failed',
        message: err.message || 'Unable to update report.',
        type: 'error',
      });
    } finally {
      setSavingEdit(false);
    }
  };

  const buildReportColumns = () => [
    {
      key: 'itemName',
      header: 'Item',
      render: (row) => (
        <div className="flex items-center gap-3">
          <img
            src={row.imageUrl}
            alt={row.itemName}
            className="h-10 w-12 rounded-lg border border-[#E2E8F0] object-cover shrink-0"
          />
          <div>
            <Link
              to={`/items/${row.id}`}
              className="font-semibold text-[#0F172A] hover:text-[#4F46E5]"
            >
              {row.itemName}
            </Link>
            <p className="text-xs text-[#64748B]">{row.category}</p>
          </div>
        </div>
      ),
    },
    { key: 'location', header: 'Location' },
    {
      key: 'date',
      header: 'Date',
      render: (row) => <span className="text-xs text-[#64748B]">{formatDate(row.date)}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (row) => {
        const canModify = EDITABLE_REPORT_STATUSES.includes(row.status);
        return (
          <div className="inline-flex items-center gap-1.5">
            <Link
              to={`/items/${row.id}`}
              className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] px-2.5 py-1 text-xs font-medium text-[#0F172A] hover:bg-slate-50"
            >
              <Eye className="h-3.5 w-3.5" />
              View
            </Link>

            {canModify && (
              <>
                <button
                  type="button"
                  onClick={() => openEditModal(row)}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] px-2.5 py-1 text-xs font-medium text-[#4F46E5] hover:bg-indigo-50"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(row)}
                  className="inline-flex items-center gap-1 rounded-lg bg-red-50 px-2.5 py-1 text-xs font-medium text-[#DC2626] hover:bg-red-100"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete
                </button>
              </>
            )}

            {row.status !== 'Recovered' && row.status !== 'Closed' && (
              <button
                type="button"
                onClick={() => setResolveTarget(row)}
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-medium text-[#16A34A] hover:bg-emerald-100"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                Resolve
              </button>
            )}
          </div>
        );
      },
    },
  ];

  const claimColumns = [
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
          <p className="text-xs text-[#64748B] line-clamp-1">{row.ownerNotes}</p>
          {row.identifyingDetails && (
            <p className="text-[11px] text-slate-400 line-clamp-1">
              Details: {row.identifyingDetails}
            </p>
          )}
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
      key: 'proofImages',
      header: 'Proof Photos',
      render: (row) => (
        <span className="text-xs text-[#64748B]">
          {row.proofImages?.length ? `${row.proofImages.length} attached` : 'None'}
        </span>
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
      header: '',
      align: 'right',
      render: (row) => (
        <Link
          to={`/items/${row.reportId}`}
          className="text-xs font-semibold text-[#4F46E5] hover:text-[#4338CA]"
        >
          Inspect Item
        </Link>
      ),
    },
  ];

  return (
    <AppLayout
      title="My Reports & Claims"
      subtitle="Manage your lost/found reports and track ownership claim verification"
      variant="user"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap rounded-xl border border-[#E2E8F0] bg-white p-1">
          <button
            type="button"
            onClick={() => setSearchParams({ tab: 'lost' })}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-colors ${
              activeTab === 'lost'
                ? 'bg-[#4F46E5] text-white'
                : 'text-[#64748B] hover:text-[#0F172A]'
            }`}
          >
            <FileSearch className="h-3.5 w-3.5" />
            My Lost Reports ({myLostReports.length})
          </button>
          <button
            type="button"
            onClick={() => setSearchParams({ tab: 'found' })}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-colors ${
              activeTab === 'found'
                ? 'bg-[#4F46E5] text-white'
                : 'text-[#64748B] hover:text-[#0F172A]'
            }`}
          >
            <PackagePlus className="h-3.5 w-3.5" />
            My Found Reports ({myFoundReports.length})
          </button>
          <button
            type="button"
            onClick={() => setSearchParams({ tab: 'claims' })}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-colors ${
              activeTab === 'claims'
                ? 'bg-[#4F46E5] text-white'
                : 'text-[#64748B] hover:text-[#0F172A]'
            }`}
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            My Claims ({myClaims.length})
          </button>
        </div>

        <div className="flex items-center gap-2">
          <Link to="/report-lost" className="cc-btn-secondary py-2 text-xs">
            Report Lost
          </Link>
          <Link to="/report-found" className="cc-btn-primary py-2 text-xs">
            Report Found
          </Link>
        </div>
      </div>

      {activeTab === 'lost' ? (
        myLostReports.length === 0 ? (
          <EmptyState
            title="No lost reports yet"
            description="Submit a lost item report to start tracking campus sightings."
            actionLabel="Report Lost Item"
            onAction={() => navigate('/report-lost')}
          />
        ) : (
          <DataTable columns={buildReportColumns()} data={myLostReports} />
        )
      ) : activeTab === 'found' ? (
        myFoundReports.length === 0 ? (
          <EmptyState
            title="No found reports yet"
            description="Log an item you found on campus to help reunite it with its owner."
            actionLabel="Report Found Item"
            onAction={() => navigate('/report-found')}
          />
        ) : (
          <DataTable columns={buildReportColumns()} data={myFoundReports} />
        )
      ) : myClaims.length === 0 ? (
        <EmptyState
          title="No ownership claims yet"
          description="Browse found campus items and submit a claim if you recognize your property."
          actionLabel="Browse Found Items"
          onAction={() => navigate('/browse?type=found')}
        />
      ) : (
        <DataTable columns={claimColumns} data={myClaims} />
      )}

      {/* Edit Report Modal */}
      <Modal
        isOpen={Boolean(editingReport)}
        onClose={() => setEditingReport(null)}
        title="Edit Report"
        subtitle={editingReport ? `Updating ${editingReport.itemName}` : ''}
        maxWidth="max-w-xl"
        footer={
          <>
            <button
              type="button"
              onClick={() => setEditingReport(null)}
              className="cc-btn-secondary"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="edit-report-form"
              disabled={savingEdit}
              className="cc-btn-primary"
            >
              {savingEdit ? 'Saving...' : 'Save Changes'}
            </button>
          </>
        }
      >
        <form id="edit-report-form" onSubmit={handleEditSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="cc-label">Item Name</label>
              <input
                type="text"
                value={editForm.itemName}
                onChange={(e) => setEditForm((f) => ({ ...f, itemName: e.target.value }))}
                className="cc-input"
                required
              />
            </div>
            <div>
              <label className="cc-label">Category</label>
              <select
                value={editForm.category}
                onChange={(e) => setEditForm((f) => ({ ...f, category: e.target.value }))}
                className="cc-input"
                required
              >
                {ITEM_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="cc-label">Description</label>
            <textarea
              rows={3}
              value={editForm.description}
              onChange={(e) => setEditForm((f) => ({ ...f, description: e.target.value }))}
              className="cc-input resize-none"
              required
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="cc-label">Location</label>
              <select
                value={editForm.location}
                onChange={(e) => setEditForm((f) => ({ ...f, location: e.target.value }))}
                className="cc-input"
                required
              >
                {CAMPUS_LOCATIONS.map((loc) => (
                  <option key={loc} value={loc}>
                    {loc}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="cc-label">Date</label>
              <input
                type="date"
                value={editForm.date}
                onChange={(e) => setEditForm((f) => ({ ...f, date: e.target.value }))}
                className="cc-input"
                required
              />
            </div>
            <div>
              <label className="cc-label">Approx. Time</label>
              <input
                type="time"
                value={editForm.time}
                onChange={(e) => setEditForm((f) => ({ ...f, time: e.target.value }))}
                className="cc-input"
                required
              />
            </div>
          </div>

          <ImageUploader
            previewUrl={editImagePreview}
            error={editImageError}
            onError={setEditImageError}
            onChange={({ file, previewUrl }) => {
              setEditImageFile(file || null);
              setEditImagePreview(previewUrl);
            }}
          />
        </form>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete Report"
        subtitle="This permanently deletes your report and any attached comments."
        footer={
          <>
            <button
              type="button"
              onClick={() => setDeleteTarget(null)}
              className="cc-btn-secondary"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={async () => {
                try {
                  await deleteReport(deleteTarget.id, user?.name);
                  showToast({
                    title: 'Report deleted',
                    message: `"${deleteTarget.itemName}" has been removed.`,
                    type: 'info',
                  });
                } catch (err) {
                  showToast({
                    title: 'Delete failed',
                    message: err.message || 'Could not delete report.',
                    type: 'error',
                  });
                } finally {
                  setDeleteTarget(null);
                }
              }}
              className="cc-btn-danger"
            >
              Confirm Delete
            </button>
          </>
        }
      >
        <p className="text-sm text-[#0F172A]">
          Are you sure you want to delete <strong>{deleteTarget?.itemName}</strong>?
        </p>
      </Modal>

      {/* Mark Resolved Confirmation Modal */}
      <Modal
        isOpen={Boolean(resolveTarget)}
        onClose={() => setResolveTarget(null)}
        title="Mark Item as Recovered"
        subtitle="Confirm that this item has been returned or recovered"
        footer={
          <>
            <button
              type="button"
              onClick={() => setResolveTarget(null)}
              className="cc-btn-secondary"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={async () => {
                try {
                  await updateReportStatus(resolveTarget.id, 'Recovered', user?.name);
                  showToast({
                    title: 'Report resolved',
                    message: `"${resolveTarget.itemName}" marked as Recovered.`,
                    type: 'success',
                  });
                } catch (err) {
                  showToast({
                    title: 'Update failed',
                    message: err.message || 'Unable to resolve report.',
                    type: 'error',
                  });
                } finally {
                  setResolveTarget(null);
                }
              }}
              className="cc-btn-primary"
            >
              Confirm Recovered
            </button>
          </>
        }
      >
        <p className="text-sm text-[#0F172A]">
          Mark <strong>{resolveTarget?.itemName}</strong> as <strong>Recovered</strong>?
        </p>
      </Modal>
    </AppLayout>
  );
}
