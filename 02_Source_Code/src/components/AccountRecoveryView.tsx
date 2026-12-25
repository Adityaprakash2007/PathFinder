import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertCircle, CheckCircle2, KeyRound, MailCheck, ShieldCheck } from 'lucide-react';
import { pathfinderApi } from '../api/client';

interface Props {
  mode: 'verify-email' | 'reset-password' | 'parent-consent';
  onVerifiedRefresh?: () => void;
}

export const AccountRecoveryView: React.FC<Props> = ({ mode, onVerifiedRefresh }) => {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token')?.trim() || '';

  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [message, setMessage] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [resendEmail, setResendEmail] = useState('');

  useEffect(() => {
    if (mode !== 'verify-email' && mode !== 'parent-consent') return;
    if (!token) {
      setStatus('error');
      setMessage(
        mode === 'parent-consent'
          ? 'Parent confirmation link is missing its token.'
          : 'Verification link is missing its token. You can request a fresh link below.'
      );
      return;
    }

    let cancelled = false;
    setStatus('loading');
    const req =
      mode === 'parent-consent'
        ? pathfinderApi.confirmParentConsent(token)
        : pathfinderApi.verifyEmail(token);

    req
      .then((res) => {
        if (cancelled) return;
        setStatus('success');
        setMessage(
          res.message ||
            (mode === 'parent-consent'
              ? 'Parent/guardian consent confirmed successfully.'
              : 'Email address verified successfully.')
        );
        onVerifiedRefresh?.();
      })
      .catch((err) => {
        if (cancelled) return;
        setStatus('error');
        setMessage(err instanceof Error ? err.message : 'Unable to confirm link.');
      });

    return () => {
      cancelled = true;
    };
  }, [mode, token]);

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage('');
    if (!token) {
      setStatus('error');
      setMessage('Password reset link is missing its token.');
      return;
    }
    if (newPassword.length < 6) {
      setStatus('error');
      setMessage('New password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setStatus('error');
      setMessage('Passwords do not match.');
      return;
    }

    setStatus('loading');
    try {
      const res = await pathfinderApi.resetPassword(token, newPassword);
      setStatus('success');
      setMessage(res.message || 'Password reset successfully.');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      setStatus('error');
      setMessage(err instanceof Error ? err.message : 'Unable to reset password.');
    }
  };

  const handleResend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resendEmail.trim()) return;
    setStatus('loading');
    try {
      const res = await pathfinderApi.resendVerification({ email: resendEmail.trim() });
      setStatus('success');
      setMessage(res.message);
    } catch (err) {
      setStatus('error');
      setMessage(err instanceof Error ? err.message : 'Unable to send link.');
    }
  };

  return (
    <div className="mx-auto max-w-lg rounded-xl border border-[#E2E8F0] bg-white p-6 md:p-8 dark:border-[#1E293B] dark:bg-[#111A2E]">
      <div className="flex items-center gap-3 border-b border-[#E2EBF6] pb-4 dark:border-[#1E293B]">
        {mode === 'verify-email' ? (
          <MailCheck className="h-6 w-6 text-[#2E5696]" />
        ) : mode === 'parent-consent' ? (
          <ShieldCheck className="h-6 w-6 text-[#2E5696]" />
        ) : (
          <KeyRound className="h-6 w-6 text-[#4F46E5]" />
        )}
        <div>
          <h1 className="text-xl font-bold text-[#1E293B] dark:text-white">
            {mode === 'verify-email'
              ? 'Email Verification'
              : mode === 'parent-consent'
              ? 'Parent / Guardian Consent Confirmation'
              : 'Reset Your Password'}
          </h1>
          <p className="text-xs text-[#475569] dark:text-slate-400">
            {mode === 'verify-email'
              ? 'Single-use secure email confirmation for your PathFinder account'
              : mode === 'parent-consent'
              ? 'DPDP Act 2023 parent/guardian verification for under-18 student counselling access'
              : 'Choose a new password using your single-use recovery link'}
          </p>
        </div>
      </div>

      {mode === 'verify-email' || mode === 'parent-consent' ? (
        <div className="mt-5 space-y-4">
          {status === 'loading' && (
            <p className="text-sm text-[#475569] dark:text-slate-300">
              {mode === 'parent-consent' ? 'Confirming parent/guardian consent...' : 'Verifying your email link...'}
            </p>
          )}
          {status === 'success' && (
            <div className="flex items-start gap-2.5 rounded-lg border border-[#BBF7D0] bg-[#F0FDF4] p-4 text-sm text-[#166534]">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
              <div>
                <p className="font-semibold">{message}</p>
                <Link
                  to={mode === 'parent-consent' ? '/counsellor' : '/profile'}
                  className="mt-2 inline-block text-xs font-semibold underline"
                >
                  {mode === 'parent-consent' ? 'Open Counsellor Support →' : 'Go to Profile & Settings →'}
                </Link>
              </div>
            </div>
          )}
          {status === 'error' && (
            <div className="space-y-4">
              <div className="flex items-start gap-2.5 rounded-lg border border-[#FDE68A] bg-[#FFFBEB] p-4 text-sm text-[#92400E]">
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
                <p>{message}</p>
              </div>
              {mode === 'verify-email' ? (
                <form onSubmit={handleResend} className="space-y-2.5">
                  <label className="block text-xs font-semibold text-[#334155] dark:text-slate-300">
                    Request a new verification link
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="email"
                      required
                      value={resendEmail}
                      onChange={(e) => setResendEmail(e.target.value)}
                      placeholder="student@school.edu"
                      className="flex-1 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-sm text-[#1E293B] dark:border-[#334155] dark:bg-[#0B1120] dark:text-slate-100"
                    />
                    <button
                      type="submit"
                      className="rounded-lg bg-[#2E5696] px-4 py-2 text-xs font-semibold text-white hover:bg-[#26457A]"
                    >
                      Resend
                    </button>
                  </div>
                </form>
              ) : (
                <div className="rounded-lg border border-[#C9DAF0] bg-[#F4F7FB] p-3.5 text-xs text-[#26457A]">
                  <p className="font-semibold">Safety & Helpline Support Always Available</p>
                  <p className="mt-1">
                    Tele-MANAS: <strong>14416 / 1800-891-4416</strong> · Childline India: <strong>1098</strong>
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      ) : (
        <div className="mt-5 space-y-4">
          {status === 'success' ? (
            <div className="flex items-start gap-2.5 rounded-lg border border-[#BBF7D0] bg-[#F0FDF4] p-4 text-sm text-[#166534]">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
              <div>
                <p className="font-semibold">{message}</p>
                <Link to="/profile" className="mt-2 inline-block text-xs font-semibold underline">
                  Sign in on Profile & Settings →
                </Link>
              </div>
            </div>
          ) : (
            <form onSubmit={handleResetSubmit} className="space-y-3">
              {!token && (
                <div className="rounded-lg border border-[#FDE68A] bg-[#FFFBEB] p-3 text-xs text-[#92400E]">
                  No reset token was found in this URL. Please open the full link from your email or request a new one on the Sign In screen.
                </div>
              )}
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#334155] dark:text-slate-300">
                  New Password (min 6 characters)
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2 text-sm text-[#1E293B] dark:border-[#334155] dark:bg-[#0B1120] dark:text-slate-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#334155] dark:text-slate-300">
                  Confirm New Password
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2 text-sm text-[#1E293B] dark:border-[#334155] dark:bg-[#0B1120] dark:text-slate-100"
                />
              </div>
              {status === 'error' && message && (
                <div className="rounded-lg border border-[#FDE68A] bg-[#FFFBEB] p-3 text-xs text-[#92400E]">
                  {message}
                </div>
              )}
              <button
                type="submit"
                disabled={status === 'loading' || !token}
                className="w-full rounded-lg bg-[#4F46E5] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#4338CA] disabled:opacity-60"
              >
                {status === 'loading' ? 'Updating Password...' : 'Reset Password'}
              </button>
            </form>
          )}
        </div>
      )}
    </div>
  );
};
