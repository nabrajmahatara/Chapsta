import { useEffect, useState } from 'react';
import { Flame, LogOut, MessageSquare, Phone, Users, Video } from 'lucide-react';
import { apiFetch } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { useCall } from '../context/CallContext';
import StoryBar from '../components/StoryBar';
import ExplorePanel from '../components/ExplorePanel';
import ChatWindow from '../components/ChatWindow';
import CallModal from '../components/CallModal';

export default function HomePage() {
  const { user, logout } = useAuth();
  const { socket, onlineMap } = useSocket();
  const { startCall } = useCall();

  const [tab, setTab] = useState('chats'); // chats | explore
  const [connections, setConnections] = useState([]);
  const [activeConv, setActiveConv] = useState(null);
  const [activePeer, setActivePeer] = useState(null);

  async function loadConnections() {
    try {
      const data = await apiFetch('/follows/connections');
      setConnections(data.connections || []);
    } catch {
      // ignore
    }
  }

  useEffect(() => {
    loadConnections();
  }, []);

  useEffect(() => {
    if (!socket) return;
    const onFollowUpdate = () => loadConnections();
    socket.on('follow:update', onFollowUpdate);
    return () => socket.off('follow:update', onFollowUpdate);
  }, [socket]);

  async function openChat(peer) {
    try {
      const data = await apiFetch('/messages/conversations', {
        method: 'POST',
        body: JSON.stringify({ peerId: peer.id }),
      });
      setActiveConv(data.conversation);
      setActivePeer(peer);
      setTab('chats');
    } catch (err) {
      alert(err.message);
    }
  }

  return (
    <div className="h-screen flex flex-col bg-zinc-950 text-zinc-100">
      <header className="h-14 shrink-0 border-b border-zinc-800/80 px-4 flex items-center justify-between bg-zinc-950/90 backdrop-blur">
        <div className="flex items-center gap-2.5">
          <div className="h-8 w-8 rounded-xl bg-gradient-to-tr from-fuchsia-500 via-amber-400 to-cyan-400 flex items-center justify-center">
            <Flame className="h-4 w-4 text-zinc-950" />
          </div>
          <span className="text-lg font-bold bg-gradient-to-r from-fuchsia-400 via-amber-300 to-cyan-400 bg-clip-text text-transparent">
            Chapsta
          </span>
        </div>

        <div className="flex items-center gap-3">
          <div className="text-right hidden sm:block">
            <p className="text-xs font-semibold">{user.displayName}</p>
            <p className="text-[11px] text-zinc-400">@{user.username}</p>
          </div>
          <button
            onClick={logout}
            title="Sign out"
            className="rounded-xl bg-zinc-900 border border-zinc-800 p-2 text-zinc-400 hover:text-white transition"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </header>

      <div className="flex-1 flex min-h-0">
        <aside className="w-80 shrink-0 border-r border-zinc-800/80 flex flex-col bg-zinc-950">
          <div className="grid grid-cols-2 gap-1 p-2 border-b border-zinc-800/80">
            <button
              onClick={() => setTab('chats')}
              className={`flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-medium transition ${
                tab === 'chats' ? 'bg-zinc-800 text-white' : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <MessageSquare className="h-3.5 w-3.5" /> Connections ({connections.length})
            </button>
            <button
              onClick={() => setTab('explore')}
              className={`flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-medium transition ${
                tab === 'explore' ? 'bg-zinc-800 text-white' : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Users className="h-3.5 w-3.5" /> Explore / Requests
            </button>
          </div>

          <div className="flex-1 min-h-0">
            {tab === 'explore' ? (
              <ExplorePanel onOpenChat={openChat} />
            ) : (
              <div className="p-3 space-y-2 overflow-y-auto h-full">
                {connections.length === 0 ? (
                  <div className="text-center text-xs text-zinc-500 mt-10 px-4">
                    No confirmed connections yet. Use <strong>Explore / Requests</strong> to follow
                    people and get confirmed!
                  </div>
                ) : (
                  connections.map((c) => {
                    const isOnline = onlineMap[c.id] ?? c.isOnline;
                    const isSelected = activePeer?.id === c.id;
                    return (
                      <div
                        key={c.id}
                        onClick={() => openChat(c)}
                        className={`flex items-center justify-between rounded-2xl p-2.5 cursor-pointer border transition ${
                          isSelected
                            ? 'bg-zinc-900 border-fuchsia-500/40'
                            : 'bg-zinc-900/40 border-zinc-800/60 hover:bg-zinc-900/80'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="relative h-9 w-9 shrink-0 rounded-full bg-gradient-to-tr from-fuchsia-500 to-cyan-400 flex items-center justify-center text-xs font-bold text-zinc-950">
                            {(c.displayName || c.username)[0].toUpperCase()}
                            <span
                              className={`absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-zinc-950 ${
                                isOnline ? 'bg-emerald-400' : 'bg-zinc-600'
                              }`}
                            />
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-semibold truncate">{c.displayName}</p>
                            <p className="text-[11px] text-zinc-400 truncate">@{c.username}</p>
                          </div>
                        </div>

                        <div
                          className="flex items-center gap-1"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            onClick={() => startCall(c, 'voice')}
                            className="rounded-lg p-1.5 text-zinc-400 hover:text-white hover:bg-zinc-800"
                            title="Voice call"
                          >
                            <Phone className="h-3.5 w-3.5" />
                          </button>
                          <button
                            onClick={() => startCall(c, 'video')}
                            className="rounded-lg p-1.5 text-zinc-400 hover:text-fuchsia-300 hover:bg-zinc-800"
                            title="Video call"
                          >
                            <Video className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </div>
        </aside>

        <main className="flex-1 flex flex-col min-w-0">
          <StoryBar />
          <div className="flex-1 min-h-0">
            {activeConv && activePeer ? (
              <ChatWindow conversation={activeConv} peer={activePeer} />
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-center p-6">
                <div className="h-16 w-16 rounded-3xl bg-zinc-900 border border-zinc-800 flex items-center justify-center mb-4">
                  <Flame className="h-8 w-8 text-fuchsia-400" />
                </div>
                <h2 className="text-lg font-semibold">Welcome to Chapsta</h2>
                <p className="text-xs text-zinc-400 max-w-sm mt-1">
                  Select a confirmed connection to start an ephemeral chat, send disappearing snaps,
                  or launch a voice, video, or screen-share call.
                </p>
              </div>
            )}
          </div>
        </main>
      </div>

      <CallModal />
    </div>
  );
}
