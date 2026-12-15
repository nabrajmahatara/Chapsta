import { Router } from 'express';
import Follow from '../models/Follow.js';
import User from '../models/User.js';
import { protect } from '../middleware/authMiddleware.js';
import { canInteract, getAcceptedConnectionIds } from '../utils/followGate.js';

const router = Router();

router.get('/stats/:userId', protect, async (req, res) => {
  try {
    const target = await User.findById(req.params.userId);
    if (!target) return res.status(404).json({ error: 'User not found' });

    const [realFollowers, realFollowing] = await Promise.all([
      Follow.countDocuments({ following: target._id, status: 'accepted' }),
      Follow.countDocuments({ follower: target._id, status: 'accepted' }),
    ]);

    res.json({
      followersCount: realFollowers + (target.fakeFollowers || 0),
      followingCount: realFollowing + (target.fakeFollowing || 0),
      hideFollowLists: Boolean(target.hideFollowLists),
    });
  } catch {
    res.status(500).json({ error: 'Failed to load follow stats' });
  }
});

router.get('/list/:userId', protect, async (req, res) => {
  try {
    const target = await User.findById(req.params.userId);
    if (!target) return res.status(404).json({ error: 'User not found' });

    const isSelf = req.user._id.toString() === target._id.toString();
    if (!isSelf && !(await canInteract(req.user._id, target._id))) {
      return res.status(403).json({ error: 'Only confirmed connections can view follow lists' });
    }

    if (!isSelf && target.hideFollowLists) {
      return res.json({ hidden: true, followers: [], following: [] });
    }

    const [followerRows, followingRows] = await Promise.all([
      Follow.find({ following: target._id, status: 'accepted' }).populate(
        'follower',
        'username displayName avatarUrl usernameFont isVerified'
      ),
      Follow.find({ follower: target._id, status: 'accepted' }).populate(
        'following',
        'username displayName avatarUrl usernameFont isVerified'
      ),
    ]);

    res.json({
      hidden: false,
      followers: followerRows.map((r) => (r.follower?.toSafeJSON ? r.follower.toSafeJSON() : r.follower)),
      following: followingRows.map((r) => (r.following?.toSafeJSON ? r.following.toSafeJSON() : r.following)),
    });
  } catch {
    res.status(500).json({ error: 'Failed to load follow lists' });
  }
});

router.get('/requests', protect, async (req, res) => {
  try {
    const requests = await Follow.find({
      following: req.user._id,
      status: 'pending',
    })
      .populate('follower', 'username displayName avatarUrl bio isOnline')
      .sort({ createdAt: -1 });

    res.json({
      requests: requests.map((r) => ({
        id: r._id.toString(),
        follower: r.follower?.toSafeJSON ? r.follower.toSafeJSON() : r.follower,
        createdAt: r.createdAt,
      })),
    });
  } catch {
    res.status(500).json({ error: 'Failed to load follow requests' });
  }
});

router.get('/connections', protect, async (req, res) => {
  try {
    const ids = await getAcceptedConnectionIds(req.user._id);
    const users = await User.find({ _id: { $in: ids } }).sort({ isOnline: -1, username: 1 });
    res.json({ connections: users.map((u) => u.toSafeJSON()) });
  } catch {
    res.status(500).json({ error: 'Failed to load connections' });
  }
});

router.post('/:userId', protect, async (req, res) => {
  try {
    const targetId = req.params.userId;
    if (targetId === req.user._id.toString()) {
      return res.status(400).json({ error: 'You cannot follow yourself' });
    }

    const target = await User.findById(targetId);
    if (!target) {
      return res.status(404).json({ error: 'User not found' });
    }

    const existing = await Follow.findOne({ follower: req.user._id, following: target._id });
    if (existing) {
      return res.json({ follow: existing, status: existing.status });
    }

    const status = target.isPrivate ? 'pending' : 'accepted';
    const follow = await Follow.create({
      follower: req.user._id,
      following: target._id,
      status,
    });

    const io = req.app.get('io');
    if (io) {
      io.to(`user:${target._id.toString()}`).emit('follow:update', {
        type: status === 'pending' ? 'request' : 'accepted',
        user: req.user.toSafeJSON(),
      });
    }

    res.status(201).json({ follow, status });
  } catch {
    res.status(500).json({ error: 'Failed to send follow request' });
  }
});

router.patch('/:followId/accept', protect, async (req, res) => {
  try {
    const follow = await Follow.findOne({
      _id: req.params.followId,
      following: req.user._id,
      status: 'pending',
    });

    if (!follow) {
      return res.status(404).json({ error: 'Follow request not found' });
    }

    follow.status = 'accepted';
    await follow.save();

    const io = req.app.get('io');
    if (io) {
      io.to(`user:${follow.follower.toString()}`).emit('follow:update', {
        type: 'accepted',
        user: req.user.toSafeJSON(),
      });
    }

    res.json({ follow, status: 'accepted' });
  } catch {
    res.status(500).json({ error: 'Failed to accept follow request' });
  }
});

router.delete('/:followId', protect, async (req, res) => {
  try {
    const follow = await Follow.findById(req.params.followId);
    if (!follow) {
      return res.status(404).json({ error: 'Follow record not found' });
    }

    const selfId = req.user._id.toString();
    if (follow.follower.toString() !== selfId && follow.following.toString() !== selfId) {
      return res.status(403).json({ error: 'Not authorized' });
    }

    await follow.deleteOne();
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Failed to remove follow' });
  }
});

export default router;
