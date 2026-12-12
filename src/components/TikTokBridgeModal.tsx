import React, { useEffect, useState } from 'react';
import { AlertTriangle, RefreshCw, ShieldCheck, Wifi, WifiOff, X } from 'lucide-react';
import { COUNTRIES } from '../data/countries';
import { TikTokConnectionStatus } from '../types/race';

interface TikTokBridgeModalProps {
  isOpen: boolean;
  broadcaster: string;
  tiktokStatus: TikTokConnectionStatus;
  statusReason: string | null;
  wsConnected: boolean;
  wsUrl: string;
  onReconnectBroadcaster: (username: string, roomId?: string) => void;
  onUpdateWsUrl: (url: string) => void;
  onClose: () => void;
}

export const TikTokBridgeModal: React.FC<TikTokBridgeModalProps> = ({
  isOpen,
  broadcaster,
  tiktokStatus,
  statusReason,
  wsConnected,
  wsUrl,
  onReconnectBroadcaster,
  onUpdateWsUrl,
  onClose,
}) => {
  const [usernameInput, setUsernameInput] = useState(broadcaster);
  const [roomIdInput, setRoomIdInput] = useState('');
  const [wsUrlInput, setWsUrlInput] = useState(wsUrl);
  const [wsInputError, setWsInputError] = useState<string | null>(null);

  useEffect(() => {
    setWsUrlInput(wsUrl);
  }, [wsUrl]);

  if (!isOpen) return null;

  const isStaticHostWarning = !wsConnected;
  const typedTikTokInWs = wsUrlInput.toLowerCase().includes('tiktok.com');

  const handleApplyWsUrl = () => {
    if (typedTikTokInWs) {
      setWsInputError('Do not paste a TikTok link here! Paste a TikTok LIVE link in the Room ID / Share Link box above.');
      return;
    }
    setWsInputError(null);
    onUpdateWsUrl(wsUrlInput.trim());
  };

  const statusBadge =
    tiktokStatus === 'Connected'
      ? {
          icon: <Wifi className="w-4 h-4 text-emerald-300" />,
          text: 'text-emerald-300',
          border: 'border-emerald-500/40 bg-emerald-500/10',
        }
      : tiktokStatus === 'Reconnecting'
        ? {
            icon: <RefreshCw className="w-4 h-4 text-amber-300 animate-spin" />,
            text: 'text-amber-300',
            border: 'border-amber-500/40 bg-amber-500/10',
          }
        : {
            icon: <WifiOff className="w-4 h-4 text-slate-300" />,
            text: 'text-slate-300',
            border: 'border-slate-600/50 bg-slate-800/40',
          };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="TikTok LIVE Connection Settings"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
    >
      <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border border-emerald-800/70 bg-[#0b1e14] p-5 shadow-2xl">
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-display text-xl font-bold text-white uppercase tracking-wide">
            TikTok LIVE Backend Bridge
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close connection settings"
            className="min-h-[40px] min-w-[40px] rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-emerald-900/50 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Status Card */}
        <div className={`rounded-xl border px-3.5 py-3 flex items-center justify-between gap-3 ${statusBadge.border}`}>
          <div className="flex items-center gap-2.5 min-w-0">
            {statusBadge.icon}
            <div className="min-w-0">
              <p className={`text-sm font-semibold ${statusBadge.text}`}>
                {tiktokStatus} · @{broadcaster}
              </p>
              <p className="text-[11px] text-slate-300 truncate">
                {statusReason || (wsConnected ? 'WebSocket feed active' : 'Connecting to backend WebSocket')}
              </p>
            </div>
          </div>
          <span className="text-[11px] font-mono text-slate-300 shrink-0">
            {wsConnected ? 'WS Ready' : 'WS Wait'}
          </span>
        </div>

        {/* Helpful diagnostic when backend WebSocket isn't reachable (e.g., static Netlify hosting) */}
        {isStaticHostWarning && (
          <div className="mt-3 rounded-lg border border-amber-400/50 bg-amber-500/10 px-3 py-2.5 flex items-start gap-2 text-xs text-amber-100">
            <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-semibold text-amber-200">
                No Node.js WebSocket Backend Detected (WS Wait)
              </p>
              <p className="text-[11px] text-amber-100/90 leading-relaxed">
                Static hosts like Netlify cannot connect to TikTok LIVE. Open this app on a Node.js host (<strong>Render.com</strong> using <code>render.yaml</code> or your Cloud Run URL), or enter your Render WebSocket URL (<code>wss://...onrender.com/ws</code>) below.
              </p>
            </div>
          </div>
        )}

        {/* Public username notice */}
        <div className="mt-3 rounded-lg border border-emerald-900/60 bg-[#08160f] px-3 py-2 flex items-start gap-2 text-xs text-slate-300">
          <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
          <span>
            Connects via public TikTok LIVE room WebCast events using only the broadcaster username. No password or session cookie is required.
          </span>
        </div>

        <div className="mt-4 space-y-3">
          <div>
            <label
              htmlFor="broadcaster-input"
              className="block text-xs font-medium text-slate-300 mb-1.5"
            >
              Broadcaster Username
            </label>
            <div className="flex items-center gap-2">
              <input
                id="broadcaster-input"
                type="text"
                value={usernameInput}
                onChange={(e) => setUsernameInput(e.target.value)}
                placeholder="hammad_beta"
                className="flex-1 min-h-[44px] rounded-lg border border-emerald-800 bg-[#07130d] px-3 text-sm text-white font-mono focus:outline-none focus:border-amber-400"
              />
              <button
                type="button"
                onClick={() =>
                  onReconnectBroadcaster(
                    usernameInput.trim() || 'hammad_beta',
                    roomIdInput.trim() || undefined
                  )
                }
                className="min-h-[44px] px-4 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-semibold text-xs whitespace-nowrap cursor-pointer"
              >
                Reconnect
              </button>
            </div>
          </div>

          <div>
            <label
              htmlFor="room-id-input"
              className="block text-xs font-medium text-slate-300 mb-1.5"
            >
              Optional Room ID or TikTok LIVE Share Link
            </label>
            <input
              id="room-id-input"
              type="text"
              value={roomIdInput}
              onChange={(e) => setRoomIdInput(e.target.value)}
              placeholder="7451234567890123456 or https://vm.tiktok.com/..."
              className="w-full min-h-[44px] rounded-lg border border-emerald-800 bg-[#07130d] px-3 text-xs text-white font-mono focus:outline-none focus:border-amber-400"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="ws-url-input"
                className="block text-xs font-medium text-slate-300"
              >
                Node.js Backend WebSocket URL (not TikTok link)
              </label>
              <button
                type="button"
                onClick={() => {
                  setWsInputError(null);
                  onUpdateWsUrl('');
                }}
                className="text-[11px] text-amber-300 hover:underline cursor-pointer"
              >
                Reset Default
              </button>
            </div>
            <div className="flex items-center gap-2">
              <input
                id="ws-url-input"
                type="text"
                value={wsUrlInput}
                onChange={(e) => {
                  setWsUrlInput(e.target.value);
                  setWsInputError(null);
                }}
                placeholder="wss://your-backend.onrender.com/ws"
                className="flex-1 min-h-[44px] rounded-lg border border-emerald-800 bg-[#07130d] px-3 text-xs text-white font-mono focus:outline-none focus:border-amber-400"
              />
              <button
                type="button"
                onClick={handleApplyWsUrl}
                className="min-h-[44px] px-3.5 rounded-lg border border-emerald-700 bg-[#0e261a] hover:bg-[#143525] text-slate-100 font-semibold text-xs whitespace-nowrap cursor-pointer"
              >
                Apply URL
              </button>
            </div>
            {(wsInputError || typedTikTokInWs) && (
              <p className="mt-1.5 text-[11px] text-red-300">
                {wsInputError || 'Do not put a TikTok link here — paste TikTok LIVE links in the Room ID / Share Link field above.'}
              </p>
            )}
          </div>
        </div>

        <div className="mt-4 pt-3 border-t border-emerald-900/70">
          <div className="flex items-center justify-between mb-2">
            <p className="text-xs font-semibold text-slate-200">
              10 Mapped TikTok Gift IDs (Unmapped Gifts Ignored)
            </p>
            <span className="text-[11px] font-mono text-amber-300">Equal Boost</span>
          </div>
          <div className="grid grid-cols-2 gap-1.5 max-h-48 overflow-y-auto pr-1">
            {COUNTRIES.map((c) => (
              <div
                key={c.id}
                className="rounded-md border border-emerald-900/60 bg-[#07130d] px-2 py-1.5 flex items-center justify-between text-[11px] gap-1.5"
              >
                <span className="flex items-center gap-1.5 truncate text-slate-200">
                  <img
                    src={c.giftImageUrl}
                    alt={c.giftName}
                    referrerPolicy="no-referrer"
                    className="w-4 h-4 object-contain shrink-0"
                  />
                  <span className="truncate">
                    {c.flagEmoji} {c.code} · {c.giftName}
                  </span>
                </span>
                <span className="font-mono text-amber-300 tabular-nums shrink-0">
                  #{c.giftId}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
