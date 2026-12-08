import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Lock,
  Send,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { verificationAPI } from '../services/api';
import StatusBadge from '../components/StatusBadge';
import { SkeletonDetailPanel } from '../components/Skeletons';

export default function VerificationPage() {
  const { matchId } = useParams();
  const [verification, setVerification] = useState(null);
  const [match, setMatch] = useState(null);
  const [answers, setAnswers] = useState({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    verificationAPI
      .getByMatch(matchId)
      .then((res) => {
        if (!active) return;
        setVerification(res.data.verification);
        setMatch(res.data.match);
        const existingMap = {};
        (res.data.verification?.answers || []).forEach((a) => {
          existingMap[a.questionId] = a.answer;
        });
        setAnswers(existingMap);
      })
      .catch((err) => {
        if (active) setError(err.response?.data?.message || 'Failed to load verification challenge.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [matchId]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      const payload = (verification?.questions || []).map((q) => ({
        questionId: q.id,
        answer: answers[q.id] || '',
      }));

      const res = await verificationAPI.submitAnswers(matchId, payload);
      setVerification(res.data.verification);
      setMatch(res.data.match);
    } catch (err) {
      setError(err.response?.data?.message || 'Verification submission failed.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto px-5 py-8">
        <SkeletonDetailPanel />
      </div>
    );
  }

  const evalData = verification?.evaluation;
  const hasEvaluated = verification?.status && verification.status !== 'Pending';

  return (
    <div className="max-w-3xl mx-auto px-5 sm:px-8 py-8 space-y-6">
      <Link
        to={`/matches/${matchId}`}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#64748B] hover:text-[#1F2937]"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Match Details
      </Link>

      <div className="saas-card p-6 sm:p-8 space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-[#FF6500] text-xs font-bold uppercase tracking-wider mb-1">
              <Lock className="w-4 h-4" />
              Ownership Verification Agent
            </div>
            <h1 className="text-2xl font-bold text-[#1F2937]">Verify Ownership Claim</h1>
            <p className="text-xs text-[#64748B] mt-1">
              Item: <strong className="text-[#1F2937]">{match?.foundItemId?.itemName || 'Matched Item'}</strong>.
              Answer these confidential challenge questions generated from private finder records.
            </p>
          </div>
          <StatusBadge status={verification?.status || 'Pending'} />
        </div>

        {error && (
          <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-[#DC2626] text-xs font-medium">
            {error}
          </div>
        )}

        {hasEvaluated && evalData && (
          <div
            className={`p-5 rounded-xl border space-y-3 ${
              verification.status === 'Passed'
                ? 'bg-green-50 border-green-200'
                : verification.status === 'Admin Review'
                ? 'bg-amber-50 border-amber-200'
                : 'bg-red-50 border-red-200'
            }`}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-bold text-sm text-[#1F2937]">
                {verification.status === 'Passed' ? (
                  <CheckCircle2 className="w-5 h-5 text-[#16A34A]" />
                ) : verification.status === 'Admin Review' ? (
                  <AlertTriangle className="w-5 h-5 text-[#F59E0B]" />
                ) : (
                  <XCircle className="w-5 h-5 text-[#DC2626]" />
                )}
                Verification Result: {verification.status}
              </div>
              <span className="text-xs font-extrabold text-[#1F2937]">
                Score: {evalData.score}% ({evalData.confidenceLevel})
              </span>
            </div>

            <p className="text-xs text-[#1F2937]">{evalData.summary}</p>

            {evalData.questionFeedback?.length > 0 && (
              <div className="space-y-2 pt-2 border-t border-black/10">
                {evalData.questionFeedback.map((fb) => (
                  <div key={fb.questionId} className="text-xs flex items-start gap-2">
                    <span className={fb.matched ? 'text-[#16A34A] font-bold' : 'text-[#DC2626] font-bold'}>
                      [{fb.questionId.toUpperCase()}] {fb.matched ? 'Matched' : 'Unmatched'}:
                    </span>
                    <span className="text-[#1F2937]">{fb.reasoning}</span>
                  </div>
                ))}
              </div>
            )}

            {verification.status === 'Passed' && (
              <div className="pt-2">
                <Link
                  to={`/matches/${matchId}`}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#16A34A] hover:bg-green-700 text-white text-xs font-semibold"
                >
                  <ShieldCheck className="w-4 h-4" />
                  Proceed to Handover Coordination →
                </Link>
              </div>
            )}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {(verification?.questions || []).map((q, idx) => (
            <div key={q.id} className="p-4 rounded-xl bg-[#F3F4F6]/60 border border-[#E5E7EB] space-y-2">
              <div className="flex items-center justify-between text-xs text-[#FF6500] font-bold">
                <span>Question {idx + 1}</span>
                <span className="uppercase tracking-wider text-[10px] text-[#64748B]">{q.focusArea}</span>
              </div>
              <label className="block text-sm font-semibold text-[#1F2937]">{q.question}</label>
              <input
                type="text"
                required
                disabled={verification?.status === 'Passed'}
                value={answers[q.id] || ''}
                onChange={(e) => setAnswers({ ...answers, [q.id]: e.target.value })}
                placeholder="Type your specific answer..."
                className="w-full px-3.5 py-2.5 rounded-lg bg-white border border-[#E5E7EB] text-[#1F2937] text-sm focus:outline-none focus:border-[#FF6500] disabled:opacity-60"
              />
            </div>
          ))}

          {verification?.status !== 'Passed' && (
            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 rounded-lg bg-[#FF6500] hover:bg-[#EA580C] disabled:opacity-60 text-white font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              <Send className="w-4 h-4" />
              {submitting ? 'Evaluating Answers...' : 'Submit Ownership Verification'}
            </button>
          )}
        </form>
      </div>
    </div>
  );
}
