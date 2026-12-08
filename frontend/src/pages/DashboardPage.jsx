import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Bell,
  CheckCircle2,
  FileText,
  GitMerge,
  PackageCheck,
  PlusCircle,
  Search,
  Sparkles,
} from 'lucide-react';
import { Area, AreaChart, ResponsiveContainer, Tooltip } from 'recharts';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { itemsAPI, matchesAPI, resolveImageUrl } from '../services/api';
import ItemCard from '../components/ItemCard';
import StatusBadge from '../components/StatusBadge';
import { StaggerGrid } from '../components/StaggerGrid';
import { SkeletonGrid, SkeletonKPIs } from '../components/Skeletons';
import { formatDateTime } from '../utils/constants';

export default function DashboardPage() {
  const { user } = useAuth();
  const { notifications, unreadCount } = useSocket();
  const navigate = useNavigate();

  const [reports, setReports] = useState([]);
  const [matches, setMatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [repRes, matchRes] = await Promise.all([itemsAPI.getMyReports(), matchesAPI.getAll()]);
        if (active) {
          setReports(repRes.data.items || []);
          setMatches(matchRes.data.matches || []);
        }
      } catch (err) {
        console.error(err);
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  const handleTopSearch = (e) => {
    e.preventDefault();
    navigate(searchQuery.trim() ? `/explore?q=${encodeURIComponent(searchQuery.trim())}` : '/explore');
  };

  const lostReports = reports.filter((r) => r.reportType === 'lost');
  const foundReports = reports.filter((r) => r.reportType === 'found');
  const recoveredCount =
    matches.filter((m) => m.status === 'Recovered').length ||
    reports.filter((r) => r.status === 'Recovered').length;

  const featuredMatch = matches[0] || null;

  // Build simple trend series from actual user match confidence scores for the Recovery Stats card
  const statsChartData =
    matches.length > 0
      ? matches.slice(0, 6).map((m, idx) => ({
          name: `M${idx + 1}`,
          score: m.overallScore,
        }))
      : [
          { name: 'Lost', score: lostReports.length * 20 },
          { name: 'Found', score: foundReports.length * 20 },
          { name: 'Recovered', score: recoveredCount * 25 },
        ];

  const initials = user?.name
    ? user.name
        .split(' ')
        .map((p) => p[0])
        .join('')
        .slice(0, 2)
        .toUpperCase()
    : 'U';

  return (
    <div className="max-w-6xl mx-auto px-5 sm:px-8 py-6 space-y-6">
      {/* Top Bar matching BidHub Screenshot 2 */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <form onSubmit={handleTopSearch} className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#64748B] absolute left-3.5 top-3" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search lost items, found reports..."
            className="w-full pl-10 pr-4 py-2 rounded-full bg-white border border-[#E5E7EB] text-sm text-[#1F2937] focus:outline-none focus:border-[#FF6500]"
          />
        </form>

        <div className="flex items-center gap-3">
          <Link
            to="/notifications"
            className="relative p-2 rounded-full bg-white border border-[#E5E7EB] text-[#64748B] hover:text-[#1F2937]"
            title="Notifications"
          >
            <Bell className="w-4 h-4" />
            {unreadCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-[#FF6500] text-white text-[10px] font-bold flex items-center justify-center">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </Link>

          <div className="px-3 py-1.5 rounded-full bg-white border border-[#E5E7EB] text-xs font-medium text-[#1F2937]">
            Active Matches: <span className="font-bold text-[#FF6500]">{matches.length}</span>
          </div>

          <div className="w-9 h-9 rounded-full bg-[#EC4899] text-white font-bold text-xs flex items-center justify-center">
            {initials}
          </div>
        </div>
      </div>

      {/* Welcome & Quick Actions */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#1F2937]">Welcome back, {user?.name}</h1>
          <p className="text-xs text-[#64748B] mt-0.5">
            Monitor your lost &amp; found items, verify ownership matches, and track recoveries.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <Link
            to="/report-lost"
            className="px-4 py-2 rounded-lg bg-[#FF6500] hover:bg-[#EA580C] text-white text-xs font-semibold flex items-center gap-1.5 transition-colors"
          >
            <PlusCircle className="w-3.5 h-3.5" />
            Report Lost Item
          </Link>
          <Link
            to="/report-found"
            className="px-4 py-2 rounded-lg bg-white hover:bg-gray-50 border border-[#E5E7EB] text-[#1F2937] text-xs font-semibold flex items-center gap-1.5 transition-colors"
          >
            <PackageCheck className="w-3.5 h-3.5 text-[#16A34A]" />
            Report Found Item
          </Link>
        </div>
      </div>

      {/* 4 Overview Statistics Cards */}
      {loading ? (
        <SkeletonKPIs count={4} />
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: 'Total Lost Items', value: lostReports.length, icon: FileText, accent: 'text-[#DC2626] bg-red-50' },
            { label: 'Total Found Items', value: foundReports.length, icon: PackageCheck, accent: 'text-[#16A34A] bg-green-50' },
            { label: 'Potential Matches', value: matches.length, icon: GitMerge, accent: 'text-[#FF6500] bg-orange-50' },
            { label: 'Successfully Recovered', value: recoveredCount, icon: CheckCircle2, accent: 'text-[#16A34A] bg-green-50' },
          ].map((stat) => {
            const Icon = stat.icon;
            return (
              <div key={stat.label} className="saas-card p-4 flex items-center justify-between">
                <div>
                  <p className="text-xs text-[#64748B] font-medium">{stat.label}</p>
                  <p className="text-2xl font-bold text-[#1F2937] mt-1">{stat.value}</p>
                </div>
                <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${stat.accent}`}>
                  <Icon className="w-5 h-5" />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* BidHub Screenshot 2 Style 3-Column Overview Row */}
      {!loading && (
        <div className="grid lg:grid-cols-12 gap-5">
          {/* Left Featured Match / Item Card (6 cols) */}
          <div className="lg:col-span-6 saas-card p-5 flex flex-col justify-between gap-4">
            {featuredMatch ? (
              <>
                <div className="h-44 rounded-lg overflow-hidden bg-gray-100 border border-[#E5E7EB]">
                  <img
                    src={resolveImageUrl(
                      featuredMatch.foundItemId?.images?.[0]?.url ||
                        featuredMatch.lostItemId?.images?.[0]?.url
                    )}
                    alt={featuredMatch.lostItemId?.itemName}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <h2 className="text-base font-bold text-[#1F2937]">
                      {featuredMatch.lostItemId?.itemName} ↔ {featuredMatch.foundItemId?.itemName}
                    </h2>
                    <StatusBadge status={featuredMatch.status} size="xs" />
                  </div>
                  <p className="text-xs text-[#64748B] line-clamp-2">{featuredMatch.matchExplanation}</p>
                  <div className="flex items-center justify-between pt-1">
                    <div>
                      <span className="text-[11px] text-[#64748B] block">Potential Match</span>
                      <span className="text-lg font-bold text-[#1F2937]">{featuredMatch.overallScore}% Similarity</span>
                    </div>
                    <div className="flex gap-2">
                      <Link
                        to={`/matches/${featuredMatch._id}`}
                        className="px-3.5 py-2 rounded-lg border border-[#E5E7EB] bg-white hover:bg-gray-50 text-xs font-semibold text-[#1F2937]"
                      >
                        View Match
                      </Link>
                      {featuredMatch.verificationStatus === 'Pending' && (
                        <Link
                          to={`/verification/${featuredMatch._id}`}
                          className="px-3.5 py-2 rounded-lg bg-[#FF6500] hover:bg-[#EA580C] text-xs font-semibold text-white flex items-center gap-1"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          Verify Ownership
                        </Link>
                      )}
                    </div>
                  </div>
                </div>
              </>
            ) : (
              <div className="py-16 text-center space-y-2">
                <p className="text-sm font-semibold text-[#1F2937]">No Potential Matches Yet</p>
                <p className="text-xs text-[#64748B]">
                  Submit a lost or found report and we&apos;ll notify you automatically if a potential match is found.
                </p>
              </div>
            )}
          </div>

          {/* Middle Recent Activity Card (3 cols) */}
          <div className="lg:col-span-3 saas-card p-5 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-bold text-[#1F2937]">Recent Activity</h2>
                <Link to="/notifications" className="text-[11px] font-semibold text-[#FF6500]">
                  View all
                </Link>
              </div>

              {notifications.length === 0 ? (
                <p className="text-xs text-[#64748B] py-6 text-center">No recent notifications.</p>
              ) : (
                <div className="space-y-3">
                  {notifications.slice(0, 4).map((n) => (
                    <div key={n._id} className="flex items-start gap-2.5 text-xs">
                      <div className="w-7 h-7 rounded-full bg-orange-50 text-[#FF6500] flex items-center justify-center shrink-0">
                        <Bell className="w-3.5 h-3.5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-[#1F2937] truncate">{n.title}</p>
                        <p className="text-[11px] text-[#64748B] truncate">{formatDateTime(n.createdAt)}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right Recovery Stats Card (3 cols) */}
          <div className="lg:col-span-3 saas-card p-5 flex flex-col justify-between">
            <div>
              <h2 className="text-sm font-bold text-[#1F2937] mb-3">Recovery Stats</h2>
              <div className="h-28 rounded-lg bg-gradient-to-b from-orange-50 to-amber-50/40 border border-orange-100 p-2">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={statsChartData}>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        borderColor: '#E5E7EB',
                        borderRadius: 8,
                        fontSize: 11,
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="score"
                      stroke="#FF6500"
                      strokeWidth={2}
                      fill="#FF6500"
                      fillOpacity={0.18}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="space-y-2 pt-3 text-xs">
              <div className="flex justify-between">
                <span className="text-[#64748B]">Lost Reports</span>
                <span className="font-bold text-[#1F2937]">{lostReports.length}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#64748B]">Found Reports</span>
                <span className="font-bold text-[#1F2937]">{foundReports.length}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#64748B]">Recovered</span>
                <span className="font-bold text-[#16A34A]">{recoveredCount}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Recent Lost & Found Reports */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-[#1F2937]">Your Recent Reports</h2>
          <Link to="/my-reports" className="text-xs font-semibold text-[#FF6500] hover:text-[#EA580C]">
            View all reports →
          </Link>
        </div>

        {loading ? (
          <SkeletonGrid count={4} />
        ) : reports.length === 0 ? (
          <div className="saas-card p-8 text-center text-sm text-[#64748B]">
            You haven&apos;t submitted any reports yet.
          </div>
        ) : (
          <StaggerGrid>
            {reports.slice(0, 4).map((item) => (
              <ItemCard key={item._id} item={item} />
            ))}
          </StaggerGrid>
        )}
      </section>
    </div>
  );
}
