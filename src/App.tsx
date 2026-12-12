import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Eye,
  EyeOff,
  Music,
  Play,
  RefreshCw,
  RotateCcw,
  Shuffle,
  SkipForward,
  Trophy,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { CountryGiftGrid } from './components/CountryGiftGrid';
import { LiveGiftFeed } from './components/LiveGiftFeed';
import { RacetrackCanvas } from './components/RacetrackCanvas';
import { TikTokBridgeModal } from './components/TikTokBridgeModal';
import { TopGiftersBar } from './components/TopGiftersBar';
import { WinnerModal } from './components/WinnerModal';
import { COUNTRIES, DEFAULT_BROADCASTER, RACE_LENGTH_CONFIG } from './data/countries';
import {
  GifterEntry,
  GiftNotification,
  HorseState,
  RaceHistoryEntry,
  RaceLengthPreset,
  RacePhase,
  TikTokConnectionStatus,
  WsServerMessage,
} from './types/race';
import { ARABIC_PLAYLIST, arabicMusic } from './utils/arabicMusic';
import { raceAudio } from './utils/audio';

const WINS_STORAGE_KEY = 'grand_derby_country_wins_v1';

function loadSavedCountryWins(): Record<number, number> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(WINS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const clean: Record<number, number> = {};
    for (const c of COUNTRIES) {
      const val = Number(parsed[String(c.id)]);
      if (Number.isFinite(val) && val > 0) {
        clean[c.id] = Math.floor(val);
      }
    }
    return clean;
  } catch {
    return {};
  }
}

function createInitialHorses(): HorseState[] {
  return COUNTRIES.map((country, idx) => ({
    countryId: country.id,
    progress: 0,
    visualProgress: 0,
    velocity: 0,
    boostQueue: 0,
    giftCount: 0,
    lastBoostAt: 0,
    lastSender: null,
    stridePhase: idx * 0.65,
    rank: idx + 1,
    finishTimeMs: null,
  }));
}

const WS_STORAGE_KEY = 'grand_derby_ws_url_v1';

function getDefaultWsUrl(): string {
  const configured = import.meta.env.VITE_WS_URL;
  if (configured && typeof configured === 'string' && configured.trim().length > 0) {
    return configured.trim();
  }
  if (typeof window !== 'undefined') {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${protocol}//${window.location.host}/ws`;
  }
  return 'ws://localhost:3000/ws';
}

function normalizeWsUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return getDefaultWsUrl();
  const withProto = /^wss?:\/\//i.test(trimmed) || /^https?:\/\//i.test(trimmed)
    ? trimmed
    : `wss://${trimmed}`;
  try {
    const parsed = new URL(withProto);
    if (parsed.hostname.toLowerCase().includes('tiktok.com')) {
      return null;
    }
    if (parsed.protocol === 'https:') parsed.protocol = 'wss:';
    else if (parsed.protocol === 'http:') parsed.protocol = 'ws:';
    if (!parsed.pathname || parsed.pathname === '/') {
      parsed.pathname = '/ws';
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

function loadSavedWsUrl(): string {
  const fallback = getDefaultWsUrl();
  if (typeof window === 'undefined') return fallback;
  try {
    const saved = window.localStorage.getItem(WS_STORAGE_KEY);
    if (!saved) return fallback;
    return normalizeWsUrl(saved) || fallback;
  } catch {
    return fallback;
  }
}

function getApiUrlFromWs(wsEndpoint: string, apiPath: string): string {
  try {
    const parsed = new URL(wsEndpoint);
    const httpProto = parsed.protocol === 'wss:' ? 'https:' : 'http:';
    return `${httpProto}//${parsed.host}${apiPath}`;
  } catch {
    return apiPath;
  }
}

export default function App() {
  const [phase, setPhase] = useState<RacePhase>('PRE_RACE');
  const [raceNumber, setRaceNumber] = useState<number>(1);
  const [raceLength, setRaceLength] = useState<RaceLengthPreset>('DERBY');
  const [countdownValue, setCountdownValue] = useState<number | null>(null);
  const [elapsedSec, setElapsedSec] = useState<number>(0);

  const [horsesSnapshot, setHorsesSnapshot] = useState<HorseState[]>(() => createInitialHorses());
  const horsesRef = useRef<HorseState[]>(createInitialHorses());

  const [notifications, setNotifications] = useState<GiftNotification[]>([]);
  const [topGifters, setTopGifters] = useState<GifterEntry[]>([]);
  const giftersMapRef = useRef<Record<string, GifterEntry>>({});

  const [autoRestart, setAutoRestart] = useState<boolean>(true);
  const [autoNextCountdown, setAutoNextCountdown] = useState<number | null>(null);
  const [screenShareMode, setScreenShareMode] = useState<boolean>(false);
  const [muted, setMuted] = useState<boolean>(false);
  const [musicState, setMusicState] = useState(() => arabicMusic.getState());
  const [countryWins, setCountryWins] = useState<Record<number, number>>(() => loadSavedCountryWins());
  const [winnerCountryId, setWinnerCountryId] = useState<number | null>(null);
  const [raceHistory, setRaceHistory] = useState<RaceHistoryEntry[]>([]);
  const [stadiumImgError, setStadiumImgError] = useState<boolean>(false);

  // Real TikTok LIVE backend WebSocket state
  const [bridgeOpen, setBridgeOpen] = useState<boolean>(false);
  const [wsUrl, setWsUrl] = useState<string>(() => loadSavedWsUrl());
  const [wsConnected, setWsConnected] = useState<boolean>(false);
  const [broadcaster, setBroadcaster] = useState<string>(DEFAULT_BROADCASTER);
  const [tiktokStatus, setTiktokStatus] = useState<TikTokConnectionStatus>('Reconnecting');
  const [statusReason, setStatusReason] = useState<string | null>(null);

  const phaseRef = useRef<RacePhase>(phase);
  phaseRef.current = phase;
  const raceLengthRef = useRef<RaceLengthPreset>(raceLength);
  raceLengthRef.current = raceLength;
  const raceStartMsRef = useRef<number>(0);
  const seenGiftEventsRef = useRef<Set<string>>(new Set());

  const lengthConfig = RACE_LENGTH_CONFIG[raceLength];

  useEffect(() => {
    return arabicMusic.subscribe(setMusicState);
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(WINS_STORAGE_KEY, JSON.stringify(countryWins));
    } catch {
      // Ignore storage quota errors
    }
  }, [countryWins]);

  // Request screen Wake Lock while LIVE Share or racing on iPhone Safari
  useEffect(() => {
    if (!screenShareMode && phase !== 'RACING' && phase !== 'COUNTDOWN') return;
    let sentinel: { release: () => Promise<void> } | null = null;
    const nav = navigator as Navigator & {
      wakeLock?: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> };
    };
    if (nav.wakeLock) {
      nav.wakeLock
        .request('screen')
        .then((s) => {
          sentinel = s;
        })
        .catch(() => {});
    }
    return () => {
      if (sentinel) {
        sentinel.release().catch(() => {});
      }
    };
  }, [screenShareMode, phase]);

  const recomputeTopGifters = useCallback(() => {
    const sorted = Object.values(giftersMapRef.current)
      .sort((a, b) => {
        if (b.totalGifts !== a.totalGifts) return b.totalGifts - a.totalGifts;
        return a.lastGiftAt - b.lastGiftAt;
      })
      .slice(0, 3);
    setTopGifters(sorted);
  }, []);

  // Only real incoming mapped TikTok gift events invoke this handler
  const handleIncomingTikTokGift = useCallback(
    (msg: Extract<WsServerMessage, { type: 'gift' }>) => {
      if (phaseRef.current !== 'RACING') return;

      // Idempotency guard against duplicate WebSocket deliveries
      if (seenGiftEventsRef.current.has(msg.id)) return;
      seenGiftEventsRef.current.add(msg.id);
      if (seenGiftEventsRef.current.size > 1500) {
        const first = seenGiftEventsRef.current.values().next().value;
        if (first) seenGiftEventsRef.current.delete(first);
      }

      const country = COUNTRIES.find(
        (c) => c.id === msg.countryId && c.giftId === msg.giftId
      );
      if (!country) return;

      const giftCountDelta = Math.max(1, Number(msg.count) || 1);
      const boostPerGift = RACE_LENGTH_CONFIG[raceLengthRef.current].giftBoostPercent;
      const totalBoost = boostPerGift * giftCountDelta;
      const username = msg.username.startsWith('@') ? msg.username : `@${msg.username}`;
      const now = performance.now();

      const target = horsesRef.current.find((h) => h.countryId === country.id);
      if (target) {
        target.giftCount += giftCountDelta;
        target.boostQueue += totalBoost;
        target.lastBoostAt = now;
        target.lastSender = username;
      }

      const existing = giftersMapRef.current[username];
      if (existing) {
        existing.totalGifts += giftCountDelta;
        existing.lastCountryId = country.id;
        existing.lastGiftAt = Date.now();
        existing.countryCounts[country.id] =
          (existing.countryCounts[country.id] || 0) + giftCountDelta;
      } else {
        giftersMapRef.current[username] = {
          username,
          totalGifts: giftCountDelta,
          lastCountryId: country.id,
          lastGiftAt: Date.now(),
          countryCounts: { [country.id]: giftCountDelta },
        };
      }
      recomputeTopGifters();

      const notif: GiftNotification = {
        id: msg.id,
        username,
        countryId: country.id,
        countryCode: country.code,
        countryName: country.name,
        flagEmoji: country.flagEmoji,
        giftId: country.giftId,
        giftName: msg.giftName || country.giftName,
        giftImageUrl: country.giftImageUrl,
        boostPercent: boostPerGift,
        count: giftCountDelta,
        timestamp: msg.timestamp || Date.now(),
      };
      setNotifications((prev) => [notif, ...prev].slice(0, 24));
      setHorsesSnapshot([...horsesRef.current]);
      raceAudio.playGiftBoost();
    },
    [recomputeTopGifters]
  );

  // Automatic WebSocket connection to Node.js TikTok LIVE backend
  useEffect(() => {
    let active = true;
    let socket: WebSocket | null = null;
    let reconnectTimer: number | null = null;

    const connect = () => {
      if (!active) return;

      try {
        socket = new WebSocket(wsUrl);
      } catch {
        setWsConnected(false);
        setTiktokStatus('Offline');
        setStatusReason('Invalid WebSocket URL');
        return;
      }

      socket.onopen = () => {
        if (!active) return;
        setWsConnected(true);
      };

      socket.onmessage = (event) => {
        if (!active) return;
        try {
          const parsed = JSON.parse(event.data) as WsServerMessage;
          if (parsed.type === 'status') {
            setTiktokStatus(parsed.status);
            setBroadcaster(parsed.uniqueId || DEFAULT_BROADCASTER);
            setStatusReason(parsed.reason || null);
          } else if (parsed.type === 'gift') {
            handleIncomingTikTokGift(parsed);
          }
        } catch {
          // Ignore malformed frames
        }
      };

      socket.onclose = () => {
        if (!active) return;
        setWsConnected(false);
        setTiktokStatus('Reconnecting');
        setStatusReason('Reconnecting to live race backend...');
        reconnectTimer = window.setTimeout(connect, 3000);
      };

      socket.onerror = () => {
        if (!active) return;
        setWsConnected(false);
      };
    };

    connect();

    return () => {
      active = false;
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
      if (socket) socket.close();
    };
  }, [wsUrl, handleIncomingTikTokGift]);

  const reconnectBroadcaster = useCallback(async (username: string, roomId?: string) => {
    setTiktokStatus('Reconnecting');
    try {
      const apiUrl = getApiUrlFromWs(wsUrl, '/api/tiktok/reconnect');
      const res = await fetch(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, roomId }),
      });
      if (res.ok) {
        const data = (await res.json()) as { broadcaster?: string };
        if (data.broadcaster) {
          setBroadcaster(data.broadcaster.replace(/^@/, ''));
        }
      } else {
        setStatusReason('Backend API unavailable here — deploy Node.js backend (Render) and set its WSS URL');
      }
    } catch {
      setStatusReason('Failed to reach Node.js backend — static hosting (Netlify) has no /ws backend');
    }
  }, [wsUrl]);

  // Start a new race with 3-2-1 gate countdown & keep Arabic music playing
  const startNewRace = useCallback((incrementNumber = false) => {
    raceAudio.unlock();
    if (!arabicMusic.getState().playing) {
      arabicMusic.start();
    }
    const fresh = createInitialHorses();
    horsesRef.current = fresh;
    setHorsesSnapshot(fresh);
    setNotifications([]);
    giftersMapRef.current = {};
    setTopGifters([]);
    setElapsedSec(0);
    setWinnerCountryId(null);
    setAutoNextCountdown(null);

    if (incrementNumber) {
      setRaceNumber((n) => n + 1);
    }

    setPhase('COUNTDOWN');
    setCountdownValue(3);
    raceAudio.playCountdownBeep(false);
  }, []);

  const resetToGate = useCallback(() => {
    const fresh = createInitialHorses();
    horsesRef.current = fresh;
    setHorsesSnapshot(fresh);
    setNotifications([]);
    giftersMapRef.current = {};
    setTopGifters([]);
    setElapsedSec(0);
    setWinnerCountryId(null);
    setCountdownValue(null);
    setAutoNextCountdown(null);
    setPhase('PRE_RACE');
  }, []);

  const resetAllPoints = useCallback(() => {
    setCountryWins({});
    setRaceHistory([]);
    setRaceNumber(1);
    try {
      window.localStorage.removeItem(WINS_STORAGE_KEY);
    } catch {
      // Ignore
    }
  }, []);

  // Countdown sequence
  useEffect(() => {
    if (phase !== 'COUNTDOWN' || countdownValue === null) return;

    const timer = window.setTimeout(() => {
      if (countdownValue > 1) {
        const next = countdownValue - 1;
        setCountdownValue(next);
        raceAudio.playCountdownBeep(false);
      } else if (countdownValue === 1) {
        setCountdownValue(0);
        raceAudio.playCountdownBeep(true);
      } else {
        setCountdownValue(null);
        raceStartMsRef.current = performance.now();
        setPhase('RACING');
      }
    }, 700);

    return () => window.clearTimeout(timer);
  }, [phase, countdownValue]);

  // 60fps race physics loop — horses ONLY move forward on real TikTok gift boosts
  useEffect(() => {
    if (phase !== 'RACING') return;

    let rafId = 0;
    let lastFrame = performance.now();
    let lastUiSync = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastFrame) / 1000);
      lastFrame = now;

      const cfg = RACE_LENGTH_CONFIG[raceLength];
      const horses = horsesRef.current;
      let winner: HorseState | null = null;

      for (let i = 0; i < horses.length; i++) {
        const h = horses[i];

        // Smoothly consume queued boost from real incoming TikTok gift events
        let boostStep = 0;
        if (h.boostQueue > 0) {
          const drainRate = cfg.giftBoostPercent / 0.34;
          boostStep = Math.min(h.boostQueue, drainRate * dt);
          h.boostQueue -= boostStep;
        }

        // Small momentum carry only for horses that have received real gifts
        const giftMomentumStep = h.giftCount > 0 ? h.giftCount * 0.12 * dt : 0;

        if (boostStep > 0 || giftMomentumStep > 0) {
          h.progress = Math.min(100, h.progress + boostStep + giftMomentumStep);
        }

        h.visualProgress += (h.progress - h.visualProgress) * Math.min(1, dt * 16);
        if (boostStep > 0 || h.giftCount > 0) {
          h.stridePhase += dt * (boostStep > 0 ? 19 : 7 + Math.min(6, h.giftCount * 0.35));
        }

        if (h.progress >= 100 && h.finishTimeMs === null) {
          h.finishTimeMs = now - raceStartMsRef.current;
          if (!winner) winner = h;
        }
      }

      const ranked = [...horses].sort((a, b) => {
        if (b.progress !== a.progress) return b.progress - a.progress;
        if (b.giftCount !== a.giftCount) return b.giftCount - a.giftCount;
        return a.lastBoostAt - b.lastBoostAt;
      });
      ranked.forEach((h, idx) => {
        h.rank = idx + 1;
      });

      if (now - lastUiSync > 120) {
        lastUiSync = now;
        setElapsedSec((now - raceStartMsRef.current) / 1000);
        setHorsesSnapshot([...horses]);
      }

      if (winner) {
        const durationSec = (now - raceStartMsRef.current) / 1000;
        const winCountry = COUNTRIES.find((c) => c.id === winner!.countryId)!;
        setElapsedSec(durationSec);
        setHorsesSnapshot([...horses]);
        setWinnerCountryId(winCountry.id);
        setCountryWins((prev) => ({
          ...prev,
          [winCountry.id]: (prev[winCountry.id] || 0) + 1,
        }));
        setPhase('FINISHED');
        raceAudio.playVictoryFanfare();

        const topGifter = Object.values(giftersMapRef.current).sort(
          (a, b) => b.totalGifts - a.totalGifts
        )[0];

        setRaceHistory((prev) =>
          [
            {
              raceNumber,
              winnerCountryId: winCountry.id,
              winnerName: winCountry.name,
              winnerFlag: winCountry.flagEmoji,
              winnerHorse: winCountry.horseName,
              winnerGifts: winner!.giftCount,
              topGifter: topGifter ? topGifter.username : null,
              durationSec,
            },
            ...prev,
          ].slice(0, 8)
        );
        return;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [phase, raceLength, raceNumber]);

  // Endless race auto-restart countdown when race finishes
  useEffect(() => {
    if (phase !== 'FINISHED' || !autoRestart) {
      setAutoNextCountdown(null);
      return;
    }

    setAutoNextCountdown(4);
    const interval = window.setInterval(() => {
      setAutoNextCountdown((prev) => {
        if (prev === null) return null;
        if (prev <= 1) {
          window.clearInterval(interval);
          startNewRace(true);
          return null;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(interval);
  }, [phase, autoRestart, startNewRace]);

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    raceAudio.setMuted(next);
    if (!next) {
      raceAudio.unlock();
      if (!arabicMusic.getState().playing) {
        arabicMusic.start();
      }
    }
    arabicMusic.syncMuteState();
  };

  const toggleMusicPlayback = () => {
    raceAudio.unlock();
    if (musicState.playing) {
      arabicMusic.stop();
    } else {
      if (muted) {
        setMuted(false);
        raceAudio.setMuted(false);
      }
      arabicMusic.start();
      arabicMusic.syncMuteState();
    }
  };

  const leaderCountry = useMemo(() => {
    const top = [...horsesSnapshot].sort((a, b) => a.rank - b.rank)[0];
    return COUNTRIES.find((c) => c.id === top?.countryId) || COUNTRIES[0];
  }, [horsesSnapshot]);

  const totalGiftsInRace = useMemo(
    () => horsesSnapshot.reduce((sum, h) => sum + h.giftCount, 0),
    [horsesSnapshot]
  );

  const effectiveStatus: TikTokConnectionStatus = !wsConnected
    ? 'Reconnecting'
    : tiktokStatus;

  const statusDisplay =
    effectiveStatus === 'Connected'
      ? {
          label: 'Connected',
          icon: <Wifi className="w-3.5 h-3.5 text-emerald-300 shrink-0" />,
          classes: 'border-emerald-500/45 bg-emerald-500/15 text-emerald-200',
        }
      : effectiveStatus === 'Reconnecting'
        ? {
            label: 'Reconnecting',
            icon: <RefreshCw className="w-3.5 h-3.5 text-amber-300 animate-spin shrink-0" />,
            classes: 'border-amber-500/45 bg-amber-500/15 text-amber-200',
          }
        : {
            label: 'Offline',
            icon: <WifiOff className="w-3.5 h-3.5 text-slate-300 shrink-0" />,
            classes: 'border-slate-600/60 bg-slate-800/60 text-slate-200',
          };

  if (screenShareMode) {
    return (
      <div className="h-[100dvh] w-full bg-[#08120d] text-slate-100 pt-safe pb-safe flex flex-col overflow-hidden">
        <div className="flex-1 min-h-0 w-full max-w-[1100px] mx-auto px-1.5 pt-1.5 pb-2 sm:p-3 flex flex-col gap-1.5">
          <div className="flex-1 min-h-0 relative">
            <RacetrackCanvas
              horsesRef={horsesRef}
              phase={phase}
              raceLength={raceLength}
              countdownValue={countdownValue}
              countryWins={countryWins}
              winnerCountryId={winnerCountryId}
              autoNextCountdown={autoNextCountdown}
              screenShareMode
            />

            {/* Centered Start trigger only before first race begins */}
            {phase === 'PRE_RACE' && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <button
                  type="button"
                  onClick={() => startNewRace(false)}
                  className="pointer-events-auto min-h-[48px] px-6 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-sm shadow-2xl flex items-center gap-2 cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>Start Endless LIVE Race</span>
                </button>
              </div>
            )}
          </div>

          {/* Left-aligned discreet controls cleanly below lane 10 without covering BRA or GOAT */}
          <div className="flex items-center justify-start gap-1.5 shrink-0 opacity-80 hover:opacity-100 transition-opacity">
            <button
              type="button"
              onClick={toggleMute}
              aria-label={muted ? 'Unmute Arabic music and SFX' : 'Mute audio'}
              className="min-h-[34px] min-w-[34px] rounded-lg border border-emerald-800/80 bg-[#0d2117] flex items-center justify-center text-slate-200 cursor-pointer"
            >
              {muted ? (
                <VolumeX className="w-4 h-4 text-slate-400" />
              ) : (
                <Volume2 className="w-4 h-4 text-amber-300" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setScreenShareMode(false)}
              aria-label="Exit LIVE Share mode"
              className="min-h-[34px] min-w-[34px] rounded-lg border border-emerald-800/80 bg-[#0d2117] flex items-center justify-center text-slate-200 cursor-pointer"
            >
              <EyeOff className="w-4 h-4 text-amber-300" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#08120d] text-slate-100 pt-safe pb-safe">
      {/* Compact Broadcast Top Bar */}
      <header className="sticky top-0 z-30 border-b border-emerald-900/70 bg-[#08120d]/95 backdrop-blur-md">
        <div className="max-w-[1440px] mx-auto px-3 sm:px-5 h-13 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="font-display text-lg sm:text-xl font-extrabold tracking-wide uppercase text-white whitespace-nowrap">
              Grand Derby Live
            </span>
            <span className="hidden md:inline text-xs text-slate-400 whitespace-nowrap">
              @{broadcaster} · Race #{raceNumber} · {lengthConfig.distanceLabel} · {elapsedSec.toFixed(1)}s
            </span>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setBridgeOpen(true)}
              aria-label={`TikTok LIVE status: ${statusDisplay.label}`}
              className={`min-h-[40px] px-2.5 sm:px-3 rounded-lg border text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${statusDisplay.classes}`}
            >
              {statusDisplay.icon}
              <span>{statusDisplay.label}</span>
            </button>

            <button
              type="button"
              onClick={toggleMute}
              aria-label={muted ? 'Unmute race audio' : 'Mute race audio'}
              className="min-h-[40px] min-w-[40px] rounded-lg border border-emerald-800/70 bg-[#0d2117] hover:bg-[#143022] flex items-center justify-center text-slate-200 transition-colors cursor-pointer"
            >
              {muted ? <VolumeX className="w-4 h-4 text-slate-400" /> : <Volume2 className="w-4 h-4 text-amber-300" />}
            </button>

            <button
              type="button"
              onClick={() => setScreenShareMode((v) => !v)}
              className={`min-h-[40px] px-2.5 sm:px-3 rounded-lg border text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                screenShareMode
                  ? 'border-amber-400/60 bg-amber-400 text-slate-950'
                  : 'border-emerald-800/70 bg-[#0d2117] hover:bg-[#143022] text-slate-100'
              }`}
            >
              {screenShareMode ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">
                {screenShareMode ? 'Exit Share' : 'LIVE Share'}
              </span>
            </button>

            {phase === 'PRE_RACE' || phase === 'FINISHED' ? (
              <button
                type="button"
                onClick={() => startNewRace(phase === 'FINISHED')}
                className="min-h-[40px] px-3 sm:px-3.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-semibold text-xs flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Start Race</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={resetToGate}
                className="min-h-[40px] px-3 rounded-lg border border-emerald-800/70 bg-[#0d2117] hover:bg-[#143022] text-slate-200 font-semibold text-xs flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-[1440px] mx-auto px-3 sm:px-5 py-3 sm:py-4 space-y-3">
        {/* Mobile compact race stats line */}
        <div className="flex md:hidden items-center justify-between text-xs text-slate-400 px-1 tabular-nums">
          <span>
            @{broadcaster} · Race #{raceNumber} · {lengthConfig.distanceLabel}
          </span>
          <span>
            Lead: {leaderCountry.flagEmoji} {leaderCountry.code} · {elapsedSec.toFixed(1)}s
          </span>
        </div>

        {/* Pre-race Stadium Banner */}
        {phase === 'PRE_RACE' && !screenShareMode && (
          <section className="relative rounded-xl overflow-hidden border border-emerald-900/70 bg-[#0d2117]">
            {!stadiumImgError && (
              <img
                src="/src/assets/images/derby_stadium_backdrop_1797062409230.jpg"
                alt="International Turf Derby Stadium"
                referrerPolicy="no-referrer"
                onError={() => setStadiumImgError(true)}
                className="w-full h-36 sm:h-44 object-cover"
              />
            )}
            <div
              className={`${
                stadiumImgError
                  ? 'p-5 bg-[#0e261a]'
                  : 'absolute inset-0 bg-gradient-to-t from-[#08120d] via-[#08120d]/70 to-black/25 p-4 sm:p-6 flex flex-col justify-end'
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                <div className="max-w-xl">
                  <p className="text-xs text-amber-300 font-medium">
                    @{broadcaster} TikTok LIVE · Equal +{lengthConfig.giftBoostPercent}% Boost Per Mapped Gift
                  </p>
                  <h1 className="font-display text-2xl sm:text-4xl font-extrabold uppercase tracking-wide text-white leading-tight mt-0.5 text-balance">
                    10-Country TikTok LIVE Horse Derby
                  </h1>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => startNewRace(false)}
                    className="min-h-[44px] px-5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-sm flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    <span>Open Starting Gates</span>
                  </button>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Main Broadcast Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
          <div className="lg:col-span-8 space-y-3">
            <div className="lg:hidden">
              <TopGiftersBar topGifters={topGifters} compact />
            </div>

            <LiveGiftFeed
              notifications={notifications}
              broadcaster={broadcaster}
              maxItems={2}
              variant="toast"
            />

            <RacetrackCanvas
              horsesRef={horsesRef}
              phase={phase}
              raceLength={raceLength}
              countdownValue={countdownValue}
              countryWins={countryWins}
              winnerCountryId={winnerCountryId}
              autoNextCountdown={autoNextCountdown}
              screenShareMode={false}
            />

            <CountryGiftGrid
              horses={horsesSnapshot}
              countryWins={countryWins}
              boostPercent={lengthConfig.giftBoostPercent}
              screenShareMode={screenShareMode}
            />
          </div>

          <aside className="lg:col-span-4 space-y-3">
            <div className="hidden lg:block">
              <TopGiftersBar topGifters={topGifters} />
            </div>

            {/* Race Telemetry Summary */}
            <section className="rounded-xl border border-emerald-900/70 bg-[#0d2117] p-3">
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-lg bg-[#091811] border border-emerald-900/50 py-2 px-1">
                  <p className="text-[10px] text-slate-400">Leader</p>
                  <p className="font-display text-base font-bold text-amber-300 mt-0.5 truncate">
                    {leaderCountry.flagEmoji} {leaderCountry.code}
                  </p>
                </div>
                <div className="rounded-lg bg-[#091811] border border-emerald-900/50 py-2 px-1">
                  <p className="text-[10px] text-slate-400">Real Gifts</p>
                  <p className="font-mono text-base font-bold text-white tabular-nums mt-0.5">
                    {totalGiftsInRace}
                  </p>
                </div>
                <div className="rounded-lg bg-[#091811] border border-emerald-900/50 py-2 px-1">
                  <p className="text-[10px] text-slate-400">Race Time</p>
                  <p className="font-mono text-base font-bold text-emerald-300 tabular-nums mt-0.5">
                    {elapsedSec.toFixed(1)}s
                  </p>
                </div>
              </div>
            </section>

            {/* Full Live Gift Notifications Panel */}
            <LiveGiftFeed
              notifications={notifications}
              broadcaster={broadcaster}
              maxItems={6}
              variant="panel"
            />

            {/* Host & Streamer Controls (hidden in LIVE Share mode) */}
            {!screenShareMode && (
              <section
                aria-label="Host Controls"
                className="rounded-xl border border-emerald-900/70 bg-[#0d2117] p-3 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display text-sm sm:text-base font-bold tracking-wide text-slate-100 uppercase">
                    Live Stream Controls
                  </h2>
                  <button
                    type="button"
                    onClick={() => setBridgeOpen(true)}
                    className={`min-h-[36px] px-2.5 rounded-lg border text-xs font-medium flex items-center gap-1.5 cursor-pointer ${statusDisplay.classes}`}
                  >
                    {statusDisplay.icon}
                    <span>@{broadcaster}</span>
                  </button>
                </div>

                {/* Live Connection Details */}
                <div className="rounded-lg border border-emerald-900/60 bg-[#091811] px-3 py-2 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <p className="text-slate-200 font-medium truncate">
                      Status: {effectiveStatus}
                    </p>
                    <p className="text-[11px] text-slate-400 truncate">
                      {statusReason || 'Only real incoming mapped TikTok gifts move horses'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void reconnectBroadcaster(broadcaster)}
                    className="min-h-[36px] px-2.5 rounded-md border border-emerald-800 bg-[#0d2117] hover:bg-[#143022] text-amber-300 text-xs font-semibold whitespace-nowrap cursor-pointer"
                  >
                    Reconnect
                  </button>
                </div>

                {/* Race Distance Preset */}
                <div>
                  <span className="block text-[11px] text-slate-400 mb-1.5">
                    Race Distance & Equal Boost
                  </span>
                  <div className="grid grid-cols-3 gap-1.5 p-1 rounded-lg bg-[#091811] border border-emerald-900/60">
                    {(['SPRINT', 'DERBY', 'GRAND_PRIX'] as RaceLengthPreset[]).map((preset) => {
                      const cfg = RACE_LENGTH_CONFIG[preset];
                      const active = raceLength === preset;
                      return (
                        <button
                          key={preset}
                          type="button"
                          disabled={phase === 'RACING' || phase === 'COUNTDOWN'}
                          onClick={() => setRaceLength(preset)}
                          className={`min-h-[40px] rounded-md text-xs font-semibold transition-colors whitespace-nowrap px-2 cursor-pointer ${
                            active
                              ? 'bg-amber-400 text-slate-950'
                              : 'text-slate-300 hover:text-white'
                          } disabled:opacity-60`}
                        >
                          {cfg.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 108-Track Continuous Arabic Background Music */}
                <div className="rounded-lg border border-emerald-900/60 bg-[#091811] p-2.5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <Music className="w-4 h-4 text-amber-300 shrink-0" />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-slate-100 truncate">
                          #{String(musicState.track.number).padStart(3, '0')}/{ARABIC_PLAYLIST.length} · {musicState.track.title}
                        </p>
                        <p className="text-[10px] text-slate-400 truncate">
                          Maqam {musicState.track.maqam} · {musicState.track.iqa} · {musicState.track.bpm} BPM
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={toggleMusicPlayback}
                      className={`min-h-[34px] px-2.5 rounded-md text-[11px] font-semibold whitespace-nowrap cursor-pointer ${
                        musicState.playing
                          ? 'bg-emerald-500/20 border border-emerald-500/40 text-emerald-200'
                          : 'bg-amber-400 text-slate-950'
                      }`}
                    >
                      {musicState.playing ? 'Playing' : 'Play'}
                    </button>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        raceAudio.unlock();
                        arabicMusic.nextTrack();
                      }}
                      className="flex-1 min-h-[34px] rounded-md border border-emerald-800/70 bg-[#0d2117] hover:bg-[#143022] text-slate-200 text-[11px] font-medium flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <SkipForward className="w-3.5 h-3.5 text-amber-300" />
                      <span>Next Track</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => arabicMusic.setShuffle(!musicState.shuffle)}
                      className={`min-h-[34px] px-3 rounded-md border text-[11px] font-medium flex items-center justify-center gap-1.5 cursor-pointer ${
                        musicState.shuffle
                          ? 'border-amber-400/60 bg-amber-400/15 text-amber-200'
                          : 'border-emerald-800/70 bg-[#0d2117] text-slate-300'
                      }`}
                    >
                      <Shuffle className="w-3.5 h-3.5" />
                      <span>Shuffle</span>
                    </button>
                  </div>
                </div>

                {/* Endless Auto-Restart Loop & Points Reset */}
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setAutoRestart((v) => !v)}
                    className={`min-h-[42px] rounded-lg border px-2.5 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                      autoRestart
                        ? 'border-amber-400/60 bg-amber-400/15 text-amber-200'
                        : 'border-emerald-900/70 bg-[#091811] text-slate-300 hover:text-white'
                    }`}
                  >
                    <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">
                      {autoRestart ? 'Endless Loop: On' : 'Endless Loop: Off'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={resetAllPoints}
                    className="min-h-[42px] rounded-lg border border-emerald-900/70 bg-[#091811] hover:border-red-400/50 text-slate-300 hover:text-red-200 px-2.5 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Trophy className="w-3.5 h-3.5 shrink-0 text-amber-300" />
                    <span className="truncate">Reset Points</span>
                  </button>
                </div>
              </section>
            )}

            {/* Recent Winners History */}
            {raceHistory.length > 0 && !screenShareMode && (
              <section className="rounded-xl border border-emerald-900/70 bg-[#0d2117] p-3">
                <h2 className="font-display text-sm font-bold tracking-wide text-slate-100 uppercase mb-2">
                  Recent Winners
                </h2>
                <ul className="space-y-1.5">
                  {raceHistory.slice(0, 4).map((item) => (
                    <li
                      key={item.raceNumber}
                      className="flex items-center justify-between text-xs border-b border-emerald-900/50 pb-1.5 last:border-b-0 last:pb-0"
                    >
                      <span className="text-slate-200 truncate">
                        #{item.raceNumber} · {item.winnerFlag} {item.winnerName}
                      </span>
                      <span className="font-mono text-[11px] text-amber-300 tabular-nums shrink-0 ml-2">
                        ★{countryWins[item.winnerCountryId] || 1} pts · {item.durationSec.toFixed(1)}s
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </aside>
        </div>
      </main>

      {/* Official Winner Podium Modal (only outside LIVE Share mode; LIVE Share shows in-track banner) */}
      {phase === 'FINISHED' && !screenShareMode && (
        <WinnerModal
          horses={horsesSnapshot}
          countryWins={countryWins}
          topGifters={topGifters}
          raceNumber={raceNumber}
          durationSec={elapsedSec}
          autoNextCountdown={autoNextCountdown}
          onPlayAgain={() => startNewRace(true)}
        />
      )}

      {/* TikTok LIVE Backend Connector Modal */}
      <TikTokBridgeModal
        isOpen={bridgeOpen}
        broadcaster={broadcaster}
        tiktokStatus={effectiveStatus}
        statusReason={statusReason}
        wsConnected={wsConnected}
        wsUrl={wsUrl}
        onReconnectBroadcaster={(user, roomId) => {
          void reconnectBroadcaster(user, roomId);
        }}
        onUpdateWsUrl={(nextUrl) => {
          const normalized = normalizeWsUrl(nextUrl);
          if (!normalized) {
            setStatusReason('Do not paste a TikTok link in Backend WebSocket URL — paste wss://your-backend.onrender.com/ws instead.');
            return;
          }
          setWsUrl(normalized);
          try {
            if (normalized === getDefaultWsUrl()) {
              window.localStorage.removeItem(WS_STORAGE_KEY);
            } else {
              window.localStorage.setItem(WS_STORAGE_KEY, normalized);
            }
          } catch {
            // Ignore storage errors
          }
        }}
        onClose={() => setBridgeOpen(false)}
      />
    </div>
  );
}
