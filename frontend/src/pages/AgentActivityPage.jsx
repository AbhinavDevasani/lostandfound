import React, { useEffect, useState } from 'react';
import { Activity, BellRing, Bot, Eye, GitMerge, Handshake, Lock, RefreshCw } from 'lucide-react';
import { adminAPI } from '../services/api';
import { useSocket } from '../context/SocketContext';
import { formatDateTime } from '../utils/constants';

const SPECIALIZED_AGENTS = [
  { name: 'Image Intelligence Agent', icon: Eye },
  { name: 'Intelligent Matching Agent', icon: GitMerge },
  { name: 'Ownership Verification Agent', icon: Lock },
  { name: 'Notification Agent', icon: BellRing },
  { name: 'Recovery Coordination Agent', icon: Handshake },
];

function mapStatusDisplay(status) {
  if (status === 'success' || status === 'fallback') {
    return { label: 'Completed', dot: 'bg-[#16A34A]', badge: 'bg-green-50 text-[#16A34A] border-green-200' };
  }
  if (status === 'started') {
    return { label: 'Running', dot: 'bg-[#FF6500]', badge: 'bg-orange-50 text-[#FF6500] border-orange-200' };
  }
  if (status === 'failed') {
    return { label: 'Failed', dot: 'bg-[#DC2626]', badge: 'bg-red-50 text-[#DC2626] border-red-200' };
  }
  return { label: 'Pending', dot: 'bg-[#64748B]', badge: 'bg-gray-100 text-[#64748B] border-gray-200' };
}

export default function AgentActivityPage() {
  const { liveAgentLogs } = useSocket();
  const [logs, setLogs] = useState([]);
  const [agentFilter, setAgentFilter] = useState('all');
  const [loading, setLoading] = useState(true);

  const loadLogs = async () => {
    setLoading(true);
    try {
      const res = await adminAPI.getAgentLogs({ agentName: agentFilter, limit: 80 });
      setLogs(res.data.logs || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLogs();
  }, [agentFilter]);

  const mergedLogs = React.useMemo(() => {
    const map = new Map();
    for (const l of [...liveAgentLogs, ...logs]) {
      if (agentFilter !== 'all' && l.agentName !== agentFilter) continue;
      if (l._id && !map.has(l._id)) map.set(l._id, l);
    }
    return Array.from(map.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }, [liveAgentLogs, logs, agentFilter]);

  return (
    <div className="max-w-6xl mx-auto px-5 sm:px-8 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#1F2937] flex items-center gap-2">
            <Activity className="w-6 h-6 text-[#FF6500]" />
            AI Agent Activity Monitor
          </h1>
          <p className="text-xs text-[#64748B] mt-0.5">
            Real-time backend execution logs across all five autonomous recovery agents.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={agentFilter}
            onChange={(e) => setAgentFilter(e.target.value)}
            className="px-3 py-2 rounded-lg bg-white border border-[#E5E7EB] text-xs font-medium text-[#1F2937]"
          >
            <option value="all">All Agents</option>
            <option value="Agent Orchestrator">Agent Orchestrator</option>
            {SPECIALIZED_AGENTS.map((a) => (
              <option key={a.name} value={a.name}>
                {a.name}
              </option>
            ))}
          </select>
          <button
            onClick={loadLogs}
            className="p-2 rounded-lg bg-white border border-[#E5E7EB] text-[#64748B] hover:text-[#1F2937] cursor-pointer"
            title="Refresh logs"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* 5 Agent Status Cards */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {SPECIALIZED_AGENTS.map((agent) => {
          const Icon = agent.icon;
          const latest = mergedLogs.find((l) => l.agentName === agent.name);
          const statusInfo = mapStatusDisplay(latest?.status);
          return (
            <div key={agent.name} className="saas-card p-4 flex flex-col justify-between gap-3">
              <div className="flex items-center justify-between">
                <div className="w-8 h-8 rounded-lg bg-orange-50 text-[#FF6500] flex items-center justify-center">
                  <Icon className="w-4 h-4" />
                </div>
                <span className={`px-2 py-0.5 rounded-full border text-[10px] font-semibold flex items-center gap-1 ${statusInfo.badge}`}>
                  <span className={`w-1.5 h-1.5 rounded-full ${statusInfo.dot}`} />
                  {statusInfo.label}
                </span>
              </div>
              <div>
                <h2 className="text-xs font-bold text-[#1F2937]">{agent.name}</h2>
                <p className="text-[11px] text-[#64748B] mt-1 line-clamp-2">
                  {latest?.task || 'Awaiting next report trigger'}
                </p>
              </div>
              <div className="text-[10px] text-[#94A3B8] pt-2 border-t border-[#E5E7EB]">
                {latest ? formatDateTime(latest.createdAt) : 'No executions yet'}
              </div>
            </div>
          );
        })}
      </div>

      {/* Real-time Backend Agent Logs Table */}
      <div className="saas-card p-5 space-y-4">
        <h2 className="text-sm font-bold text-[#1F2937]">Execution History</h2>
        {loading && mergedLogs.length === 0 ? (
          <p className="text-xs text-[#64748B] py-6 text-center">Loading agent logs...</p>
        ) : mergedLogs.length === 0 ? (
          <p className="text-xs text-[#64748B] py-6 text-center">No agent logs recorded yet.</p>
        ) : (
          <div className="space-y-2.5">
            {mergedLogs.map((log) => {
              const st = mapStatusDisplay(log.status);
              return (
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
                      <span className={`px-2 py-0.5 rounded-full border text-[10px] font-semibold ${st.badge}`}>
                        {st.label}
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
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
