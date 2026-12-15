import { useEffect, useState } from 'react';
import {
  Archive,
  BellOff,
  Flame,
  LogOut,
  MessageSquare,
  Phone,
  Plus,
  Settings,
  Shield,
  Users,
  Video,
} from 'lucide-react';
import { apiFetch } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { useCall } from '../context/CallContext';
import { APP_THEMES, VerifiedBadge, getFontClass } from '../utils/themes';
import StoryBar from '../components/StoryBar';
import ExplorePanel from '../components/ExplorePanel';
import ChatWindow from '../components/ChatWindow';
import CallModal from '../components/CallModal';
import EffectOverlay from '../components/EffectOverlay';
import ProfileModal from '../components/ProfileModal';
import AdminModal from '../components/AdminModal';
import CreateGroupModal from '../components/CreateGroupModal';

export default function HomePage() {
  const { user, setUser, logout } = useAuth();
  const { socket, onlineMap } = useSocket();
  const { startCall } = useCall();

  const [tab, setTab] = useState('chats'); // chats | archived | explore
  const [connections, setConnections] = useState([]);
  const [conversations, setConversations] = useState([]);
  const [activeConv, setActiveConv] = useState(null);
  const [activePeer, setActivePeer] = useState(null);
  const [showProfile, setShowProfile] = useState(false);
  const [showAdmin, setShowAdmin] = useState(false);
  const [showCreateGroup, setShowCreateGroup] = useState(false);

  const appTheme = APP_THEMES[user.appTheme] || APP_THEMES.midnight;

  async function loadSidebar() {
    try {
      const [connData, convData] = await Promise.all([
        apiFetch('/follows/connections'),
        apiFetch('/messages/conversations'),
      ]);
      setConnections(connData.connections || []);
      setConversations(convData.conversations || []);
    } catch {
      // ignore
    }
  }

  useEffect(() => {
    loadSidebar();
  }, []);

  useEffect(() => {
    if (!socket) return;
    const onRefresh = () => loadSidebar();
    const onVerified = ({ userId, isVerified }) => {
      if (userId === user.id) {
        setUser((prev) => ({ ...prev, isVerified }));
      }
      loadSidebar();
    };
    socket.on('follow:update', onRefresh);
    socket.on('message:notify', onRefresh);
    socket.on('user:verified', onVerified);
    return () => {
      socket.off('follow:update', onRefresh);
      socket.off('message:notify', onRefresh);
      socket.off('user:verified', onVerified);
    };
  }, [socket, user.id]);

  async function openChat(peer) {
    try {
      const data = await apiFetch('/messages/conversations', {
        method: 'POST',
        body: JSON.stringify({ peerId: peer.id }),
      });
      setActiveConv(data.conversation);
      setActivePeer(peer);
      setTab('chats');
      loadSidebar();
    } catch (err) {
      alert(err.message);
    }
  }

  function openConversation(conv) {
    setActiveConv(conv);
    if (conv.isGroup) {
      setActivePeer(null);
    } else {
      const peer = conv.participants.find((p) => p.id !== user.id) || conv.participants[0];
      setActivePeer(peer);
    }
  }

  const activeConvs = conversations.filter((c) => !c.isArchived);
  const archivedConvs = conversations.filter((c) => c.isArchived);

  return (
    <div className={`h-screen flex flex-col ${appTheme.bg}`}>
      <header className="h-14 shrink-0 border-b border-zinc-800/80 px-4 flex items-center justify-between bg-black/20 backdrop-blur">
        <div className="flex items-center gap-2.5">
          <div className="h-8 w-8 rounded-xl bg-gradient-to-tr from-fuchsia-500 via-amber-400 to-cyan-400 flex items-center justify-center">
            <Flame className="h-4 w-4 text-zinc-950" />
          </div>
          <span className="text-lg font-bold bg-gradient-to-r from-fuchsia-400 via-amber-300 to-cyan-400 bg-clip-text text-transparent">
            Chapsta
          </span>
        </div>

        <div className="flex items-center gap-2">
          {user.role === 'admin' && (
            <button
              onClick={() => setShowAdmin(true)}
              className="flex items-center gap-1.5 rounded-xl bg-sky-500/15 border border-sky-500/30 px-2.5 py-1.5 text-xs font-medium text-sky-300 hover:bg-sky-500/25 transition"
            >
              <Shield className="h-3.5 w-3.5" /> Admin
            </button>
          )}

          <button
            onClick={() => setShowProfile(true)}
            className="flex items-center gap-2 rounded-xl bg-zinc-900/70 border border-zinc-800 px-2.5 py-1.5 hover:bg-zinc-800 transition"
          >
            <div className="h-6 w-6 rounded-full bg-gradient-to-tr from-fuchsia-500 to-cyan-400 overflow-hidden flex items-center justify-center text-[10px] font-bold text-zinc-950">
              {user.avatarUrl ? (
                <img src={user.avatarUrl} alt="" className="h-full w-full object-cover" />
              ) : (
                (user.displayName || user.username)[0].toUpperCase()
              )}
            </div>
            <span className={`text-xs font-semibold hidden sm:inline ${getFontClass(user.usernameFont)}`}>
              {user.displayName}
            </span>
            <VerifiedBadge isVerified={user.isVerified} />
            <Settings className="h-3.5 w-3.5 text-zinc-400" />
          </button>

          <button
            onClick={logout}
            title="Sign out"
            className="rounded-xl bg-zinc-900/70 border border-zinc-800 p-2 text-zinc-400 hover:text-white transition"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </header>

      <div className="flex-1 flex min-h-0">
        <aside className="w-80 shrink-0 border-r border-zinc-800/80 flex flex-col bg-black/15">
          <div className="grid grid-cols-3 gap-1 p-2 border-b border-zinc-800/80">
            <button
              onClick={() => setTab('chats')}
              className={`flex items-center justify-center gap-1 py-2 rounded-xl text-[11px] font-medium transition ${
                tab === 'chats' ? 'bg-zinc-800 text-white' : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <MessageSquare className="h-3.5 w-3.5" /> Chats
            </button>
            <button
              onClick={() => setTab('archived')}
              className={`flex items-center justify-center gap-1 py-2 rounded-xl text-[11px] font-medium transition ${
                tab === 'archived' ? 'bg-zinc-800 text-white' : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Archive className="h-3.5 w-3.5" /> ({archivedConvs.length})
            </button>
            <button
              onClick={() => setTab('explore')}
              className={`flex items-center justify-center gap-1 py-2 rounded-xl text-[11px] font-medium transition ${
                tab === 'explore' ? 'bg-zinc-800 text-white' : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Users className="h-3.5 w-3.5" /> Explore
            </button>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto">
            {tab === 'explore' ? (
              <ExplorePanel onOpenChat={openChat} />
            ) : tab === 'archived' ? (
              <div className="p-3 space-y-2">
                {archivedConvs.length === 0 ? (
                  <p className="text-center text-xs text-zinc-500 mt-8">No archived chats.</p>
                ) : (
                  archivedConvs.map((conv) => {
                    const peer = conv.isGroup
                      ? null
                      : conv.participants.find((p) => p.id !== user.id);
                    return (
                      <div
                        key={conv.id}
                        onClick={() => openConversation(conv)}
                        className="flex items-center justify-between rounded-2xl p-2.5 cursor-pointer border border-zinc-800/70 bg-zinc-900/40 hover:bg-zinc-900/80"
                      >
                        <span className="text-xs font-semibold truncate">
                          {conv.isGroup ? conv.groupName : peer?.displayName || peer?.username}
                        </span>
                        <Archive className="h-3.5 w-3.5 text-cyan-400" />
                      </div>
                    );
                  })
                )}
              </div>
            ) : (
              <div className="p-3 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                    Active Chats
                  </span>
                  <button
                    onClick={() => setShowCreateGroup(true)}
                    className="flex items-center gap-1 rounded-lg bg-fuchsia-500/20 text-fuchsia-300 hover:bg-fuchsia-500/30 px-2 py-1 text-[11px] font-medium"
                  >
                    <Plus className="h-3 w-3" /> New Group
                  </button>
                </div>

                {activeConvs.map((conv) => {
                  const peer = conv.isGroup
                    ? null
                    : conv.participants.find((p) => p.id !== user.id);
                  const isSelected = activeConv?.id === conv.id;
                  return (
                    <div
                      key={conv.id}
                      onClick={() => openConversation(conv)}
                      className={`flex items-center justify-between rounded-2xl p-2.5 cursor-pointer border transition ${
                        isSelected
                          ? 'bg-zinc-900 border-fuchsia-500/40'
                          : 'bg-zinc-900/40 border-zinc-800/60 hover:bg-zinc-900/80'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="h-8 w-8 shrink-0 rounded-full bg-gradient-to-tr from-fuchsia-500 to-cyan-400 flex items-center justify-center text-xs font-bold text-zinc-950 overflow-hidden">
                          {conv.isGroup ? (
                            <Users className="h-4 w-4 text-zinc-950" />
                          ) : peer?.avatarUrl ? (
                            <img src={peer.avatarUrl} alt="" className="h-full w-full object-cover" />
                          ) : (
                            (peer?.displayName || peer?.username || '?')[0].toUpperCase()
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1">
                            <p
                              className={`text-xs font-semibold truncate ${
                                !conv.isGroup ? getFontClass(peer?.usernameFont) : ''
                              }`}
                            >
                              {conv.isGroup ? conv.groupName : peer?.displayName || peer?.username}
                            </p>
                            {!conv.isGroup && <VerifiedBadge isVerified={peer?.isVerified} />}
                          </div>
                          <p className="text-[10px] text-zinc-400 truncate">
                            {conv.isGroup
                              ? `${conv.participants.length} members`
                              : `@${peer?.username}`}
                          </p>
                        </div>
                      </div>
                      {conv.isMuted && <BellOff className="h-3.5 w-3.5 text-amber-400 shrink-0" />}
                    </div>
                  );
                })}

                <div className="pt-2 border-t border-zinc-800/60">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400 mb-2">
                    Confirmed Connections ({connections.length})
                  </p>
                  {connections.length === 0 ? (
                    <p className="text-xs text-zinc-500">
                      Use <strong>Explore</strong> to follow people &amp; get confirmed!
                    </p>
                  ) : (
                    <div className="space-y-1.5">
                      {connections.map((c) => {
                        const isOnline = onlineMap[c.id] ?? c.isOnline;
                        return (
                          <div
                            key={c.id}
                            onClick={() => openChat(c)}
                            className="flex items-center justify-between rounded-xl p-2 cursor-pointer bg-zinc-900/30 hover:bg-zinc-900/70 border border-zinc-800/50"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <div className="relative h-7 w-7 rounded-full bg-gradient-to-tr from-fuchsia-500 to-cyan-400 flex items-center justify-center text-[10px] font-bold text-zinc-950 overflow-hidden">
                                {c.avatarUrl ? (
                                  <img
                                    src={c.avatarUrl}
                                    alt=""
                                    className="h-full w-full object-cover"
                                  />
                                ) : (
                                  (c.displayName || c.username)[0].toUpperCase()
                                )}
                                <span
                                  className={`absolute bottom-0 right-0 h-2 w-2 rounded-full border border-zinc-950 ${
                                    isOnline ? 'bg-emerald-400' : 'bg-zinc-600'
                                  }`}
                                />
                              </div>
                              <span
                                className={`text-xs font-medium truncate ${getFontClass(
                                  c.usernameFont
                                )}`}
                              >
                                {c.displayName}
                              </span>
                              <VerifiedBadge isVerified={c.isVerified} />
                            </div>
                            <div
                              className="flex items-center gap-1"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <button
                                onClick={() => startCall(c, 'voice')}
                                className="rounded p-1 text-zinc-400 hover:text-white"
                              >
                                <Phone className="h-3 w-3" />
                              </button>
                              <button
                                onClick={() => startCall(c, 'video')}
                                className="rounded p-1 text-zinc-400 hover:text-fuchsia-300"
                              >
                                <Video className="h-3 w-3" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </aside>

        <main className="flex-1 flex flex-col min-w-0">
          <StoryBar />
          <div className="flex-1 min-h-0">
            {activeConv ? (
              <ChatWindow
                conversation={activeConv}
                peer={activePeer}
                onConversationUpdated={loadSidebar}
              />
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-center p-6">
                <div className="h-16 w-16 rounded-3xl bg-zinc-900/70 border border-zinc-800 flex items-center justify-center mb-4">
                  <Flame className="h-8 w-8 text-fuchsia-400" />
                </div>
                <h2 className="text-lg font-semibold">Welcome to Chapsta</h2>
                <p className="text-xs text-zinc-400 max-w-sm mt-1">
                  Select a confirmed connection or group chat to send disappearing snaps, change
                  chat themes, or start a voice, video, or screen-share call.
                </p>
              </div>
            )}
          </div>
        </main>
      </div>

      <CallModal />
      <EffectOverlay />
      {showProfile && <ProfileModal onClose={() => setShowProfile(false)} />}
      {showAdmin && <AdminModal onClose={() => setShowAdmin(false)} />}
      {showCreateGroup && (
        <CreateGroupModal
          connections={connections}
          onCreated={(conv) => {
            openConversation(conv);
            loadSidebar();
          }}
          onClose={() => setShowCreateGroup(false)}
        />
      )}
    </div>
  );
}
