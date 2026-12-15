import { Ban, Bomb, BadgeCheck, Phone, Video, X } from 'lucide-react';
import { apiFetch, resolveMediaUrl } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useCall } from '../context/CallContext';
import { VerifiedBadge, getFontClass } from '../utils/themes';

export default function UserProfileCard({ targetUser, onClose, onUpdated }) {
  const { user, setUser } = useAuth();
  const { startCall } = useCall();

  if (!targetUser) return null;
  const isSelf = targetUser.id === user.id;
  const isBlocked = (user.blockedUsers || []).includes(targetUser.id);

  async function toggleBlock() {
    try {
      const data = await apiFetch(`/users/${targetUser.id}/block`, {
        method: isBlocked ? 'DELETE' : 'POST',
      });
      setUser((prev) => ({ ...prev, blockedUsers: data.blockedUsers }));
    } catch (err) {
      alert(err.message);
    }
  }

  async function adminVerify() {
    try {
      await apiFetch(`/admin/users/${targetUser.id}/verify`, {
        method: 'PATCH',
        body: JSON.stringify({ isVerified: !targetUser.isVerified }),
      });
      onUpdated?.();
      onClose();
    } catch (err) {
      alert(err.message);
    }
  }

  async function adminBomb() {
    try {
      await apiFetch('/admin/effect', {
        method: 'POST',
        body: JSON.stringify({ targetUserId: targetUser.id, effect: 'bomb' }),
      });
    } catch (err) {
      alert(err.message);
    }
  }

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-2xl border border-[var(--line-popup)] bg-[var(--bg-popup)] text-[var(--text-primary)] overflow-hidden shadow-2xl"
      >
        {/* Discord-style Cover Banner (GIF / PNG / JPG + Cover Text) */}
        <div className="relative h-32 bg-zinc-950 flex items-center justify-center">
          {targetUser.coverUrl ? (
            <img src={resolveMediaUrl(targetUser.coverUrl)} alt="Cover" className="h-full w-full object-cover" />
          ) : (
            <div className="h-full w-full bg-gradient-to-r from-fuchsia-600/40 via-indigo-600/40 to-cyan-500/40" />
          )}
          {targetUser.coverText && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/30 px-4 text-center">
              <span className="text-sm font-bold text-white drop-shadow">{targetUser.coverText}</span>
            </div>
          )}
          <button
            onClick={onClose}
            className="absolute top-3 right-3 rounded-full bg-black/60 p-1.5 text-zinc-200 hover:bg-black/80"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="px-5 pb-5">
          {/* Overlapping Avatar */}
          <div className="relative -mt-10 mb-3 inline-block">
            <div className="h-20 w-20 rounded-full border-4 border-zinc-900 bg-gradient-to-tr from-fuchsia-500 to-cyan-400 overflow-hidden flex items-center justify-center text-2xl font-bold text-zinc-950">
              {targetUser.avatarUrl ? (
                <img src={resolveMediaUrl(targetUser.avatarUrl)} alt="" className="h-full w-full object-cover" />
              ) : (
                (targetUser.displayName || targetUser.username || '?')[0].toUpperCase()
              )}
            </div>
            <span
              className={`absolute bottom-1 right-1 h-4 w-4 rounded-full border-2 border-zinc-900 ${
                targetUser.isOnline ? 'bg-emerald-400' : 'bg-zinc-600'
              }`}
            />
          </div>

          <div className="flex items-center gap-1.5">
            <h3 className={`text-lg font-bold ${getFontClass(targetUser.usernameFont)}`}>
              {targetUser.displayName || targetUser.username}
            </h3>
            <VerifiedBadge isVerified={targetUser.isVerified} size="h-4 w-4" />
            {targetUser.role === 'admin' && (
              <span className="rounded bg-amber-500/20 text-amber-300 px-1.5 py-0.5 text-[10px] font-semibold">
                ADMIN
              </span>
            )}
          </div>
          <p className={`text-xs text-zinc-400 ${getFontClass(targetUser.usernameFont)}`}>
            @{targetUser.username}
          </p>

          <div className="mt-3 rounded-2xl bg-zinc-950/70 border border-zinc-800/80 p-3">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500 mb-1">
              About Me
            </p>
            <p className="text-xs text-zinc-300">{targetUser.bio || 'No bio yet.'}</p>
          </div>

          {!isSelf && (
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                onClick={() => {
                  onClose();
                  startCall(targetUser, 'voice');
                }}
                className="flex-1 flex items-center justify-center gap-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 py-2 text-xs font-medium"
              >
                <Phone className="h-3.5 w-3.5" /> Voice
              </button>
              <button
                onClick={() => {
                  onClose();
                  startCall(targetUser, 'video');
                }}
                className="flex-1 flex items-center justify-center gap-1.5 rounded-xl bg-fuchsia-500/20 text-fuchsia-300 hover:bg-fuchsia-500/30 py-2 text-xs font-medium"
              >
                <Video className="h-3.5 w-3.5" /> Video
              </button>
              <button
                onClick={toggleBlock}
                className="flex items-center justify-center gap-1 rounded-xl bg-red-500/15 text-red-300 hover:bg-red-500/25 px-3 py-2 text-xs font-medium"
              >
                <Ban className="h-3.5 w-3.5" /> {isBlocked ? 'Unblock' : 'Block'}
              </button>
            </div>
          )}

          {user.role === 'admin' && !isSelf && (
            <div className="mt-2.5 pt-2.5 border-t border-zinc-800 flex gap-2">
              <button
                onClick={adminVerify}
                className="flex-1 flex items-center justify-center gap-1 rounded-xl bg-sky-500/20 text-sky-300 hover:bg-sky-500/30 py-2 text-xs font-medium"
              >
                <BadgeCheck className="h-3.5 w-3.5" />
                {targetUser.isVerified ? 'Remove Tick' : 'Give Blue Tick'}
              </button>
              <button
                onClick={adminBomb}
                className="flex items-center justify-center gap-1 rounded-xl bg-red-500/20 text-red-300 hover:bg-red-500/30 px-3 py-2 text-xs font-medium"
              >
                <Bomb className="h-3.5 w-3.5" /> Bomb
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
