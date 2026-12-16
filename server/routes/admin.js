import { Router } from 'express';
import User from '../models/User.js';
import { protect } from '../middleware/authMiddleware.js';

const router = Router();

const VALID_EFFECTS = ['bomb', 'confetti', 'hearts', 'fireworks', 'glitch'];

function requireAdmin(req, res, next) {
  if (req.user?.role !== 'admin') {
    return res.status(403).json({ error: 'Admin access required' });
  }
  next();
}

router.get('/stats', protect, requireAdmin, async (_req, res) => {
  try {
    const [totalUsers, verifiedUsers, onlineUsers] = await Promise.all([
      User.countDocuments({}),
      User.countDocuments({ isVerified: true }),
      User.countDocuments({ isOnline: true }),
    ]);
    res.json({ totalUsers, verifiedUsers, onlineUsers });
  } catch {
    res.status(500).json({ error: 'Failed to load admin stats' });
  }
});

router.get('/users', protect, requireAdmin, async (req, res) => {
  try {
    const q = (req.query.q || '').trim();
    if (q.length < 2) {
      return res.json({ users: [] });
    }
    const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const prefixRegex = new RegExp(`^${escaped}`, 'i');
    const users = await User.find({
      $or: [{ username: prefixRegex }, { displayName: prefixRegex }],
    })
      .limit(10)
      .sort({ createdAt: 1 });
    res.json({ users: users.map((u) => u.toSafeJSON()) });
  } catch {
    res.status(500).json({ error: 'Failed to search users' });
  }
});

router.patch('/users/:userId/verify', protect, requireAdmin, async (req, res) => {
  try {
    const target = await User.findById(req.params.userId);
    if (!target) {
      return res.status(404).json({ error: 'User not found' });
    }

    target.isVerified =
      req.body.isVerified !== undefined ? Boolean(req.body.isVerified) : !target.isVerified;
    await target.save();

    const io = req.app.get('io');
    if (io) {
      io.emit('user:verified', { userId: target._id.toString(), isVerified: target.isVerified });
    }

    res.json({ user: target.toSafeJSON() });
  } catch {
    res.status(500).json({ error: 'Failed to update verification' });
  }
});

router.patch('/users/:userId/counts', protect, requireAdmin, async (req, res) => {
  try {
    const target = await User.findById(req.params.userId);
    if (!target) return res.status(404).json({ error: 'User not found' });

    if (req.body.fakeFollowers !== undefined) {
      target.fakeFollowers = Math.max(0, Number(req.body.fakeFollowers) || 0);
    }
    if (req.body.fakeFollowing !== undefined) {
      target.fakeFollowing = Math.max(0, Number(req.body.fakeFollowing) || 0);
    }
    await target.save();
    res.json({ user: target.toSafeJSON() });
  } catch {
    res.status(500).json({ error: 'Failed to update fake counts' });
  }
});

router.post('/effect', protect, requireAdmin, async (req, res) => {
  try {
    const { targetUserId, effect = 'bomb', message } = req.body;
    if (!VALID_EFFECTS.includes(effect)) {
      return res.status(400).json({ error: 'Invalid effect type' });
    }
    if (!targetUserId) {
      return res.status(400).json({ error: 'targetUserId is required' });
    }

    const payload = {
      effect,
      fromAdmin: req.user.username,
      message:
        message ||
        (effect === 'bomb'
          ? `💣 Admin @${req.user.username} bombed you!`
          : `✨ Admin @${req.user.username} sent ${effect}!`),
      timestamp: new Date().toISOString(),
    };

    const io = req.app.get('io');
    if (io) {
      if (targetUserId === 'all') {
        io.emit('admin:effect', payload);
      } else {
        io.to(`user:${targetUserId}`).emit('admin:effect', payload);
      }
    }

    res.json({ ok: true, payload });
  } catch {
    res.status(500).json({ error: 'Failed to send admin effect' });
  }
});

export default router;
