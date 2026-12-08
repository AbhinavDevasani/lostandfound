import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bot, CheckCircle2, ImagePlus, Lock, MapPin, Sparkles, X } from 'lucide-react';
import { itemsAPI } from '../services/api';
import { CAMPUS_LOCATION_SUGGESTIONS, CATEGORIES } from '../utils/constants';

export default function ReportForm({ reportType }) {
  const isFound = reportType === 'found';
  const navigate = useNavigate();

  const [form, setForm] = useState({
    itemName: '',
    category: 'wallet',
    description: '',
    colour: '',
    brand: '',
    location: '',
    timestamp: new Date(Date.now() - 60 * 60 * 1000).toISOString().slice(0, 16),
    additionalCharacteristics: '',
    privateIdentifyingDetails: '',
  });

  const [files, setFiles] = useState([]);
  const [previews, setPreviews] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  const handleFileChange = (e) => {
    const selected = Array.from(e.target.files || []).slice(0, 4);
    setFiles((prev) => [...prev, ...selected].slice(0, 4));
    const newUrls = selected.map((f) => URL.createObjectURL(f));
    setPreviews((prev) => [...prev, ...newUrls].slice(0, 4));
  };

  const removeImage = (idx) => {
    setFiles((prev) => prev.filter((_, i) => i !== idx));
    setPreviews((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => {
        if (k === 'privateIdentifyingDetails' && !isFound) return;
        fd.append(k, v);
      });
      files.forEach((f) => fd.append('images', f));

      const res = isFound ? await itemsAPI.createFound(fd) : await itemsAPI.createLost(fd);
      setResult(res.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to submit item report.');
    } finally {
      setSubmitting(false);
    }
  };

  if (result) {
    const { item, orchestration, matches } = result;
    return (
      <div className="max-w-3xl mx-auto px-5 py-10">
        <div className="saas-card p-8 border-green-200 space-y-6">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-green-50 text-[#16A34A] flex items-center justify-center border border-green-200">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-[#1F2937]">Report Submitted &amp; Processed</h1>
              <p className="text-xs text-[#64748B]">
                All 5 agents finished processing &quot;{item.itemName}&quot;.
              </p>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-[#F3F4F6] border border-[#E5E7EB] space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#FF6500]">
              <Sparkles className="w-4 h-4" />
              Image Intelligence Agent ({item.aiAnalysis?.source || 'analyzed'})
            </div>
            <p className="text-xs text-[#1F2937]">{item.aiAnalysis?.summary}</p>
            <div className="flex flex-wrap gap-2 pt-1">
              {item.aiAnalysis?.object && (
                <span className="px-2.5 py-1 rounded-md bg-white border border-[#E5E7EB] text-xs text-[#1F2937]">
                  Object: {item.aiAnalysis.object}
                </span>
              )}
              {item.aiAnalysis?.color && (
                <span className="px-2.5 py-1 rounded-md bg-white border border-[#E5E7EB] text-xs text-[#1F2937]">
                  Color: {item.aiAnalysis.color}
                </span>
              )}
              {(item.aiAnalysis?.features || []).map((feat) => (
                <span key={feat} className="px-2.5 py-1 rounded-md bg-orange-50 border border-orange-200 text-xs text-[#FF6500]">
                  {feat}
                </span>
              ))}
            </div>
          </div>

          <div className="p-4 rounded-xl bg-[#F3F4F6] border border-[#E5E7EB]">
            <div className="text-xs font-bold uppercase tracking-wider text-[#1F2937] mb-1.5">
              Intelligent Matching Agent
            </div>
            <p className="text-xs text-[#64748B]">
              Detected <strong className="text-[#1F2937]">{orchestration?.matchesFound || 0}</strong> potential match(es).{' '}
              {orchestration?.verificationsPrepared > 0 &&
                `Prepared ${orchestration.verificationsPrepared} ownership verification challenge(s).`}
            </p>
            {matches?.length > 0 && (
              <div className="mt-3 space-y-2">
                {matches.map((m) => (
                  <button
                    key={m._id}
                    onClick={() => navigate(`/matches/${m._id}`)}
                    className="w-full text-left p-3 rounded-lg bg-white border border-[#E5E7EB] hover:border-[#FF6500] flex items-center justify-between transition-colors cursor-pointer"
                  >
                    <span className="text-xs font-semibold text-[#1F2937]">
                      {m.lostItemId?.itemName} ↔ {m.foundItemId?.itemName}
                    </span>
                    <span className="text-xs font-bold text-[#FF6500]">{m.overallScore}% Match →</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              onClick={() => navigate(`/items/${item._id}`)}
              className="px-4 py-2 rounded-lg bg-[#FF6500] hover:bg-[#EA580C] text-white text-xs font-semibold cursor-pointer"
            >
              View Report Details
            </button>
            <button
              onClick={() => navigate('/dashboard')}
              className="px-4 py-2 rounded-lg bg-white hover:bg-gray-50 border border-[#E5E7EB] text-[#1F2937] text-xs font-semibold cursor-pointer"
            >
              Go to Dashboard
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-5 py-8">
      <div className="saas-card p-6 sm:p-8 space-y-6">
        <div className="border-b border-[#E5E7EB] pb-4">
          <span
            className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider mb-2 ${
              isFound ? 'bg-green-50 text-[#16A34A] border border-green-200' : 'bg-red-50 text-[#DC2626] border border-red-200'
            }`}
          >
            {isFound ? 'Found Item Submission' : 'Lost Item Submission'}
          </span>
          <h1 className="text-2xl font-bold text-[#1F2937]">
            {isFound ? 'Report a Found Item' : 'Report a Lost Item'}
          </h1>
          <p className="text-xs text-[#64748B] mt-1">
            {isFound
              ? 'Provide item details and private identifying clues used to verify the rightful owner.'
              : 'Provide accurate details and photos—our AI agents will automatically search for matching found items.'}
          </p>
        </div>

        {error && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-[#DC2626] text-xs font-medium">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Section 1: Basic Info */}
          <div className="space-y-4">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[#64748B]">1. Item Details</h2>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#1F2937] mb-1.5">Item Name *</label>
                <input
                  type="text"
                  required
                  value={form.itemName}
                  onChange={(e) => setForm({ ...form, itemName: e.target.value })}
                  placeholder="e.g., Black Leather Wallet"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-white border border-[#E5E7EB] text-[#1F2937] text-sm focus:outline-none focus:border-[#FF6500]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1F2937] mb-1.5">Category *</label>
                <select
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-white border border-[#E5E7EB] text-[#1F2937] text-sm focus:outline-none focus:border-[#FF6500]"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1F2937] mb-1.5">Colour *</label>
                <input
                  type="text"
                  required
                  value={form.colour}
                  onChange={(e) => setForm({ ...form, colour: e.target.value })}
                  placeholder="e.g., Black, Space Grey"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-white border border-[#E5E7EB] text-[#1F2937] text-sm focus:outline-none focus:border-[#FF6500]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1F2937] mb-1.5">Brand (optional)</label>
                <input
                  type="text"
                  value={form.brand}
                  onChange={(e) => setForm({ ...form, brand: e.target.value })}
                  placeholder="e.g., Apple, Fossil"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-white border border-[#E5E7EB] text-[#1F2937] text-sm focus:outline-none focus:border-[#FF6500]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#1F2937] mb-1.5">Description *</label>
              <textarea
                required
                rows={3}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Describe size, condition, accessories, or context..."
                className="w-full px-3.5 py-2.5 rounded-lg bg-white border border-[#E5E7EB] text-[#1F2937] text-sm focus:outline-none focus:border-[#FF6500]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#1F2937] mb-1.5">
                Additional Identifying Characteristics
              </label>
              <input
                type="text"
                value={form.additionalCharacteristics}
                onChange={(e) => setForm({ ...form, additionalCharacteristics: e.target.value })}
                placeholder="e.g., Scratched corner, silver zipper pull"
                className="w-full px-3.5 py-2.5 rounded-lg bg-white border border-[#E5E7EB] text-[#1F2937] text-sm focus:outline-none focus:border-[#FF6500]"
              />
            </div>
          </div>

          {/* Section 2: Location & Time */}
          <div className="space-y-4 pt-4 border-t border-[#E5E7EB]">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[#64748B]">2. Location &amp; Time</h2>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#1F2937] mb-1.5">
                  {isFound ? 'Found Location *' : 'Last Seen Location *'}
                </label>
                <div className="relative">
                  <MapPin className="w-4 h-4 text-[#64748B] absolute left-3.5 top-3" />
                  <input
                    type="text"
                    required
                    list="campus-locations"
                    value={form.location}
                    onChange={(e) => setForm({ ...form, location: e.target.value })}
                    placeholder="Select or type location..."
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-lg bg-white border border-[#E5E7EB] text-[#1F2937] text-sm focus:outline-none focus:border-[#FF6500]"
                  />
                  <datalist id="campus-locations">
                    {CAMPUS_LOCATION_SUGGESTIONS.map((loc) => (
                      <option key={loc} value={loc} />
                    ))}
                  </datalist>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1F2937] mb-1.5">
                  {isFound ? 'Date & Time Found *' : 'Date & Time Lost *'}
                </label>
                <input
                  type="datetime-local"
                  required
                  value={form.timestamp}
                  onChange={(e) => setForm({ ...form, timestamp: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-white border border-[#E5E7EB] text-[#1F2937] text-sm focus:outline-none focus:border-[#FF6500]"
                />
              </div>
            </div>
          </div>

          {/* Section 3: Private Verification Details (Found only) */}
          {isFound && (
            <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 space-y-2">
              <label className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-800">
                <Lock className="w-4 h-4" />
                Private Identifying Details (Hidden from Public) *
              </label>
              <p className="text-xs text-amber-900/80">
                Enter hidden details only the rightful owner would know (contents, serial numbers, markings).
              </p>
              <textarea
                required
                minLength={5}
                rows={3}
                value={form.privateIdentifyingDetails}
                onChange={(e) => setForm({ ...form, privateIdentifyingDetails: e.target.value })}
                placeholder="e.g., Contains metro pass #4419, a silver locker key, and a coffee punch card..."
                className="w-full px-3.5 py-2.5 rounded-lg bg-white border border-amber-300 text-[#1F2937] text-sm focus:outline-none focus:border-[#FF6500]"
              />
            </div>
          )}

          {/* Section 4: Image Upload */}
          <div className="space-y-3 pt-4 border-t border-[#E5E7EB]">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
              {isFound ? '3. Upload Photos' : '3. Upload Photos'}
            </h2>
            <label className="flex flex-col items-center justify-center p-6 rounded-xl border-2 border-dashed border-[#E5E7EB] hover:border-[#FF6500] bg-[#F3F4F6]/60 cursor-pointer transition-colors">
              <ImagePlus className="w-6 h-6 text-[#FF6500] mb-1.5" />
              <span className="text-xs font-semibold text-[#1F2937]">Drag &amp; drop or click to upload photos</span>
              <span className="text-[11px] text-[#64748B] mt-0.5">PNG, JPG, WEBP up to 6MB (max 4)</span>
              <input type="file" accept="image/*" multiple onChange={handleFileChange} className="hidden" />
            </label>

            {previews.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {previews.map((src, idx) => (
                  <div key={src} className="relative rounded-lg overflow-hidden border border-[#E5E7EB] h-24 bg-gray-100">
                    <img src={src} alt={`Preview ${idx + 1}`} className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => removeImage(idx)}
                      className="absolute top-1.5 right-1.5 p-1 rounded-full bg-[#1F2937]/80 text-white hover:bg-[#DC2626]"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 rounded-lg bg-[#FF6500] hover:bg-[#EA580C] disabled:opacity-60 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            {submitting ? (
              <>
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                Processing with AI Agents...
              </>
            ) : (
              <>
                <Bot className="w-4 h-4" />
                {isFound ? 'Submit Found Report' : 'Submit Lost Report'}
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
