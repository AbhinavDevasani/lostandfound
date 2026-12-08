import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { GitMerge } from 'lucide-react';
import { matchesAPI, resolveImageUrl } from '../services/api';
import StatusBadge from '../components/StatusBadge';
import { SkeletonGrid } from '../components/Skeletons';
import { StaggerGrid } from '../components/StaggerGrid';
import { useAuth } from '../context/AuthContext';

export default function MatchesPage() {
  const { user } = useAuth();
  const [matches, setMatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const isAdmin = user?.role === 'admin';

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
    <div className="max-w-6xl mx-auto px-5 sm:px-8 py-8 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#1F2937] flex items-center gap-2">
          <GitMerge className="w-6 h-6 text-[#FF6500]" />
          Potential Matches
        </h1>
        <p className="text-xs text-[#64748B] mt-0.5">
          Review potentially matching lost and found reports. Ownership verification is required before any item handover.
        </p>
      </div>

      {loading ? (
        <SkeletonGrid count={4} columns="grid md:grid-cols-2 gap-5" />
      ) : matches.length === 0 ? (
        <div className="saas-card p-12 text-center space-y-3">
          <p className="text-sm font-semibold text-[#1F2937]">No Potential Matches Found Yet</p>
          <p className="text-xs text-[#64748B] max-w-md mx-auto">
            Your submitted reports remain active. We&apos;ll notify you automatically when a matching item is reported.
          </p>
          <div className="pt-2">
            <Link
              to="/explore"
              className="inline-block px-4 py-2 rounded-lg bg-[#FF6500] hover:bg-[#EA580C] text-white text-xs font-semibold"
            >
              Browse Reported Items
            </Link>
          </div>
        </div>
      ) : (
        <StaggerGrid className="grid md:grid-cols-2 gap-5">
          {matches.map((m) => (
            <div key={m._id} className="saas-card p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {m.overallScore > 0 && (
                    <span className="text-sm font-bold text-[#FF6500]">
                      {m.overallScore}% Similarity
                    </span>
                  )}
                  <span className="text-[11px] text-[#64748B]">
                    {isAdmin ? '(Weighted Match Score)' : '(Potential Match)'}
                  </span>
                </div>
                <StatusBadge status={m.status} size="xs" />
              </div>

              {/* Side-by-side thumbnails */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <span className="text-[10px] font-bold uppercase text-[#DC2626]">Lost Item</span>
                  <div className="h-32 rounded-lg overflow-hidden bg-gray-100 border border-[#E5E7EB]">
                    {m.lostItemId?.images?.[0]?.url && (
                      <img
                        src={resolveImageUrl(m.lostItemId.images[0].url)}
                        alt={m.lostItemId.itemName}
                        className="w-full h-full object-cover"
                      />
                    )}
                  </div>
                  <p className="text-xs font-semibold text-[#1F2937] line-clamp-1">{m.lostItemId?.itemName}</p>
                  <p className="text-[11px] text-[#64748B] line-clamp-1">{m.lostItemId?.location}</p>
                </div>

                <div className="space-y-1.5">
                  <span className="text-[10px] font-bold uppercase text-[#16A34A]">Found Item</span>
                  <div className="h-32 rounded-lg overflow-hidden bg-gray-100 border border-[#E5E7EB]">
                    {m.foundItemId?.images?.[0]?.url && (
                      <img
                        src={resolveImageUrl(m.foundItemId.images[0].url)}
                        alt={m.foundItemId.itemName}
                        className="w-full h-full object-cover"
                      />
                    )}
                  </div>
                  <p className="text-xs font-semibold text-[#1F2937] line-clamp-1">{m.foundItemId?.itemName}</p>
                  <p className="text-[11px] text-[#64748B] line-clamp-1">{m.foundItemId?.location}</p>
                </div>
              </div>

              {/* Factor bars */}
              <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-[11px]">
                {[
                  { label: 'Visual Match', val: m.imageScore },
                  { label: 'Description Match', val: m.descriptionScore },
                  { label: 'Location Proximity', val: m.locationScore },
                  { label: 'Time Compatibility', val: m.timeScore },
                ].map((bar) => (
                  <div key={bar.label}>
                    <div className="flex justify-between text-[#64748B] mb-1">
                      <span>{bar.label}</span>
                      <span className="font-semibold text-[#1F2937]">{bar.val}%</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-gray-100 overflow-hidden">
                      <div className="h-full rounded-full bg-[#FF6500]" style={{ width: `${bar.val}%` }} />
                    </div>
                  </div>
                ))}
              </div>

              <p className="text-xs text-[#64748B] line-clamp-2">{m.matchExplanation}</p>

              <Link
                to={`/matches/${m._id}`}
                className="block w-full py-2 px-4 rounded-lg bg-[#FF6500] hover:bg-[#EA580C] text-white text-xs font-semibold text-center transition-colors"
              >
                Review Potential Match
              </Link>
            </div>
          ))}
        </StaggerGrid>
      )}
    </div>
  );
}
