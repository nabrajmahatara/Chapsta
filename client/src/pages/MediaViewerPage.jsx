import { ArrowLeft, Download } from 'lucide-react';
import { downloadMediaToDevice } from '../utils/compress';

export default function MediaViewerPage({ media, onBack }) {
  if (!media?.url) return null;

  const isVideo = media.type === 'video';
  const ext = isVideo ? 'mp4' : media.url.startsWith('data:image/gif') ? 'gif' : 'webp';

  return (
    <div className="h-[100dvh] flex flex-col bg-black text-white">
      <header className="h-14 shrink-0 px-4 flex items-center justify-between border-b border-white/10 bg-zinc-950/90">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-zinc-200 hover:bg-white/10 transition"
        >
          <ArrowLeft className="h-4 w-4" /> Back
        </button>

        <span className="text-xs text-zinc-400 truncate max-w-[45%]">
          {media.title || (isVideo ? 'Video' : 'Photo')}
        </span>

        <button
          type="button"
          onClick={() => downloadMediaToDevice(media.url, `chapsta-${media.id || Date.now()}.${ext}`)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--butter)] text-[var(--butter-text)] px-3.5 py-2 text-xs font-semibold hover:brightness-105 transition"
        >
          <Download className="h-4 w-4" /> Download
        </button>
      </header>

      <main className="flex-1 flex items-center justify-center p-4 min-h-0">
        {isVideo ? (
          <video
            src={media.url}
            controls
            autoPlay
            className="max-h-full max-w-full rounded-xl shadow-2xl"
          />
        ) : (
          <img
            src={media.url}
            alt={media.title || 'Photo'}
            className="max-h-full max-w-full object-contain rounded-xl shadow-2xl"
          />
        )}
      </main>
    </div>
  );
}
