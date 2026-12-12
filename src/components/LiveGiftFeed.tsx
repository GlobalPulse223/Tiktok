import React from 'react';
import { Gift } from 'lucide-react';
import { GiftNotification } from '../types/race';

interface LiveGiftFeedProps {
  notifications: GiftNotification[];
  broadcaster: string;
  maxItems?: number;
  variant?: 'toast' | 'panel';
}

export const LiveGiftFeed: React.FC<LiveGiftFeedProps> = ({
  notifications,
  broadcaster,
  maxItems = 5,
  variant = 'panel',
}) => {
  const visible = notifications.slice(0, maxItems);

  if (variant === 'toast') {
    return (
      <div
        aria-live="polite"
        aria-label="Live gift notifications"
        className="space-y-1.5"
      >
        {visible.length === 0 ? (
          <div className="rounded-lg border border-emerald-900/60 bg-[#0b1d14] px-3 py-2 text-xs text-slate-400 flex items-center gap-2">
            <Gift className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span className="truncate">
              Waiting for mapped TikTok LIVE gifts on @{broadcaster}
            </span>
          </div>
        ) : (
          visible.map((item) => (
            <div
              key={item.id}
              className="animate-gift-pop rounded-lg border border-amber-400/35 bg-[#10291c] px-3 py-2 flex items-center justify-between gap-2 text-xs shadow-sm"
            >
              <div className="flex items-center gap-2 min-w-0">
                <img
                  src={item.giftImageUrl}
                  alt={item.giftName}
                  referrerPolicy="no-referrer"
                  className="w-5 h-5 object-contain shrink-0"
                />
                <div className="min-w-0 truncate">
                  <span className="font-semibold text-amber-300">{item.username}</span>
                  <span className="text-slate-300"> sent </span>
                  <span className="font-medium text-white">
                    {item.count > 1 ? `${item.count}× ` : ''}
                    {item.giftName}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0 font-mono text-[11px]">
                <span>{item.flagEmoji}</span>
                <span className="font-bold text-emerald-300">{item.countryCode}</span>
                <span className="text-slate-400">·</span>
                <span className="text-amber-300 tabular-nums">
                  +{(item.boostPercent * item.count).toFixed(1)}%
                </span>
              </div>
            </div>
          ))
        )}
      </div>
    );
  }

  return (
    <section
      aria-label="Live Gift Notifications"
      className="rounded-xl border border-emerald-900/70 bg-[#0d2117] p-3 flex flex-col"
    >
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <Gift className="w-4 h-4 text-amber-400 shrink-0" />
          <h2 className="font-display text-sm sm:text-base font-bold tracking-wide text-slate-100 uppercase">
            Live Gift Feed
          </h2>
        </div>
        <span className="text-[11px] text-slate-400 tabular-nums">
          @{broadcaster}
        </span>
      </div>

      {visible.length === 0 ? (
        <div className="py-6 text-center text-xs text-slate-400">
          Real TikTok LIVE gifts sent to @{broadcaster} appear here during the race.
        </div>
      ) : (
        <ul className="space-y-1.5" aria-live="polite">
          {visible.map((item) => (
            <li
              key={item.id}
              className="animate-gift-pop rounded-lg border border-emerald-800/50 bg-[#091811] px-2.5 py-2 flex items-center justify-between gap-2 text-xs"
            >
              <div className="flex items-center gap-2 min-w-0">
                <img
                  src={item.giftImageUrl}
                  alt={item.giftName}
                  referrerPolicy="no-referrer"
                  className="w-6 h-6 object-contain shrink-0"
                />
                <div className="min-w-0">
                  <p className="truncate text-slate-100">
                    <span className="font-semibold text-amber-300">{item.username}</span>
                    <span className="text-slate-400">
                      {' '}
                      · {item.count > 1 ? `${item.count}× ` : ''}
                      {item.giftName} (#{item.giftId})
                    </span>
                  </p>
                  <p className="text-[11px] text-slate-400 truncate">
                    Boosted {item.flagEmoji} {item.countryName}
                  </p>
                </div>
              </div>
              <span className="font-mono text-[11px] font-bold text-emerald-300 tabular-nums shrink-0">
                +{(item.boostPercent * item.count).toFixed(1)}%
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};
