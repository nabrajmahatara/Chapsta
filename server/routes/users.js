import { Router } from 'express';
import User from '../models/User.js';
import Follow from '../models/Follow.js';
import { protect } from '../middleware/authMiddleware.js';
import { upload } from '../middleware/uploadMiddleware.js';
import { getAcceptedConnectionIds } from '../utils/followGate.js';
import { compressCoverToDataUri, compressImageToDataUri } from '../utils/compressMedia.js';

const router = Router();

router.get('/search', protect, async (req, res) => {
  try {
    const q = (req.query.q || '').trim();
    // Privacy: require at least 2 characters and prefix-match only (never dump all users)
    if (q.length < 2) {
      return res.json({ users: [] });
    }

    const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const prefixRegex = new RegExp(`^${escaped}`, 'i');
    const filter = {
      _id: { $ne: req.user._id },
      $or: [{ username: prefixRegex }, { displayName: prefixRegex }],
    };

    const users = await User.find(filter).limit(10).sort({ username: 1 });
    const userIds = users.map((u) => u._id);
    const follows = await Follow.find({
      $or: [
        { follower: req.user._id, following: { $in: userIds } },
        { follower: { $in: userIds }, following: req.user._id },
      ],
    }).lean();

    const enriched = users.map((u) => {
      const uid = u._id.toString();
      const outgoing = follows.find(
        (f) => f.follower.toString() === req.user._id.toString() && f.following.toString() === uid
      );
      const incoming = follows.find(
        (f) => f.follower.toString() === uid && f.following.toString() === req.user._id.toString()
      );

      let followStatus = 'none';
      let followId = null;
      if (outgoing?.status === 'accepted' || incoming?.status === 'accepted') {
        followStatus = 'accepted';
        followId = (outgoing || incoming)._id.toString();
      } else if (outgoing?.status === 'pending') {
        followStatus = 'pending';
        followId = outgoing._id.toString();
      } else if (incoming?.status === 'pending') {
        followStatus = 'incoming_pending';
        followId = incoming._id.toString();
      }

      const safe = u.toSafeJSON();
      // Hide online/email presence for non-connected users
      if (followStatus !== 'accepted') {
        delete safe.email;
        safe.isOnline = false;
      }

      return { ...safe, followStatus, followId };
    });

    res.json({ users: enriched });
  } catch {
    res.status(500).json({ error: 'Search failed' });
  }
});

router.patch(
  '/me',
  protect,
  upload.fields([
    { name: 'avatar', maxCount: 1 },
    { name: 'cover', maxCount: 1 },
  ]),
  async (req, res) => {
    try {
      const {
        displayName,
        bio,
        isPrivate,
        hideFollowLists,
        coverText,
        usernameFont,
        appTheme,
        avatarDecoration,
        profileEffect,
      } = req.body;
      if (displayName !== undefined) req.user.displayName = displayName.trim();
      if (bio !== undefined) req.user.bio = bio.trim();
      if (coverText !== undefined) req.user.coverText = coverText.trim();
      if (usernameFont !== undefined) req.user.usernameFont = usernameFont;
      if (appTheme !== undefined) req.user.appTheme = appTheme;
      if (avatarDecoration !== undefined) req.user.avatarDecoration = avatarDecoration;
      if (profileEffect !== undefined) req.user.profileEffect = profileEffect;
      if (isPrivate !== undefined) {
        req.user.isPrivate = isPrivate === true || isPrivate === 'true';
      }
      if (hideFollowLists !== undefined) {
        req.user.hideFollowLists = hideFollowLists === true || hideFollowLists === 'true';
      }
      if (req.files?.avatar?.[0]) {
        req.user.avatarUrl = await compressImageToDataUri(req.files.avatar[0], {
          maxWidth: 640,
          quality: 82,
        });
      }
      if (req.files?.cover?.[0]) {
        req.user.coverUrl = await compressCoverToDataUri(req.files.cover[0], {
          maxWidth: 1440,
          quality: 82,
          maxVideoBytes: 4 * 1024 * 1024,
        });
      }

      await req.user.save();
      const safeUser = req.user.toSafeJSON();

      const io = req.app.get('io');
      if (io) {
        const connectionIds = await getAcceptedConnectionIds(req.user._id);
        const targets = new Set([req.user._id.toString(), ...connectionIds]);
        for (const cid of targets) {
          io.to(`user:${cid}`).emit('user:updated', safeUser);
        }
      }

      res.json({ user: safeUser });
    } catch (err) {
      res.status(400).json({ error: err.message || 'Profile update failed' });
    }
  }
);

router.post('/:userId/block', protect, async (req, res) => {
  try {
    const targetId = req.params.userId;
    if (targetId === req.user._id.toString()) {
      return res.status(400).json({ error: 'You cannot block yourself' });
    }
    if (!req.user.blockedUsers.some((id) => id.toString() === targetId)) {
      req.user.blockedUsers.push(targetId);
      await req.user.save();
    }
    res.json({ blockedUsers: req.user.blockedUsers.map((id) => id.toString()) });
  } catch {
    res.status(500).json({ error: 'Failed to block user' });
  }
});

router.delete('/:userId/block', protect, async (req, res) => {
  try {
    const targetId = req.params.userId;
    req.user.blockedUsers = req.user.blockedUsers.filter((id) => id.toString() !== targetId);
    await req.user.save();
    res.json({ blockedUsers: req.user.blockedUsers.map((id) => id.toString()) });
  } catch {
    res.status(500).json({ error: 'Failed to unblock user' });
  }
});

router.get('/:username', protect, async (req, res) => {
  try {
    const user = await User.findOne({ username: req.params.username.toLowerCase() });
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    res.json({ user: user.toSafeJSON() });
  } catch {
    res.status(500).json({ error: 'Failed to load profile' });
  }
});

export default router;
