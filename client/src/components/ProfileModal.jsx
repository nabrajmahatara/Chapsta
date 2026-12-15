import { useState } from 'react';
import { Camera, Image as ImageIcon, Palette, Type, X } from 'lucide-react';
import { apiFetch, resolveMediaUrl } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { compressImageBeforeUpload } from '../utils/compress';
import { APP_THEMES, USERNAME_FONTS, VerifiedBadge, getFontClass } from '../utils/themes';

export default function ProfileModal({ onClose }) {
  const { user, setUser } = useAuth();
  const [displayName, setDisplayName] = useState(user.displayName || '');
  const [bio, setBio] = useState(user.bio || '');
  const [coverText, setCoverText] = useState(user.coverText || '');
  const [usernameFont, setUsernameFont] = useState(user.usernameFont || 'default');
  const [appTheme, setAppTheme] = useState(user.appTheme || 'midnight');
  const [avatarFile, setAvatarFile] = useState(null);
  const [coverFile, setCoverFile] = useState(null);
  const [saving, setSaving] = useState(false);

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append('displayName', displayName);
      fd.append('bio', bio);
      fd.append('coverText', coverText);
      fd.append('usernameFont', usernameFont);
      fd.append('appTheme', appTheme);
      if (avatarFile) {
        fd.append('avatar', await compressImageBeforeUpload(avatarFile, { maxWidth: 512, quality: 0.45 }));
      }
      if (coverFile) {
        fd.append('cover', await compressImageBeforeUpload(coverFile, { maxWidth: 1080, quality: 0.45 }));
      }

      const data = await apiFetch('/users/me', { method: 'PATCH', body: fd });
      setUser(data.user);
      onClose();
    } catch (err) {
      alert(err.message);
    } finally {
      setSaving(false);
    }
  }

  const coverPreview = coverFile ? URL.createObjectURL(coverFile) : resolveMediaUrl(user.coverUrl);
  const avatarPreview = avatarFile ? URL.createObjectURL(avatarFile) : resolveMediaUrl(user.avatarUrl);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="w-full max-w-lg rounded-2xl border border-[var(--line-popup)] bg-[var(--bg-popup)] text-[var(--text-primary)] overflow-hidden shadow-2xl max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[var(--line-card)]">
          <h3 className="text-sm font-semibold">Edit Profile, Cover &amp; Themes</h3>
          <button onClick={onClose} className="rounded-full p-1 text-zinc-400 hover:text-white">
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-5 space-y-4 overflow-y-auto">
          {/* Live Cover + Avatar Preview */}
          <div className="relative rounded-2xl overflow-hidden border border-zinc-800 bg-zinc-950 h-32 flex items-center justify-center">
            {coverPreview ? (
              <img src={coverPreview} alt="Cover" className="h-full w-full object-cover" />
            ) : (
              <div className="h-full w-full bg-gradient-to-r from-fuchsia-900/40 via-zinc-900 to-cyan-900/40" />
            )}
            {coverText && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/30 px-4 text-center">
                <span className="text-sm font-bold text-white drop-shadow">{coverText}</span>
              </div>
            )}
            <label className="absolute top-2 right-2 cursor-pointer rounded-full bg-black/60 hover:bg-black/80 px-2.5 py-1 text-[11px] flex items-center gap-1 text-white">
              <ImageIcon className="h-3 w-3" /> Cover (GIF/PNG/JPG)
              <input
                type="file"
                accept="image/gif,image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => setCoverFile(e.target.files?.[0] || null)}
              />
            </label>
          </div>

          <div className="flex items-center gap-4">
            <label className="relative cursor-pointer group">
              <div className="h-16 w-16 rounded-full bg-gradient-to-tr from-fuchsia-500 to-cyan-400 overflow-hidden flex items-center justify-center text-xl font-bold text-zinc-950">
                {avatarPreview ? (
                  <img src={avatarPreview} alt="Avatar" className="h-full w-full object-cover" />
                ) : (
                  (displayName || user.username)[0].toUpperCase()
                )}
              </div>
              <div className="absolute bottom-0 right-0 rounded-full bg-zinc-800 border border-zinc-700 p-1">
                <Camera className="h-3 w-3 text-white" />
              </div>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => setAvatarFile(e.target.files?.[0] || null)}
              />
            </label>
            <div>
              <div className="flex items-center gap-1.5">
                <span className={`text-base font-semibold ${getFontClass(usernameFont)}`}>
                  {displayName || user.username}
                </span>
                <VerifiedBadge isVerified={user.isVerified} />
              </div>
              <p className={`text-xs text-zinc-400 ${getFontClass(usernameFont)}`}>
                @{user.username}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] text-zinc-400 block mb-1">Display Name</label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full rounded-xl bg-zinc-950 border border-zinc-800 px-3 py-2 text-xs focus:outline-none focus:border-fuchsia-500"
              />
            </div>
            <div>
              <label className="text-[11px] text-zinc-400 block mb-1">Cover Text Overlay</label>
              <input
                type="text"
                maxLength={80}
                placeholder="Vibe text on your cover..."
                value={coverText}
                onChange={(e) => setCoverText(e.target.value)}
                className="w-full rounded-xl bg-zinc-950 border border-zinc-800 px-3 py-2 text-xs focus:outline-none focus:border-fuchsia-500"
              />
            </div>
          </div>

          <div>
            <label className="text-[11px] text-zinc-400 block mb-1">Bio</label>
            <textarea
              rows={2}
              maxLength={160}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="w-full rounded-xl bg-zinc-950 border border-zinc-800 px-3 py-2 text-xs focus:outline-none focus:border-fuchsia-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] text-zinc-400 flex items-center gap-1 mb-1">
                <Type className="h-3 w-3" /> Username Font Style
              </label>
              <select
                value={usernameFont}
                onChange={(e) => setUsernameFont(e.target.value)}
                className="w-full rounded-xl bg-zinc-950 border border-zinc-800 px-3 py-2 text-xs focus:outline-none focus:border-fuchsia-500"
              >
                {Object.entries(USERNAME_FONTS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[11px] text-zinc-400 flex items-center gap-1 mb-1">
                <Palette className="h-3 w-3" /> Whole App Theme
              </label>
              <select
                value={appTheme}
                onChange={(e) => setAppTheme(e.target.value)}
                className="w-full rounded-xl bg-zinc-950 border border-zinc-800 px-3 py-2 text-xs focus:outline-none focus:border-fuchsia-500"
              >
                {Object.entries(APP_THEMES).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full h-11 rounded-xl bg-[var(--butter)] text-[var(--butter-text)] text-xs font-bold hover:brightness-105 disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save Profile & Theme'}
          </button>
        </form>
      </div>
    </div>
  );
}
