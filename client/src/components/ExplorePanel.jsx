import { useEffect, useState } from 'react';
import { Check, MessageCircle, Search, UserCheck, UserPlus, X } from 'lucide-react';
import { apiFetch } from '../api/client';
import { useSocket } from '../context/SocketContext';
import { VerifiedBadge, getFontClass } from '../utils/themes';

export default function ExplorePanel({ onOpenChat }) {
  const { socket } = useSocket();
  const [query, setQuery] = useState('');
  const [users, setUsers] = useState([]);
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(false);

  async function loadData(q = query) {
    setLoading(true);
    try {
      const [uRes, rRes] = await Promise.all([
        apiFetch(`/users/search?q=${encodeURIComponent(q)}`),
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
        <Search className="h-4 w-4 text-zinc-500 absolute left-3 top-2.5" />
        <input
          type="text"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            loadData(e.target.value);
          }}
          placeholder="Search people by username..."
          className="w-full rounded-xl bg-zinc-900 border border-zinc-800 pl-9 pr-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-fuchsia-500"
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
        <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
          {loading ? 'Searching...' : 'Discover People'}
        </p>
        {users.map((u) => (
          <div
            key={u.id}
            className="flex items-center justify-between rounded-xl bg-zinc-900/60 border border-zinc-800/70 p-2.5"
          >
            <div className="min-w-0">
              <div className="flex items-center gap-1">
                <p className={`text-xs font-semibold truncate ${getFontClass(u.usernameFont)}`}>
                  {u.displayName}
                </p>
                <VerifiedBadge isVerified={u.isVerified} />
              </div>
              <p className="text-[11px] text-zinc-400 truncate">@{u.username}</p>
            </div>
            <div>
              {u.followStatus === 'accepted' ? (
                <button
                  onClick={() => onOpenChat(u)}
                  className="flex items-center gap-1 rounded-lg bg-fuchsia-500/20 text-fuchsia-300 hover:bg-fuchsia-500/30 px-2.5 py-1 text-[11px] font-medium"
                >
                  <MessageCircle className="h-3 w-3" /> Chat
                </button>
              ) : u.followStatus === 'pending' ? (
                <span className="flex items-center gap-1 rounded-lg bg-zinc-800 text-zinc-400 px-2.5 py-1 text-[11px]">
                  <UserCheck className="h-3 w-3" /> Requested
                </span>
              ) : u.followStatus === 'incoming_pending' ? (
                <button
                  onClick={() => acceptRequest(u.followId)}
                  className="flex items-center gap-1 rounded-lg bg-emerald-500/20 text-emerald-300 px-2.5 py-1 text-[11px] font-medium"
                >
                  <Check className="h-3 w-3" /> Confirm
                </button>
              ) : (
                <button
                  onClick={() => sendFollow(u.id)}
                  className="flex items-center gap-1 rounded-lg bg-cyan-500/20 text-cyan-300 hover:bg-cyan-500/30 px-2.5 py-1 text-[11px] font-medium"
                >
                  <UserPlus className="h-3 w-3" /> Follow
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
