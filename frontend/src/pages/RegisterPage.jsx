import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { KeyRound, Lock, Mail, RefreshCw, SearchCheck, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function RegisterPage() {
  const { register, verifyOtp, resendOtp } = useAuth();
  const navigate = useNavigate();

  const [step, setStep] = useState('register'); // 'register' | 'otp'
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [devOtpHint, setDevOtpHint] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleRegister = async (e) => {
    e.preventDefault();
    setError('');
    setInfoMsg('');
    setSubmitting(true);
    try {
      const data = await register(name, email, password);
      setInfoMsg(data.message);
      setDevOtpHint(data.devOtp || '');
      setStep('otp');
    } catch (err) {
      setError(err.response?.data?.message || 'Registration failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await verifyOtp(email, otp);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(err.response?.data?.message || 'OTP verification failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    setError('');
    setInfoMsg('');
    setSubmitting(true);
    try {
      const data = await resendOtp(email);
      setInfoMsg(data.message);
      if (data.devOtp) setDevOtpHint(data.devOtp);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not resend OTP.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-md w-full mx-auto px-5 py-10">
      <div className="saas-card p-8">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 rounded-full bg-[#FF6500] flex items-center justify-center">
            {step === 'otp' ? <KeyRound className="w-5 h-5 text-white" /> : <SearchCheck className="w-5 h-5 text-white" />}
          </div>
          <div>
            <h1 className="text-xl font-bold text-[#1F2937]">
              {step === 'otp' ? 'Verify Your Email' : 'Sign Up'}
            </h1>
            <p className="text-xs text-[#64748B]">
              {step === 'otp'
                ? `Enter the 6-digit OTP sent to ${email}`
                : 'Create your Lost & Found Detective account'}
            </p>
          </div>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-[#DC2626] text-xs font-medium">
            {error}
          </div>
        )}

        {infoMsg && (
          <div className="mb-4 p-3 rounded-lg bg-green-50 border border-green-200 text-[#16A34A] text-xs font-medium">
            {infoMsg}
            {devOtpHint && (
              <div className="mt-1 font-mono text-[11px] text-[#1F2937]">
                Dev Preview OTP (SMTP unconfigured): <strong>{devOtpHint}</strong>
              </div>
            )}
          </div>
        )}

        {step === 'register' ? (
          <form onSubmit={handleRegister} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[#1F2937] mb-1.5">Full Name</label>
              <div className="relative">
                <User className="w-4 h-4 text-[#64748B] absolute left-3.5 top-3" />
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Jordan Taylor"
                  className="w-full pl-10 pr-4 py-2.5 rounded-lg bg-white border border-[#E5E7EB] text-[#1F2937] text-sm focus:outline-none focus:border-[#FF6500]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#1F2937] mb-1.5">Campus / Personal Email</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#64748B] absolute left-3.5 top-3" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="jordan@campus.edu"
                  className="w-full pl-10 pr-4 py-2.5 rounded-lg bg-white border border-[#E5E7EB] text-[#1F2937] text-sm focus:outline-none focus:border-[#FF6500]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#1F2937] mb-1.5">Password (min 6 chars)</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#64748B] absolute left-3.5 top-3" />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-10 pr-4 py-2.5 rounded-lg bg-white border border-[#E5E7EB] text-[#1F2937] text-sm focus:outline-none focus:border-[#FF6500]"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 rounded-lg bg-[#FF6500] hover:bg-[#EA580C] disabled:opacity-60 text-white font-semibold text-sm transition-colors cursor-pointer"
            >
              {submitting ? 'Sending OTP...' : 'Create Account & Send OTP'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleVerifyOtp} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[#1F2937] mb-1.5">6-Digit Email OTP</label>
              <input
                type="text"
                inputMode="numeric"
                pattern="\d{6}"
                maxLength={6}
                required
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="123456"
                className="w-full px-4 py-3 rounded-lg bg-white border border-[#E5E7EB] text-[#1F2937] text-center text-2xl font-bold tracking-[0.5em] focus:outline-none focus:border-[#FF6500]"
              />
            </div>

            <button
              type="submit"
              disabled={submitting || otp.length !== 6}
              className="w-full py-2.5 rounded-lg bg-[#FF6500] hover:bg-[#EA580C] disabled:opacity-60 text-white font-semibold text-sm transition-colors cursor-pointer"
            >
              {submitting ? 'Verifying OTP...' : 'Verify OTP & Sign In'}
            </button>

            <div className="flex items-center justify-between text-xs pt-1">
              <button
                type="button"
                onClick={handleResend}
                disabled={submitting}
                className="text-[#FF6500] hover:text-[#EA580C] font-semibold flex items-center gap-1 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Resend OTP
              </button>
              <button
                type="button"
                onClick={() => setStep('register')}
                className="text-[#64748B] hover:text-[#1F2937] cursor-pointer"
              >
                Change Email
              </button>
            </div>
          </form>
        )}

        <p className="mt-6 text-center text-xs text-[#64748B]">
          Already registered?{' '}
          <Link to="/login" className="text-[#FF6500] hover:text-[#EA580C] font-semibold">
            Sign In
          </Link>
        </p>
      </div>
    </div>
  );
}
