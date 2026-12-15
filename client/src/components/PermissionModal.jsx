import { Camera, Image as ImageIcon, Mic, ShieldCheck, Video, X } from 'lucide-react';
import { PERMISSION_INFO, grantPermissionConsent } from '../utils/permissions';

const ICONS = {
  media_upload: ImageIcon,
  voice_call: Mic,
  video_call: Video,
  voice_message: Mic,
};

export default function PermissionModal({ permKey, onAllow, onCancel }) {
  if (!permKey || !PERMISSION_INFO[permKey]) return null;
  const info = PERMISSION_INFO[permKey];
  const Icon = ICONS[permKey] || Camera;

  function handleConfirm() {
    grantPermissionConsent(permKey);
    onAllow?.();
  }

  return (
    <div
      onClick={onCancel}
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black/75 backdrop-blur-xs p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-xl border border-[var(--line-popup)] bg-[var(--bg-popup)] text-[var(--text-primary)] p-5 shadow-2xl space-y-4"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="h-10 w-10 rounded-xl bg-[var(--wash-blue)]/15 border border-[var(--wash-blue)]/30 flex items-center justify-center text-[var(--wash-blue)]">
              <Icon className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-semibold">{info.title}</h3>
              <p className="text-[11px] text-[var(--text-secondary)] flex items-center gap-1">
                <ShieldCheck className="h-3 w-3 text-emerald-400" /> First-time permission
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg p-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="text-xs leading-relaxed text-[var(--text-secondary)]">{info.description}</p>

        <div className="flex items-center gap-2 pt-1">
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 h-10 rounded-lg border border-[var(--line-card)] bg-[var(--bg-elevated)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition"
          >
            Not Now
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            className="flex-1 h-10 rounded-lg bg-[var(--butter)] text-[var(--butter-text)] text-xs font-semibold hover:brightness-105 transition"
          >
            {info.actionLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
