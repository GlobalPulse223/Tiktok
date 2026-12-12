import React, { useState } from 'react';
import { RotateCcw, Trophy } from 'lucide-react';
import { COUNTRIES } from '../data/countries';
import { GifterEntry, HorseState } from '../types/race';

interface WinnerModalProps {
  horses: HorseState[];
  countryWins: Record<number, number>;
  topGifters: GifterEntry[];
  raceNumber: number;
  durationSec: number;
  autoNextCountdown: number | null;
  onPlayAgain: () => void;
}

export const WinnerModal: React.FC<WinnerModalProps> = ({
  horses,
  countryWins,
  topGifters,
  raceNumber,
  durationSec,
  autoNextCountdown,
  onPlayAgain,
}) => {
  const [imgError, setImgError] = useState(false);

  const sorted = [...horses].sort((a, b) => a.rank - b.rank);
  const podium = sorted.slice(0, 3).map((h) => ({
    horse: h,
    country: COUNTRIES.find((c) => c.id === h.countryId)!,
    wins: countryWins[h.countryId] || 0,
  }));

  const winner = podium[0];
  const mvpGifter = topGifters[0] || null;

  if (!winner) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Official Race Results"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
    >
      <div className="w-full max-w-md rounded-2xl border border-amber-400/40 bg-[#0b1e14] p-5 shadow-2xl">
        <div className="flex items-center gap-4">
          <div className="w-20 h-20 rounded-xl overflow-hidden border border-amber-400/40 bg-[#122e20] shrink-0 flex items-center justify-center">
            {!imgError ? (
              <img
                src="/src/assets/images/winner_trophy_emblem_1797062410507.jpg"
                alt="Championship Derby Trophy"
                referrerPolicy="no-referrer"
                onError={() => setImgError(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <Trophy className="w-10 h-10 text-amber-400" />
            )}
          </div>

          <div className="min-w-0">
            <p className="text-xs font-mono text-amber-300 tabular-nums">
              Race #{raceNumber} · {durationSec.toFixed(1)}s · +1 WIN POINT
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white tracking-wide uppercase leading-tight mt-0.5">
              {winner.country.flagEmoji} {winner.country.name} Wins
            </h2>
            <p className="text-xs text-slate-300 mt-0.5 truncate">
              Total: ★{winner.wins} pts · {winner.horse.giftCount} {winner.country.giftName} gifts
            </p>
          </div>
        </div>

        <div className="mt-4 space-y-2">
          {podium.map((entry, idx) => (
            <div
              key={entry.country.id}
              className={`rounded-lg border px-3 py-2 flex items-center justify-between text-xs ${
                idx === 0
                  ? 'border-amber-400/50 bg-amber-500/10'
                  : 'border-emerald-900/70 bg-[#08160f]'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className={`font-display text-sm font-extrabold w-6 ${
                    idx === 0
                      ? 'text-amber-300'
                      : idx === 1
                        ? 'text-slate-200'
                        : 'text-orange-300'
                  }`}
                >
                  #{idx + 1}
                </span>
                <span className="text-lg leading-none">{entry.country.flagEmoji}</span>
                <div className="min-w-0">
                  <p className="font-semibold text-white truncate">
                    {entry.country.name} <span className="text-amber-300 font-mono text-[11px]">· ★{entry.wins} pts</span>
                  </p>
                  <p className="text-[11px] text-slate-400 truncate flex items-center gap-1">
                    <span>{entry.country.horseName} ·</span>
                    <img
                      src={entry.country.giftImageUrl}
                      alt={entry.country.giftName}
                      referrerPolicy="no-referrer"
                      className="w-3.5 h-3.5 object-contain inline-block shrink-0"
                    />
                    <span>{entry.country.giftName}</span>
                  </p>
                </div>
              </div>
              <span className="font-mono font-bold text-amber-300 tabular-nums shrink-0">
                {entry.horse.giftCount} gifts
              </span>
            </div>
          ))}
        </div>

        {mvpGifter && (
          <div className="mt-3 rounded-lg border border-emerald-800/60 bg-[#08160f] px-3 py-2 flex items-center justify-between text-xs">
            <span className="text-slate-400">MVP Gifter</span>
            <span className="font-semibold text-amber-300 truncate ml-2">
              {mvpGifter.username} ({mvpGifter.totalGifts} gifts)
            </span>
          </div>
        )}

        <div className="mt-5 flex items-center gap-2">
          <button
            type="button"
            onClick={onPlayAgain}
            className="w-full min-h-[46px] rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-semibold text-sm flex items-center justify-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
          >
            <RotateCcw className="w-4 h-4 shrink-0" />
            <span>
              {autoNextCountdown !== null
                ? `Play Again (${autoNextCountdown}s)`
                : 'Play Again'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
