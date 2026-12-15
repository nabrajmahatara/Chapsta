import { ArrowLeft, FileText, ShieldCheck } from 'lucide-react';

export default function LegalPage({ type = 'terms', onBack }) {
  const isTerms = type === 'terms';

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] wash-glow px-4 py-8">
      <div className="mx-auto max-w-3xl rounded-2xl border border-[var(--line-card)] bg-[var(--bg-card)] overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--line-subtle)] bg-[var(--bg-rail)]">
          <div className="flex items-center gap-2.5">
            {isTerms ? (
              <FileText className="h-5 w-5 text-[var(--butter)]" />
            ) : (
              <ShieldCheck className="h-5 w-5 text-[var(--wash-blue)]" />
            )}
            <h1 className="text-lg font-bold">
              {isTerms ? 'Chapsta — Terms & Conditions' : 'Chapsta — Privacy Policy'}
            </h1>
          </div>
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--line-card)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] hover:brightness-110 transition"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back
          </button>
        </div>

        <div className="p-6 space-y-5 text-sm leading-relaxed text-[var(--text-secondary)]">
          {isTerms ? (
            <>
              <p className="text-xs text-[var(--text-secondary)]">
                Effective Date: December 15, 2026
              </p>
              <section className="space-y-1.5">
                <h2 className="text-base font-semibold text-[var(--text-primary)]">
                  1. Acceptance of Terms
                </h2>
                <p>
                  By creating an account or signing in to Chapsta, you confirm that you agree to
                  these Terms &amp; Conditions and our Privacy Policy.
                </p>
              </section>
              <section className="space-y-1.5">
                <h2 className="text-base font-semibold text-[var(--text-primary)]">
                  2. Follow-to-Confirm &amp; Respectful Use
                </h2>
                <p>
                  Chapsta uses a follow-request confirmation model. You may only chat, view
                  stories, or start voice/video/screen-share calls with users who have confirmed
                  your connection. Harassment, spam, illegal media, or impersonation is strictly
                  prohibited.
                </p>
              </section>
              <section className="space-y-1.5">
                <h2 className="text-base font-semibold text-[var(--text-primary)]">
                  3. Ephemeral Content &amp; User Responsibility
                </h2>
                <p>
                  Chat messages and disappearing snaps are designed to auto-expire, and stories
                  expire after 24 hours. However, recipients may still capture or save shared
                  media before expiration; only share content you trust others to see.
                </p>
              </section>
              <section className="space-y-1.5">
                <h2 className="text-base font-semibold text-[var(--text-primary)]">
                  4. Admin Verification &amp; Moderation
                </h2>
                <p>
                  Chapsta administrators manage verified badges and may moderate or remove accounts
                  that violate community safety standards.
                </p>
              </section>
            </>
          ) : (
            <>
              <p className="text-xs text-[var(--text-secondary)]">
                Effective Date: December 15, 2026
              </p>
              <section className="space-y-1.5">
                <h2 className="text-base font-semibold text-[var(--text-primary)]">
                  1. What Chapsta Stores Permanently
                </h2>
                <p>
                  We store only your account credentials (hashed password), profile details
                  (username, display name, bio, avatar, cover GIF/image, cover text, chosen font,
                  and theme), follow connections, and block lists in MongoDB.
                </p>
              </section>
              <section className="space-y-1.5">
                <h2 className="text-base font-semibold text-[var(--text-primary)]">
                  2. Ephemeral Chats &amp; 24-Hour Stories
                </h2>
                <p>
                  Chat messages are processed in temporary server memory (RAM) only and are never
                  written permanently to the database. They are deleted automatically when viewed
                  or when their disappearing timer expires. Stories are automatically removed after
                  24 hours via database TTL and file cleanup.
                </p>
              </section>
              <section className="space-y-1.5">
                <h2 className="text-base font-semibold text-[var(--text-primary)]">
                  3. Calls, Screen Share &amp; Bluetooth
                </h2>
                <p>
                  Voice calls, video calls, and screen shares use peer-to-peer WebRTC (assisted by
                  STUN/TURN relays when needed) and are not recorded by Chapsta. Offline Bluetooth
                  chat communicates directly with nearby paired BLE devices without internet.
                </p>
              </section>
              <section className="space-y-1.5">
                <h2 className="text-base font-semibold text-[var(--text-primary)]">
                  4. Your Controls
                </h2>
                <p>
                  You can block users, mute or archive chats, delete your own messages at any time,
                  and update or clear your profile media from Settings.
                </p>
              </section>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
