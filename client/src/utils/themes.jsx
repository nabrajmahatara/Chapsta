import { BadgeCheck } from 'lucide-react';

export const APP_THEMES = {
  midnight: { label: 'Line & Wash Blue (Default)' },
  neon: { label: 'Neon Cyber Blue' },
  aurora: { label: 'Aurora Teal Wash' },
  rose: { label: 'Velvet Rose' },
  ocean: { label: 'Deep Ocean' },
  sunset: { label: 'Warm Amber Sunset' },
  lavender: { label: 'Lavender Mist' },
  forest: { label: 'Deep Forest' },
  obsidian: { label: 'Obsidian Monochrome' },
  light: { label: 'Butter & Sky Light' },
};

export const CHAT_THEMES = {
  default: { label: 'Line & Wash Blue', bg: 'bg-[var(--bg-canvas)]' },
  love: { label: 'Rose Wash', bg: 'bg-gradient-to-b from-rose-950/35 to-[var(--bg-canvas)]' },
  cyber: { label: 'Indigo Wash', bg: 'bg-gradient-to-b from-indigo-950/45 to-[var(--bg-canvas)]' },
  sunset: { label: 'Butter Sunset', bg: 'bg-gradient-to-b from-amber-950/30 to-[var(--bg-canvas)]' },
  matrix: { label: 'Emerald Wash', bg: 'bg-gradient-to-b from-emerald-950/35 to-[var(--bg-canvas)]' },
  pastel: { label: 'Sky Mist', bg: 'bg-gradient-to-b from-sky-950/40 to-[var(--bg-canvas)]' },
};

export const USERNAME_FONTS = {
  default: { label: 'Modern Sans', className: 'font-sans' },
  serif: { label: 'Editorial Serif (Playfair)', className: 'font-["Playfair_Display",serif]' },
  mono: { label: 'Hacker Mono (JetBrains)', className: 'font-["JetBrains_Mono",monospace]' },
  cursive: { label: 'Script Brush (Pacifico)', className: 'font-["Pacifico",cursive]' },
  cyber: { label: 'Cyberpunk (Orbitron)', className: 'font-["Orbitron",sans-serif] tracking-wider' },
  bubble: { label: 'Rounded Pop (Fredoka)', className: 'font-["Fredoka",sans-serif]' },
  syne: { label: 'Artistic Display (Syne)', className: 'font-["Syne",sans-serif] font-bold' },
  handwriting: { label: 'Handwritten (Caveat)', className: 'font-["Caveat",cursive] text-base' },
  royal: { label: 'Classic Royal (Cinzel)', className: 'font-["Cinzel",serif] tracking-wide' },
  grotesk: { label: 'Geometric (Space Grotesk)', className: 'font-["Space_Grotesk",sans-serif]' },
};

export function getFontClass(fontKey) {
  return USERNAME_FONTS[fontKey]?.className || USERNAME_FONTS.default.className;
}

/**
 * Instagram / TikTok style count formatting:
 * - Up to 9,999: exact digits (e.g. 999, 1,000, 4,520)
 * - 10,000+: K suffix (e.g. 10K, 12.5K)
 * - 1,000,000+: M suffix (e.g. 1M, 2.4M)
 */
export function formatFollowCount(count = 0) {
  const n = Math.max(0, Math.floor(Number(count) || 0));
  if (n < 10000) return n.toLocaleString();
  if (n < 1000000) return `${(n / 1000).toFixed(1).replace(/\.0$/, '')}K`;
  return `${(n / 1000000).toFixed(1).replace(/\.0$/, '')}M`;
}

export const QUICK_REACTIONS = ['❤️', '😂', '🔥', '👍', '😮'];

export const EXTENDED_REACTIONS = [
  '❤️', '😂', '🔥', '👍', '😮', '😢', '😡', '👏', '🙌', '🎉',
  '💯', '✨', '🥳', '😍', '🤩', '🤔', '🤯', '😭', '💀', '👀',
  '🫶', '🤝', '🙏', '💪', '⚡', '🌟', '💎', '🦋', '🍀', '☕',
  '🎵', '🎬', '📸', '🚀', '🛡️', '👑',
];

export function VerifiedBadge({ isVerified, size = 'h-3.5 w-3.5' }) {
  if (!isVerified) return null;
  return (
    <BadgeCheck
      className={`${size} text-sky-400 fill-sky-500/20 inline-block shrink-0`}
      title="Verified by Chapsta Admin"
    />
  );
}
