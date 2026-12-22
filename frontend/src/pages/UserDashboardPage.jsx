import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  FileSearch,
  PackagePlus,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AppLayout } from '../components/AppLayout';
import { StatCard } from '../components/StatCard';
import { ReportCard } from '../components/ReportCard';
import { MatchCard } from '../components/MatchCard';
import { LoadingSkeleton } from '../components/LoadingSkeleton';
import { EmptyState } from '../components/EmptyState';
import { StatusBadge } from '../components/StatusBadge';
import { useAuth } from '../hooks/useAuth';
import { useAppData } from '../hooks/useAppData';
import { formatRelativeTime } from '../utils/formatters';

export function UserDashboardPage() {
  const { user } = useAuth();
  const {
    reports,
    dashboardStats,
    matches,
    notifications,
    userActivityChart,
    loading,
    error,
    reload,
  } = useAppData();
  const navigate = useNavigate();

  const lostReports = reports.filter((r) => r.type === 'lost');
  const foundReports = reports.filter((r) => r.type === 'found');
  const recoveredReports = reports.filter((r) => r.status === 'Recovered');

  const totalLostCount = dashboardStats?.stats?.totalLost ?? lostReports.length;
  const totalFoundCount = dashboardStats?.stats?.totalFound ?? foundReports.length;
  const possibleMatchesCount =
    dashboardStats?.stats?.possibleMatches ??
    matches.filter((m) => m.status !== 'Dismissed').length;
  const recoveredItemsCount =
    dashboardStats?.stats?.recoveredItems ?? recoveredReports.length;

  const recentLost = dashboardStats?.recentLost ?? lostReports.slice(0, 3);
  const recentFound = dashboardStats?.recentFound ?? foundReports.slice(0, 3);
  const suggestedMatches =
    dashboardStats?.suggestedMatches ?? matches.filter((m) => m.status !== 'Dismissed').slice(0, 2);
  const recentActivity = dashboardStats?.recentNotifications ?? notifications.slice(0, 4);
  const chartData = dashboardStats?.weeklyActivity ?? userActivityChart;

  return (
    <AppLayout
      title="Dashboard"
      subtitle="Overview of campus lost & found reports, AI matches, and recovery progress"
      variant="user"
    >
      {error && (
        <div className="cc-card flex flex-wrap items-center justify-between gap-3 border-red-200 bg-red-50 px-5 py-4">
          <div className="flex items-center gap-2.5 text-sm font-medium text-[#DC2626]">
            <AlertCircle className="h-4 w-4" />
            {error}
          </div>
          <button type="button" onClick={reload} className="cc-btn-secondary py-1.5 text-xs">
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </button>
        </div>
      )}

      {/* Welcome Section */}
      <section className="cc-card p-6 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EEF2FF] px-2.5 py-1 text-[11px] font-semibold text-[#4F46E5]">
            <Sparkles className="h-3 w-3" />
            CampusConnect Smart Portal
          </span>
          <h2 className="mt-2.5 text-xl font-semibold tracking-tight text-[#0F172A]">
            Welcome back, {user?.name || 'Student'}
          </h2>
          <p className="mt-1 text-sm text-[#64748B]">
            Track your active campus reports, inspect potential matches, or submit a new lost or
            found item.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Link to="/report-lost" className="cc-btn-primary">
            <FileSearch className="h-4 w-4" />
            Report Lost Item
          </Link>
          <Link to="/report-found" className="cc-btn-secondary">
            <PackagePlus className="h-4 w-4 text-[#16A34A]" />
            Report Found Item
          </Link>
        </div>
      </section>

      {/* KPI Metrics */}
      {loading ? (
        <LoadingSkeleton variant="stats" count={4} />
      ) : (
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            title="Total Lost Reports"
            value={totalLostCount}
            subtitle="Across campus zones"
            icon={FileSearch}
            tone="danger"
            onClick={() => navigate('/browse?type=lost')}
          />
          <StatCard
            title="Total Found Reports"
            value={totalFoundCount}
            subtitle="Ready for verification"
            icon={PackagePlus}
            tone="indigo"
            onClick={() => navigate('/browse?type=found')}
          />
          <StatCard
            title="Possible Matches"
            value={possibleMatchesCount}
            subtitle="Queued & active pairs"
            icon={Sparkles}
            tone="purple"
            onClick={() => navigate('/my-activity?tab=lost')}
          />
          <StatCard
            title="Recovered Items"
            value={recoveredItemsCount}
            subtitle="Verified handoffs"
            icon={CheckCircle2}
            tone="success"
            onClick={() => navigate('/my-activity?tab=claims')}
          />
        </section>
      )}

      {/* Activity Chart + Recent Notifications */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="cc-card p-5 lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold text-[#0F172A]">Weekly Report Activity</h3>
              <p className="text-xs text-[#64748B]">Recent campus submissions across the week</p>
            </div>
            <Link
              to="/browse"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#4F46E5] hover:text-[#4338CA]"
            >
              Browse All
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
                <defs>
                  <linearGradient id="indigoFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#4F46E5" stopOpacity={0.18} />
                    <stop offset="95%" stopColor="#4F46E5" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="day"
                  tick={{ fill: '#64748B', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: '#64748B', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                  allowDecimals={false}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: '12px',
                    border: '1px solid #E2E8F0',
                    fontSize: '12px',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="reports"
                  name="Reports"
                  stroke="#4F46E5"
                  strokeWidth={2}
                  fill="url(#indigoFill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="cc-card p-5 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-[#0F172A]">Recent Notifications</h3>
            <Link
              to="/notifications"
              className="text-xs font-semibold text-[#4F46E5] hover:text-[#4338CA]"
            >
              View all
            </Link>
          </div>

          {recentActivity.length === 0 ? (
            <p className="text-xs text-[#64748B]">No recent notifications yet.</p>
          ) : (
            <ul className="divide-y divide-[#E2E8F0] flex-1">
              {recentActivity.map((item) => (
                <li key={item.id} className="py-3 first:pt-0 last:pb-0">
                  <Link to={item.link || '/notifications'} className="block group">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-[#0F172A] group-hover:text-[#4F46E5] truncate">
                        {item.title}
                      </p>
                      {!item.read && (
                        <span className="h-2 w-2 shrink-0 rounded-full bg-[#4F46E5]" />
                      )}
                    </div>
                    <p className="mt-1 text-xs text-[#64748B] line-clamp-2">{item.message}</p>
                    <p className="mt-1 text-[11px] text-slate-400">
                      {formatRelativeTime(item.createdAt)}
                    </p>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* Suggested Matches */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-semibold text-[#0F172A]">Possible Matches</h3>
            <p className="text-xs text-[#64748B]">
              Candidate lost and found pairings linked to your reports
            </p>
          </div>
          <Link
            to="/browse"
            className="text-xs font-semibold text-[#4F46E5] hover:text-[#4338CA]"
          >
            Explore Items
          </Link>
        </div>

        {loading ? (
          <LoadingSkeleton variant="cards" count={2} />
        ) : suggestedMatches.length === 0 ? (
          <EmptyState
            title="No matches detected yet"
            description="Reports are queued for matching. Check back once potential pairings appear."
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {suggestedMatches.map((match) => (
              <MatchCard
                key={match.id}
                match={match}
                lostReport={reports.find((r) => r.id === match.lostReportId)}
                foundReport={reports.find((r) => r.id === match.foundReportId)}
              />
            ))}
          </div>
        )}
      </section>

      {/* Recent Lost Items */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h3 className="text-base font-semibold text-[#0F172A]">Recent Lost Items</h3>
            <StatusBadge status="lost" label={`${totalLostCount} total`} size="xs" />
          </div>
          <Link
            to="/browse?type=lost"
            className="text-xs font-semibold text-[#4F46E5] hover:text-[#4338CA]"
          >
            See all lost
          </Link>
        </div>

        {loading ? (
          <LoadingSkeleton variant="cards" count={3} />
        ) : recentLost.length === 0 ? (
          <EmptyState title="No lost reports" description="No lost items have been reported yet." />
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {recentLost.map((report) => (
              <ReportCard key={report.id} report={report} />
            ))}
          </div>
        )}
      </section>

      {/* Recent Found Items */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h3 className="text-base font-semibold text-[#0F172A]">Recent Found Items</h3>
            <StatusBadge status="found" label={`${totalFoundCount} total`} size="xs" />
          </div>
          <Link
            to="/browse?type=found"
            className="text-xs font-semibold text-[#4F46E5] hover:text-[#4338CA]"
          >
            See all found
          </Link>
        </div>

        {loading ? (
          <LoadingSkeleton variant="cards" count={3} />
        ) : recentFound.length === 0 ? (
          <EmptyState title="No found reports" description="No found items have been logged yet." />
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {recentFound.map((report) => (
              <ReportCard key={report.id} report={report} />
            ))}
          </div>
        )}
      </section>
    </AppLayout>
  );
}
