import { Router } from 'express';
import Reel from '../models/Reel.js';
import { protect } from '../middleware/authMiddleware.js';

const router = Router();

const STARTER_REELS = [
  {
    id: 'starter-1',
    youtubeId: 'aqz-KE-bpKQ',
    url: 'https://www.youtube.com/shorts/aqz-KE-bpKQ',
    title: 'Big Buck Bunny — Animation Clip',
    isStarter: true,
    author: { username: 'chapsta', displayName: 'Chapsta Reels', isVerified: true, avatarDecoration: 'cyber_ring' },
    likes: [],
  },
  {
    id: 'starter-2',
    youtubeId: 'jNQXAC9IVRw',
    url: 'https://www.youtube.com/watch?v=jNQXAC9IVRw',
    title: 'Me at the zoo — Classic Short',
    isStarter: true,
    author: { username: 'chapsta', displayName: 'Chapsta Reels', isVerified: true, avatarDecoration: 'butter_glow' },
    likes: [],
  },
  {
    id: 'starter-3',
    youtubeId: 'LXb3EKWsInQ',
    url: 'https://www.youtube.com/watch?v=LXb3EKWsInQ',
    title: 'Costa Rica in 4K — Nature Vibes',
    isStarter: true,
    author: { username: 'chapsta', displayName: 'Chapsta Reels', isVerified: true, avatarDecoration: 'aurora_wave' },
    likes: [],
  },
];

export function extractYouTubeId(raw = '') {
  const input = String(raw).trim();
  if (/^[a-zA-Z0-9_-]{11}$/.test(input)) return input;
  try {
    const u = new URL(input);
    const host = u.hostname.replace(/^www\./, '');
    if (host === 'youtu.be') {
      const seg = u.pathname.split('/').filter(Boolean)[0];
      return seg && /^[a-zA-Z0-9_-]{11}$/.test(seg) ? seg : null;
    }
    if (host.endsWith('youtube.com') || host.endsWith('youtube-nocookie.com')) {
      if (u.searchParams.get('v') && /^[a-zA-Z0-9_-]{11}$/.test(u.searchParams.get('v'))) {
        return u.searchParams.get('v');
      }
      const parts = u.pathname.split('/').filter(Boolean);
      const idx = parts.findIndex((p) => ['shorts', 'embed', 'live', 'v'].includes(p));
      if (idx >= 0 && parts[idx + 1] && /^[a-zA-Z0-9_-]{11}$/.test(parts[idx + 1])) {
        return parts[idx + 1];
      }
    }
  } catch {
    return null;
  }
  return null;
}

function serializeReel(reel) {
  return {
    id: reel._id.toString(),
    youtubeId: reel.youtubeId,
    url: reel.url,
    title: reel.title,
    author: reel.author?.toSafeJSON ? reel.author.toSafeJSON() : reel.author,
    likes: (reel.likes || []).map((id) => id.toString()),
    createdAt: reel.createdAt,
  };
}

router.get('/', protect, async (_req, res) => {
  try {
    const docs = await Reel.find({})
      .populate('author', 'username displayName avatarUrl isVerified avatarDecoration usernameFont')
      .sort({ createdAt: -1 })
      .limit(50);

    const community = docs.map(serializeReel);
    res.json({ reels: [...community, ...STARTER_REELS] });
  } catch {
    res.status(500).json({ error: 'Failed to load YouTube Reels' });
  }
});

router.post('/', protect, async (req, res) => {
  try {
    const { url, title } = req.body;
    const youtubeId = extractYouTubeId(url);
    if (!youtubeId) {
      return res.status(400).json({ error: 'Please paste a valid YouTube Shorts or YouTube video link' });
    }

    const reel = await Reel.create({
      author: req.user._id,
      youtubeId,
      url: `https://www.youtube.com/shorts/${youtubeId}`,
      title: (title || '').trim() || 'YouTube Reel',
    });
    await reel.populate('author', 'username displayName avatarUrl isVerified avatarDecoration usernameFont');

    const payload = serializeReel(reel);
    const io = req.app.get('io');
    if (io) {
      io.emit('reel:new', payload);
    }

    res.status(201).json({ reel: payload });
  } catch {
    res.status(500).json({ error: 'Failed to share YouTube Reel' });
  }
});

router.post('/:reelId/like', protect, async (req, res) => {
  try {
    const reel = await Reel.findById(req.params.reelId);
    if (!reel) return res.status(404).json({ error: 'Reel not found' });

    const uid = req.user._id.toString();
    const idx = reel.likes.findIndex((id) => id.toString() === uid);
    if (idx >= 0) {
      reel.likes.splice(idx, 1);
    } else {
      reel.likes.push(req.user._id);
    }
    await reel.save();

    const likes = reel.likes.map((id) => id.toString());
    const io = req.app.get('io');
    if (io) {
      io.emit('reel:like', { reelId: reel._id.toString(), likes });
    }

    res.json({ likes });
  } catch {
    res.status(500).json({ error: 'Failed to like reel' });
  }
});

router.delete('/:reelId', protect, async (req, res) => {
  try {
    const reel = await Reel.findById(req.params.reelId);
    if (!reel) return res.status(404).json({ error: 'Reel not found' });
    if (reel.author.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Not allowed' });
    }
    await reel.deleteOne();
    const io = req.app.get('io');
    if (io) {
      io.emit('reel:delete', { reelId: req.params.reelId });
    }
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Failed to delete reel' });
  }
});

export default router;
