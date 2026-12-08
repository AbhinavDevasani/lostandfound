import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  GitMerge,
  ImagePlus,
  Lock,
  MapPin,
  Search,
  X,
} from 'lucide-react';
import { itemsAPI, resolveImageUrl } from '../services/api';
import { CAMPUS_LOCATION_SUGGESTIONS, CATEGORIES, formatDateTime } from '../utils/constants';
import { useMessages } from '../context/MessageContext';
import {
  CONTEXT_MESSAGES,
  getReportSummaryMessages,
  getSafeErrorMessage,
} from '../utils/messages';
import StatusBadge from './StatusBadge';

const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif'];
const MAX_IMAGE_SIZE_BYTES = 6 * 1024 * 1024;

function toLocalDateTimeInput(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 16);
}

export default function ReportForm({ reportType, itemId }) {
  const navigate = useNavigate();
  const { notify } = useMessages();
  const submitLockRef = useRef(false);
  const [loadedReport, setLoadedReport] = useState(null);
  const [loadingReport, setLoadingReport] = useState(Boolean(itemId));
  const [loadError, setLoadError] = useState('');
  const isFound = (loadedReport?.reportType || reportType) === 'found';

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

  useEffect(() => {
    if (!itemId) return undefined;
    let active = true;
    itemsAPI
      .getMyReportForEdit(itemId)
      .then((res) => {
        if (!active) return;
        const item = res.data.item;
        setLoadedReport(item);
        setForm({
          itemName: item.itemName || '',
          category: item.category || 'wallet',
          description: item.description || '',
          colour: item.colour || '',
          brand: item.brand || '',
          location: item.location || '',
          timestamp: item.timestamp ? toLocalDateTimeInput(item.timestamp) : '',
          additionalCharacteristics: item.additionalCharacteristics || '',
          privateIdentifyingDetails: item.privateIdentifyingDetails || '',
        });
      })
      .catch((requestError) => {
        if (active) setLoadError(getSafeErrorMessage(requestError, 'report'));
      })
      .finally(() => {
        if (active) setLoadingReport(false);
      });
    return () => {
      active = false;
    };
  }, [itemId]);

  const handleFileChange = (e) => {
    const incoming = Array.from(e.target.files || []);
    if (!incoming.length) return;

    const validFiles = [];
    for (const file of incoming) {
      if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
        notify.warning(CONTEXT_MESSAGES.image_upload.invalidType, 'Image Upload');
        continue;
      }
      if (file.size > MAX_IMAGE_SIZE_BYTES) {
        notify.warning(CONTEXT_MESSAGES.image_upload.tooLarge, 'Image Upload');
        continue;
      }
      validFiles.push(file);
    }

    if (files.length + validFiles.length > 4) {
      notify.info(CONTEXT_MESSAGES.image_upload.tooMany, 'Image Upload');
    }

    const accepted = validFiles.slice(0, Math.max(0, 4 - files.length));
    if (accepted.length > 0) {
      setFiles((prev) => [...prev, ...accepted]);
      setPreviews((prev) => [...prev, ...accepted.map((f) => URL.createObjectURL(f))]);
    }
    e.target.value = '';
  };

  const removeImage = (idx) => {
    setFiles((prev) => prev.filter((_, i) => i !== idx));
    setPreviews((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitLockRef.current || submitting) return;

    submitLockRef.current = true;
    setError('');
    setSubmitting(true);

    try {
      if (itemId) {
        await itemsAPI.updateMyReport(itemId, form);
        notify.success('Your report has been updated.', 'Report Updated');
        navigate('/my-reports');
        return;
      }

      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => {
        if (k === 'privateIdentifyingDetails' && !isFound) return;
        fd.append(k, v);
      });
      files.forEach((f) => fd.append('images', f));

      const res = isFound ? await itemsAPI.createFound(fd) : await itemsAPI.createLost(fd);
      const data = res.data;
      setResult(data);

      const feedback =
        data.userFeedback ||
        getReportSummaryMessages({
          reportType,
          matches: data.matches || [],
          imageProcessingFailed: false,
        });

      notify.success(feedback.submissionMessage, isFound ? 'Found Report' : 'Lost Report');
      if (feedback.imageWarning) {
        notify.warning(feedback.imageWarning, 'Image Upload');
      }
    } catch (err) {
      const safeErr = getSafeErrorMessage(err, itemId ? 'report' : isFound ? 'found_report' : 'lost_report');
      setError(safeErr);
      notify.error(safeErr, itemId ? 'Report' : isFound ? 'Found Report' : 'Lost Report');
    } finally {
      setSubmitting(false);
      submitLockRef.current = false;
    }
  };

  if (loadingReport) {
    return (
      <div className="max-w-3xl mx-auto px-5 py-10">
        <div className="saas-card p-8 text-center text-sm text-[#64748B]">Loading report...</div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="max-w-3xl mx-auto px-5 py-10">
        <div role="alert" className="saas-card p-6 space-y-4">
          <p className="text-sm text-[#DC2626]">{loadError}</p>
          <button type="button" onClick={() => navigate('/my-reports')} className="text-sm font-semibold text-[#FF6500]">
            Back to My Reports
          </button>
        </div>
      </div>
    );
  }

  if (result) {
    const { item, matches = [], userFeedback } = result;
    const summary =
      userFeedback ||
      getReportSummaryMessages({
        reportType,
        matches,
        imageProcessingFailed: false,
      });

    return (
      <div className="max-w-3xl mx-auto px-5 py-10">
        <div className="saas-card p-6 sm:p-8 space-y-6">
          {/* Clean Submission Confirmation */}
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-xl bg-green-50 text-[#16A34A] flex items-center justify-center border border-green-200 shrink-0">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div className="flex-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h1 className="text-xl font-bold text-[#1F2937]">
                  {isFound ? 'Found Item Report Submitted' : 'Lost Item Report Submitted'}
                </h1>
                <StatusBadge status={item.status} />
              </div>
              <p className="text-sm text-[#16A34A] font-medium mt-1">
                {summary.submissionMessage}
              </p>
            </div>
          </div>

          {/* Image Warning (only when uploaded image processing failed) */}
          {summary.imageWarning && (
            <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 flex items-start gap-3 text-xs text-amber-900">
              <AlertTriangle className="w-4 h-4 text-[#F59E0B] shrink-0 mt-0.5" />
              <span>{summary.imageWarning}</span>
            </div>
          )}

          {/* User-Friendly Potential Matches Result */}
          <div className="p-5 rounded-xl bg-[#F3F4F6] border border-[#E5E7EB] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-[#1F2937] flex items-center gap-2">
                {matches.length > 0 ? (
                  <GitMerge className="w-4 h-4 text-[#FF6500]" />
                ) : (
                  <Search className="w-4 h-4 text-[#64748B]" />
                )}
                {matches.length > 0
                  ? `${matches.length} Potential ${matches.length === 1 ? 'Match' : 'Matches'} Found`
                  : 'Matching Status'}
              </h2>
              {matches.length > 0 && (
                <span className="text-[11px] font-medium text-[#64748B]">
                  Verification required before handover
                </span>
              )}
            </div>

            <p className="text-xs text-[#64748B] leading-relaxed">{summary.matchMessage}</p>

            {matches.length > 0 && (
              <div className="space-y-2.5">
                {matches.map((m) => {
                  const candidateItem = isFound ? m.lostItemId : m.foundItemId;
                  const thumb = candidateItem?.images?.[0]?.url
                    ? resolveImageUrl(candidateItem.images[0].url)
                    : null;

                  return (
                    <div
                      key={m._id}
                      className="p-3.5 rounded-xl bg-white border border-[#E5E7EB] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {thumb && (
                          <img
                            src={thumb}
                            alt={candidateItem?.itemName}
                            className="w-12 h-12 rounded-lg object-cover border border-[#E5E7EB] shrink-0"
                          />
                        )}
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="text-xs font-bold text-[#1F2937] truncate">
                              {candidateItem?.itemName || 'Matched Item'}
                            </p>
                            <StatusBadge status="Potential Match" size="xs" />
                          </div>
                          <p className="text-[11px] text-[#64748B] mt-0.5 truncate">
                            {candidateItem?.location} • {formatDateTime(candidateItem?.timestamp)}
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => navigate(`/matches/${m._id}`)}
                        className="px-3.5 py-2 rounded-lg bg-[#FF6500] hover:bg-[#EA580C] text-white text-xs font-semibold shrink-0 cursor-pointer"
                      >
                        Review Potential Match
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex flex-wrap gap-3">
            {matches.length > 0 && (
              <button
                type="button"
                onClick={() => navigate('/matches')}
                className="px-4 py-2.5 rounded-lg bg-[#FF6500] hover:bg-[#EA580C] text-white text-xs font-semibold cursor-pointer"
              >
                Review Potential Matches
              </button>
            )}
            <button
              type="button"
              onClick={() => navigate(`/items/${item._id}`)}
              className={`px-4 py-2.5 rounded-lg text-xs font-semibold cursor-pointer ${
                matches.length > 0
                  ? 'bg-white hover:bg-gray-50 border border-[#E5E7EB] text-[#1F2937]'
                  : 'bg-[#FF6500] hover:bg-[#EA580C] text-white'
              }`}
            >
              View Your Report
            </button>
            <button
              type="button"
              onClick={() => navigate('/dashboard')}
              className="px-4 py-2.5 rounded-lg bg-white hover:bg-gray-50 border border-[#E5E7EB] text-[#1F2937] text-xs font-semibold cursor-pointer"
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
              isFound
                ? 'bg-green-50 text-[#16A34A] border border-green-200'
                : 'bg-red-50 text-[#DC2626] border border-red-200'
            }`}
          >
            {itemId ? 'Edit Report' : isFound ? 'Found Item Submission' : 'Lost Item Submission'}
          </span>
          <h1 className="text-2xl font-bold text-[#1F2937]">
            {itemId ? 'Edit Report' : isFound ? 'Report a Found Item' : 'Report a Lost Item'}
          </h1>
          <p className="text-xs text-[#64748B] mt-1">
            {itemId
              ? 'Update your report details while it is still open for editing.'
              : isFound
              ? 'Provide item details and private identifying clues used to verify the rightful owner.'
              : 'Provide accurate details and clear photos so we can check for matching found items.'}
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
          {!itemId && (
            <div className="space-y-3 pt-4 border-t border-[#E5E7EB]">
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#64748B]">3. Upload Photos</h2>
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
          )}
          {itemId && loadedReport?.images?.length > 0 && (
            <div className="space-y-3 pt-4 border-t border-[#E5E7EB]">
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#64748B]">Report Photos</h2>
              <p className="text-xs text-[#64748B]">Existing photos are retained when you save these edits.</p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {loadedReport.images.map((image, index) => {
                  const imageUrl = typeof image === 'string' ? image : image.url;
                  return (
                    <div key={`${imageUrl}-${index}`} className="rounded-lg overflow-hidden border border-[#E5E7EB] h-24 bg-gray-100">
                      <img src={resolveImageUrl(imageUrl)} alt={`Report photo ${index + 1}`} className="w-full h-full object-cover" />
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 rounded-lg bg-[#FF6500] hover:bg-[#EA580C] disabled:opacity-60 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            {submitting ? (
              <>
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                {itemId ? 'Saving Report...' : isFound ? 'Submitting Found Item Report...' : 'Submitting Lost Item Report...'}
              </>
            ) : itemId ? (
              'Save Changes'
            ) : isFound ? (
              'Submit Found Item Report'
            ) : (
              'Submit Lost Item Report'
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
