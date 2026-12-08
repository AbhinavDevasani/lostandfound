import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Lock, UserCheck } from 'lucide-react';
import { matchesAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import StatusBadge from '../components/StatusBadge';
import { SkeletonGrid } from '../components/Skeletons';

export default function VerificationsPage() {
  const { user } = useAuth();
  const [matches, setMatches] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    matchesAPI
      .getAll()
      .then((res) => {
        if (active) setMatches(res.data.matches || []);
      })
      .catch(console.error)
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="max-w-5xl mx-auto px-5 sm:px-8 py-8 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#1F2937] flex items-center gap-2">
          <UserCheck className="w-6 h-6 text-[#FF6500]" />
          Verification Requests
        </h1>
        <p className="text-xs text-[#64748B] mt-0.5">
          Answer AI-generated ownership verification challenges to prove ownership of matched items.
        </p>
      </div>

      {loading ? (
        <SkeletonGrid count={3} columns="space-y-3" />
      ) : matches.length === 0 ? (
        <div className="saas-card p-12 text-center text-sm text-[#64748B]">
          No verification requests found.
        </div>
      ) : (
        <div className="space-y-3">
          {matches.map((m) => {
            const isClaimant = m.lostItemId?.userId?._id === user?._id || m.lostItemId?.userId === user?._id;
            const canAnswer = (isClaimant || user?.role === 'admin') && m.verificationStatus !== 'Passed';

            return (
              <div
                key={m._id}
                className="saas-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-sm font-bold text-[#1F2937]">
                      {m.lostItemId?.itemName} ↔ {m.foundItemId?.itemName}
                    </h2>
                    <StatusBadge status={m.verificationStatus} size="xs" />
                  </div>
                  <p className="text-xs text-[#64748B]">
                    Match Confidence: <strong className="text-[#1F2937]">{m.overallScore}%</strong> • Found at{' '}
                    {m.foundItemId?.location}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <Link
                    to={`/matches/${m._id}`}
                    className="px-3.5 py-2 rounded-lg border border-[#E5E7EB] bg-white hover:bg-gray-50 text-xs font-semibold text-[#1F2937]"
                  >
                    Match Info
                  </Link>
                  {canAnswer ? (
                    <Link
                      to={`/verification/${m._id}`}
                      className="px-3.5 py-2 rounded-lg bg-[#FF6500] hover:bg-[#EA580C] text-white text-xs font-semibold flex items-center gap-1.5"
                    >
                      <Lock className="w-3.5 h-3.5" />
                      {m.verificationStatus === 'Pending' ? 'Answer Questions' : 'View Verification'}
                    </Link>
                  ) : (
                    <Link
                      to={`/verification/${m._id}`}
                      className="px-3.5 py-2 rounded-lg bg-[#16A34A] text-white text-xs font-semibold"
                    >
                      Verification {m.verificationStatus}
                    </Link>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
