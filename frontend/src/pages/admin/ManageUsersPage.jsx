import React, { useMemo, useState } from 'react';
import { Shield, UserCheck, UserMinus, UserX } from 'lucide-react';
import { AppLayout } from '../../components/AppLayout';
import { SearchBar } from '../../components/SearchBar';
import { DataTable } from '../../components/DataTable';
import { StatusBadge } from '../../components/StatusBadge';
import { Modal } from '../../components/Modal';
import { Pagination } from '../../components/Pagination';
import { useAppData } from '../../hooks/useAppData';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';
import { formatDate, getInitials } from '../../utils/formatters';

const PAGE_SIZE = 6;

export function ManageUsersPage() {
  const { users, updateUserStatus, updateUserRole } = useAppData();
  const { user: currentUser } = useAuth();
  const { showToast } = useToast();

  const [query, setQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [departmentFilter, setDepartmentFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedUser, setSelectedUser] = useState(null);
  const [confirmAction, setConfirmAction] = useState(null);
  const [page, setPage] = useState(1);

  const departments = useMemo(() => {
    const set = new Set(users.map((u) => u.department).filter(Boolean));
    return Array.from(set).sort();
  }, [users]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter !== 'all' && u.role !== roleFilter) return false;
      if (departmentFilter !== 'all' && u.department !== departmentFilter) return false;
      if (statusFilter !== 'all' && u.status !== statusFilter) return false;
      if (q) {
        const hay = `${u.name} ${u.email} ${u.studentId} ${u.department}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [query, roleFilter, departmentFilter, statusFilter, users]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const executeStatusChange = async (targetUser, nextStatus) => {
    try {
      await updateUserStatus(targetUser.id, nextStatus, currentUser?.name);
      showToast({
        title: `User ${nextStatus}`,
        message: `${targetUser.name} is now ${nextStatus}.`,
        type: nextStatus === 'Active' ? 'success' : 'warning',
      });
    } catch (err) {
      showToast({
        title: 'Update failed',
        message: err.message || 'Unable to update user status.',
        type: 'error',
      });
    }
  };

  const columns = [
    {
      key: 'name',
      header: 'User',
      render: (row) => (
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EEF2FF] text-xs font-semibold text-[#4F46E5]">
            {getInitials(row.name)}
          </span>
          <div>
            <p className="font-semibold text-[#0F172A]">{row.name}</p>
            <p className="text-xs text-[#64748B]">{row.email}</p>
          </div>
        </div>
      ),
    },
    { key: 'studentId', header: 'Campus ID' },
    { key: 'department', header: 'Department' },
    {
      key: 'role',
      header: 'Role',
      render: (row) => <StatusBadge status={row.role} />,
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
        const isSelf = String(row.id) === String(currentUser?.id);
        return (
          <div className="inline-flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedUser(row)}
              className="rounded-lg border border-[#E2E8F0] px-2.5 py-1 text-xs font-medium text-[#0F172A] hover:bg-slate-50"
            >
              Inspect
            </button>
            {!isSelf && (
              <>
                {row.status === 'Active' ? (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        setConfirmAction({ user: row, nextStatus: 'Suspended', label: 'Suspend' })
                      }
                      className="inline-flex items-center gap-1 rounded-lg bg-red-50 px-2.5 py-1 text-xs font-medium text-[#DC2626] hover:bg-red-100"
                    >
                      <UserX className="h-3.5 w-3.5" />
                      Suspend
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setConfirmAction({
                          user: row,
                          nextStatus: 'Deactivated',
                          label: 'Deactivate',
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] px-2.5 py-1 text-xs font-medium text-[#64748B] hover:bg-slate-100"
                    >
                      <UserMinus className="h-3.5 w-3.5" />
                      Deactivate
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => executeStatusChange(row, 'Active')}
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-medium text-[#16A34A] hover:bg-emerald-100"
                  >
                    <UserCheck className="h-3.5 w-3.5" />
                    Reactivate
                  </button>
                )}
              </>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <AppLayout
      title="Manage Users"
      subtitle="Audit student and staff accounts, departments, roles, and account status"
      variant="admin"
    >
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <SearchBar
          value={query}
          onChange={(v) => {
            setQuery(v);
            setPage(1);
          }}
          placeholder="Search users by name, email, campus ID, or department..."
          className="w-full lg:max-w-md"
        />

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={departmentFilter}
            onChange={(e) => {
              setDepartmentFilter(e.target.value);
              setPage(1);
            }}
            className="cc-input w-auto py-2 text-xs font-medium"
            aria-label="Filter by department"
          >
            <option value="all">All Departments</option>
            {departments.map((dept) => (
              <option key={dept} value={dept}>
                {dept}
              </option>
            ))}
          </select>

          <select
            value={roleFilter}
            onChange={(e) => {
              setRoleFilter(e.target.value);
              setPage(1);
            }}
            className="cc-input w-auto py-2 text-xs font-medium"
            aria-label="Filter by role"
          >
            <option value="all">All Roles</option>
            <option value="student">Students</option>
            <option value="admin">Admins</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="cc-input w-auto py-2 text-xs font-medium"
            aria-label="Filter by account status"
          >
            <option value="all">All Statuses</option>
            <option value="Active">Active</option>
            <option value="Suspended">Suspended</option>
            <option value="Deactivated">Deactivated</option>
          </select>
        </div>
      </div>

      <DataTable columns={columns} data={paginated} />

      <Pagination
        currentPage={safePage}
        totalPages={totalPages}
        totalItems={filtered.length}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
      />

      {/* User Inspection Modal */}
      <Modal
        isOpen={Boolean(selectedUser)}
        onClose={() => setSelectedUser(null)}
        title={selectedUser?.name || 'User Profile'}
        subtitle={selectedUser?.email}
        footer={
          selectedUser && (
            <>
              {String(selectedUser.id) !== String(currentUser?.id) && (
                <button
                  type="button"
                  onClick={async () => {
                    const nextRole = selectedUser.role === 'admin' ? 'student' : 'admin';
                    await updateUserRole(selectedUser.id, nextRole, currentUser?.name);
                    setSelectedUser({ ...selectedUser, role: nextRole });
                    showToast({
                      title: 'Role updated',
                      message: `${selectedUser.name} is now ${nextRole}.`,
                      type: 'success',
                    });
                  }}
                  className="cc-btn-secondary"
                >
                  <Shield className="h-4 w-4 text-[#7C3AED]" />
                  {selectedUser.role === 'admin' ? 'Demote to Student' : 'Promote to Admin'}
                </button>
              )}
              <button
                type="button"
                onClick={() => setSelectedUser(null)}
                className="cc-btn-primary"
              >
                Done
              </button>
            </>
          )
        }
      >
        {selectedUser && (
          <div className="space-y-3 text-sm">
            <div className="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-4 text-xs">
              <div>
                <p className="text-[#64748B]">Campus ID</p>
                <p className="font-semibold text-[#0F172A] mt-0.5">
                  {selectedUser.studentId || '—'}
                </p>
              </div>
              <div>
                <p className="text-[#64748B]">Department</p>
                <p className="font-semibold text-[#0F172A] mt-0.5">
                  {selectedUser.department || '—'}
                </p>
              </div>
              <div>
                <p className="text-[#64748B]">Joined</p>
                <p className="font-semibold text-[#0F172A] mt-0.5">
                  {formatDate(selectedUser.joinedAt)}
                </p>
              </div>
              <div>
                <p className="text-[#64748B]">Activity</p>
                <p className="font-semibold text-[#0F172A] mt-0.5">
                  {selectedUser.reportsCount} reports · {selectedUser.claimsCount} claims
                </p>
              </div>
            </div>
            <p className="text-xs text-[#64748B] leading-relaxed">
              {selectedUser.bio || 'No bio provided.'}
            </p>
          </div>
        )}
      </Modal>

      {/* Suspend / Deactivate Confirmation Modal */}
      <Modal
        isOpen={Boolean(confirmAction)}
        onClose={() => setConfirmAction(null)}
        title={`${confirmAction?.label || 'Update'} Account`}
        subtitle="This action is logged in the platform Activity Logs."
        footer={
          <>
            <button
              type="button"
              onClick={() => setConfirmAction(null)}
              className="cc-btn-secondary"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={async () => {
                await executeStatusChange(confirmAction.user, confirmAction.nextStatus);
                setConfirmAction(null);
              }}
              className="cc-btn-danger"
            >
              Confirm {confirmAction?.label}
            </button>
          </>
        }
      >
        <p className="text-sm text-[#0F172A]">
          Are you sure you want to set <strong>{confirmAction?.user?.name}</strong> (
          {confirmAction?.user?.email}) to <strong>{confirmAction?.nextStatus}</strong>? They will
          lose access until reactivated by an administrator.
        </p>
      </Modal>
    </AppLayout>
  );
}
