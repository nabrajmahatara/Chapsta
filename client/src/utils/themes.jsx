import { BadgeCheck } from 'lucide-react';

export const APP_THEMES = {
  midnight: { label: 'Midnight Dark', bg: 'bg-zinc-950 text-zinc-100', panel: 'bg-zinc-900/50' },
  neon: { label: 'Neon Cyber', bg: 'bg-slate-950 text-cyan-50', panel: 'bg-indigo-950/50' },
  aurora: { label: 'Aurora Emerald', bg: 'bg-emerald-950 text-emerald-50', panel: 'bg-teal-950/60' },
  rose: { label: 'Velvet Rose', bg: 'bg-rose-950 text-rose-50', panel: 'bg-pink-950/50' },
  ocean: { label: 'Deep Ocean', bg: 'bg-sky-950 text-sky-50', panel: 'bg-blue-950/60' },
  light: { label: 'Clean Light', bg: 'bg-zinc-100 text-zinc-900', panel: 'bg-white/90' },
};

export const CHAT_THEMES = {
  default: { label: 'Default', bg: 'bg-zinc-950', bubbleMine: 'from-fuchsia-600 to-cyan-600' },
  love: { label: '💖 Love', bg: 'bg-gradient-to-b from-rose-950/60 to-zinc-950', bubbleMine: 'from-rose-500 to-pink-500' },
  cyber: { label: '⚡ Cyber', bg: 'bg-gradient-to-b from-indigo-950/70 to-slate-950', bubbleMine: 'from-cyan-500 to-violet-600' },
  sunset: { label: '🌅 Sunset', bg: 'bg-gradient-to-b from-amber-950/50 to-zinc-950', bubbleMine: 'from-amber-500 to-rose-500' },
  matrix: { label: '🟩 Matrix', bg: 'bg-gradient-to-b from-emerald-950/60 to-black', bubbleMine: 'from-emerald-600 to-teal-500' },
  pastel: { label: '🎨 Pastel', bg: 'bg-gradient-to-b from-purple-950/50 to-zinc-950', bubbleMine: 'from-purple-500 to-pink-400' },
};

export const USERNAME_FONTS = {
  default: { label: 'Modern Sans', className: 'font-sans' },
  serif: { label: 'Editorial Serif', className: 'font-serif tracking-wide' },
  mono: { label: 'Hacker Mono', className: 'font-mono tracking-tight' },
  cursive: { label: 'Script / Cursive', className: 'italic font-serif' },
  cyber: { label: 'Cyber Caps', className: 'uppercase tracking-widest font-bold' },
  bubble: { label: 'Bold Pop', className: 'font-extrabold tracking-tight' },
};

export function getFontClass(fontKey) {
  return USERNAME_FONTS[fontKey]?.className || USERNAME_FONTS.default.className;
}

export function VerifiedBadge({ isVerified, size = 'h-3.5 w-3.5' }) {
  if (!isVerified) return null;
  return (
    <BadgeCheck
      className={`${size} text-sky-400 fill-sky-500/20 inline-block shrink-0`}
      title="Verified by Chapsta Admin"
    />
  );
}
