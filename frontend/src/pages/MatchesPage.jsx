import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { GitMerge } from 'lucide-react';
import { matchesAPI, resolveImageUrl } from '../services/api';
import StatusBadge from '../components/StatusBadge';
import { SkeletonGrid } from '../components/Skeletons';
import { StaggerGrid } from '../components/StaggerGrid';

export default function MatchesPage() {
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
    <div className="max-w-6xl mx-auto px-5 sm:px-8 py-8 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#1F2937] flex items-center gap-2">
          <GitMerge className="w-6 h-6 text-[#FF6500]" />
          Potential AI Matches
        </h1>
        <p className="text-xs text-[#64748B] mt-0.5">
          Side-by-side comparison of potential lost &amp; found matches scored by the Intelligent Matching Agent.
        </p>
      </div>

      {loading ? (
        <SkeletonGrid count={4} columns="grid md:grid-cols-2 gap-5" />
      ) : matches.length === 0 ? (
        <div className="saas-card p-12 text-center text-sm text-[#64748B]">
          No potential matches detected yet. Submit a report to run automated AI matching.
        </div>
      ) : (
        <StaggerGrid className="grid md:grid-cols-2 gap-5">
          {matches.map((m) => (
            <div key={m._id} className="saas-card p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-lg font-extrabold text-[#FF6500]">{m.overallScore}%</span>
                  <span className="text-xs text-[#64748B] font-medium">Match Confidence</span>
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
                </div>
              </div>

              {/* Progress bars */}
              <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-[11px]">
                {[
                  { label: 'Image Similarity', val: m.imageScore },
                  { label: 'Description Similarity', val: m.descriptionScore },
                  { label: 'Location Compatibility', val: m.locationScore },
                  { label: 'Timestamp Compatibility', val: m.timeScore },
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
                View Match Details
              </Link>
            </div>
          ))}
        </StaggerGrid>
      )}
    </div>
  );
}
