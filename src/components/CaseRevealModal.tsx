import React, { useEffect } from 'react';
import { motion } from 'motion/react';
import { ArrowRight } from 'lucide-react';
import { formatMoney } from '../data/presets';
import type { ActiveReveal, CurrencySymbol } from '../types/game';

interface CaseRevealModalProps {
  reveal: ActiveReveal;
  currency: CurrencySymbol;
  remainingInRound: number;
  isPlayout: boolean;
  onConfirm: () => void;
}

export const CaseRevealModal: React.FC<CaseRevealModalProps> = ({
  reveal,
  currency,
  remainingInRound,
  isPlayout,
  onConfirm,
}) => {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onConfirm();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onConfirm]);

  const verdict =
    reveal.tier === 'low'
      ? {
          title: '好签！小额成功排雷',
          accentText: 'text-blue-300',
          boxClass: 'from-blue-600/90 via-blue-700/90 to-slate-900 border-blue-400/70',
          glowClass: 'shadow-[0_0_70px_rgba(59,130,246,0.35)]',
        }
      : reveal.tier === 'mid'
        ? {
            title: '中档金额出局',
            accentText: 'text-slate-200',
            boxClass: 'from-slate-700/95 via-slate-800/95 to-slate-950 border-slate-400/50',
            glowClass: 'shadow-[0_0_60px_rgba(148,163,184,0.25)]',
          }
        : {
            title: '大奖遗憾出局！',
            accentText: 'text-amber-300',
            boxClass: 'from-amber-600/90 via-red-800/90 to-slate-950 border-amber-400/80',
            glowClass: 'shadow-[0_0_80px_rgba(245,158,11,0.42)]',
          };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-6"
      role="dialog"
      aria-modal="true"
      aria-label={`揭晓 ${reveal.caseNumber} 号箱`}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.86, y: 18 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
        className={`relative w-full max-w-lg rounded-2xl bg-gradient-to-b ${verdict.boxClass} border-2 p-8 text-center ${verdict.glowClass}`}
      >
        <div className="text-sm font-semibold tracking-wider text-slate-200/90 mb-2">
          第 {reveal.caseNumber} 号手提箱 · 现场揭晓
        </div>

        <motion.div
          initial={{ opacity: 0, scale: 0.72 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.14, duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
          className="my-6 py-7 px-6 rounded-xl bg-slate-950/75 border border-white/15"
        >
          <div className="font-display text-6xl sm:text-7xl font-bold tracking-wide text-white tabular-nums drop-shadow-[0_4px_16px_rgba(0,0,0,0.6)]">
            {formatMoney(reveal.amount, currency)}
          </div>
        </motion.div>

        <div className={`text-xl font-bold mb-6 ${verdict.accentText}`}>
          {verdict.title}
        </div>

        <button
          type="button"
          onClick={onConfirm}
          autoFocus
          className="w-full flex items-center justify-center gap-2 px-6 py-4 rounded-xl bg-white text-slate-950 font-bold text-lg hover:bg-amber-300 transition-colors cursor-pointer"
        >
          <span>
            {isPlayout
              ? '继续看戏'
              : remainingInRound > 0
                ? `确认（本轮还需开 ${remainingInRound} 个箱）`
                : '本轮完毕 · 等待庄家来电'}
          </span>
          <ArrowRight className="w-5 h-5" />
        </button>

        <p className="text-xs text-slate-300/70 mt-3">
          按 Enter 或空格键也可快速继续
        </p>
      </motion.div>
    </div>
  );
};
