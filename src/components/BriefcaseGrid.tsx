import React from 'react';
import { Briefcase, Lock } from 'lucide-react';
import { formatMoney } from '../data/presets';
import type { BriefcaseItem, CurrencySymbol } from '../types/game';

interface BriefcaseGridProps {
  cases: BriefcaseItem[];
  currency: CurrencySymbol;
  selectable: boolean;
  isPickingPlayerCase: boolean;
  onSelectCase: (caseNumber: number) => void;
}

export const BriefcaseGrid: React.FC<BriefcaseGridProps> = ({
  cases,
  currency,
  selectable,
  isPickingPlayerCase,
  onSelectCase,
}) => {
  const total = cases.length;
  const gridColsClass =
    total <= 16
      ? 'grid-cols-4 gap-2 sm:gap-3 lg:gap-4'
      : total <= 20
        ? 'grid-cols-5 gap-1.5 sm:gap-3 lg:gap-3.5'
        : 'grid-cols-6 sm:grid-cols-7 xl:grid-cols-6 gap-1 sm:gap-2.5 lg:gap-3';

  return (
    <div className={`grid ${gridColsClass} w-full`}>
      {cases.map((item) => {
        if (item.isPlayerCase) {
          return (
            <div
              key={item.caseNumber}
              className="relative aspect-[4/3] rounded-xl border border-dashed border-amber-400/40 bg-amber-500/5 flex flex-col items-center justify-center text-amber-300/80 select-none"
            >
              <Lock className="w-3.5 h-3.5 sm:w-4 sm:h-4 sm:mb-1 opacity-75" />
              <span className="font-display text-xs sm:text-sm font-semibold tabular-nums">
                #{item.caseNumber}
              </span>
              <span className="hidden sm:block text-[11px] text-amber-200/70">已选为幸运箱</span>
            </div>
          );
        }

        if (item.isOpened) {
          return (
            <div
              key={item.caseNumber}
              className="relative aspect-[4/3] rounded-xl border border-slate-800/70 bg-slate-950/45 flex flex-col items-center justify-center select-none opacity-65"
            >
              <span className="font-display text-[10px] sm:text-xs text-slate-600 tabular-nums">
                #{item.caseNumber}
              </span>
              <span className="font-display text-[10px] sm:text-sm font-semibold text-slate-500 tabular-nums line-through sm:mt-0.5 leading-tight">
                {formatMoney(item.amount, currency)}
              </span>
            </div>
          );
        }

        return (
          <button
            key={item.caseNumber}
            type="button"
            disabled={!selectable}
            onClick={() => onSelectCase(item.caseNumber)}
            className={`group relative aspect-[4/3] rounded-xl flex flex-col items-center justify-center transition-transform duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
              selectable
                ? 'cursor-pointer hover:-translate-y-1 hover:scale-[1.03] active:scale-[0.98]'
                : 'cursor-default opacity-80'
            }`}
            aria-label={`选择 ${item.caseNumber} 号箱`}
          >
            {/* Briefcase Handle */}
            <div className="w-6 sm:w-10 h-2 sm:h-2.5 -mb-0.5 rounded-t-md border-2 border-b-0 border-slate-400/70 group-hover:border-amber-300 transition-colors bg-transparent" />

            {/* Briefcase Metallic Body */}
            <div
              className={`relative w-full flex-1 rounded-xl border flex flex-col items-center justify-center overflow-hidden transition-colors ${
                isPickingPlayerCase
                  ? 'briefcase-shell border-amber-400/45 group-hover:border-amber-300 group-hover:shadow-[0_0_24px_rgba(245,158,11,0.35)]'
                  : 'briefcase-shell border-slate-500/50 group-hover:border-amber-400/90 group-hover:shadow-[0_0_20px_rgba(245,158,11,0.28)]'
              }`}
            >
              {/* Twin Top Metallic Latches */}
              <div className="hidden sm:block absolute top-1.5 left-3 w-3 h-1.5 rounded-sm bg-slate-300/70 group-hover:bg-amber-300 transition-colors" />
              <div className="hidden sm:block absolute top-1.5 right-3 w-3 h-1.5 rounded-sm bg-slate-300/70 group-hover:bg-amber-300 transition-colors" />

              {/* Subtle center horizontal seam */}
              <div className="absolute inset-x-0 top-3.5 h-px bg-white/10" />

              {/* Case Number */}
              <span className="font-display text-xl sm:text-3xl lg:text-4xl font-bold text-white tracking-wider tabular-nums drop-shadow-[0_2px_4px_rgba(0,0,0,0.65)] group-hover:text-amber-300 transition-colors">
                {item.caseNumber}
              </span>
            </div>
          </button>
        );
      })}
    </div>
  );
};

interface PlayerCasePodiumProps {
  playerCase: BriefcaseItem | null;
  playoutDealAmount: number | null;
  currency: CurrencySymbol;
}

export const PlayerCasePodium: React.FC<PlayerCasePodiumProps> = ({
  playerCase,
  playoutDealAmount,
  currency,
}) => {
  return (
    <div className="w-full rounded-2xl bg-[#0D1526]/90 border border-white/10 px-3 sm:px-5 py-2 sm:py-3.5 flex flex-wrap items-center justify-between gap-2 sm:gap-4">
      <div className="flex items-center gap-3 sm:gap-4">
        {playerCase ? (
          <div className="relative flex flex-col items-center">
            <div className="w-7 h-1.5 rounded-t border-2 border-b-0 border-amber-300/80" />
            <div className="briefcase-shell-gold w-11 h-8 sm:w-16 sm:h-12 rounded-lg border border-amber-200/70 flex items-center justify-center">
              <span className="font-display text-lg sm:text-2xl font-bold text-slate-950 tabular-nums">
                {playerCase.caseNumber}
              </span>
            </div>
          </div>
        ) : (
          <div className="w-16 h-12 rounded-lg border border-dashed border-amber-400/40 bg-amber-500/5 flex items-center justify-center text-amber-400/70">
            <Briefcase className="w-5 h-5" />
          </div>
        )}

        <div>
          <div className="text-xs text-amber-300/90 font-semibold">挑战者幸运箱</div>
          <div className="text-sm sm:text-base lg:text-lg font-bold text-white">
            {playerCase ? `第 ${playerCase.caseNumber} 号箱（已锁定底牌）` : '尚未选定 · 请点击上方任意箱子'}
          </div>
        </div>
      </div>

      {playoutDealAmount !== null && (
        <div className="text-right">
          <div className="text-xs text-emerald-400 font-medium">已锁定成交金额（演练看戏中）</div>
          <div className="font-display text-xl sm:text-2xl font-bold text-emerald-300 tabular-nums">
            {formatMoney(playoutDealAmount, currency)}
          </div>
        </div>
      )}
    </div>
  );
};
