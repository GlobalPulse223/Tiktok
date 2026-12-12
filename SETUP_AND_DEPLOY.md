# Grand Derby Live — Setup & Deployment Guide

This application connects to public TikTok LIVE rooms (defaulting to **@hammad_beta**) using `tiktok-live-connector` on Node.js 20+ and forwards real-time gift events over WebSockets (`/ws`) to the 10-country horse racing frontend.

> **No TikTok password or session cookie is required.** The backend connects strictly to public TikTok LIVE WebCast events using only the broadcaster username.

---

## 1. Requirements

- **Node.js 20.0.0 or higher** (Node 22+ recommended; `server.ts` runs directly with `node server.ts` on Node 22+, or via `tsx server.ts` on Node 20).
- **npm** (included with Node.js).

---

## 2. Local Development & Running

1. Install dependencies:
   ```bash
   npm install
   ```

2. (Optional) Create a `.env` file based on `.env.example`:
   ```env
   PORT=3000
   TIKTOK_USERNAME=hammad_beta
   ```

3. Start in development mode (Express + WebSocket + Vite on port `3000`):
   ```bash
   npm run dev
   ```

4. Build & run in production mode:
   ```bash
   npm run build
   NODE_ENV=production npm start
   ```
   *(On Node 20.x where native TypeScript stripping is unavailable, run `NODE_ENV=production npx tsx server.ts`.)*

---

## 3. Cloud Deployment (Render, Railway, or Docker)

Because TikTok LIVE gift streaming requires a persistent WebSocket connection (`/ws`), deploy on a persistent Node.js host (not serverless-only static hosting):

### Option A: Render.com (Included `render.yaml`)
1. Push this repository to GitHub.
2. Create a new **Blueprint** or **Web Service** in Render pointing to your repo (`render.yaml` is already configured).
3. Ensure `TIKTOK_USERNAME` is set to `hammad_beta` and `NODE_ENV` is `production`.
4. Render provides HTTPS (`https://...`) and WSS (`wss://.../ws`) automatically on the same domain, which works out of the box on iPhone Safari.

### Option B: Docker
```bash
docker build -t grand-derby-live .
docker run -p 3000:3000 -e TIKTOK_USERNAME=hammad_beta grand-derby-live
```

### Option C: Separate Frontend + Backend Hosting
If you host the static Vite frontend (`dist/`) separately from the Node.js backend, set `VITE_WS_URL` at build time:
```env
VITE_WS_URL=wss://your-backend-domain.com/ws
```

---

## 4. Connection Status & Live Race Rules

- **Connected**: `@hammad_beta` is live and the backend is receiving WebCast gift events.
- **Offline**: `@hammad_beta` is currently offline. The backend checks automatically every 25 seconds until the stream starts.
- **Reconnecting**: The WebSocket or TikTok room connection was interrupted and is reconnecting automatically.
- **Equal Gift Boost**: Every mapped gift ID gives the exact same boost (`+6.5%` Sprint / `+4.5%` Derby / `+3.0%` Grand Prix).
- **Unmapped Gifts Ignored**: Only the 10 mapped TikTok gift IDs move horses; all other TikTok gifts are ignored.
- **Real Gifts Only**: No fake or simulated test gifts are generated in live mode.

---

## 5. Streaming on iPhone Safari + TikTok LIVE

1. Open your deployed `https://...` URL in **iPhone Safari**.
2. Tap **Start Race** (this also unlocks iOS Safari Web Audio for race chimes and victory fanfare).
3. Tap **LIVE Share** in the top bar to switch to the clean vertical broadcast layout.
4. Share your iPhone screen in TikTok LIVE Studio / TikTok Mobile Screen Share.
