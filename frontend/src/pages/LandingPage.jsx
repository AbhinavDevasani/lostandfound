import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  FileSearch,
  GitMerge,
  Handshake,
  ShieldCheck,
} from 'lucide-react';
import { itemsAPI, matchesAPI, resolveImageUrl } from '../services/api';
import { useAuth } from '../context/AuthContext';
import ItemCard from '../components/ItemCard';
import StatusBadge from '../components/StatusBadge';
import { StaggerGrid } from '../components/StaggerGrid';
import { SkeletonGrid } from '../components/Skeletons';

const STEPS = [
  {
    step: '01',
    title: 'Submit Lost or Found Report',
    desc: 'Upload photos, location, and optional private identifying details for found items.',
    icon: FileSearch,
  },
  {
    step: '02',
    title: 'AI Vision & Weighted Matching',
    desc: 'Gemini Vision extracts object attributes and scores potential lost-found pairs automatically.',
    icon: GitMerge,
  },
  {
    step: '03',
    title: 'Private Ownership Verification',
    desc: 'Claimants answer AI-generated challenge questions derived from hidden finder notes.',
    icon: ShieldCheck,
  },
  {
    step: '04',
    title: 'Verified Campus Handover',
    desc: 'Administrators approve safe campus handover hubs and confirm successful recovery.',
    icon: Handshake,
  },
];

export default function LandingPage() {
  const { user } = useAuth();
  const [recentItems, setRecentItems] = useState([]);
  const [recentMatches, setRecentMatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    totalLost: 0,
    totalFound: 0,
    potentialMatches: 0,
    recoveredCount: 0,
  });

  useEffect(() => {
    let active = true;
    const requests = [
      itemsAPI.getAll({ limit: 4 }),
      itemsAPI.getPublicStats(),
    ];
    if (user) {
      requests.push(matchesAPI.getAll());
    }

    Promise.all(requests)
      .then(([itemsRes, statsRes, matchRes]) => {
        if (!active) return;
        setRecentItems(itemsRes.data.items || []);
        setStats(statsRes.data);
        if (matchRes?.data?.matches) {
          setRecentMatches(matchRes.data.matches.slice(0, 3));
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user]);

  return (
    <div className="max-w-6xl mx-auto px-5 sm:px-8 py-10 space-y-12">
      {/* Hero Section inspired by BidHub Screenshot 1 */}
      <section className="grid lg:grid-cols-12 gap-10 items-center">
        <div className="lg:col-span-6 space-y-4">
          <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight leading-[1.12] text-[#1F2937]">
            Lost Something?
            <span className="text-[#FF6500] block mt-1">Let&apos;s Find It.</span>
          </h1>

          <p className="text-sm sm:text-base text-[#64748B] leading-relaxed max-w-lg">
            Connect lost belongings with found item reports across campus using AI-powered visual
            analysis, smart matching, private ownership verification, and coordinated handovers.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Link
              to="/report-lost"
              className="px-5 py-2.5 rounded-lg bg-[#FF6500] hover:bg-[#EA580C] text-white font-semibold text-sm transition-colors"
            >
              Report Lost Item
            </Link>
            <Link
              to="/report-found"
              className="px-5 py-2.5 rounded-lg bg-white hover:bg-gray-50 border border-[#E5E7EB] text-[#1F2937] font-semibold text-sm transition-colors"
            >
              Report Found Item
            </Link>
          </div>
        </div>

        {/* Right Framed Clean Illustration (inspired by BidHub Hero Card) */}
        <div className="lg:col-span-6">
          <div className="saas-card-elevated p-3">
            <div className="rounded-xl overflow-hidden bg-[#F3F4F6] border border-[#E5E7EB] h-64 sm:h-72 flex items-center justify-center">
              <svg
                viewBox="0 0 560 320"
                className="w-full h-full"
                aria-label="Lost and Found Belongings Illustration"
              >
                <rect width="560" height="320" fill="#E5E7EB" />
                {/* Minimalist overhead flat-lay of wallet, watch/key, ID card, phone */}
                <g transform="translate(80, 52)">
                  {/* Wallet */}
                  <rect x="0" y="30" width="160" height="110" rx="14" fill="#1F2937" />
                  <rect x="12" y="42" width="136" height="86" rx="8" fill="none" stroke="#4B5563" strokeDasharray="5 4" strokeWidth="1.5" />
                  <rect x="112" y="70" width="56" height="30" rx="8" fill="#374151" />
                  <circle cx="128" cy="85" r="5" fill="#FF6500" />
                </g>
                {/* ID Badge */}
                <g transform="translate(275, 44) rotate(6)">
                  <rect x="0" y="0" width="145" height="92" rx="10" fill="#FFFFFF" stroke="#D1D5DB" strokeWidth="2" />
                  <rect x="0" y="0" width="145" height="22" rx="8" fill="#FF6500" />
                  <rect x="14" y="34" width="34" height="42" rx="4" fill="#E5E7EB" />
                  <rect x="58" y="38" width="68" height="8" rx="3" fill="#9CA3AF" />
                  <rect x="58" y="54" width="52" height="7" rx="3" fill="#D1D5DB" />
                  <rect x="58" y="68" width="60" height="7" rx="3" fill="#E5E7EB" />
                </g>
                {/* Keys */}
                <g transform="translate(280, 175)">
                  <circle cx="34" cy="34" r="24" fill="none" stroke="#64748B" strokeWidth="5" />
                  <rect x="56" y="28" width="68" height="11" rx="4" fill="#475569" />
                  <rect x="100" y="39" width="8" height="12" rx="2" fill="#475569" />
                  <rect x="114" y="39" width="8" height="9" rx="2" fill="#475569" />
                  <circle cx="24" cy="54" r="14" fill="#FF6500" />
                </g>
                {/* Magnifier / Match badge */}
                <g transform="translate(115, 200)">
                  <rect x="0" y="0" width="140" height="42" rx="21" fill="#FFFFFF" stroke="#E5E7EB" strokeWidth="2" />
                  <circle cx="24" cy="21" r="10" fill="#FF6500" opacity="0.18" />
                  <circle cx="24" cy="21" r="5" fill="#FF6500" />
                  <text x="42" y="25" fill="#1F2937" fontFamily="Inter, sans-serif" fontWeight="700" fontSize="12">
                    AI Match Ready
                  </text>
                </g>
              </svg>
            </div>
          </div>
        </div>
      </section>

      {/* Platform Statistics */}
      <section className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'Total Lost Items', value: stats.totalLost, color: 'text-[#DC2626]' },
          { label: 'Total Found Items', value: stats.totalFound, color: 'text-[#16A34A]' },
          { label: 'Potential Matches', value: stats.potentialMatches, color: 'text-[#FF6500]' },
          { label: 'Successfully Recovered', value: stats.recoveredCount, color: 'text-[#1F2937]' },
        ].map((stat) => (
          <div key={stat.label} className="saas-card p-5">
            <div className={`text-2xl font-extrabold ${stat.color}`}>{stat.value}</div>
            <div className="text-xs text-[#64748B] mt-1 font-medium">{stat.label}</div>
          </div>
        ))}
      </section>

      {/* Recently Reported Items */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-[#1F2937]">Recently Reported Items</h2>
          <Link
            to="/explore"
            className="text-xs font-semibold text-[#FF6500] hover:text-[#EA580C] flex items-center gap-1"
          >
            Browse all items
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {loading ? (
          <SkeletonGrid count={4} />
        ) : recentItems.length > 0 ? (
          <StaggerGrid>
            {recentItems.map((item) => (
              <ItemCard key={item._id} item={item} />
            ))}
          </StaggerGrid>
        ) : (
          <div className="saas-card p-8 text-center text-sm text-[#64748B]">
            No reports submitted yet.
          </div>
        )}
      </section>

      {/* Recently Discovered Matches (if signed in & available, or clean prompt card) */}
      {recentMatches.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-[#1F2937]">Recently Discovered Matches</h2>
            <Link to="/matches" className="text-xs font-semibold text-[#FF6500] hover:text-[#EA580C]">
              View all matches →
            </Link>
          </div>
          <div className="grid md:grid-cols-3 gap-4">
            {recentMatches.map((m) => (
              <Link key={m._id} to={`/matches/${m._id}`} className="saas-card p-4 hover:shadow-md transition-shadow block space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-[#FF6500]">{m.overallScore}% Match</span>
                  <StatusBadge status={m.status} size="xs" />
                </div>
                <div className="flex items-center gap-2">
                  <img
                    src={resolveImageUrl(m.lostItemId?.images?.[0]?.url)}
                    alt=""
                    className="w-12 h-12 rounded-lg object-cover border border-[#E5E7EB] bg-gray-100"
                  />
                  <span className="text-xs text-[#64748B]">↔</span>
                  <img
                    src={resolveImageUrl(m.foundItemId?.images?.[0]?.url)}
                    alt=""
                    className="w-12 h-12 rounded-lg object-cover border border-[#E5E7EB] bg-gray-100"
                  />
                </div>
                <p className="text-xs font-semibold text-[#1F2937] line-clamp-1">
                  {m.lostItemId?.itemName} / {m.foundItemId?.itemName}
                </p>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* How the Platform Works */}
      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-bold text-[#1F2937]">How the Platform Works</h2>
          <p className="text-xs text-[#64748B] mt-0.5">
            Four structured stages from reporting to verified campus handover
          </p>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {STEPS.map((s) => {
            const Icon = s.icon;
            return (
              <div key={s.step} className="saas-card p-5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="w-9 h-9 rounded-lg bg-orange-50 text-[#FF6500] flex items-center justify-center">
                    <Icon className="w-4 h-4" />
                  </div>
                  <span className="text-xs font-bold text-[#94A3B8]">{s.step}</span>
                </div>
                <h3 className="text-sm font-bold text-[#1F2937]">{s.title}</h3>
                <p className="text-xs text-[#64748B] leading-relaxed">{s.desc}</p>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
