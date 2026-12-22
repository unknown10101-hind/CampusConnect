import React from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  Bell,
  CheckSquare,
  Compass,
  FileCheck2,
  FileSearch,
  LayoutDashboard,
  LogOut,
  MessageSquareWarning,
  PackagePlus,
  SearchCheck,
  Settings,
  ShieldCheck,
  Sparkles,
  User,
  Users,
  X,
} from 'lucide-react';
import { BrandLogo } from '../assets/logo';
import { useAuth } from '../hooks/useAuth';
import { useAppData } from '../hooks/useAppData';
import { useToast } from '../hooks/useToast';

const USER_NAV = [
  { label: 'Dashboard', to: '/dashboard', icon: LayoutDashboard },
  { label: 'Report Lost', to: '/report-lost', icon: FileSearch },
  { label: 'Report Found', to: '/report-found', icon: PackagePlus },
  { label: 'Browse Items', to: '/browse', icon: Compass },
  { label: 'My Reports', to: '/my-activity?tab=lost', icon: FileCheck2, tab: 'reports' },
  { label: 'My Claims', to: '/my-activity?tab=claims', icon: CheckSquare, tab: 'claims' },
  { label: 'Notifications', to: '/notifications', icon: Bell, showUnread: true },
  { label: 'Profile', to: '/profile', icon: User },
];

const ADMIN_NAV = [
  { label: 'Dashboard', to: '/admin/dashboard', icon: LayoutDashboard },
  { label: 'Manage Users', to: '/admin/users', icon: Users },
  { label: 'Manage Reports', to: '/admin/reports', icon: SearchCheck },
  { label: 'AI Matches', to: '/admin/matches', icon: Sparkles },
  { label: 'Manage Claims', to: '/admin/claims', icon: ShieldCheck },
  { label: 'Moderation', to: '/admin/moderation', icon: MessageSquareWarning },
  { label: 'Activity Logs', to: '/admin/logs', icon: Activity },
  { label: 'Settings', to: '/admin/settings', icon: Settings },
];

export function Sidebar({ variant = 'user', mobileOpen, onClose }) {
  const { logout, user } = useAuth();
  const { notifications } = useAppData();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const unreadCount = notifications.filter((n) => !n.read).length;
  const navItems = variant === 'admin' ? ADMIN_NAV : USER_NAV;

  const handleLogout = async () => {
    await logout();
    showToast({ title: 'Signed out', message: 'You have been logged out safely.', type: 'info' });
    navigate('/login');
  };

  const isNavItemActive = (item) => {
    if (item.tab) {
      const params = new URLSearchParams(location.search);
      const currentTab = params.get('tab') || 'lost';
      if (item.tab === 'reports') {
        return location.pathname === '/my-activity' && (currentTab === 'lost' || currentTab === 'found' || currentTab === 'reports');
      }
      return location.pathname === '/my-activity' && currentTab === item.tab;
    }
    return location.pathname === item.to;
  };

  const content = (
    <div className="flex h-full flex-col bg-white border-r border-[#E2E8F0]">
      <div className="flex h-16 items-center justify-between border-b border-[#E2E8F0] px-5">
        <NavLink
          to={variant === 'admin' ? '/admin/dashboard' : '/dashboard'}
          onClick={onClose}
          className="flex items-center gap-2.5"
        >
          <BrandLogo className="h-8 w-8" />
          <div>
            <span className="block text-sm font-semibold tracking-tight text-[#0F172A]">
              CampusConnect
            </span>
            <span className="block text-[10px] font-medium uppercase tracking-wider text-[#4F46E5]">
              {variant === 'admin' ? 'Admin Console' : 'Smart AI Portal'}
            </span>
          </div>
        </NavLink>

        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-1.5 text-[#64748B] hover:bg-slate-100 lg:hidden"
          aria-label="Close navigation menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Sidebar Navigation">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = isNavItemActive(item);
          return (
            <NavLink
              key={item.label}
              to={item.to}
              onClick={onClose}
              className={`flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                active
                  ? 'bg-[#EEF2FF] text-[#4F46E5]'
                  : 'text-[#64748B] hover:bg-slate-50 hover:text-[#0F172A]'
              }`}
            >
              <span className="flex items-center gap-3">
                <Icon className={`h-4 w-4 ${active ? 'text-[#4F46E5]' : 'text-[#64748B]'}`} />
                {item.label}
              </span>
              {item.showUnread && unreadCount > 0 && (
                <span className="inline-flex h-5 min-w-[1.25rem] items-center justify-center rounded-full bg-[#4F46E5] px-1.5 text-[11px] font-semibold text-white">
                  {unreadCount}
                </span>
              )}
            </NavLink>
          );
        })}
      </nav>

      <div className="border-t border-[#E2E8F0] p-3 space-y-2">
        <div className="rounded-xl bg-slate-50 px-3 py-2.5">
          <p className="text-xs font-semibold text-[#0F172A] truncate">{user?.name || 'Guest'}</p>
          <p className="text-[11px] text-[#64748B] truncate">{user?.email || 'campus.edu'}</p>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-[#DC2626] hover:bg-red-50 transition-colors"
        >
          <LogOut className="h-4 w-4" />
          Logout
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block lg:w-64">
        {content}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
            onClick={onClose}
          />
          <aside className="relative z-50 h-full w-64 max-w-[80vw]">{content}</aside>
        </div>
      )}
    </>
  );
}
