import { useState } from 'react';
import { ArrowLeft, Download, RefreshCw } from 'lucide-react';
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
          ? `Reset link ready (${data.remainingAttempts} resends left).`
          : `Reset link sent (${data.remainingAttempts} resends left).`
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
      setInfo(data.message || 'Password updated. Sign in with your new password.');
      setForm((prev) => ({ ...prev, password: '', resetToken: '', newPassword: '' }));
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-[100dvh] bg-[var(--bg-canvas)] text-[var(--text-primary)] flex flex-col pb-[env(safe-area-inset-bottom)]">
      {/* Top 1px editorial header bar */}
      <header className="min-h-[calc(3.5rem+env(safe-area-inset-top))] pt-[env(safe-area-inset-top)] border-b border-[var(--line-subtle)] px-4 sm:px-6 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <img src="/icon-192.png" alt="Chapsta" className="h-6 w-6 rounded-md" />
          <span className="text-sm font-semibold tracking-tight">Chapsta</span>
        </div>
        {!isInstalled && (
          <button
            type="button"
            onClick={triggerInstall}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--line-card)] bg-[var(--bg-card)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition"
          >
            <Download className="h-3.5 w-3.5 text-[var(--wash-blue)]" /> Install App
          </button>
        )}
      </header>

      {installTip && (
        <div className="border-b border-[var(--line-subtle)] bg-[var(--bg-rail)] px-6 py-2 text-xs text-[var(--text-secondary)] flex items-center justify-between">
          <span>{installTip}</span>
          <button
            type="button"
            onClick={() => setInstallTip('')}
            className="text-[var(--butter)] font-medium ml-4"
          >
            Dismiss
          </button>
        </div>
      )}

      <main className="flex-1 flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-4xl grid grid-cols-1 md:grid-cols-2 border border-[var(--line-card)] rounded-xl overflow-hidden bg-[var(--bg-card)]">
          {/* Left editorial column */}
          <div className="p-8 md:p-10 bg-[var(--bg-rail)] border-b md:border-b-0 md:border-r border-[var(--line-subtle)] flex flex-col justify-between gap-8">
            <div className="space-y-3">
              <p className="text-[11px] font-medium uppercase tracking-widest text-[var(--wash-blue)]">
                Private Ephemeral Messaging
              </p>
              <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight leading-snug text-[var(--text-primary)]">
                Conversations that stay between confirmed friends.
              </h1>
              <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                Follow-to-confirm connections, disappearing chats with zero database history, 24h
                stories, live calls, and offline Bluetooth messaging.
              </p>
            </div>

            <div className="border-t border-[var(--line-subtle)] pt-5 space-y-2.5 text-xs text-[var(--text-secondary)]">
              <div className="flex items-center justify-between">
                <span>Chat persistence</span>
                <span className="text-[var(--text-primary)] font-medium">RAM-only, auto-expires</span>
              </div>
              <div className="flex items-center justify-between">
                <span>Connections</span>
                <span className="text-[var(--text-primary)] font-medium">Approval required</span>
              </div>
              <div className="flex items-center justify-between">
                <span>Calls &amp; screen share</span>
                <span className="text-[var(--text-primary)] font-medium">Peer-to-peer WebRTC</span>
              </div>
            </div>
          </div>

          {/* Right form column */}
          <div className="p-8 md:p-10 flex flex-col justify-center">
            {mode !== 'forgot' && (
              <div className="flex items-center gap-6 border-b border-[var(--line-subtle)] mb-6">
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setError('');
                    setInfo('');
                  }}
                  className={`pb-3 text-sm font-medium border-b-2 -mb-px transition ${
                    mode === 'login'
                      ? 'border-[var(--butter)] text-[var(--text-primary)]'
                      : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  Sign in
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('register');
                    setError('');
                    setInfo('');
                  }}
                  className={`pb-3 text-sm font-medium border-b-2 -mb-px transition ${
                    mode === 'register'
                      ? 'border-[var(--butter)] text-[var(--text-primary)]'
                      : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  Create account
                </button>
              </div>
            )}

            {error && (
              <div className="mb-4 rounded-lg border border-rose-400/35 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                {error}
              </div>
            )}

            {info && (
              <div className="mb-4 rounded-lg border border-emerald-400/35 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
                {info}
              </div>
            )}

            {mode === 'forgot' ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => {
                      setMode('login');
                      setError('');
                      setInfo('');
                    }}
                    className="inline-flex items-center gap-1.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" /> Back to sign in
                  </button>
                  <span className="text-[11px] text-[var(--text-secondary)]">
                    {remainingResends}/5 resends left
                  </span>
                </div>

                <form onSubmit={handleSendResetLink} className="space-y-3">
                  <div>
                    <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                      Username or email
                    </label>
                    <input
                      type="text"
                      required
                      value={form.identifier}
                      onChange={(e) => setForm({ ...form, identifier: e.target.value })}
                      className="w-full h-10 rounded-lg bg-[var(--bg-elevated)] border border-[var(--line-card)] px-3 text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--wash-blue)]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={submitting || remainingResends <= 0}
                    className="w-full h-10 rounded-lg border border-[var(--line-card)] bg-[var(--bg-elevated)] text-xs font-medium text-[var(--wash-blue)] hover:brightness-110 inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    {remainingResends <= 0
                      ? 'Resend limit reached (5/5)'
                      : linkSent
                      ? `Resend link (${remainingResends} left)`
                      : 'Send reset link'}
                  </button>
                </form>

                {linkSent && (
                  <form
                    onSubmit={handleResetPassword}
                    className="space-y-3 pt-4 border-t border-[var(--line-subtle)]"
                  >
                    <div>
                      <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                        Reset token
                      </label>
                      <input
                        type="text"
                        required
                        value={form.resetToken}
                        onChange={(e) => setForm({ ...form, resetToken: e.target.value })}
                        className="w-full h-10 rounded-lg bg-[var(--bg-elevated)] border border-[var(--line-card)] px-3 text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--wash-blue)]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                        New password
                      </label>
                      <input
                        type="password"
                        required
                        minLength={6}
                        value={form.newPassword}
                        onChange={(e) => setForm({ ...form, newPassword: e.target.value })}
                        className="w-full h-10 rounded-lg bg-[var(--bg-elevated)] border border-[var(--line-card)] px-3 text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--wash-blue)]"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full h-10 rounded-lg bg-[var(--butter)] text-[var(--butter-text)] text-sm font-semibold hover:brightness-105 transition disabled:opacity-50"
                    >
                      {submitting ? 'Updating...' : 'Update password'}
                    </button>
                  </form>
                )}
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-3.5">
                {mode === 'login' ? (
                  <div>
                    <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                      Username or email
                    </label>
                    <input
                      type="text"
                      required
                      value={form.identifier}
                      onChange={(e) => setForm({ ...form, identifier: e.target.value })}
                      className="w-full h-10 rounded-lg bg-[var(--bg-elevated)] border border-[var(--line-card)] px-3 text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--wash-blue)]"
                    />
                  </div>
                ) : (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                          Username
                        </label>
                        <input
                          type="text"
                          required
                          value={form.username}
                          onChange={(e) => setForm({ ...form, username: e.target.value })}
                          className="w-full h-10 rounded-lg bg-[var(--bg-elevated)] border border-[var(--line-card)] px-3 text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--wash-blue)]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                          Display name
                        </label>
                        <input
                          type="text"
                          value={form.displayName}
                          onChange={(e) => setForm({ ...form, displayName: e.target.value })}
                          className="w-full h-10 rounded-lg bg-[var(--bg-elevated)] border border-[var(--line-card)] px-3 text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--wash-blue)]"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                        Email
                      </label>
                      <input
                        type="email"
                        required
                        value={form.email}
                        onChange={(e) => setForm({ ...form, email: e.target.value })}
                        className="w-full h-10 rounded-lg bg-[var(--bg-elevated)] border border-[var(--line-card)] px-3 text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--wash-blue)]"
                      />
                    </div>
                  </>
                )}

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-medium text-[var(--text-secondary)]">
                      Password
                    </label>
                    {mode === 'login' && (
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
                    )}
                  </div>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    className="w-full h-10 rounded-lg bg-[var(--bg-elevated)] border border-[var(--line-card)] px-3 text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--wash-blue)]"
                  />
                </div>

                <label className="flex items-start gap-2.5 pt-1 text-xs text-[var(--text-secondary)] cursor-pointer">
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
                      className="text-[var(--wash-blue)] underline"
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
                      className="text-[var(--wash-blue)] underline"
                    >
                      Privacy Policy
                    </button>
                    .
                  </span>
                </label>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full h-10 rounded-lg bg-[var(--butter)] text-[var(--butter-text)] text-sm font-semibold hover:brightness-105 transition disabled:opacity-50"
                >
                  {submitting ? 'Please wait...' : mode === 'login' ? 'Sign in' : 'Create account'}
                </button>
              </form>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
