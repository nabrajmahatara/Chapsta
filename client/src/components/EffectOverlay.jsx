import { useEffect, useState } from 'react';
import { Bomb, Heart, Sparkles, X, Zap } from 'lucide-react';
import { useSocket } from '../context/SocketContext';

const EFFECT_META = {
  bomb: {
    icon: Bomb,
    accent: 'text-rose-400 border-rose-400/30 bg-rose-500/10',
    backdrop: 'bg-rose-950/35',
  },
  confetti: {
    icon: Sparkles,
    accent: 'text-[var(--butter)] border-[var(--butter)]/30 bg-[var(--butter)]/10',
    backdrop: 'bg-[var(--bg-canvas)]/60',
  },
  hearts: {
    icon: Heart,
    accent: 'text-pink-400 border-pink-400/30 bg-pink-500/10',
    backdrop: 'bg-pink-950/30',
  },
  fireworks: {
    icon: Sparkles,
    accent: 'text-[var(--wash-blue)] border-[var(--wash-blue)]/30 bg-[var(--wash-blue)]/10',
    backdrop: 'bg-[var(--bg-canvas)]/60',
  },
  glitch: {
    icon: Zap,
    accent: 'text-cyan-300 border-cyan-400/30 bg-cyan-500/10',
    backdrop: 'bg-cyan-950/30',
  },
};

export default function EffectOverlay() {
  const { socket } = useSocket();
  const [activeEffect, setActiveEffect] = useState(null);

  useEffect(() => {
    if (!socket) return;
    const onEffect = (payload) => {
      setActiveEffect(payload);
      setTimeout(() => {
        setActiveEffect((curr) => (curr?.timestamp === payload.timestamp ? null : curr));
      }, 4500);
    };
    socket.on('admin:effect', onEffect);
    return () => socket.off('admin:effect', onEffect);
  }, [socket]);

  if (!activeEffect) return null;

  const meta = EFFECT_META[activeEffect.effect] || EFFECT_META.bomb;
  const Icon = meta.icon;

  return (
    <div
      onClick={() => setActiveEffect(null)}
      className={`fixed inset-0 z-[100] flex items-center justify-center ${meta.backdrop} backdrop-blur-xs p-4 cursor-pointer`}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-xl border border-[var(--line-popup)] bg-[var(--bg-popup)] p-6 shadow-2xl text-center space-y-3"
      >
        <div
          className={`mx-auto h-12 w-12 rounded-xl border flex items-center justify-center ${meta.accent}`}
        >
          <Icon className="h-6 w-6" />
        </div>
        <p className="text-base font-semibold text-[var(--text-primary)]">{activeEffect.message}</p>
        <button
          type="button"
          onClick={() => setActiveEffect(null)}
          className="inline-flex items-center gap-1 rounded-lg border border-[var(--line-card)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition"
        >
          <X className="h-3.5 w-3.5" /> Dismiss
        </button>
      </div>
    </div>
  );
}
