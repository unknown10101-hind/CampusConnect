import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Activity,
  CheckCircle2,
  Clock,
  FileSearch,
  FolderOpen,
  PackagePlus,
  SearchCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AppLayout } from '../../components/AppLayout';
import { StatCard } from '../../components/StatCard';
import { StatusBadge } from '../../components/StatusBadge';
import { LoadingSkeleton } from '../../components/LoadingSkeleton';
import { EmptyState } from '../../components/EmptyState';
import { useAppData } from '../../hooks/useAppData';
import { formatRelativeTime } from '../../utils/formatters';

const PIE_COLORS = ['#4F46E5', '#7C3AED', '#16A34A', '#F59E0B', '#0EA5E9', '#EC4899', '#64748B'];

export function AdminDashboardPage() {
  const navigate = useNavigate();
  const { users, reports, claims, matches, logs, monthlyChart, adminDashboard, loading } =
    useAppData();

  const stats = adminDashboard?.stats;
  const totalUsersCount = stats?.totalUsers ?? users.length;
  const totalReportsCount = stats?.totalReports ?? reports.length;
  const lostCount = stats?.lostReports ?? reports.filter((r) => r.type === 'lost').length;
  const foundCount = stats?.foundReports ?? reports.filter((r) => r.type === 'found').length;
  const activeReportsCount =
    stats?.activeReports ??
    reports.filter((r) => ['Open', 'Matched', 'Claim Pending'].includes(r.status)).length;
  const pendingClaimsCount =
    stats?.pendingClaims ??
    claims.filter((c) => ['Pending', 'Under Review', 'More Info Requested'].includes(c.status))
      .length;
  const recoveredCount =
    stats?.recoveredReports ?? reports.filter((r) => r.status === 'Recovered').length;
  const activeMatchesCount =
    stats?.totalMatches ?? matches.filter((m) => m.status !== 'Dismissed').length;
  const recoveryRate =
    stats?.recoveryRate ??
    (totalReportsCount > 0 ? Math.round((recoveredCount / totalReportsCount) * 100) : 0);

  const chartMonthly = adminDashboard?.monthlyChart?.length
    ? adminDashboard.monthlyChart
    : monthlyChart;

  const categoryData = adminDashboard?.categoryDistribution?.length
    ? adminDashboard.categoryDistribution
    : Object.entries(
        reports.reduce((acc, r) => {
          const c = r.category || 'Other';
          acc[c] = (acc[c] || 0) + 1;
          return acc;
        }, {})
      ).map(([category, count]) => ({ category, count }));

  const recoveryChartData = [
    { name: 'Recovered', value: recoveredCount, color: '#16A34A' },
    { name: 'Active', value: activeReportsCount, color: '#4F46E5' },
    {
      name: 'Other / Closed',
      value: Math.max(0, totalReportsCount - recoveredCount - activeReportsCount),
      color: '#94A3B8',
    },
  ].filter((d) => d.value > 0);

  const recentLogs = adminDashboard?.recentLogs?.length ? adminDashboard.recentLogs : logs;

  return (
    <AppLayout
      title="Admin Dashboard"
      subtitle="Platform-wide analytics, recovery metrics, and live moderation overview"
      variant="admin"
    >
      {loading ? (
        <LoadingSkeleton variant="stats" count={4} />
      ) : (
        <>
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              title="Total Users"
              value={totalUsersCount}
              subtitle="Registered campus accounts"
              icon={Users}
              tone="indigo"
              onClick={() => navigate('/admin/users')}
            />
            <StatCard
              title="Total Reports"
              value={totalReportsCount}
              subtitle="All lost & found entries"
              icon={SearchCheck}
              tone="slate"
              onClick={() => navigate('/admin/reports')}
            />
            <StatCard
              title="Lost Reports"
              value={lostCount}
              subtitle="Submitted lost items"
              icon={FileSearch}
              tone="danger"
              onClick={() => navigate('/admin/reports?type=lost')}
            />
            <StatCard
              title="Found Reports"
              value={foundCount}
              subtitle="Logged found items"
              icon={PackagePlus}
              tone="success"
              onClick={() => navigate('/admin/reports?type=found')}
            />
          </section>

          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              title="Active Reports"
              value={activeReportsCount}
              subtitle="Open, matched & pending"
              icon={FolderOpen}
              tone="indigo"
              onClick={() => navigate('/admin/reports')}
            />
            <StatCard
              title="Pending Claims"
              value={pendingClaimsCount}
              subtitle="Awaiting staff verification"
              icon={Clock}
              tone="warning"
              onClick={() => navigate('/admin/claims')}
            />
            <StatCard
              title="Possible Matches"
              value={activeMatchesCount}
              subtitle="AI-generated pairs"
              icon={Sparkles}
              tone="purple"
              onClick={() => navigate('/admin/matches')}
            />
            <StatCard
              title="Recovered Items"
              value={recoveredCount}
              subtitle={`${recoveryRate}% resolution rate`}
              icon={CheckCircle2}
              tone="success"
              onClick={() => navigate('/admin/claims')}
            />
          </section>
        </>
      )}

      {/* Charts Row 1: Lost vs Found + Monthly Recovery Trend */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="cc-card p-5">
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-[#0F172A]">Lost vs Found Monthly Reports</h3>
            <p className="text-xs text-[#64748B]">6-month campus submission comparison</p>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartMonthly} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="month"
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
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="lost" name="Lost" fill="#4F46E5" radius={[6, 6, 0, 0]} />
                <Bar dataKey="found" name="Found" fill="#7C3AED" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="cc-card p-5">
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-[#0F172A]">Monthly Recovery Trend</h3>
            <p className="text-xs text-[#64748B]">Verified items returned to campus members</p>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartMonthly} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="month"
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
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Line
                  type="monotone"
                  dataKey="recovered"
                  name="Recovered Items"
                  stroke="#16A34A"
                  strokeWidth={2.5}
                  dot={{ r: 4, fill: '#16A34A' }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Charts Row 2: Category Distribution + Recovery Statistics */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="cc-card p-5">
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-[#0F172A]">Category Distribution</h3>
            <p className="text-xs text-[#64748B]">Reports grouped by item category</p>
          </div>
          {categoryData.length === 0 ? (
            <EmptyState
              title="No category data yet"
              description="Submitted reports will populate the category breakdown."
            />
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={categoryData}
                  layout="vertical"
                  margin={{ top: 4, right: 16, left: 20, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                  <XAxis
                    type="number"
                    tick={{ fill: '#64748B', fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                    allowDecimals={false}
                  />
                  <YAxis
                    type="category"
                    dataKey="category"
                    width={130}
                    tick={{ fill: '#0F172A', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '12px',
                      border: '1px solid #E2E8F0',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="count" name="Reports" fill="#4F46E5" radius={[0, 6, 6, 0]}>
                    {categoryData.map((_, idx) => (
                      <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="cc-card p-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-[#0F172A]">Recovery Statistics</h3>
              <p className="text-xs text-[#64748B]">Overall campus resolution breakdown</p>
            </div>
            <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-[#16A34A]">
              {recoveryRate}% Recovered
            </span>
          </div>
          {recoveryChartData.length === 0 ? (
            <EmptyState
              title="No recovery statistics yet"
              description="Reports and handovers will appear here once logged."
            />
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={recoveryChartData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={55}
                    outerRadius={85}
                    paddingAngle={3}
                  >
                    {recoveryChartData.map((entry, idx) => (
                      <Cell key={idx} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      borderRadius: '12px',
                      border: '1px solid #E2E8F0',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </section>

      {/* Recent Platform Activity */}
      <section className="cc-card p-5">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-[#4F46E5]" />
            <h3 className="text-sm font-semibold text-[#0F172A]">Recent Platform Activity</h3>
          </div>
          <Link
            to="/admin/logs"
            className="text-xs font-semibold text-[#4F46E5] hover:text-[#4338CA]"
          >
            Full Audit Log →
          </Link>
        </div>

        {recentLogs.length === 0 ? (
          <p className="text-xs text-[#64748B]">No recent platform activity recorded yet.</p>
        ) : (
          <div className="divide-y divide-[#E2E8F0]">
            {recentLogs.slice(0, 6).map((log) => (
              <div
                key={log.id}
                className="flex flex-col gap-1.5 py-3 sm:flex-row sm:items-center sm:justify-between first:pt-0 last:pb-0"
              >
                <div className="min-w-0">
                  <p className="text-sm text-[#0F172A]">
                    <span className="font-semibold">{log.actor}</span>{' '}
                    <span className="text-[#64748B]">{log.action}</span>{' '}
                    <span className="font-medium text-[#0F172A]">({log.target})</span>
                  </p>
                </div>
                <div className="flex items-center gap-2.5 shrink-0">
                  <StatusBadge status={log.severity} size="xs" />
                  <span className="text-xs text-[#64748B]">
                    {formatRelativeTime(log.timestamp)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </AppLayout>
  );
}
