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
  | 'GAME_OVER';

export interface ActiveReveal {
  caseNumber: number;
  amount: number;
  tier: 'low' | 'mid' | 'high';
}
