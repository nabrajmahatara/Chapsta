# Chapsta — Project Plan & Progress Log

> **Brand Name:** **Chapsta** (`chapsta.app` / `chapsta.chat`) — *Chat + Snap + Insta*  
> **Repository:** `https://github.com/nabrajmahatara/Chapsta.git`  
> **Tech Stack:** React (Vite) · Node.js (Express + Socket.IO) · MongoDB (Mongoose + TTL Indexes) · WebRTC  
> **Core Concept:** An Instagram + Snapchat hybrid social & real-time communication web app featuring follow-request-gated interactions, disappearing (ephemeral) database records, real-time chat with emoji reactions, voice/video calls, and live screen sharing.

---

## 1. Brand Name & Domain Name Ideas (Research)

Since you want a **unique, unheard-of, catchy** name (currently working under the codename `innap`), here are 6 original, coined brand concepts tailored to **ephemeral moments + private social connection**:

| Name | Vibe / Meaning | Domain Ideas | Why It Works |
| :--- | :--- | :--- | :--- |
| **Veyra** | *Veil + Era* (private, fleeting moments) | `veyra.app`, `veyra.chat`, `getveyra.com` | Short (5 letters), sleek, easy to pronounce globally, feels premium like Instagram. |
| **Zephro** | *Zephyr* (a light breeze that passes quickly) | `zephro.app`, `zephro.io`, `zephro.live` | Captures Snapchat's disappearing nature with a punchy, modern tech sound. |
| **Flimz** | *Film + Glimpse* (quick visual snaps) | `flimz.app`, `flimz.social`, `useflimz.com` | Playful, Gen-Z friendly, very memorable for camera/snap-first apps. |
| **Klipra** | *Clip + Aura* | `klipra.app`, `klipra.io`, `klipra.chat` | Distinct and unused-sounding; great for video calls, screen shares, and snaps. |
| **Nuvio** | *New + View* | `nuvio.app`, `nuvio.chat`, `nuvio.social` | Clean, minimal, easy to spell, works well as a verb ("Nuvio me"). |
| **Glimr** | *Glimmer* (brief flash of light) | `glimr.app`, `glimr.live`, `glimr.chat` | Directly evokes disappearing snaps and quick live calls. |

> **Recommendation:** **Veyra** (`veyra.app` / `veyra.chat`) or **Zephro** (`zephro.app` / `zephro.live`) stand out as the most balanced between Instagram's sleek social feel and Snapchat's disappearing-moment identity. *(Note: Check live domain registrar availability before purchasing.)*

---

## 2. Core Feature Revision & Functional Requirements

1. **Instagram-Style Follow & Confirm Social Graph**
   - Users can search for other users by username or display name.
   - Sending a follow creates a `pending` follow request (private-by-default model, or configurable per user).
   - Target user receives a real-time notification and can **Confirm (Accept)** or **Decline** the request.
   - **Interaction Gate:** Users can only chat, react, view snaps/stories, or initiate voice/video/screen-share calls with users where an `accepted` follow relationship exists.

2. **Snapchat-Style Ephemeral Database (Disappearing Everything)**
   - **Disappearing Messages:** Support for *Delete After Viewing* (view-once / vanish on read + socket ack) and *Timed Expiration* (e.g., 10s, 1m, 1h, 24h).
   - **Disappearing Snaps & Stories:** Photo/video snaps and 24-hour stories that automatically expire.
   - **MongoDB TTL + Real-Time Purge:**
     - MongoDB TTL indexes (`expireAfterSeconds: 0` on `expiresAt`) automatically purge expired documents from the database.
     - Because MongoDB's TTL background monitor runs roughly every 60 seconds, all API queries also filter `expiresAt > now` (or `null`), and Socket.IO emits instant `message:expired` / `snap:expired` events so items vanish immediately in the UI.
     - Media files associated with expired snaps/messages are cleaned up from storage via a scheduled/triggered cleanup routine.

3. **Real-Time Chat & Emoji Reactions**
   - 1-on-1 real-time messaging over Socket.IO (text, snaps, typing indicators, online/offline presence, read/viewed receipts).
   - **Emoji Reactions:** Users can react to any active message or snap with emojis (toggleable per user, e.g., ❤️ 😂 🔥 👍 😮), synced live via Socket.IO.

4. **WebRTC Voice Call, Video Call & Screen Share**
   - **Signaling:** Socket.IO handles call invitations (`call:offer`), acceptance (`call:answer`), rejection/busy (`call:reject`), ICE candidates (`call:ice-candidate`), and hangup (`call:end`).
   - **Media:** Native WebRTC `RTCPeerConnection` with `navigator.mediaDevices.getUserMedia` (mic & camera).
   - **Screen Share:** `navigator.mediaDevices.getDisplayMedia` + `RTCRtpSender.replaceTrack()` allows seamless switching between camera and screen share mid-call without dropping the connection.

---

## 3. System Architecture & Tech Stack

```text
innap/
├── client/                  # React (Vite) Frontend
│   ├── src/
│   │   ├── api/             # Axios/Fetch REST client + JWT interceptor
│   │   ├── context/         # AuthContext, SocketContext, CallContext
│   │   ├── components/      # ChatWindow, CallModal, EmojiPicker, FollowRequests, StoryBar
│   │   ├── pages/           # Login, Register, Feed/Home, Chat, Explore, Profile
│   │   └── hooks/           # useWebRTC, useEphemeralTimer
│   └── package.json
├── server/                  # Node.js + Express + Socket.IO Backend
│   ├── config/              # db.js (MongoDB), env.js
│   ├── models/              # User, Follow, Conversation, Message, Story, CallLog
│   ├── middleware/          # authMiddleware (JWT), followGateMiddleware, uploadMiddleware
│   ├── routes/              # auth, users, follows, messages, stories
│   ├── sockets/             # socketHandler.js (chat, presence, reactions, WebRTC signaling)
│   ├── utils/               # mediaCleanup.js (unlink expired files)
│   └── server.js
└── progress-log.md          # This plan & live progress tracker
```

### MongoDB Schema Design (Ephemeral-First)
- **`User`**: `username` (unique), `email` (unique), `passwordHash`, `displayName`, `avatarUrl`, `bio`, `isPrivate` (default `true`), `isOnline`, `lastSeen`.
- **`Follow`**: `follower` (ObjectId -> User), `following` (ObjectId -> User), `status` (`pending` | `accepted`), `createdAt`. Unique index on `(follower, following)`.
- **`Conversation`**: `participants` (`[ObjectId]`), `disappearingMode` (`after_view` | `24h` | `10s` | `off`), `lastMessageAt`.
- **`Message`**: `conversationId`, `sender`, `type` (`text` | `snap` | `system`), `content`, `mediaUrl`, `viewedBy` (`[{ userId, viewedAt }]`), `reactions` (`[{ userId, emoji }]`), `expiresAt` (**TTL Index**: `{ expiresAt: 1 }, { expireAfterSeconds: 0 }`).
- **`Story`**: `author`, `mediaUrl`, `mediaType` (`image` | `video`), `caption`, `viewers` (`[ObjectId]`), `reactions` (`[{ userId, emoji }]`), `expiresAt` (**TTL Index**: 24h).
- **`CallLog`**: `caller`, `callee`, `callType` (`voice` | `video`), `status` (`ringing` | `accepted` | `rejected` | `missed` | `ended`), `durationSec`, `expiresAt` (**TTL Index**: e.g. 24h so even call history stays ephemeral).

---

## 4. Step-by-Step Implementation Plan

- [x] **Phase 0: Environment & Project Scaffolding**
  - Initialize `server/` (Express, Mongoose, Socket.IO, JWT, bcryptjs, multer, cors, dotenv) and `client/` (Vite + React, Tailwind CSS, react-router-dom, socket.io-client, lucide-react).
  - Configure MongoDB connection and `.env` templates.
- [x] **Phase 1: Authentication & User Profiles**
  - User registration, login, JWT auth middleware, `/api/auth/me`, profile update & avatar upload, user search.
- [x] **Phase 2: Instagram-Style Follow & Confirm System**
  - Follow request endpoint (`POST /api/follows/:userId`), Accept/Decline (`PATCH /api/follows/:followId/accept`, `DELETE /api/follows/:followId`), Followers/Following/Pending lists, and the `canInteract` social gate helper.
- [x] **Phase 3: Real-Time Ephemeral Chat & Emoji Reactions**
  - Conversation creation (gated by accepted follow), Socket.IO room joining, sending text/ephemeral messages, view-once & timed TTL expiration, live emoji reaction toggle (`message:react`), instant UI removal on expiry.
- [x] **Phase 4: Snapchat-Style Snaps & 24h Stories**
  - Upload photo/video snaps and stories, view-once snap modal, 24h story ring bar (only visible to confirmed followers), viewer list & story emoji reactions, automatic file cleanup for expired media.
- [x] **Phase 5: WebRTC Voice Call, Video Call & Screen Share**
  - `CallContext` + `useWebRTC` hook: outgoing/incoming call modal, ringtone/status, audio mute, camera toggle, screen share (`getDisplayMedia` + `replaceTrack`), and hangup cleanup.
- [x] **Phase 6: UI/UX Polish & End-to-End Verification**
  - Responsive modern dark/glassmorphic UI, error/edge-case handling (disconnects, declined calls, expired media), and full end-to-end testing of all flows.

---

## 5. Progress Log

| Date | Phase | Summary of Work | Status |
| :--- | :--- | :--- | :--- |
| 2026-12-15 | Planning & Research | Revised requirements, researched ephemeral MongoDB TTL + WebRTC screen share + follow-gate architecture, proposed brand/domain names, and created `progress-log.md`. | ✅ Done |
| 2026-12-15 | Phase 0 | Scaffolded `server/` (Express, Socket.IO, Mongoose + memory fallback) and `client/` (Vite, React, Tailwind CSS). | ✅ Done |
| 2026-12-15 | Phase 1 | Implemented JWT auth, User model, profile update/search, AuthContext, AuthPage, and passing integration tests. | ✅ Done |
| 2026-12-15 | Phase 2 | Implemented Follow model, `canInteract` social gate, follow request/accept/decline routes, enriched user search, and passing tests. | ✅ Done |
| 2026-12-15 | Phase 3 | Implemented Conversation & TTL Message models, ephemeral chat routes, emoji reactions, Socket.IO handler (chat, presence, typing, WebRTC signaling), and passing tests. | ✅ Done |
| 2026-12-15 | Phase 4 | Implemented Story model (24h MongoDB TTL), follow-gated stories feed, view tracking, emoji reactions, and passing integration tests. | ✅ Done |
| 2026-12-15 | Phase 5 | Built SocketContext, CallContext (WebRTC voice/video/screen-share), CallModal, StoryBar, ExplorePanel, ChatWindow, and HomePage. | ✅ Done |
| 2026-12-15 | Phase 6 | Updated `README.md` with setup/usage docs and verified all server integration tests + client production build. | ✅ Done |
| 2026-12-15 | Phase 7 | Added Admin-only Blue Verified Tick, Admin Bomb & Fun Effects (Confetti/Hearts/Fireworks/Glitch), Avatar & Cover (GIF/PNG/JPG + text), Username Fonts, App & Chat Themes, Block/Mute/Archive, and Group Chats (`5/5` tests + Vite build passing). | ✅ Done |
| 2026-12-15 | Phase 8 | Redesigned UI with Line & Wash (blue shades + butter light), dark elevation hierarchy, UX laws, RAM-only chat (zero DB storage for chats), 60%+ image/GIF compression (`sharp` + Canvas), gzip text compaction, 24h story file cleanup, and Save Video before expiry. | ✅ Done |
| 2026-12-15 | Phase 9 | Tuned high-quality 82% WebP/GIF compression, fixed WebRTC voice audio, video tracks & screen-share renegotiation, added PWA (`manifest.webmanifest` + `sw.js`), full mobile/tablet/desktop responsiveness, and Offline Web Bluetooth GATT Chat. | ✅ Done |
| 2026-12-15 | Phase 10 | Moved Admin creation to server-only CLI (`scripts/createAdmin.js`), and added Forgot/Reset Password with a strict max-5 resend limit per 24h (`6/6` tests + Vite build passing). | ✅ Done |
| 2026-12-15 | Phase 11 | Added Vercel (`client/vercel.json`, `VITE_API_URL`, `resolveMediaUrl`) and Render (`render.yaml`, multi-origin CORS) production deployment configs (`6/6` tests + Vite build passing). | ✅ Done |
| 2026-12-15 | Phase 12 | Added 10 fonts, 10 high-contrast themes, contrast fixes, PWA Download App button, Google Apps Script keep-alive, and Long-Press / Right-Click Message Menu (React, Pin, Delete). | ✅ Done |
| 2026-12-15 | Phase 13 | Stored compressed avatars/covers permanently in MongoDB Data URIs, added WebRTC camera fallback + Metered/Cloudflare TURN support, and added Terms & Conditions (`/terms`) + Privacy Policy (`/privacy`) pages with "Yes, I agree" login/signup consent and Settings links. | ✅ Done |
| 2026-12-15 | Phase 14 | Refined Line & Wash slate-blue/butter UI, full-screen chat with top-left Back arrow, incoming message popup/browser notifications, story click vs long-press profile, search privacy (hide unregistered/unsearched users), follower/following counts (`<=1000` digits, `>1000` `k`), hide-follow-lists toggle, and Admin fake follower/following boosts (`6/6` tests + Vite build passing). | ✅ Done |
| 2026-12-15 | Phase 15 | Added Instagram `+` extended emoji picker, dedicated `/media` viewer page (downloadable chat photos/videos, non-downloadable protection for others' PFPs & covers), Instagram/TikTok follow count formatting (`0–9,999` exact, `10K+`, `1M+`), shared disappearing timer sync, Discord-style mobile chat header & pill composer, voice messages with live loudness waveform bars, first-time permission prompts, and click-outside-to-close popovers/modals. | ✅ Done |
| 2026-12-16 | Phase 16 | Upgraded PWA to `vite-plugin-pwa` (Workbox precaching, `192x192` & `512x512` PNG + maskable icons, opening splash animation, offline auth persistence), added `AppToast` notifications with countdown loading bar + ServiceWorker OS notifications, searchable user profile previews before following, Admin total/verified/online counts (hiding user directory), editorial split `AuthPage`, strict `2+` char prefix search, and bordered `UserProfileCard`. | ✅ Done |

---

## 6. UI/UX Design System & Laws (Line & Wash · Blue Shades + Butter Light)

### Dark-Mode Elevation Rule (Front = Lighter)
> **Rule:** In dark mode, whatever is closer to the user's eyes is **lighter**. Backgrounds are darkest, cards/containers are lighter, interactive inputs/controls are lighter still, and popups/modals/menus are the lightest.

| Elevation Layer | Role | Hex / Token | Border (1px Hairline) |
| :--- | :--- | :--- | :--- |
| **Level 0 (Darkest)** | App Canvas / Backdrop | `#070B14` (`--bg-canvas`) | — |
| **Level 1** | Navigation Rail & Sidebar | `#0B1220` (`--bg-rail`) | `#18243C` (`--line-subtle`) |
| **Level 2** | Cards, Chat Containers, Message Rows | `#111B30` (`--bg-card`) | `#203050` (`--line-card`) |
| **Level 3** | Hover States, Inputs, Active Pills | `#172542` (`--bg-elevated`) | `#2A3E68` |
| **Level 4 (Lightest)** | Popups, Modals, Dropdowns, Profile Cards | `#1E2F54` (`--bg-popup`) | `#354F85` (`--line-popup`) |

### Line & Wash Color Palette
- **Shades of Blue:** Deep Abyss `#070B14`, Midnight Ink `#0B1220`, Slate Wash `#111B30`, Cerulean Mist `#38BDF8`, Electric Sky `#60A5FA`
- **Butter Light Accent (Primary CTAs & Highlights):** `#F6E27F` / `#FDE68A` (warm butter-light contrast against cool blue washes)
- **Alignment Rule:** Align items strictly **by line** (shared `1px` structural grid rails, consistent `16px`/`20px` baselines, and crisp hairline dividers—not arbitrary pixel offsets).

### Applied UX Laws
1. **Jakob's Law:** Familiar 3-zone messaging architecture (Left Global Icon Rail → Inbox/Connections List → Main Story + Chat Canvas).
2. **Hick's Law:** Progressive disclosure—secondary chat actions (Theme, Disappearing Timer, Mute, Archive, Block) live inside a clean **Chat Options** popover rather than crowding the header.
3. **Fitts's Law:** Generous `40px–44px` hit targets on primary navigation, call, send, and confirm actions.
4. **Von Restorff Effect:** Primary CTAs (Send, Video Call, Confirm Follow, New Group) stand out cleanly in **Butter Light** (`#F6E27F`) or **Cerulean Wash** (`#38BDF8`).
5. **Doherty Threshold (<400ms):** Snappy `150ms` transitions and immediate optimistic UI feedback on reactions, views, and theme switches.
6. **Miller's Law:** Max 3–5 grouped items per section with clear hairline dividers.
7. **Goal-Gradient Effect:** Clear onboarding/status cues (e.g., confirmed connection count, follow-request progress, disappearing timer badge).
8. **Aesthetic-Usability & Peak-End Rule:** Calm Line & Wash typography + memorable, delightful animations on Admin Bomb / Confetti / Hearts / Snap reveal.

---

## 7. Recent Feature Milestones (Phase 17)
- **Discord-style Avatar Decorations (22 styles):** `shy`, `boss_bear`, `cat_ears`, `dark_roses`, `industrial_bloom`, `crown`, `halo`, `devil_horns`, `sakura`, `cyber_ring`, `butter_glow`, `lightning`, `butterfly`, `frost`, `flame`, `galaxy`, `prism`, `leaf`, `headphones`, `wizard`, `hearts`, `glitch_frame` rendered via `DecoratedAvatar.jsx` across profile cards, chat headers, message rows, sidebars, and search results.
- **Profile Effects (20 styles):** `dark_roses`, `industrial_bloom`, `sakura_fall`, `starfield`, `aurora_wave`, `butter_shimmer`, `rain`, `snow`, `ember_rise`, `matrix_rain`, `lightning_storm`, `cyber_grid`, `fireflies`, `prism_beam`, `hearts_float`, `smoke_mist`, `confetti_burst`, `eclipse_ring`, `petal_drift`, `neon_scan` rendered via `ProfileEffectOverlay.jsx` in `UserProfileCard` and live-previewed in `ProfileModal`.
- **Persistence:** `avatarDecoration` and `profileEffect` stored on `User` model, returned in `toSafeJSON()` & message participant populations, and editable via `PATCH /api/users/me`.
- **iPhone & Multi-Device UX Polish:** Added `env(safe-area-inset-top)` / `env(safe-area-inset-bottom)` padding for iPhone Dynamic Island, Notch, and Home Indicator across headers, chat composer, and toast notifications; prevented iOS Safari auto-zoom on `<16px` inputs; replaced the narrow mobile side-rail with a thumb-friendly iOS Bottom Tab Bar (`< md`) and surfaced `StoryBar` in the mobile Messages view; fixed reaction popover clipping on narrow `375px` viewports.
- **TikTok / Video Profile Banners:** Added support for uploading MP4 / WebM / MOV video banners in `ProfileModal` with automatic client-side compression (`<= 720px`, `<= 12s`, `~450 kbps` via `MediaRecorder`), 4 MB server ceiling (`compressCoverToDataUri`), looping muted playback in `ProfileModal` and `UserProfileCard`, and full-screen playback in `MediaViewerPage`.
- **Interactive Photo & Video Cropper (`MediaCropModal.jsx`):** Added drag-to-pan, zoom (`1x–3x`), and video clip-start trimming (`<= 12s`) for both Profile Picture (`1:1` circle) and Cover Banner (`8:3` wide), exporting compressed WebP photos and cropped compressed WebM/MP4 video banners.
- **Snap Camera, Live Stories & Who-Saw List (`SnapCameraModal.jsx`, `StoryBar.jsx`, `stories.js`):** Added an in-app Snap Camera modal that preserves the selected camera (`user` vs `environment`) across captures/retakes and matches front-camera orientation without mirror-flipping; added live Socket.IO + reconnect/visibility sync (`story:new`, `story:view`, `story:react`) so snaps appear without reloading; populated `viewers` with user profiles and added an interactive **Seen by** list in the Story viewer.
- **YouTube Reels Interface (`ReelsFeed.jsx`, `Reel.js`, `reels.js`):** Added a vertical snap-scrolling YouTube Shorts/Reels feed tab in both the desktop rail and mobile bottom tab bar, with autoplay, mute toggle, live Socket.IO `reel:new` / `reel:like` / `reel:delete` updates, and an **Add Reel** modal accepting any YouTube Shorts or YouTube URL.
