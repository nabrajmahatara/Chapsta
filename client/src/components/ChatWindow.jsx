import { useEffect, useRef, useState } from 'react';
import {
  Archive,
  ArrowLeft,
  Ban,
  BellOff,
  ChevronRight,
  Clock,
  Download,
  Eye,
  Mic,
  Palette,
  Phone,
  Pin,
  Plus,
  Send,
  SlidersHorizontal,
  Smile,
  Square,
  Trash2,
  Users,
  Video,
} from 'lucide-react';
import { apiFetch, resolveMediaUrl } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { useCall } from '../context/CallContext';
import {
  CHAT_THEMES,
  EXTENDED_REACTIONS,
  QUICK_REACTIONS,
  VerifiedBadge,
  getFontClass,
} from '../utils/themes';
import { compressImageBeforeUpload, downloadMediaToDevice } from '../utils/compress';
import DecoratedAvatar from './DecoratedAvatar';
import { hasPermissionConsent } from '../utils/permissions';
import UserProfileCard from './UserProfileCard';
import PermissionModal from './PermissionModal';

const MODES = [
  { id: 'after_view', label: 'Delete After View' },
  { id: '10s', label: '10s' },
  { id: '1m', label: '1m' },
  { id: '24h', label: '24h' },
];

export default function ChatWindow({ conversation, peer, onConversationUpdated, onBack, onOpenMedia }) {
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
  const [showMoreEmojis, setShowMoreEmojis] = useState(false);
  const [revealedIds, setRevealedIds] = useState({});
  const [profileCardUser, setProfileCardUser] = useState(null);
  const [showOptions, setShowOptions] = useState(false);
  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [waveformBars, setWaveformBars] = useState(() => Array(20).fill(12));
  const [pendingPerm, setPendingPerm] = useState(null); // 'media_upload' | 'voice_message'
  const fileRef = useRef(null);
  const bottomRef = useRef(null);
  const longPressTimerRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const recordTimerRef = useRef(null);
  const audioCtxRef = useRef(null);
  const rafRef = useRef(null);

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
    setShowOptions(false);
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
      if (conversationId === conversation.id) {
        setMode(disappearingMode);
        onConversationUpdated?.();
      }
    };
    const onTheme = ({ conversationId, theme: nextTheme }) => {
      if (conversationId === conversation.id) setTheme(nextTheme);
    };

    const syncMessages = () => {
      apiFetch(`/messages/${conversation.id}`)
        .then((d) => setMessages(d.messages || []))
        .catch(() => {});
    };
    const onReconnect = () => {
      socket.emit('conversation:join', conversation.id);
      syncMessages();
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        syncMessages();
      }
    };
    const onUserUpdated = (updated) => {
      if (updated?.id) {
        setProfileCardUser((prev) => (prev && prev.id === updated.id ? { ...prev, ...updated } : prev));
      }
    };

    socket.on('connect', onReconnect);
    socket.on('message:new', onNew);
    socket.on('message:updated', onUpdated);
    socket.on('message:expired', onExpired);
    socket.on('typing:update', onTyping);
    socket.on('conversation:mode', onMode);
    socket.on('conversation:theme', onTheme);
    socket.on('user:updated', onUserUpdated);
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      socket.emit('conversation:leave', conversation.id);
      socket.off('connect', onReconnect);
      socket.off('message:new', onNew);
      socket.off('message:updated', onUpdated);
      socket.off('message:expired', onExpired);
      socket.off('typing:update', onTyping);
      socket.off('conversation:mode', onMode);
      socket.off('conversation:theme', onTheme);
      socket.off('user:updated', onUserUpdated);
      document.removeEventListener('visibilitychange', onVisible);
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
    const tempId = `temp-${Date.now()}`;
    const optimisticMsg = {
      id: tempId,
      conversationId: conversation.id,
      sender: user.id,
      type: 'text',
      content,
      mediaUrl: '',
      mediaType: '',
      disappearingMode: mode,
      viewedBy: [],
      reactions: [],
      isPinned: false,
      createdAt: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, optimisticMsg]);
    setText('');
    socket?.emit('typing:stop', { conversationId: conversation.id });

    try {
      const data = await apiFetch(`/messages/${conversation.id}`, {
        method: 'POST',
        body: JSON.stringify({ content, disappearingMode: mode }),
      });
      setMessages((prev) => {
        const withoutTemp = prev.filter((m) => m.id !== tempId);
        return withoutTemp.some((m) => m.id === data.message.id)
          ? withoutTemp
          : [...withoutTemp, data.message];
      });
    } catch (err) {
      setMessages((prev) => prev.filter((m) => m.id !== tempId));
      alert(err.message);
    }
  }

  async function sendMedia(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageBeforeUpload(file, { maxWidth: 1080, quality: 0.45 });
      const fd = new FormData();
      fd.append('media', compressed);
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
    setShowMoreEmojis(false);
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

  async function togglePin(msgId) {
    setActiveEmojiMsg(null);
    try {
      const data = await apiFetch(`/messages/${msgId}/pin`, { method: 'PATCH' });
      setMessages((prev) => prev.map((m) => (m.id === data.message.id ? data.message : m)));
    } catch {
      // ignore
    }
  }

  async function deleteMessage(msgId) {
    setActiveEmojiMsg(null);
    try {
      await apiFetch(`/messages/${msgId}`, { method: 'DELETE' });
      setMessages((prev) => prev.filter((m) => m.id !== msgId));
    } catch (err) {
      alert(err.message);
    }
  }

  function startLongPress(msgId) {
    clearTimeout(longPressTimerRef.current);
    longPressTimerRef.current = setTimeout(() => {
      setShowMoreEmojis(false);
      setActiveEmojiMsg(msgId);
    }, 480);
  }

  function cancelLongPress() {
    clearTimeout(longPressTimerRef.current);
  }

  async function startRecording() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];

      // Real-time Web Audio API loudness analyzer for voice waveform bars
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        const audioCtx = new AudioCtx();
        const source = audioCtx.createMediaStreamSource(stream);
        const analyser = audioCtx.createAnalyser();
        analyser.fftSize = 64;
        analyser.smoothingTimeConstant = 0.65;
        source.connect(analyser);
        audioCtxRef.current = audioCtx;

        const freqData = new Uint8Array(analyser.frequencyBinCount);
        const sampleBars = () => {
          analyser.getByteFrequencyData(freqData);
          const next = Array.from({ length: 20 }, (_, i) => {
            const val = freqData[i % freqData.length] || 0;
            // Keep bars flat (~12%) when silent, scale up to 100% with voice loudness
            return Math.max(12, Math.min(100, Math.round((val / 220) * 100)));
          });
          setWaveformBars(next);
          rafRef.current = requestAnimationFrame(sampleBars);
        };
        rafRef.current = requestAnimationFrame(sampleBars);
      }

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) audioChunksRef.current.push(e.data);
      };
      recorder.onstop = async () => {
        cancelAnimationFrame(rafRef.current);
        audioCtxRef.current?.close().catch(() => {});
        audioCtxRef.current = null;
        setWaveformBars(Array(20).fill(12));
        stream.getTracks().forEach((t) => t.stop());
        clearInterval(recordTimerRef.current);
        setRecording(false);
        setRecordSeconds(0);
        if (audioChunksRef.current.length === 0) return;

        const blob = new Blob(audioChunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        const file = new File([blob], `voice-${Date.now()}.webm`, { type: blob.type });
        const fd = new FormData();
        fd.append('media', file);
        fd.append('disappearingMode', mode);
        try {
          const data = await apiFetch(`/messages/${conversation.id}`, { method: 'POST', body: fd });
          setMessages((prev) =>
            prev.some((m) => m.id === data.message.id) ? prev : [...prev, data.message]
          );
        } catch (err) {
          alert(err.message);
        }
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecording(true);
      setRecordSeconds(0);
      recordTimerRef.current = setInterval(() => setRecordSeconds((s) => s + 1), 1000);
    } catch {
      alert('Microphone permission is required to send voice messages.');
    }
  }

  function stopRecording(send = true) {
    if (!mediaRecorderRef.current) return;
    if (!send) {
      audioChunksRef.current = [];
    }
    mediaRecorderRef.current.stop();
    mediaRecorderRef.current = null;
  }

  const pinnedMessages = messages.filter((m) => m.isPinned);

  function getSenderObj(senderId) {
    if (senderId === user.id) return user;
    return (
      conversation?.participants?.find((p) => p.id === senderId) ||
      peer || { id: senderId, username: 'member', displayName: 'Member' }
    );
  }

  return (
    <div className={`relative flex flex-col h-full ${themeStyle.bg}`}>
      {/* Line-aligned 56px Discord-mobile style Header + iPhone safe area */}
      <div className="min-h-[calc(3.5rem+env(safe-area-inset-top))] pt-[env(safe-area-inset-top)] shrink-0 flex items-center justify-between px-2.5 sm:px-5 border-b border-[var(--line-subtle)] bg-[var(--bg-rail)]">
        <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="h-9 w-9 shrink-0 rounded-full flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-card)] transition"
              title="Back"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
          )}
          <div
            onClick={() => !isGroup && peer && setProfileCardUser(peer)}
            className={`flex items-center gap-2.5 min-w-0 ${!isGroup ? 'cursor-pointer hover:opacity-90' : ''}`}
          >
            {isGroup ? (
              <div className="relative h-8 w-8 shrink-0 rounded-full bg-[var(--wash-blue)] flex items-center justify-center text-xs font-bold text-slate-950 overflow-hidden">
                <Users className="h-4 w-4 text-slate-950" />
              </div>
            ) : (
              <DecoratedAvatar
                user={peer}
                sizeClass="h-8 w-8"
                textClass="text-xs"
                showOnline
                isOnline={isPeerOnline}
              />
            )}
            <div className="min-w-0">
              <div className="flex items-center gap-1">
                <p
                  className={`text-sm font-semibold truncate ${
                    !isGroup ? getFontClass(peer?.usernameFont) : ''
                  }`}
                >
                  {isGroup ? conversation.groupName : peer?.displayName || peer?.username}
                </p>
                {!isGroup && <VerifiedBadge isVerified={peer?.isVerified} />}
                {!isGroup && <ChevronRight className="h-3.5 w-3.5 text-[var(--text-secondary)] shrink-0" />}
              </div>
              {peerTyping && (
                <p className="text-[10px] text-[var(--wash-blue)] leading-none">typing...</p>
              )}
            </div>
          </div>
        </div>

        <div className="relative flex items-center gap-1 sm:gap-1.5 shrink-0">
          {!isGroup && (
            <>
              <button
                onClick={() => startCall(peer, 'voice')}
                title="Voice call"
                className="h-9 w-9 rounded-full flex items-center justify-center text-[var(--text-primary)] hover:bg-[var(--bg-card)] transition"
              >
                <Phone className="h-4 w-4" />
              </button>
              <button
                onClick={() => startCall(peer, 'video')}
                title="Video call & Screen share"
                className="h-9 w-9 rounded-full flex items-center justify-center text-[var(--text-primary)] hover:bg-[var(--bg-card)] transition"
              >
                <Video className="h-4 w-4" />
              </button>
            </>
          )}

          <button
            onClick={() => setShowOptions((v) => !v)}
            title="Chat Theme, Timer, Mute, Archive & Block"
            className={`h-9 w-9 rounded-full flex items-center justify-center transition ${
              showOptions
                ? 'bg-[var(--bg-popup)] text-[var(--butter)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-card)]'
            }`}
          >
            <SlidersHorizontal className="h-4 w-4" />
          </button>

          {/* Level 4 Popup (Lightest surface in dark mode) */}
          {showOptions && (
            <>
              <div
                onClick={() => setShowOptions(false)}
                className="fixed inset-0 z-20"
              />
              <div className="absolute right-0 top-12 z-30 w-[min(16rem,calc(100vw-1.5rem))] rounded-2xl border border-[var(--line-popup)] bg-[var(--bg-popup)] p-3.5 shadow-2xl space-y-3">
              <div>
                <label className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-secondary)] flex items-center gap-1 mb-1">
                  <Palette className="h-3 w-3 text-[var(--wash-blue)]" /> Chat Theme
                </label>
                <select
                  value={theme}
                  onChange={(e) => handleThemeChange(e.target.value)}
                  className="w-full h-9 rounded-xl bg-[var(--bg-elevated)] border border-[var(--line-card)] px-2.5 text-xs text-[var(--text-primary)] focus:outline-none"
                >
                  {Object.entries(CHAT_THEMES).map(([k, v]) => (
                    <option key={k} value={k} className="bg-[var(--bg-popup)] text-[var(--text-primary)]">
                      {v.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-secondary)] flex items-center gap-1 mb-1">
                  <Clock className="h-3 w-3 text-[var(--butter)]" /> Disappearing Timer
                </label>
                <select
                  value={mode}
                  onChange={(e) => handleModeChange(e.target.value)}
                  className="w-full h-9 rounded-xl bg-[var(--bg-elevated)] border border-[var(--line-card)] px-2.5 text-xs text-[var(--text-primary)] focus:outline-none"
                >
                  {MODES.map((m) => (
                    <option key={m.id} value={m.id} className="bg-[var(--bg-popup)] text-[var(--text-primary)]">
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="pt-2 border-t border-[var(--line-card)] space-y-1.5">
                <button
                  onClick={toggleMute}
                  className="w-full h-9 flex items-center justify-between rounded-xl px-3 text-xs bg-[var(--bg-elevated)] hover:brightness-110 transition"
                >
                  <span className="flex items-center gap-2">
                    <BellOff className="h-3.5 w-3.5 text-[var(--butter)]" />
                    {isMuted ? 'Unmute Chat' : 'Mute Chat'}
                  </span>
                </button>
                <button
                  onClick={toggleArchive}
                  className="w-full h-9 flex items-center justify-between rounded-xl px-3 text-xs bg-[var(--bg-elevated)] hover:brightness-110 transition"
                >
                  <span className="flex items-center gap-2">
                    <Archive className="h-3.5 w-3.5 text-[var(--wash-blue)]" />
                    {isArchived ? 'Unarchive Chat' : 'Archive Chat'}
                  </span>
                </button>
                {!isGroup && (
                  <button
                    onClick={toggleBlock}
                    className="w-full h-9 flex items-center justify-between rounded-xl px-3 text-xs bg-red-500/15 text-red-300 hover:bg-red-500/25 transition"
                  >
                    <span className="flex items-center gap-2">
                      <Ban className="h-3.5 w-3.5" />
                      {isBlocked ? 'Unblock User' : 'Block User'}
                    </span>
                  </button>
                )}
              </div>
            </div>
            </>
          )}
        </div>
      </div>

      {/* Pinned Messages Banner */}
      {pinnedMessages.length > 0 && (
        <div className="px-5 py-2 border-b border-[var(--line-subtle)] bg-[var(--bg-card)] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0 text-xs">
            <Pin className="h-3.5 w-3.5 text-[var(--butter)] shrink-0" />
            <span className="font-semibold text-[var(--butter)] shrink-0">Pinned:</span>
            <span className="truncate text-[var(--text-primary)]">
              {pinnedMessages[pinnedMessages.length - 1].content || 'Disappearing Snap'}
            </span>
          </div>
          <button
            type="button"
            onClick={() => togglePin(pinnedMessages[pinnedMessages.length - 1].id)}
            className="text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] shrink-0"
          >
            Unpin
          </button>
        </div>
      )}

      {/* Message List (Discord-style rows on Level 2 card wash) */}
      <div className="flex-1 overflow-y-auto px-3 sm:px-5 py-4 space-y-1">
        {messages.length === 0 && (
          <div className="text-center text-xs text-[var(--text-secondary)] mt-12">
            Messages disappear automatically ({MODES.find((m) => m.id === mode)?.label}).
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
              onPointerDown={() => startLongPress(msg.id)}
              onPointerUp={cancelLongPress}
              onPointerLeave={cancelLongPress}
              onPointerCancel={cancelLongPress}
              onContextMenu={(e) => {
                e.preventDefault();
                setActiveEmojiMsg(msg.id);
              }}
              className={`group relative flex items-start gap-3 rounded-xl px-3 py-2 hover:bg-[var(--bg-card)]/80 transition select-none sm:select-text ${
                msg.isPinned ? 'border-l-2 border-[var(--butter)] bg-[var(--bg-card)]/50' : ''
              }`}
            >
              <div className="shrink-0 mt-0.5">
                <DecoratedAvatar
                  user={sender}
                  sizeClass="h-9 w-9"
                  textClass="text-xs"
                  onClick={() => setProfileCardUser(sender)}
                  ringClass="hover:ring-2 hover:ring-[var(--butter)] transition"
                />
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setProfileCardUser(sender)}
                    className={`text-sm font-semibold hover:underline ${getFontClass(
                      sender.usernameFont
                    )} ${isMine ? 'text-[var(--wash-blue)]' : 'text-[var(--text-primary)]'}`}
                  >
                    {sender.displayName || sender.username}
                  </button>
                  <VerifiedBadge isVerified={sender.isVerified} />
                  <span className="text-[10px] text-[var(--text-secondary)] ml-1">{timeStr}</span>
                </div>

                {isHiddenAfterView ? (
                  <button
                    onClick={() => handleViewMessage(msg)}
                    className="mt-1 flex items-center gap-2 rounded-xl border border-[var(--butter)]/40 bg-[var(--bg-card)] px-3.5 py-2 text-xs font-medium text-[var(--butter)] hover:bg-[var(--bg-elevated)] transition"
                  >
                    <Eye className="h-4 w-4" /> Tap to view disappearing{' '}
                    {msg.type === 'snap' ? 'snap' : 'message'}
                  </button>
                ) : (
                  <div className="mt-0.5 text-sm text-[var(--text-primary)]">
                    {msg.mediaUrl && (
                      msg.mediaType === 'audio' || msg.type === 'voice' || /\.(webm|ogg|mp3|wav)$/i.test(msg.mediaUrl) ? (
                        <div className="my-1.5 flex items-center gap-2">
                          <audio
                            src={resolveMediaUrl(msg.mediaUrl)}
                            controls
                            className="h-9 max-w-[260px]"
                          />
                        </div>
                      ) : msg.mediaType === 'video' || /\.(mp4|mov)$/i.test(msg.mediaUrl) ? (
                        <div className="my-1.5 space-y-1.5">
                          <video
                            src={resolveMediaUrl(msg.mediaUrl)}
                            controls
                            onClick={() =>
                              setMediaPreview({
                                url: resolveMediaUrl(msg.mediaUrl),
                                type: 'video',
                                id: msg.id,
                              })
                            }
                            className="rounded-xl max-h-64 border border-[var(--line-card)] bg-black cursor-pointer"
                          />
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                onOpenMedia?.({
                                  url: resolveMediaUrl(msg.mediaUrl),
                                  type: 'video',
                                  id: msg.id,
                                  title: sender.displayName || sender.username,
                                })
                              }
                              className="inline-flex items-center gap-1 rounded-lg bg-[var(--bg-elevated)] border border-[var(--line-card)] px-2.5 py-1 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--wash-blue)] transition"
                            >
                              Open Full Page
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                downloadMediaToDevice(
                                  resolveMediaUrl(msg.mediaUrl),
                                  `chapsta-video-${msg.id}.mp4`
                                )
                              }
                              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--butter)] text-[var(--butter-text)] px-2.5 py-1 text-xs font-semibold hover:brightness-105 transition"
                            >
                              <Download className="h-3.5 w-3.5" /> Save Video
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="my-1.5 space-y-1.5">
                          <img
                            src={resolveMediaUrl(msg.mediaUrl)}
                            alt="Snap"
                            onClick={() =>
                              onOpenMedia?.({
                                url: resolveMediaUrl(msg.mediaUrl),
                                type: 'image',
                                id: msg.id,
                                title: sender.displayName || sender.username,
                              })
                            }
                            className="rounded-xl max-h-64 object-cover border border-[var(--line-card)] cursor-pointer hover:opacity-95 transition"
                          />
                          <div>
                            <button
                              type="button"
                              onClick={() =>
                                downloadMediaToDevice(
                                  resolveMediaUrl(msg.mediaUrl),
                                  `chapsta-photo-${msg.id}.webp`
                                )
                              }
                              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--bg-elevated)] border border-[var(--line-card)] text-[var(--text-primary)] px-2.5 py-1 text-[11px] font-medium hover:border-[var(--wash-blue)] transition"
                            >
                              <Download className="h-3 w-3" /> Save Photo
                            </button>
                          </div>
                        </div>
                      )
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
                          className="rounded-full bg-[var(--bg-card)] border border-[var(--line-card)] px-2 py-0.5 text-[11px] hover:border-[var(--wash-blue)]"
                        >
                          {emoji} {count > 1 ? count : ''}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <button
                onClick={() => {
                  setShowMoreEmojis(false);
                  setActiveEmojiMsg(activeEmojiMsg === msg.id ? null : msg.id);
                }}
                className="opacity-75 sm:opacity-0 sm:group-hover:opacity-100 rounded-lg bg-[var(--bg-elevated)] border border-[var(--line-card)] p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition shrink-0"
                title="React"
              >
                <Smile className="h-3.5 w-3.5" />
              </button>

              {activeEmojiMsg === msg.id && (
                <>
                  <div
                    onClick={() => {
                      setActiveEmojiMsg(null);
                      setShowMoreEmojis(false);
                    }}
                    className="fixed inset-0 z-20"
                  />
                  <div className="absolute z-30 right-2 top-full mt-1 max-w-[calc(100vw-2rem)] flex flex-col items-end gap-1.5">
                  <div className="flex flex-wrap items-center justify-end gap-1.5 rounded-xl bg-[var(--bg-popup)] border border-[var(--line-popup)] px-2.5 py-1.5 shadow-2xl">
                    {QUICK_REACTIONS.map((emoji) => (
                      <button
                        key={emoji}
                        onClick={() => toggleReaction(msg.id, emoji)}
                        className="hover:scale-125 transition text-sm"
                      >
                        {emoji}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setShowMoreEmojis((v) => !v)}
                      title="More emojis"
                      className="rounded-lg bg-[var(--bg-elevated)] border border-[var(--line-card)] hover:border-[var(--wash-blue)] p-1 text-[var(--wash-blue)] transition"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                    <span className="h-4 w-px bg-[var(--line-card)] mx-0.5" />
                    <button
                      onClick={() => togglePin(msg.id)}
                      title={msg.isPinned ? 'Unpin' : 'Pin message'}
                      className="flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-[var(--butter)] hover:bg-[var(--bg-elevated)]"
                    >
                      <Pin className="h-3 w-3" /> {msg.isPinned ? 'Unpin' : 'Pin'}
                    </button>
                    {isMine && (
                      <button
                        onClick={() => deleteMessage(msg.id)}
                        title="Delete message"
                        className="flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-rose-300 hover:bg-rose-500/20"
                      >
                        <Trash2 className="h-3 w-3" /> Delete
                      </button>
                    )}
                  </div>

                  {showMoreEmojis && (
                    <div className="grid grid-cols-9 gap-1 rounded-xl bg-[var(--bg-popup)] border border-[var(--line-popup)] p-2.5 shadow-2xl max-h-40 overflow-y-auto">
                      {EXTENDED_REACTIONS.map((emoji) => (
                        <button
                          key={emoji}
                          onClick={() => toggleReaction(msg.id, emoji)}
                          className="hover:scale-125 transition text-base p-1"
                        >
                          {emoji}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                </>
              )}
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>

      {isBlocked ? (
        <div className="p-4 border-t border-[var(--line-subtle)] bg-red-950/30 text-center text-xs text-red-300">
          You blocked this user. Unblock them from Chat Options to resume chatting.
        </div>
      ) : (
        <form
          onSubmit={sendText}
          className="px-3 pt-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] sm:px-4 border-t border-[var(--line-subtle)] bg-[var(--bg-rail)]"
        >
          <input
            ref={fileRef}
            type="file"
            accept="image/*,video/*"
            className="hidden"
            onChange={sendMedia}
          />
          {recording ? (
            <div className="h-11 rounded-full bg-rose-500/15 border border-rose-500/35 px-3.5 flex items-center justify-between gap-2 text-xs text-rose-300">
              <div className="flex items-center gap-2 shrink-0">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-400 animate-pulse" />
                <span className="font-mono text-[11px]">
                  0:{String(recordSeconds).padStart(2, '0')}
                </span>
              </div>

              <div className="flex-1 flex items-center justify-center gap-0.5 h-6 max-w-[180px]">
                {waveformBars.map((heightPct, idx) => (
                  <span
                    key={idx}
                    style={{ height: `${heightPct}%` }}
                    className="w-1 rounded-full bg-[var(--butter)] transition-[height] duration-75"
                  />
                ))}
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => stopRecording(false)}
                  className="rounded-full px-2 py-1 hover:bg-rose-500/20 text-[11px]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => stopRecording(true)}
                  className="inline-flex items-center gap-1 rounded-full bg-[var(--butter)] text-[var(--butter-text)] px-3 py-1 font-semibold"
                >
                  <Square className="h-3 w-3" /> Send
                </button>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 rounded-full bg-[var(--bg-elevated)] border border-[var(--line-card)] px-2 py-1">
              <button
                type="button"
                onClick={() => {
                  if (hasPermissionConsent('media_upload')) {
                    fileRef.current?.click();
                  } else {
                    setPendingPerm('media_upload');
                  }
                }}
                className="h-9 w-9 shrink-0 rounded-full bg-[var(--bg-card)] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition"
                title="Send photo or video"
              >
                <Plus className="h-4 w-4" />
              </button>
              <input
                type="text"
                value={text}
                onChange={(e) => {
                  setText(e.target.value);
                  socket?.emit('typing:start', { conversationId: conversation.id });
                }}
                placeholder={`Message @${isGroup ? conversation.groupName : peer?.username || 'chat'}`}
                className="flex-1 min-w-0 h-9 bg-transparent px-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none"
              />
              {text.trim() ? (
                <button
                  type="submit"
                  className="h-9 w-9 shrink-0 rounded-full bg-[var(--butter)] text-[var(--butter-text)] flex items-center justify-center hover:brightness-105 transition"
                  title="Send message"
                >
                  <Send className="h-4 w-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    if (hasPermissionConsent('voice_message')) {
                      startRecording();
                    } else {
                      setPendingPerm('voice_message');
                    }
                  }}
                  className="h-9 w-9 shrink-0 rounded-full flex items-center justify-center text-[var(--wash-blue)] hover:bg-[var(--bg-card)] transition"
                  title="Send voice message"
                >
                  <Mic className="h-4 w-4" />
                </button>
              )}
            </div>
          )}
        </form>
      )}

      {profileCardUser && (
        <UserProfileCard
          targetUser={profileCardUser}
          onClose={() => setProfileCardUser(null)}
          onUpdated={onConversationUpdated}
          onOpenMedia={onOpenMedia}
        />
      )}
      {pendingPerm && (
        <PermissionModal
          permKey={pendingPerm}
          onCancel={() => setPendingPerm(null)}
          onAllow={() => {
            const key = pendingPerm;
            setPendingPerm(null);
            if (key === 'media_upload') fileRef.current?.click();
            if (key === 'voice_message') startRecording();
          }}
        />
      )}
    </div>
  );
}
