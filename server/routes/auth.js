import { Router } from 'express';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import { protect, signToken } from '../middleware/authMiddleware.js';

const router = Router();
const MAX_RESET_RESENDS = 5;
const RESET_WINDOW_MS = 24 * 60 * 60 * 1000;
const RESET_TOKEN_TTL_MS = 15 * 60 * 1000;

router.post('/register', async (req, res) => {
  try {
    const { username, email, password, displayName } = req.body;
    if (!username || !email || !password) {
      return res.status(400).json({ error: 'Username, email, and password are required' });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters' });
    }

    const normalizedUsername = username.trim().toLowerCase();
    const normalizedEmail = email.trim().toLowerCase();

    const existing = await User.findOne({
      $or: [{ username: normalizedUsername }, { email: normalizedEmail }],
    });
    if (existing) {
      return res.status(409).json({ error: 'Username or email is already taken' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({
      username: normalizedUsername,
      email: normalizedEmail,
      passwordHash,
      displayName: (displayName || username).trim(),
      role: 'user',
      isVerified: false,
    });

    const token = signToken(user._id);
    res.status(201).json({ token, user: user.toSafeJSON() });
  } catch (err) {
    if (err.name === 'ValidationError') {
      return res.status(400).json({ error: err.message });
    }
    res.status(500).json({ error: 'Registration failed' });
  }
});

router.post('/login', async (req, res) => {
  try {
    const { identifier, password } = req.body;
    if (!identifier || !password) {
      return res.status(400).json({ error: 'Username/email and password are required' });
    }

    const key = identifier.trim().toLowerCase();
    const user = await User.findOne({
      $or: [{ username: key }, { email: key }],
    });
    if (!user) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    user.lastSeen = new Date();
    await user.save();

    const token = signToken(user._id);
    res.json({ token, user: user.toSafeJSON() });
  } catch {
    res.status(500).json({ error: 'Login failed' });
  }
});

router.get('/me', protect, (req, res) => {
  res.json({ user: req.user.toSafeJSON() });
});

router.post('/forgot-password', async (req, res) => {
  try {
    const { identifier } = req.body;
    if (!identifier) {
      return res.status(400).json({ error: 'Username or email is required' });
    }

    const key = identifier.trim().toLowerCase();
    const user = await User.findOne({ $or: [{ username: key }, { email: key }] });
    if (!user) {
      return res.status(404).json({ error: 'No account found with that username or email' });
    }

    const now = Date.now();
    const windowExpired =
      !user.resetResendWindowStart ||
      now - new Date(user.resetResendWindowStart).getTime() > RESET_WINDOW_MS;

    if (windowExpired) {
      user.resetResendCount = 0;
      user.resetResendWindowStart = new Date(now);
    }

    if (user.resetResendCount >= MAX_RESET_RESENDS) {
      return res.status(429).json({
        error: 'Resend limit reached (max 5 times). Please try again later.',
        remainingAttempts: 0,
      });
    }

    const rawToken = crypto.randomBytes(16).toString('hex');
    user.resetTokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    user.resetTokenExpiresAt = new Date(now + RESET_TOKEN_TTL_MS);
    user.resetResendCount += 1;
    await user.save();

    const remainingAttempts = MAX_RESET_RESENDS - user.resetResendCount;
    console.log(`[Chapsta Password Reset] @${user.username} token: ${rawToken}`);

    res.json({
      ok: true,
      message: 'Password reset link generated.',
      remainingAttempts,
      resendCount: user.resetResendCount,
      ...(process.env.NODE_ENV !== 'production' ? { devResetToken: rawToken } : {}),
    });
  } catch {
    res.status(500).json({ error: 'Failed to generate reset link' });
  }
});

router.post('/reset-password', async (req, res) => {
  try {
    const { token, newPassword } = req.body;
    if (!token || !newPassword) {
      return res.status(400).json({ error: 'Reset token and new password are required' });
    }
    if (newPassword.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters' });
    }

    const tokenHash = crypto.createHash('sha256').update(token.trim()).digest('hex');
    const user = await User.findOne({
      resetTokenHash: tokenHash,
      resetTokenExpiresAt: { $gt: new Date() },
    });

    if (!user) {
      return res.status(400).json({ error: 'Invalid or expired reset link/token' });
    }

    user.passwordHash = await bcrypt.hash(newPassword, 10);
    user.resetTokenHash = '';
    user.resetTokenExpiresAt = null;
    user.resetResendCount = 0;
    user.resetResendWindowStart = null;
    await user.save();

    res.json({ ok: true, message: 'Password updated! You can now sign in.' });
  } catch {
    res.status(500).json({ error: 'Failed to reset password' });
  }
});

export default router;
