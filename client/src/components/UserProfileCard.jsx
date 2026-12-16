import { useEffect, useState } from 'react';
import { Ban, Bomb, BadgeCheck, Lock, Phone, Video, X } from 'lucide-react';
import { apiFetch, resolveMediaUrl } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useCall } from '../context/CallContext';
import { VerifiedBadge, formatFollowCount, getFontClass } from '../utils/themes';
import { isVideoMediaUrl } from '../utils/compress';
import DecoratedAvatar from './DecoratedAvatar';
import ProfileEffectOverlay from './ProfileEffectOverlay';

export default function UserProfileCard({
  targetUser,
  onClose,
  onUpdated,
  onOpenMedia,
  onFollowAction,
}) {
  const { user, setUser } = useAuth();
  const { startCall } = useCall();
  const [stats, setStats] = useState({ followersCount: 0, followingCount: 0, hideFollowLists: false });
  const [listMode, setListMode] = useState(null); // null | 'followers' | 'following'
  const [listData, setListData] = useState({ followers: [], following: [], message: '' });

  useEffect(() => {
    if (!targetUser?.id) return;
    setListMode(null);
    apiFetch(`/follows/stats/${targetUser.id}`)
      .then((d) => setStats(d))
      .catch(() => {});
  }, [targetUser?.id]);

  if (!targetUser) return null;
  const isSelf = targetUser.id === user.id;
  const isBlocked = (user.blockedUsers || []).includes(targetUser.id);
  const isConnected = !targetUser.followStatus || targetUser.followStatus === 'accepted';

  async function openList(mode) {
    if (listMode === mode) {
      setListMode(null);
      return;
    }
    setListMode(mode);
    try {
      const data = await apiFetch(`/follows/list/${targetUser.id}`);
      if (data.hidden) {
        setListData({ followers: [], following: [], message: 'User hid their follow lists.' });
      } else {
        setListData({ followers: data.followers || [], following: data.following || [], message: '' });
      }
    } catch (err) {
      setListData({ followers: [], following: [], message: err.message });
    }
  }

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

  const activeItems = listMode === 'followers' ? listData.followers : listData.following;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-sm rounded-xl border border-[var(--line-popup)] ring-1 ring-white/5 bg-[var(--bg-popup)] text-[var(--text-primary)] shadow-2xl max-h-[90dvh] overflow-y-auto"
      >
        <ProfileEffectOverlay effect={targetUser.profileEffect} />
        <div className="relative h-32 bg-[var(--bg-card)] flex items-center justify-center border-b border-[var(--line-popup)]">
          {targetUser.coverUrl ? (
            isVideoMediaUrl(targetUser.coverUrl) ? (
              <video
                src={resolveMediaUrl(targetUser.coverUrl)}
                autoPlay
                loop
                muted
                playsInline
                disablePictureInPicture
                onContextMenu={(e) => e.preventDefault()}
                onClick={() => {
                  onClose();
                  onOpenMedia?.({
                    url: resolveMediaUrl(targetUser.coverUrl),
                    type: 'video',
                    id: `cover-${targetUser.id}`,
                    title: `${targetUser.displayName || targetUser.username} — Video Banner`,
                    downloadable: isSelf,
                  });
                }}
                className="h-full w-full object-cover object-center cursor-pointer select-none"
              />
            ) : (
              <img
                src={resolveMediaUrl(targetUser.coverUrl)}
                alt="Cover"
                draggable={false}
                onContextMenu={(e) => e.preventDefault()}
                onClick={() => {
                  onClose();
                  onOpenMedia?.({
                    url: resolveMediaUrl(targetUser.coverUrl),
                    type: 'image',
                    id: `cover-${targetUser.id}`,
                    title: `${targetUser.displayName || targetUser.username} — Cover`,
                    downloadable: isSelf,
                  });
                }}
                className="h-full w-full object-cover object-center cursor-pointer select-none"
              />
            )
          ) : (
            <div className="h-full w-full bg-[var(--bg-elevated)]" />
          )}
          {targetUser.coverText && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/40 px-4 text-center pointer-events-none">
              <span className="text-sm font-semibold tracking-wide text-white drop-shadow">
                {targetUser.coverText}
              </span>
            </div>
          )}
          <button
            onClick={onClose}
            className="absolute top-2.5 right-2.5 z-20 rounded-lg border border-white/15 bg-black/65 p-1.5 text-white hover:bg-black/85 transition"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="relative z-10 px-5 pb-5">
          <div className="relative z-10 -mt-10 mb-3 inline-block">
            <DecoratedAvatar
              user={targetUser}
              sizeClass="h-20 w-20"
              textClass="text-xl"
              ringClass="border-4 border-[var(--bg-popup)] ring-1 ring-[var(--line-popup)] shadow-lg"
              showOnline
              isOnline={targetUser.isOnline}
              onClick={
                targetUser.avatarUrl
                  ? () => {
                      onClose();
                      onOpenMedia?.({
                        url: resolveMediaUrl(targetUser.avatarUrl),
                        type: 'image',
                        id: `avatar-${targetUser.id}`,
                        title: `${targetUser.displayName || targetUser.username} — Avatar`,
                        downloadable: isSelf,
                      });
                    }
                  : undefined
              }
            />
          </div>

          <div className="flex items-center gap-1.5">
            <h3 className={`text-lg font-bold ${getFontClass(targetUser.usernameFont)}`}>
              {targetUser.displayName || targetUser.username}
            </h3>
            <VerifiedBadge isVerified={targetUser.isVerified} size="h-4 w-4" />
            {targetUser.role === 'admin' && (
              <span className="rounded border border-[var(--butter)]/30 bg-[var(--butter)]/10 text-[var(--butter)] px-1.5 py-0.5 text-[10px] font-semibold">
                ADMIN
              </span>
            )}
          </div>
          <p className={`text-xs text-[var(--text-secondary)] ${getFontClass(targetUser.usernameFont)}`}>
            @{targetUser.username}
          </p>

          {/* Instagram / TikTok style Follower & Following Stat Row */}
          <div className="mt-3 flex items-center divide-x divide-[var(--line-card)] rounded-xl border border-[var(--line-card)] bg-[var(--bg-card)]">
            <button
              type="button"
              onClick={() => openList('followers')}
              className={`flex-1 py-2.5 text-center transition rounded-l-xl ${
                listMode === 'followers' ? 'bg-[var(--bg-elevated)]' : 'hover:bg-[var(--bg-elevated)]/60'
              }`}
            >
              <p className="text-base font-bold text-[var(--text-primary)] leading-tight">
                {formatFollowCount(stats.followersCount)}
              </p>
              <p className="text-[11px] text-[var(--text-secondary)] flex items-center justify-center gap-1 mt-0.5">
                Followers {stats.hideFollowLists && !isSelf && <Lock className="h-2.5 w-2.5" />}
              </p>
            </button>
            <button
              type="button"
              onClick={() => openList('following')}
              className={`flex-1 py-2.5 text-center transition rounded-r-xl ${
                listMode === 'following' ? 'bg-[var(--bg-elevated)]' : 'hover:bg-[var(--bg-elevated)]/60'
              }`}
            >
              <p className="text-base font-bold text-[var(--text-primary)] leading-tight">
                {formatFollowCount(stats.followingCount)}
              </p>
              <p className="text-[11px] text-[var(--text-secondary)] flex items-center justify-center gap-1 mt-0.5">
                Following {stats.hideFollowLists && !isSelf && <Lock className="h-2.5 w-2.5" />}
              </p>
            </button>
          </div>

          {listMode && (
            <div className="mt-2 rounded-lg border border-[var(--line-card)] bg-[var(--bg-card)] p-2.5 max-h-36 overflow-y-auto space-y-1.5">
              {listData.message ? (
                <p className="text-[11px] text-[var(--text-secondary)]">{listData.message}</p>
              ) : activeItems.length === 0 ? (
                <p className="text-[11px] text-[var(--text-secondary)]">None yet.</p>
              ) : (
                activeItems.map((item) => (
                  <div key={item.id} className="flex items-center justify-between text-xs">
                    <span className={`font-medium ${getFontClass(item.usernameFont)}`}>
                      {item.displayName} <VerifiedBadge isVerified={item.isVerified} />
                    </span>
                    <span className="text-[11px] text-[var(--text-secondary)]">@{item.username}</span>
                  </div>
                ))
              )}
            </div>
          )}

          <div className="mt-3 rounded-xl bg-[var(--bg-card)] border border-[var(--line-card)] p-3">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-secondary)] mb-1">
              About
            </p>
            <p className="text-xs text-[var(--text-primary)]">{targetUser.bio || 'No bio yet.'}</p>
          </div>

          {!isSelf && (
            <div className="mt-4 flex flex-wrap gap-2">
              {isConnected ? (
                <>
                  <button
                    onClick={() => {
                      onClose();
                      startCall(targetUser, 'voice');
                    }}
                    className="flex-1 flex items-center justify-center gap-1.5 rounded-lg border border-[var(--line-card)] bg-[var(--bg-elevated)] hover:brightness-110 py-2 text-xs font-medium"
                  >
                    <Phone className="h-3.5 w-3.5" /> Voice
                  </button>
                  <button
                    onClick={() => {
                      onClose();
                      startCall(targetUser, 'video');
                    }}
                    className="flex-1 flex items-center justify-center gap-1.5 rounded-lg bg-[var(--butter)] text-[var(--butter-text)] hover:brightness-105 py-2 text-xs font-semibold"
                  >
                    <Video className="h-3.5 w-3.5" /> Video
                  </button>
                </>
              ) : targetUser.followStatus === 'pending' ? (
                <span className="flex-1 text-center rounded-lg border border-[var(--line-card)] bg-[var(--bg-elevated)] py-2 text-xs text-[var(--text-secondary)]">
                  Follow Requested
                </span>
              ) : targetUser.followStatus === 'incoming_pending' ? (
                <button
                  onClick={() => onFollowAction?.('accept', targetUser)}
                  className="flex-1 rounded-lg bg-emerald-500/20 text-emerald-300 py-2 text-xs font-semibold"
                >
                  Confirm Follow Request
                </button>
              ) : (
                <button
                  onClick={() => onFollowAction?.('follow', targetUser)}
                  className="flex-1 rounded-lg bg-[var(--butter)] text-[var(--butter-text)] hover:brightness-105 py-2 text-xs font-semibold"
                >
                  Follow
                </button>
              )}
              <button
                onClick={toggleBlock}
                className="flex items-center justify-center gap-1 rounded-lg bg-rose-500/15 border border-rose-500/25 text-rose-300 hover:bg-rose-500/25 px-3 py-2 text-xs font-medium"
              >
                <Ban className="h-3.5 w-3.5" /> {isBlocked ? 'Unblock' : 'Block'}
              </button>
            </div>
          )}

          {user.role === 'admin' && !isSelf && (
            <div className="mt-2.5 pt-2.5 border-t border-[var(--line-card)] flex gap-2">
              <button
                onClick={adminVerify}
                className="flex-1 flex items-center justify-center gap-1 rounded-lg bg-sky-500/15 border border-sky-500/25 text-sky-300 hover:bg-sky-500/25 py-2 text-xs font-medium"
              >
                <BadgeCheck className="h-3.5 w-3.5" />
                {targetUser.isVerified ? 'Remove Tick' : 'Verify'}
              </button>
              <button
                onClick={adminBomb}
                className="flex items-center justify-center gap-1 rounded-lg bg-rose-500/15 border border-rose-500/25 text-rose-300 hover:bg-rose-500/25 px-3 py-2 text-xs font-medium"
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
