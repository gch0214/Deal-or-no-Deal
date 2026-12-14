import type { CurrencySymbol, GameRecord } from '../types/game';

const LEADERBOARD_KEY = 'dond_family_leaderboard_v1';

export function loadLeaderboard(): GameRecord[] {
  try {
    const raw = localStorage.getItem(LEADERBOARD_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (r): r is GameRecord =>
        r && typeof r === 'object' && typeof r.finalAmount === 'number' && typeof r.nickname === 'string'
    );
  } catch {
    return [];
  }
}

export function saveLeaderboard(records: GameRecord[]): void {
  try {
    localStorage.setItem(LEADERBOARD_KEY, JSON.stringify(records));
  } catch {
    // Ignore storage quota errors
  }
}

export function sortLeaderboard(records: GameRecord[]): GameRecord[] {
  return [...records].sort((a, b) => b.finalAmount - a.finalAmount || a.playedAt - b.playedAt);
}

export function defaultNickname(records: GameRecord[]): string {
  return `挑战者 ${records.length + 1} 号`;
}

export interface PayoutStats {
  games: number;
  total: number;
  average: number;
  max: number;
}

/** 只统计与当前币种一致的局，避免混算 */
export function computePayoutStats(records: GameRecord[], currency: CurrencySymbol): PayoutStats {
  const list = records.filter((r) => r.currency === currency);
  const total = Math.round(list.reduce((acc, r) => acc + r.finalAmount * 100, 0)) / 100;
  return {
    games: list.length,
    total,
    average: list.length > 0 ? Math.round((total / list.length) * 100) / 100 : 0,
    max: list.reduce((acc, r) => Math.max(acc, r.finalAmount), 0),
  };
}
