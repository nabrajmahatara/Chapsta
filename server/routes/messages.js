import { Router } from 'express';
import Conversation from '../models/Conversation.js';
import Message from '../models/Message.js';
import { protect } from '../middleware/authMiddleware.js';
import { upload } from '../middleware/uploadMiddleware.js';
import { canInteract } from '../utils/followGate.js';

const router = Router();

const MODE_MS = {
  '10s': 10 * 1000,
  '1m': 60 * 1000,
  '24h': 24 * 60 * 60 * 1000,
};

function computeInitialExpiresAt(mode) {
  if (mode === 'after_view') {
    // Safety cap of 24h even if never viewed, vanishes 5s after view
    return new Date(Date.now() + MODE_MS['24h']);
  }
  return new Date(Date.now() + (MODE_MS[mode] || MODE_MS['24h']));
}

function serializeMessage(msg) {
  return {
    id: msg._id.toString(),
    conversationId: msg.conversationId.toString(),
    sender: msg.sender?._id ? msg.sender._id.toString() : msg.sender.toString(),
    type: msg.type,
    content: msg.content,
    mediaUrl: msg.mediaUrl,
    disappearingMode: msg.disappearingMode,
    viewedBy: (msg.viewedBy || []).map((v) => ({
      userId: v.userId.toString(),
      viewedAt: v.viewedAt,
    })),
    reactions: (msg.reactions || []).map((r) => ({
      userId: r.userId.toString(),
      emoji: r.emoji,
    })),
    expiresAt: msg.expiresAt,
    createdAt: msg.createdAt,
  };
}

function serializeConversation(conv, selfId) {
  const sid = selfId.toString();
  return {
    id: conv._id.toString(),
    isGroup: Boolean(conv.isGroup),
    groupName: conv.groupName || '',
    admins: (conv.admins || []).map((a) => a.toString()),
    theme: conv.theme || 'default',
    isMuted: (conv.mutedBy || []).some((id) => id.toString() === sid),
    isArchived: (conv.archivedBy || []).some((id) => id.toString() === sid),
    disappearingMode: conv.disappearingMode,
    lastMessageAt: conv.lastMessageAt,
    participants: conv.participants.map((p) => (p.toSafeJSON ? p.toSafeJSON() : p)),
  };
}

router.get('/conversations', protect, async (req, res) => {
  try {
    const convs = await Conversation.find({ participants: req.user._id })
      .populate(
        'participants',
        'username displayName avatarUrl coverUrl coverText usernameFont isVerified role bio isOnline lastSeen'
      )
      .sort({ lastMessageAt: -1 });

    res.json({
      conversations: convs.map((c) => serializeConversation(c, req.user._id)),
    });
  } catch {
    res.status(500).json({ error: 'Failed to load conversations' });
  }
});

router.post('/conversations', protect, async (req, res) => {
  try {
    const { peerId } = req.body;
    if (!peerId) {
      return res.status(400).json({ error: 'peerId is required' });
    }

    const allowed = await canInteract(req.user._id, peerId);
    if (!allowed) {
      return res.status(403).json({
        error: 'Follow request must be confirmed (and not blocked) before chatting',
      });
    }

    let conv = await Conversation.findOne({
      isGroup: { $ne: true },
      participants: { $all: [req.user._id, peerId], $size: 2 },
    }).populate(
      'participants',
      'username displayName avatarUrl coverUrl coverText usernameFont isVerified role isOnline lastSeen'
    );

    if (!conv) {
      conv = await Conversation.create({
        participants: [req.user._id, peerId],
      });
      await conv.populate(
        'participants',
        'username displayName avatarUrl coverUrl coverText usernameFont isVerified role bio isOnline lastSeen'
      );
    }

    res.json({ conversation: serializeConversation(conv, req.user._id) });
  } catch {
    res.status(500).json({ error: 'Failed to open conversation' });
  }
});

router.post('/groups', protect, async (req, res) => {
  try {
    const { groupName, participantIds = [] } = req.body;
    if (!groupName || !groupName.trim()) {
      return res.status(400).json({ error: 'Group name is required' });
    }
    const uniqueIds = Array.from(
      new Set([req.user._id.toString(), ...participantIds.map((id) => id.toString())])
    );
    if (uniqueIds.length < 2) {
      return res.status(400).json({ error: 'Select at least 1 other confirmed connection' });
    }

    for (const pid of uniqueIds) {
      if (pid !== req.user._id.toString() && !(await canInteract(req.user._id, pid))) {
        return res.status(403).json({ error: 'All group members must be confirmed connections' });
      }
    }

    const conv = await Conversation.create({
      isGroup: true,
      groupName: groupName.trim(),
      participants: uniqueIds,
      admins: [req.user._id],
    });
    await conv.populate(
      'participants',
      'username displayName avatarUrl coverUrl coverText usernameFont isVerified role isOnline lastSeen'
    );

    res.status(201).json({ conversation: serializeConversation(conv, req.user._id) });
  } catch {
    res.status(500).json({ error: 'Failed to create group chat' });
  }
});

router.patch('/conversations/:id/theme', protect, async (req, res) => {
  try {
    const { theme } = req.body;
    if (!['default', 'love', 'cyber', 'sunset', 'matrix', 'pastel'].includes(theme)) {
      return res.status(400).json({ error: 'Invalid chat theme' });
    }
    const conv = await Conversation.findOneAndUpdate(
      { _id: req.params.id, participants: req.user._id },
      { theme },
      { new: true }
    );
    if (!conv) return res.status(404).json({ error: 'Conversation not found' });

    const io = req.app.get('io');
    if (io) {
      io.to(`conv:${conv._id.toString()}`).emit('conversation:theme', {
        conversationId: conv._id.toString(),
        theme,
      });
    }
    res.json({ theme: conv.theme });
  } catch {
    res.status(500).json({ error: 'Failed to update chat theme' });
  }
});

router.patch('/conversations/:id/mute', protect, async (req, res) => {
  try {
    const conv = await Conversation.findOne({ _id: req.params.id, participants: req.user._id });
    if (!conv) return res.status(404).json({ error: 'Conversation not found' });

    const sid = req.user._id.toString();
    const idx = conv.mutedBy.findIndex((id) => id.toString() === sid);
    if (idx >= 0) conv.mutedBy.splice(idx, 1);
    else conv.mutedBy.push(req.user._id);
    await conv.save();

    res.json({ isMuted: idx < 0 });
  } catch {
    res.status(500).json({ error: 'Failed to toggle mute' });
  }
});

router.patch('/conversations/:id/archive', protect, async (req, res) => {
  try {
    const conv = await Conversation.findOne({ _id: req.params.id, participants: req.user._id });
    if (!conv) return res.status(404).json({ error: 'Conversation not found' });

    const sid = req.user._id.toString();
    const idx = conv.archivedBy.findIndex((id) => id.toString() === sid);
    if (idx >= 0) conv.archivedBy.splice(idx, 1);
    else conv.archivedBy.push(req.user._id);
    await conv.save();

    res.json({ isArchived: idx < 0 });
  } catch {
    res.status(500).json({ error: 'Failed to toggle archive' });
  }
});

router.patch('/conversations/:id/mode', protect, async (req, res) => {
  try {
    const { disappearingMode } = req.body;
    if (!['after_view', '10s', '1m', '24h'].includes(disappearingMode)) {
      return res.status(400).json({ error: 'Invalid disappearing mode' });
    }

    const conv = await Conversation.findOneAndUpdate(
      { _id: req.params.id, participants: req.user._id },
      { disappearingMode },
      { new: true }
    );
    if (!conv) {
      return res.status(404).json({ error: 'Conversation not found' });
    }

    const io = req.app.get('io');
    if (io) {
      io.to(`conv:${conv._id.toString()}`).emit('conversation:mode', {
        conversationId: conv._id.toString(),
        disappearingMode,
      });
    }

    res.json({ disappearingMode: conv.disappearingMode });
  } catch {
    res.status(500).json({ error: 'Failed to update disappearing mode' });
  }
});

router.get('/:conversationId', protect, async (req, res) => {
  try {
    const conv = await Conversation.findOne({
      _id: req.params.conversationId,
      participants: req.user._id,
    });
    if (!conv) {
      return res.status(404).json({ error: 'Conversation not found' });
    }

    const now = new Date();
    const messages = await Message.find({
      conversationId: conv._id,
      $or: [{ expiresAt: null }, { expiresAt: { $gt: now } }],
    }).sort({ createdAt: 1 });

    res.json({
      messages: messages.map(serializeMessage),
      disappearingMode: conv.disappearingMode,
    });
  } catch {
    res.status(500).json({ error: 'Failed to load messages' });
  }
});

router.post('/:conversationId', protect, upload.single('media'), async (req, res) => {
  try {
    const conv = await Conversation.findOne({
      _id: req.params.conversationId,
      participants: req.user._id,
    });
    if (!conv) {
      return res.status(404).json({ error: 'Conversation not found' });
    }

    if (!conv.isGroup) {
      const peerId = conv.participants.find((p) => p.toString() !== req.user._id.toString());
      if (peerId && !(await canInteract(req.user._id, peerId))) {
        return res.status(403).json({ error: 'Follow confirmation required to send messages' });
      }
    }

    const mode = req.body.disappearingMode || conv.disappearingMode;
    const type = req.file ? 'snap' : 'text';
    const content = (req.body.content || '').trim();
    const mediaUrl = req.file ? `/uploads/${req.file.filename}` : '';

    if (!content && !mediaUrl) {
      return res.status(400).json({ error: 'Message content or media is required' });
    }

    const msg = await Message.create({
      conversationId: conv._id,
      sender: req.user._id,
      type,
      content,
      mediaUrl,
      disappearingMode: mode,
      expiresAt: computeInitialExpiresAt(mode),
    });

    conv.lastMessageAt = new Date();
    await conv.save();

    const payload = serializeMessage(msg);
    const io = req.app.get('io');
    if (io) {
      io.to(`conv:${conv._id.toString()}`).emit('message:new', payload);
      for (const participantId of conv.participants) {
        io.to(`user:${participantId.toString()}`).emit('message:notify', payload);
      }
    }

    res.status(201).json({ message: payload });
  } catch {
    res.status(500).json({ error: 'Failed to send message' });
  }
});

router.post('/:messageId/view', protect, async (req, res) => {
  try {
    const msg = await Message.findById(req.params.messageId);
    if (!msg) {
      return res.status(404).json({ error: 'Message already expired' });
    }

    const selfId = req.user._id.toString();
    const alreadyViewed = msg.viewedBy.some((v) => v.userId.toString() === selfId);
    if (!alreadyViewed) {
      msg.viewedBy.push({ userId: req.user._id, viewedAt: new Date() });
    }

    const io = req.app.get('io');
    const convRoom = `conv:${msg.conversationId.toString()}`;

    if (msg.disappearingMode === 'after_view' && msg.sender.toString() !== selfId) {
      const ttlMs = req.body.immediate ? 0 : 4000;
      msg.expiresAt = new Date(Date.now() + ttlMs);
      await msg.save();

      if (ttlMs === 0) {
        await msg.deleteOne();
        if (io) {
          io.to(convRoom).emit('message:expired', { messageId: msg._id.toString() });
        }
        return res.json({ expired: true, messageId: msg._id.toString() });
      }

      setTimeout(async () => {
        await Message.deleteOne({ _id: msg._id }).catch(() => {});
        if (io) {
          io.to(convRoom).emit('message:expired', { messageId: msg._id.toString() });
        }
      }, ttlMs);
    } else {
      await msg.save();
    }

    const payload = serializeMessage(msg);
    if (io) {
      io.to(convRoom).emit('message:updated', payload);
    }

    res.json({ message: payload });
  } catch {
    res.status(500).json({ error: 'Failed to mark message viewed' });
  }
});

router.post('/:messageId/react', protect, async (req, res) => {
  try {
    const { emoji } = req.body;
    if (!emoji) {
      return res.status(400).json({ error: 'Emoji is required' });
    }

    const msg = await Message.findById(req.params.messageId);
    if (!msg) {
      return res.status(404).json({ error: 'Message not found or expired' });
    }

    const selfId = req.user._id.toString();
    const idx = msg.reactions.findIndex(
      (r) => r.userId.toString() === selfId && r.emoji === emoji
    );

    if (idx >= 0) {
      msg.reactions.splice(idx, 1);
    } else {
      msg.reactions.push({ userId: req.user._id, emoji });
    }

    await msg.save();
    const payload = serializeMessage(msg);

    const io = req.app.get('io');
    if (io) {
      io.to(`conv:${msg.conversationId.toString()}`).emit('message:updated', payload);
    }

    res.json({ message: payload });
  } catch {
    res.status(500).json({ error: 'Failed to react to message' });
  }
});

export default router;
