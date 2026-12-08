import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  Bot,
  CheckCircle2,
  FileText,
  GitMerge,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { adminAPI } from '../services/api';
import { useSocket } from '../context/SocketContext';
import StatusBadge from '../components/StatusBadge';
import { StaggerGrid } from '../components/StaggerGrid';
import { SkeletonGrid, SkeletonKPIs } from '../components/Skeletons';
import { formatCategoryLabel, formatDateTime, getScoreColor } from '../utils/constants';

const PIE_COLORS = ['#FF6500', '#16A34A', '#1F2937', '#F59E0B', '#64748B', '#DC2626'];

const AGENT_NAMES = [
  'all',
  'Agent Orchestrator',
  'Image Intelligence Agent',
  'Intelligent Matching Agent',
  'Ownership Verification Agent',
  'Notification Agent',
  'Recovery Coordination Agent',
];

export default function AdminDashboardPage() {
  const { liveAgentLogs } = useSocket();
  const [tab, setTab] = useState('overview');
  const [dashboard, setDashboard] = useState(null);
  const [reports, setReports] = useState([]);
  const [agentLogs, setAgentLogs] = useState([]);
  const [agentFilter, setAgentFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [actionBusy, setActionBusy] = useState('');

  const loadAll = async () => {
    setLoading(true);
    try {
      const [dashRes, repRes, logRes] = await Promise.all([
        adminAPI.getDashboard(),
        adminAPI.getReports(),
        adminAPI.getAgentLogs({ agentName: agentFilter }),
      ]);
      setDashboard(dashRes.data);
      setReports(repRes.data.reports || []);
      setAgentLogs(logRes.data.logs || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  useEffect(() => {
    adminAPI
      .getAgentLogs({ agentName: agentFilter })
      .then((res) => setAgentLogs(res.data.logs || []))
      .catch(() => {});
  }, [agentFilter]);

  const mergedLogs = React.useMemo(() => {
    const map = new Map();
    for (const l of [...liveAgentLogs, ...agentLogs]) {
      if (agentFilter !== 'all' && l.agentName !== agentFilter) continue;
      if (l._id && !map.has(l._id)) {
        map.set(l._id, l);
      }
    }
    return Array.from(map.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }, [liveAgentLogs, agentLogs, agentFilter]);

  const handleMatchDecision = async (matchId, status, approveHandover = false) => {
    setActionBusy(matchId);
    try {
      await adminAPI.updateMatchStatus(matchId, {
        status,
        approveHandover,
        adminNotes: `Updated by admin to ${status}`,
      });
      await loadAll();
    } catch (err) {
      console.error(err);
    } finally {
      setActionBusy('');
    }
  };

  if (loading && !dashboard) {
    return (
      <div className="max-w-6xl mx-auto px-5 sm:px-8 py-8 space-y-6">
        <SkeletonKPIs count={4} />
        <SkeletonGrid count={4} columns="grid sm:grid-cols-2 gap-6" />
      </div>
    );
  }

  const m = dashboard?.metrics || {};

  return (
    <div className="max-w-6xl mx-auto px-5 sm:px-8 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-[#FF6500] flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4" />
            Administrator Dashboard
          </span>
          <h1 className="text-2xl font-bold text-[#1F2937] mt-0.5">
            Analytics, Cases &amp; Agent Activity
          </h1>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex bg-white p-1 rounded-lg border border-[#E5E7EB]">
            {[
              { id: 'overview', label: 'Analytics & Matches' },
              { id: 'agents', label: `Agent Monitor (${mergedLogs.length})` },
              { id: 'reports', label: `All Reports (${reports.length})` },
            ].map((t) => (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                  tab === t.id ? 'bg-[#FF6500] text-white' : 'text-[#64748B] hover:text-[#1F2937]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <button
            onClick={loadAll}
            className="p-2 rounded-lg bg-white border border-[#E5E7EB] text-[#64748B] hover:text-[#1F2937] cursor-pointer"
            title="Refresh dashboard"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      <StaggerGrid className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        {[
          { label: 'Total Lost Items', value: m.totalLost ?? 0, color: 'text-[#DC2626]' },
          { label: 'Total Found Items', value: m.totalFound ?? 0, color: 'text-[#16A34A]' },
          { label: 'Potential Matches', value: m.potentialMatches ?? 0, color: 'text-[#FF6500]' },
          { label: 'Successful Recoveries', value: m.successfulRecoveries ?? 0, color: 'text-[#16A34A]' },
          { label: 'Pending Verifications', value: m.pendingVerifications ?? 0, color: 'text-[#F59E0B]' },
          { label: 'Admin Review Queue', value: m.adminReviewCount ?? 0, color: 'text-[#1F2937]' },
        ].map((card) => (
          <div key={card.label} className="saas-card p-4">
            <div className={`text-2xl font-extrabold ${card.color}`}>{card.value}</div>
            <div className="text-xs text-[#64748B] mt-1 font-medium">{card.label}</div>
          </div>
        ))}
      </StaggerGrid>

      {tab === 'overview' && (
        <div className="space-y-6">
          <div className="grid lg:grid-cols-2 gap-6">
            <div className="saas-card p-6">
              <h2 className="text-sm font-bold text-[#1F2937] mb-4">Reports by Category (Lost vs Found)</h2>
              <div className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={dashboard?.categoryStats || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                    <XAxis dataKey="category" stroke="#64748B" fontSize={11} />
                    <YAxis stroke="#64748B" fontSize={11} allowDecimals={false} />
                    <Tooltip
                      contentStyle={{ backgroundColor: '#FFFFFF', borderColor: '#E5E7EB', borderRadius: 10 }}
                    />
                    <Bar dataKey="lost" name="Lost" fill="#DC2626" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="found" name="Found" fill="#16A34A" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="saas-card p-6">
              <h2 className="text-sm font-bold text-[#1F2937] mb-4">Match Status Distribution</h2>
              <div className="h-60 flex items-center justify-center">
                {dashboard?.statusStats?.length ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={dashboard.statusStats}
                        dataKey="count"
                        nameKey="status"
                        cx="50%"
                        cy="50%"
                        innerRadius={48}
                        outerRadius={82}
                        paddingAngle={4}
                        label={({ status, count }) => `${status}: ${count}`}
                      >
                        {dashboard.statusStats.map((_, idx) => (
                          <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={{ backgroundColor: '#FFFFFF', borderColor: '#E5E7EB', borderRadius: 10 }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <span className="text-xs text-[#64748B]">No match data available yet.</span>
                )}
              </div>
            </div>
          </div>

          <div className="saas-card p-6 space-y-4">
            <h2 className="text-base font-bold text-[#1F2937] flex items-center gap-2">
              <GitMerge className="w-5 h-5 text-[#FF6500]" />
              Matches, Verifications &amp; Disputed Cases
            </h2>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-[#E5E7EB] text-xs text-[#64748B] uppercase">
                    <th className="py-3 px-3">Lost ↔ Found</th>
                    <th className="py-3 px-3">Confidence</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 px-3">Verification</th>
                    <th className="py-3 px-3 text-right">Admin Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E7EB]">
                  {(dashboard?.recentMatches || []).map((match) => (
                    <tr key={match._id} className="hover:bg-gray-50">
                      <td className="py-3 px-3">
                        <Link to={`/matches/${match._id}`} className="font-semibold text-[#1F2937] hover:text-[#FF6500]">
                          {match.lostItemId?.itemName} ↔ {match.foundItemId?.itemName}
                        </Link>
                        <div className="text-xs text-[#64748B]">
                          {match.lostItemId?.location} / {match.foundItemId?.location}
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <span className={`font-bold ${getScoreColor(match.overallScore)}`}>
                          {match.overallScore}%
                        </span>
                      </td>
                      <td className="py-3 px-3">
                        <StatusBadge status={match.status} size="xs" />
                      </td>
                      <td className="py-3 px-3">
                        <StatusBadge status={match.verificationStatus} size="xs" />
                      </td>
                      <td className="py-3 px-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {match.status !== 'Recovered' && (
                            <>
                              <button
                                disabled={actionBusy === match._id}
                                onClick={() => handleMatchDecision(match._id, 'Verification Passed', true)}
                                className="px-2.5 py-1 rounded-md bg-green-50 hover:bg-green-100 text-[#16A34A] border border-green-200 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                Approve
                              </button>
                              <button
                                disabled={actionBusy === match._id}
                                onClick={() => handleMatchDecision(match._id, 'Recovered', true)}
                                className="px-2.5 py-1 rounded-md bg-orange-50 hover:bg-orange-100 text-[#FF6500] border border-orange-200 text-xs font-semibold cursor-pointer"
                              >
                                Mark Recovered
                              </button>
                              <button
                                disabled={actionBusy === match._id}
                                onClick={() => handleMatchDecision(match._id, 'Rejected', false)}
                                className="px-2.5 py-1 rounded-md bg-red-50 hover:bg-red-100 text-[#DC2626] border border-red-200 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                              >
                                <XCircle className="w-3.5 h-3.5" />
                                Reject
                              </button>
                            </>
                          )}
                          <Link
                            to={`/matches/${match._id}`}
                            className="px-2.5 py-1 rounded-md bg-[#F3F4F6] hover:bg-gray-200 text-[#1F2937] text-xs font-semibold"
                          >
                            View
                          </Link>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'agents' && (
        <div className="saas-card p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-bold text-[#1F2937] flex items-center gap-2">
                <Activity className="w-5 h-5 text-[#16A34A]" />
                Live Multi-Agent Activity Telemetry
              </h2>
              <p className="text-xs text-[#64748B]">
                Real-time Socket.IO stream of agent executions, structured outputs, and latency.
              </p>
            </div>

            <select
              value={agentFilter}
              onChange={(e) => setAgentFilter(e.target.value)}
              className="px-3 py-2 rounded-lg bg-white border border-[#E5E7EB] text-[#1F2937] text-xs font-medium"
            >
              {AGENT_NAMES.map((name) => (
                <option key={name} value={name}>
                  {name === 'all' ? 'All Agents' : name}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2.5 max-h-[600px] overflow-y-auto pr-1">
            {mergedLogs.map((log) => (
              <div
                key={log._id || `${log.agentName}-${log.createdAt}`}
                className="p-4 rounded-xl bg-[#F3F4F6]/60 border border-[#E5E7EB] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1F2937]">
                      <Bot className="w-3.5 h-3.5 text-[#FF6500]" />
                      {log.agentName}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                        log.status === 'success'
                          ? 'bg-green-100 text-[#16A34A]'
                          : log.status === 'fallback'
                          ? 'bg-amber-100 text-amber-700'
                          : log.status === 'failed'
                          ? 'bg-red-100 text-[#DC2626]'
                          : 'bg-orange-100 text-[#FF6500]'
                      }`}
                    >
                      {log.status}
                    </span>
                    {log.inputReference && (
                      <span className="text-[11px] font-mono text-[#64748B]">{log.inputReference}</span>
                    )}
                  </div>
                  <p className="text-xs font-medium text-[#1F2937]">{log.task}</p>
                  <p className="text-xs text-[#64748B]">{log.outputSummary}</p>
                </div>

                <div className="text-right shrink-0 text-[11px] text-[#64748B]">
                  <div>{log.executionTime ? `${log.executionTime} ms` : '—'}</div>
                  <div>{formatDateTime(log.createdAt)}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'reports' && (
        <div className="saas-card p-6 space-y-4">
          <h2 className="text-base font-bold text-[#1F2937] flex items-center gap-2">
            <FileText className="w-5 h-5 text-[#FF6500]" />
            All Lost &amp; Found Reports
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[#E5E7EB] text-xs text-[#64748B] uppercase">
                  <th className="py-3 px-3">Type</th>
                  <th className="py-3 px-3">Item</th>
                  <th className="py-3 px-3">Category</th>
                  <th className="py-3 px-3">Location</th>
                  <th className="py-3 px-3">Reporter</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3">AI Source</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {reports.map((rep) => (
                  <tr key={rep._id} className="hover:bg-gray-50">
                    <td className="py-3 px-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-bold uppercase ${
                          rep.reportType === 'lost'
                            ? 'bg-[#DC2626] text-white'
                            : 'bg-[#16A34A] text-white'
                        }`}
                      >
                        {rep.reportType}
                      </span>
                    </td>
                    <td className="py-3 px-3">
                      <Link to={`/items/${rep._id}`} className="font-semibold text-[#1F2937] hover:text-[#FF6500]">
                        {rep.itemName}
                      </Link>
                    </td>
                    <td className="py-3 px-3 text-xs text-[#64748B]">{formatCategoryLabel(rep.category)}</td>
                    <td className="py-3 px-3 text-xs text-[#64748B]">{rep.location}</td>
                    <td className="py-3 px-3 text-xs text-[#64748B]">{rep.userId?.name || 'User'}</td>
                    <td className="py-3 px-3">
                      <StatusBadge status={rep.status} size="xs" />
                    </td>
                    <td className="py-3 px-3 text-xs font-semibold text-[#FF6500]">
                      {rep.aiAnalysis?.source || 'pending'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
