import { Router } from 'express';
import Story from '../models/Story.js';
import { protect } from '../middleware/authMiddleware.js';
import { upload } from '../middleware/uploadMiddleware.js';
import { canInteract, getAcceptedConnectionIds } from '../utils/followGate.js';
import { compressImageFile } from '../utils/compressMedia.js';
import { deleteMediaNow, scheduleMediaDeletion } from '../utils/mediaCleanup.js';

const router = Router();

function serializeStory(story) {
  return {
    id: story._id.toString(),
    author: story.author?.toSafeJSON ? story.author.toSafeJSON() : story.author,
    mediaUrl: story.mediaUrl,
    mediaType: story.mediaType,
    caption: story.caption,
    viewers: (story.viewers || []).map((v) => v.toString()),
    reactions: (story.reactions || []).map((r) => ({
      userId: r.userId.toString(),
      emoji: r.emoji,
    })),
    expiresAt: story.expiresAt,
    createdAt: story.createdAt,
  };
}

router.get('/feed', protect, async (req, res) => {
  try {
    const connectionIds = await getAcceptedConnectionIds(req.user._id);
    const allowedAuthors = [req.user._id.toString(), ...connectionIds];

    const stories = await Story.find({
      author: { $in: allowedAuthors },
      expiresAt: { $gt: new Date() },
    })
      .populate('author', 'username displayName avatarUrl isOnline')
      .sort({ createdAt: -1 });

    res.json({ stories: stories.map(serializeStory) });
  } catch {
    res.status(500).json({ error: 'Failed to load stories feed' });
  }
});

router.post('/', protect, upload.single('media'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'Media file is required for a story' });
    }

    const mediaType = req.file.mimetype.startsWith('video/') ? 'video' : 'image';
    const mediaUrl =
      mediaType === 'image'
        ? await compressImageFile(req.file, { maxWidth: 1080, quality: 45 })
        : `/uploads/${req.file.filename}`;

    const story = await Story.create({
      author: req.user._id,
      mediaUrl,
      mediaType,
      caption: (req.body.caption || '').trim(),
    });
    scheduleMediaDeletion(story.mediaUrl, 24 * 60 * 60 * 1000);
    await story.populate('author', 'username displayName avatarUrl isOnline');

    const payload = serializeStory(story);
    const io = req.app.get('io');
    if (io) {
      const connectionIds = await getAcceptedConnectionIds(req.user._id);
      for (const cid of connectionIds) {
        io.to(`user:${cid}`).emit('story:new', payload);
      }
    }

    res.status(201).json({ story: payload });
  } catch {
    res.status(500).json({ error: 'Failed to post story' });
  }
});

router.post('/:storyId/view', protect, async (req, res) => {
  try {
    const story = await Story.findOne({
      _id: req.params.storyId,
      expiresAt: { $gt: new Date() },
    });
    if (!story) {
      return res.status(404).json({ error: 'Story expired or not found' });
    }

    if (!(await canInteract(req.user._id, story.author))) {
      return res.status(403).json({ error: 'Follow confirmation required' });
    }

    const selfId = req.user._id.toString();
    if (!story.viewers.some((v) => v.toString() === selfId)) {
      story.viewers.push(req.user._id);
      await story.save();
    }

    res.json({ viewersCount: story.viewers.length });
  } catch {
    res.status(500).json({ error: 'Failed to record story view' });
  }
});

router.post('/:storyId/react', protect, async (req, res) => {
  try {
    const { emoji } = req.body;
    if (!emoji) {
      return res.status(400).json({ error: 'Emoji is required' });
    }

    const story = await Story.findOne({
      _id: req.params.storyId,
      expiresAt: { $gt: new Date() },
    }).populate('author', 'username displayName avatarUrl isOnline');
    if (!story) {
      return res.status(404).json({ error: 'Story expired or not found' });
    }

    if (!(await canInteract(req.user._id, story.author._id))) {
      return res.status(403).json({ error: 'Follow confirmation required' });
    }

    const selfId = req.user._id.toString();
    const idx = story.reactions.findIndex(
      (r) => r.userId.toString() === selfId && r.emoji === emoji
    );
    if (idx >= 0) {
      story.reactions.splice(idx, 1);
    } else {
      story.reactions.push({ userId: req.user._id, emoji });
    }

    await story.save();
    res.json({ story: serializeStory(story) });
  } catch {
    res.status(500).json({ error: 'Failed to react to story' });
  }
});

router.delete('/:storyId', protect, async (req, res) => {
  try {
    const story = await Story.findOneAndDelete({
      _id: req.params.storyId,
      author: req.user._id,
    });
    if (!story) {
      return res.status(404).json({ error: 'Story not found' });
    }
    deleteMediaNow(story.mediaUrl);
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Failed to delete story' });
  }
});

export default router;
