import type { CurrencySymbol, EnvelopeCardId, EnvelopeOutcome, EnvelopePreset } from '../types/game';
import { formatMoney } from './presets';

/** 只有 20 箱「欢聚万元版」赛制启用 21 号信封与红包兜底 */
export const ENVELOPE_CASE_COUNT = 20;

export const ENVELOPE_FLOOR_TARGET = 5500;
export const ENVELOPE_FLOOR_OVERFLOW_BONUS = 500;
/** 自动模式下：当前奖金低于该值则必出保底卡 */
export const ENVELOPE_AUTO_FLOOR_THRESHOLD = 5000;
/** 庄家红包：最终金额低于该值时可一键补齐 */
export const RED_PACKET_TARGET = 5000;

export interface EnvelopeCardDef {
  id: EnvelopeCardId;
  title: string;
  shortLabel: string;
  detail: string;
}

export const ENVELOPE_CARDS: EnvelopeCardDef[] = [
  {
    id: 'FLOOR',
    title: '逆天改命',
    shortLabel: '保底补齐至 5,500',
    detail: '不足 ¥5,500 直接补齐；已达标则 +¥500',
  },
  { id: 'PLUS_1000', title: '额外加码', shortLabel: '+1,000', detail: '在当前奖金上 +¥1,000' },
  { id: 'PLUS_1500', title: '额外加码', shortLabel: '+1,500', detail: '在当前奖金上 +¥1,500' },
  { id: 'PLUS_2000', title: '额外加码', shortLabel: '+2,000', detail: '在当前奖金上 +¥2,000' },
  { id: 'PLUS_0', title: '保持不变', shortLabel: '+0', detail: '奖金维持原样' },
];

export function getEnvelopeCard(id: EnvelopeCardId): EnvelopeCardDef {
  return ENVELOPE_CARDS.find((c) => c.id === id) ?? ENVELOPE_CARDS[4];
}

function roundCents(v: number): number {
  return Math.round(v * 100) / 100;
}

/** 计算某张卡在当前奖金下的加码金额 */
export function computeEnvelopeBonus(base: number, cardId: EnvelopeCardId): number {
  switch (cardId) {
    case 'FLOOR':
      return base < ENVELOPE_FLOOR_TARGET
        ? roundCents(ENVELOPE_FLOOR_TARGET - base)
        : ENVELOPE_FLOOR_OVERFLOW_BONUS;
    case 'PLUS_1000':
      return 1000;
    case 'PLUS_1500':
      return 1500;
    case 'PLUS_2000':
      return 2000;
    default:
      return 0;
  }
}

/** 自动模式随机权重（当前奖金 ≥ 5,000 时生效，不含保底卡） */
const AUTO_WEIGHTS: { id: EnvelopeCardId; weight: number }[] = [
  { id: 'PLUS_0', weight: 30 },
  { id: 'PLUS_1000', weight: 35 },
  { id: 'PLUS_1500', weight: 20 },
  { id: 'PLUS_2000', weight: 15 },
];

function randomUnit(): number {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const arr = new Uint32Array(1);
    crypto.getRandomValues(arr);
    return arr[0] / 0x1_0000_0000;
  }
  return Math.random();
}

export function pickAutoEnvelopeCard(base: number, rand: () => number = randomUnit): EnvelopeCardId {
  if (base < ENVELOPE_AUTO_FLOOR_THRESHOLD) return 'FLOOR';
  const total = AUTO_WEIGHTS.reduce((acc, w) => acc + w.weight, 0);
  let roll = rand() * total;
  for (const w of AUTO_WEIGHTS) {
    if (roll < w.weight) return w.id;
    roll -= w.weight;
  }
  return AUTO_WEIGHTS[AUTO_WEIGHTS.length - 1].id;
}

export function resolveEnvelope(base: number, preset: EnvelopePreset): EnvelopeOutcome {
  const forced = preset !== 'AUTO';
  const cardId = forced ? preset : pickAutoEnvelopeCard(base);
  return { cardId, bonus: computeEnvelopeBonus(base, cardId), forced };
}

export function isEnvelopePreset(value: unknown): value is EnvelopePreset {
  return value === 'AUTO' || ENVELOPE_CARDS.some((c) => c.id === value);
}

export function describeEnvelopeOutcome(
  base: number,
  outcome: EnvelopeOutcome,
  currency: CurrencySymbol
): string {
  if (outcome.cardId === 'FLOOR' && base < ENVELOPE_FLOOR_TARGET) {
    return `保底补齐至 ${formatMoney(ENVELOPE_FLOOR_TARGET, currency)}`;
  }
  if (outcome.bonus === 0) return '保持不变';
  return `+${formatMoney(outcome.bonus, currency)}`;
}
