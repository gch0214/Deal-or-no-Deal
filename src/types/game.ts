export type CurrencySymbol = '¥' | '$' | '€' | '分';

export type CaseCountOption = 16 | 20 | 26;

export interface PresetConfig {
  id: string;
  name: string;
  description: string;
  currency: CurrencySymbol;
  amounts: number[];
  rounds: number[];
}

export interface BriefcaseItem {
  caseNumber: number; // 1-based printed on briefcase
  amount: number;
  isOpened: boolean;
  isPlayerCase: boolean;
  openedInRound?: number;
}

export interface BankerOfferRecord {
  round: number;
  amount: number;
  note?: string;
  decision: 'DEAL' | 'NO_DEAL';
  expectedValueAtOffer: number;
  remainingCasesCount: number;
}

export type GamePhase =
  | 'SETUP'
  | 'PICK_PLAYER_CASE'
  | 'OPEN_CASES'
  | 'REVEAL_CASE'
  | 'BANKER_CALLING'
  | 'BANKER_INPUT'
  | 'OFFER_DECISION'
  | 'FINAL_TWO_SWAP'
  | 'DEAL_PLAYOUT_CHOICE'
  | 'PLAYOUT_OPENING'
  | 'PLAYOUT_REVEAL'
  | 'PRELIM_RESULT'
  | 'ENVELOPE_PICK'
  | 'GAME_OVER';

export interface ActiveReveal {
  caseNumber: number;
  amount: number;
  tier: 'low' | 'mid' | 'high';
}

/** 21 号神秘信封的 5 种卡面 */
export type EnvelopeCardId = 'FLOOR' | 'PLUS_1000' | 'PLUS_1500' | 'PLUS_2000' | 'PLUS_0';

/** 庄家决定本局是否送出 21 号信封：待定（结算时再定）/ 送出 / 不送 */
export type EnvelopeOfferDecision = 'PENDING' | 'OFFER' | 'SKIP';

/** 庄家手机端的信封预设：自动 或 指定某张卡 */
export type EnvelopePreset = 'AUTO' | EnvelopeCardId;

export interface EnvelopeOutcome {
  cardId: EnvelopeCardId;
  bonus: number;
  /** 是否由庄家手机指定（仅手机端可见） */
  forced: boolean;
}

/** 荣耀榜单局记录 */
export interface GameRecord {
  id: string;
  nickname: string;
  currency: CurrencySymbol;
  caseCount: number;
  baseAmount: number;
  envelopeBonus: number;
  envelopeCardId: EnvelopeCardId | null;
  envelopeDeclined: boolean;
  redPacketBonus: number;
  finalAmount: number;
  path: string;
  playedAt: number;
}
