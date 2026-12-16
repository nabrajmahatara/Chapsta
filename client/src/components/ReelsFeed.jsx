import { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Clapperboard,
  ExternalLink,
  Heart,
  Plus,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { apiFetch } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { VerifiedBadge, getFontClass } from '../utils/themes';
import DecoratedAvatar from './DecoratedAvatar';

export default function ReelsFeed() {
  const { user } = useAuth();
  const { socket } = useSocket();
  const [reels, setReels] = useState([]);
  const [activeIdx, setActiveIdx] = useState(0);
  const [muted, setMuted] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [urlInput, setUrlInput] = useState('');
  const [titleInput, setTitleInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const containerRef = useRef(null);
  const cardRefs = useRef([]);

  async function loadReels() {
    try {
      const data = await apiFetch('/reels');
      setReels(data.reels || []);
    } catch {
      // ignore
    }
  }

  useEffect(() => {
    loadReels();
  }, []);

  useEffect(() => {
    if (!socket) return;
    const onNew = (reel) => {
      setReels((prev) => (prev.some((r) => r.id === reel.id) ? prev : [reel, ...prev]));
    };
    const onLike = ({ reelId, likes }) => {
      setReels((prev) => prev.map((r) => (r.id === reelId ? { ...r, likes } : r)));
    };
    const onDelete = ({ reelId }) => {
      setReels((prev) => prev.filter((r) => r.id !== reelId));
    };
    socket.on('reel:new', onNew);
    socket.on('reel:like', onLike);
    socket.on('reel:delete', onDelete);
    return () => {
      socket.off('reel:new', onNew);
      socket.off('reel:like', onLike);
      socket.off('reel:delete', onDelete);
    };
  }, [socket]);

  useEffect(() => {
    const root = containerRef.current;
    if (!root || reels.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const idx = Number(entry.target.getAttribute('data-idx'));
            if (!Number.isNaN(idx)) setActiveIdx(idx);
          }
        }
      },
      { root, threshold: 0.65 }
    );

    cardRefs.current.forEach((el) => el && observer.observe(el));
    return () => observer.disconnect();
  }, [reels.length]);

  function scrollToIdx(nextIdx) {
    const clamped = Math.max(0, Math.min(reels.length - 1, nextIdx));
    const el = cardRefs.current[clamped];
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  async function handleAddReel(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const data = await apiFetch('/reels', {
        method: 'POST',
        body: JSON.stringify({ url: urlInput, title: titleInput }),
      });
      setReels((prev) => (prev.some((r) => r.id === data.reel.id) ? prev : [data.reel, ...prev]));
      setUrlInput('');
      setTitleInput('');
      setShowAdd(false);
      setTimeout(() => scrollToIdx(0), 60);
    } catch (err) {
      setError(err.message || 'Invalid YouTube link');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleLike(reel) {
    if (reel.isStarter) return;
    try {
      const data = await apiFetch(`/reels/${reel.id}/like`, { method: 'POST' });
      setReels((prev) => prev.map((r) => (r.id === reel.id ? { ...r, likes: data.likes } : r)));
    } catch {
      // ignore
    }
  }

  async function handleDelete(reel) {
    if (reel.isStarter) return;
    try {
      await apiFetch(`/reels/${reel.id}`, { method: 'DELETE' });
      setReels((prev) => prev.filter((r) => r.id !== reel.id));
    } catch {
      // ignore
    }
  }

  return (
    <div className="relative h-full w-full bg-[var(--bg-canvas)] flex flex-col overflow-hidden">
      {/* Top Reels Header */}
      <div className="min-h-[calc(3.25rem+env(safe-area-inset-top))] pt-[env(safe-area-inset-top)] shrink-0 px-4 border-b border-[var(--line-subtle)] bg-[var(--bg-rail)] flex items-center justify-between gap-2 z-10">
        <div className="flex items-center gap-2">
          <Clapperboard className="h-4 w-4 text-[var(--butter)]" />
          <span className="text-sm font-semibold">YouTube Reels</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            className="h-8 px-2.5 rounded-lg border border-[var(--line-card)] bg-[var(--bg-card)] text-xs text-[var(--text-primary)] flex items-center gap-1.5 hover:bg-[var(--bg-elevated)] transition"
          >
            {muted ? <VolumeX className="h-3.5 w-3.5 text-[var(--text-secondary)]" /> : <Volume2 className="h-3.5 w-3.5 text-[var(--wash-blue)]" />}
            <span className="hidden sm:inline">{muted ? 'Muted' : 'Sound On'}</span>
          </button>
          <button
            type="button"
            onClick={() => setShowAdd(true)}
            className="h-8 px-3 rounded-lg bg-[var(--butter)] text-[var(--butter-text)] text-xs font-bold flex items-center gap-1 hover:brightness-105 transition"
          >
            <Plus className="h-3.5 w-3.5" /> Add Reel
          </button>
        </div>
      </div>

      {/* Vertical Snap-Scrolling Reels Viewport */}
      <div
        ref={containerRef}
        className="flex-1 min-h-0 overflow-y-auto snap-y snap-mandatory scroll-smooth"
      >
        {reels.map((reel, idx) => {
          const isActive = idx === activeIdx;
          const liked = (reel.likes || []).includes(user.id);
          const canDelete = !reel.isStarter && (reel.author?.id === user.id || user.role === 'admin');
          const embedSrc = isActive
            ? `https://www.youtube-nocookie.com/embed/${reel.youtubeId}?autoplay=1&mute=${muted ? 1 : 0}&loop=1&playlist=${reel.youtubeId}&playsinline=1&rel=0&modestbranding=1`
            : `https://www.youtube-nocookie.com/embed/${reel.youtubeId}?playsinline=1&rel=0&modestbranding=1`;

          return (
            <section
              key={reel.id}
              data-idx={idx}
              ref={(el) => {
                cardRefs.current[idx] = el;
              }}
              className="relative h-full w-full snap-start flex items-center justify-center p-2 sm:p-4"
            >
              <div className="relative h-full w-full max-w-[420px] rounded-2xl overflow-hidden border border-[var(--line-card)] bg-black shadow-2xl flex items-center justify-center">
                <iframe
                  src={embedSrc}
                  title={reel.title || 'YouTube Reel'}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  allowFullScreen
                  className="w-full h-full border-0"
                />

                {/* Bottom Author + Title Overlay */}
                <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent p-4 pr-16">
                  <div className="flex items-center gap-2 mb-1">
                    <DecoratedAvatar user={reel.author} sizeClass="h-8 w-8" textClass="text-xs" />
                    <span className={`text-xs font-semibold text-white truncate ${getFontClass(reel.author?.usernameFont)}`}>
                      @{reel.author?.username || 'chapsta'}
                    </span>
                    <VerifiedBadge isVerified={reel.author?.isVerified} />
                  </div>
                  <p className="text-xs text-slate-200 line-clamp-2">{reel.title}</p>
                </div>

                {/* Right Action Rail */}
                <div className="absolute right-2.5 bottom-4 flex flex-col items-center gap-3 z-10">
                  {!reel.isStarter && (
                    <button
                      type="button"
                      onClick={() => handleLike(reel)}
                      className="flex flex-col items-center gap-0.5 text-white"
                      title="Like Reel"
                    >
                      <span
                        className={`h-10 w-10 rounded-full flex items-center justify-center backdrop-blur-md border transition ${
                          liked
                            ? 'bg-rose-500/30 border-rose-400 text-rose-400'
                            : 'bg-black/55 border-white/15 hover:bg-black/75'
                        }`}
                      >
                        <Heart className={`h-4 w-4 ${liked ? 'fill-rose-400' : ''}`} />
                      </span>
                      <span className="text-[10px] font-semibold">{reel.likes?.length || 0}</span>
                    </button>
                  )}

                  <a
                    href={reel.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="h-10 w-10 rounded-full bg-black/55 border border-white/15 backdrop-blur-md flex items-center justify-center text-white hover:bg-black/75 transition"
                    title="Open on YouTube"
                  >
                    <ExternalLink className="h-4 w-4" />
                  </a>

                  {canDelete && (
                    <button
                      type="button"
                      onClick={() => handleDelete(reel)}
                      className="h-10 w-10 rounded-full bg-black/55 border border-white/15 backdrop-blur-md flex items-center justify-center text-rose-300 hover:bg-rose-500/30 transition"
                      title="Delete Reel"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}

                  <div className="hidden sm:flex flex-col gap-1 pt-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => scrollToIdx(idx - 1)}
                      className="h-8 w-8 rounded-full bg-black/55 border border-white/15 flex items-center justify-center text-white disabled:opacity-30"
                      title="Previous Reel"
                    >
                      <ChevronUp className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === reels.length - 1}
                      onClick={() => scrollToIdx(idx + 1)}
                      className="h-8 w-8 rounded-full bg-black/55 border border-white/15 flex items-center justify-center text-white disabled:opacity-30"
                      title="Next Reel"
                    >
                      <ChevronDown className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            </section>
          );
        })}
      </div>

      {/* Add YouTube Reel Modal */}
      {showAdd && (
        <div
          onClick={() => setShowAdd(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl border border-[var(--line-popup)] bg-[var(--bg-popup)] text-[var(--text-primary)] p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold flex items-center gap-2">
                <Clapperboard className="h-4 w-4 text-[var(--butter)]" /> Share YouTube Reel
              </h3>
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                className="rounded-lg p-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleAddReel} className="space-y-3">
              <div>
                <label className="text-[11px] text-[var(--text-secondary)] block mb-1">
                  YouTube Shorts / Video Link
                </label>
                <input
                  type="url"
                  required
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  placeholder="https://youtube.com/shorts/..."
                  className="w-full h-10 rounded-xl bg-[var(--bg-elevated)] border border-[var(--line-card)] px-3 text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--wash-blue)]"
                />
              </div>

              <div>
                <label className="text-[11px] text-[var(--text-secondary)] block mb-1">
                  Caption / Title (optional)
                </label>
                <input
                  type="text"
                  maxLength={140}
                  value={titleInput}
                  onChange={(e) => setTitleInput(e.target.value)}
                  placeholder="Check out this reel..."
                  className="w-full h-10 rounded-xl bg-[var(--bg-elevated)] border border-[var(--line-card)] px-3 text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--wash-blue)]"
                />
              </div>

              {error && <p className="text-xs text-rose-400">{error}</p>}

              <button
                type="submit"
                disabled={submitting}
                className="w-full h-10 rounded-xl bg-[var(--butter)] text-[var(--butter-text)] text-xs font-bold hover:brightness-105 disabled:opacity-50"
              >
                {submitting ? 'Sharing...' : 'Post to Reels'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
