import React, { useEffect, useState } from 'react';
import { UserRound } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useMessages } from '../context/MessageContext';
import { getSafeErrorMessage } from '../utils/messages';

export default function ProfilePage() {
  const { user, updateProfile } = useAuth();
  const { notify } = useMessages();
  const [form, setForm] = useState({ name: '', email: '', currentPassword: '' });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setForm({ name: user?.name || '', email: user?.email || '', currentPassword: '' });
  }, [user]);

  const emailChanged = form.email.trim().toLowerCase() !== user?.email;

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setSaving(true);
    try {
      await updateProfile({
        name: form.name,
        email: form.email,
        ...(emailChanged ? { currentPassword: form.currentPassword } : {}),
      });
      setForm((current) => ({ ...current, currentPassword: '' }));
      notify.success('Your profile has been updated.', 'Profile');
    } catch (requestError) {
      const message = getSafeErrorMessage(requestError, 'profile');
      setError(message);
      notify.error(message, 'Profile');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-5 sm:px-8 py-8">
      <div className="saas-card p-6 sm:p-8 space-y-6">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-orange-50 text-[#FF6500] flex items-center justify-center">
            <UserRound className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-[#1F2937]">Profile &amp; Settings</h1>
            <p className="text-sm text-[#64748B]">Update your account name and email address.</p>
          </div>
        </div>

        {error && (
          <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 text-[#DC2626] text-sm">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label htmlFor="profile-name" className="block text-sm font-semibold text-[#1F2937] mb-1.5">
              Full name
            </label>
            <input
              id="profile-name"
              type="text"
              minLength={2}
              maxLength={80}
              required
              value={form.name}
              onChange={(event) => setForm({ ...form, name: event.target.value })}
              className="w-full px-3.5 py-2.5 rounded-lg bg-white border border-[#E5E7EB] text-[#1F2937] text-sm focus:outline-none focus:border-[#FF6500]"
            />
          </div>

          <div>
            <label htmlFor="profile-email" className="block text-sm font-semibold text-[#1F2937] mb-1.5">
              Email address
            </label>
            <input
              id="profile-email"
              type="email"
              required
              value={form.email}
              onChange={(event) => setForm({ ...form, email: event.target.value })}
              className="w-full px-3.5 py-2.5 rounded-lg bg-white border border-[#E5E7EB] text-[#1F2937] text-sm focus:outline-none focus:border-[#FF6500]"
            />
          </div>

          {emailChanged && (
            <div>
              <label htmlFor="profile-password" className="block text-sm font-semibold text-[#1F2937] mb-1.5">
                Current password
              </label>
              <input
                id="profile-password"
                type="password"
                autoComplete="current-password"
                required
                value={form.currentPassword}
                onChange={(event) => setForm({ ...form, currentPassword: event.target.value })}
                className="w-full px-3.5 py-2.5 rounded-lg bg-white border border-[#E5E7EB] text-[#1F2937] text-sm focus:outline-none focus:border-[#FF6500]"
              />
              <p className="text-xs text-[#64748B] mt-1.5">Confirm your password to change your sign-in email.</p>
            </div>
          )}

          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 rounded-lg bg-[#FF6500] hover:bg-[#EA580C] disabled:opacity-60 text-white text-sm font-semibold"
          >
            {saving ? 'Saving...' : 'Save Profile'}
          </button>
        </form>

        <div className="border-t border-[#E5E7EB] pt-4 text-xs text-[#64748B]">
          Account role: <span className="font-semibold capitalize text-[#1F2937]">{user?.role}</span>
        </div>
      </div>
    </div>
  );
}
