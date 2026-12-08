import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  Bot,
  CheckCircle2,
  ClipboardList,
  FileText,
  Flag,
  GitMerge,
  RefreshCw,
  Scale,
  ShieldCheck,
  Trash2,
  UserCheck,
  Users,
  UserX,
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
import { useMessages } from '../context/MessageContext';
import StatusBadge from '../components/StatusBadge';
import { StaggerGrid } from '../components/StaggerGrid';
import { SkeletonGrid, SkeletonKPIs } from '../components/Skeletons';
import { formatCategoryLabel, formatDateTime, getScoreColor } from '../utils/constants';
import { getSafeErrorMessage } from '../utils/messages';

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
  const { notify } = useMessages();
  const [tab, setTab] = useState('attention');
  const [dashboard, setDashboard] = useState(null);
  const [attention, setAttention] = useState(null);
  const [reports, setReports] = useState([]);
  const [users, setUsers] = useState([]);
  const [disputes, setDisputes] = useState([]);
  const [agentLogs, setAgentLogs] = useState([]);
  const [adminLogs, setAdminLogs] = useState([]);
  const [agentFilter, setAgentFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [actionBusy, setActionBusy] = useState('');
  const [reasonInputs, setReasonInputs] = useState({});

  const [partialError, setPartialError] = useState('');

  const loadAll = async () => {
    setLoading(true);
    setPartialError('');
    try {
      const results = await Promise.allSettled([
        adminAPI.getDashboard(),
        adminAPI.getAttention(),
        adminAPI.getReports(),
        adminAPI.getUsers(),
        adminAPI.getDisputes(),
        adminAPI.getAgentLogs({ agentName: agentFilter }),
        adminAPI.getActivityLogs(),
      ]);

      const [dashRes, attRes, repRes, userRes, dispRes, logRes, actRes] = results;
      const failedEndpoints = [];

      if (dashRes.status === 'fulfilled') setDashboard(dashRes.value.data);
      else failedEndpoints.push('dashboard metrics');

      if (attRes.status === 'fulfilled') setAttention(attRes.value.data);
      else failedEndpoints.push('attention queue');

      if (repRes.status === 'fulfilled') setReports(repRes.value.data.reports || []);
      else failedEndpoints.push('reports');

      if (userRes.status === 'fulfilled') setUsers(userRes.value.data.users || []);
      else failedEndpoints.push('users');

      if (dispRes.status === 'fulfilled') setDisputes(dispRes.value.data.disputes || []);
      else failedEndpoints.push('disputes');

      if (logRes.status === 'fulfilled') setAgentLogs(logRes.value.data.logs || []);
      else failedEndpoints.push('agent logs');

      if (actRes.status === 'fulfilled') setAdminLogs(actRes.value.data.logs || []);
      else failedEndpoints.push('activity logs');

      if (failedEndpoints.length === results.length) {
        notify.error(getSafeErrorMessage(dashRes.reason, 'general'), 'Admin Dashboard');
      } else if (failedEndpoints.length > 0) {
        const firstErr = results.find((r) => r.status === 'rejected')?.reason;
        const is404 = firstErr?.response?.status === 404;
        setPartialError(
          is404
            ? `Some admin endpoints (${failedEndpoints.join(', ')}) returned 404 from the current API server. Deploy the latest backend changes or point VITE_API_URL to your local backend.`
            : `Could not load: ${failedEndpoints.join(', ')}.`
        );
      }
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

  const setReason = (key, val) => setReasonInputs((prev) => ({ ...prev, [key]: val }));

  const handleMatchDecision = async (matchId, status, approveHandover = false) => {
    setActionBusy(matchId);
    try {
      await adminAPI.updateMatchStatus(matchId, {
        status,
        approveHandover,
        adminNotes: `Updated by admin to ${status}`,
      });
      notify.success(`Match updated to ${status}.`, 'Admin Action');
      await loadAll();
    } catch (err) {
      notify.error(getSafeErrorMessage(err, 'general'), 'Match Action');
    } finally {
      setActionBusy('');
    }
  };

  const handleRemoveReport = async (reportId) => {
    const reason = (reasonInputs[`rep-${reportId}`] || 'Invalid, misleading, or duplicate report').trim();
    setActionBusy(reportId);
    try {
      await adminAPI.removeReport(reportId, reason);
      notify.success('Invalid report removed and reporter notified.', 'Report Removed');
      await loadAll();
    } catch (err) {
      notify.error(getSafeErrorMessage(err, 'general'), 'Remove Report');
    } finally {
      setActionBusy('');
    }
  };

  const handleDismissFlag = async (reportId) => {
    setActionBusy(reportId);
    try {
      await adminAPI.dismissFlag(reportId, 'Verified legitimate report');
      notify.info('Flag dismissed.', 'Flag Reviewed');
      await loadAll();
    } catch (err) {
      notify.error(getSafeErrorMessage(err, 'general'), 'Dismiss Flag');
    } finally {
      setActionBusy('');
    }
  };

  const handleSuspendUser = async (userId) => {
    const reason = (reasonInputs[`user-${userId}`] || 'Repeated fake or suspicious reports').trim();
    setActionBusy(userId);
    try {
      await adminAPI.suspendUser(userId, reason);
      notify.warning('User account suspended.', 'User Management');
      await loadAll();
    } catch (err) {
      notify.error(getSafeErrorMessage(err, 'general'), 'Suspend User');
    } finally {
      setActionBusy('');
    }
  };

  const handleReactivateUser = async (userId) => {
    setActionBusy(userId);
    try {
      await adminAPI.reactivateUser(userId, 'Account reinstated after admin review');
      notify.success('User account reactivated.', 'User Management');
      await loadAll();
    } catch (err) {
      notify.error(getSafeErrorMessage(err, 'general'), 'Reactivate User');
    } finally {
      setActionBusy('');
    }
  };

  const handleResolveDispute = async (disputeId, decision, matchStatus) => {
    const reason = (reasonInputs[`disp-${disputeId}`] || `${decision} after reviewing submitted evidence`).trim();
    setActionBusy(disputeId);
    try {
      await adminAPI.resolveDispute(disputeId, {
        status: decision === 'Dismissed' ? 'Dismissed' : 'Resolved',
        adminDecision: decision,
        decisionReason: reason,
        matchStatus,
      });
      notify.success(`Case marked ${decision}.`, 'Dispute Resolved');
      await loadAll();
    } catch (err) {
      notify.error(getSafeErrorMessage(err, 'general'), 'Resolve Dispute');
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
  const attSummary = attention?.summary || {};
  const totalAttention = (attSummary.flaggedCount || 0) + (attSummary.disputesCount || 0) + (attSummary.aiIssuesCount || 0);

  return (
    <div className="max-w-6xl mx-auto px-5 sm:px-8 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-[#FF6500] flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4" />
            Administrator Command Center
          </span>
          <h1 className="text-2xl font-bold text-[#1F2937] mt-0.5">
            Moderation, Disputes, AI Issues &amp; Analytics
          </h1>
        </div>

        <button
          onClick={loadAll}
          className="px-3 py-2 rounded-lg bg-white border border-[#E5E7EB] text-xs font-semibold text-[#1F2937] hover:bg-gray-50 flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Refresh
        </button>
      </div>

      {partialError && (
        <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{partialError}</span>
        </div>
      )}

      {/* KPI Cards */}
      <StaggerGrid className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-8 gap-3">
        {[
          { label: 'Lost Items', value: m.totalLost ?? 0, color: 'text-[#DC2626]' },
          { label: 'Found Items', value: m.totalFound ?? 0, color: 'text-[#16A34A]' },
          { label: 'Potential Matches', value: m.potentialMatches ?? 0, color: 'text-[#FF6500]' },
          { label: 'Recovered', value: m.successfulRecoveries ?? 0, color: 'text-[#16A34A]' },
          { label: 'Flagged Reports', value: m.flaggedReportsCount ?? 0, color: 'text-[#DC2626]' },
          { label: 'Open Disputes', value: m.openDisputesCount ?? 0, color: 'text-[#F59E0B]' },
          { label: 'Vision Analyzed', value: m.visionAnalyzedCount ?? 0, color: 'text-[#16A34A]' },
          { label: 'AI Issues', value: (m.visionFallbackCount ?? 0) + (m.agentFailuresCount ?? 0), color: 'text-[#DC2626]' },
        ].map((card) => (
          <div key={card.label} className="saas-card p-3.5">
            <div className={`text-xl font-extrabold ${card.color}`}>{card.value}</div>
            <div className="text-[11px] text-[#64748B] mt-1 font-medium">{card.label}</div>
          </div>
        ))}
      </StaggerGrid>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-1.5 bg-white p-1.5 rounded-xl border border-[#E5E7EB]">
        {[
          { id: 'attention', label: `Attention Queue (${totalAttention})` },
          { id: 'overview', label: 'Analytics & Matches' },
          { id: 'flagged', label: `Flagged & Reports (${reports.length})` },
          { id: 'users', label: `Users (${users.length})` },
          { id: 'disputes', label: `Disputes & AI Issues (${disputes.length})` },
          { id: 'adminLogs', label: `Admin Logs (${adminLogs.length})` },
          { id: 'agents', label: `Agent Monitor (${mergedLogs.length})` },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
              tab === t.id ? 'bg-[#FF6500] text-white' : 'text-[#64748B] hover:text-[#1F2937]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: REPORTS REQUIRING ATTENTION */}
      {tab === 'attention' && (
        <div className="space-y-6">
          <div className="grid md:grid-cols-3 gap-4">
            <div className="saas-card p-5 border-red-200">
              <div className="flex items-center gap-2 text-[#DC2626] text-xs font-bold uppercase">
                <Flag className="w-4 h-4" />
                Flagged Reports
              </div>
              <p className="text-2xl font-extrabold text-[#1F2937] mt-1">{attSummary.flaggedCount || 0}</p>
              <p className="text-xs text-[#64748B] mt-1">Suspicious, spam, or misleading reports needing review.</p>
            </div>
            <div className="saas-card p-5 border-amber-200">
              <div className="flex items-center gap-2 text-[#F59E0B] text-xs font-bold uppercase">
                <Scale className="w-4 h-4" />
                Unresolved Disputes
              </div>
              <p className="text-2xl font-extrabold text-[#1F2937] mt-1">{attSummary.disputesCount || 0}</p>
              <p className="text-xs text-[#64748B] mt-1">Multi-claimant and ownership disputes requiring decision.</p>
            </div>
            <div className="saas-card p-5 border-orange-200">
              <div className="flex items-center gap-2 text-[#FF6500] text-xs font-bold uppercase">
                <AlertTriangle className="w-4 h-4" />
                AI Processing Issues
              </div>
              <p className="text-2xl font-extrabold text-[#1F2937] mt-1">{attSummary.aiIssuesCount || 0}</p>
              <p className="text-xs text-[#64748B] mt-1">Incorrect matches, failed image recognition, or agent failures.</p>
            </div>
          </div>

          {/* Flagged Items Quick Action List */}
          <div className="saas-card p-6 space-y-4">
            <h2 className="text-sm font-bold text-[#1F2937]">Priority Items Requiring Intervention</h2>
            {totalAttention === 0 ? (
              <p className="text-xs text-[#64748B] py-6 text-center">
                No flagged reports, unresolved disputes, or AI processing failures right now.
              </p>
            ) : (
              <div className="space-y-3">
                {(attention?.flaggedReports || []).map((rep) => (
                  <div key={rep._id} className="p-4 rounded-xl bg-red-50/50 border border-red-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <span className="text-[11px] font-bold uppercase text-[#DC2626]">Flagged Report ({rep.flagCount} flag(s))</span>
                      <p className="text-sm font-bold text-[#1F2937]">{rep.itemName} ({rep.reportType})</p>
                      <p className="text-xs text-[#64748B]">
                        Reporter: {rep.userId?.name} • Reason: {rep.flags?.[0]?.reason || 'Flagged suspicious'}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        disabled={actionBusy === rep._id}
                        onClick={() => handleRemoveReport(rep._id)}
                        className="px-3 py-1.5 rounded-lg bg-[#DC2626] text-white text-xs font-semibold cursor-pointer"
                      >
                        Remove Report
                      </button>
                      <button
                        disabled={actionBusy === rep._id}
                        onClick={() => handleDismissFlag(rep._id)}
                        className="px-3 py-1.5 rounded-lg bg-white border border-[#E5E7EB] text-xs font-semibold text-[#1F2937] cursor-pointer"
                      >
                        Dismiss Flag
                      </button>
                    </div>
                  </div>
                ))}

                {(attention?.unresolvedDisputes || []).map((d) => (
                  <div key={d._id} className="p-4 rounded-xl bg-amber-50/50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <span className="text-[11px] font-bold uppercase text-amber-800">{d.type.replace('_', ' ')}</span>
                      <p className="text-sm font-bold text-[#1F2937]">{d.foundItemId?.itemName || 'Disputed Item'}</p>
                      <p className="text-xs text-[#64748B]">{d.description}</p>
                    </div>
                    <button
                      onClick={() => setTab('disputes')}
                      className="px-3 py-1.5 rounded-lg bg-[#FF6500] text-white text-xs font-semibold cursor-pointer shrink-0"
                    >
                      Review Case →
                    </button>
                  </div>
                ))}

                {(attention?.aiIssues?.failedImageReports || []).map((rep) => (
                  <div key={rep._id} className="p-4 rounded-xl bg-orange-50/50 border border-orange-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <span className="text-[11px] font-bold uppercase text-[#FF6500]">Image Recognition Fallback</span>
                      <p className="text-sm font-bold text-[#1F2937]">{rep.itemName}</p>
                      <p className="text-xs text-[#64748B]">
                        {rep.aiAnalysis?.errorMessage || 'Image could not be processed by Gemini Vision.'}
                      </p>
                    </div>
                    <Link
                      to={`/items/${rep._id}`}
                      className="px-3 py-1.5 rounded-lg bg-white border border-[#E5E7EB] text-xs font-semibold text-[#1F2937]"
                    >
                      Inspect Item
                    </Link>
                  </div>
                ))}

                {(attention?.aiIssues?.failedAgentLogs || []).map((log) => (
                  <div key={log._id} className="p-4 rounded-xl bg-red-50/40 border border-red-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <span className="text-[11px] font-bold uppercase text-[#DC2626]">Agent Failure • {log.agentName}</span>
                      <p className="text-sm font-bold text-[#1F2937]">{log.task}</p>
                      <p className="text-xs text-[#64748B]">{log.outputSummary}</p>
                    </div>
                    <button
                      onClick={() => setTab('agents')}
                      className="px-3 py-1.5 rounded-lg bg-white border border-[#E5E7EB] text-xs font-semibold text-[#1F2937] cursor-pointer shrink-0"
                    >
                      View Telemetry
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: ANALYTICS & MATCHES */}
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
                    <Tooltip contentStyle={{ backgroundColor: '#FFFFFF', borderColor: '#E5E7EB', borderRadius: 10 }} />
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
                      <Tooltip contentStyle={{ backgroundColor: '#FFFFFF', borderColor: '#E5E7EB', borderRadius: 10 }} />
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
              Recent Matches (Intervention Only for Exceptional Cases)
            </h2>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-[#E5E7EB] text-xs text-[#64748B] uppercase">
                    <th className="py-3 px-3">Lost ↔ Found</th>
                    <th className="py-3 px-3">Score</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 px-3">Verification</th>
                    <th className="py-3 px-3 text-right">Actions</th>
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
                      <td className="py-3 px-3"><StatusBadge status={match.status} size="xs" /></td>
                      <td className="py-3 px-3"><StatusBadge status={match.verificationStatus} size="xs" /></td>
                      <td className="py-3 px-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {match.status === 'Admin Review' && (
                            <>
                              <button
                                disabled={actionBusy === match._id}
                                onClick={() => handleMatchDecision(match._id, 'Verification Passed', true)}
                                className="px-2.5 py-1 rounded-md bg-green-50 text-[#16A34A] border border-green-200 text-xs font-semibold cursor-pointer"
                              >
                                Approve
                              </button>
                              <button
                                disabled={actionBusy === match._id}
                                onClick={() => handleMatchDecision(match._id, 'Rejected', false)}
                                className="px-2.5 py-1 rounded-md bg-red-50 text-[#DC2626] border border-red-200 text-xs font-semibold cursor-pointer"
                              >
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

      {/* TAB 3: FLAGGED & ALL REPORTS */}
      {tab === 'flagged' && (
        <div className="saas-card p-6 space-y-4">
          <h2 className="text-base font-bold text-[#1F2937] flex items-center gap-2">
            <FileText className="w-5 h-5 text-[#FF6500]" />
            Reports Moderation &amp; Internal AI Recognition Details
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[#E5E7EB] text-xs text-[#64748B] uppercase">
                  <th className="py-3 px-3">Item &amp; Flags</th>
                  <th className="py-3 px-3">Reporter</th>
                  <th className="py-3 px-3">AI Analysis</th>
                  <th className="py-3 px-3">Removal Reason</th>
                  <th className="py-3 px-3 text-right">Moderation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {reports.map((rep) => {
                  const ai = rep.aiAnalysis || {};
                  const isAccurateVision = ai.source === 'gemini-vision' || ai.source === 'seed-verified';
                  const hasFailedImg = rep.images?.length > 0 && ai.source === 'fallback';
                  return (
                    <tr key={rep._id} className="hover:bg-gray-50 align-top">
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-2">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${rep.reportType === 'lost' ? 'bg-[#DC2626] text-white' : 'bg-[#16A34A] text-white'}`}>
                            {rep.reportType}
                          </span>
                          <Link to={`/items/${rep._id}`} className="font-semibold text-[#1F2937] hover:text-[#FF6500]">
                            {rep.itemName}
                          </Link>
                        </div>
                        <div className="text-[11px] text-[#64748B] mt-1">
                          {formatCategoryLabel(rep.category)} • {rep.location}
                        </div>
                        {rep.isFlagged && (
                          <div className="mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded bg-red-50 text-[#DC2626] text-[11px] font-semibold">
                            <Flag className="w-3 h-3" />
                            Flagged ({rep.flagCount}): {rep.flags?.[0]?.reason}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-3 text-xs text-[#64748B]">
                        <div className="font-medium text-[#1F2937]">{rep.userId?.name || 'User'}</div>
                        <div>{rep.userId?.email}</div>
                      </td>
                      <td className="py-3 px-3 text-xs max-w-xs">
                        <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold mb-1 ${
                          isAccurateVision ? 'bg-green-50 text-[#16A34A]' : hasFailedImg ? 'bg-red-50 text-[#DC2626]' : 'bg-gray-100 text-[#64748B]'
                        }`}>
                          {isAccurateVision ? `Vision (${Math.round((ai.confidence || 0) * 100)}%)` : hasFailedImg ? 'Vision Failed' : 'Metadata Only'}
                        </span>
                        {ai.object && <div className="text-[#1F2937] font-medium">{ai.object} ({ai.color})</div>}
                        {ai.errorMessage && <div className="text-[11px] text-[#DC2626]">{ai.errorMessage}</div>}
                      </td>
                      <td className="py-3 px-3">
                        <input
                          type="text"
                          value={reasonInputs[`rep-${rep._id}`] || ''}
                          onChange={(e) => setReason(`rep-${rep._id}`, e.target.value)}
                          placeholder="Reason for removal..."
                          className="w-40 px-2.5 py-1.5 rounded-lg bg-white border border-[#E5E7EB] text-xs"
                        />
                      </td>
                      <td className="py-3 px-3 text-right space-x-1.5 whitespace-nowrap">
                        {rep.isFlagged && (
                          <button
                            disabled={actionBusy === rep._id}
                            onClick={() => handleDismissFlag(rep._id)}
                            className="px-2.5 py-1.5 rounded-lg bg-white border border-[#E5E7EB] text-xs font-semibold text-[#1F2937] cursor-pointer"
                          >
                            Dismiss Flag
                          </button>
                        )}
                        <button
                          disabled={actionBusy === rep._id}
                          onClick={() => handleRemoveReport(rep._id)}
                          className="px-2.5 py-1.5 rounded-lg bg-[#DC2626] text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                          Remove
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: USER MANAGEMENT */}
      {tab === 'users' && (
        <div className="saas-card p-6 space-y-4">
          <h2 className="text-base font-bold text-[#1F2937] flex items-center gap-2">
            <Users className="w-5 h-5 text-[#FF6500]" />
            User Management &amp; Suspicious Activity
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[#E5E7EB] text-xs text-[#64748B] uppercase">
                  <th className="py-3 px-3">User</th>
                  <th className="py-3 px-3">Role</th>
                  <th className="py-3 px-3">Activity</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3">Reason</th>
                  <th className="py-3 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {users.map((u) => (
                  <tr key={u._id} className="hover:bg-gray-50">
                    <td className="py-3 px-3">
                      <div className="font-semibold text-[#1F2937]">{u.name}</div>
                      <div className="text-xs text-[#64748B]">{u.email}</div>
                    </td>
                    <td className="py-3 px-3 text-xs capitalize text-[#64748B]">{u.role}</td>
                    <td className="py-3 px-3 text-xs text-[#64748B]">
                      {u.totalReports} reports •{' '}
                      <span className={u.flaggedReports > 0 ? 'text-[#DC2626] font-bold' : ''}>
                        {u.flaggedReports} flagged
                      </span>{' '}
                      • {u.removedReports} removed
                    </td>
                    <td className="py-3 px-3">
                      <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${u.isSuspended ? 'bg-red-50 text-[#DC2626]' : 'bg-green-50 text-[#16A34A]'}`}>
                        {u.isSuspended ? 'Suspended' : 'Active'}
                      </span>
                      {u.suspensionReason && (
                        <div className="text-[11px] text-[#DC2626] mt-0.5">{u.suspensionReason}</div>
                      )}
                    </td>
                    <td className="py-3 px-3">
                      {u.role !== 'admin' && !u.isSuspended && (
                        <input
                          type="text"
                          value={reasonInputs[`user-${u._id}`] || ''}
                          onChange={(e) => setReason(`user-${u._id}`, e.target.value)}
                          placeholder="Suspension reason..."
                          className="w-40 px-2.5 py-1.5 rounded-lg bg-white border border-[#E5E7EB] text-xs"
                        />
                      )}
                    </td>
                    <td className="py-3 px-3 text-right">
                      {u.role !== 'admin' && (
                        u.isSuspended ? (
                          <button
                            disabled={actionBusy === u._id}
                            onClick={() => handleReactivateUser(u._id)}
                            className="px-3 py-1.5 rounded-lg bg-[#16A34A] text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <UserCheck className="w-3.5 h-3.5" />
                            Reactivate
                          </button>
                        ) : (
                          <button
                            disabled={actionBusy === u._id}
                            onClick={() => handleSuspendUser(u._id)}
                            className="px-3 py-1.5 rounded-lg bg-[#DC2626] text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <UserX className="w-3.5 h-3.5" />
                            Suspend
                          </button>
                        )
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 5: DISPUTES & AI MATCHING ISSUES */}
      {tab === 'disputes' && (
        <div className="space-y-4">
          <div className="saas-card p-6 space-y-4">
            <h2 className="text-base font-bold text-[#1F2937] flex items-center gap-2">
              <Scale className="w-5 h-5 text-[#FF6500]" />
              Ownership Disputes &amp; Reported AI Matching Issues
            </h2>

            {disputes.length === 0 ? (
              <p className="text-xs text-[#64748B] py-6 text-center">No ownership disputes or reported AI matching issues.</p>
            ) : (
              <div className="space-y-4">
                {disputes.map((d) => (
                  <div key={d._id} className="p-5 rounded-xl bg-[#F3F4F6]/60 border border-[#E5E7EB] space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="px-2.5 py-0.5 rounded-full bg-orange-50 text-[#FF6500] border border-orange-200 text-[11px] font-bold uppercase">
                          {d.type.replace('_', ' ')}
                        </span>
                        <span className="text-sm font-bold text-[#1F2937]">
                          {d.foundItemId?.itemName || 'Matched Item'}
                        </span>
                      </div>
                      <StatusBadge status={d.status === 'Resolved' ? 'Verification Passed' : d.status === 'Dismissed' ? 'Rejected' : 'Admin Review'} size="xs" />
                    </div>

                    <p className="text-xs text-[#1F2937]">{d.description}</p>

                    {d.evidence?.length > 0 && (
                      <div className="space-y-1.5 bg-white p-3 rounded-lg border border-[#E5E7EB]">
                        <p className="text-[11px] font-bold text-[#64748B] uppercase">Submitted User Evidence</p>
                        {d.evidence.map((ev, i) => (
                          <div key={i} className="text-xs text-[#1F2937]">
                            <strong>{ev.userId?.name || 'User'}:</strong> {ev.note}
                          </div>
                        ))}
                      </div>
                    )}

                    {['Open', 'Under Review'].includes(d.status) ? (
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <input
                          type="text"
                          value={reasonInputs[`disp-${d._id}`] || ''}
                          onChange={(e) => setReason(`disp-${d._id}`, e.target.value)}
                          placeholder="Admin decision reason..."
                          className="flex-1 min-w-56 px-3 py-2 rounded-lg bg-white border border-[#E5E7EB] text-xs"
                        />
                        <button
                          disabled={actionBusy === d._id}
                          onClick={() => handleResolveDispute(d._id, 'Approved Claim', 'Verification Passed')}
                          className="px-3 py-2 rounded-lg bg-[#16A34A] text-white text-xs font-semibold cursor-pointer"
                        >
                          Approve Claim
                        </button>
                        <button
                          disabled={actionBusy === d._id}
                          onClick={() => handleResolveDispute(d._id, 'Rejected Match / Claim', 'Rejected')}
                          className="px-3 py-2 rounded-lg bg-[#DC2626] text-white text-xs font-semibold cursor-pointer"
                        >
                          Reject Match
                        </button>
                        <button
                          disabled={actionBusy === d._id}
                          onClick={() => handleResolveDispute(d._id, 'Dismissed', null)}
                          className="px-3 py-2 rounded-lg bg-white border border-[#E5E7EB] text-xs font-semibold text-[#1F2937] cursor-pointer"
                        >
                          Dismiss
                        </button>
                      </div>
                    ) : (
                      <p className="text-xs text-[#16A34A] font-medium">
                        Decision ({d.adminDecision}): {d.decisionReason}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 6: ADMIN ACTIVITY LOGS */}
      {tab === 'adminLogs' && (
        <div className="saas-card p-6 space-y-4">
          <h2 className="text-base font-bold text-[#1F2937] flex items-center gap-2">
            <ClipboardList className="w-5 h-5 text-[#FF6500]" />
            Administrator Activity Audit Logs
          </h2>
          {adminLogs.length === 0 ? (
            <p className="text-xs text-[#64748B] py-6 text-center">No administrative actions recorded yet.</p>
          ) : (
            <div className="space-y-2.5">
              {adminLogs.map((log) => (
                <div key={log._id} className="p-4 rounded-xl bg-[#F3F4F6]/60 border border-[#E5E7EB] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-[#FF6500]">{log.action}</span>
                      <span className="text-xs font-semibold text-[#1F2937]">{log.targetSummary}</span>
                    </div>
                    <p className="text-xs text-[#64748B] mt-0.5">
                      Reason: {log.reason || '—'} • By {log.adminId?.name || 'Admin'}
                    </p>
                  </div>
                  <span className="text-[11px] text-[#64748B] shrink-0">{formatDateTime(log.createdAt)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 7: AI AGENT MONITOR */}
      {tab === 'agents' && (
        <div className="saas-card p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-bold text-[#1F2937] flex items-center gap-2">
                <Activity className="w-5 h-5 text-[#16A34A]" />
                AI Agent Execution &amp; Failure Telemetry
              </h2>
              <p className="text-xs text-[#64748B]">
                Live backend agent logs, fallback detections, and processing errors.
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
    </div>
  );
}
