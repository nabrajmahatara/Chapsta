import { resolveMediaUrl } from '../api/client';

function DecorationSvg({ decoration }) {
  if (!decoration || decoration === 'none') return null;

  switch (decoration) {
    case 'shy':
      return (
        <svg viewBox="0 0 100 100" className="pointer-events-none absolute -inset-[12%] h-[124%] w-[124%] z-20">
          <circle cx="50" cy="50" r="42" fill="none" stroke="#f9a8d4" strokeWidth="2.5" strokeDasharray="6 4" />
          <ellipse cx="24" cy="56" rx="6" ry="3.5" fill="#fb7185" opacity="0.7" />
          <ellipse cx="76" cy="56" rx="6" ry="3.5" fill="#fb7185" opacity="0.7" />
          <path d="M31 82 Q44 76 48 81 Q44 88 33 87 Z" fill="#f9a8d4" stroke="#be185d" strokeWidth="1.5" />
          <path d="M69 82 Q56 76 52 81 Q56 88 67 87 Z" fill="#f9a8d4" stroke="#be185d" strokeWidth="1.5" />
        </svg>
      );
    case 'boss_bear':
      return (
        <svg viewBox="0 0 100 100" className="pointer-events-none absolute -inset-[12%] h-[124%] w-[124%] z-20">
          <circle cx="24" cy="22" r="12" fill="#e2e8f0" stroke="#475569" strokeWidth="2" />
          <circle cx="24" cy="22" r="6" fill="#fbcfe8" />
          <circle cx="76" cy="22" r="12" fill="#e2e8f0" stroke="#475569" strokeWidth="2" />
          <circle cx="76" cy="22" r="6" fill="#fbcfe8" />
          <circle cx="50" cy="50" r="41" fill="none" stroke="#cbd5e1" strokeWidth="2.5" />
        </svg>
      );
    case 'cat_ears':
      return (
        <svg viewBox="0 0 100 100" className="pointer-events-none absolute -inset-[12%] h-[124%] w-[124%] z-20">
          <polygon points="16,34 22,8 38,24" fill="#1e293b" stroke="#38bdf8" strokeWidth="2" />
          <polygon points="21,29 24,14 33,24" fill="#38bdf8" opacity="0.75" />
          <polygon points="84,34 78,8 62,24" fill="#1e293b" stroke="#38bdf8" strokeWidth="2" />
          <polygon points="79,29 76,14 67,24" fill="#38bdf8" opacity="0.75" />
          <circle cx="50" cy="50" r="41" fill="none" stroke="#38bdf8" strokeWidth="2.5" />
        </svg>
      );
    case 'dark_roses':
      return (
        <svg viewBox="0 0 100 100" className="pointer-events-none absolute -inset-[12%] h-[124%] w-[124%] z-20">
          <circle cx="50" cy="50" r="42" fill="none" stroke="#9333ea" strokeWidth="3" />
          {[
            [20, 24],
            [80, 24],
            [18, 74],
            [82, 74],
            [50, 9],
          ].map(([cx, cy], idx) => (
            <g key={idx}>
              <circle cx={cx} cy={cy} r="6.5" fill="#7e22ce" stroke="#d8b4fe" strokeWidth="1.2" />
              <circle cx={cx} cy={cy} r="2.5" fill="#f3e8ff" />
            </g>
          ))}
        </svg>
      );
    case 'industrial_bloom':
      return (
        <svg viewBox="0 0 100 100" className="pointer-events-none absolute -inset-[12%] h-[124%] w-[124%] z-20">
          <circle cx="50" cy="50" r="42" fill="none" stroke="#fbbf24" strokeWidth="2.5" strokeDasharray="10 3" />
          <circle cx="22" cy="22" r="7" fill="#1e293b" stroke="#fbbf24" strokeWidth="2" />
          <circle cx="22" cy="22" r="2.5" fill="#fbbf24" />
          <polygon points="76,72 86,66 84,78 90,86 78,84" fill="#60a5fa" stroke="#fde68a" strokeWidth="1.2" />
          <circle cx="26" cy="80" r="6" fill="#3b82f6" stroke="#fde68a" strokeWidth="1.4" />
        </svg>
      );
    case 'crown':
      return (
        <svg viewBox="0 0 100 100" className="pointer-events-none absolute -inset-[14%] h-[128%] w-[128%] z-20">
          <circle cx="50" cy="52" r="40" fill="none" stroke="#facc15" strokeWidth="2.5" />
          <polygon
            points="30,18 35,4 44,13 50,2 56,13 65,4 70,18"
            fill="#facc15"
            stroke="#854d0e"
            strokeWidth="1.5"
          />
        </svg>
      );
    case 'halo':
      return (
        <svg viewBox="0 0 100 100" className="pointer-events-none absolute -inset-[14%] h-[128%] w-[128%] z-20">
          <ellipse cx="50" cy="10" rx="22" ry="5" fill="none" stroke="#fde68a" strokeWidth="3.5" />
          <circle cx="50" cy="52" r="40" fill="none" stroke="#fef08a" strokeWidth="1.8" opacity="0.6" />
        </svg>
      );
    case 'devil_horns':
      return (
        <svg viewBox="0 0 100 100" className="pointer-events-none absolute -inset-[12%] h-[124%] w-[124%] z-20">
          <path d="M22 28 Q14 8 34 16" fill="#dc2626" stroke="#7f1d1d" strokeWidth="1.5" />
          <path d="M78 28 Q86 8 66 16" fill="#dc2626" stroke="#7f1d1d" strokeWidth="1.5" />
          <circle cx="50" cy="50" r="41" fill="none" stroke="#ef4444" strokeWidth="2.5" />
        </svg>
      );
    case 'sakura':
      return (
        <svg viewBox="0 0 100 100" className="pointer-events-none absolute -inset-[12%] h-[124%] w-[124%] z-20">
          <circle cx="50" cy="50" r="41" fill="none" stroke="#f472b6" strokeWidth="2.5" />
          {[
            [20, 24],
            [82, 26],
            [80, 76],
            [22, 78],
          ].map(([cx, cy], idx) => (
            <circle key={idx} cx={cx} cy={cy} r="5.5" fill="#fbcfe8" stroke="#ec4899" strokeWidth="1.3" />
          ))}
        </svg>
      );
    case 'cyber_ring':
      return (
        <svg viewBox="0 0 100 100" className="pointer-events-none absolute -inset-[12%] h-[124%] w-[124%] z-20">
          <circle cx="50" cy="50" r="42" fill="none" stroke="#22d3ee" strokeWidth="2.5" strokeDasharray="16 5 4 5" />
          <circle cx="50" cy="50" r="46" fill="none" stroke="#3b82f6" strokeWidth="1.2" strokeDasharray="4 8" />
        </svg>
      );
    case 'butter_glow':
      return (
        <svg viewBox="0 0 100 100" className="pointer-events-none absolute -inset-[12%] h-[124%] w-[124%] z-20">
          <circle cx="50" cy="50" r="42" fill="none" stroke="#ede0a6" strokeWidth="3" />
          <circle cx="50" cy="50" r="46" fill="none" stroke="#6ea8fe" strokeWidth="1.5" strokeDasharray="8 6" />
        </svg>
      );
    case 'lightning':
      return (
        <svg viewBox="0 0 100 100" className="pointer-events-none absolute -inset-[12%] h-[124%] w-[124%] z-20">
          <circle cx="50" cy="50" r="41" fill="none" stroke="#38bdf8" strokeWidth="2.5" />
          <polygon points="82,12 72,28 79,28 70,42 86,24 78,24" fill="#facc15" />
          <polygon points="22,62 12,78 19,78 10,92 26,74 18,74" fill="#facc15" />
        </svg>
      );
    case 'butterfly':
      return (
        <svg viewBox="0 0 100 100" className="pointer-events-none absolute -inset-[12%] h-[124%] w-[124%] z-20">
          <circle cx="50" cy="50" r="41" fill="none" stroke="#f59e0b" strokeWidth="2.2" />
          <ellipse cx="75" cy="20" rx="7" ry="4.5" transform="rotate(-25 75 20)" fill="#fde68a" stroke="#d97706" strokeWidth="1.2" />
          <ellipse cx="83" cy="27" rx="6" ry="4" transform="rotate(20 83 27)" fill="#f59e0b" stroke="#92400e" strokeWidth="1.2" />
        </svg>
      );
    case 'frost':
      return (
        <svg viewBox="0 0 100 100" className="pointer-events-none absolute -inset-[12%] h-[124%] w-[124%] z-20">
          <circle cx="50" cy="50" r="42" fill="none" stroke="#bae6fd" strokeWidth="3" strokeDasharray="5 3" />
          <polygon points="50,3 54,11 50,15 46,11" fill="#e0f2fe" />
          <polygon points="50,97 54,89 50,85 46,89" fill="#e0f2fe" />
        </svg>
      );
    case 'flame':
      return (
        <svg viewBox="0 0 100 100" className="pointer-events-none absolute -inset-[12%] h-[124%] w-[124%] z-20">
          <circle cx="50" cy="50" r="41" fill="none" stroke="#fb923c" strokeWidth="3" />
          <path d="M50 3 C56 12, 62 14, 58 21 C52 24, 48 24, 42 21 C38 14, 44 12, 50 3 Z" fill="#ef4444" />
        </svg>
      );
    case 'galaxy':
      return (
        <svg viewBox="0 0 100 100" className="pointer-events-none absolute -inset-[12%] h-[124%] w-[124%] z-20">
          <ellipse cx="50" cy="50" rx="46" ry="18" transform="rotate(-22 50 50)" fill="none" stroke="#a78bfa" strokeWidth="2" />
          <circle cx="16" cy="24" r="3" fill="#fde68a" />
          <circle cx="84" cy="76" r="3.5" fill="#38bdf8" />
        </svg>
      );
    case 'prism':
      return (
        <svg viewBox="0 0 100 100" className="pointer-events-none absolute -inset-[12%] h-[124%] w-[124%] z-20">
          <polygon points="50,6 88,28 88,72 50,94 12,72 12,28" fill="none" stroke="#60a5fa" strokeWidth="2.5" />
        </svg>
      );
    case 'leaf':
      return (
        <svg viewBox="0 0 100 100" className="pointer-events-none absolute -inset-[12%] h-[124%] w-[124%] z-20">
          <circle cx="50" cy="50" r="41" fill="none" stroke="#4ade80" strokeWidth="2.5" />
          <ellipse cx="20" cy="26" rx="7" ry="3.5" transform="rotate(-40 20 26)" fill="#4ade80" />
          <ellipse cx="80" cy="74" rx="7" ry="3.5" transform="rotate(-40 80 74)" fill="#22c55e" />
        </svg>
      );
    case 'headphones':
      return (
        <svg viewBox="0 0 100 100" className="pointer-events-none absolute -inset-[12%] h-[124%] w-[124%] z-20">
          <path d="M12 50 A38 38 0 0 1 88 50" fill="none" stroke="#6ea8fe" strokeWidth="4" />
          <rect x="6" y="42" width="10" height="22" rx="4" fill="#1e293b" stroke="#6ea8fe" strokeWidth="2" />
          <rect x="84" y="42" width="10" height="22" rx="4" fill="#1e293b" stroke="#6ea8fe" strokeWidth="2" />
        </svg>
      );
    case 'wizard':
      return (
        <svg viewBox="0 0 100 100" className="pointer-events-none absolute -inset-[12%] h-[124%] w-[124%] z-20">
          <circle cx="50" cy="50" r="42" fill="none" stroke="#c084fc" strokeWidth="2.5" strokeDasharray="3 5" />
          <polygon points="50,3 53,10 60,10 54,14 56,21 50,17 44,21 46,14 40,10 47,10" fill="#fde047" />
        </svg>
      );
    case 'hearts':
      return (
        <svg viewBox="0 0 100 100" className="pointer-events-none absolute -inset-[12%] h-[124%] w-[124%] z-20">
          <circle cx="50" cy="50" r="41" fill="none" stroke="#fb7185" strokeWidth="2.5" />
          <path d="M78 24 C78 18 86 18 86 24 C86 29 78 33 78 33 C78 33 70 29 70 24 C70 18 78 18 78 24 Z" fill="#f43f5e" />
          <path d="M22 76 C22 71 28 71 28 76 C28 80 22 83 22 83 C22 83 16 80 16 76 C16 71 22 71 22 76 Z" fill="#fb7185" />
        </svg>
      );
    case 'glitch_frame':
      return (
        <svg viewBox="0 0 100 100" className="pointer-events-none absolute -inset-[12%] h-[124%] w-[124%] z-20">
          <circle cx="48" cy="50" r="41" fill="none" stroke="#22d3ee" strokeWidth="2.2" />
          <circle cx="52" cy="50" r="41" fill="none" stroke="#f43f5e" strokeWidth="2.2" opacity="0.85" />
        </svg>
      );
    default:
      return null;
  }
}

export default function DecoratedAvatar({
  user,
  sizeClass = 'h-9 w-9',
  textClass = 'text-xs',
  showOnline = false,
  isOnline = false,
  ringClass = '',
  onClick,
  onPointerDown,
  onPointerUp,
  onPointerLeave,
  onPointerCancel,
  onContextMenu,
  title,
}) {
  const name = user?.displayName || user?.username || '?';

  return (
    <div
      onClick={onClick}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onPointerLeave={onPointerLeave}
      onPointerCancel={onPointerCancel}
      onContextMenu={onContextMenu}
      title={title}
      className={`relative shrink-0 inline-flex items-center justify-center ${sizeClass} ${
        onClick ? 'cursor-pointer' : ''
      }`}
    >
      <div
        className={`h-full w-full rounded-full bg-[var(--bg-card)] border border-[var(--line-card)] overflow-hidden flex items-center justify-center font-bold text-[var(--text-primary)] ${textClass} ${ringClass}`}
      >
        {user?.avatarUrl ? (
          <img
            src={resolveMediaUrl(user.avatarUrl)}
            alt=""
            draggable={false}
            onContextMenu={(e) => e.preventDefault()}
            className="h-full w-full object-cover object-center select-none"
          />
        ) : (
          name[0].toUpperCase()
        )}
      </div>

      <DecorationSvg decoration={user?.avatarDecoration} />

      {showOnline && (
        <span
          className={`absolute bottom-0 right-0 z-30 h-2.5 w-2.5 rounded-full border-2 border-[var(--bg-card)] ${
            isOnline ? 'bg-emerald-400' : 'bg-slate-500'
          }`}
        />
      )}
    </div>
  );
}
