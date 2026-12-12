import React from 'react';
import { COUNTRIES } from '../data/countries';
import { HorseState } from '../types/race';

interface CountryGiftGridProps {
  horses: HorseState[];
  countryWins: Record<number, number>;
  boostPercent: number;
  screenShareMode: boolean;
}

export const CountryGiftGrid: React.FC<CountryGiftGridProps> = ({
  horses,
  countryWins,
  boostPercent,
  screenShareMode,
}) => {
  return (
    <section
      aria-label="10 Countries and Unique TikTok Gifts"
      className="rounded-xl border border-emerald-900/70 bg-[#0d2117] p-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
        <div>
          <h2 className="font-display text-sm sm:text-base font-bold tracking-wide text-slate-100 uppercase">
            {screenShareMode ? 'Country Gift Guide' : '10-Country TikTok Gift IDs'}
          </h2>
          <p className="text-[11px] text-slate-400">
            Every mapped 1-coin gift gives an equal +{boostPercent}% boost · Unmapped gifts ignored
          </p>
        </div>
        <span className="font-mono text-[11px] text-amber-300 tabular-nums">
          10 Mapped IDs
        </span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-5 lg:grid-cols-2 xl:grid-cols-5 gap-1.5">
        {COUNTRIES.map((country, index) => {
          const horse = horses[index];
          const gifts = horse ? horse.giftCount : 0;
          const wins = countryWins[country.id] || 0;
          const rank = horse ? horse.rank : index + 1;
          const isLeader = rank === 1 && (horse?.progress || 0) > 1;

          return (
            <div
              key={country.id}
              className={`min-h-[54px] rounded-lg border px-2.5 py-2 text-left flex items-center justify-between gap-2 ${
                isLeader
                  ? 'border-amber-400/60 bg-amber-500/10'
                  : 'border-emerald-800/60 bg-[#091811]'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-lg leading-none shrink-0">{country.flagEmoji}</span>
                <div className="min-w-0">
                  <div className="flex items-center gap-1">
                    <span className="font-display text-xs font-bold text-slate-100 tracking-wide">
                      {country.code}
                    </span>
                    <span className="text-[10px] font-mono text-amber-300 font-semibold">
                      ★{wins}
                    </span>
                  </div>
                  <p className="text-[10px] font-mono text-slate-400 truncate tabular-nums">
                    {country.giftName} · #{country.giftId}
                  </p>
                </div>
              </div>

              <div className="flex flex-col items-center shrink-0">
                <img
                  src={country.giftImageUrl}
                  alt={`${country.giftName} TikTok gift`}
                  referrerPolicy="no-referrer"
                  className="w-7 h-7 object-contain"
                />
                <span className="font-mono text-[10px] font-bold text-amber-300 tabular-nums mt-0.5">
                  {gifts}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
