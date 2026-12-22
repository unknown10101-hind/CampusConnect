import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bell, Menu, Plus, Shield, UserCheck } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useAppData } from '../hooks/useAppData';
import { useToast } from '../hooks/useToast';
import { getInitials } from '../utils/formatters';
import { USE_MOCK_DATA } from '../services/campusService';

export function Navbar({ title, subtitle, variant = 'user', onMenuClick }) {
  const { user, isAdmin, loginAsDemo } = useAuth();
  const { notifications } = useAppData();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const unreadCount = notifications.filter((n) => !n.read).length;

  const handleWorkspaceSwitch = () => {
    if (USE_MOCK_DATA) {
      if (variant === 'admin') {
        loginAsDemo('student');
        showToast({
          title: 'Switched to Student Workspace',
          message: 'Previewing portal as Aarav Mehta.',
          type: 'info',
        });
        navigate('/dashboard');
      } else {
        loginAsDemo('admin');
        showToast({
          title: 'Switched to Admin Console',
          message: 'Previewing admin tools as Dr. Priya Nair.',
          type: 'info',
        });
        navigate('/admin/dashboard');
      }
      return;
    }

    if (variant === 'admin') {
      navigate('/dashboard');
    } else if (isAdmin) {
      navigate('/admin/dashboard');
    }
  };

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-[#E2E8F0] bg-white/95 px-4 backdrop-blur sm:px-6">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onMenuClick}
          className="rounded-xl border border-[#E2E8F0] p-2 text-[#64748B] hover:bg-slate-50 hover:text-[#0F172A] lg:hidden"
          aria-label="Open navigation menu"
        >
          <Menu className="h-5 w-5" />
        </button>

        <div className="min-w-0">
          <h1 className="text-base font-semibold tracking-tight text-[#0F172A] truncate sm:text-lg">
            {title}
          </h1>
          {subtitle && (
            <p className="hidden text-xs text-[#64748B] truncate sm:block">{subtitle}</p>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2.5">
        {variant === 'user' && (
          <Link
            to="/report-lost"
            className="hidden sm:inline-flex items-center gap-1.5 rounded-xl bg-[#4F46E5] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#4338CA] transition-colors"
          >
            <Plus className="h-3.5 w-3.5" />
            New Report
          </Link>
        )}

        {(USE_MOCK_DATA || isAdmin) && (
          <button
            type="button"
            onClick={handleWorkspaceSwitch}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-slate-50 px-3 py-1.5 text-xs font-medium text-[#0F172A] hover:bg-slate-100 transition-colors"
            title="Switch between Student and Admin console"
          >
            {variant === 'admin' ? (
              <>
                <UserCheck className="h-3.5 w-3.5 text-[#4F46E5]" />
                <span className="hidden md:inline">Student View</span>
              </>
            ) : (
              <>
                <Shield className="h-3.5 w-3.5 text-[#7C3AED]" />
                <span className="hidden md:inline">Admin Console</span>
              </>
            )}
          </button>
        )}

        <Link
          to="/notifications"
          className="relative rounded-xl border border-[#E2E8F0] p-2 text-[#64748B] hover:bg-slate-50 hover:text-[#0F172A]"
          aria-label="Notifications"
        >
          <Bell className="h-4 w-4" />
          {unreadCount > 0 && (
            <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-[#DC2626]" />
          )}
        </Link>

        <Link
          to={variant === 'admin' ? '/admin/settings' : '/profile'}
          className="flex items-center gap-2 rounded-xl border border-[#E2E8F0] bg-white py-1 pl-1 pr-2.5 hover:bg-slate-50 transition-colors"
        >
          {user?.profileImage ? (
            <img
              src={user.profileImage}
              alt={user.name}
              className="h-7 w-7 rounded-lg object-cover border border-[#E2E8F0]"
            />
          ) : (
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#EEF2FF] text-xs font-semibold text-[#4F46E5]">
              {getInitials(user?.name)}
            </span>
          )}
          <span className="hidden text-xs font-medium text-[#0F172A] sm:inline">
            {user?.name?.split(' ')[0] || 'Account'}
          </span>
        </Link>
      </div>
    </header>
  );
}
