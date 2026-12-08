import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CalendarCheck,
  CheckCircle2,
  GitMerge,
  Handshake,
  Info,
  Lock,
  MapPin,
  ShieldCheck,
} from 'lucide-react';
import { matchesAPI, recoveryAPI, resolveImageUrl } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useMessages } from '../context/MessageContext';
import StatusBadge from '../components/StatusBadge';
import { SkeletonDetailPanel } from '../components/Skeletons';
import { CAMPUS_LOCATION_SUGGESTIONS, formatDateTime, getScoreColor } from '../utils/constants';
import { CONTEXT_MESSAGES, getSafeErrorMessage } from '../utils/messages';

export default function MatchDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const { notify } = useMessages();
  const [match, setMatch] = useState(null);
  const [verification, setVerification] = useState(null);
  const [disputes, setDisputes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionMsg, setActionMsg] = useState('');
  const [error, setError] = useState('');

  const [showDisputeForm, setShowDisputeForm] = useState(false);
  const [disputeType, setDisputeType] = useState('ownership_dispute');
  const [disputeDesc, setDisputeDesc] = useState('');
  const [disputeEvidence, setDisputeEvidence] = useState('');

  const [handoverLoc, setHandoverLoc] = useState('');
  const [handoverTime, setHandoverTime] = useState(
    new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().slice(0, 16)
  );
  const [handoverNotes, setHandoverNotes] = useState('');
  const [busy, setBusy] = useState(false);

  const loadMatch = async () => {
    try {
      const res = await matchesAPI.getById(id);
      setMatch(res.data.match);
      setVerification(res.data.verification);
      setDisputes(res.data.disputes || []);
      setHandoverLoc(
        res.data.match?.handover?.scheduledLocation ||
          res.data.match?.handover?.suggestedLocation ||
          'Campus Security Office'
      );
    } catch (err) {
      setError(getSafeErrorMessage(err, 'match'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMatch();
  }, [id]);

  const handleScheduleHandover = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    setActionMsg('');
    try {
      const res = await recoveryAPI.schedule(id, {
        scheduledLocation: handoverLoc,
        scheduledTime: handoverTime,
        notes: handoverNotes,
      });
      setMatch(res.data.match);
      setActionMsg(CONTEXT_MESSAGES.recovery.scheduled);
      notify.success(CONTEXT_MESSAGES.recovery.scheduled, 'Handover Scheduled');
    } catch (err) {
      const msg = getSafeErrorMessage(err, 'recovery');
      setError(msg);
      notify.error(msg, 'Handover Scheduling');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmRecovery = async (adminApproveOnly = false) => {
    setBusy(true);
    setError('');
    setActionMsg('');
    try {
      const res = await recoveryAPI.confirm(id, { adminApproveOnly });
      setMatch(res.data.match);
      const msg = res.data.recovered
        ? CONTEXT_MESSAGES.recovery.confirmed
        : CONTEXT_MESSAGES.recovery.pendingOtherParty;
      setActionMsg(msg);
      notify.success(msg, 'Recovery Update');
    } catch (err) {
      const msg = getSafeErrorMessage(err, 'recovery');
      setError(msg);
      notify.error(msg, 'Recovery Update');
    } finally {
      setBusy(false);
    }
  };

  const handleRejectMatch = async () => {
    setBusy(true);
    setError('');
    try {
      const res = await matchesAPI.reject(id);
      setMatch(res.data.match);
      notify.info('Potential match marked as not a match.', 'Match Rejected');
    } catch (err) {
      notify.error(getSafeErrorMessage(err, 'match'), 'Reject Match');
    } finally {
      setBusy(false);
    }
  };

  const handleDisputeSubmit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const res = await matchesAPI.submitDispute(id, {
        type: disputeType,
        description: disputeDesc,
        evidenceNote: disputeEvidence,
      });
      notify.success(res.data.message, 'Submitted');
      setShowDisputeForm(false);
      setDisputeDesc('');
      setDisputeEvidence('');
      await loadMatch();
    } catch (err) {
      notify.error(getSafeErrorMessage(err, 'match'), 'Dispute Submission');
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto px-5 sm:px-8 py-8">
        <SkeletonDetailPanel />
      </div>
    );
  }

  if (!match) {
    return (
      <div className="max-w-3xl mx-auto px-5 py-16 text-center">
        <h2 className="text-xl font-bold text-[#1F2937]">Potential Match Not Found</h2>
        <p className="text-sm text-[#DC2626] mt-1">{error}</p>
        <Link to="/matches" className="text-[#FF6500] text-sm font-semibold mt-3 inline-block">
          ← Back to Potential Matches
        </Link>
      </div>
    );
  }

  const lost = match.lostItemId;
  const found = match.foundItemId;
  const isClaimant = lost?.userId?._id === user?._id || lost?.userId === user?._id;
  const isFinder = found?.userId?._id === user?._id || found?.userId === user?._id;
  const isAdmin = user?.role === 'admin';

  const factors = [
    { label: isAdmin ? 'Image Similarity (30%)' : 'Visual Similarity', score: match.imageScore, color: 'bg-[#FF6500]' },
    { label: isAdmin ? 'Description Similarity (25%)' : 'Description Overlap', score: match.descriptionScore, color: 'bg-[#1F2937]' },
    { label: isAdmin ? 'Item Characteristics (20%)' : 'Item Characteristics', score: match.characteristicScore, color: 'bg-[#F59E0B]' },
    { label: isAdmin ? 'Location Compatibility (15%)' : 'Location Proximity', score: match.locationScore, color: 'bg-[#16A34A]' },
    { label: isAdmin ? 'Timestamp Compatibility (10%)' : 'Time Window', score: match.timeScore, color: 'bg-[#64748B]' },
  ];

  return (
    <div className="max-w-6xl mx-auto px-5 sm:px-8 py-8 space-y-6">
      <div className="flex items-center justify-between">
        <Link to="/matches" className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#64748B] hover:text-[#1F2937]">
          <ArrowLeft className="w-4 h-4" />
          Back to Potential Matches
        </Link>
        <StatusBadge status={match.status} />
      </div>

      {error && (
        <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-[#DC2626] text-xs font-medium">
          {error}
        </div>
      )}
      {actionMsg && (
        <div className="p-3.5 rounded-lg bg-green-50 border border-green-200 text-[#16A34A] text-xs font-medium">
          {actionMsg}
        </div>
      )}

      {/* Side-by-Side Comparison */}
      <div className="grid md:grid-cols-2 gap-6">
        {[
          { label: 'LOST REPORT', badge: 'bg-[#DC2626] text-white', item: lost },
          { label: 'FOUND REPORT', badge: 'bg-[#16A34A] text-white', item: found },
        ].map(({ label, badge, item }) => (
          <div key={label} className="saas-card p-5 space-y-4">
            <div className="flex items-center justify-between">
              <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${badge}`}>{label}</span>
              <span className="text-xs font-medium text-[#64748B]">{item?.userId?.name}</span>
            </div>

            <div className="h-52 rounded-lg overflow-hidden bg-gray-100 border border-[#E5E7EB]">
              {item?.images?.[0]?.url ? (
                <img
                  src={resolveImageUrl(item.images[0].url)}
                  alt={item.itemName}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-[#64748B] text-xs">
                  No Image
                </div>
              )}
            </div>

            <div>
              <h2 className="text-base font-bold text-[#1F2937]">{item?.itemName}</h2>
              <p className="text-xs text-[#64748B] mt-1">{item?.description}</p>
              <div className="mt-3 flex flex-wrap gap-3 text-xs text-[#64748B]">
                <span className="flex items-center gap-1 font-medium text-[#1F2937]">
                  <MapPin className="w-3.5 h-3.5 text-[#FF6500]" />
                  {item?.location}
                </span>
                <span>Colour: {item?.colour}</span>
                <span>Time: {formatDateTime(item?.timestamp)}</span>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Potential Match Breakdown */}
      <div className="saas-card p-6 sm:p-8 grid lg:grid-cols-3 gap-8 items-center">
        <div className="text-center lg:border-r lg:border-[#E5E7EB] lg:pr-6">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#FF6500] mb-2">
            <GitMerge className="w-4 h-4" />
            {match.overallScore > 0 ? 'Estimated Similarity' : 'Potential Match'}
          </div>
          {match.overallScore > 0 && (
            <div className={`text-5xl font-extrabold ${getScoreColor(match.overallScore)}`}>
              {match.overallScore}%
            </div>
          )}
          <p className="text-xs text-[#64748B] mt-2">
            This is a potential match only. Ownership verification is required before handover.
          </p>

          <div className="mt-4 pt-4 border-t border-[#E5E7EB] flex flex-col gap-2">
            <div className="text-xs text-[#64748B]">
              Verification: <StatusBadge status={match.verificationStatus} size="xs" />
            </div>
            {(isClaimant || isAdmin) && match.verificationStatus !== 'Passed' && match.status !== 'Rejected' && (
              <Link
                to={`/verification/${match._id}`}
                className="mt-1 px-4 py-2.5 rounded-lg bg-[#FF6500] hover:bg-[#EA580C] text-white text-xs font-semibold flex items-center justify-center gap-2"
              >
                <Lock className="w-3.5 h-3.5" />
                {verification?.answers?.length ? 'View Verification Status' : 'Verify Ownership'}
              </Link>
            )}
            {(isClaimant || isFinder || isAdmin) && !['Recovered', 'Rejected'].includes(match.status) && (
              <div className="flex flex-col gap-1.5 pt-1">
                <button
                  type="button"
                  onClick={handleRejectMatch}
                  disabled={busy}
                  className="px-3 py-2 rounded-lg border border-[#E5E7EB] bg-white hover:bg-gray-50 text-xs font-semibold text-[#64748B] cursor-pointer"
                >
                  Not My Item (Reject Match)
                </button>
                <button
                  type="button"
                  onClick={() => setShowDisputeForm((v) => !v)}
                  className="px-3 py-1.5 text-xs font-semibold text-[#FF6500] hover:text-[#EA580C] cursor-pointer"
                >
                  Report Issue / Submit Dispute Evidence
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-2 space-y-5">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#FF6500] flex items-center gap-1.5 mb-2">
              <Info className="w-4 h-4" />
              Why This Potential Match Was Suggested
            </h3>
            <p className="text-sm text-[#1F2937] leading-relaxed">{match.matchExplanation}</p>
            {match.keyMatchingFactors?.length > 0 && (
              <div className="flex flex-wrap gap-2 mt-3">
                {match.keyMatchingFactors.map((f) => (
                  <span key={f} className="px-2.5 py-1 rounded-md bg-orange-50 border border-orange-200 text-xs font-medium text-[#FF6500]">
                    {f}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-3 pt-1">
            {factors.map((f) => (
              <div key={f.label}>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-[#64748B] font-medium">{f.label}</span>
                  <span className="text-[#1F2937] font-bold">{f.score}%</span>
                </div>
                <div className="h-2 rounded-full bg-gray-100 overflow-hidden">
                  <div className={`h-full rounded-full ${f.color}`} style={{ width: `${f.score}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Open Dispute Banner & Evidence Form */}
      {disputes.length > 0 && (
        <div className="saas-card p-5 border-amber-200 bg-amber-50/60 space-y-2">
          <p className="text-xs font-bold uppercase tracking-wider text-amber-800">
            Active Dispute / Issue Under Admin Review ({disputes.length})
          </p>
          {disputes.map((d) => (
            <div key={d._id} className="text-xs text-[#1F2937] bg-white p-3 rounded-lg border border-amber-200">
              <span className="font-semibold capitalize">{d.type.replace('_', ' ')}:</span> {d.description}
            </div>
          ))}
        </div>
      )}

      {showDisputeForm && (
        <form onSubmit={handleDisputeSubmit} className="saas-card p-6 space-y-4 border-orange-200">
          <h3 className="text-sm font-bold text-[#1F2937]">Report Incorrect Match or Submit Ownership Dispute Evidence</h3>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#1F2937] mb-1">Issue / Dispute Type</label>
              <select
                value={disputeType}
                onChange={(e) => setDisputeType(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-white border border-[#E5E7EB] text-xs text-[#1F2937]"
              >
                <option value="ownership_dispute">Ownership Dispute (Multiple Claims / Contested Item)</option>
                <option value="incorrect_match">Incorrect AI Match</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#1F2937] mb-1">Supporting Evidence Note (optional)</label>
              <input
                type="text"
                value={disputeEvidence}
                onChange={(e) => setDisputeEvidence(e.target.value)}
                placeholder="Serial number, receipt info, distinguishing proof..."
                className="w-full px-3 py-2 rounded-lg bg-white border border-[#E5E7EB] text-xs text-[#1F2937]"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#1F2937] mb-1">Explanation *</label>
            <textarea
              required
              minLength={5}
              rows={2}
              value={disputeDesc}
              onChange={(e) => setDisputeDesc(e.target.value)}
              placeholder="Explain why this match is disputed or incorrect..."
              className="w-full px-3 py-2 rounded-lg bg-white border border-[#E5E7EB] text-xs text-[#1F2937]"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={busy}
              className="px-4 py-2 rounded-lg bg-[#FF6500] hover:bg-[#EA580C] text-white text-xs font-semibold cursor-pointer"
            >
              Submit for Admin Review
            </button>
            <button
              type="button"
              onClick={() => setShowDisputeForm(false)}
              className="px-4 py-2 rounded-lg bg-white border border-[#E5E7EB] text-xs text-[#64748B] cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Recovery Coordination Panel */}
      {(match.verificationStatus === 'Passed' || match.handover?.adminApproved || isAdmin) && (
        <div className="saas-card p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-[#16A34A] text-xs font-bold uppercase tracking-wider">
                <Handshake className="w-4 h-4" />
                Handover &amp; Recovery
              </div>
              <h2 className="text-lg font-bold text-[#1F2937] mt-1">Safe Handover &amp; Recovery Tracking</h2>
              <p className="text-xs text-[#64748B] mt-0.5">
                Suggested Safe Hub: <strong className="text-[#1F2937]">{match.handover?.suggestedLocation}</strong>
              </p>
            </div>
            <span
              className={`px-3 py-1 rounded-full border text-xs font-semibold ${
                match.handover?.adminApproved
                  ? 'bg-green-50 text-[#16A34A] border-green-200'
                  : 'bg-amber-50 text-amber-700 border-amber-200'
              }`}
            >
              Admin Approval: {match.handover?.adminApproved ? 'Approved' : 'Pending'}
            </span>
          </div>

          {match.handover?.adminApproved && (lost?.userId?.email || found?.userId?.email) && (
            <div className="p-4 rounded-xl bg-[#F3F4F6] border border-[#E5E7EB] text-xs flex flex-wrap gap-6">
              <div>
                <span className="text-[#64748B] block">Claimant Contact</span>
                <span className="text-[#1F2937] font-semibold">
                  {lost?.userId?.name} ({lost?.userId?.email})
                </span>
              </div>
              <div>
                <span className="text-[#64748B] block">Finder Contact</span>
                <span className="text-[#1F2937] font-semibold">
                  {found?.userId?.name} ({found?.userId?.email})
                </span>
              </div>
            </div>
          )}

          {match.status !== 'Recovered' ? (
            <div className="grid md:grid-cols-2 gap-6">
              <form onSubmit={handleScheduleHandover} className="space-y-3 bg-[#F3F4F6]/60 p-5 rounded-xl border border-[#E5E7EB]">
                <h3 className="text-sm font-bold text-[#1F2937] flex items-center gap-2">
                  <CalendarCheck className="w-4 h-4 text-[#FF6500]" />
                  Schedule Handover
                </h3>
                <div>
                  <label className="block text-xs font-semibold text-[#1F2937] mb-1">Safe Campus Handover Hub</label>
                  <input
                    type="text"
                    required
                    list="handover-hubs"
                    value={handoverLoc}
                    onChange={(e) => setHandoverLoc(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-white border border-[#E5E7EB] text-[#1F2937] text-sm"
                  />
                  <datalist id="handover-hubs">
                    {CAMPUS_LOCATION_SUGGESTIONS.map((loc) => (
                      <option key={loc} value={loc} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#1F2937] mb-1">Handover Date &amp; Time</label>
                  <input
                    type="datetime-local"
                    required
                    value={handoverTime}
                    onChange={(e) => setHandoverTime(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-white border border-[#E5E7EB] text-[#1F2937] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#1F2937] mb-1">Notes</label>
                  <input
                    type="text"
                    value={handoverNotes}
                    onChange={(e) => setHandoverNotes(e.target.value)}
                    placeholder="Optional pickup notes..."
                    className="w-full px-3 py-2 rounded-lg bg-white border border-[#E5E7EB] text-[#1F2937] text-sm"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full py-2.5 rounded-lg bg-[#FF6500] hover:bg-[#EA580C] text-white text-xs font-semibold cursor-pointer"
                >
                  Save Handover Schedule
                </button>
              </form>

              <div className="bg-[#F3F4F6]/60 p-5 rounded-xl border border-[#E5E7EB] flex flex-col justify-between space-y-4">
                <div className="space-y-2">
                  <h3 className="text-sm font-bold text-[#1F2937] flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-[#16A34A]" />
                    Recovery Status
                  </h3>
                  <div className="text-xs text-[#64748B] space-y-1.5">
                    <p>
                      Scheduled Hub:{' '}
                      <strong className="text-[#1F2937]">
                        {match.handover?.scheduledLocation || 'Not yet scheduled'}
                      </strong>
                    </p>
                    <p>
                      Claimant Confirmed:{' '}
                      <strong className={match.handover?.claimantConfirmed ? 'text-[#16A34A]' : 'text-[#64748B]'}>
                        {match.handover?.claimantConfirmed ? 'Yes' : 'Pending'}
                      </strong>
                    </p>
                    <p>
                      Finder Confirmed:{' '}
                      <strong className={match.handover?.finderConfirmed ? 'text-[#16A34A]' : 'text-[#64748B]'}>
                        {match.handover?.finderConfirmed ? 'Yes' : 'Pending'}
                      </strong>
                    </p>
                    <p>
                      Admin Approved:{' '}
                      <strong className={match.handover?.adminApproved ? 'text-[#16A34A]' : 'text-[#F59E0B]'}>
                        {match.handover?.adminApproved ? 'Yes' : 'Awaiting Approval'}
                      </strong>
                    </p>
                  </div>
                </div>

                <div className="space-y-2">
                  {isAdmin && !match.handover?.adminApproved && (
                    <button
                      onClick={() => handleConfirmRecovery(true)}
                      disabled={busy}
                      className="w-full py-2.5 rounded-lg bg-[#1F2937] hover:bg-gray-800 text-white text-xs font-semibold cursor-pointer"
                    >
                      Approve Handover (Admin)
                    </button>
                  )}
                  {(isClaimant || isFinder || isAdmin) && (
                    <button
                      onClick={() => handleConfirmRecovery(false)}
                      disabled={busy}
                      className="w-full py-2.5 rounded-lg bg-[#16A34A] hover:bg-green-700 text-white text-xs font-semibold cursor-pointer"
                    >
                      {isAdmin ? 'Confirm & Mark Item Recovered' : 'Confirm Item Handover Received'}
                    </button>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="p-5 rounded-xl bg-green-50 border border-green-200 flex items-center gap-3 text-[#16A34A]">
              <CheckCircle2 className="w-6 h-6 shrink-0" />
              <div>
                <p className="font-bold text-sm">Item Successfully Recovered!</p>
                <p className="text-xs text-green-700">
                  Handover completed at {match.handover?.scheduledLocation} on{' '}
                  {formatDateTime(match.handover?.completedAt)}.
                </p>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
