import crypto from 'crypto';
import { compactAndCompressText, decompressText } from './textCompact.js';
import { deleteMediaNow, scheduleMediaDeletion } from './mediaCleanup.js';

// RAM-only ephemeral message store: chat messages are NEVER stored in MongoDB.
const messagesByConv = new Map();
const messageIndex = new Map();

const MODE_MS = {
  '10s': 10 * 1000,
  '1m': 60 * 1000,
  '24h': 24 * 60 * 60 * 1000,
};

function removeEphemeralMessage(msgId, io) {
  const entry = messageIndex.get(msgId);
  if (!entry) return;
  clearTimeout(entry.timer);
  messageIndex.delete(msgId);

  const list = messagesByConv.get(entry.conversationId);
  if (list) {
    const next = list.filter((m) => m.id !== msgId);
    if (next.length === 0) messagesByConv.delete(entry.conversationId);
    else messagesByConv.set(entry.conversationId, next);
  }

  if (entry.msg.mediaUrl) {
    deleteMediaNow(entry.msg.mediaUrl);
  }

  if (io) {
    io.to(`conv:${entry.conversationId}`).emit('message:expired', { messageId: msgId });
  }
}

export function serializeEphemeralMessage(msg) {
  return {
    id: msg.id,
    conversationId: msg.conversationId,
    sender: msg.sender,
    type: msg.type,
    content: decompressText(msg.compressedContent),
    mediaUrl: msg.mediaUrl,
    mediaType: msg.mediaType || '',
    disappearingMode: msg.disappearingMode,
    viewedBy: msg.viewedBy,
    reactions: msg.reactions,
    isPinned: Boolean(msg.isPinned),
    expiresAt: msg.expiresAt,
    createdAt: msg.createdAt,
  };
}

export function addEphemeralMessage(
  { conversationId, sender, type, content, mediaUrl, mediaType, disappearingMode },
  io
) {
  const id = crypto.randomUUID();
  const ttlMs =
    disappearingMode === 'after_view'
      ? MODE_MS['24h']
      : MODE_MS[disappearingMode] || MODE_MS['24h'];

  const expiresAt = new Date(Date.now() + ttlMs);
  const msg = {
    id,
    conversationId: conversationId.toString(),
    sender: sender.toString(),
    type,
    compressedContent: compactAndCompressText(content || ''),
    mediaUrl: mediaUrl || '',
    mediaType: mediaType || '',
    disappearingMode,
    viewedBy: [],
    reactions: [],
    isPinned: false,
    expiresAt: expiresAt.toISOString(),
    createdAt: new Date().toISOString(),
  };

  if (mediaUrl) {
    scheduleMediaDeletion(mediaUrl, ttlMs);
  }

  const list = messagesByConv.get(msg.conversationId) || [];
  list.push(msg);
  messagesByConv.set(msg.conversationId, list);

  const timer = setTimeout(() => removeEphemeralMessage(id, io), ttlMs);
  if (timer.unref) timer.unref();
  messageIndex.set(id, { conversationId: msg.conversationId, msg, timer });

  return serializeEphemeralMessage(msg);
}

export function getEphemeralMessages(conversationId) {
  const now = Date.now();
  const list = messagesByConv.get(conversationId.toString()) || [];
  return list
    .filter((m) => new Date(m.expiresAt).getTime() > now)
    .map(serializeEphemeralMessage);
}

export function markEphemeralViewed(messageId, viewerId, { immediate = false }, io) {
  const entry = messageIndex.get(messageId);
  if (!entry) return null;

  const { msg } = entry;
  const vid = viewerId.toString();
  if (!msg.viewedBy.some((v) => v.userId === vid)) {
    msg.viewedBy.push({ userId: vid, viewedAt: new Date().toISOString() });
  }

  if (msg.disappearingMode === 'after_view' && msg.sender !== vid) {
    const ttlMs = immediate ? 0 : 4000;
    if (ttlMs === 0) {
      removeEphemeralMessage(messageId, io);
      return { expired: true, messageId };
    }

    clearTimeout(entry.timer);
    msg.expiresAt = new Date(Date.now() + ttlMs).toISOString();
    entry.timer = setTimeout(() => removeEphemeralMessage(messageId, io), ttlMs);
    if (entry.timer.unref) entry.timer.unref();
  }

  const payload = serializeEphemeralMessage(msg);
  if (io) {
    io.to(`conv:${msg.conversationId}`).emit('message:updated', payload);
  }
  return { message: payload };
}

export function toggleEphemeralReaction(messageId, userId, emoji, io) {
  const entry = messageIndex.get(messageId);
  if (!entry) return null;

  const { msg } = entry;
  const uid = userId.toString();
  const idx = msg.reactions.findIndex((r) => r.userId === uid && r.emoji === emoji);
  if (idx >= 0) msg.reactions.splice(idx, 1);
  else msg.reactions.push({ userId: uid, emoji });

  const payload = serializeEphemeralMessage(msg);
  if (io) {
    io.to(`conv:${msg.conversationId}`).emit('message:updated', payload);
  }
  return payload;
}

export function toggleEphemeralPin(messageId, io) {
  const entry = messageIndex.get(messageId);
  if (!entry) return null;

  entry.msg.isPinned = !entry.msg.isPinned;
  const payload = serializeEphemeralMessage(entry.msg);
  if (io) {
    io.to(`conv:${entry.msg.conversationId}`).emit('message:updated', payload);
  }
  return payload;
}

export function deleteEphemeralMessage(messageId, requesterId, io) {
  const entry = messageIndex.get(messageId);
  if (!entry) return { status: 404 };
  if (entry.msg.sender !== requesterId.toString()) {
    return { status: 403 };
  }
  removeEphemeralMessage(messageId, io);
  return { status: 200, ok: true, messageId };
}
