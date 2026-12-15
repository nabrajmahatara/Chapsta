import { useEffect, useRef, useState } from 'react';
import { Eye, Plus, X } from 'lucide-react';
import { apiFetch } from '../api/client';
import { useSocket } from '../context/SocketContext';

const STORY_EMOJIS = ['❤️', '🔥', '😂', '😮', '👏'];

export default function StoryBar() {
  const { socket } = useSocket();
  const [stories, setStories] = useState([]);
  const [activeStory, setActiveStory] = useState(null);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef(null);

  async function loadStories() {
    try {
      const data = await apiFetch('/stories/feed');
      setStories(data.stories || []);
    } catch {
      // ignore
    }
  }

  useEffect(() => {
    loadStories();
  }, []);

  useEffect(() => {
    if (!socket) return;
    const onNewStory = (story) => setStories((prev) => [story, ...prev]);
    socket.on('story:new', onNewStory);
    return () => socket.off('story:new', onNewStory);
  }, [socket]);

  async function handleUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('media', file);
      const data = await apiFetch('/stories', { method: 'POST', body: fd });
      setStories((prev) => [data.story, ...prev]);
    } catch (err) {
      alert(err.message);
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  }

  async function openStory(story) {
    setActiveStory(story);
    try {
      await apiFetch(`/stories/${story.id}/view`, { method: 'POST' });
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

  return (
    <div className="border-b border-zinc-800/80 px-4 py-3 flex items-center gap-3 overflow-x-auto bg-zinc-950/60">
      <input
        ref={fileRef}
        type="file"
        accept="image/*,video/*"
        className="hidden"
        onChange={handleUpload}
      />
      <button
        onClick={() => fileRef.current?.click()}
        disabled={uploading}
        className="shrink-0 flex flex-col items-center gap-1 group"
      >
        <div className="h-14 w-14 rounded-full border-2 border-dashed border-fuchsia-400/70 bg-zinc-900 flex items-center justify-center group-hover:border-fuchsia-300 transition">
          <Plus className="h-5 w-5 text-fuchsia-400" />
        </div>
        <span className="text-[11px] text-zinc-400">
          {uploading ? 'Posting...' : 'Add Snap'}
        </span>
      </button>

      {stories.map((s) => (
        <button
          key={s.id}
          onClick={() => openStory(s)}
          className="shrink-0 flex flex-col items-center gap-1"
        >
          <div className="p-[2px] rounded-full bg-gradient-to-tr from-fuchsia-500 via-amber-400 to-cyan-400">
            <div className="h-13 w-13 rounded-full bg-zinc-900 border-2 border-zinc-950 flex items-center justify-center text-sm font-bold text-zinc-100 overflow-hidden">
              {s.mediaType === 'image' ? (
                <img src={s.mediaUrl} alt="" className="h-full w-full object-cover" />
              ) : (
                (s.author?.displayName || s.author?.username || '?')[0].toUpperCase()
              )}
            </div>
          </div>
          <span className="text-[11px] text-zinc-300 max-w-14 truncate">
            {s.author?.username}
          </span>
        </button>
      ))}

      {activeStory && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4">
          <div className="relative w-full max-w-md rounded-3xl overflow-hidden border border-zinc-800 bg-zinc-900">
            <div className="absolute top-3 left-3 right-3 z-10 flex items-center justify-between">
              <div className="flex items-center gap-2 rounded-full bg-black/50 backdrop-blur px-3 py-1 text-xs">
                <span className="font-semibold">@{activeStory.author?.username}</span>
                <span className="text-zinc-400 flex items-center gap-1">
                  <Eye className="h-3 w-3" /> {activeStory.viewers?.length || 0}
                </span>
              </div>
              <button
                onClick={() => setActiveStory(null)}
                className="rounded-full bg-black/50 p-1.5 text-zinc-200 hover:bg-black/80"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {activeStory.mediaType === 'video' ? (
              <video
                src={activeStory.mediaUrl}
                controls
                autoPlay
                className="w-full max-h-[70vh] object-contain bg-black"
              />
            ) : (
              <img
                src={activeStory.mediaUrl}
                alt={activeStory.caption}
                className="w-full max-h-[70vh] object-contain bg-black"
              />
            )}

            <div className="p-4 flex items-center justify-between gap-2 bg-zinc-900">
              <div className="flex items-center gap-1.5">
                {STORY_EMOJIS.map((emoji) => (
                  <button
                    key={emoji}
                    onClick={() => reactStory(emoji)}
                    className="rounded-full bg-zinc-800 hover:bg-zinc-700 px-2.5 py-1 text-sm transition"
                  >
                    {emoji}
                  </button>
                ))}
              </div>
              <span className="text-xs text-zinc-400">
                {activeStory.reactions?.length || 0} reactions
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
