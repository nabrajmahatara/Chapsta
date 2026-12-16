/**
 * Compresses PNG/JPEG/WebP images on the client via Canvas (~60-90% smaller)
 * while leaving animated GIFs and videos intact for server-side optimization.
 */
export async function compressImageBeforeUpload(file, { maxWidth = 1440, quality = 0.82 } = {}) {
  if (!file || !file.type.startsWith('image/') || file.type === 'image/gif') {
    return file;
  }

  try {
    const bitmap = await createImageBitmap(file);
    const scale = bitmap.width > maxWidth ? maxWidth / bitmap.width : 1;
    const width = Math.round(bitmap.width * scale);
    const height = Math.round(bitmap.height * scale);

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(bitmap, 0, 0, width, height);

    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/webp', quality));
    if (blob && blob.size < file.size) {
      const name = file.name.replace(/\.[^.]+$/, '') + '.webp';
      return new File([blob], name, { type: 'image/webp' });
    }
    return file;
  } catch {
    return file;
  }
}

export function isVideoMediaUrl(url) {
  if (!url || typeof url !== 'string') return false;
  if (url.startsWith('data:video/')) return true;
  return /\.(mp4|webm|mov|m4v)(\?.*)?$/i.test(url);
}

/**
 * Compresses TikTok / MP4 / MOV / WebM video banners on the client before upload
 * (scales to <= 720px wide, caps to 12s, ~450 kbps) so the banner stays ~0.5-1.5 MB.
 */
export async function compressVideoCoverBeforeUpload(
  file,
  {
    maxWidth = 720,
    maxDurationSec = 12,
    videoBitsPerSecond = 450_000,
    cropRect = null, // optional normalized { x, y, w, h } in 0..1
    startTimeSec = 0,
  } = {}
) {
  if (!file || !file.type?.startsWith('video/')) return file;
  if (typeof MediaRecorder === 'undefined') return file;

  const mimeCandidates = [
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8',
    'video/webm',
    'video/mp4',
  ];
  const supportedMime = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m));
  if (!supportedMime) return file;

  const objectUrl = URL.createObjectURL(file);
  try {
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.preload = 'auto';
    video.src = objectUrl;

    await new Promise((resolve, reject) => {
      video.onloadedmetadata = resolve;
      video.onerror = reject;
    });

    const fullW = video.videoWidth || 720;
    const fullH = video.videoHeight || 405;
    const sx = cropRect ? Math.max(0, Math.round(cropRect.x * fullW)) : 0;
    const sy = cropRect ? Math.max(0, Math.round(cropRect.y * fullH)) : 0;
    const sw = cropRect ? Math.max(2, Math.min(fullW - sx, Math.round(cropRect.w * fullW))) : fullW;
    const sh = cropRect ? Math.max(2, Math.min(fullH - sy, Math.round(cropRect.h * fullH))) : fullH;

    const scale = sw > maxWidth ? maxWidth / sw : 1;
    const width = Math.max(2, Math.round((sw * scale) / 2) * 2);
    const height = Math.max(2, Math.round((sh * scale) / 2) * 2);

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx || typeof canvas.captureStream !== 'function') return file;

    const stream = canvas.captureStream(24);
    const recorder = new MediaRecorder(stream, {
      mimeType: supportedMime,
      videoBitsPerSecond,
    });
    const chunks = [];
    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) chunks.push(e.data);
    };

    const done = new Promise((resolve) => {
      recorder.onstop = resolve;
    });

    let rafId = 0;
    const drawFrame = () => {
      if (!video.paused && !video.ended) {
        ctx.drawImage(video, sx, sy, sw, sh, 0, 0, width, height);
        rafId = requestAnimationFrame(drawFrame);
      }
    };

    const safeStart = Math.max(0, Math.min(startTimeSec || 0, Math.max(0, (video.duration || 1) - 0.5)));
    video.currentTime = safeStart;
    await new Promise((resolve) => {
      const onSeeked = () => {
        video.removeEventListener('seeked', onSeeked);
        resolve();
      };
      video.addEventListener('seeked', onSeeked);
      setTimeout(resolve, 350);
    });

    recorder.start(250);
    await video.play();
    drawFrame();

    const remainingSec = Math.max(0.5, (video.duration || maxDurationSec) - safeStart);
    const clipMs = Math.min(remainingSec * 1000, maxDurationSec * 1000);
    await new Promise((resolve) => {
      const timer = setTimeout(resolve, clipMs);
      video.onended = () => {
        clearTimeout(timer);
        resolve();
      };
    });

    cancelAnimationFrame(rafId);
    video.pause();
    if (recorder.state !== 'inactive') recorder.stop();
    await done;

    const baseMime = supportedMime.split(';')[0];
    const blob = new Blob(chunks, { type: baseMime });
    if (blob.size > 0 && (cropRect || blob.size < file.size || file.size > 2 * 1024 * 1024)) {
      const ext = baseMime === 'video/mp4' ? '.mp4' : '.webm';
      const name = file.name.replace(/\.[^.]+$/, '') + ext;
      const outFile = new File([blob], name, { type: baseMime });
      outFile._alreadyCompressed = true;
      return outFile;
    }
    return file;
  } catch {
    return file;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Downloads a video or media file to the user's device before its disappearing timer expires.
 */
export async function downloadMediaToDevice(url, filename = 'chapsta-media') {
  try {
    const res = await fetch(url);
    const blob = await res.blob();
    const objectUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = objectUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(objectUrl);
  } catch {
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    document.body.appendChild(a);
    a.click();
    a.remove();
  }
}
