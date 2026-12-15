import { BadgeCheck } from 'lucide-react';

export const APP_THEMES = {
  midnight: { label: 'Line & Wash Blue (Default)' },
  neon: { label: 'Neon Cyber Blue' },
  aurora: { label: 'Aurora Teal Wash' },
  rose: { label: 'Velvet Rose' },
  ocean: { label: 'Deep Ocean' },
  light: { label: 'Butter & Sky Light' },
};

export const CHAT_THEMES = {
  default: { label: 'Line & Wash Blue', bg: 'bg-[var(--bg-canvas)]' },
  love: { label: '💖 Rose Wash', bg: 'bg-gradient-to-b from-rose-950/50 to-[var(--bg-canvas)]' },
  cyber: { label: '⚡ Cyber Wash', bg: 'bg-gradient-to-b from-indigo-950/60 to-[var(--bg-canvas)]' },
  sunset: { label: '🌅 Butter Sunset', bg: 'bg-gradient-to-b from-amber-950/40 to-[var(--bg-canvas)]' },
  matrix: { label: '🟩 Emerald Wash', bg: 'bg-gradient-to-b from-emerald-950/50 to-[var(--bg-canvas)]' },
  pastel: { label: '🎨 Sky Mist', bg: 'bg-gradient-to-b from-sky-950/50 to-[var(--bg-canvas)]' },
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
