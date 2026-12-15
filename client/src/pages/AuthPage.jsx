import { useState } from 'react';
import { Flame, Lock, Mail, User as UserIcon } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function AuthPage({ onOpenAdminSetup }) {
  const { login, register } = useAuth();
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({
    username: '',
    email: '',
    displayName: '',
    identifier: '',
    password: '',
  });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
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

        <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[var(--bg-rail)] border border-[var(--line-subtle)] my-6">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError('');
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

        {error && (
          <div className="mb-4 rounded-xl border border-red-400/40 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-300">
            {error}
          </div>
        )}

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

          <button
            type="submit"
            disabled={submitting}
            className="w-full h-11 rounded-xl bg-[var(--butter)] text-[var(--butter-text)] text-sm font-semibold hover:brightness-105 transition disabled:opacity-50 mt-2"
          >
            {submitting ? 'Please wait...' : mode === 'login' ? 'Sign In' : 'Join Chapsta'}
          </button>
        </form>

        {onOpenAdminSetup && (
          <div className="mt-5 pt-4 border-t border-[var(--line-subtle)] text-center">
            <button
              type="button"
              onClick={onOpenAdminSetup}
              className="text-xs text-[var(--wash-blue)] hover:underline"
            >
              Reset &amp; Create Admin Account →
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
