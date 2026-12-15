import { Router } from 'express';
import User from '../models/User.js';
import Follow from '../models/Follow.js';
import { protect } from '../middleware/authMiddleware.js';
import { upload } from '../middleware/uploadMiddleware.js';

const router = Router();

router.get('/search', protect, async (req, res) => {
  try {
    const q = (req.query.q || '').trim();
    const filter = { _id: { $ne: req.user._id } };
    if (q) {
      const regex = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ username: regex }, { displayName: regex }];
    }

    const users = await User.find(filter).limit(25).sort({ isOnline: -1, username: 1 });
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

      return { ...u.toSafeJSON(), followStatus, followId };
    });

    res.json({ users: enriched });
  } catch {
    res.status(500).json({ error: 'Search failed' });
  }
});

router.patch('/me', protect, upload.single('avatar'), async (req, res) => {
  try {
    const { displayName, bio, isPrivate } = req.body;
    if (displayName !== undefined) req.user.displayName = displayName.trim();
    if (bio !== undefined) req.user.bio = bio.trim();
    if (isPrivate !== undefined) {
      req.user.isPrivate = isPrivate === true || isPrivate === 'true';
    }
    if (req.file) {
      req.user.avatarUrl = `/uploads/${req.file.filename}`;
    }

    await req.user.save();
    res.json({ user: req.user.toSafeJSON() });
  } catch {
    res.status(500).json({ error: 'Profile update failed' });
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
