# Chapsta

> **Chapsta** (*Chat + Snap + Insta*) — an ephemeral social, real-time chat, disappearing snaps/stories, and WebRTC voice/video/screen-share web app.

## Features
- **Instagram-Style Follow & Confirm Gate:** Private-by-default accounts. Send follow requests, confirm/decline incoming requests, and unlock chat, snaps, stories, and calls only with confirmed connections.
- **Snapchat-Style Ephemeral Database:** MongoDB TTL indexes (`expireAfterSeconds: 0`) automatically purge disappearing messages (`after_view`, `10s`, `1m`, `24h`) and 24-hour stories, paired with real-time Socket.IO expiration events.
- **Real-Time Chat & Emoji Reactions:** Instant messaging, typing indicators, online presence, disappearing photo/video snaps, and toggleable emoji reactions (`❤️ 😂 🔥 👍 😮`).
- **WebRTC Voice Call, Video Call & Screen Share:** Peer-to-peer audio/video calls with Socket.IO signaling, mute/camera toggles, and seamless live screen sharing (`getDisplayMedia` + `replaceTrack`).

## Tech Stack
- **Frontend:** React 19, Vite, Tailwind CSS v4, Socket.IO Client, Lucide Icons, WebRTC
- **Backend:** Node.js, Express, Socket.IO, JWT, Multer
- **Database:** MongoDB + Mongoose (with automatic in-memory MongoDB fallback in dev/test when local `mongod` is not running)

## Quick Start

### 1. Start the Backend
```bash
cd server
cp .env.example .env
npm install
npm run dev
```
*(Runs on `http://localhost:5000`. Uses `MONGO_URI` from `.env`, or automatically falls back to `mongodb-memory-server` in development.)*

### 2. Start the Frontend
```bash
cd client
npm install
npm run dev
```
*(Runs on `http://localhost:5173` and proxies `/api`, `/uploads`, and `/socket.io` to port `5000`.)*

### 3. Run Tests
```bash
cd server
npm test
```
