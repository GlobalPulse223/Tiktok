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

  phaseRef.current = phase;
  countdownRef.current = countdownValue;
  raceLengthRef.current = raceLength;
  countryWinsRef.current = countryWins;
  winnerCountryIdRef.current = winnerCountryId;
  autoNextRef.current = autoNextCountdown;
  screenShareRef.current = screenShareMode;

  useEffect(() => {
    const cache = giftImagesRef.current;
    COUNTRIES.forEach((c) => {
      if (!cache.has(c.giftId)) {
        const img = new Image();
        img.src = c.giftImageUrl;
        cache.set(c.giftId, img);
      }
    });
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId = 0;
    let lastTime = performance.now();

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const rect = parent.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      canvas.width = Math.max(300, Math.floor(rect.width * dpr));
      canvas.height = Math.max(440, Math.floor(rect.height * dpr));
    };

    resize();
    const observer = new ResizeObserver(resize);
    if (canvas.parentElement) {
      observer.observe(canvas.parentElement);
    }

    const render = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      const width = canvas.width / dpr;
      const height = canvas.height / dpr;

      ctx.save();
      ctx.scale(dpr, dpr);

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

      // 1. Background stadium rail strip
      ctx.fillStyle = '#0b1c13';
      ctx.fillRect(0, 0, width, topHeaderH);
      ctx.fillStyle = '#0b1c13';
      ctx.fillRect(0, height - bottomRailH, width, bottomRailH);

      // 2. Mowed turf vertical stripes across the racing surface
      const stripeCount = isCompact ? 12 : 20;
      const stripeW = (width - leftGutterW - rightGutterW) / stripeCount;
      for (let i = 0; i < stripeCount; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#124626' : '#16522d';
        ctx.fillRect(leftGutterW + i * stripeW, topHeaderH, stripeW + 0.5, trackAreaH);
      }

      // Left paddock gutter & right finish gutter
      ctx.fillStyle = '#0d2318';
      ctx.fillRect(0, topHeaderH, leftGutterW, trackAreaH);
      ctx.fillStyle = '#0d2318';
      ctx.fillRect(width - rightGutterW, topHeaderH, rightGutterW, trackAreaH);

      // Top header labels: PTS, GATE, 25%, 50%, 75%, FINISH, GIFT
      ctx.font = `700 ${isCompact ? 9 : 10}px "JetBrains Mono", monospace`;
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'center';

      ctx.fillStyle = '#fbbf24';
      ctx.fillText('PTS', isCompact ? 71 : 124, topHeaderH / 2);

      const markers = [
        { pct: 0, label: 'GATE' },
        { pct: 0.25, label: '25%' },
        { pct: 0.5, label: '50%' },
        { pct: 0.75, label: '75%' },
        { pct: 1, label: 'FINISH' },
      ];

      markers.forEach((m) => {
        const mx = m.pct === 1 ? finishLineX + checkerSize : gateX + raceSpanW * m.pct;
        if (m.pct > 0 && m.pct < 1) {
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
          ctx.lineWidth = 1;
          ctx.setLineDash([3, 4]);
          ctx.beginPath();
          ctx.moveTo(mx, topHeaderH);
          ctx.lineTo(mx, topHeaderH + trackAreaH);
          ctx.stroke();
          ctx.setLineDash([]);
        }
        ctx.fillStyle = m.pct === 1 ? '#fbbf24' : '#94a3b8';
        ctx.fillText(m.label, mx, topHeaderH / 2);
      });

      ctx.fillStyle = '#94a3b8';
      ctx.fillText('GIFT', width - rightGutterW / 2, topHeaderH / 2);

      // Top & bottom white racetrack rails
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(leftGutterW, topHeaderH - 2, width - leftGutterW - rightGutterW, 2.5);
      ctx.fillRect(leftGutterW, height - bottomRailH, width - leftGutterW - rightGutterW, 2.5);

      // Rail posts
      ctx.fillStyle = '#cbd5e1';
      for (let x = leftGutterW + 8; x < width - rightGutterW; x += 36) {
        ctx.fillRect(x, topHeaderH - 5, 2, 5);
        ctx.fillRect(x, height - bottomRailH, 2, 5);
      }

      // Starting gate vertical bar (right at horses' noses)
      ctx.strokeStyle =
        phaseRef.current === 'PRE_RACE' || phaseRef.current === 'COUNTDOWN'
          ? 'rgba(248, 250, 252, 0.65)'
          : 'rgba(248, 250, 252, 0.2)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(gateX, topHeaderH);
      ctx.lineTo(gateX, topHeaderH + trackAreaH);
      ctx.stroke();

      // Checkered Finish Line
      const numCheckers = Math.ceil(trackAreaH / checkerSize);
      for (let r = 0; r < numCheckers; r++) {
        for (let c = 0; c < 2; c++) {
          ctx.fillStyle = (r + c) % 2 === 0 ? '#f8fafc' : '#0f172a';
          ctx.fillRect(
            finishLineX + c * checkerSize,
            topHeaderH + r * checkerSize,
            checkerSize,
            Math.min(checkerSize, topHeaderH + trackAreaH - (topHeaderH + r * checkerSize))
          );
        }
      }

      // Gold finish post
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.arc(finishLineX + checkerSize, topHeaderH - 2, 4, 0, Math.PI * 2);
      ctx.fill();

      const horses = horsesRef.current;
      const winsMap = countryWinsRef.current;

      // 3. Draw 10 lanes + win points + horses
      for (let i = 0; i < COUNTRIES.length; i++) {
        const country = COUNTRIES[i];
        const horse = horses[i];
        const wins = winsMap[country.id] || 0;
        const laneTop = topHeaderH + i * laneH;
        const laneMidY = laneTop + laneH / 2;

        // Subtle lane divider
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, laneTop + laneH);
        ctx.lineTo(width, laneTop + laneH);
        ctx.stroke();

        // Highlight recently boosted lane
        const timeSinceBoost = horse ? now - horse.lastBoostAt : 99999;
        const isBoosting = timeSinceBoost < 750;
        if (isBoosting) {
          const alpha = Math.max(0, 1 - timeSinceBoost / 750) * 0.22;
          ctx.fillStyle = `rgba(251, 191, 36, ${alpha})`;
          ctx.fillRect(leftGutterW, laneTop, width - leftGutterW - rightGutterW, laneH);
        }

        // Spawn turf particles on fresh gift boost
        if (horse && horse.lastBoostAt > (lastBoostSeenRef.current[country.id] || 0)) {
          lastBoostSeenRef.current[country.id] = horse.lastBoostAt;
          const hx = trackStartX + (horse.visualProgress / 100) * horseSpanW;
          for (let p = 0; p < 7; p++) {
            particlesRef.current.push({
              x: hx - 8 + Math.random() * 6,
              y: laneMidY + 4 + (Math.random() - 0.5) * 4,
              vx: -25 - Math.random() * 45,
              vy: (Math.random() - 0.7) * 24,
              life: 0.45 + Math.random() * 0.25,
              maxLife: 0.65,
              size: 1.5 + Math.random() * 1.8,
              color: p % 2 === 0 ? '#4ade80' : '#fbbf24',
            });
          }
        }

        // Left lane header highlight for top 3 racers
        const rank = horse ? horse.rank : i + 1;
        if (rank <= 3 && horse && horse.giftCount > 0) {
          ctx.fillStyle =
            rank === 1
              ? 'rgba(245, 158, 11, 0.16)'
              : rank === 2
                ? 'rgba(203, 213, 225, 0.12)'
                : 'rgba(217, 119, 6, 0.12)';
          ctx.fillRect(0, laneTop, leftGutterW, laneH);
        }

        // Lane number
        ctx.fillStyle = rank === 1 && horse?.progress > 1 ? '#fbbf24' : '#64748b';
        ctx.font = `700 ${isCompact ? 9 : 10}px "JetBrains Mono", monospace`;
        ctx.textAlign = 'right';
        ctx.fillText(`${country.lane}`, isCompact ? 11 : 16, laneMidY);

        // Vector flag
        const flagW = isCompact ? 17 : 22;
        const flagH = Math.min(laneH - 8, isCompact ? 12 : 15);
        drawCountryFlag(
          ctx,
          country,
          isCompact ? 14 : 21,
          laneMidY - flagH / 2,
          flagW,
          flagH
        );

        // Country Code & Desktop Horse Name
        ctx.textAlign = 'left';
        ctx.fillStyle = '#f1f5f9';
        ctx.font = `700 ${isCompact ? 10 : 11}px "Barlow Condensed", sans-serif`;
        ctx.fillText(country.code, isCompact ? 34 : 47, laneMidY + (isCompact ? 0.5 : 0));

        if (!isCompact) {
          ctx.fillStyle = '#94a3b8';
          ctx.font = `500 9px "Plus Jakarta Sans", sans-serif`;
          ctx.fillText(country.horseName.split(' ')[0], 71, laneMidY);
        }

        // Country Win Points badge right in the lane (★N)
        const ptsBadgeW = isCompact ? 24 : 28;
        const ptsBadgeH = Math.min(laneH - 6, 15);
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

        // Draw horse progress bar trail
        const pct = horse ? horse.visualProgress : 0;
        const horseX = trackStartX + (pct / 100) * horseSpanW;
        if (pct > 0.5) {
          const trailGrad = ctx.createLinearGradient(trackStartX, 0, horseX, 0);
          trailGrad.addColorStop(0, 'rgba(255,255,255,0)');
          trailGrad.addColorStop(
            1,
            isBoosting ? 'rgba(251, 191, 36, 0.25)' : 'rgba(255,255,255,0.07)'
          );
          ctx.fillStyle = trailGrad;
          ctx.fillRect(trackStartX, laneMidY - 2, Math.max(0, horseX - trackStartX - 10), 4);
        }

        // Draw galloping horse
        drawGallopingHorse(
          ctx,
          country,
          horseX,
          laneMidY,
          horseScale,
          horse ? horse.stridePhase : i * 0.5,
          isBoosting,
          phaseRef.current === 'RACING'
        );

        // Floating boost username + official gift icon tag behind horse on track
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
          const bx = Math.max(trackStartX + 4, horseX - totalW - 22);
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

        // Right gutter: official gift image + gift count + rank badge
        const rightX = width - rightGutterW + 6;
        const iconSize = isCompact ? 14 : 18;
        if (giftImgReady && giftImg) {
          ctx.drawImage(giftImg, rightX, laneMidY - iconSize / 2, iconSize, iconSize);
        }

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

      // 4. Update & draw turf particles
      const nextParticles: TurfParticle[] = [];
      for (const p of particlesRef.current) {
        p.life -= dt;
        if (p.life <= 0) continue;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 40 * dt;
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        nextParticles.push(p);
      }
      particlesRef.current = nextParticles;

      // 5. Countdown overlay inside track
      if (phaseRef.current === 'COUNTDOWN' && countdownRef.current !== null) {
        ctx.fillStyle = 'rgba(8, 18, 13, 0.55)';
        ctx.fillRect(leftGutterW, topHeaderH, width - leftGutterW - rightGutterW, trackAreaH);

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = `800 ${isCompact ? 56 : 78}px "Barlow Condensed", sans-serif`;
        ctx.fillStyle = '#fbbf24';
        ctx.fillText(
          countdownRef.current > 0 ? String(countdownRef.current) : 'GATES OPEN!',
          leftGutterW + (width - leftGutterW - rightGutterW) / 2,
          topHeaderH + trackAreaH / 2 - 12
        );
        ctx.font = `600 13px "Plus Jakarta Sans", sans-serif`;
        ctx.fillStyle = '#e2e8f0';
        ctx.fillText(
          'Send country gifts to boost your horse!',
          leftGutterW + (width - leftGutterW - rightGutterW) / 2,
          topHeaderH + trackAreaH / 2 + 34
        );
      }

      // 6. Clean In-Track Winner Celebration Banner in LIVE Share mode
      if (
        phaseRef.current === 'FINISHED' &&
        screenShareRef.current &&
        winnerCountryIdRef.current !== null
      ) {
        const winCountry = COUNTRIES.find((c) => c.id === winnerCountryIdRef.current);
        if (winCountry) {
          const totalPts = winsMap[winCountry.id] || 1;
          const centerX = leftGutterW + (width - leftGutterW - rightGutterW) / 2;
          const centerY = topHeaderH + trackAreaH / 2;
          const boxW = Math.min(width - leftGutterW - rightGutterW - 16, isCompact ? 225 : 320);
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
          ctx.fillText(`${winCountry.flagEmoji} ${winCountry.name.toUpperCase()} WINS!`, centerX, centerY - 20);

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
      animationFrameId = requestAnimationFrame(render);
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
        screenShareMode ? 'min-h-[calc(100dvh-16px)]' : 'min-h-[460px] lg:min-h-[580px]'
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
