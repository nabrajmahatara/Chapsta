import { Bell, X } from 'lucide-react';
import { resolveMediaUrl } from '../api/client';

export default function AppToast({ toast, durationMs = 5000, onClick, onDismiss }) {
  if (!toast) return null;

  return (
    <div
      key={toast.id}
      onClick={onClick}
      className={`fixed top-[max(0.75rem,env(safe-area-inset-top))] left-3 right-3 sm:left-auto sm:right-4 sm:w-88 z-[75] rounded-xl border border-[var(--line-popup)] bg-[var(--bg-popup)] shadow-2xl overflow-hidden ${
        onClick ? 'cursor-pointer hover:brightness-105' : ''
      } transition`}
    >
      <div className="p-3 flex items-center gap-3">
        <div className="h-9 w-9 shrink-0 rounded-full bg-[var(--wash-blue)]/20 border border-[var(--wash-blue)]/30 overflow-hidden flex items-center justify-center text-xs font-bold text-[var(--wash-blue)]">
          {toast.avatarUrl ? (
            <img
              src={resolveMediaUrl(toast.avatarUrl)}
              alt=""
              className="h-full w-full object-cover"
            />
          ) : (
            <Bell className="h-4 w-4" />
          )}
        </div>

        <div className="flex-1 min-w-0">
          <p className="text-xs font-semibold text-[var(--text-primary)] truncate">{toast.title}</p>
          <p className="text-[11px] text-[var(--text-secondary)] truncate">{toast.body}</p>
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onDismiss?.();
          }}
          className="rounded-lg p-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)] shrink-0"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Countdown loading line showing how long the popup stays visible */}
      <div className="h-0.5 w-full bg-[var(--bg-card)]">
        <div
          style={{ animationDuration: `${durationMs}ms` }}
          className="h-full bg-gradient-to-r from-[var(--wash-blue)] to-[var(--butter)] animate-toast-drain"
        />
      </div>
    </div>
  );
}
