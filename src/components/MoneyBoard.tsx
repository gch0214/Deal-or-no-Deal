import React from 'react';
import { formatMoney } from '../data/presets';
import type { CurrencySymbol } from '../types/game';

interface MoneyBoardSlot {
  id: string;
  amount: number;
  eliminated: boolean;
  justEliminated: boolean;
}

interface MoneyBoardProps {
  side: 'left' | 'right';
  slots: MoneyBoardSlot[];
  currency: CurrencySymbol;
  /** 'grid'：手机/平板用的紧凑两列芯片布局 */
  variant?: 'column' | 'grid';
}

export const MoneyBoard: React.FC<MoneyBoardProps> = ({ side, slots, currency, variant = 'column' }) => {
  const isHigh = side === 'right';
  const compact = slots.length > 10;

  if (variant === 'grid') {
    return (
      <aside aria-label={isHigh ? '高额奖金榜' : '低额奖金榜'} className="flex flex-col gap-1 w-full select-none">
        <div
          className={`flex items-center justify-between px-1 text-[11px] font-semibold ${
            isHigh ? 'text-amber-400/90' : 'text-blue-300/90'
          }`}
        >
          <span>{isHigh ? '大奖区' : '小额区'}</span>
          <span className="tabular-nums text-slate-400">
            余 {slots.filter((s) => !s.eliminated).length}/{slots.length}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-1">
          {slots.map((slot) => (
            <div
              key={slot.id}
              className={`rounded border text-center py-0.5 sm:py-1 font-display font-bold tabular-nums leading-tight text-xs sm:text-sm transition-all duration-300 ${
                slot.eliminated
                  ? 'money-bar-eliminated border-slate-800/80 text-slate-600 line-through decoration-slate-500/80'
                  : isHigh
                    ? 'money-bar-high text-slate-950 border-amber-300/40'
                    : 'money-bar-low text-white border-blue-300/30'
              } ${slot.justEliminated ? 'ring-2 ring-white' : ''}`}
            >
              {formatMoney(slot.amount, currency)}
            </div>
          ))}
        </div>
      </aside>
    );
  }

  return (
    <aside
      aria-label={isHigh ? '高额奖金榜' : '低额奖金榜'}
      className="flex flex-col gap-1.5 w-full select-none"
    >
      <div
        className={`flex items-center justify-between px-2 pb-1 text-xs font-semibold tracking-wide ${
          isHigh ? 'text-amber-400/90' : 'text-blue-300/90'
        }`}
      >
        <span>{isHigh ? '大奖区' : '小额区'}</span>
        <span className="tabular-nums text-slate-400">
          余 {slots.filter((s) => !s.eliminated).length}/{slots.length}
        </span>
      </div>

      <div className={`flex flex-col ${compact ? 'gap-1' : 'gap-1.5'}`}>
        {slots.map((slot) => {
          const activeClass = isHigh
            ? 'money-bar-high text-slate-950 border-amber-300/40'
            : 'money-bar-low text-white border-blue-300/30';

          return (
            <div
              key={slot.id}
              className={`relative flex items-center justify-center rounded-md border transition-all duration-300 ${
                compact ? 'py-1.5 px-2' : 'py-2 px-3'
              } ${
                slot.eliminated
                  ? 'money-bar-eliminated border-slate-800/80 text-slate-600'
                  : activeClass
              } ${
                slot.justEliminated
                  ? 'ring-2 ring-white scale-[1.03]'
                  : ''
              }`}
            >
              <span
                className={`font-display font-bold tracking-wider tabular-nums leading-none ${
                  compact ? 'text-base lg:text-lg' : 'text-lg lg:text-xl'
                } ${slot.eliminated ? 'line-through decoration-slate-500/80' : ''}`}
              >
                {formatMoney(slot.amount, currency)}
              </span>
            </div>
          );
        })}
      </div>
    </aside>
  );
};
