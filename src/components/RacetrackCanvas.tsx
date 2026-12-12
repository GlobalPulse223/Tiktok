import React, { useEffect, useRef } from 'react';
import { COUNTRIES } from '../data/countries';
import { HorseState, RaceLengthPreset, RacePhase } from '../types/race';
import { drawCountryFlag, drawGallopingHorse, TurfParticle } from '../utils/canvasDraw';

interface RacetrackCanvasProps {
  horsesRef: React.MutableRefObject<HorseState[]>;
  phase: RacePhase;
  raceLength: RaceLengthPreset;
  countdownValue: number | null;
  countryWins: Record<number, number>;
  winnerCountryId: number | null;
  autoNextCountdown: number | null;
  screenShareMode?: boolean;
  onLaneTap?: (countryId: number) => void;
}

interface TrackGeometry {
  width: number;
  height: number;
  dpr: number;
  isCompact: boolean;
  topHeaderH: number;
  bottomRailH: number;
  trackAreaH: number;
  laneH: number;
  horseScale: number;
  leftGutterW: number;
  rightGutterW: number;
  checkerSize: number;
  trackStartX: number;
  gateX: number;
  finishLineX: number;
  horseFinishX: number;
  raceSpanW: number;
  horseSpanW: number;
}

function computeGeometry(width: number, height: number, dpr: number): TrackGeometry {
  const isCompact = width < 520;
  const topHeaderH = isCompact ? 24 : 28;
  const bottomRailH = 12;
  const trackAreaH = height - topHeaderH - bottomRailH;
  const laneH = trackAreaH / COUNTRIES.length;
  const horseScale = Math.max(0.68, Math.min(1.08, laneH / 36));

  const leftGutterW = isCompact ? 86 : 142;
  const rightGutterW = isCompact ? 54 : 84;
  const checkerSize = Math.max(4, Math.min(7, laneH * 0.28));
  const trackStartX = leftGutterW + Math.ceil(21 * horseScale) + 2;
  const gateX = trackStartX + Math.round(11 * horseScale);
  const finishLineX = width - rightGutterW - checkerSize * 2 - 4;
  const horseFinishX = finishLineX - Math.round(8 * horseScale);
  const raceSpanW = Math.max(70, finishLineX - gateX);
  const horseSpanW = Math.max(70, horseFinishX - trackStartX);

  return {
    width,
    height,
    dpr,
    isCompact,
    topHeaderH,
    bottomRailH,
    trackAreaH,
    laneH,
    horseScale,
    leftGutterW,
    rightGutterW,
    checkerSize,
    trackStartX,
    gateX,
    finishLineX,
    horseFinishX,
    raceSpanW,
    horseSpanW,
  };
}

export const RacetrackCanvas: React.FC<RacetrackCanvasProps> = ({
  horsesRef,
  phase,
  raceLength,
  countdownValue,
  countryWins,
  winnerCountryId,
  autoNextCountdown,
  screenShareMode = false,
  onLaneTap,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const bgCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const bgDirtyRef = useRef<boolean>(true);
  const particlesRef = useRef<TurfParticle[]>([]);
  const lastBoostSeenRef = useRef<Record<number, number>>({});
  const giftImagesRef = useRef<Map<number, HTMLImageElement>>(new Map());
  const phaseRef = useRef(phase);
  const countdownRef = useRef(countdownValue);
  const raceLengthRef = useRef(raceLength);
  const countryWinsRef = useRef(countryWins);
  const winnerCountryIdRef = useRef(winnerCountryId);
  const autoNextRef = useRef(autoNextCountdown);
  const screenShareRef = useRef(screenShareMode);
  const forceRedrawRef = useRef(true);

  phaseRef.current = phase;
  countdownRef.current = countdownValue;
  raceLengthRef.current = raceLength;
  countryWinsRef.current = countryWins;
  winnerCountryIdRef.current = winnerCountryId;
  autoNextRef.current = autoNextCountdown;
  screenShareRef.current = screenShareMode;
  forceRedrawRef.current = true;

  useEffect(() => {
    const cache = giftImagesRef.current;
    COUNTRIES.forEach((c) => {
      if (!cache.has(c.giftId)) {
        const img = new Image();
        img.onload = () => {
          bgDirtyRef.current = true;
          forceRedrawRef.current = true;
        };
        img.src = c.giftImageUrl;
        cache.set(c.giftId, img);
      }
    });
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    if (!bgCanvasRef.current) {
      bgCanvasRef.current = document.createElement('canvas');
    }
    const bgCanvas = bgCanvasRef.current;
    const bgCtx = bgCanvas.getContext('2d', { alpha: false });

    let animationFrameId = 0;
    let lastRenderTime = 0;
    let currentDpr = 1;

    const getOptimalDpr = (cssWidth: number) => {
      const raw = window.devicePixelRatio || 1;
      // Cap DPR at 1.5 on narrow/mobile screens to keep iOS TikTok ReplayKit RAM low
      return cssWidth < 520 ? Math.min(raw, 1.5) : Math.min(raw, 2);
    };

    const drawStaticBackground = (g: TrackGeometry) => {
      if (!bgCtx) return;
      bgCanvas.width = Math.max(1, Math.floor(g.width * g.dpr));
      bgCanvas.height = Math.max(1, Math.floor(g.height * g.dpr));

      bgCtx.save();
      bgCtx.scale(g.dpr, g.dpr);

      // Stadium rail strips
      bgCtx.fillStyle = '#0b1c13';
      bgCtx.fillRect(0, 0, g.width, g.topHeaderH);
      bgCtx.fillRect(0, g.height - g.bottomRailH, g.width, g.bottomRailH);

      // Mowed turf vertical stripes
      const stripeCount = g.isCompact ? 12 : 20;
      const stripeW = (g.width - g.leftGutterW - g.rightGutterW) / stripeCount;
      for (let i = 0; i < stripeCount; i++) {
        bgCtx.fillStyle = i % 2 === 0 ? '#124626' : '#16522d';
        bgCtx.fillRect(g.leftGutterW + i * stripeW, g.topHeaderH, stripeW + 0.5, g.trackAreaH);
      }

      // Left paddock gutter & right finish gutter
      bgCtx.fillStyle = '#0d2318';
      bgCtx.fillRect(0, g.topHeaderH, g.leftGutterW, g.trackAreaH);
      bgCtx.fillRect(g.width - g.rightGutterW, g.topHeaderH, g.rightGutterW, g.trackAreaH);

      // Top header labels: PTS, GATE, 25%, 50%, 75%, FINISH, GIFT
      bgCtx.font = `700 ${g.isCompact ? 9 : 10}px "JetBrains Mono", monospace`;
      bgCtx.textBaseline = 'middle';
      bgCtx.textAlign = 'center';

      bgCtx.fillStyle = '#fbbf24';
      bgCtx.fillText('PTS', g.isCompact ? 71 : 124, g.topHeaderH / 2);

      const markers = [
        { pct: 0, label: 'GATE' },
        { pct: 0.25, label: '25%' },
        { pct: 0.5, label: '50%' },
        { pct: 0.75, label: '75%' },
        { pct: 1, label: 'FINISH' },
      ];

      markers.forEach((m) => {
        const mx = m.pct === 1 ? g.finishLineX + g.checkerSize : g.gateX + g.raceSpanW * m.pct;
        if (m.pct > 0 && m.pct < 1) {
          bgCtx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
          bgCtx.lineWidth = 1;
          bgCtx.setLineDash([3, 4]);
          bgCtx.beginPath();
          bgCtx.moveTo(mx, g.topHeaderH);
          bgCtx.lineTo(mx, g.topHeaderH + g.trackAreaH);
          bgCtx.stroke();
          bgCtx.setLineDash([]);
        }
        bgCtx.fillStyle = m.pct === 1 ? '#fbbf24' : '#94a3b8';
        bgCtx.fillText(m.label, mx, g.topHeaderH / 2);
      });

      bgCtx.fillStyle = '#94a3b8';
      bgCtx.fillText('GIFT', g.width - g.rightGutterW / 2, g.topHeaderH / 2);

      // White racetrack rails & posts
      bgCtx.fillStyle = '#e2e8f0';
      bgCtx.fillRect(g.leftGutterW, g.topHeaderH - 2, g.width - g.leftGutterW - g.rightGutterW, 2.5);
      bgCtx.fillRect(g.leftGutterW, g.height - g.bottomRailH, g.width - g.leftGutterW - g.rightGutterW, 2.5);

      bgCtx.fillStyle = '#cbd5e1';
      for (let x = g.leftGutterW + 8; x < g.width - g.rightGutterW; x += 36) {
        bgCtx.fillRect(x, g.topHeaderH - 5, 2, 5);
        bgCtx.fillRect(x, g.height - g.bottomRailH, 2, 5);
      }

      // Checkered Finish Line
      const numCheckers = Math.ceil(g.trackAreaH / g.checkerSize);
      for (let r = 0; r < numCheckers; r++) {
        for (let c = 0; c < 2; c++) {
          bgCtx.fillStyle = (r + c) % 2 === 0 ? '#f8fafc' : '#0f172a';
          bgCtx.fillRect(
            g.finishLineX + c * g.checkerSize,
            g.topHeaderH + r * g.checkerSize,
            g.checkerSize,
            Math.min(g.checkerSize, g.topHeaderH + g.trackAreaH - (g.topHeaderH + r * g.checkerSize))
          );
        }
      }

      // Gold finish post
      bgCtx.fillStyle = '#f59e0b';
      bgCtx.beginPath();
      bgCtx.arc(g.finishLineX + g.checkerSize, g.topHeaderH - 2, 4, 0, Math.PI * 2);
      bgCtx.fill();

      // Static per-lane dividers, flags, country codes & gift icons
      for (let i = 0; i < COUNTRIES.length; i++) {
        const country = COUNTRIES[i];
        const laneTop = g.topHeaderH + i * g.laneH;
        const laneMidY = laneTop + g.laneH / 2;

        bgCtx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
        bgCtx.lineWidth = 1;
        bgCtx.beginPath();
        bgCtx.moveTo(0, laneTop + g.laneH);
        bgCtx.lineTo(g.width, laneTop + g.laneH);
        bgCtx.stroke();

        // Vector flag
        const flagW = g.isCompact ? 17 : 22;
        const flagH = Math.min(g.laneH - 8, g.isCompact ? 12 : 15);
        drawCountryFlag(
          bgCtx,
          country,
          g.isCompact ? 14 : 21,
          laneMidY - flagH / 2,
          flagW,
          flagH
        );

        // Country Code & Desktop Horse Name
        bgCtx.textAlign = 'left';
        bgCtx.textBaseline = 'middle';
        bgCtx.fillStyle = '#f1f5f9';
        bgCtx.font = `700 ${g.isCompact ? 10 : 11}px "Barlow Condensed", sans-serif`;
        bgCtx.fillText(country.code, g.isCompact ? 34 : 47, laneMidY + (g.isCompact ? 0.5 : 0));

        if (!g.isCompact) {
          bgCtx.fillStyle = '#94a3b8';
          bgCtx.font = `500 9px "Plus Jakarta Sans", sans-serif`;
          bgCtx.fillText(country.horseName.split(' ')[0], 71, laneMidY);
        }

        // Gift icon on right gutter
        const rightX = g.width - g.rightGutterW + 6;
        const iconSize = g.isCompact ? 14 : 18;
        const giftImg = giftImagesRef.current.get(country.giftId);
        if (giftImg && giftImg.complete && giftImg.naturalWidth > 0) {
          bgCtx.drawImage(giftImg, rightX, laneMidY - iconSize / 2, iconSize, iconSize);
        }
      }

      bgCtx.restore();
      bgDirtyRef.current = false;
    };

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const rect = parent.getBoundingClientRect();
      currentDpr = getOptimalDpr(rect.width);
      canvas.width = Math.max(300, Math.floor(rect.width * currentDpr));
      canvas.height = Math.max(400, Math.floor(rect.height * currentDpr));
      bgDirtyRef.current = true;
      forceRedrawRef.current = true;
    };

    resize();
    const observer = new ResizeObserver(resize);
    if (canvas.parentElement) {
      observer.observe(canvas.parentElement);
    }

    const render = (now: number) => {
      animationFrameId = requestAnimationFrame(render);

      const width = canvas.width / currentDpr;
      const height = canvas.height / currentDpr;
      const isCompact = width < 520;
      const isIdle =
        phaseRef.current === 'PRE_RACE' && particlesRef.current.length === 0;

      // Throttle frame rate: ~5fps when idle at starting gate, ~30fps on mobile to protect iOS ReplayKit memory
      const minIntervalMs = isIdle ? 180 : isCompact ? 32 : 16;
      if (!forceRedrawRef.current && now - lastRenderTime < minIntervalMs) {
        return;
      }
      forceRedrawRef.current = false;

      const dt = lastRenderTime ? Math.min(0.05, (now - lastRenderTime) / 1000) : 0.016;
      lastRenderTime = now;

      const g = computeGeometry(width, height, currentDpr);
      if (bgDirtyRef.current) {
        drawStaticBackground(g);
      }

      ctx.save();
      ctx.scale(currentDpr, currentDpr);

      // Blit cached static track layer in 1 draw call
      if (bgCanvas.width > 0 && bgCanvas.height > 0) {
        ctx.drawImage(bgCanvas, 0, 0, width, height);
      }

      // Starting gate vertical bar
      ctx.strokeStyle =
        phaseRef.current === 'PRE_RACE' || phaseRef.current === 'COUNTDOWN'
          ? 'rgba(248, 250, 252, 0.65)'
          : 'rgba(248, 250, 252, 0.2)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(g.gateX, g.topHeaderH);
      ctx.lineTo(g.gateX, g.topHeaderH + g.trackAreaH);
      ctx.stroke();

      const horses = horsesRef.current;
      const winsMap = countryWinsRef.current;

      for (let i = 0; i < COUNTRIES.length; i++) {
        const country = COUNTRIES[i];
        const horse = horses[i];
        const wins = winsMap[country.id] || 0;
        const laneTop = g.topHeaderH + i * g.laneH;
        const laneMidY = laneTop + g.laneH / 2;

        // Highlight recently boosted lane
        const timeSinceBoost = horse ? now - horse.lastBoostAt : 99999;
        const isBoosting = timeSinceBoost < 750;
        if (isBoosting) {
          const alpha = Math.max(0, 1 - timeSinceBoost / 750) * 0.22;
          ctx.fillStyle = `rgba(251, 191, 36, ${alpha})`;
          ctx.fillRect(g.leftGutterW, laneTop, width - g.leftGutterW - g.rightGutterW, g.laneH);
        }

        // Spawn turf particles on fresh gift boost
        if (horse && horse.lastBoostAt > (lastBoostSeenRef.current[country.id] || 0)) {
          lastBoostSeenRef.current[country.id] = horse.lastBoostAt;
          const hx = g.trackStartX + (horse.visualProgress / 100) * g.horseSpanW;
          for (let p = 0; p < 5; p++) {
            particlesRef.current.push({
              x: hx - 8 + Math.random() * 6,
              y: laneMidY + 4 + (Math.random() - 0.5) * 4,
              vx: -25 - Math.random() * 45,
              vy: (Math.random() - 0.7) * 24,
              life: 0.4 + Math.random() * 0.2,
              maxLife: 0.6,
              size: 1.5 + Math.random() * 1.5,
              color: p % 2 === 0 ? '#4ade80' : '#fbbf24',
            });
          }
        }

        const rank = horse ? horse.rank : i + 1;
        // Dynamic lane number
        ctx.fillStyle = rank === 1 && horse?.progress > 1 ? '#fbbf24' : '#64748b';
        ctx.font = `700 ${isCompact ? 9 : 10}px "JetBrains Mono", monospace`;
        ctx.textBaseline = 'middle';
        ctx.textAlign = 'right';
        ctx.fillText(`${country.lane}`, isCompact ? 11 : 16, laneMidY);

        // Win Points badge (★N)
        const ptsBadgeW = isCompact ? 24 : 28;
        const ptsBadgeH = Math.min(g.laneH - 6, 15);
        const ptsBadgeX = isCompact ? 59 : 110;
        const ptsBadgeY = laneMidY - ptsBadgeH / 2;

        ctx.fillStyle = wins > 0 ? 'rgba(245, 158, 11, 0.22)' : 'rgba(15, 23, 42, 0.55)';
        ctx.beginPath();
        ctx.roundRect(ptsBadgeX, ptsBadgeY, ptsBadgeW, ptsBadgeH, 4);
        ctx.fill();
        ctx.strokeStyle = wins > 0 ? 'rgba(251, 191, 36, 0.7)' : 'rgba(148, 163, 184, 0.22)';
        ctx.lineWidth = 0.8;
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.font = `700 ${isCompact ? 9 : 10}px "JetBrains Mono", monospace`;
        ctx.fillStyle = wins > 0 ? '#fde68a' : '#64748b';
        ctx.fillText(wins > 0 ? `★${wins}` : '0', ptsBadgeX + ptsBadgeW / 2, laneMidY + 0.5);

        // Progress trail (flat fill instead of allocating gradients per frame)
        const pct = horse ? horse.visualProgress : 0;
        const horseX = g.trackStartX + (pct / 100) * g.horseSpanW;
        if (pct > 0.5) {
          ctx.fillStyle = isBoosting ? 'rgba(251, 191, 36, 0.22)' : 'rgba(255, 255, 255, 0.06)';
          ctx.fillRect(g.trackStartX, laneMidY - 2, Math.max(0, horseX - g.trackStartX - 10), 4);
        }

        // Galloping horse
        drawGallopingHorse(
          ctx,
          country,
          horseX,
          laneMidY,
          g.horseScale,
          horse ? horse.stridePhase : i * 0.5,
          isBoosting,
          phaseRef.current === 'RACING'
        );

        // Floating boost username behind horse
        const giftImg = giftImagesRef.current.get(country.giftId);
        const giftImgReady = Boolean(giftImg && giftImg.complete && giftImg.naturalWidth > 0);
        if (horse && horse.lastSender && timeSinceBoost < 1800) {
          const tagAlpha = Math.min(1, (1800 - timeSinceBoost) / 450);
          const tagText = horse.lastSender;
          ctx.save();
          ctx.globalAlpha = tagAlpha;
          ctx.font = `600 ${isCompact ? 9 : 10}px "Plus Jakarta Sans", sans-serif`;
          const textW = ctx.measureText(tagText).width;
          const iconBox = giftImgReady ? 12 : 0;
          const totalW = textW + (iconBox ? iconBox + 4 : 0);
          const bx = Math.max(g.trackStartX + 4, horseX - totalW - 22);
          const by = laneMidY - 8;
          ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
          ctx.beginPath();
          ctx.roundRect(bx - 4, by, totalW + 8, 16, 4);
          ctx.fill();
          ctx.strokeStyle = 'rgba(251, 191, 36, 0.6)';
          ctx.lineWidth = 0.8;
          ctx.stroke();
          ctx.fillStyle = '#fde68a';
          ctx.textAlign = 'left';
          ctx.fillText(tagText, bx, laneMidY);
          if (giftImgReady && giftImg) {
            ctx.drawImage(giftImg, bx + textW + 4, laneMidY - 6, 12, 12);
          }
          ctx.restore();
        }

        // Gift count & rank badge
        const rightX = width - g.rightGutterW + 6;
        const iconSize = isCompact ? 14 : 18;
        ctx.textAlign = 'left';
        ctx.font = `700 ${isCompact ? 10 : 11}px "JetBrains Mono", monospace`;
        ctx.fillStyle = horse && horse.giftCount > 0 ? '#fde68a' : '#64748b';
        ctx.fillText(`${horse ? horse.giftCount : 0}`, rightX + iconSize + 4, laneMidY);

        if (horse && horse.rank <= 3 && (horse.progress > 1 || horse.giftCount > 0)) {
          const medalColor =
            horse.rank === 1 ? '#f59e0b' : horse.rank === 2 ? '#cbd5e1' : '#d97706';
          ctx.fillStyle = medalColor;
          ctx.textAlign = 'right';
          ctx.font = `800 ${isCompact ? 9 : 10}px "Barlow Condensed", sans-serif`;
          ctx.fillText(
            horse.rank === 1 ? '1ST' : horse.rank === 2 ? '2ND' : '3RD',
            width - 6,
            laneMidY
          );
        }
      }

      // Turf particles
      if (particlesRef.current.length > 0) {
        const nextParticles: TurfParticle[] = [];
        for (const p of particlesRef.current) {
          p.life -= dt;
          if (p.life <= 0) continue;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.vy += 40 * dt;
          ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
          nextParticles.push(p);
        }
        ctx.globalAlpha = 1;
        particlesRef.current = nextParticles;
      }

      // Countdown overlay inside track
      if (phaseRef.current === 'COUNTDOWN' && countdownRef.current !== null) {
        ctx.fillStyle = 'rgba(8, 18, 13, 0.55)';
        ctx.fillRect(g.leftGutterW, g.topHeaderH, width - g.leftGutterW - g.rightGutterW, g.trackAreaH);

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = `800 ${isCompact ? 56 : 78}px "Barlow Condensed", sans-serif`;
        ctx.fillStyle = '#fbbf24';
        ctx.fillText(
          countdownRef.current > 0 ? String(countdownRef.current) : 'GATES OPEN!',
          g.leftGutterW + (width - g.leftGutterW - g.rightGutterW) / 2,
          g.topHeaderH + g.trackAreaH / 2 - 12
        );
        ctx.font = `600 13px "Plus Jakarta Sans", sans-serif`;
        ctx.fillStyle = '#e2e8f0';
        ctx.fillText(
          'Send country gifts to boost your horse!',
          g.leftGutterW + (width - g.leftGutterW - g.rightGutterW) / 2,
          g.topHeaderH + g.trackAreaH / 2 + 34
        );
      }

      // Winner Celebration Banner in LIVE Share mode
      if (
        phaseRef.current === 'FINISHED' &&
        screenShareRef.current &&
        winnerCountryIdRef.current !== null
      ) {
        const winCountry = COUNTRIES.find((c) => c.id === winnerCountryIdRef.current);
        if (winCountry) {
          const totalPts = winsMap[winCountry.id] || 1;
          const centerX = g.leftGutterW + (width - g.leftGutterW - g.rightGutterW) / 2;
          const centerY = g.topHeaderH + g.trackAreaH / 2;
          const boxW = Math.min(width - g.leftGutterW - g.rightGutterW - 16, isCompact ? 225 : 320);
          const boxH = 88;

          ctx.fillStyle = 'rgba(8, 18, 13, 0.9)';
          ctx.beginPath();
          ctx.roundRect(centerX - boxW / 2, centerY - boxH / 2, boxW, boxH, 12);
          ctx.fill();
          ctx.strokeStyle = 'rgba(251, 191, 36, 0.85)';
          ctx.lineWidth = 1.5;
          ctx.stroke();

          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.font = `800 ${isCompact ? 20 : 26}px "Barlow Condensed", sans-serif`;
          ctx.fillStyle = '#fbbf24';
          ctx.fillText(
            `${winCountry.flagEmoji} ${winCountry.name.toUpperCase()} WINS!`,
            centerX,
            centerY - 20
          );

          ctx.font = `700 ${isCompact ? 11 : 13}px "JetBrains Mono", monospace`;
          ctx.fillStyle = '#f8fafc';
          ctx.fillText(`+1 POINT · TOTAL: ${totalPts} PTS`, centerX, centerY + 4);

          if (autoNextRef.current !== null) {
            ctx.font = `600 ${isCompact ? 10 : 12}px "Plus Jakarta Sans", sans-serif`;
            ctx.fillStyle = '#86efac';
            ctx.fillText(
              `Next race starting in ${autoNextRef.current}s...`,
              centerX,
              centerY + 26
            );
          }
        }
      }

      ctx.restore();
    };

    animationFrameId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(animationFrameId);
      observer.disconnect();
    };
  }, [horsesRef]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!onLaneTap || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const isCompact = rect.width < 520;
    const topHeaderH = isCompact ? 24 : 28;
    const bottomRailH = 12;
    const trackAreaH = rect.height - topHeaderH - bottomRailH;
    const y = e.clientY - rect.top - topHeaderH;
    if (y < 0 || y > trackAreaH) return;
    const laneIdx = Math.floor((y / trackAreaH) * COUNTRIES.length);
    const country = COUNTRIES[laneIdx];
    if (country) {
      onLaneTap(country.id);
    }
  };

  return (
    <div
      className={`relative w-full h-full rounded-xl overflow-hidden border border-emerald-900/70 bg-[#0d2318] shadow-xl ${
        screenShareMode ? 'min-h-[420px]' : 'min-h-[460px] lg:min-h-[580px]'
      }`}
    >
      <canvas
        ref={canvasRef}
        onClick={handleCanvasClick}
        className="w-full h-full block cursor-pointer touch-manipulation"
        aria-label="10-country horse racing turf track"
      />
    </div>
  );
};
