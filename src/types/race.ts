export type RacePhase = 'PRE_RACE' | 'COUNTDOWN' | 'RACING' | 'FINISHED';

export type RaceLengthPreset = 'SPRINT' | 'DERBY' | 'GRAND_PRIX';

export type TikTokConnectionStatus = 'Connected' | 'Offline' | 'Reconnecting';

export interface CountryEntry {
  id: number;
  lane: number;
  code: string;
  name: string;
  flagEmoji: string;
  flagColors: string[];
  flagLayout: 'horizontal' | 'vertical' | 'usa' | 'uk' | 'jpn' | 'bra' | 'uae' | 'pak' | 'afg' | 'egy' | 'ksa';
  horseName: string;
  coatColor: string;
  maneColor: string;
  silkPrimary: string;
  silkSecondary: string;
  giftId: number;
  giftName: string;
  giftCoins: number;
  giftImageUrl: string;
}

export interface HorseState {
  countryId: number;
  progress: number; // 0 to 100 (%)
  visualProgress: number; // smoothly interpolated for 60fps canvas
  velocity: number; // current speed % per second
  boostQueue: number; // pending smooth forward boost %
  giftCount: number;
  lastBoostAt: number;
  lastSender: string | null;
  stridePhase: number;
  rank: number;
  finishTimeMs: number | null;
}

export interface GiftNotification {
  id: string;
  username: string;
  countryId: number;
  countryCode: string;
  countryName: string;
  flagEmoji: string;
  giftId: number;
  giftName: string;
  giftImageUrl: string;
  boostPercent: number;
  count: number;
  timestamp: number;
}

export interface GifterEntry {
  username: string;
  totalGifts: number;
  lastCountryId: number;
  countryCounts: Record<number, number>;
  lastGiftAt: number;
}

export interface RaceHistoryEntry {
  raceNumber: number;
  winnerCountryId: number;
  winnerName: string;
  winnerFlag: string;
  winnerHorse: string;
  winnerGifts: number;
  topGifter: string | null;
  durationSec: number;
}

export interface WsStatusMessage {
  type: 'status';
  status: TikTokConnectionStatus;
  uniqueId: string;
  roomId?: string | null;
  viewerCount?: number;
  reason?: string;
}

export interface WsGiftMessage {
  type: 'gift';
  id: string;
  giftId: number;
  countryId: number;
  username: string;
  giftName: string;
  count: number;
  timestamp: number;
}

export type WsServerMessage = WsStatusMessage | WsGiftMessage;
