import { Router } from 'express';
import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import { protect, signToken } from '../middleware/authMiddleware.js';

const router = Router();

const VALID_EFFECTS = ['bomb', 'confetti', 'hearts', 'fireworks', 'glitch'];

/**
 * Resets all previous admin accounts and creates a single new Admin account
 * with user-chosen username, email, and password.
 */
router.post('/setup', async (req, res) => {
  try {
    const { username, email, password, displayName } = req.body;
    if (!username || !email || !password) {
      return res.status(400).json({ error: 'Admin username, email, and password are required' });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters' });
    }

    const normalizedUsername = username.trim().toLowerCase();
    const normalizedEmail = email.trim().toLowerCase();

    // Remove all previous admin accounts
    await User.deleteMany({ role: 'admin' });

    // Also ensure no non-admin conflict on the chosen username/email
    const conflict = await User.findOne({
      $or: [{ username: normalizedUsername }, { email: normalizedEmail }],
    });
    if (conflict) {
      return res.status(409).json({ error: 'That username or email is already used by a member' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const admin = await User.create({
      username: normalizedUsername,
      email: normalizedEmail,
      passwordHash,
      displayName: (displayName || username).trim(),
      role: 'admin',
      isVerified: true,
    });

    const token = signToken(admin._id);
    res.status(201).json({ token, user: admin.toSafeJSON() });
  } catch (err) {
    res.status(400).json({ error: err.message || 'Admin setup failed' });
  }
});

function requireAdmin(req, res, next) {
  if (req.user?.role !== 'admin') {
    return res.status(403).json({ error: 'Admin access required' });
  }
  next();
}

router.get('/users', protect, requireAdmin, async (_req, res) => {
  try {
    const users = await User.find({}).sort({ createdAt: 1 });
    res.json({ users: users.map((u) => u.toSafeJSON()) });
  } catch {
    res.status(500).json({ error: 'Failed to load users' });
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
