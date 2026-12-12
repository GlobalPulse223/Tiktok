import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express from 'express';
import { WebSocketServer, WebSocket } from 'ws';
import {
  ControlEvent,
  IsLiveRouteConfig,
  RoomIdRouteConfig,
  TikTokLiveConnection,
  UserOfflineError,
  WebcastEvent,
} from 'tiktok-live-connector';
import { COUNTRIES, DEFAULT_BROADCASTER, GIFT_ID_TO_COUNTRY } from './src/data/countries.ts';
import type { TikTokConnectionStatus, WsServerMessage } from './src/types/race.ts';

dotenv.config();

// Disable paid Euler Stream Business-plan fallback routes unless a Sign API key is configured
if (!process.env.TIKTOK_SIGN_API_KEY) {
  RoomIdRouteConfig.skipFetchRoomIdFromEulerRoute = true;
  IsLiveRouteConfig.skipFetchRoomIdFromEulerRoute = true;
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

function sanitizeUsername(raw: unknown): string {
  if (typeof raw !== 'string') return DEFAULT_BROADCASTER;
  const cleaned = raw.trim().replace(/^@+/, '');
  if (!/^[a-zA-Z0-9_.]{2,32}$/.test(cleaned)) {
    return DEFAULT_BROADCASTER;
  }
  return cleaned;
}

function sanitizeRoomId(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.trim();
  if (!/^\d{10,24}$/.test(cleaned)) {
    return null;
  }
  return cleaned;
}

const ALLOWED_TIKTOK_HOSTS = new Set([
  'tiktok.com',
  'www.tiktok.com',
  'm.tiktok.com',
  'vm.tiktok.com',
  'vt.tiktok.com',
]);

async function resolveTikTokInput(
  rawUser: unknown,
  rawRoomOrUrl: unknown
): Promise<{ username: string; roomId: string | null }> {
  let username = rawUser ? sanitizeUsername(rawUser) : activeBroadcaster;
  const directId = sanitizeRoomId(rawRoomOrUrl);
  if (directId) {
    return { username, roomId: directId };
  }

  if (typeof rawRoomOrUrl === 'string' && /^https?:\/\//i.test(rawRoomOrUrl.trim())) {
    try {
      const parsed = new URL(rawRoomOrUrl.trim());
      if (ALLOWED_TIKTOK_HOSTS.has(parsed.hostname.toLowerCase())) {
        const res = await fetch(parsed.toString(), {
          redirect: 'follow',
          headers: {
            'User-Agent':
              'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
          },
          signal: AbortSignal.timeout(5000),
        });
        const finalUrl = res.url || '';
        const userMatch = finalUrl.match(/tiktok\.com\/@([a-zA-Z0-9_.]{2,32})/i);
        if (userMatch?.[1]) {
          username = sanitizeUsername(userMatch[1]);
        }
        const queryRoomMatch = finalUrl.match(/[?&](?:room_id|roomId)=(\d{10,24})/i);
        if (queryRoomMatch?.[1]) {
          return { username, roomId: queryRoomMatch[1] };
        }
        const html = await res.text();
        const htmlRoomMatch = html.match(/"roomId"\s*:\s*"(\d{10,24})"|"room_id"\s*:\s*"(\d{10,24})"/);
        const extractedId = htmlRoomMatch?.[1] || htmlRoomMatch?.[2] || null;
        return { username, roomId: extractedId };
      }
    } catch {
      // Fall back to sanitized username lookup
    }
  }

  return { username, roomId: null };
}

function formatConnectorError(err: unknown): string {
  if (err instanceof Error) {
    const withSub = err as Error & { requestErrs?: unknown[] };
    if (Array.isArray(withSub.requestErrs) && withSub.requestErrs.length > 0) {
      const subMsgs = withSub.requestErrs
        .map((e) => (e instanceof Error ? e.message : String(e)))
        .join(' | ');
      return `${err.message} (${subMsgs})`;
    }
    return err.message;
  }
  if (err && typeof err === 'object') {
    const obj = err as { info?: unknown; exception?: unknown; message?: unknown };
    const inner = obj.exception ? formatConnectorError(obj.exception) : '';
    const info = typeof obj.info === 'string' ? obj.info : '';
    const msg = typeof obj.message === 'string' ? obj.message : '';
    if (info && inner) return `${info}: ${inner}`;
    if (inner) return inner;
    if (msg) return msg;
    if (info) return info;
    try {
      return JSON.stringify(err);
    } catch {
      return 'Unknown connector error';
    }
  }
  return String(err);
}

let activeBroadcaster = sanitizeUsername(process.env.TIKTOK_USERNAME || DEFAULT_BROADCASTER);
let overrideRoomId: string | null = sanitizeRoomId(process.env.TIKTOK_ROOM_ID || '');
let connectionStatus: TikTokConnectionStatus = 'Reconnecting';
let currentRoomId: string | null = null;
let statusReason: string | undefined;
let activeTikTokClient: TikTokLiveConnection | null = null;
let reconnectTimer: NodeJS.Timeout | null = null;
let reconnectAttempts = 0;

// Bounded deduplication & streak delta tracking for TikTok gifts
const seenMessageIds = new Set<string>();
const activeStreakCounts = new Map<string, number>();

function trackSeenMessageId(msgId: string): boolean {
  if (!msgId) return true;
  if (seenMessageIds.has(msgId)) return false;
  seenMessageIds.add(msgId);
  if (seenMessageIds.size > 2000) {
    const oldest = seenMessageIds.values().next().value;
    if (oldest) seenMessageIds.delete(oldest);
  }
  return true;
}

const app = express();
app.use(express.json({ limit: '16kb' }));
app.use('/api', (req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') {
    res.sendStatus(204);
    return;
  }
  next();
});

const server = http.createServer(app);
const wss = new WebSocketServer({ noServer: true });

server.on('upgrade', (request, socket, head) => {
  const rawUrl = request.url || '/';
  const pathname = rawUrl.split('?')[0];
  if (pathname === '/ws') {
    wss.handleUpgrade(request, socket, head, (wsClient) => {
      wss.emit('connection', wsClient, request);
    });
  }
});

function broadcastMessage(payload: WsServerMessage): void {
  const serialized = JSON.stringify(payload);
  for (const client of wss.clients) {
    if (client.readyState === WebSocket.OPEN) {
      client.send(serialized);
    }
  }
}

function setStatus(
  nextStatus: TikTokConnectionStatus,
  reason?: string,
  roomId: string | null = currentRoomId
): void {
  connectionStatus = nextStatus;
  currentRoomId = roomId;
  statusReason = reason;
  broadcastMessage({
    type: 'status',
    status: connectionStatus,
    uniqueId: activeBroadcaster,
    roomId: currentRoomId,
    reason: statusReason,
  });
}

function clearReconnectTimer(): void {
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
}

function scheduleReconnect(delayMs: number, keepOfflineStatus = false): void {
  clearReconnectTimer();
  if (!keepOfflineStatus && connectionStatus !== 'Connected') {
    setStatus('Reconnecting', statusReason);
  }
  reconnectTimer = setTimeout(() => {
    void connectToTikTok(activeBroadcaster, keepOfflineStatus, overrideRoomId);
  }, delayMs);
}

async function connectToTikTok(
  uniqueId: string,
  silentOfflineCheck = false,
  explicitRoomId: string | null = overrideRoomId
): Promise<void> {
  clearReconnectTimer();

  if (activeTikTokClient) {
    try {
      await activeTikTokClient.disconnect();
    } catch {
      // Ignore cleanup errors during reconnect
    }
    activeTikTokClient = null;
  }

  activeBroadcaster = sanitizeUsername(uniqueId);
  overrideRoomId = explicitRoomId;

  if (!silentOfflineCheck) {
    setStatus('Reconnecting', `Connecting to @${activeBroadcaster}`, null);
  }

  const options: {
    processInitialData: boolean;
    fetchRoomInfoOnConnect: boolean;
    enableExtendedGiftInfo: boolean;
    apiKey?: string;
  } = {
    processInitialData: false,
    fetchRoomInfoOnConnect: !explicitRoomId,
    enableExtendedGiftInfo: true,
  };

  if (process.env.TIKTOK_SIGN_API_KEY) {
    options.apiKey = process.env.TIKTOK_SIGN_API_KEY;
  }

  const client = new TikTokLiveConnection(activeBroadcaster, options);
  activeTikTokClient = client;

  client.on(ControlEvent.CONNECTED, (state) => {
    if (activeTikTokClient !== client) return;
    reconnectAttempts = 0;
    const roomId = state?.roomId ? String(state.roomId) : explicitRoomId;
    console.log(`[TikTok LIVE] Connected to @${activeBroadcaster} (room ${roomId || 'unknown'})`);
    setStatus('Connected', undefined, roomId);
  });

  client.on(ControlEvent.DISCONNECTED, (ev) => {
    if (activeTikTokClient !== client) return;
    console.log(`[TikTok LIVE] Disconnected from @${activeBroadcaster}:`, ev?.reason || ev?.code);
    if (connectionStatus !== 'Offline') {
      reconnectAttempts += 1;
      const backoff = Math.min(30000, 5000 * Math.pow(1.5, Math.min(reconnectAttempts, 4)));
      setStatus('Reconnecting', 'Connection interrupted, reconnecting', null);
      scheduleReconnect(backoff, false);
    }
  });

  client.on(WebcastEvent.STREAM_END, () => {
    if (activeTikTokClient !== client) return;
    console.log(`[TikTok LIVE] Stream ended for @${activeBroadcaster}`);
    setStatus('Offline', 'Broadcaster stream ended', null);
    scheduleReconnect(30000, true);
  });

  let isAttemptingConnect = true;

  client.on(ControlEvent.ERROR, (err) => {
    if (activeTikTokClient !== client) return;
    // Skip duplicate logging for connect() / room-lookup / offline notices already handled cleanly below
    if (isAttemptingConnect || client.isConnecting) {
      return;
    }
    const formatted = formatConnectorError(err);
    const lower = formatted.toLowerCase();
    if (
      lower.includes('error while connecting') ||
      lower.includes('failed to retrieve room id') ||
      lower.includes('failed to retrieve live status') ||
      lower.includes('sigi_state') ||
      lower.includes('19881007') ||
      lower.includes('user_not_found') ||
      lower.includes('offline')
    ) {
      return;
    }
    console.log(`[TikTok LIVE] Stream notice for @${activeBroadcaster}: ${formatted}`);
  });

  client.on(WebcastEvent.GIFT, (data) => {
    if (activeTikTokClient !== client) return;

    const giftId = Number(data.giftId);
    const mappedCountry = GIFT_ID_TO_COUNTRY.get(giftId);

    // Ignore any unmapped gifts strictly
    if (!mappedCountry) {
      return;
    }

    const msgId = data.common?.msgId ? String(data.common.msgId) : '';
    if (msgId && !trackSeenMessageId(msgId)) {
      return;
    }

    const rawSender =
      data.user?.displayId ||
      (data.user as { uniqueId?: string } | undefined)?.uniqueId ||
      data.user?.nickname ||
      'tiktok_viewer';
    const username = `@${String(rawSender).replace(/^@+/, '')}`;

    const isStreakable = data.gift?.type === 1 || data.gift?.combo === true;
    const repeatCount = Math.max(1, Number(data.repeatCount) || 1);
    const repeatEnd = Boolean(data.repeatEnd);
    let deltaCount = 1;

    if (isStreakable) {
      const streakKey = String(
        data.groupId || `${data.user?.id || username}:${giftId}`
      );
      const prevCount = activeStreakCounts.get(streakKey) || 0;
      deltaCount = Math.max(0, repeatCount - prevCount);
      if (repeatEnd) {
        activeStreakCounts.delete(streakKey);
      } else {
        activeStreakCounts.set(streakKey, repeatCount);
      }

      if (activeStreakCounts.size > 500) {
        const firstKey = activeStreakCounts.keys().next().value;
        if (firstKey) activeStreakCounts.delete(firstKey);
      }

      if (deltaCount <= 0) {
        return;
      }
    }

    const giftName = data.gift?.name || mappedCountry.giftName;
    const eventId = msgId || `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

    broadcastMessage({
      type: 'gift',
      id: eventId,
      giftId,
      countryId: mappedCountry.id,
      username,
      giftName,
      count: deltaCount,
      timestamp: Date.now(),
    });
  });

  try {
    await client.connect(explicitRoomId || undefined);
    isAttemptingConnect = false;
  } catch (err) {
    isAttemptingConnect = false;
    if (activeTikTokClient !== client) return;

    const formatted = formatConnectorError(err);
    const lower = formatted.toLowerCase();

    const isOfflineOrRoomUnavailable =
      err instanceof UserOfflineError ||
      (err instanceof Error && err.name === 'UserOfflineError') ||
      lower.includes('offline') ||
      lower.includes('not live') ||
      lower.includes('19881007') ||
      lower.includes('user_not_found') ||
      lower.includes('sigi_state') ||
      lower.includes('failed to retrieve room id') ||
      lower.includes('failed to retrieve live status');

    if (isOfflineOrRoomUnavailable) {
      reconnectAttempts = 0;
      const isCloudBlocked = lower.includes('sigi_state') || lower.includes('blocked by tiktok');
      const friendlyReason = isCloudBlocked
        ? `@${activeBroadcaster} offline or room lookup blocked on cloud IP (optional: set Room ID or run locally)`
        : `@${activeBroadcaster} is currently offline`;

      if (!silentOfflineCheck) {
        console.log(`[TikTok LIVE] ${friendlyReason}. Rechecking every 30s.`);
      }
      setStatus('Offline', friendlyReason, null);
      scheduleReconnect(30000, true);
    } else {
      reconnectAttempts += 1;
      const backoff = Math.min(30000, 6000 * Math.pow(1.5, Math.min(reconnectAttempts, 4)));
      console.log(`[TikTok LIVE] Reconnecting to @${activeBroadcaster} in ${Math.round(backoff / 1000)}s: ${formatted}`);
      setStatus('Reconnecting', formatted, null);
      scheduleReconnect(backoff, false);
    }
  }
}

wss.on('connection', (socket) => {
  const snapshot: WsServerMessage = {
    type: 'status',
    status: connectionStatus,
    uniqueId: activeBroadcaster,
    roomId: currentRoomId,
    reason: statusReason,
  };
  socket.send(JSON.stringify(snapshot));
});

// REST Endpoints
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    status: connectionStatus,
    broadcaster: `@${activeBroadcaster}`,
    roomId: currentRoomId,
    mappedCountries: COUNTRIES.length,
    nodeVersion: process.version,
  });
});

app.get('/api/gift-mapping', (_req, res) => {
  res.json({
    broadcaster: `@${activeBroadcaster}`,
    gifts: COUNTRIES.map((c) => ({
      countryId: c.id,
      code: c.code,
      name: c.name,
      horseName: c.horseName,
      giftId: c.giftId,
      giftName: c.giftName,
      giftCoins: c.giftCoins,
      giftImageUrl: c.giftImageUrl,
    })),
  });
});

app.post('/api/tiktok/reconnect', async (req, res) => {
  const { username: nextUser, roomId: requestedRoomId } = await resolveTikTokInput(
    req.body?.username,
    req.body?.roomId
  );
  void connectToTikTok(nextUser, false, requestedRoomId);
  res.json({
    ok: true,
    broadcaster: `@${nextUser}`,
    roomId: requestedRoomId,
    status: 'Reconnecting',
  });
});

async function bootstrap(): Promise<void> {
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const hmrDisabled = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: hmrDisabled ? false : { server },
        ...(hmrDisabled ? { ws: false as const } : {}),
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Grand Derby Live server listening on http://0.0.0.0:${PORT} (Node ${process.version})`);
    void connectToTikTok(activeBroadcaster, false, overrideRoomId);
  });
}

void bootstrap();
