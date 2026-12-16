const EFFECT_CONFIG = {
  dark_roses: {
    overlay: 'bg-gradient-to-b from-purple-900/35 via-transparent to-purple-950/30',
    particles: ['✿', '❀', '✦'],
    color: 'text-purple-300',
  },
  industrial_bloom: {
    overlay: 'bg-gradient-to-tr from-amber-500/15 via-transparent to-sky-500/20',
    particles: ['⚙', '🦋', '✦'],
    color: 'text-amber-300',
  },
  sakura_fall: {
    overlay: 'bg-gradient-to-b from-pink-500/15 via-transparent to-transparent',
    particles: ['🌸', '✿', '❀'],
    color: 'text-pink-300',
  },
  starfield: {
    overlay: 'bg-gradient-to-b from-sky-900/20 via-transparent to-transparent',
    particles: ['✦', '✧', '⋆'],
    color: 'text-sky-200',
  },
  aurora_wave: {
    overlay: 'bg-gradient-to-tr from-emerald-500/20 via-cyan-500/10 to-transparent',
    particles: ['〰', '✦', '✧'],
    color: 'text-emerald-300',
  },
  butter_shimmer: {
    overlay: 'bg-gradient-to-tr from-amber-300/15 via-transparent to-sky-300/10',
    particles: ['✦', '◈', '✧'],
    color: 'text-[var(--butter)]',
  },
  rain: {
    overlay: 'bg-gradient-to-b from-blue-950/30 via-transparent to-transparent',
    particles: ['│', '╵', '╷'],
    color: 'text-sky-300/70',
  },
  snow: {
    overlay: 'bg-gradient-to-b from-sky-200/10 via-transparent to-transparent',
    particles: ['❄', '❅', '•'],
    color: 'text-sky-100',
  },
  ember_rise: {
    overlay: 'bg-gradient-to-t from-orange-600/25 via-transparent to-transparent',
    particles: ['•', '✦', '▲'],
    color: 'text-orange-400',
  },
  matrix_rain: {
    overlay: 'bg-gradient-to-b from-emerald-950/40 via-transparent to-transparent',
    particles: ['1', '0', '1'],
    color: 'text-emerald-400/70 font-mono',
  },
  lightning_storm: {
    overlay: 'bg-gradient-to-b from-cyan-500/15 via-transparent to-amber-500/10',
    particles: ['⚡', '✦', '⚡'],
    color: 'text-amber-300',
  },
  cyber_grid: {
    overlay: 'bg-gradient-to-tr from-cyan-500/15 via-transparent to-indigo-500/20',
    particles: ['◇', '◈', '▣'],
    color: 'text-cyan-300',
  },
  fireflies: {
    overlay: 'bg-gradient-to-t from-lime-900/20 via-transparent to-transparent',
    particles: ['•', '✧', '•'],
    color: 'text-lime-300',
  },
  prism_beam: {
    overlay: 'bg-gradient-to-br from-indigo-500/20 via-pink-500/10 to-sky-500/20',
    particles: ['◇', '✦', '△'],
    color: 'text-indigo-200',
  },
  hearts_float: {
    overlay: 'bg-gradient-to-t from-rose-500/20 via-transparent to-transparent',
    particles: ['♥', '♡', '♥'],
    color: 'text-rose-300',
  },
  smoke_mist: {
    overlay: 'bg-gradient-to-t from-slate-700/30 via-transparent to-slate-900/20',
    particles: ['◌', '○', '◌'],
    color: 'text-slate-300/60',
  },
  confetti_burst: {
    overlay: 'bg-gradient-to-tr from-amber-500/10 via-transparent to-sky-500/15',
    particles: ['▪', '●', '▲'],
    color: 'text-[var(--butter)]',
  },
  eclipse_ring: {
    overlay: 'bg-gradient-to-b from-amber-950/35 via-transparent to-black/30',
    particles: ['◐', '✦', '◑'],
    color: 'text-amber-200',
  },
  petal_drift: {
    overlay: 'bg-gradient-to-b from-violet-900/25 via-transparent to-transparent',
    particles: ['❀', '✿', '✦'],
    color: 'text-violet-300',
  },
  neon_scan: {
    overlay: 'bg-gradient-to-b from-cyan-500/10 via-transparent to-cyan-500/15',
    particles: ['─', '═', '─'],
    color: 'text-cyan-300/80',
  },
};

const POSITIONS = [
  'top-3 left-5',
  'top-6 right-8',
  'top-16 left-12',
  'top-24 right-5',
  'top-32 left-6',
  'bottom-20 right-10',
  'bottom-12 left-8',
];

export default function ProfileEffectOverlay({ effect }) {
  if (!effect || effect === 'none' || !EFFECT_CONFIG[effect]) return null;
  const cfg = EFFECT_CONFIG[effect];

  return (
    <div className={`pointer-events-none absolute inset-0 z-10 overflow-hidden ${cfg.overlay}`}>
      {POSITIONS.map((pos, idx) => (
        <span
          key={idx}
          style={{ animationDelay: `${idx * 0.35}s` }}
          className={`absolute ${pos} ${cfg.color} text-sm opacity-75 animate-pulse select-none`}
        >
          {cfg.particles[idx % cfg.particles.length]}
        </span>
      ))}
    </div>
  );
}
