import React from 'react';
import { Trophy } from 'lucide-react';
import { COUNTRIES } from '../data/countries';
import { GifterEntry } from '../types/race';

interface TopGiftersBarProps {
  topGifters: GifterEntry[];
  compact?: boolean;
}

export const TopGiftersBar: React.FC<TopGiftersBarProps> = ({ topGifters, compact = false }) => {
  const rankStyles = [
    {
      ring: 'border-amber-400/50 bg-amber-500/10',
      num: 'text-amber-300',
      label: '#1',
    },
    {
      ring: 'border-slate-300/35 bg-slate-300/5',
      num: 'text-slate-200',
      label: '#2',
    },
    {
      ring: 'border-orange-400/35 bg-orange-500/5',
      num: 'text-orange-300',
      label: '#3',
    },
  ];

  const getFavoriteCountry = (gifter: GifterEntry) => {
    let bestId = gifter.lastCountryId;
    let bestCount = -1;
    for (const [cid, count] of Object.entries(gifter.countryCounts)) {
      if (count > bestCount) {
        bestCount = count;
        bestId = Number(cid);
      }
    }
    return COUNTRIES.find((c) => c.id === bestId) || COUNTRIES[0];
  };

  return (
    <section
      aria-label="Top 3 Gifters Leaderboard"
      className="rounded-xl border border-emerald-900/70 bg-[#0d2117] p-3"
    >
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <Trophy className="w-4 h-4 text-amber-400 shrink-0" />
          <h2 className="font-display text-sm sm:text-base font-bold tracking-wide text-slate-100 uppercase">
            Top 3 Gifters
          </h2>
        </div>
        <span className="text-[11px] text-slate-400 tabular-nums">
          Live Race Standings
        </span>
      </div>

      <div className={`grid grid-cols-3 ${compact ? 'gap-1.5' : 'gap-2'}`}>
        {[0, 1, 2].map((slotIndex) => {
          const gifter = topGifters[slotIndex];
          const style = rankStyles[slotIndex];

          if (!gifter) {
            return (
              <div
                key={slotIndex}
                className="rounded-lg border border-emerald-900/50 bg-[#091811] px-2.5 py-2 flex flex-col justify-center min-h-[54px]"
              >
                <div className="flex items-center justify-between text-[11px] text-slate-500 font-mono">
                  <span>{style.label}</span>
                  <span>0</span>
                </div>
                <p className="text-[11px] text-slate-500 truncate mt-0.5">Open slot</p>
              </div>
            );
          }

          const favCountry = getFavoriteCountry(gifter);

          return (
            <div
              key={gifter.username}
              className={`rounded-lg border ${style.ring} px-2.5 py-2 flex flex-col justify-between min-h-[54px] transition-colors`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className={`font-display text-xs font-extrabold ${style.num}`}>
                  {style.label}
                </span>
                <span className="text-xs leading-none" title={favCountry.name}>
                  {favCountry.flagEmoji}
                </span>
              </div>
              <div className="mt-0.5 flex items-baseline justify-between gap-1">
                <span className="text-xs font-semibold text-slate-100 truncate">
                  {gifter.username}
                </span>
                <span className="font-mono text-[11px] font-bold text-amber-300 tabular-nums shrink-0">
                  {gifter.totalGifts}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
