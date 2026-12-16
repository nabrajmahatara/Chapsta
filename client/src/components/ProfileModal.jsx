import { useEffect, useState } from 'react';
import { Camera, FileText, Image as ImageIcon, Lock, Palette, ShieldCheck, Sparkles, Type, X } from 'lucide-react';
import { apiFetch, resolveMediaUrl } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { compressImageBeforeUpload, compressVideoCoverBeforeUpload, isVideoMediaUrl } from '../utils/compress';
import { AVATAR_DECORATIONS, PROFILE_EFFECTS } from '../utils/decorations';
import { APP_THEMES, USERNAME_FONTS, VerifiedBadge, formatFollowCount, getFontClass } from '../utils/themes';
import DecoratedAvatar from './DecoratedAvatar';
import ProfileEffectOverlay from './ProfileEffectOverlay';
import MediaCropModal from './MediaCropModal';

export default function ProfileModal({ onClose, onOpenLegal }) {
  const { user, setUser } = useAuth();
  const [displayName, setDisplayName] = useState(user.displayName || '');
  const [bio, setBio] = useState(user.bio || '');
  const [coverText, setCoverText] = useState(user.coverText || '');
  const [usernameFont, setUsernameFont] = useState(user.usernameFont || 'default');
  const [appTheme, setAppTheme] = useState(user.appTheme || 'midnight');
  const [avatarDecoration, setAvatarDecoration] = useState(user.avatarDecoration || 'none');
  const [profileEffect, setProfileEffect] = useState(user.profileEffect || 'none');
  const [hideFollowLists, setHideFollowLists] = useState(Boolean(user.hideFollowLists));
  const [stats, setStats] = useState({ followersCount: 0, followingCount: 0 });
  const [avatarFile, setAvatarFile] = useState(null);
  const [coverFile, setCoverFile] = useState(null);
  const [saving, setSaving] = useState(false);
  const [savingLabel, setSavingLabel] = useState('Saving...');
  const [cropJob, setCropJob] = useState(null);

  useEffect(() => {
    apiFetch(`/follows/stats/${user.id}`)
      .then((d) => setStats(d))
      .catch(() => {});
  }, [user.id]);

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    setSavingLabel('Saving...');
    try {
      const fd = new FormData();
      fd.append('displayName', displayName);
      fd.append('bio', bio);
      fd.append('coverText', coverText);
      fd.append('usernameFont', usernameFont);
      fd.append('appTheme', appTheme);
      fd.append('avatarDecoration', avatarDecoration);
      fd.append('profileEffect', profileEffect);
      fd.append('hideFollowLists', String(hideFollowLists));
      if (avatarFile) {
        fd.append('avatar', await compressImageBeforeUpload(avatarFile, { maxWidth: 640, quality: 0.82 }));
      }
      if (coverFile) {
        if (coverFile.type?.startsWith('video/')) {
          if (coverFile._alreadyCompressed) {
            fd.append('cover', coverFile);
          } else {
            setSavingLabel('Compressing video banner...');
            fd.append(
              'cover',
              await compressVideoCoverBeforeUpload(coverFile, {
                maxWidth: 720,
                maxDurationSec: 12,
                videoBitsPerSecond: 450_000,
              })
            );
            setSavingLabel('Uploading...');
          }
        } else {
          fd.append('cover', await compressImageBeforeUpload(coverFile, { maxWidth: 1440, quality: 0.82 }));
        }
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
  const coverIsVideo = coverFile ? coverFile.type?.startsWith('video/') : isVideoMediaUrl(user.coverUrl);
  const avatarPreview = avatarFile ? URL.createObjectURL(avatarFile) : resolveMediaUrl(user.avatarUrl);

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-2xl border border-[var(--line-popup)] bg-[var(--bg-popup)] text-[var(--text-primary)] overflow-hidden shadow-2xl max-h-[92dvh] flex flex-col"
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[var(--line-card)]">
          <h3 className="text-sm font-semibold">Edit Profile, Cover &amp; Themes</h3>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-5 space-y-4 overflow-y-auto">
          <div className="relative rounded-2xl overflow-hidden border border-[var(--line-card)] bg-[var(--bg-card)] h-32 flex items-center justify-center">
            {coverPreview ? (
              coverIsVideo ? (
                <video
                  src={coverPreview}
                  autoPlay
                  loop
                  muted
                  playsInline
                  className="h-full w-full object-cover"
                />
              ) : (
                <img
                  src={coverPreview}
                  alt="Cover"
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                  }}
                  className="h-full w-full object-cover"
                />
              )
            ) : (
              <div className="h-full w-full bg-gradient-to-r from-[var(--wash-blue)]/25 via-[var(--bg-elevated)] to-[var(--butter)]/20" />
            )}
            {coverText && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/35 px-4 text-center z-10">
                <span className="text-sm font-bold text-white drop-shadow">{coverText}</span>
              </div>
            )}
            <ProfileEffectOverlay effect={profileEffect} />
            <label className="absolute top-2 right-2 z-20 cursor-pointer rounded-full bg-black/65 hover:bg-black/85 px-2.5 py-1 text-[11px] flex items-center gap-1 text-white">
              <ImageIcon className="h-3 w-3" /> Cover (Video/GIF/Img)
              <input
                type="file"
                accept="image/gif,image/png,image/jpeg,image/webp,video/mp4,video/webm,video/quicktime"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = '';
                  if (f) setCropJob({ file: f, mode: 'cover' });
                }}
              />
            </label>
          </div>

          <div className="flex items-center gap-4">
            <label className="relative cursor-pointer group">
              <DecoratedAvatar
                user={{
                  ...user,
                  displayName: displayName || user.username,
                  avatarUrl: avatarFile ? avatarPreview : user.avatarUrl,
                  avatarDecoration,
                }}
                sizeClass="h-16 w-16"
                textClass="text-xl"
              />
              <div className="absolute bottom-0 right-0 z-20 rounded-full bg-[var(--bg-elevated)] border border-[var(--line-card)] p-1">
                <Camera className="h-3 w-3 text-[var(--text-primary)]" />
              </div>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = '';
                  if (f) setCropJob({ file: f, mode: 'avatar' });
                }}
              />
            </label>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className={`text-base font-semibold truncate ${getFontClass(usernameFont)}`}>
                  {displayName || user.username}
                </span>
                <VerifiedBadge isVerified={user.isVerified} />
              </div>
              <p className={`text-xs text-[var(--text-secondary)] ${getFontClass(usernameFont)}`}>
                @{user.username}
              </p>
              <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                <strong>{formatFollowCount(stats.followersCount)}</strong> Followers ·{' '}
                <strong>{formatFollowCount(stats.followingCount)}</strong> Following
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] text-[var(--text-secondary)] block mb-1">
                Display Name
              </label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full h-10 rounded-xl bg-[var(--bg-elevated)] border border-[var(--line-card)] px-3 text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--wash-blue)]"
              />
            </div>
            <div>
              <label className="text-[11px] text-[var(--text-secondary)] block mb-1">
                Cover Text Overlay
              </label>
              <input
                type="text"
                maxLength={80}
                placeholder="Vibe text on your cover..."
                value={coverText}
                onChange={(e) => setCoverText(e.target.value)}
                className="w-full h-10 rounded-xl bg-[var(--bg-elevated)] border border-[var(--line-card)] px-3 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:border-[var(--wash-blue)]"
              />
            </div>
          </div>

          <div>
            <label className="text-[11px] text-[var(--text-secondary)] block mb-1">Bio</label>
            <textarea
              rows={2}
              maxLength={160}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="w-full rounded-xl bg-[var(--bg-elevated)] border border-[var(--line-card)] p-3 text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--wash-blue)]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] text-[var(--text-secondary)] flex items-center gap-1 mb-1">
                <Type className="h-3 w-3" /> Username &amp; Text Font
              </label>
              <select
                value={usernameFont}
                onChange={(e) => setUsernameFont(e.target.value)}
                className="w-full h-10 rounded-xl bg-[var(--bg-elevated)] border border-[var(--line-card)] px-3 text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--wash-blue)]"
              >
                {Object.entries(USERNAME_FONTS).map(([k, v]) => (
                  <option key={k} value={k} className="bg-[var(--bg-popup)] text-[var(--text-primary)]">
                    {v.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[11px] text-[var(--text-secondary)] flex items-center gap-1 mb-1">
                <Palette className="h-3 w-3" /> Whole App Theme
              </label>
              <select
                value={appTheme}
                onChange={(e) => {
                  setAppTheme(e.target.value);
                  document.documentElement.setAttribute('data-theme', e.target.value);
                }}
                className="w-full h-10 rounded-xl bg-[var(--bg-elevated)] border border-[var(--line-card)] px-3 text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--wash-blue)]"
              >
                {Object.entries(APP_THEMES).map(([k, v]) => (
                  <option key={k} value={k} className="bg-[var(--bg-popup)] text-[var(--text-primary)]">
                    {v.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-[11px] text-[var(--text-secondary)] flex items-center gap-1">
              <Sparkles className="h-3 w-3 text-[var(--butter)]" /> Avatar Decoration ({AVATAR_DECORATIONS.length - 1} styles)
            </label>
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-1.5 max-h-36 overflow-y-auto pr-1">
              {AVATAR_DECORATIONS.map((dec) => {
                const active = avatarDecoration === dec.id;
                return (
                  <button
                    key={dec.id}
                    type="button"
                    onClick={() => setAvatarDecoration(dec.id)}
                    className={`flex items-center gap-1.5 rounded-lg border px-2 py-1.5 text-[11px] text-left transition ${
                      active
                        ? 'border-[var(--butter)] bg-[var(--butter)]/15 text-[var(--text-primary)] font-semibold'
                        : 'border-[var(--line-card)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full border border-white/20"
                      style={{
                        background: `linear-gradient(135deg, ${dec.colors[0]}, ${dec.colors[1] || dec.colors[0]})`,
                      }}
                    />
                    <span className="truncate">{dec.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-[11px] text-[var(--text-secondary)] flex items-center gap-1">
              <Sparkles className="h-3 w-3 text-[var(--wash-blue)]" /> Profile Effect ({PROFILE_EFFECTS.length - 1} styles)
            </label>
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-1.5 max-h-36 overflow-y-auto pr-1">
              {PROFILE_EFFECTS.map((eff) => {
                const active = profileEffect === eff.id;
                return (
                  <button
                    key={eff.id}
                    type="button"
                    onClick={() => setProfileEffect(eff.id)}
                    className={`flex items-center gap-1.5 rounded-lg border px-2 py-1.5 text-[11px] text-left transition ${
                      active
                        ? 'border-[var(--wash-blue)] bg-[var(--wash-blue)]/15 text-[var(--text-primary)] font-semibold'
                        : 'border-[var(--line-card)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full border border-white/20"
                      style={{
                        background: `linear-gradient(135deg, ${eff.colors[0]}, ${eff.colors[1] || eff.colors[0]})`,
                      }}
                    />
                    <span className="truncate">{eff.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <label className="flex items-center justify-between rounded-xl border border-[var(--line-card)] bg-[var(--bg-elevated)] px-3 py-2.5 text-xs cursor-pointer">
            <span className="flex items-center gap-2 text-[var(--text-primary)]">
              <Lock className="h-3.5 w-3.5 text-[var(--wash-blue)]" />
              Hide my followers &amp; following lists from others
            </span>
            <input
              type="checkbox"
              checked={hideFollowLists}
              onChange={(e) => setHideFollowLists(e.target.checked)}
              className="accent-[var(--butter)] h-4 w-4"
            />
          </label>

          <button
            type="submit"
            disabled={saving}
            className="w-full h-11 rounded-xl bg-[var(--butter)] text-[var(--butter-text)] text-xs font-bold hover:brightness-105 disabled:opacity-50"
          >
            {saving ? savingLabel : 'Save Profile & Theme'}
          </button>

          {onOpenLegal && (
            <div className="pt-3 border-t border-[var(--line-card)] flex items-center justify-between text-xs">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenLegal('terms');
                }}
                className="flex items-center gap-1.5 text-[var(--text-secondary)] hover:text-[var(--wash-blue)] transition"
              >
                <FileText className="h-3.5 w-3.5" /> Terms &amp; Conditions
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenLegal('privacy');
                }}
                className="flex items-center gap-1.5 text-[var(--text-secondary)] hover:text-[var(--wash-blue)] transition"
              >
                <ShieldCheck className="h-3.5 w-3.5" /> Privacy Policy
              </button>
            </div>
          )}
        </form>
      </div>
      {cropJob && (
        <MediaCropModal
          file={cropJob.file}
          mode={cropJob.mode}
          onCancel={() => setCropJob(null)}
          onConfirm={(outFile) => {
            if (cropJob.mode === 'avatar') setAvatarFile(outFile);
            else setCoverFile(outFile);
            setCropJob(null);
          }}
        />
      )}
    </div>
  );
}
