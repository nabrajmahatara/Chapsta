import fs from 'fs/promises';
import path from 'path';
import sharp from 'sharp';

/**
 * Compresses an uploaded image file on disk using sharp (targeting >=60% size reduction
 * on typical photos/PNGs/GIFs while preserving aspect ratio and animation for GIFs).
 * Returns the updated public `/uploads/...` URL.
 */
export async function compressImageFile(file, { maxWidth = 1440, quality = 82 } = {}) {
  if (!file || !file.mimetype?.startsWith('image/')) {
    return file ? `/uploads/${file.filename}` : '';
  }

  const inputPath = file.path;
  const isGif = file.mimetype === 'image/gif';

  try {
    const inputBuf = await fs.readFile(inputPath);
    let outputBuf;
    let outExt = isGif ? '.gif' : '.webp';

    if (isGif) {
      outputBuf = await sharp(inputBuf, { animated: true })
        .resize({ width: Math.min(maxWidth, 900), withoutEnlargement: true })
        .gif({ colours: 128, effort: 7, dither: 0.8 })
        .toBuffer();
    } else {
      outputBuf = await sharp(inputBuf)
        .rotate()
        .resize({ width: maxWidth, withoutEnlargement: true })
        .webp({ quality, smartSubsample: true, effort: 6 })
        .toBuffer();
    }

    // Only swap if we actually reduced size (prevents 1x1 test fixtures from growing)
    if (outputBuf.length < inputBuf.length) {
      const baseName = path.basename(file.filename, path.extname(file.filename));
      const newFilename = `${baseName}${outExt}`;
      const newPath = path.join(path.dirname(inputPath), newFilename);
      await fs.writeFile(newPath, outputBuf);
      if (newPath !== inputPath) {
        await fs.unlink(inputPath).catch(() => {});
      }
      return `/uploads/${newFilename}`;
    }

    return `/uploads/${file.filename}`;
  } catch {
    return `/uploads/${file.filename}`;
  }
}

/**
 * Compresses an uploaded image file and returns a permanent Data URI
 * (data:image/webp;base64,... or data:image/gif;base64,...) for MongoDB storage,
 * removing the temporary disk file so it never breaks on Render redeploys.
 */
export async function compressImageToDataUri(file, { maxWidth = 1440, quality = 82 } = {}) {
  if (!file) return '';
  const inputPath = file.path;
  const isGif = file.mimetype === 'image/gif';

  try {
    const inputBuf = await fs.readFile(inputPath);
    let outputBuf;
    let outMime = isGif ? 'image/gif' : 'image/webp';

    if (isGif) {
      outputBuf = await sharp(inputBuf, { animated: true })
        .resize({ width: Math.min(maxWidth, 900), withoutEnlargement: true })
        .gif({ colours: 128, effort: 7, dither: 0.8 })
        .toBuffer();
    } else {
      outputBuf = await sharp(inputBuf)
        .rotate()
        .resize({ width: maxWidth, withoutEnlargement: true })
        .webp({ quality, smartSubsample: true, effort: 6 })
        .toBuffer();
    }

    const finalBuf = outputBuf.length < inputBuf.length ? outputBuf : inputBuf;
    const finalMime = outputBuf.length < inputBuf.length ? outMime : file.mimetype;
    return `data:${finalMime};base64,${finalBuf.toString('base64')}`;
  } finally {
    await fs.unlink(inputPath).catch(() => {});
  }
}

/**
 * Stores a profile cover (image, animated GIF, or compressed TikTok/MP4/WebM video banner)
 * as a permanent Data URI in MongoDB, enforcing a 4 MB ceiling on video banners.
 */
export async function compressCoverToDataUri(file, opts = {}) {
  if (!file) return '';
  if (file.mimetype?.startsWith('video/')) {
    const inputPath = file.path;
    try {
      const inputBuf = await fs.readFile(inputPath);
      const maxVideoBytes = opts.maxVideoBytes || 4 * 1024 * 1024;
      if (inputBuf.length > maxVideoBytes) {
        throw new Error('Video banner is too large after compression (max 4 MB). Try a shorter clip.');
      }
      return `data:${file.mimetype};base64,${inputBuf.toString('base64')}`;
    } finally {
      await fs.unlink(inputPath).catch(() => {});
    }
  }
  return compressImageToDataUri(file, opts);
}
