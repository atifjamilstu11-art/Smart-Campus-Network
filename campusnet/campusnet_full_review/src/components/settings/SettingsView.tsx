import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  LogOut,
  ShieldCheck,
} from 'lucide-react';
import { ROLE_PERMISSIONS } from '../../data/campusSeed';
import { useNetwork } from '../../store/networkStore';

interface SettingsViewProps {
  onRequestLogout: () => void;
}

export function SettingsView({ onRequestLogout }: SettingsViewProps) {
  const { userProfile, role, changePassword } = useNetwork();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const minLengthMet = newPassword.length >= 6;
  const passwordsMatch = confirmPassword.length > 0 && newPassword === confirmPassword;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    if (newPassword !== confirmPassword) {
      setError('New password and confirmation password do not match.');
      return;
    }

    const result = changePassword(currentPassword, newPassword);
    if (!result.ok) {
      setError(result.error ?? 'Could not update password.');
      return;
    }

    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setSuccessMsg('Your password has been updated successfully. Use the new password next time you sign in.');
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      {/* Signed-in Account Summary */}
      <section className="rounded-xl border-2 border-[#E2E8F0] bg-[#FFFFFF] p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-[#0F2A4A] text-base font-bold text-white">
              {userProfile.initials}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="font-display text-lg font-bold text-[#0F2A4A]">
                  {userProfile.name}
                </h2>
                <span className="rounded-md border border-[#5EEAD4] bg-[#F0FDFA] px-2.5 py-0.5 text-xs font-bold text-[#115E59]">
                  {ROLE_PERMISSIONS[role].label}
                </span>
              </div>
              <p className="mt-0.5 font-mono text-sm font-medium text-[#64748B]">
                {userProfile.email}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onRequestLogout}
            className="inline-flex h-10 items-center gap-2 rounded-lg border-2 border-[#CBD5E1] bg-[#F8FAFC] px-4 text-sm font-bold text-[#1E293B] hover:border-[#B91C1C] hover:bg-[#FEF2F2] hover:text-[#B91C1C] transition-colors whitespace-nowrap"
          >
            <LogOut className="h-4 w-4" strokeWidth={2} />
            <span>Sign Out / Switch Account</span>
          </button>
        </div>
      </section>

      {/* Change Password Card */}
      <section className="rounded-xl border-2 border-[#E2E8F0] bg-[#FFFFFF] p-6">
        <div className="flex items-center gap-3.5 border-b-2 border-[#E2E8F0] pb-5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border-2 border-[#E2E8F0] bg-[#F8FAFC] text-[#0F2A4A]">
            <KeyRound className="h-5 w-5" strokeWidth={2} />
          </div>
          <div>
            <h3 className="font-display text-lg font-bold text-[#0F2A4A]">
              Change Password
            </h3>
            <p className="text-sm text-[#64748B]">
              Update the password for your active {ROLE_PERMISSIONS[role].label} account.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-5">
          {/* Current Password */}
          <div>
            <label htmlFor="settings-current-pw" className="block text-sm font-bold text-[#1E293B]">
              Current Password
            </label>
            <div className="relative mt-1.5">
              <input
                id="settings-current-pw"
                type={showCurrent ? 'text' : 'password'}
                value={currentPassword}
                onChange={(e) => {
                  setCurrentPassword(e.target.value);
                  setError(null);
                  setSuccessMsg(null);
                }}
                placeholder="Enter current password"
                autoComplete="current-password"
                required
                className="w-full rounded-lg border-2 border-[#CBD5E1] bg-[#F8FAFC] px-4 py-3 pr-11 text-base text-[#1E293B] placeholder-[#94A3B8] focus:border-[#0F2A4A] focus:bg-[#FFFFFF] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowCurrent((v) => !v)}
                aria-label={showCurrent ? 'Hide current password' : 'Show current password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded p-1 text-[#64748B] hover:text-[#0F2A4A]"
              >
                {showCurrent ? <EyeOff className="h-5 w-5" strokeWidth={2} /> : <Eye className="h-5 w-5" strokeWidth={2} />}
              </button>
            </div>
          </div>

          {/* New Password */}
          <div>
            <label htmlFor="settings-new-pw" className="block text-sm font-bold text-[#1E293B]">
              New Password
            </label>
            <div className="relative mt-1.5">
              <input
                id="settings-new-pw"
                type={showNew ? 'text' : 'password'}
                value={newPassword}
                onChange={(e) => {
                  setNewPassword(e.target.value);
                  setError(null);
                  setSuccessMsg(null);
                }}
                placeholder="At least 6 characters"
                autoComplete="new-password"
                required
                className="w-full rounded-lg border-2 border-[#CBD5E1] bg-[#F8FAFC] px-4 py-3 pr-11 text-base text-[#1E293B] placeholder-[#94A3B8] focus:border-[#0F2A4A] focus:bg-[#FFFFFF] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowNew((v) => !v)}
                aria-label={showNew ? 'Hide new password' : 'Show new password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded p-1 text-[#64748B] hover:text-[#0F2A4A]"
              >
                {showNew ? <EyeOff className="h-5 w-5" strokeWidth={2} /> : <Eye className="h-5 w-5" strokeWidth={2} />}
              </button>
            </div>
          </div>

          {/* Confirm New Password */}
          <div>
            <label htmlFor="settings-confirm-pw" className="block text-sm font-bold text-[#1E293B]">
              Confirm New Password
            </label>
            <div className="relative mt-1.5">
              <input
                id="settings-confirm-pw"
                type={showConfirm ? 'text' : 'password'}
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  setError(null);
                  setSuccessMsg(null);
                }}
                placeholder="Re-enter new password"
                autoComplete="new-password"
                required
                className="w-full rounded-lg border-2 border-[#CBD5E1] bg-[#F8FAFC] px-4 py-3 pr-11 text-base text-[#1E293B] placeholder-[#94A3B8] focus:border-[#0F2A4A] focus:bg-[#FFFFFF] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowConfirm((v) => !v)}
                aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded p-1 text-[#64748B] hover:text-[#0F2A4A]"
              >
                {showConfirm ? <EyeOff className="h-5 w-5" strokeWidth={2} /> : <Eye className="h-5 w-5" strokeWidth={2} />}
              </button>
            </div>
          </div>

          {/* Live Validation Requirements */}
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-1 text-sm font-semibold">
            <span className={minLengthMet ? 'text-[#047857]' : 'text-[#64748B]'}>
              • Minimum 6 characters
            </span>
            <span className={passwordsMatch ? 'text-[#047857]' : 'text-[#64748B]'}>
              • Passwords match
            </span>
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-center gap-2.5 rounded-lg border-2 border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-sm font-semibold text-[#991B1B]"
            >
              <AlertCircle className="h-5 w-5 shrink-0 text-[#B91C1C]" strokeWidth={2} />
              <span>{error}</span>
            </div>
          )}

          {successMsg && (
            <div
              role="status"
              className="flex items-center gap-2.5 rounded-lg border-2 border-[#A7F3D0] bg-[#ECFDF5] px-4 py-3 text-sm font-semibold text-[#065F46]"
            >
              <CheckCircle2 className="h-5 w-5 shrink-0 text-[#047857]" strokeWidth={2} />
              <span>{successMsg}</span>
            </div>
          )}

          <div className="flex items-center justify-end pt-2">
            <button
              type="submit"
              className="inline-flex h-11 items-center gap-2 rounded-lg bg-[#0F2A4A] px-6 text-base font-bold text-white hover:bg-[#1E3A5F] transition-colors"
            >
              <ShieldCheck className="h-5 w-5" strokeWidth={2} />
              <span>Update Password</span>
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
