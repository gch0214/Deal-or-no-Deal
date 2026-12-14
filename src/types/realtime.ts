import type {
  BankerOfferRecord,
  CurrencySymbol,
  EnvelopeOfferDecision,
  EnvelopeOutcome,
  EnvelopePreset,
  GamePhase,
} from './game';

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
  /** 当前累计到手金额（初步结算后才有值：基础 + 信封 + 红包） */
  finalWinAmount: number | null;
  caseCount: number;
  playerName: string;
  /** —— 以下为庄家私密控盘字段，只同步到手机，大屏不渲染 —— */
  envelopeEnabled: boolean;
  envelopePreset: EnvelopePreset;
  /** 庄家是否送出信封（PENDING = 结算时由庄家现场决定） */
  envelopeOffer: EnvelopeOfferDecision;
  /** 本局庄家选择不送信封 */
  envelopeSkipped: boolean;
  /** 初步结算金额（成交价或开出的箱子金额） */
  baseWinAmount: number | null;
  envelopeOutcome: EnvelopeOutcome | null;
  envelopeDeclined: boolean;
  redPacketBonus: number;
  stats: {
    games: number;
    total: number;
    average: number;
    max: number;
  };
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
  | { type: 'banker:envelope'; id: string; preset: EnvelopePreset }
  | { type: 'banker:topup'; id: string }
  | { type: 'banker:envelope-offer'; id: string; decision: EnvelopeOfferDecision }
  | { type: 'ping' };

export type BankerControlCommand =
  | { kind: 'envelope'; preset: EnvelopePreset }
  | { kind: 'topup' }
  | { kind: 'offer'; decision: EnvelopeOfferDecision };

export type ControlKind = 'envelope' | 'topup' | 'offer';

export interface BankerControlResult {
  ok: boolean;
  message?: string;
}

export type TvToPhoneMessage =
  | { type: 'joined'; roomCode: string; snapshot: RoomGameSnapshot | null }
  | { type: 'room:state'; snapshot: RoomGameSnapshot }
  | { type: 'offer:ack'; id: string; ok: boolean; message?: string }
  | { type: 'control:ack'; id: string; kind: ControlKind; ok: boolean; message?: string }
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
