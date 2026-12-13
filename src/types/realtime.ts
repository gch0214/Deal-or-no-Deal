import type { BankerOfferRecord, CurrencySymbol, GamePhase } from './game';

export interface BoardSlotSnapshot {
  amount: number;
  eliminated: boolean;
}

/**
 * Room state synced directly over WebRTC P2P from TV stage to Banker phone.
 * Intentionally omits the secret value inside the player's lucky briefcase
 * while the game is active so the Banker experiences genuine TV suspense.
 */
export interface RoomGameSnapshot {
  phase: GamePhase;
  currency: CurrencySymbol;
  roundNumber: number;
  totalRounds: number;
  currentRoundTarget: number;
  openedInCurrentRound: number;
  playerCaseNumber: number | null;
  remainingAmounts: number[];
  boardSlots: BoardSlotSnapshot[];
  offerHistory: BankerOfferRecord[];
  currentOffer: number | null;
  currentOfferNote: string;
  dealWinAmount: number | null;
  finalWinAmount: number | null;
  updatedAt: number;
}

export interface RemoteBankerOffer {
  id: string;
  amount: number;
  note: string;
  roundNumber: number;
  createdAt: number;
}

export interface RoomCredentials {
  roomCode: string;
  bankerPin: string;
}

export type PhoneToTvMessage =
  | { type: 'auth'; pin: string }
  | { type: 'banker:offer'; id: string; amount: number; note: string; roundNumber: number }
  | { type: 'ping' };

export type TvToPhoneMessage =
  | { type: 'joined'; roomCode: string; snapshot: RoomGameSnapshot | null }
  | { type: 'room:state'; snapshot: RoomGameSnapshot }
  | { type: 'offer:ack'; id: string; ok: boolean; message?: string }
  | { type: 'error'; message: string }
  | { type: 'pong' };

export const PEER_ID_PREFIX = 'dond-family-tv-';

export const WEBRTC_ICE_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun.cloudflare.com:3478' },
  ],
};
