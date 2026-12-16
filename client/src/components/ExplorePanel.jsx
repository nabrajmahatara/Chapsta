import { useEffect, useRef, useState } from 'react';
import { Check, MessageCircle, Search, UserCheck, UserPlus, X } from 'lucide-react';
import { apiFetch, resolveMediaUrl } from '../api/client';
import { useSocket } from '../context/SocketContext';
import { VerifiedBadge, getFontClass } from '../utils/themes';
import UserProfileCard from './UserProfileCard';

export default function ExplorePanel({ onOpenChat }) {
  const { socket } = useSocket();
  const [query, setQuery] = useState('');
  const [users, setUsers] = useState([]);
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selectedUser, setSelectedUser] = useState(null);
  const debounceRef = useRef(null);

  async function loadData(q = query) {
    const trimmed = q.trim();
    if (!trimmed) {
      setUsers([]);
      try {
        const rRes = await apiFetch('/follows/requests');
        setRequests(rRes.requests || []);
      } catch {
        // ignore
      }
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const [uRes, rRes] = await Promise.all([
        apiFetch(`/users/search?q=${encodeURIComponent(trimmed)}`),
        apiFetch('/follows/requests'),
      ]);
      setUsers(uRes.users || []);
      setRequests(rRes.requests || []);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }

  function handleQueryChange(val) {
    setQuery(val);
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => loadData(val), 180);
  }

  useEffect(() => {
    loadData('');
  }, []);

  useEffect(() => {
    if (!socket) return;
    const onFollowUpdate = () => loadData(query);
    socket.on('follow:update', onFollowUpdate);
    return () => socket.off('follow:update', onFollowUpdate);
  }, [socket, query]);

  async function sendFollow(userId) {
    try {
      await apiFetch(`/follows/${userId}`, { method: 'POST' });
      loadData(query);
    } catch (err) {
      alert(err.message);
    }
  }

  async function acceptRequest(followId) {
    try {
      await apiFetch(`/follows/${followId}/accept`, { method: 'PATCH' });
      loadData(query);
    } catch (err) {
      alert(err.message);
    }
  }

  async function declineRequest(followId) {
    try {
      await apiFetch(`/follows/${followId}`, { method: 'DELETE' });
      loadData(query);
    } catch (err) {
      alert(err.message);
    }
  }

  return (
    <div className="p-3 space-y-4 overflow-y-auto h-full">
      <div className="relative">
        <Search className="h-4 w-4 text-[var(--text-secondary)] absolute left-3 top-3" />
        <input
          type="text"
          value={query}
          onChange={(e) => handleQueryChange(e.target.value)}
          placeholder="Search people by username..."
          className="w-full h-10 rounded-xl bg-[var(--bg-elevated)] border border-[var(--line-card)] pl-9 pr-3 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:border-[var(--wash-blue)]"
        />
      </div>

      {requests.length > 0 && (
        <div className="space-y-2">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-400">
            Follow Requests ({requests.length})
          </p>
          {requests.map((req) => (
            <div
              key={req.id}
              className="flex items-center justify-between rounded-xl bg-zinc-900/90 border border-zinc-800 p-2.5"
            >
              <div className="min-w-0">
                <p className="text-xs font-semibold truncate">{req.follower?.displayName}</p>
                <p className="text-[11px] text-zinc-400 truncate">@{req.follower?.username}</p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => acceptRequest(req.id)}
                  className="rounded-lg bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30 p-1.5"
                  title="Confirm"
                >
                  <Check className="h-3.5 w-3.5" />
                </button>
                <button
                  onClick={() => declineRequest(req.id)}
                  className="rounded-lg bg-red-500/20 text-red-300 hover:bg-red-500/30 p-1.5"
                  title="Decline"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="space-y-2">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
          {loading ? 'Searching...' : 'Search by Username'}
        </p>
        {users.map((u) => (
          <div
            key={u.id}
            onClick={() => setSelectedUser(u)}
            className="flex items-center justify-between rounded-xl bg-[var(--bg-card)] border border-[var(--line-card)] hover:bg-[var(--bg-elevated)] p-2.5 cursor-pointer transition"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="h-9 w-9 shrink-0 rounded-full bg-[var(--wash-blue)] overflow-hidden flex items-center justify-center text-xs font-bold text-slate-950">
                {u.avatarUrl ? (
                  <img
                    src={resolveMediaUrl(u.avatarUrl)}
                    alt=""
                    draggable={false}
                    onContextMenu={(e) => e.preventDefault()}
                    className="h-full w-full object-cover select-none"
                  />
                ) : (
                  (u.displayName || u.username)[0].toUpperCase()
                )}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1">
                  <p className={`text-xs font-semibold truncate ${getFontClass(u.usernameFont)}`}>
                    {u.displayName}
                  </p>
                  <VerifiedBadge isVerified={u.isVerified} />
                </div>
                <p className="text-[11px] text-[var(--text-secondary)] truncate">@{u.username}</p>
              </div>
            </div>
            <div onClick={(e) => e.stopPropagation()}>
              {u.followStatus === 'accepted' ? (
                <button
                  onClick={() => onOpenChat(u)}
                  className="flex items-center gap-1 rounded-lg bg-[var(--butter)] text-[var(--butter-text)] px-2.5 py-1.5 text-[11px] font-semibold"
                >
                  <MessageCircle className="h-3 w-3" /> Chat
                </button>
              ) : u.followStatus === 'pending' ? (
                <span className="flex items-center gap-1 rounded-lg bg-[var(--bg-elevated)] text-[var(--text-secondary)] px-2.5 py-1.5 text-[11px]">
                  <UserCheck className="h-3 w-3" /> Requested
                </span>
              ) : u.followStatus === 'incoming_pending' ? (
                <button
                  onClick={() => acceptRequest(u.followId)}
                  className="flex items-center gap-1 rounded-lg bg-emerald-500/20 text-emerald-300 px-2.5 py-1.5 text-[11px] font-medium"
                >
                  <Check className="h-3 w-3" /> Confirm
                </button>
              ) : (
                <button
                  onClick={() => sendFollow(u.id)}
                  className="flex items-center gap-1 rounded-lg bg-[var(--wash-blue)]/20 text-[var(--wash-blue)] hover:bg-[var(--wash-blue)]/30 px-2.5 py-1.5 text-[11px] font-medium"
                >
                  <UserPlus className="h-3 w-3" /> Follow
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {selectedUser && (
        <UserProfileCard
          targetUser={selectedUser}
          onClose={() => setSelectedUser(null)}
          onUpdated={() => loadData(query)}
          onFollowAction={async (action, target) => {
            if (action === 'follow') await sendFollow(target.id);
            if (action === 'accept') await acceptRequest(target.followId);
            if (action === 'chat') onOpenChat(target);
            setSelectedUser(null);
          }}
        />
      )}
    </div>
  );
}
