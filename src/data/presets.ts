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

export function getSuggestedOffer(
  remainingAmounts: number[],
  roundIndex: number,
  totalRounds: number
): {
  ev: number;
  min: number;
  max: number;
  conservative: number;
  fair: number;
  aggressive: number;
} {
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
