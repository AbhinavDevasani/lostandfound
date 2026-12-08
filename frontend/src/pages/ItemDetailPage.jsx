import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Calendar, GitMerge, Lock, MapPin, Sparkles, Tag } from 'lucide-react';
import { itemsAPI, resolveImageUrl } from '../services/api';
import StatusBadge from '../components/StatusBadge';
import { SkeletonDetailPanel } from '../components/Skeletons';
import { formatCategoryLabel, formatDateTime, getScoreColor } from '../utils/constants';
import { useAuth } from '../context/AuthContext';

export default function ItemDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const [item, setItem] = useState(null);
  const [matches, setMatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeImageIdx, setActiveImageIdx] = useState(0);

  useEffect(() => {
    let active = true;
    itemsAPI
      .getById(id)
      .then((res) => {
        if (active) {
          setItem(res.data.item);
          setMatches(res.data.matches || []);
        }
      })
      .catch(console.error)
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-5 sm:px-8 py-8">
        <SkeletonDetailPanel />
      </div>
    );
  }

  if (!item) {
    return (
      <div className="max-w-3xl mx-auto px-5 py-16 text-center">
        <h2 className="text-xl font-bold text-[#1F2937]">Item Report Not Found</h2>
        <Link to="/explore" className="text-[#FF6500] text-sm font-semibold mt-2 inline-block">
          ← Back to Browse Items
        </Link>
      </div>
    );
  }

  const images = item.images || [];
  const mainImg = images[activeImageIdx]?.url ? resolveImageUrl(images[activeImageIdx].url) : null;

  return (
    <div className="max-w-5xl mx-auto px-5 sm:px-8 py-8 space-y-6">
      <Link to="/explore" className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#64748B] hover:text-[#1F2937]">
        <ArrowLeft className="w-4 h-4" />
        Back to Browse Items
      </Link>

      <div className="saas-card p-6 sm:p-8 grid md:grid-cols-2 gap-8">
        <div className="space-y-3">
          <div className="rounded-xl overflow-hidden bg-gray-100 border border-[#E5E7EB] h-72 flex items-center justify-center">
            {mainImg ? (
              <img src={mainImg} alt={item.itemName} className="w-full h-full object-cover" />
            ) : (
              <div className="text-[#64748B] flex flex-col items-center gap-2">
                <Tag className="w-10 h-10 opacity-40" />
                <span className="text-xs">No image uploaded</span>
              </div>
            )}
          </div>
          {images.length > 1 && (
            <div className="flex gap-2">
              {images.map((img, i) => (
                <button
                  key={img.url}
                  onClick={() => setActiveImageIdx(i)}
                  className={`w-16 h-16 rounded-lg overflow-hidden border-2 cursor-pointer ${
                    i === activeImageIdx ? 'border-[#FF6500]' : 'border-[#E5E7EB] opacity-70'
                  }`}
                >
                  <img src={resolveImageUrl(img.url)} alt="" className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`px-2.5 py-0.5 rounded-full text-xs font-bold uppercase ${
                item.reportType === 'lost' ? 'bg-[#DC2626] text-white' : 'bg-[#16A34A] text-white'
              }`}
            >
              {item.reportType}
            </span>
            <StatusBadge status={item.status} />
            <span className="text-xs font-semibold text-[#FF6500] ml-auto">{formatCategoryLabel(item.category)}</span>
          </div>

          <h1 className="text-2xl font-bold text-[#1F2937]">{item.itemName}</h1>
          <p className="text-sm text-[#64748B] leading-relaxed">{item.description}</p>

          <div className="grid grid-cols-2 gap-3 text-xs pt-1">
            <div className="p-3 rounded-lg bg-[#F3F4F6] border border-[#E5E7EB]">
              <span className="text-[#64748B] block">Colour</span>
              <span className="text-[#1F2937] font-semibold">{item.colour}</span>
            </div>
            <div className="p-3 rounded-lg bg-[#F3F4F6] border border-[#E5E7EB]">
              <span className="text-[#64748B] block">Brand</span>
              <span className="text-[#1F2937] font-semibold">{item.brand || 'Not specified'}</span>
            </div>
            <div className="p-3 rounded-lg bg-[#F3F4F6] border border-[#E5E7EB] flex items-start gap-2">
              <MapPin className="w-4 h-4 text-[#FF6500] shrink-0 mt-0.5" />
              <div>
                <span className="text-[#64748B] block">Location</span>
                <span className="text-[#1F2937] font-semibold">{item.location}</span>
              </div>
            </div>
            <div className="p-3 rounded-lg bg-[#F3F4F6] border border-[#E5E7EB] flex items-start gap-2">
              <Calendar className="w-4 h-4 text-[#FF6500] shrink-0 mt-0.5" />
              <div>
                <span className="text-[#64748B] block">Reported Time</span>
                <span className="text-[#1F2937] font-semibold">{formatDateTime(item.timestamp)}</span>
              </div>
            </div>
          </div>

          {item.additionalCharacteristics && (
            <div className="p-3 rounded-lg bg-[#F3F4F6] border border-[#E5E7EB] text-xs">
              <span className="text-[#64748B] font-semibold">Additional Traits: </span>
              <span className="text-[#1F2937]">{item.additionalCharacteristics}</span>
            </div>
          )}

          {item.reportType === 'found' && (
            <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800 flex items-center gap-2">
              <Lock className="w-4 h-4 shrink-0 text-amber-600" />
              Private identifying details are securely stored and hidden from public view.
            </div>
          )}
        </div>
      </div>

      {item.aiAnalysis?.object && (
        <div className="saas-card p-6 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[#FF6500] flex items-center gap-2">
              <Sparkles className="w-4 h-4" />
              Image Intelligence Agent Extraction
            </h2>
            <span className="text-xs text-[#64748B]">
              Confidence: {Math.round((item.aiAnalysis.confidence || 0) * 100)}% ({item.aiAnalysis.source})
            </span>
          </div>
          <p className="text-sm text-[#1F2937]">{item.aiAnalysis.summary}</p>
          <div className="flex flex-wrap gap-2">
            <span className="px-3 py-1 rounded-md bg-[#F3F4F6] border border-[#E5E7EB] text-xs text-[#1F2937]">
              Object: {item.aiAnalysis.object}
            </span>
            <span className="px-3 py-1 rounded-md bg-[#F3F4F6] border border-[#E5E7EB] text-xs text-[#1F2937]">
              Material: {item.aiAnalysis.material || 'unknown'}
            </span>
            {(item.aiAnalysis.features || []).map((f) => (
              <span key={f} className="px-3 py-1 rounded-md bg-orange-50 border border-orange-200 text-xs text-[#FF6500]">
                {f}
              </span>
            ))}
          </div>
        </div>
      )}

      {matches.length > 0 && (
        <div className="saas-card p-6 space-y-4">
          <h2 className="text-base font-bold text-[#1F2937] flex items-center gap-2">
            <GitMerge className="w-5 h-5 text-[#FF6500]" />
            Associated Matches
          </h2>
          <div className="space-y-3">
            {matches.map((m) => (
              <div
                key={m._id}
                className="p-4 rounded-xl bg-[#F3F4F6]/60 border border-[#E5E7EB] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className={`font-bold text-sm ${getScoreColor(m.overallScore)}`}>{m.overallScore}% Confidence</span>
                    <StatusBadge status={m.status} size="xs" />
                  </div>
                  <p className="text-xs text-[#64748B] mt-1">{m.matchExplanation}</p>
                </div>
                {user && (
                  <Link
                    to={`/matches/${m._id}`}
                    className="px-4 py-2 rounded-lg bg-[#FF6500] hover:bg-[#EA580C] text-white text-xs font-semibold shrink-0 text-center"
                  >
                    View Match Details
                  </Link>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
