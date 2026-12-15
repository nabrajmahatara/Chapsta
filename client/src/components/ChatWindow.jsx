import { useEffect, useRef, useState } from 'react';
import {
  Archive,
  Ban,
  BellOff,
  Clock,
  Eye,
  Image as ImageIcon,
  Palette,
  Phone,
  Send,
  Smile,
  Users,
  Video,
} from 'lucide-react';
import { apiFetch } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { useCall } from '../context/CallContext';
import { CHAT_THEMES, VerifiedBadge, getFontClass } from '../utils/themes';
import UserProfileCard from './UserProfileCard';

const QUICK_EMOJIS = ['❤️', '😂', '🔥', '👍', '😮'];
const MODES = [
  { id: 'after_view', label: 'Delete After View' },
  { id: '10s', label: '10s' },
  { id: '1m', label: '1m' },
  { id: '24h', label: '24h' },
];

export default function ChatWindow({ conversation, peer, onConversationUpdated }) {
  const { user, setUser } = useAuth();
  const { socket, onlineMap } = useSocket();
  const { startCall } = useCall();

  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [mode, setMode] = useState(conversation?.disappearingMode || '24h');
  const [theme, setTheme] = useState(conversation?.theme || 'default');
  const [isMuted, setIsMuted] = useState(Boolean(conversation?.isMuted));
  const [isArchived, setIsArchived] = useState(Boolean(conversation?.isArchived));
  const [peerTyping, setPeerTyping] = useState(false);
  const [activeEmojiMsg, setActiveEmojiMsg] = useState(null);
  const [revealedIds, setRevealedIds] = useState({});
  const [profileCardUser, setProfileCardUser] = useState(null);
  const fileRef = useRef(null);
  const bottomRef = useRef(null);

  const isGroup = Boolean(conversation?.isGroup);
  const isPeerOnline = !isGroup && (onlineMap[peer?.id] ?? peer?.isOnline);
  const isBlocked = !isGroup && (user.blockedUsers || []).includes(peer?.id);
  const themeStyle = CHAT_THEMES[theme] || CHAT_THEMES.default;

  useEffect(() => {
    if (!conversation?.id) return;
    setMode(conversation.disappearingMode || '24h');
    setTheme(conversation.theme || 'default');
    setIsMuted(Boolean(conversation.isMuted));
    setIsArchived(Boolean(conversation.isArchived));
    apiFetch(`/messages/${conversation.id}`)
      .then((data) => {
        setMessages(data.messages || []);
        if (data.disappearingMode) setMode(data.disappearingMode);
      })
      .catch(() => {});
  }, [conversation?.id]);

  useEffect(() => {
    if (!socket || !conversation?.id) return;
    socket.emit('conversation:join', conversation.id);

    const onNew = (msg) => {
      if (msg.conversationId === conversation.id) {
        setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
      }
    };
    const onUpdated = (msg) => {
      if (msg.conversationId === conversation.id) {
        setMessages((prev) => prev.map((m) => (m.id === msg.id ? msg : m)));
      }
    };
    const onExpired = ({ messageId }) => {
      setMessages((prev) => prev.filter((m) => m.id !== messageId));
    };
    const onTyping = ({ conversationId, userId, isTyping }) => {
      if (conversationId === conversation.id && userId !== user.id) {
        setPeerTyping(isTyping);
      }
    };
    const onMode = ({ conversationId, disappearingMode }) => {
      if (conversationId === conversation.id) setMode(disappearingMode);
    };
    const onTheme = ({ conversationId, theme: nextTheme }) => {
      if (conversationId === conversation.id) setTheme(nextTheme);
    };

    socket.on('message:new', onNew);
    socket.on('message:updated', onUpdated);
    socket.on('message:expired', onExpired);
    socket.on('typing:update', onTyping);
    socket.on('conversation:mode', onMode);
    socket.on('conversation:theme', onTheme);

    return () => {
      socket.emit('conversation:leave', conversation.id);
      socket.off('message:new', onNew);
      socket.off('message:updated', onUpdated);
      socket.off('message:expired', onExpired);
      socket.off('typing:update', onTyping);
      socket.off('conversation:mode', onMode);
      socket.off('conversation:theme', onTheme);
    };
  }, [socket, conversation?.id, user.id]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  async function handleModeChange(nextMode) {
    setMode(nextMode);
    try {
      await apiFetch(`/messages/conversations/${conversation.id}/mode`, {
        method: 'PATCH',
        body: JSON.stringify({ disappearingMode: nextMode }),
      });
    } catch {
      // ignore
    }
  }

  async function handleThemeChange(nextTheme) {
    setTheme(nextTheme);
    try {
      await apiFetch(`/messages/conversations/${conversation.id}/theme`, {
        method: 'PATCH',
        body: JSON.stringify({ theme: nextTheme }),
      });
    } catch {
      // ignore
    }
  }

  async function toggleMute() {
    try {
      const data = await apiFetch(`/messages/conversations/${conversation.id}/mute`, {
        method: 'PATCH',
      });
      setIsMuted(data.isMuted);
      onConversationUpdated?.();
    } catch {
      // ignore
    }
  }

  async function toggleArchive() {
    try {
      const data = await apiFetch(`/messages/conversations/${conversation.id}/archive`, {
        method: 'PATCH',
      });
      setIsArchived(data.isArchived);
      onConversationUpdated?.();
    } catch {
      // ignore
    }
  }

  async function toggleBlock() {
    if (!peer?.id || isGroup) return;
    try {
      const data = await apiFetch(`/users/${peer.id}/block`, {
        method: isBlocked ? 'DELETE' : 'POST',
      });
      setUser((prev) => ({ ...prev, blockedUsers: data.blockedUsers }));
    } catch (err) {
      alert(err.message);
    }
  }

  async function sendText(e) {
    e.preventDefault();
    if (!text.trim()) return;
    const content = text.trim();
    setText('');
    socket?.emit('typing:stop', { conversationId: conversation.id });
    try {
      const data = await apiFetch(`/messages/${conversation.id}`, {
        method: 'POST',
        body: JSON.stringify({ content, disappearingMode: mode }),
      });
      setMessages((prev) =>
        prev.some((m) => m.id === data.message.id) ? prev : [...prev, data.message]
      );
    } catch (err) {
      alert(err.message);
    }
  }

  async function sendMedia(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const fd = new FormData();
      fd.append('media', file);
      fd.append('disappearingMode', mode);
      const data = await apiFetch(`/messages/${conversation.id}`, { method: 'POST', body: fd });
      setMessages((prev) =>
        prev.some((m) => m.id === data.message.id) ? prev : [...prev, data.message]
      );
    } catch (err) {
      alert(err.message);
    } finally {
      e.target.value = '';
    }
  }

  async function handleViewMessage(msg) {
    setRevealedIds((prev) => ({ ...prev, [msg.id]: true }));
    try {
      await apiFetch(`/messages/${msg.id}/view`, {
        method: 'POST',
        body: JSON.stringify({ immediate: false }),
      });
    } catch {
      // ignore
    }
  }

  async function toggleReaction(msgId, emoji) {
    setActiveEmojiMsg(null);
    try {
      const data = await apiFetch(`/messages/${msgId}/react`, {
        method: 'POST',
        body: JSON.stringify({ emoji }),
      });
      setMessages((prev) => prev.map((m) => (m.id === data.message.id ? data.message : m)));
    } catch {
      // ignore
    }
  }

  function getSenderObj(senderId) {
    if (senderId === user.id) return user;
    return (
      conversation?.participants?.find((p) => p.id === senderId) ||
      peer || { id: senderId, username: 'member', displayName: 'Member' }
    );
  }

  return (
    <div className={`flex flex-col h-full ${themeStyle.bg}`}>
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-zinc-800/80 bg-zinc-900/50 backdrop-blur">
        <div
          onClick={() => !isGroup && peer && setProfileCardUser(peer)}
          className={`flex items-center gap-3 ${!isGroup ? 'cursor-pointer hover:opacity-90' : ''}`}
        >
          <div className="relative h-10 w-10 rounded-full bg-gradient-to-tr from-fuchsia-500 to-cyan-400 flex items-center justify-center font-bold text-zinc-950 overflow-hidden">
            {isGroup ? (
              <Users className="h-5 w-5 text-zinc-950" />
            ) : peer?.avatarUrl ? (
              <img src={peer.avatarUrl} alt="" className="h-full w-full object-cover" />
            ) : (
              (peer?.displayName || peer?.username || '?')[0].toUpperCase()
            )}
            {!isGroup && (
              <span
                className={`absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-zinc-950 ${
                  isPeerOnline ? 'bg-emerald-400' : 'bg-zinc-600'
                }`}
              />
            )}
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <p className={`text-sm font-semibold ${!isGroup ? getFontClass(peer?.usernameFont) : ''}`}>
                {isGroup ? conversation.groupName : peer?.displayName || peer?.username}
              </p>
              {!isGroup && <VerifiedBadge isVerified={peer?.isVerified} />}
            </div>
            <p className="text-[11px] text-zinc-400">
              {peerTyping
                ? 'typing...'
                : isGroup
                ? `${conversation.participants?.length || 0} members`
                : isPeerOnline
                ? 'Online'
                : `@${peer?.username}`}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <div className="flex items-center gap-1 rounded-xl bg-zinc-900 border border-zinc-800 px-2 py-1">
            <Palette className="h-3.5 w-3.5 text-fuchsia-400" />
            <select
              value={theme}
              onChange={(e) => handleThemeChange(e.target.value)}
              className="bg-transparent text-xs text-zinc-200 focus:outline-none"
              title="Chat theme"
            >
              {Object.entries(CHAT_THEMES).map(([k, v]) => (
                <option key={k} value={k} className="bg-zinc-900">
                  {v.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1 rounded-xl bg-zinc-900 border border-zinc-800 px-2 py-1">
            <Clock className="h-3.5 w-3.5 text-amber-400" />
            <select
              value={mode}
              onChange={(e) => handleModeChange(e.target.value)}
              className="bg-transparent text-xs text-zinc-200 focus:outline-none"
              title="Disappearing timer"
            >
              {MODES.map((m) => (
                <option key={m.id} value={m.id} className="bg-zinc-900">
                  {m.label}
                </option>
              ))}
            </select>
          </div>

          <button
            onClick={toggleMute}
            title={isMuted ? 'Unmute chat' : 'Mute chat'}
            className={`rounded-xl border p-2 transition ${
              isMuted
                ? 'bg-amber-500/20 border-amber-500/40 text-amber-300'
                : 'bg-zinc-900 border-zinc-800 text-zinc-300 hover:bg-zinc-800'
            }`}
          >
            <BellOff className="h-3.5 w-3.5" />
          </button>

          <button
            onClick={toggleArchive}
            title={isArchived ? 'Unarchive chat' : 'Archive chat'}
            className={`rounded-xl border p-2 transition ${
              isArchived
                ? 'bg-cyan-500/20 border-cyan-500/40 text-cyan-300'
                : 'bg-zinc-900 border-zinc-800 text-zinc-300 hover:bg-zinc-800'
            }`}
          >
            <Archive className="h-3.5 w-3.5" />
          </button>

          {!isGroup && (
            <>
              <button
                onClick={toggleBlock}
                title={isBlocked ? 'Unblock user' : 'Block user'}
                className={`rounded-xl border p-2 transition ${
                  isBlocked
                    ? 'bg-red-500/20 border-red-500/40 text-red-300'
                    : 'bg-zinc-900 border-zinc-800 text-zinc-300 hover:bg-zinc-800'
                }`}
              >
                <Ban className="h-3.5 w-3.5" />
              </button>
              <button
                onClick={() => startCall(peer, 'voice')}
                title="Voice call"
                className="rounded-xl bg-zinc-900 border border-zinc-800 p-2 text-zinc-200 hover:bg-zinc-800 transition"
              >
                <Phone className="h-3.5 w-3.5" />
              </button>
              <button
                onClick={() => startCall(peer, 'video')}
                title="Video call & Screen share"
                className="rounded-xl bg-fuchsia-500/20 border border-fuchsia-500/30 p-2 text-fuchsia-300 hover:bg-fuchsia-500/30 transition"
              >
                <Video className="h-3.5 w-3.5" />
              </button>
            </>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-1">
        {messages.length === 0 && (
          <div className="text-center text-xs text-zinc-400 mt-12">
            Messages here disappear automatically ({MODES.find((m) => m.id === mode)?.label}).
          </div>
        )}

        {messages.map((msg) => {
          const isMine = msg.sender === user.id;
          const sender = getSenderObj(msg.sender);
          const isHiddenAfterView =
            !isMine && msg.disappearingMode === 'after_view' && !revealedIds[msg.id];
          const timeStr = new Date(msg.createdAt).toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          });

          return (
            <div
              key={msg.id}
              className="group relative flex items-start gap-3 rounded-xl px-2.5 py-2 hover:bg-white/[0.03] transition"
            >
              <button
                type="button"
                onClick={() => setProfileCardUser(sender)}
                className="shrink-0 mt-0.5 h-9 w-9 rounded-full bg-gradient-to-tr from-fuchsia-500 to-cyan-400 overflow-hidden flex items-center justify-center text-xs font-bold text-zinc-950 hover:ring-2 hover:ring-fuchsia-400/60 transition"
              >
                {sender.avatarUrl ? (
                  <img src={sender.avatarUrl} alt="" className="h-full w-full object-cover" />
                ) : (
                  (sender.displayName || sender.username || '?')[0].toUpperCase()
                )}
              </button>

              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setProfileCardUser(sender)}
                    className={`text-sm font-semibold hover:underline ${getFontClass(
                      sender.usernameFont
                    )} ${isMine ? 'text-fuchsia-300' : 'text-zinc-100'}`}
                  >
                    {sender.displayName || sender.username}
                  </button>
                  <VerifiedBadge isVerified={sender.isVerified} />
                  <span className="text-[10px] text-zinc-500 ml-1">{timeStr}</span>
                </div>

                {isHiddenAfterView ? (
                  <button
                    onClick={() => handleViewMessage(msg)}
                    className="mt-1 flex items-center gap-2 rounded-xl border border-amber-400/40 bg-amber-500/10 px-3.5 py-2 text-xs font-medium text-amber-200 hover:bg-amber-500/20 transition"
                  >
                    <Eye className="h-4 w-4" /> Tap to view disappearing{' '}
                    {msg.type === 'snap' ? 'snap' : 'message'}
                  </button>
                ) : (
                  <div className="mt-0.5 text-sm text-zinc-200">
                    {msg.mediaUrl && (
                      <img
                        src={msg.mediaUrl}
                        alt="Snap"
                        className="rounded-xl max-h-64 object-cover my-1.5 border border-zinc-800"
                      />
                    )}
                    {msg.content && (
                      <p className={`whitespace-pre-wrap break-words ${getFontClass(sender.usernameFont)}`}>
                        {msg.content}
                      </p>
                    )}
                  </div>
                )}

                {msg.reactions?.length > 0 && (
                  <div className="flex flex-wrap gap-1 mt-1.5">
                    {Array.from(new Set(msg.reactions.map((r) => r.emoji))).map((emoji) => {
                      const count = msg.reactions.filter((r) => r.emoji === emoji).length;
                      return (
                        <button
                          key={emoji}
                          onClick={() => toggleReaction(msg.id, emoji)}
                          className="rounded-full bg-zinc-900/90 border border-zinc-800 px-2 py-0.5 text-[11px] hover:border-zinc-700"
                        >
                          {emoji} {count > 1 ? count : ''}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <button
                onClick={() => setActiveEmojiMsg(activeEmojiMsg === msg.id ? null : msg.id)}
                className="opacity-0 group-hover:opacity-100 rounded-lg bg-zinc-800/90 p-1.5 text-zinc-300 hover:text-white transition shrink-0"
                title="React"
              >
                <Smile className="h-3.5 w-3.5" />
              </button>

              {activeEmojiMsg === msg.id && (
                <div className="absolute z-20 right-3 -top-6 flex items-center gap-1 rounded-full bg-zinc-800 border border-zinc-700 px-2.5 py-1 shadow-xl">
                  {QUICK_EMOJIS.map((emoji) => (
                    <button
                      key={emoji}
                      onClick={() => toggleReaction(msg.id, emoji)}
                      className="hover:scale-125 transition text-sm"
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>

      {profileCardUser && (
        <UserProfileCard
          targetUser={profileCardUser}
          onClose={() => setProfileCardUser(null)}
          onUpdated={onConversationUpdated}
        />
      )}

      {isBlocked ? (
        <div className="p-4 border-t border-zinc-800 bg-red-950/30 text-center text-xs text-red-300">
          You blocked this user. Unblock them to resume chatting.
        </div>
      ) : (
        <form
          onSubmit={sendText}
          className="p-3 border-t border-zinc-800/80 bg-zinc-900/50 flex items-center gap-2"
        >
          <input
            ref={fileRef}
            type="file"
            accept="image/*,video/*"
            className="hidden"
            onChange={sendMedia}
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="rounded-xl bg-zinc-900 border border-zinc-800 p-2.5 text-zinc-300 hover:text-white"
            title="Send disappearing snap"
          >
            <ImageIcon className="h-4 w-4" />
          </button>
          <input
            type="text"
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              socket?.emit('typing:start', { conversationId: conversation.id });
            }}
            placeholder="Send a disappearing message..."
            className="flex-1 rounded-xl bg-zinc-900 border border-zinc-800 px-4 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-fuchsia-500"
          />
          <button
            type="submit"
            className="rounded-xl bg-gradient-to-r from-fuchsia-500 to-cyan-400 p-2.5 text-zinc-950 font-semibold hover:opacity-95 transition"
          >
            <Send className="h-4 w-4" />
          </button>
        </form>
      )}
    </div>
  );
}
