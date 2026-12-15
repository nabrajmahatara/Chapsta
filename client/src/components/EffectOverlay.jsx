import { useEffect, useState } from 'react';
import { useSocket } from '../context/SocketContext';

const EFFECT_STYLES = {
  bomb: {
    emoji: '💣💥',
    bg: 'bg-red-600/30',
    particles: ['💣', '💥', '🔥', '💨', '⚡'],
  },
  confetti: {
    emoji: '🎉🎊',
    bg: 'bg-fuchsia-500/20',
    particles: ['🎉', '🎊', '✨', '🥳', '🌟'],
  },
  hearts: {
    emoji: '💖💘',
    bg: 'bg-rose-500/25',
    particles: ['❤️', '💖', '💘', '💕', '😍'],
  },
  fireworks: {
    emoji: '🎆🎇',
    bg: 'bg-amber-500/20',
    particles: ['🎆', '🎇', '✨', '🌟', '💫'],
  },
  glitch: {
    emoji: '⚡👾',
    bg: 'bg-cyan-500/25',
    particles: ['⚡', '👾', '💠', '🌀', '⚠️'],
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

  const cfg = EFFECT_STYLES[activeEffect.effect] || EFFECT_STYLES.bomb;

  return (
    <div
      onClick={() => setActiveEffect(null)}
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center ${cfg.bg} backdrop-blur-sm animate-pulse cursor-pointer select-none`}
    >
      <div className="text-7xl mb-4 animate-bounce">{cfg.emoji}</div>
      <div className="rounded-3xl border border-white/20 bg-zinc-950/90 px-8 py-5 text-center shadow-2xl max-w-md mx-4">
        <p className="text-xl font-extrabold text-white">{activeEffect.message}</p>
        <p className="text-xs text-zinc-400 mt-1">Click anywhere to dismiss</p>
      </div>
      <div className="mt-6 flex gap-6 text-4xl animate-ping">
        {cfg.particles.map((p, idx) => (
          <span key={idx}>{p}</span>
        ))}
      </div>
    </div>
  );
}
