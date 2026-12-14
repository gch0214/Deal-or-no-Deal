import type { CaseCountOption, CurrencySymbol, PresetConfig } from '../types/game';

export const ROUNDS_BY_CASE_COUNT: Record<CaseCountOption, number[]> = {
  // 16 total: 1 player + 15 board -> open 14 before Final 2
  16: [4, 3, 3, 2, 1, 1],
  // 20 total: 1 player + 19 board -> open 18 before Final 2
  20: [5, 4, 3, 2, 2, 1, 1],
  // 26 total (Classic US Deal or No Deal): 1 player + 25 board -> open 24 before Final 2
  26: [6, 5, 4, 3, 2, 1, 1, 1, 1],
};

export const BUILT_IN_PRESETS: PresetConfig[] = [
  {
    id: 'family-hongbao-16',
    name: '家庭红包版',
    description: '16 个箱子 · 6 轮对决 · 节奏紧凑，适合客厅聚会真金白银发红包',
    currency: '¥',
    amounts: [1, 2, 5, 8, 10, 18, 20, 28, 50, 66, 88, 100, 188, 288, 520, 888],
    rounds: ROUNDS_BY_CASE_COUNT[16],
  },
  {
    id: 'party-deluxe-20',
    name: '欢聚万元版',
    description: '20 个箱子 · 7 轮对决 · 悬念拉满，兼顾时长与心跳博弈',
    currency: '¥',
    amounts: [
      1, 5, 10, 20, 30, 50, 80, 100, 150, 200,
      300, 500, 800, 1000, 1500, 2000, 3000, 5000, 8000, 10000,
    ],
    rounds: ROUNDS_BY_CASE_COUNT[20],
  },
  {
    id: 'classic-us-26',
    name: '美版经典百万',
    description: '26 个箱子 · 9 轮原版赛制 · 从 0.01 到 1,000,000 完整复刻',
    currency: '$',
    amounts: [
      0.01, 1, 5, 10, 25, 50, 75, 100, 200, 300, 400, 500, 750,
      1000, 5000, 10000, 25000, 50000, 75000, 100000, 200000, 300000, 400000, 500000, 750000, 1000000,
    ],
    rounds: ROUNDS_BY_CASE_COUNT[26],
  },
];

/** 20 箱「欢聚万元版」福利局快捷金额板（自定义金额编辑时一键填充） */
export interface QuickAmountBoard {
  id: string;
  name: string;
  tagline: string;
  amounts: number[];
}

export const WELFARE_BOARDS_20: QuickAmountBoard[] = [
  {
    id: 'welfare-balanced',
    name: '主力均衡福利盘',
    tagline: '中间档齐全，节奏平稳',
    amounts: [
      0.01, 1, 10, 100, 500, 1000, 3000, 5000, 6000, 7000,
      8000, 8000, 9000, 9000, 10000, 10000, 10000, 10000, 10000, 10000,
    ],
  },
  {
    id: 'welfare-elder',
    name: '长辈稳健保底盘',
    tagline: '高额密集，越玩越安心',
    amounts: [
      0.01, 1, 10, 100, 500, 4000, 5000, 6000, 7000, 7500,
      8000, 8500, 9000, 9500, 10000, 10000, 10000, 10000, 10000, 10000,
    ],
  },
  {
    id: 'welfare-polar',
    name: '两极心跳刺激盘',
    tagline: '非大即小，心跳拉满',
    amounts: [
      0.01, 1, 5, 10, 20, 50, 100, 500, 10000, 10000,
      10000, 10000, 10000, 10000, 10000, 10000, 10000, 10000, 10000, 10000,
    ],
  },
];

export function sameAmountMultiset(a: number[], b: number[]): boolean {
  if (a.length !== b.length) return false;
  const sa = [...a].sort((x, y) => x - y);
  const sb = [...b].sort((x, y) => x - y);
  return sa.every((v, i) => v === sb[i]);
}

/** 两位小数精度求和，避免 0.01 带来的浮点尾差 */
export function sumAmounts(amounts: number[]): number {
  return Math.round(amounts.reduce((acc, v) => acc + v * 100, 0)) / 100;
}

/**
 * 20 箱 7 轮专用报价系数区间 [下限, 上限]（相对剩余期望）。
 * 第 4 轮为黄金收网轮。
 */
export const ROUND_FACTORS_20: { range: [number, number]; label: string }[] = [
  { range: [0.67, 0.73], label: '试探' },
  { range: [0.77, 0.83], label: '加压' },
  { range: [0.85, 0.91], label: '诱惑' },
  { range: [1.0, 1.05], label: '黄金收网轮' },
  { range: [0.92, 0.98], label: '惩罚贪心' },
  { range: [0.92, 0.98], label: '步步紧逼' },
  { range: [0.95, 1.01], label: '最后一搏' },
];

export const BANKER_QUICK_NOTES = [
  '见好就收，落袋为安！',
  '这局我很有诚意，别贪心。',
  '箱子里可能就剩一块钱了，考虑清楚！',
  '敢不敢再搏一轮？',
  '今天心情好，多给你加点！',
  '这是我能给出的最后底线。',
];

export function formatMoney(amount: number, currency: CurrencySymbol): string {
  const isFloat = !Number.isInteger(amount);
  const formatted = amount.toLocaleString('en-US', {
    minimumFractionDigits: isFloat ? 2 : 0,
    maximumFractionDigits: isFloat ? 2 : 0,
  });

  if (currency === '分') {
    return `${formatted} 分`;
  }
  return `${currency}${formatted}`;
}

export interface SuggestedOffer {
  ev: number;
  min: number;
  max: number;
  conservative: number;
  fair: number;
  aggressive: number;
  /** 建议系数区间（20 箱专用表时有值） */
  factorLow?: number;
  factorHigh?: number;
  roundLabel?: string;
}

export function getSuggestedOffer(
  remainingAmounts: number[],
  roundIndex: number,
  totalRounds: number,
  caseCount?: number
): SuggestedOffer {
  if (remainingAmounts.length === 0) {
    return { ev: 0, min: 0, max: 0, conservative: 0, fair: 0, aggressive: 0 };
  }
  const sum = remainingAmounts.reduce((acc, v) => acc + v, 0);
  const ev = sum / remainingAmounts.length;
  const min = Math.min(...remainingAmounts);
  const max = Math.max(...remainingAmounts);

  // Classic TV Banker progression: starts around 55%-70% EV in early rounds, climbs toward 92%-100% EV near the end
  const progress = totalRounds > 1 ? Math.min(1, roundIndex / (totalRounds - 1)) : 1;
  const baseFactor = 0.58 + progress * 0.37;

  const roundNice = (val: number) => {
    if (val >= 10000) return Math.round(val / 500) * 500;
    if (val >= 1000) return Math.round(val / 50) * 50;
    if (val >= 100) return Math.round(val / 5) * 5;
    if (val >= 10) return Math.round(val);
    return Math.round(val * 100) / 100;
  };

  if (caseCount === 20) {
    const entry = ROUND_FACTORS_20[Math.min(Math.max(roundIndex, 0), ROUND_FACTORS_20.length - 1)];
    const [low, high] = entry.range;
    return {
      ev,
      min,
      max,
      conservative: roundNice(ev * low),
      fair: roundNice(ev * ((low + high) / 2)),
      aggressive: roundNice(ev * high),
      factorLow: low,
      factorHigh: high,
      roundLabel: entry.label,
    };
  }

  return {
    ev,
    min,
    max,
    conservative: roundNice(ev * Math.max(0.4, baseFactor - 0.14)),
    fair: roundNice(ev * baseFactor),
    aggressive: roundNice(ev * Math.min(1.05, baseFactor + 0.12)),
  };
}

const STORAGE_KEY = 'dond_family_custom_config_v1';

export interface SavedSetupConfig {
  presetId: string;
  currency: CurrencySymbol;
  amounts: number[];
}

export function loadSavedSetup(): SavedSetupConfig | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedSetupConfig;
    if (
      parsed &&
      Array.isArray(parsed.amounts) &&
      (parsed.amounts.length === 16 || parsed.amounts.length === 20 || parsed.amounts.length === 26)
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function saveSetup(config: SavedSetupConfig): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage quota errors
  }
}
