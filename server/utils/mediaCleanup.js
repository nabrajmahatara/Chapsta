import fs from 'fs';
import path from 'path';
import { uploadsDir } from '../middleware/uploadMiddleware.js';

const scheduledTimers = new Map();

/**
 * Schedules a local uploaded file (e.g. disappearing snap or 24h story)
 * to be unlinked from disk once its TTL expires.
 */
export function scheduleMediaDeletion(mediaUrl, ttlMs) {
  if (!mediaUrl || !mediaUrl.startsWith('/uploads/')) return;
  const filename = path.basename(mediaUrl);
  const fullPath = path.join(uploadsDir, filename);

  if (scheduledTimers.has(fullPath)) {
    clearTimeout(scheduledTimers.get(fullPath));
  }

  // Clamp setTimeout to max 32-bit signed int (~24.8 days)
  const safeDelay = Math.min(Math.max(ttlMs, 1000), 2147483647);
  const timer = setTimeout(() => {
    fs.unlink(fullPath, () => {});
    scheduledTimers.delete(fullPath);
  }, safeDelay);

  if (timer.unref) timer.unref();
  scheduledTimers.set(fullPath, timer);
}

export function deleteMediaNow(mediaUrl) {
  if (!mediaUrl || !mediaUrl.startsWith('/uploads/')) return;
  const filename = path.basename(mediaUrl);
  const fullPath = path.join(uploadsDir, filename);
  if (scheduledTimers.has(fullPath)) {
    clearTimeout(scheduledTimers.get(fullPath));
    scheduledTimers.delete(fullPath);
  }
  fs.unlink(fullPath, () => {});
}
