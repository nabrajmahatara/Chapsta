import { useEffect, useRef, useState } from 'react';
import { Camera, Image as ImageIcon, RefreshCw, Send, Square, Video, X } from 'lucide-react';
import { compressImageBeforeUpload } from '../utils/compress';

/**
 * In-app Snapchat-style Camera Modal for Stories:
 * - Preserves selected camera (`user` vs `environment`) across captures & retakes (never reverts)
 * - Captures front-camera photos in the exact orientation shown on screen (no mirror flip)
 * - Supports Photo Snap, Video Snap, and Upload from Gallery
 */
export default function SnapCameraModal({ onPost, onClose }) {
  const [facingMode, setFacingMode] = useState('environment'); // 'environment' | 'user'
  const [captureMode, setCaptureMode] = useState('photo'); // 'photo' | 'video'
  const [cameraError, setCameraError] = useState('');
  const [preview, setPreview] = useState(null); // { file, url, type: 'image' | 'video' }
  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [caption, setCaption] = useState('');
  const [posting, setPosting] = useState(false);

  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const recorderRef = useRef(null);
  const chunksRef = useRef([]);
  const timerRef = useRef(null);
  const galleryRef = useRef(null);

  function stopStream() {
    clearInterval(timerRef.current);
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  }

  async function startCamera(nextFacing = facingMode) {
    stopStream();
    setCameraError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: nextFacing }, width: { ideal: 1280 }, height: { ideal: 1920 } },
        audio: captureMode === 'video',
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }
    } catch {
      setCameraError('Camera access unavailable here. You can still pick a photo or video from Gallery.');
    }
  }

  useEffect(() => {
    if (!preview) {
      startCamera(facingMode);
    }
    return () => stopStream();
  }, [facingMode, captureMode, preview]);

  useEffect(() => {
    return () => {
      if (preview?.url) URL.revokeObjectURL(preview.url);
    };
  }, [preview]);

  function toggleCamera() {
    setFacingMode((prev) => (prev === 'environment' ? 'user' : 'environment'));
  }

  async function takePhoto() {
    const vid = videoRef.current;
    if (!vid || !vid.videoWidth) return;

    const canvas = document.createElement('canvas');
    canvas.width = vid.videoWidth;
    canvas.height = vid.videoHeight;
    const ctx = canvas.getContext('2d');

    // Keep exact orientation shown on screen (mirror front camera so it never flips/reverts)
    if (facingMode === 'user') {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(vid, 0, 0, canvas.width, canvas.height);

    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/webp', 0.86));
    if (!blob) return;

    const file = new File([blob], `snap-${Date.now()}.webp`, { type: 'image/webp' });
    stopStream();
    setPreview({ file, url: URL.createObjectURL(file), type: 'image' });
  }

  function startVideoRecord() {
    if (!streamRef.current || typeof MediaRecorder === 'undefined') return;
    chunksRef.current = [];
    const mime = ['video/webm;codecs=vp8', 'video/webm', 'video/mp4'].find((m) =>
      MediaRecorder.isTypeSupported(m)
    );
    const recorder = new MediaRecorder(streamRef.current, mime ? { mimeType: mime } : undefined);
    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
    };
    recorder.onstop = () => {
      const type = (mime || 'video/webm').split(';')[0];
      const ext = type === 'video/mp4' ? '.mp4' : '.webm';
      const blob = new Blob(chunksRef.current, { type });
      const file = new File([blob], `snap-${Date.now()}${ext}`, { type });
      setRecording(false);
      clearInterval(timerRef.current);
      stopStream();
      setPreview({ file, url: URL.createObjectURL(file), type: 'video' });
    };

    recorderRef.current = recorder;
    recorder.start(250);
    setRecording(true);
    setRecordSeconds(0);
    timerRef.current = setInterval(() => {
      setRecordSeconds((s) => {
        if (s + 1 >= 15) {
          recorder.stop();
          return 15;
        }
        return s + 1;
      });
    }, 1000);
  }

  function stopVideoRecord() {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
  }

  async function handleGalleryPick(e) {
    const raw = e.target.files?.[0];
    e.target.value = '';
    if (!raw) return;
    const isVid = raw.type.startsWith('video/');
    const file = isVid ? raw : await compressImageBeforeUpload(raw, { maxWidth: 1440, quality: 0.82 });
    stopStream();
    setPreview({
      file,
      url: URL.createObjectURL(file),
      type: isVid ? 'video' : 'image',
    });
  }

  async function handleSubmit() {
    if (!preview?.file) return;
    setPosting(true);
    try {
      await onPost(preview.file, caption);
      onClose();
    } catch (err) {
      alert(err.message || 'Failed to post snap');
    } finally {
      setPosting(false);
    }
  }

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[65] flex items-center justify-center bg-black/90 backdrop-blur-sm p-2 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-md h-[88dvh] max-h-[760px] rounded-2xl border border-[var(--line-popup)] bg-[#070b14] text-white overflow-hidden shadow-2xl flex flex-col"
      >
        {/* Top bar */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-white/10 bg-black/40 z-10">
          <div className="flex items-center gap-2">
            <Camera className="h-4 w-4 text-[var(--butter)]" />
            <span className="text-xs font-semibold">
              {preview ? 'Preview Snap' : `Snap Camera (${facingMode === 'user' ? 'Front' : 'Back'})`}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            {!preview && !recording && (
              <button
                type="button"
                onClick={toggleCamera}
                className="rounded-lg bg-white/10 hover:bg-white/20 px-2.5 py-1.5 text-[11px] font-medium flex items-center gap-1 transition"
                title="Switch Front / Back Camera"
              >
                <RefreshCw className="h-3.5 w-3.5" /> Flip
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 bg-white/10 hover:bg-white/20 transition"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Camera / Preview Canvas */}
        <div className="relative flex-1 bg-black flex items-center justify-center overflow-hidden">
          {preview ? (
            preview.type === 'video' ? (
              <video
                src={preview.url}
                autoPlay
                loop
                muted
                playsInline
                controls
                className="w-full h-full object-contain"
              />
            ) : (
              <img src={preview.url} alt="Snap preview" className="w-full h-full object-contain" />
            )
          ) : cameraError ? (
            <div className="p-6 text-center space-y-3">
              <p className="text-xs text-slate-300 leading-relaxed">{cameraError}</p>
              <button
                type="button"
                onClick={() => galleryRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--butter)] text-[var(--butter-text)] px-4 py-2.5 text-xs font-bold"
              >
                <ImageIcon className="h-4 w-4" /> Choose from Gallery
              </button>
            </div>
          ) : (
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className={`w-full h-full object-cover ${facingMode === 'user' ? 'scale-x-[-1]' : ''}`}
            />
          )}

          {recording && (
            <div className="absolute top-3 left-1/2 -translate-x-1/2 rounded-full bg-rose-600/90 px-3 py-1 text-xs font-mono flex items-center gap-1.5 shadow">
              <span className="h-2 w-2 rounded-full bg-white animate-pulse" />
              0:{String(recordSeconds).padStart(2, '0')} / 0:15
            </div>
          )}
        </div>

        {/* Bottom Controls */}
        <input
          ref={galleryRef}
          type="file"
          accept="image/*,video/*"
          className="hidden"
          onChange={handleGalleryPick}
        />

        {preview ? (
          <div className="p-3.5 border-t border-white/10 bg-black/70 space-y-2.5">
            <input
              type="text"
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              maxLength={140}
              placeholder="Add a caption..."
              className="w-full h-10 rounded-xl bg-white/10 border border-white/15 px-3 text-xs text-white placeholder:text-slate-400 focus:outline-none focus:border-[var(--wash-blue)]"
            />
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={posting}
                onClick={() => {
                  // Retake keeps the exact same facingMode!
                  setPreview(null);
                  setCaption('');
                }}
                className="flex-1 h-10 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-medium"
              >
                Retake
              </button>
              <button
                type="button"
                disabled={posting}
                onClick={handleSubmit}
                className="flex-1 h-10 rounded-xl bg-[var(--butter)] text-[var(--butter-text)] text-xs font-bold flex items-center justify-center gap-1.5 hover:brightness-105 disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" />
                {posting ? 'Posting...' : 'Post Snap'}
              </button>
            </div>
          </div>
        ) : (
          <div className="p-4 border-t border-white/10 bg-black/70 flex items-center justify-between gap-3">
            <button
              type="button"
              disabled={recording}
              onClick={() => galleryRef.current?.click()}
              className="h-11 px-3 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-medium flex items-center gap-1.5 disabled:opacity-40"
            >
              <ImageIcon className="h-4 w-4 text-[var(--wash-blue)]" /> Gallery
            </button>

            {captureMode === 'photo' ? (
              <button
                type="button"
                disabled={Boolean(cameraError)}
                onClick={takePhoto}
                className="h-14 w-14 rounded-full border-4 border-[var(--butter)] bg-white/90 hover:scale-105 active:scale-95 transition disabled:opacity-40"
                title="Take Photo"
              />
            ) : recording ? (
              <button
                type="button"
                onClick={stopVideoRecord}
                className="h-14 w-14 rounded-full border-4 border-rose-400 bg-rose-600 flex items-center justify-center hover:scale-105 active:scale-95 transition"
                title="Stop Recording"
              >
                <Square className="h-5 w-5 text-white fill-white" />
              </button>
            ) : (
              <button
                type="button"
                disabled={Boolean(cameraError)}
                onClick={startVideoRecord}
                className="h-14 w-14 rounded-full border-4 border-rose-400 bg-rose-500/80 flex items-center justify-center hover:scale-105 active:scale-95 transition disabled:opacity-40"
                title="Record Video Snap"
              >
                <Video className="h-5 w-5 text-white" />
              </button>
            )}

            <button
              type="button"
              disabled={recording}
              onClick={() => setCaptureMode((m) => (m === 'photo' ? 'video' : 'photo'))}
              className="h-11 px-3 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-medium flex items-center gap-1.5 disabled:opacity-40"
            >
              {captureMode === 'photo' ? (
                <>
                  <Video className="h-4 w-4 text-rose-400" /> Video
                </>
              ) : (
                <>
                  <Camera className="h-4 w-4 text-[var(--butter)]" /> Photo
                </>
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
