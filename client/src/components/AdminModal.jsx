import { useEffect, useRef, useState } from 'react';
import { BadgeCheck, Bomb, Search, Shield, Sparkles, Users, X } from 'lucide-react';
import { apiFetch, resolveMediaUrl } from '../api/client';
import { VerifiedBadge, getFontClass } from '../utils/themes';

const EFFECTS = [
  { id: 'bomb', label: 'Bomb' },
  { id: 'confetti', label: 'Confetti' },
  { id: 'hearts', label: 'Hearts' },
  { id: 'fireworks', label: 'Fireworks' },
  { id: 'glitch', label: 'Glitch' },
];

export default function AdminModal({ onClose }) {
  const [stats, setStats] = useState({ totalUsers: 0, verifiedUsers: 0, onlineUsers: 0 });
  const [query, setQuery] = useState('');
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const debounceRef = useRef(null);

  useEffect(() => {
    apiFetch('/admin/stats')
      .then((d) => setStats(d))
      .catch((err) => setStatusMsg(err.message));
  }, []);

  async function searchUsers(q) {
    const trimmed = q.trim();
    if (!trimmed) {
      setUsers([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const data = await apiFetch(`/admin/users?q=${encodeURIComponent(trimmed)}`);
      setUsers(data.users || []);
    } catch (err) {
      setStatusMsg(err.message);
    } finally {
      setLoading(false);
    }
  }

  function handleQueryChange(val) {
    setQuery(val);
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => searchUsers(val), 180);
  }

  async function toggleVerify(u) {
    try {
      const data = await apiFetch(`/admin/users/${u.id}/verify`, {
        method: 'PATCH',
        body: JSON.stringify({ isVerified: !u.isVerified }),
      });
      setUsers((prev) => prev.map((row) => (row.id === u.id ? data.user : row)));
      apiFetch('/admin/stats').then((d) => setStats(d)).catch(() => {});
    } catch (err) {
      alert(err.message);
    }
  }

  async function triggerEffect(targetUserId, effect) {
    try {
      await apiFetch('/admin/effect', {
        method: 'POST',
        body: JSON.stringify({ targetUserId, effect }),
      });
      setStatusMsg(`Sent ${effect} effect`);
      setTimeout(() => setStatusMsg(''), 2500);
    } catch (err) {
      alert(err.message);
    }
  }

  async function updateCounts(u, fakeFollowers, fakeFollowing) {
    try {
      const data = await apiFetch(`/admin/users/${u.id}/counts`, {
        method: 'PATCH',
        body: JSON.stringify({ fakeFollowers, fakeFollowing }),
      });
      setUsers((prev) => prev.map((row) => (row.id === u.id ? data.user : row)));
      setStatusMsg(`Updated counts for @${u.username}`);
      setTimeout(() => setStatusMsg(''), 2500);
    } catch (err) {
      alert(err.message);
    }
  }

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-3 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl rounded-xl border border-[var(--line-popup)] bg-[var(--bg-popup)] text-[var(--text-primary)] overflow-hidden shadow-2xl max-h-[88dvh] flex flex-col"
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[var(--line-card)]">
          <div className="flex items-center gap-2">
            <Shield className="h-4 w-4 text-[var(--wash-blue)]" />
            <h3 className="text-sm font-semibold">Admin Controls</h3>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Total Users Summary (no username directory exposed) */}
        <div className="grid grid-cols-3 gap-2.5 px-5 py-3.5 border-b border-[var(--line-card)] bg-[var(--bg-card)]">
          <div className="rounded-xl border border-[var(--line-card)] bg-[var(--bg-elevated)] p-3">
            <p className="text-lg font-bold text-[var(--text-primary)] flex items-center gap-1.5">
              <Users className="h-4 w-4 text-[var(--wash-blue)]" />
              {stats.totalUsers.toLocaleString()}
            </p>
            <p className="text-[11px] text-[var(--text-secondary)]">Total Users</p>
          </div>
          <div className="rounded-xl border border-[var(--line-card)] bg-[var(--bg-elevated)] p-3">
            <p className="text-lg font-bold text-sky-400">
              {stats.verifiedUsers.toLocaleString()}
            </p>
            <p className="text-[11px] text-[var(--text-secondary)]">Verified</p>
          </div>
          <div className="rounded-xl border border-[var(--line-card)] bg-[var(--bg-elevated)] p-3">
            <p className="text-lg font-bold text-emerald-400">
              {stats.onlineUsers.toLocaleString()}
            </p>
            <p className="text-[11px] text-[var(--text-secondary)]">Online Now</p>
          </div>
        </div>

        <div className="px-5 py-3 border-b border-[var(--line-card)] flex flex-wrap items-center justify-between gap-2 bg-[var(--bg-card)]">
          <span className="text-xs text-[var(--text-secondary)]">Broadcast effect:</span>
          <div className="flex flex-wrap gap-1.5">
            {EFFECTS.map((ef) => (
              <button
                key={ef.id}
                onClick={() => triggerEffect('all', ef.id)}
                className="rounded-lg border border-[var(--line-card)] bg-[var(--bg-elevated)] hover:border-[var(--wash-blue)] px-2.5 py-1 text-xs font-medium transition"
              >
                {ef.label}
              </button>
            ))}
          </div>
        </div>

        {statusMsg && (
          <div className="px-5 py-2 bg-emerald-500/15 text-emerald-300 text-xs border-b border-emerald-500/20">
            {statusMsg}
          </div>
        )}

        <div className="p-4 space-y-3 overflow-y-auto">
          <div className="relative">
            <Search className="h-4 w-4 text-[var(--text-secondary)] absolute left-3 top-3" />
            <input
              type="text"
              value={query}
              onChange={(e) => handleQueryChange(e.target.value)}
              placeholder="Search a specific username to verify, bomb, or boost..."
              className="w-full h-10 rounded-xl bg-[var(--bg-elevated)] border border-[var(--line-card)] pl-9 pr-3 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:border-[var(--wash-blue)]"
            />
          </div>

          {loading ? (
            <p className="text-xs text-[var(--text-secondary)] text-center py-4">Searching...</p>
          ) : (
            users.map((u) => (
              <div
                key={u.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--line-card)] bg-[var(--bg-card)] p-3"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="h-9 w-9 rounded-full bg-[var(--wash-blue)] overflow-hidden flex items-center justify-center text-xs font-bold text-slate-950">
                    {u.avatarUrl ? (
                      <img
                        src={resolveMediaUrl(u.avatarUrl)}
                        alt=""
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      (u.displayName || u.username)[0].toUpperCase()
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className={`text-xs font-semibold truncate ${getFontClass(u.usernameFont)}`}>
                        {u.displayName}
                      </span>
                      <VerifiedBadge isVerified={u.isVerified} />
                      {u.role === 'admin' && (
                        <span className="rounded bg-[var(--butter)]/20 text-[var(--butter)] px-1.5 py-0.5 text-[10px] font-semibold">
                          ADMIN
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-[var(--text-secondary)]">@{u.username}</p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => toggleVerify(u)}
                    className={`flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium border transition ${
                      u.isVerified
                        ? 'bg-sky-500/15 text-sky-300 border-sky-500/30'
                        : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] border-[var(--line-card)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <BadgeCheck className="h-3.5 w-3.5" />
                    {u.isVerified ? 'Verified' : 'Verify'}
                  </button>

                  <button
                    onClick={() => triggerEffect(u.id, 'bomb')}
                    title="Bomb this user"
                    className="flex items-center gap-1 rounded-lg bg-rose-500/15 border border-rose-500/25 text-rose-300 hover:bg-rose-500/25 px-2.5 py-1.5 text-xs font-medium transition"
                  >
                    <Bomb className="h-3.5 w-3.5" /> Bomb
                  </button>

                  <button
                    onClick={() => triggerEffect(u.id, 'confetti')}
                    title="Send confetti"
                    className="rounded-lg bg-[var(--bg-elevated)] border border-[var(--line-card)] text-[var(--wash-blue)] hover:border-[var(--wash-blue)] p-1.5 transition"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="w-full pt-2 mt-1 border-t border-[var(--line-subtle)] flex flex-wrap items-center gap-2 text-[11px]">
                  <span className="text-[var(--text-secondary)]">Boost counts:</span>
                  <label className="flex items-center gap-1">
                    <span className="text-[var(--text-secondary)]">Followers</span>
                    <input
                      type="number"
                      min={0}
                      defaultValue={u.fakeFollowers || 0}
                      onBlur={(e) => updateCounts(u, Number(e.target.value), u.fakeFollowing || 0)}
                      className="w-20 h-7 rounded bg-[var(--bg-elevated)] border border-[var(--line-card)] px-2 text-xs text-[var(--text-primary)]"
                    />
                  </label>
                  <label className="flex items-center gap-1">
                    <span className="text-[var(--text-secondary)]">Following</span>
                    <input
                      type="number"
                      min={0}
                      defaultValue={u.fakeFollowing || 0}
                      onBlur={(e) => updateCounts(u, u.fakeFollowers || 0, Number(e.target.value))}
                      className="w-20 h-7 rounded bg-[var(--bg-elevated)] border border-[var(--line-card)] px-2 text-xs text-[var(--text-primary)]"
                    />
                  </label>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
