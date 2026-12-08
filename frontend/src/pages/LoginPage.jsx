import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Lock, Mail, SearchCheck, UserCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useMessages } from '../context/MessageContext';
import { CONTEXT_MESSAGES, getSafeErrorMessage } from '../utils/messages';

const DEMO_ACCOUNTS = [
  {
    label: 'Alex Rivera (Claimant)',
    email: 'alex@campus.edu',
    password: 'Password123!',
    desc: 'Has lost reports, pending verification & scheduled handover',
  },
  {
    label: 'Maya Lin (Finder)',
    email: 'maya@campus.edu',
    password: 'Password123!',
    desc: 'Submitted found reports with confidential details',
  },
  {
    label: 'Campus Admin',
    email: 'admin@campus.edu',
    password: 'AdminPassword123!',
    desc: 'Full analytics, live agent logs & handover approvals',
  },
];

export default function LoginPage() {
  const { login } = useAuth();
  const { notify } = useMessages();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from?.pathname || '/dashboard';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const navigateAfterAuth = (user) => {
    navigate(user.role === 'admin' && from === '/dashboard' ? '/admin' : from, { replace: true });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const user = await login(email, password);
      notify.success(CONTEXT_MESSAGES.login.success, 'Signed In');
      navigateAfterAuth(user);
    } catch (err) {
      const msg = getSafeErrorMessage(err, 'login');
      setError(msg);
      notify.error(msg, 'Sign In');
    } finally {
      setSubmitting(false);
    }
  };

  const quickLogin = async (demo) => {
    setEmail(demo.email);
    setPassword(demo.password);
    setError('');
    setSubmitting(true);
    try {
      const user = await login(demo.email, demo.password);
      navigate(user.role === 'admin' ? '/admin' : '/dashboard', { replace: true });
    } catch (err) {
      setError(err.response?.data?.message || 'Demo login failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-5xl w-full mx-auto px-5 py-10 grid md:grid-cols-2 gap-6 items-start">
      <div className="saas-card p-8">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 rounded-full bg-[#FF6500] flex items-center justify-center">
            <SearchCheck className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-[#1F2937]">Sign In</h1>
            <p className="text-xs text-[#64748B]">Access your Lost &amp; Found Detective workspace</p>
          </div>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-[#DC2626] text-xs font-medium">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#1F2937] mb-1.5">Email Address</label>
            <div className="relative">
              <Mail className="w-4 h-4 text-[#64748B] absolute left-3.5 top-3" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@campus.edu"
                className="w-full pl-10 pr-4 py-2.5 rounded-lg bg-white border border-[#E5E7EB] text-[#1F2937] text-sm focus:outline-none focus:border-[#FF6500]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#1F2937] mb-1.5">Password</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-[#64748B] absolute left-3.5 top-3" />
              <input
                type="password"
                required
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
            {submitting ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-[#64748B]">
          New to campus recovery?{' '}
          <Link to="/register" className="text-[#FF6500] hover:text-[#EA580C] font-semibold">
            Sign Up
          </Link>
        </p>
      </div>

      {/* Demo Quick Access */}
      <div className="saas-card p-8">
        <span className="text-[11px] font-bold uppercase tracking-wider text-[#FF6500]">
          Demo Accounts
        </span>
        <h2 className="text-lg font-bold text-[#1F2937] mt-1">One-Click Demo Access</h2>
        <p className="text-xs text-[#64748B] mt-1 mb-5">
          Explore pre-populated lost/found reports, verification challenges, and live AI agent logs.
        </p>

        <div className="space-y-3">
          {DEMO_ACCOUNTS.map((demo) => (
            <button
              key={demo.email}
              type="button"
              onClick={() => quickLogin(demo)}
              disabled={submitting}
              className="w-full text-left p-4 rounded-xl bg-[#F3F4F6]/60 hover:bg-orange-50/60 border border-[#E5E7EB] hover:border-orange-300 transition-colors group cursor-pointer"
            >
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm text-[#1F2937] group-hover:text-[#FF6500] flex items-center gap-2">
                  <UserCheck className="w-4 h-4 text-[#FF6500]" />
                  {demo.label}
                </span>
                <span className="text-xs text-[#FF6500] font-semibold">Sign in →</span>
              </div>
              <p className="text-xs text-[#64748B] mt-1">{demo.desc}</p>
              <p className="text-[11px] font-mono text-[#94A3B8] mt-1">{demo.email}</p>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
