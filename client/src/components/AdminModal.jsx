import { useEffect, useState } from 'react';
import { BadgeCheck, Bomb, Shield, Sparkles, X } from 'lucide-react';
import { apiFetch, resolveMediaUrl } from '../api/client';
import { VerifiedBadge, getFontClass } from '../utils/themes';

const EFFECTS = [
  { id: 'bomb', label: '💣 Bomb' },
  { id: 'confetti', label: '🎉 Confetti' },
  { id: 'hearts', label: '💖 Hearts' },
  { id: 'fireworks', label: '🎆 Fireworks' },
  { id: 'glitch', label: '⚡ Glitch' },
];

export default function AdminModal({ onClose }) {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusMsg, setStatusMsg] = useState('');

  async function loadUsers() {
    setLoading(true);
    try {
      const data = await apiFetch('/admin/users');
      setUsers(data.users || []);
    } catch (err) {
      setStatusMsg(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadUsers();
  }, []);

  async function toggleVerify(u) {
    try {
      const data = await apiFetch(`/admin/users/${u.id}/verify`, {
        method: 'PATCH',
        body: JSON.stringify({ isVerified: !u.isVerified }),
      });
      setUsers((prev) => prev.map((row) => (row.id === u.id ? data.user : row)));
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
      setStatusMsg(`Sent ${effect} effect!`);
      setTimeout(() => setStatusMsg(''), 2500);
    } catch (err) {
      alert(err.message);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="w-full max-w-2xl rounded-2xl border border-[var(--line-popup)] bg-[var(--bg-popup)] text-[var(--text-primary)] overflow-hidden shadow-2xl max-h-[85vh] flex flex-col">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[var(--line-card)]">
          <div className="flex items-center gap-2">
            <Shield className="h-4 w-4 text-sky-400" />
            <h3 className="text-sm font-semibold">Admin Control Panel — Verify &amp; Effects</h3>
          </div>
          <button onClick={onClose} className="rounded-full p-1 text-zinc-400 hover:text-white">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="px-5 py-3 border-b border-zinc-800/80 flex flex-wrap items-center justify-between gap-2 bg-zinc-950/60">
          <span className="text-xs text-zinc-400">Broadcast effect to all online users:</span>
          <div className="flex flex-wrap gap-1.5">
            {EFFECTS.map((ef) => (
              <button
                key={ef.id}
                onClick={() => triggerEffect('all', ef.id)}
                className="rounded-xl bg-zinc-800 hover:bg-zinc-700 px-2.5 py-1 text-xs font-medium transition"
              >
                {ef.label} All
              </button>
            ))}
          </div>
        </div>

        {statusMsg && (
          <div className="px-5 py-2 bg-emerald-500/15 text-emerald-300 text-xs">{statusMsg}</div>
        )}

        <div className="p-4 space-y-2.5 overflow-y-auto">
          {loading ? (
            <p className="text-xs text-zinc-400 text-center py-6">Loading users...</p>
          ) : (
            users.map((u) => (
              <div
                key={u.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-zinc-800 bg-zinc-950/60 p-3"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="h-9 w-9 rounded-full bg-gradient-to-tr from-fuchsia-500 to-cyan-400 overflow-hidden flex items-center justify-center text-xs font-bold text-zinc-950">
                    {u.avatarUrl ? (
                      <img src={resolveMediaUrl(u.avatarUrl)} alt="" className="h-full w-full object-cover" />
                    ) : (
                      (u.displayName || u.username)[0].toUpperCase()
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1">
                      <span className={`text-xs font-semibold truncate ${getFontClass(u.usernameFont)}`}>
                        {u.displayName}
                      </span>
                      <VerifiedBadge isVerified={u.isVerified} />
                      {u.role === 'admin' && (
                        <span className="rounded bg-amber-500/20 text-amber-300 px-1.5 py-0.5 text-[10px]">
                          ADMIN
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-zinc-400">@{u.username}</p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => toggleVerify(u)}
                    className={`flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-medium transition ${
                      u.isVerified
                        ? 'bg-sky-500/20 text-sky-300 border border-sky-500/30'
                        : 'bg-zinc-800 text-zinc-300 hover:bg-zinc-700'
                    }`}
                  >
                    <BadgeCheck className="h-3.5 w-3.5" />
                    {u.isVerified ? 'Verified' : 'Give Blue Tick'}
                  </button>

                  <button
                    onClick={() => triggerEffect(u.id, 'bomb')}
                    title="Bomb this user"
                    className="flex items-center gap-1 rounded-xl bg-red-500/20 text-red-300 hover:bg-red-500/30 px-2.5 py-1.5 text-xs font-medium transition"
                  >
                    <Bomb className="h-3.5 w-3.5" /> Bomb
                  </button>

                  <button
                    onClick={() => triggerEffect(u.id, 'confetti')}
                    title="Send confetti"
                    className="rounded-xl bg-fuchsia-500/20 text-fuchsia-300 hover:bg-fuchsia-500/30 p-1.5"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
