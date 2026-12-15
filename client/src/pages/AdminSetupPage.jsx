import { useState } from 'react';
import { ArrowLeft, Lock, Mail, Shield, User as UserIcon } from 'lucide-react';
import { apiFetch, setToken } from '../api/client';
import { useAuth } from '../context/AuthContext';

export default function AdminSetupPage({ onBack }) {
  const { setUser } = useAuth();
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const data = await apiFetch('/admin/setup', {
        method: 'POST',
        body: JSON.stringify({ username, displayName, email, password }),
      });
      setToken(data.token);
      setUser(data.user);
      window.history.replaceState({}, '', '/');
      onBack?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[var(--bg-canvas)] wash-glow px-4">
      <div className="w-full max-w-md rounded-2xl border border-[var(--line-popup)] bg-[var(--bg-popup)] p-8 shadow-2xl">
        <div className="flex items-center justify-between pb-5 border-b border-[var(--line-card)] mb-5">
          <div className="flex items-center gap-2.5">
            <div className="h-10 w-10 rounded-xl bg-sky-500/20 border border-sky-400/30 flex items-center justify-center">
              <Shield className="h-5 w-5 text-sky-400" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-[var(--text-primary)]">Admin Account Setup</h1>
              <p className="text-[11px] text-[var(--text-secondary)]">
                Removes previous admins &amp; creates 1 new Admin
              </p>
            </div>
          </div>
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="h-9 w-9 rounded-xl bg-[var(--bg-elevated)] border border-[var(--line-card)] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              title="Back to Sign In"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
          )}
        </div>

        {error && (
          <div className="mb-4 rounded-xl border border-red-400/40 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-300">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="relative">
            <UserIcon className="h-4 w-4 text-[var(--text-secondary)] absolute left-3.5 top-3.5" />
            <input
              type="text"
              required
              placeholder="New Admin Username (ID)"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full h-11 rounded-xl bg-[var(--bg-elevated)] border border-[var(--line-card)] pl-10 pr-4 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:border-[var(--wash-blue)]"
            />
          </div>

          <input
            type="text"
            placeholder="Admin Display Name (optional)"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            className="w-full h-11 rounded-xl bg-[var(--bg-elevated)] border border-[var(--line-card)] px-4 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:border-[var(--wash-blue)]"
          />

          <div className="relative">
            <Mail className="h-4 w-4 text-[var(--text-secondary)] absolute left-3.5 top-3.5" />
            <input
              type="email"
              required
              placeholder="Admin Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full h-11 rounded-xl bg-[var(--bg-elevated)] border border-[var(--line-card)] pl-10 pr-4 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:border-[var(--wash-blue)]"
            />
          </div>

          <div className="relative">
            <Lock className="h-4 w-4 text-[var(--text-secondary)] absolute left-3.5 top-3.5" />
            <input
              type="password"
              required
              minLength={6}
              placeholder="New Admin Password (min 6 chars)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full h-11 rounded-xl bg-[var(--bg-elevated)] border border-[var(--line-card)] pl-10 pr-4 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:border-[var(--wash-blue)]"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full h-11 rounded-xl bg-[var(--butter)] text-[var(--butter-text)] text-sm font-bold hover:brightness-105 transition disabled:opacity-50 mt-2"
          >
            {submitting ? 'Resetting & Creating Admin...' : 'Reset Old Admins & Create Admin'}
          </button>
        </form>
      </div>
    </div>
  );
}
