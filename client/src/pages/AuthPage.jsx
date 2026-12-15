import { useState } from 'react';
import { ArrowLeft, Download, Flame, KeyRound, Lock, Mail, RefreshCw, User as UserIcon } from 'lucide-react';
import { apiFetch } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { usePwaInstall } from '../hooks/usePwaInstall';

export default function AuthPage({ onOpenLegal }) {
  const { login, register } = useAuth();
  const { isInstalled, triggerInstall, installTip, setInstallTip } = usePwaInstall();
  const [mode, setMode] = useState('login'); // login | register | forgot
  const [agreedTerms, setAgreedTerms] = useState(false);
  const [form, setForm] = useState({
    username: '',
    email: '',
    displayName: '',
    identifier: '',
    password: '',
    resetToken: '',
    newPassword: '',
  });
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [remainingResends, setRemainingResends] = useState(5);
  const [linkSent, setLinkSent] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setInfo('');
    if (!agreedTerms) {
      setError('Please check "Yes, I agree" to the Terms & Conditions and Privacy Policy.');
      return;
    }
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await login(form.identifier, form.password);
      } else {
        await register({
          username: form.username,
          email: form.email,
          displayName: form.displayName,
          password: form.password,
        });
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSendResetLink(e) {
    if (e) e.preventDefault();
    setError('');
    setInfo('');
    setSubmitting(true);
    try {
      const data = await apiFetch('/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ identifier: form.identifier }),
      });
      setLinkSent(true);
      setRemainingResends(data.remainingAttempts);
      setInfo(
        data.devResetToken
          ? `Reset link ready! (${data.remainingAttempts} resends left)`
          : `Reset link sent! (${data.remainingAttempts} resends left)`
      );
      if (data.devResetToken) {
        setForm((prev) => ({ ...prev, resetToken: data.devResetToken }));
      }
    } catch (err) {
      setError(err.message);
      if (err.message.toLowerCase().includes('limit')) {
        setRemainingResends(0);
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResetPassword(e) {
    e.preventDefault();
    setError('');
    setInfo('');
    setSubmitting(true);
    try {
      const data = await apiFetch('/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ token: form.resetToken, newPassword: form.newPassword }),
      });
      setMode('login');
      setLinkSent(false);
      setRemainingResends(5);
      setInfo(data.message || 'Password updated! Sign in with your new password.');
      setForm((prev) => ({ ...prev, password: '', resetToken: '', newPassword: '' }));
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[var(--bg-canvas)] wash-glow px-4">
      <div className="w-full max-w-md rounded-2xl border border-[var(--line-card)] bg-[var(--bg-card)] p-8 shadow-2xl">
        <div className="flex flex-col items-center pb-6 border-b border-[var(--line-subtle)]">
          <div className="h-12 w-12 rounded-xl bg-[var(--butter)] flex items-center justify-center shadow mb-3">
            <Flame className="h-6 w-6 text-[var(--butter-text)]" />
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-[var(--text-primary)]">Chapsta</h1>
          <p className="text-xs text-[var(--text-secondary)] mt-1">
            Follow to connect · Disappearing snaps · Live calls
          </p>
        </div>

        {mode !== 'forgot' && (
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[var(--bg-rail)] border border-[var(--line-subtle)] my-6">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
                setInfo('');
              }}
              className={`h-10 text-sm font-medium rounded-lg transition ${
                mode === 'login'
                  ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)] border border-[var(--line-card)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError('');
                setInfo('');
              }}
              className={`h-10 text-sm font-medium rounded-lg transition ${
                mode === 'register'
                  ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)] border border-[var(--line-card)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              Create Account
            </button>
          </div>
        )}

        {error && (
          <div className="my-4 rounded-xl border border-red-400/40 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-300">
            {error}
          </div>
        )}

        {info && (
          <div className="my-4 rounded-xl border border-emerald-400/40 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-300">
            {info}
          </div>
        )}

        {mode === 'forgot' ? (
          <div className="mt-5 space-y-4">
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError('');
                  setInfo('');
                }}
                className="flex items-center gap-1 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Back to Sign In
              </button>
              <span className="text-[11px] text-[var(--text-secondary)]">
                Resends left: <strong>{remainingResends}/5</strong>
              </span>
            </div>

            <form onSubmit={handleSendResetLink} className="space-y-3">
              <div className="relative">
                <UserIcon className="h-4 w-4 text-[var(--text-secondary)] absolute left-3.5 top-3.5" />
                <input
                  type="text"
                  required
                  placeholder="Enter your username or email"
                  value={form.identifier}
                  onChange={(e) => setForm({ ...form, identifier: e.target.value })}
                  className="w-full h-11 rounded-xl bg-[var(--bg-elevated)] border border-[var(--line-card)] pl-10 pr-4 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:border-[var(--wash-blue)]"
                />
              </div>

              <button
                type="submit"
                disabled={submitting || remainingResends <= 0}
                className="w-full h-10 rounded-xl bg-[var(--bg-elevated)] border border-[var(--line-card)] text-xs font-semibold text-[var(--wash-blue)] hover:brightness-110 flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                {remainingResends <= 0
                  ? 'Resend Limit Reached (5/5)'
                  : linkSent
                  ? `Resend Link (${remainingResends} left)`
                  : 'Send Reset Link'}
              </button>
            </form>

            {linkSent && (
              <form
                onSubmit={handleResetPassword}
                className="space-y-3 pt-3 border-t border-[var(--line-subtle)]"
              >
                <div className="relative">
                  <KeyRound className="h-4 w-4 text-[var(--text-secondary)] absolute left-3.5 top-3.5" />
                  <input
                    type="text"
                    required
                    placeholder="Paste reset token"
                    value={form.resetToken}
                    onChange={(e) => setForm({ ...form, resetToken: e.target.value })}
                    className="w-full h-11 rounded-xl bg-[var(--bg-elevated)] border border-[var(--line-card)] pl-10 pr-4 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:border-[var(--wash-blue)]"
                  />
                </div>
                <div className="relative">
                  <Lock className="h-4 w-4 text-[var(--text-secondary)] absolute left-3.5 top-3.5" />
                  <input
                    type="password"
                    required
                    minLength={6}
                    placeholder="New password (min 6 chars)"
                    value={form.newPassword}
                    onChange={(e) => setForm({ ...form, newPassword: e.target.value })}
                    className="w-full h-11 rounded-xl bg-[var(--bg-elevated)] border border-[var(--line-card)] pl-10 pr-4 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:border-[var(--wash-blue)]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full h-11 rounded-xl bg-[var(--butter)] text-[var(--butter-text)] text-sm font-semibold hover:brightness-105 transition disabled:opacity-50"
                >
                  {submitting ? 'Updating...' : 'Reset Password'}
                </button>
              </form>
            )}
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3">
            {mode === 'login' ? (
              <div className="relative">
                <UserIcon className="h-4 w-4 text-[var(--text-secondary)] absolute left-3.5 top-3.5" />
                <input
                  type="text"
                  required
                  placeholder="Username or email"
                  value={form.identifier}
                  onChange={(e) => setForm({ ...form, identifier: e.target.value })}
                  className="w-full h-11 rounded-xl bg-[var(--bg-elevated)] border border-[var(--line-card)] pl-10 pr-4 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:border-[var(--wash-blue)]"
                />
              </div>
            ) : (
              <>
                <div className="relative">
                  <UserIcon className="h-4 w-4 text-[var(--text-secondary)] absolute left-3.5 top-3.5" />
                  <input
                    type="text"
                    required
                    placeholder="Username (e.g. alex_99)"
                    value={form.username}
                    onChange={(e) => setForm({ ...form, username: e.target.value })}
                    className="w-full h-11 rounded-xl bg-[var(--bg-elevated)] border border-[var(--line-card)] pl-10 pr-4 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:border-[var(--wash-blue)]"
                  />
                </div>
                <input
                  type="text"
                  placeholder="Display name"
                  value={form.displayName}
                  onChange={(e) => setForm({ ...form, displayName: e.target.value })}
                  className="w-full h-11 rounded-xl bg-[var(--bg-elevated)] border border-[var(--line-card)] px-4 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:border-[var(--wash-blue)]"
                />
                <div className="relative">
                  <Mail className="h-4 w-4 text-[var(--text-secondary)] absolute left-3.5 top-3.5" />
                  <input
                    type="email"
                    required
                    placeholder="Email address"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className="w-full h-11 rounded-xl bg-[var(--bg-elevated)] border border-[var(--line-card)] pl-10 pr-4 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:border-[var(--wash-blue)]"
                  />
                </div>
              </>
            )}

            <div className="relative">
              <Lock className="h-4 w-4 text-[var(--text-secondary)] absolute left-3.5 top-3.5" />
              <input
                type="password"
                required
                minLength={6}
                placeholder="Password (min 6 chars)"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                className="w-full h-11 rounded-xl bg-[var(--bg-elevated)] border border-[var(--line-card)] pl-10 pr-4 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:border-[var(--wash-blue)]"
              />
            </div>

            {mode === 'login' && (
              <div className="text-right">
                <button
                  type="button"
                  onClick={() => {
                    setMode('forgot');
                    setError('');
                    setInfo('');
                  }}
                  className="text-xs text-[var(--wash-blue)] hover:underline"
                >
                  Forgot password?
                </button>
              </div>
            )}

            <label className="flex items-start gap-2.5 rounded-xl border border-[var(--line-card)] bg-[var(--bg-elevated)] p-3 text-xs text-[var(--text-secondary)] cursor-pointer">
              <input
                type="checkbox"
                checked={agreedTerms}
                onChange={(e) => setAgreedTerms(e.target.checked)}
                className="mt-0.5 accent-[var(--butter)] h-4 w-4 shrink-0"
              />
              <span>
                <strong className="text-[var(--text-primary)]">Yes, I agree</strong> to the{' '}
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    onOpenLegal?.('terms');
                  }}
                  className="text-[var(--wash-blue)] underline hover:brightness-110"
                >
                  Terms &amp; Conditions
                </button>{' '}
                and{' '}
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    onOpenLegal?.('privacy');
                  }}
                  className="text-[var(--wash-blue)] underline hover:brightness-110"
                >
                  Privacy Policy
                </button>
                .
              </span>
            </label>

            <button
              type="submit"
              disabled={submitting}
              className="w-full h-11 rounded-xl bg-[var(--butter)] text-[var(--butter-text)] text-sm font-semibold hover:brightness-105 transition disabled:opacity-50 mt-2"
            >
              {submitting ? 'Please wait...' : mode === 'login' ? 'Sign In' : 'Join Chapsta'}
            </button>
          </form>
        )}

        {!isInstalled && (
          <div className="mt-5 pt-4 border-t border-[var(--line-subtle)] flex flex-col items-center gap-2">
            <button
              type="button"
              onClick={triggerInstall}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--line-card)] px-3.5 py-2 text-xs font-medium text-[var(--wash-blue)] hover:brightness-110 transition"
            >
              <Download className="h-3.5 w-3.5" /> Download Chapsta App (PWA)
            </button>
            {installTip && (
              <p className="text-[11px] text-[var(--text-secondary)] text-center">
                {installTip}{' '}
                <button
                  type="button"
                  onClick={() => setInstallTip('')}
                  className="underline text-[var(--butter)]"
                >
                  Dismiss
                </button>
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
