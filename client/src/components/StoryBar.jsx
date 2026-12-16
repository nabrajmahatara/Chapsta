import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Download, Eye, Plus, X } from 'lucide-react';
import { apiFetch, resolveMediaUrl } from '../api/client';
import { useSocket } from '../context/SocketContext';
import { compressImageBeforeUpload, downloadMediaToDevice } from '../utils/compress';
import { EXTENDED_REACTIONS, QUICK_REACTIONS, VerifiedBadge } from '../utils/themes';
import UserProfileCard from './UserProfileCard';
import SnapCameraModal from './SnapCameraModal';
import DecoratedAvatar from './DecoratedAvatar';

export default function StoryBar({ externalStory, onClearExternalStory, onStoriesChange, onOpenMedia }) {
  const { socket } = useSocket();
  const [stories, setStories] = useState([]);
  const [activeStory, setActiveStory] = useState(null);
  const [showMoreEmojis, setShowMoreEmojis] = useState(false);
  const [showViewers, setShowViewers] = useState(false);
  const [showCamera, setShowCamera] = useState(false);
  const [profileUser, setProfileUser] = useState(null);
  const [uploading, setUploading] = useState(false);
  const longPressRef = useRef(null);
  const didLongPressRef = useRef(false);

  async function loadStories() {
    try {
      const data = await apiFetch('/stories/feed');
      const list = data.stories || [];
      setStories(list);
      onStoriesChange?.(list);
    } catch {
      // ignore
    }
  }

  useEffect(() => {
    loadStories();
    const onVis = () => {
      if (document.visibilityState === 'visible') loadStories();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  useEffect(() => {
    if (externalStory) {
      openStory(externalStory);
      onClearExternalStory?.();
    }
  }, [externalStory]);

  useEffect(() => {
    if (!socket) return;
    const onNewStory = (story) => {
      setStories((prev) => {
        if (prev.some((s) => s.id === story.id)) return prev;
        const next = [story, ...prev];
        onStoriesChange?.(next);
        return next;
      });
    };
    const onStoryView = ({ storyId, viewers }) => {
      if (!viewers) return;
      setStories((prev) => prev.map((s) => (s.id === storyId ? { ...s, viewers } : s)));
      setActiveStory((prev) => (prev && prev.id === storyId ? { ...prev, viewers } : prev));
    };
    const onStoryReact = ({ storyId, reactions }) => {
      if (!reactions) return;
      setStories((prev) => prev.map((s) => (s.id === storyId ? { ...s, reactions } : s)));
      setActiveStory((prev) => (prev && prev.id === storyId ? { ...prev, reactions } : prev));
    };

    socket.on('connect', loadStories);
    socket.on('story:new', onNewStory);
    socket.on('story:view', onStoryView);
    socket.on('story:react', onStoryReact);
    return () => {
      socket.off('connect', loadStories);
      socket.off('story:new', onNewStory);
      socket.off('story:view', onStoryView);
      socket.off('story:react', onStoryReact);
    };
  }, [socket]);

  async function handleSnapPost(file, caption = '') {
    if (!file) return;
    setUploading(true);
    try {
      const compressed = file.type?.startsWith('video/')
        ? file
        : await compressImageBeforeUpload(file, { maxWidth: 1440, quality: 0.82 });
      const fd = new FormData();
      fd.append('media', compressed);
      if (caption.trim()) fd.append('caption', caption.trim());
      const data = await apiFetch('/stories', { method: 'POST', body: fd });
      setStories((prev) => {
        if (prev.some((s) => s.id === data.story.id)) return prev;
        const next = [data.story, ...prev];
        onStoriesChange?.(next);
        return next;
      });
    } finally {
      setUploading(false);
    }
  }

  async function openStory(story) {
    setShowViewers(false);
    setShowMoreEmojis(false);
    setActiveStory(story);
    try {
      const data = await apiFetch(`/stories/${story.id}/view`, { method: 'POST' });
      if (data.viewers) {
        setActiveStory((prev) => (prev && prev.id === story.id ? { ...prev, viewers: data.viewers } : prev));
        setStories((prev) => prev.map((s) => (s.id === story.id ? { ...s, viewers: data.viewers } : s)));
      }
    } catch {
      // ignore
    }
  }

  async function reactStory(emoji) {
    if (!activeStory) return;
    try {
      const data = await apiFetch(`/stories/${activeStory.id}/react`, {
        method: 'POST',
        body: JSON.stringify({ emoji }),
      });
      setActiveStory(data.story);
      setStories((prev) => prev.map((s) => (s.id === data.story.id ? data.story : s)));
    } catch {
      // ignore
    }
  }

  function startLongPress(author) {
    didLongPressRef.current = false;
    clearTimeout(longPressRef.current);
    longPressRef.current = setTimeout(() => {
      didLongPressRef.current = true;
      if (author?.avatarUrl && onOpenMedia) {
        onOpenMedia({
          url: resolveMediaUrl(author.avatarUrl),
          type: 'image',
          id: `avatar-${author.id}`,
          title: `${author.displayName || author.username} — Profile Picture`,
          downloadable: false,
        });
      } else if (author) {
        setProfileUser(author);
      }
    }, 480);
  }

  function cancelLongPress() {
    clearTimeout(longPressRef.current);
  }

  return (
    <div className="h-22 shrink-0 border-b border-[var(--line-subtle)] bg-[var(--bg-rail)] px-5 flex items-center gap-4 overflow-x-auto">
      <button
        onClick={() => setShowCamera(true)}
        disabled={uploading}
        className="shrink-0 flex flex-col items-center gap-1 group"
      >
        <div className="h-12 w-12 rounded-full border border-dashed border-[var(--butter)] bg-[var(--bg-card)] flex items-center justify-center group-hover:bg-[var(--bg-elevated)] transition">
          <Plus className="h-5 w-5 text-[var(--butter)]" />
        </div>
        <span className="text-[11px] text-[var(--text-secondary)]">
          {uploading ? 'Posting...' : 'Add Snap'}
        </span>
      </button>

      {stories.length === 0 && (
        <span className="text-xs text-[var(--text-secondary)] border-l border-[var(--line-subtle)] pl-4">
          24h stories from confirmed connections appear here.
        </span>
      )}

      {stories.map((s) => (
        <button
          key={s.id}
          onPointerDown={() => startLongPress(s.author)}
          onPointerUp={cancelLongPress}
          onPointerLeave={cancelLongPress}
          onPointerCancel={cancelLongPress}
          onContextMenu={(e) => {
            e.preventDefault();
            if (s.author?.avatarUrl && onOpenMedia) {
              onOpenMedia({
                url: resolveMediaUrl(s.author.avatarUrl),
                type: 'image',
                id: `avatar-${s.author.id}`,
                title: `${s.author.displayName || s.author.username} — Profile Picture`,
                downloadable: false,
              });
            } else if (s.author) {
              setProfileUser(s.author);
            }
          }}
          onClick={() => {
            if (didLongPressRef.current) return;
            openStory(s);
          }}
          title="Click for story · Long press for profile"
          className="shrink-0 flex flex-col items-center gap-1 select-none"
        >
          <div className="p-[2px] rounded-full bg-gradient-to-tr from-[var(--wash-blue)] to-[var(--butter)]">
            <div className="h-11 w-11 rounded-full bg-[var(--bg-card)] border-2 border-[var(--bg-rail)] flex items-center justify-center text-xs font-bold overflow-hidden">
              {s.mediaType === 'image' ? (
                <img src={resolveMediaUrl(s.mediaUrl)} alt="" className="h-full w-full object-cover" />
              ) : (
                (s.author?.displayName || s.author?.username || '?')[0].toUpperCase()
              )}
            </div>
          </div>
          <span className="text-[11px] text-[var(--text-primary)] max-w-14 truncate">
            {s.author?.username}
          </span>
        </button>
      ))}

      {activeStory && (
        <div
          onClick={() => setActiveStory(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-xs p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-md rounded-xl overflow-hidden border border-[var(--line-popup)] bg-[var(--bg-popup)] shadow-2xl"
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--line-card)]">
              <div className="flex items-center gap-2 text-xs">
                <span className="font-semibold">@{activeStory.author?.username}</span>
                <button
                  type="button"
                  onClick={() => setShowViewers((v) => !v)}
                  className="rounded-full bg-[var(--bg-elevated)] border border-[var(--line-card)] hover:border-[var(--wash-blue)] px-2.5 py-0.5 text-[var(--text-primary)] flex items-center gap-1 transition"
                  title="See who viewed this snap"
                >
                  <Eye className="h-3.5 w-3.5 text-[var(--wash-blue)]" />
                  <span>{activeStory.viewers?.length || 0}</span>
                  <ChevronDown className={`h-3 w-3 transition-transform ${showViewers ? 'rotate-180' : ''}`} />
                </button>
              </div>
              <button
                onClick={() => setActiveStory(null)}
                className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {showViewers && (
              <div className="px-4 py-2.5 border-b border-[var(--line-card)] bg-[var(--bg-card)] max-h-40 overflow-y-auto space-y-2">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                  Seen by ({activeStory.viewers?.length || 0})
                </p>
                {!activeStory.viewers || activeStory.viewers.length === 0 ? (
                  <p className="text-xs text-[var(--text-secondary)]">No views yet.</p>
                ) : (
                  activeStory.viewers.map((viewer, idx) => (
                    <div key={viewer.id || idx} className="flex items-center gap-2 text-xs">
                      <DecoratedAvatar user={viewer} sizeClass="h-6 w-6" textClass="text-[10px]" />
                      <span className="font-medium truncate">
                        {viewer.displayName || viewer.username || 'Viewer'}
                      </span>
                      <VerifiedBadge isVerified={viewer.isVerified} />
                      {viewer.username && (
                        <span className="text-[11px] text-[var(--text-secondary)] truncate">
                          @{viewer.username}
                        </span>
                      )}
                    </div>
                  ))
                )}
              </div>
            )}

            {activeStory.mediaType === 'video' ? (
              <video
                src={resolveMediaUrl(activeStory.mediaUrl)}
                controls
                autoPlay
                className="w-full max-h-[65vh] object-contain bg-black"
              />
            ) : (
              <img
                src={resolveMediaUrl(activeStory.mediaUrl)}
                alt={activeStory.caption}
                className="w-full max-h-[65vh] object-contain bg-black"
              />
            )}

            <div className="px-4 py-3 space-y-2 border-t border-[var(--line-card)]">
              {showMoreEmojis && (
                <div className="grid grid-cols-9 gap-1 p-2 rounded-xl bg-[var(--bg-card)] border border-[var(--line-card)] max-h-32 overflow-y-auto">
                  {EXTENDED_REACTIONS.map((emoji) => (
                    <button
                      key={emoji}
                      onClick={() => {
                        reactStory(emoji);
                        setShowMoreEmojis(false);
                      }}
                      className="hover:scale-125 transition text-base p-1"
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
              )}
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  {QUICK_REACTIONS.map((emoji) => (
                    <button
                      key={emoji}
                      onClick={() => reactStory(emoji)}
                      className="rounded-lg bg-[var(--bg-elevated)] hover:brightness-110 px-2 py-1 text-sm transition"
                    >
                      {emoji}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setShowMoreEmojis((v) => !v)}
                    title="More emojis"
                    className="rounded-lg bg-[var(--bg-elevated)] border border-[var(--line-card)] hover:border-[var(--wash-blue)] px-2 py-1 text-xs font-bold text-[var(--wash-blue)] transition"
                  >
                    +
                  </button>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() =>
                      downloadMediaToDevice(
                        resolveMediaUrl(activeStory.mediaUrl),
                        `chapsta-story-${activeStory.id}.${
                          activeStory.mediaType === 'video' ? 'mp4' : 'webp'
                        }`
                      )
                    }
                    className="flex items-center gap-1 rounded-lg bg-[var(--butter)] text-[var(--butter-text)] px-2.5 py-1 text-xs font-semibold"
                    title="Save to device before 24h expiry"
                  >
                    <Download className="h-3.5 w-3.5" /> Save
                  </button>
                  <span className="text-xs text-[var(--text-secondary)]">
                    {activeStory.reactions?.length || 0}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {showCamera && (
        <SnapCameraModal
          onPost={handleSnapPost}
          onClose={() => setShowCamera(false)}
        />
      )}

      {profileUser && (
        <UserProfileCard targetUser={profileUser} onClose={() => setProfileUser(null)} />
      )}
    </div>
  );
}
