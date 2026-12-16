import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Crop, RotateCcw, Scissors, X, ZoomIn } from 'lucide-react';
import { compressVideoCoverBeforeUpload } from '../utils/compress';

/**
 * Interactive Touch + Mouse Cropper for Avatar (1:1 circle) and Cover (8:3 banner),
 * supporting both Photos (JPG/PNG/WebP/GIF) and TikTok/MP4/MOV/WebM Videos.
 */
export default function MediaCropModal({ file, mode = 'avatar', onConfirm, onCancel }) {
  const isVideo = Boolean(file?.type?.startsWith('video/'));
  const isGif = file?.type === 'image/gif';

  const objectUrl = useMemo(() => (file ? URL.createObjectURL(file) : ''), [file]);
  useEffect(() => () => objectUrl && URL.revokeObjectURL(objectUrl), [objectUrl]);

  const frameW = mode === 'avatar' ? 240 : 320;
  const frameH = mode === 'avatar' ? 240 : 120;

  const [mediaSize, setMediaSize] = useState({ w: 0, h: 0 });
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [duration, setDuration] = useState(0);
  const [startTimeSec, setStartTimeSec] = useState(0);
  const [processing, setProcessing] = useState(false);

  const imgRef = useRef(null);
  const videoRef = useRef(null);
  const dragRef = useRef({ active: false, startX: 0, startY: 0, origX: 0, origY: 0 });

  const baseScale = useMemo(() => {
    if (!mediaSize.w || !mediaSize.h) return 1;
    return Math.max(frameW / mediaSize.w, frameH / mediaSize.h);
  }, [mediaSize, frameW, frameH]);

  const dispW = mediaSize.w * baseScale * zoom;
  const dispH = mediaSize.h * baseScale * zoom;

  function clampOffset(nx, ny, nextZoom = zoom) {
    const w = mediaSize.w * baseScale * nextZoom;
    const h = mediaSize.h * baseScale * nextZoom;
    const maxX = Math.max(0, (w - frameW) / 2);
    const maxY = Math.max(0, (h - frameH) / 2);
    return {
      x: Math.max(-maxX, Math.min(maxX, nx)),
      y: Math.max(-maxY, Math.min(maxY, ny)),
    };
  }

  function handlePointerDown(e) {
    e.preventDefault();
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      origX: offset.x,
      origY: offset.y,
    };
  }

  function handlePointerMove(e) {
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    setOffset(clampOffset(dragRef.current.origX + dx, dragRef.current.origY + dy));
  }

  function handlePointerUp() {
    dragRef.current.active = false;
  }

  function getNormalizedCrop() {
    if (!dispW || !dispH) return { x: 0, y: 0, w: 1, h: 1 };
    const left = (dispW - frameW) / 2 - offset.x;
    const top = (dispH - frameH) / 2 - offset.y;
    return {
      x: Math.max(0, Math.min(1, left / dispW)),
      y: Math.max(0, Math.min(1, top / dispH)),
      w: Math.max(0.01, Math.min(1, frameW / dispW)),
      h: Math.max(0.01, Math.min(1, frameH / dispH)),
    };
  }

  async function handleApply() {
    if (!file) return;
    setProcessing(true);
    try {
      const cropRect = getNormalizedCrop();

      if (isVideo) {
        const croppedVideo = await compressVideoCoverBeforeUpload(file, {
          maxWidth: 720,
          maxDurationSec: 12,
          videoBitsPerSecond: 450_000,
          cropRect,
          startTimeSec,
        });
        onConfirm(croppedVideo);
        return;
      }

      const img = imgRef.current;
      if (!img) {
        onConfirm(file);
        return;
      }

      const targetW = mode === 'avatar' ? 640 : 1440;
      const targetH = mode === 'avatar' ? 640 : 540;
      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');

      const sx = cropRect.x * mediaSize.w;
      const sy = cropRect.y * mediaSize.h;
      const sw = cropRect.w * mediaSize.w;
      const sh = cropRect.h * mediaSize.h;

      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, targetW, targetH);
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/webp', 0.84));
      if (blob) {
        const outName = file.name.replace(/\.[^.]+$/, '') + '.webp';
        onConfirm(new File([blob], outName, { type: 'image/webp' }));
      } else {
        onConfirm(file);
      }
    } finally {
      setProcessing(false);
    }
  }

  return (
    <div
      onClick={onCancel}
      className="fixed inset-0 z-[65] flex items-center justify-center bg-black/80 backdrop-blur-sm p-3 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl border border-[var(--line-popup)] bg-[var(--bg-popup)] text-[var(--text-primary)] shadow-2xl overflow-hidden flex flex-col"
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--line-card)]">
          <div className="flex items-center gap-2">
            <Crop className="h-4 w-4 text-[var(--butter)]" />
            <h3 className="text-sm font-semibold">
              {mode === 'avatar' ? 'Crop Profile Picture' : 'Crop & Trim Cover Banner'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-4 space-y-4">
          <p className="text-[11px] text-[var(--text-secondary)] text-center">
            Drag to reposition · Pinch/slide to zoom {isVideo ? '· Pick clip start (max 12s)' : ''}
          </p>

          {/* Interactive Crop Viewport */}
          <div className="flex items-center justify-center bg-[var(--bg-canvas)] rounded-xl border border-[var(--line-card)] py-5 overflow-hidden select-none">
            <div
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              onPointerLeave={handlePointerUp}
              style={{ width: frameW, height: frameH }}
              className="relative touch-none cursor-grab active:cursor-grabbing flex items-center justify-center"
            >
              {mediaSize.w > 0 && (
                <div
                  style={{
                    width: dispW,
                    height: dispH,
                    transform: `translate(${offset.x}px, ${offset.y}px)`,
                  }}
                  className="shrink-0 pointer-events-none"
                >
                  {isVideo ? (
                    <video
                      ref={videoRef}
                      src={objectUrl}
                      autoPlay
                      loop
                      muted
                      playsInline
                      className="w-full h-full object-fill"
                    />
                  ) : (
                    <img
                      ref={imgRef}
                      src={objectUrl}
                      alt="Crop preview"
                      className="w-full h-full object-fill"
                    />
                  )}
                </div>
              )}

              {/* Hidden loader for initial dimensions */}
              {mediaSize.w === 0 &&
                (isVideo ? (
                  <video
                    src={objectUrl}
                    muted
                    playsInline
                    onLoadedMetadata={(e) => {
                      const v = e.currentTarget;
                      setMediaSize({ w: v.videoWidth || 720, h: v.videoHeight || 405 });
                      setDuration(v.duration || 0);
                    }}
                    className="hidden"
                  />
                ) : (
                  <img
                    src={objectUrl}
                    alt=""
                    onLoad={(e) => {
                      const im = e.currentTarget;
                      setMediaSize({ w: im.naturalWidth || 640, h: im.naturalHeight || 640 });
                    }}
                    className="hidden"
                  />
                ))}

              {/* Crop Mask Guide */}
              <div
                className={`pointer-events-none absolute inset-0 ${
                  mode === 'avatar'
                    ? 'rounded-full ring-2 ring-[var(--butter)] shadow-[0_0_0_9999px_rgba(0,0,0,0.62)]'
                    : 'rounded-xl ring-2 ring-[var(--wash-blue)] shadow-[0_0_0_9999px_rgba(0,0,0,0.62)]'
                }`}
              />
            </div>
          </div>

          {/* Zoom Slider */}
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px] text-[var(--text-secondary)]">
              <span className="flex items-center gap-1">
                <ZoomIn className="h-3.5 w-3.5 text-[var(--wash-blue)]" /> Zoom
              </span>
              <span className="font-mono">{zoom.toFixed(2)}×</span>
            </div>
            <input
              type="range"
              min={1}
              max={3}
              step={0.02}
              value={zoom}
              onChange={(e) => {
                const nz = Number(e.target.value);
                setZoom(nz);
                setOffset((prev) => clampOffset(prev.x, prev.y, nz));
              }}
              className="w-full accent-[var(--wash-blue)]"
            />
          </div>

          {/* Video Trim Start Slider */}
          {isVideo && duration > 1 && (
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px] text-[var(--text-secondary)]">
                <span className="flex items-center gap-1">
                  <Scissors className="h-3.5 w-3.5 text-[var(--butter)]" /> Clip Start
                </span>
                <span className="font-mono">
                  {startTimeSec.toFixed(1)}s / {duration.toFixed(1)}s
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={Math.max(0, duration - 1)}
                step={0.2}
                value={startTimeSec}
                onChange={(e) => {
                  const t = Number(e.target.value);
                  setStartTimeSec(t);
                  if (videoRef.current) videoRef.current.currentTime = t;
                }}
                className="w-full accent-[var(--butter)]"
              />
            </div>
          )}

          {isGif && (
            <p className="text-[11px] text-amber-300 bg-amber-500/10 border border-amber-500/25 rounded-lg px-3 py-2">
              Tip: Applying crop exports a static WebP frame. Click &ldquo;Use Original&rdquo; to keep GIF animation.
            </p>
          )}

          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              disabled={processing}
              onClick={() => {
                setZoom(1);
                setOffset({ x: 0, y: 0 });
                setStartTimeSec(0);
              }}
              className="h-10 px-3 rounded-xl border border-[var(--line-card)] bg-[var(--bg-elevated)] text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center gap-1"
              title="Reset"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              disabled={processing}
              onClick={() => onConfirm(file)}
              className="flex-1 h-10 rounded-xl border border-[var(--line-card)] bg-[var(--bg-elevated)] text-xs font-medium text-[var(--text-primary)] hover:brightness-110 disabled:opacity-50"
            >
              Use Original
            </button>
            <button
              type="button"
              disabled={processing}
              onClick={handleApply}
              className="flex-1 h-10 rounded-xl bg-[var(--butter)] text-[var(--butter-text)] text-xs font-bold flex items-center justify-center gap-1.5 hover:brightness-105 disabled:opacity-50"
            >
              <Check className="h-4 w-4" />
              {processing ? (isVideo ? 'Compressing...' : 'Cropping...') : 'Apply Crop'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
