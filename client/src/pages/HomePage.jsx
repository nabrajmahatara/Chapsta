import { useEffect, useRef, useState } from 'react';
import {
  Archive,
  BellOff,
  Bluetooth,
  CheckCircle2,
  Compass,
  Download,
  Flame,
  LogOut,
  MessageSquare,
  Phone,
  Plus,
  Settings,
  Shield,
  Users,
  Video,
  WifiOff,
  X,
} from 'lucide-react';
import { apiFetch, resolveMediaUrl } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { useCall } from '../context/CallContext';
import { VerifiedBadge, getFontClass } from '../utils/themes';
import StoryBar from '../components/StoryBar';
import ExplorePanel from '../components/ExplorePanel';
import ChatWindow from '../components/ChatWindow';
import CallModal from '../components/CallModal';
import EffectOverlay from '../components/EffectOverlay';
import ProfileModal from '../components/ProfileModal';
import AdminModal from '../components/AdminModal';
import CreateGroupModal from '../components/CreateGroupModal';
import BluetoothModal from '../components/BluetoothModal';
import UserProfileCard from '../components/UserProfileCard';
import AppToast from '../components/AppToast';
import { usePwaInstall } from '../hooks/usePwaInstall';
import { sendSystemNotification } from '../utils/notify';

export default function HomePage({ onOpenLegal, onOpenMedia }) {
  const { user, setUser, logout } = useAuth();
  const { socket, onlineMap } = useSocket();
  const { startCall } = useCall();

  const { isInstalled, triggerInstall, installTip, setInstallTip } = usePwaInstall();

  const [nav, setNav] = useState('chats'); // chats | explore | archived
  const [connections, setConnections] = useState([]);
  const [conversations, setConversations] = useState([]);
  const [pendingCount, setPendingCount] = useState(0);
  const [activeConv, setActiveConv] = useState(null);
  const [activePeer, setActivePeer] = useState(null);
  const [showProfile, setShowProfile] = useState(false);
  const [showAdmin, setShowAdmin] = useState(false);
  const [showCreateGroup, setShowCreateGroup] = useState(false);
  const [showBluetooth, setShowBluetooth] = useState(false);
  const [stories, setStories] = useState([]);
  const [externalStory, setExternalStory] = useState(null);
  const [profileCardUser, setProfileCardUser] = useState(null);
  const [messageToast, setMessageToast] = useState(null);
  const avatarPressRef = useRef(null);
  const avatarLongPressedRef = useRef(false);
  const [isOffline, setIsOffline] = useState(
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );

  useEffect(() => {
    const goOffline = () => setIsOffline(true);
    const goOnline = () => setIsOffline(false);
    window.addEventListener('offline', goOffline);
    window.addEventListener('online', goOnline);
    return () => {
      window.removeEventListener('offline', goOffline);
      window.removeEventListener('online', goOnline);
    };
  }, []);

  async function loadSidebar() {
    try {
      const [connData, convData, reqData] = await Promise.all([
        apiFetch('/follows/connections'),
        apiFetch('/messages/conversations'),
        apiFetch('/follows/requests'),
      ]);
      setConnections(connData.connections || []);
      setConversations(convData.conversations || []);
      setPendingCount((reqData.requests || []).length);
    } catch {
      // ignore
    }
  }

  useEffect(() => {
    loadSidebar();
  }, []);

  useEffect(() => {
    if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
      Notification.requestPermission().catch(() => {});
    }

    const showNoticeToast = (title, body) => {
      const id = `notice-${Date.now()}`;
      setMessageToast({ id, title, body });
      setTimeout(() => {
        setMessageToast((curr) => (curr?.id === id ? null : curr));
      }, 5000);
      if (document.hidden) {
        sendSystemNotification(title, body);
      }
    };

    const onAppInstalled = () => {
      showNoticeToast('Chapsta Installed!', 'Chapsta is now installed on your device.');
      sendSystemNotification('Chapsta Installed!', 'Open Chapsta anytime from your home screen.');
    };

    const onChapstaNotice = (e) => {
      if (e.detail?.title) {
        showNoticeToast(e.detail.title, e.detail.body || '');
      }
    };

    window.addEventListener('appinstalled', onAppInstalled);
    window.addEventListener('chapsta:notice', onChapstaNotice);
    return () => {
      window.removeEventListener('appinstalled', onAppInstalled);
      window.removeEventListener('chapsta:notice', onChapstaNotice);
    };
  }, []);

  useEffect(() => {
    if (!socket) return;
    const onRefresh = (data) => {
      loadSidebar();
      if (data?.type === 'request' && data.user) {
        const title = 'New Follow Request';
        const body = `@${data.user.username} wants to connect with you`;
        const id = `req-${Date.now()}`;
        setMessageToast({ id, title, body, avatarUrl: data.user.avatarUrl || '', openExplore: true });
        setTimeout(() => setMessageToast((curr) => (curr?.id === id ? null : curr)), 5000);
        if (document.hidden) sendSystemNotification(title, body);
      }
    };
    const onMessageNotify = (msg) => {
      loadSidebar();
      if (msg.sender === user.id) return;
      const conv = conversations.find((c) => c.id === msg.conversationId);
      if (conv?.isMuted) return;
      if (activeConv?.id === msg.conversationId && !document.hidden) return;

      const senderObj =
        conv?.participants?.find((p) => p.id === msg.sender) ||
        connections.find((c) => c.id === msg.sender);
      const senderName = senderObj?.displayName || senderObj?.username || 'New message';
      const preview =
        msg.type === 'voice'
          ? 'Sent a voice message'
          : msg.type === 'snap'
          ? 'Sent a disappearing snap'
          : msg.content;

      setMessageToast({
        id: msg.id,
        title: senderName,
        avatarUrl: senderObj?.avatarUrl || '',
        body: preview,
        conv,
        peer: senderObj,
      });
      setTimeout(() => {
        setMessageToast((curr) => (curr?.id === msg.id ? null : curr));
      }, 5000);

      if (document.hidden) {
        sendSystemNotification(senderName, preview);
      }
    };
    const onVerified = ({ userId, isVerified }) => {
      if (userId === user.id) {
        setUser((prev) => ({ ...prev, isVerified }));
      }
      loadSidebar();
    };
    socket.on('follow:update', onRefresh);
    socket.on('message:notify', onMessageNotify);
    socket.on('conversation:mode', onRefresh);
    socket.on('user:verified', onVerified);
    return () => {
      socket.off('follow:update', onRefresh);
      socket.off('message:notify', onMessageNotify);
      socket.off('conversation:mode', onRefresh);
      socket.off('user:verified', onVerified);
    };
  }, [socket, user.id, activeConv?.id, conversations, connections]);

  async function openChat(peer) {
    const existing = conversations.find(
      (c) => !c.isGroup && c.participants?.some((p) => p.id === peer.id)
    );
    if (existing) {
      setActiveConv(existing);
      setActivePeer(peer);
      setNav('chats');
      return;
    }

    try {
      const data = await apiFetch('/messages/conversations', {
        method: 'POST',
        body: JSON.stringify({ peerId: peer.id }),
      });
      setActiveConv(data.conversation);
      setActivePeer(peer);
      setNav('chats');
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
    <div
      data-theme={user.appTheme || 'midnight'}
      className="h-[100dvh] flex bg-[var(--bg-canvas)] text-[var(--text-primary)] wash-glow overflow-hidden"
    >
      {/* Zone 1: Global Navigation Rail (hidden when inside a chat to maximize chat space) */}
      <nav
        className={`${
          activeConv ? 'hidden' : 'flex'
        } w-14 sm:w-16 shrink-0 border-r border-[var(--line-subtle)] bg-[var(--bg-rail)] flex-col items-center justify-between py-3`}
      >
        <div className="flex flex-col items-center gap-2 w-full">
          <div className="h-11 w-11 rounded-xl bg-[var(--butter)] flex items-center justify-center mb-2 shadow">
            <Flame className="h-5 w-5 text-[var(--butter-text)]" />
          </div>

          <button
            onClick={() => setNav('chats')}
            title="Messages & Connections"
            className={`relative h-11 w-11 rounded-xl flex items-center justify-center transition ${
              nav === 'chats'
                ? 'bg-[var(--bg-elevated)] text-[var(--butter)] border border-[var(--line-card)]'
                : 'text-[var(--text-secondary)] hover:bg-[var(--bg-card)] hover:text-[var(--text-primary)]'
            }`}
          >
            <MessageSquare className="h-5 w-5" />
          </button>

          <button
            onClick={() => setNav('explore')}
            title="Discover & Follow Requests"
            className={`relative h-11 w-11 rounded-xl flex items-center justify-center transition ${
              nav === 'explore'
                ? 'bg-[var(--bg-elevated)] text-[var(--butter)] border border-[var(--line-card)]'
                : 'text-[var(--text-secondary)] hover:bg-[var(--bg-card)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Compass className="h-5 w-5" />
            {pendingCount > 0 && (
              <span className="absolute -top-1 -right-1 h-4 min-w-4 px-1 rounded-full bg-[var(--butter)] text-[var(--butter-text)] text-[10px] font-bold flex items-center justify-center">
                {pendingCount}
              </span>
            )}
          </button>

          <button
            onClick={() => setNav('archived')}
            title="Archived Chats"
            className={`h-11 w-11 rounded-xl flex items-center justify-center transition ${
              nav === 'archived'
                ? 'bg-[var(--bg-elevated)] text-[var(--butter)] border border-[var(--line-card)]'
                : 'text-[var(--text-secondary)] hover:bg-[var(--bg-card)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Archive className="h-5 w-5" />
          </button>

          <button
            onClick={() => setShowCreateGroup(true)}
            title="New Group Chat"
            className="h-11 w-11 rounded-xl flex items-center justify-center text-[var(--wash-blue)] hover:bg-[var(--bg-card)] transition"
          >
            <Plus className="h-5 w-5" />
          </button>

          <button
            onClick={() => setShowBluetooth(true)}
            title="Offline Bluetooth Chat (No Internet)"
            className="h-11 w-11 rounded-xl flex items-center justify-center text-[var(--wash-blue)] hover:bg-[var(--bg-card)] transition"
          >
            <Bluetooth className="h-5 w-5" />
          </button>

          {!isInstalled && (
            <button
              onClick={triggerInstall}
              title="Download / Install Chapsta App"
              className="h-11 w-11 rounded-xl flex items-center justify-center text-[var(--butter)] hover:bg-[var(--bg-card)] transition"
            >
              <Download className="h-5 w-5" />
            </button>
          )}
        </div>

        <div className="flex flex-col items-center gap-2 pt-3 border-t border-[var(--line-subtle)] w-full">
          {user.role === 'admin' && (
            <button
              onClick={() => setShowAdmin(true)}
              title="Admin Panel (Verify & Bomb)"
              className="h-11 w-11 rounded-xl flex items-center justify-center text-sky-400 bg-sky-500/10 border border-sky-500/25 hover:bg-sky-500/20 transition"
            >
              <Shield className="h-5 w-5" />
            </button>
          )}

          <button
            onClick={() => setShowProfile(true)}
            title="Profile, Cover & Themes"
            className="h-11 w-11 rounded-xl flex items-center justify-center hover:bg-[var(--bg-card)] transition"
          >
            <div className="h-8 w-8 rounded-full bg-[var(--wash-blue)] overflow-hidden flex items-center justify-center text-xs font-bold text-slate-950 border border-[var(--line-card)]">
              {user.avatarUrl ? (
                <img src={resolveMediaUrl(user.avatarUrl)} alt="" className="h-full w-full object-cover" />
              ) : (
                (user.displayName || user.username)[0].toUpperCase()
              )}
            </div>
          </button>

          <button
            onClick={logout}
            title="Sign Out"
            className="h-11 w-11 rounded-xl flex items-center justify-center text-[var(--text-secondary)] hover:text-red-300 hover:bg-[var(--bg-card)] transition"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </nav>

      {/* Zone 2: Inbox / Directory Column (full-width on mobile when no chat active, 304px on md+) */}
      <aside
        className={`${
          activeConv ? 'hidden md:flex' : 'flex flex-1 md:flex-none'
        } md:w-76 shrink-0 border-r border-[var(--line-subtle)] bg-[var(--bg-rail)] flex-col`}
      >
        <div className="h-14 shrink-0 px-4 border-b border-[var(--line-subtle)] flex items-center justify-between">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="text-sm font-semibold tracking-tight">
              {nav === 'chats' && 'Messages'}
              {nav === 'explore' && 'Discover & Requests'}
              {nav === 'archived' && 'Archived'}
            </span>
          </div>
          <button
            onClick={() => setShowProfile(true)}
            className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            title="Edit Profile & Theme"
          >
            <Settings className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto">
          {nav === 'explore' ? (
            <ExplorePanel onOpenChat={openChat} />
          ) : nav === 'archived' ? (
            <div className="p-3 space-y-2">
              {archivedConvs.length === 0 ? (
                <p className="text-center text-xs text-[var(--text-secondary)] mt-10">
                  No archived chats.
                </p>
              ) : (
                archivedConvs.map((conv) => {
                  const peer = conv.isGroup
                    ? null
                    : conv.participants.find((p) => p.id !== user.id);
                  return (
                    <button
                      key={conv.id}
                      onClick={() => openConversation(conv)}
                      className="w-full flex items-center justify-between rounded-xl p-3 border border-[var(--line-card)] bg-[var(--bg-card)] hover:bg-[var(--bg-elevated)] transition text-left"
                    >
                      <span className="text-xs font-semibold truncate">
                        {conv.isGroup ? conv.groupName : peer?.displayName || peer?.username}
                      </span>
                      <Archive className="h-3.5 w-3.5 text-[var(--wash-blue)]" />
                    </button>
                  );
                })
              )}
            </div>
          ) : (
            <div className="p-3 space-y-4">
              {activeConvs.length > 0 && (
                <div className="space-y-1.5">
                  <p className="px-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                    Conversations
                  </p>
                  {activeConvs.map((conv) => {
                    const peer = conv.isGroup
                      ? null
                      : conv.participants.find((p) => p.id !== user.id);
                    const isSelected = activeConv?.id === conv.id;
                    return (
                      <button
                        key={conv.id}
                        onClick={() => openConversation(conv)}
                        className={`w-full flex items-center justify-between rounded-xl p-2.5 border transition text-left ${
                          isSelected
                            ? 'bg-[var(--bg-elevated)] border-[var(--wash-blue)]/60'
                            : 'bg-[var(--bg-card)] border-[var(--line-card)] hover:bg-[var(--bg-elevated)]'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="h-9 w-9 shrink-0 rounded-full bg-[var(--wash-blue)] flex items-center justify-center text-xs font-bold text-slate-950 overflow-hidden">
                            {conv.isGroup ? (
                              <Users className="h-4 w-4 text-slate-950" />
                            ) : peer?.avatarUrl ? (
                              <img src={resolveMediaUrl(peer.avatarUrl)} alt="" className="h-full w-full object-cover" />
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
                            <p className="text-[11px] text-[var(--text-secondary)] truncate">
                              {conv.isGroup
                                ? `${conv.participants.length} members`
                                : `@${peer?.username}`}
                            </p>
                          </div>
                        </div>
                        {conv.isMuted && (
                          <BellOff className="h-3.5 w-3.5 text-[var(--butter)] shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="pt-3 border-t border-[var(--line-subtle)] space-y-1.5">
                <p className="px-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                  Confirmed Connections ({connections.length})
                </p>
                {connections.length === 0 ? (
                  <button
                    onClick={() => setNav('explore')}
                    className="w-full rounded-xl border border-dashed border-[var(--line-card)] bg-[var(--bg-card)] p-3 text-left text-xs text-[var(--text-secondary)] hover:border-[var(--wash-blue)] transition"
                  >
                    No connections yet. Click here to discover &amp; follow people →
                  </button>
                ) : (
                  connections.map((c) => {
                    const isOnline = onlineMap[c.id] ?? c.isOnline;
                    return (
                      <div
                        key={c.id}
                        onClick={() => openChat(c)}
                        className="flex items-center justify-between rounded-xl p-2.5 cursor-pointer bg-[var(--bg-card)] hover:bg-[var(--bg-elevated)] border border-[var(--line-card)] transition"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          {(() => {
                            const userStory = stories.find((s) => s.author?.id === c.id);
                            return (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (avatarLongPressedRef.current) return;
                                  if (userStory) {
                                    setExternalStory(userStory);
                                  } else if (c.avatarUrl && onOpenMedia) {
                                    onOpenMedia({
                                      url: resolveMediaUrl(c.avatarUrl),
                                      type: 'image',
                                      id: `avatar-${c.id}`,
                                      title: `${c.displayName || c.username} — Profile Picture`,
                                      downloadable: false,
                                    });
                                  } else {
                                    setProfileCardUser(c);
                                  }
                                }}
                                onPointerDown={(e) => {
                                  e.stopPropagation();
                                  avatarLongPressedRef.current = false;
                                  clearTimeout(avatarPressRef.current);
                                  avatarPressRef.current = setTimeout(() => {
                                    avatarLongPressedRef.current = true;
                                    if (c.avatarUrl && onOpenMedia) {
                                      onOpenMedia({
                                        url: resolveMediaUrl(c.avatarUrl),
                                        type: 'image',
                                        id: `avatar-${c.id}`,
                                        title: `${c.displayName || c.username} — Profile Picture`,
                                        downloadable: false,
                                      });
                                    } else {
                                      setProfileCardUser(c);
                                    }
                                  }, 480);
                                }}
                                onPointerUp={() => clearTimeout(avatarPressRef.current)}
                                onPointerLeave={() => clearTimeout(avatarPressRef.current)}
                                onContextMenu={(e) => {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  if (c.avatarUrl && onOpenMedia) {
                                    onOpenMedia({
                                      url: resolveMediaUrl(c.avatarUrl),
                                      type: 'image',
                                      id: `avatar-${c.id}`,
                                      title: `${c.displayName || c.username} — Profile Picture`,
                                      downloadable: false,
                                    });
                                  } else {
                                    setProfileCardUser(c);
                                  }
                                }}
                                title={
                                  userStory
                                    ? 'Click for story · Long press for profile picture'
                                    : 'Click for profile picture'
                                }
                                className={`relative h-8 w-8 shrink-0 rounded-full bg-[var(--wash-blue)] flex items-center justify-center text-xs font-bold text-slate-950 overflow-hidden ${
                                  userStory ? 'ring-2 ring-[var(--butter)]' : ''
                                }`}
                              >
                                {c.avatarUrl ? (
                                  <img
                                    src={resolveMediaUrl(c.avatarUrl)}
                                    alt=""
                                    className="h-full w-full object-cover"
                                  />
                                ) : (
                                  (c.displayName || c.username)[0].toUpperCase()
                                )}
                                <span
                                  className={`absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-[var(--bg-card)] ${
                                    isOnline ? 'bg-emerald-400' : 'bg-slate-500'
                                  }`}
                                />
                              </button>
                            );
                          })()}
                          <div className="min-w-0">
                            <div className="flex items-center gap-1">
                              <span
                                className={`text-xs font-medium truncate ${getFontClass(
                                  c.usernameFont
                                )}`}
                              >
                                {c.displayName}
                              </span>
                              <VerifiedBadge isVerified={c.isVerified} />
                            </div>
                          </div>
                        </div>
                        <div
                          className="flex items-center gap-1"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            onClick={() => startCall(c, 'voice')}
                            className="h-8 w-8 rounded-lg flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-card)]"
                            title="Voice call"
                          >
                            <Phone className="h-3.5 w-3.5" />
                          </button>
                          <button
                            onClick={() => startCall(c, 'video')}
                            className="h-8 w-8 rounded-lg flex items-center justify-center text-[var(--wash-blue)] hover:bg-[var(--bg-card)]"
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
            </div>
          )}
        </div>
      </aside>

      {/* Zone 3: Main Story + Chat Canvas (hidden on mobile unless a chat is open) */}
      <main className={`${activeConv ? 'flex' : 'hidden md:flex'} flex-1 flex-col min-w-0`}>
        {isOffline && (
          <div className="px-4 py-2 bg-[var(--butter)] text-[var(--butter-text)] text-xs font-semibold flex items-center justify-between">
            <span className="flex items-center gap-1.5">
              <WifiOff className="h-3.5 w-3.5" /> You are offline. Use Bluetooth Chat to talk nearby!
            </span>
            <button
              onClick={() => setShowBluetooth(true)}
              className="underline font-bold"
            >
              Open Bluetooth
            </button>
          </div>
        )}
        <div className={activeConv ? 'hidden md:block' : 'block'}>
          <div className={activeConv ? 'hidden md:block' : 'block'}>
          <StoryBar
            externalStory={externalStory}
            onClearExternalStory={() => setExternalStory(null)}
            onStoriesChange={setStories}
            onOpenMedia={onOpenMedia}
          />
        </div>
        </div>
        <div className="flex-1 min-h-0">
          {activeConv ? (
            <ChatWindow
              conversation={activeConv}
              peer={activePeer}
              onConversationUpdated={loadSidebar}
              onBack={() => setActiveConv(null)}
              onOpenMedia={onOpenMedia}
            />
          ) : (
            <div className="h-full flex flex-col items-center justify-center p-6">
              <div className="w-full max-w-md rounded-2xl border border-[var(--line-card)] bg-[var(--bg-card)] p-6 space-y-4">
                <div className="flex items-center gap-3 pb-3 border-b border-[var(--line-subtle)]">
                  <div className="h-10 w-10 rounded-xl bg-[var(--butter)] flex items-center justify-center">
                    <Flame className="h-5 w-5 text-[var(--butter-text)]" />
                  </div>
                  <div>
                    <h2 className="text-base font-semibold">Welcome to Chapsta</h2>
                    <p className="text-xs text-[var(--text-secondary)]">
                      Start in 3 quick steps (Goal-Gradient)
                    </p>
                  </div>
                </div>

                <div className="space-y-2 text-xs">
                  <button
                    onClick={() => setShowProfile(true)}
                    className="w-full flex items-center justify-between rounded-xl border border-[var(--line-card)] bg-[var(--bg-elevated)] px-3.5 py-2.5 hover:border-[var(--wash-blue)] transition"
                  >
                    <span>1. Customize Avatar, GIF Cover &amp; Font</span>
                    <CheckCircle2 className="h-4 w-4 text-[var(--butter)]" />
                  </button>
                  <button
                    onClick={() => setNav('explore')}
                    className="w-full flex items-center justify-between rounded-xl border border-[var(--line-card)] bg-[var(--bg-elevated)] px-3.5 py-2.5 hover:border-[var(--wash-blue)] transition"
                  >
                    <span>2. Follow &amp; Confirm Friends</span>
                    <Compass className="h-4 w-4 text-[var(--wash-blue)]" />
                  </button>
                  <button
                    onClick={() => setShowCreateGroup(true)}
                    className="w-full flex items-center justify-between rounded-xl border border-[var(--line-card)] bg-[var(--bg-elevated)] px-3.5 py-2.5 hover:border-[var(--wash-blue)] transition"
                  >
                    <span>3. Open a Disappearing Chat or Call</span>
                    <MessageSquare className="h-4 w-4 text-[var(--text-secondary)]" />
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>

      <CallModal />
      <EffectOverlay />
      {showProfile && <ProfileModal onClose={() => setShowProfile(false)} onOpenLegal={onOpenLegal} />}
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
      {showBluetooth && <BluetoothModal onClose={() => setShowBluetooth(false)} />}
      {profileCardUser && (
        <UserProfileCard
          targetUser={profileCardUser}
          onClose={() => setProfileCardUser(null)}
          onUpdated={loadSidebar}
          onOpenMedia={onOpenMedia}
        />
      )}
      <AppToast
        toast={messageToast}
        durationMs={5000}
        onClick={() => {
          if (messageToast?.openExplore) setNav('explore');
          else if (messageToast?.conv) openConversation(messageToast.conv);
          else if (messageToast?.peer) openChat(messageToast.peer);
          setMessageToast(null);
        }}
        onDismiss={() => setMessageToast(null)}
      />
      {installTip && (
        <div className="fixed bottom-4 right-4 z-50 max-w-sm rounded-2xl border border-[var(--line-popup)] bg-[var(--bg-popup)] p-4 text-xs text-[var(--text-primary)] shadow-2xl flex items-start justify-between gap-3">
          <span>{installTip}</span>
          <button
            onClick={() => setInstallTip('')}
            className="text-[var(--butter)] font-semibold shrink-0"
          >
            OK
          </button>
        </div>
      )}
    </div>
  );
}
