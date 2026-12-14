import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Trophy, ArrowLeftRight, ShieldCheck, Eye, Play, RotateCcw, Settings2 } from 'lucide-react';
import { formatMoney } from '../data/presets';
import type { BankerOfferRecord, BriefcaseItem, CurrencySymbol } from '../types/game';

interface FinalSwapStageProps {
  playerCase: BriefcaseItem;
  otherCase: BriefcaseItem;
  onDecide: (swap: boolean) => void;
}

export const FinalSwapStage: React.FC<FinalSwapStageProps> = ({
  playerCase,
  otherCase,
  onDecide,
}) => {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className="w-full rounded-2xl border-2 border-amber-400/55 bg-gradient-to-b from-[#131C31] to-[#0A101E] p-6 lg:p-8 text-center space-y-6 shadow-[0_0_70px_rgba(245,158,11,0.2)]"
    >
      <div className="space-y-2">
        <div className="text-sm font-semibold text-amber-400">
          终极二选一 · 场上仅剩最后 2 个箱子
        </div>
        <h2 className="text-3xl lg:text-4xl font-black text-white">
          坚守你的幸运箱，还是临阵换箱？
        </h2>
        <p className="text-sm text-slate-300">
          左右奖金板上亮着的最后 2 个金额，就藏在这两个箱子里。选定后将立刻全部揭晓！
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-2">
        {/* Keep Player's Case */}
        <button
          type="button"
          onClick={() => onDecide(false)}
          className="group rounded-2xl border-2 border-amber-400/70 bg-amber-500/10 hover:bg-amber-500/20 p-6 flex flex-col items-center gap-4 transition-all hover:-translate-y-1 cursor-pointer"
        >
          <div className="briefcase-shell-gold w-28 h-20 rounded-xl border border-amber-200/80 flex items-center justify-center">
            <span className="font-display text-5xl font-bold text-slate-950 tabular-nums">
              {playerCase.caseNumber}
            </span>
          </div>
          <div>
            <div className="flex items-center justify-center gap-1.5 text-lg font-black text-amber-300">
              <ShieldCheck className="w-5 h-5" />
              <span>坚守 #{playerCase.caseNumber} 号幸运箱</span>
            </div>
            <p className="text-xs text-slate-300 mt-1">相信开场第一直觉</p>
          </div>
        </button>

        {/* Swap to Last Remaining Case */}
        <button
          type="button"
          onClick={() => onDecide(true)}
          className="group rounded-2xl border-2 border-blue-400/60 bg-blue-500/10 hover:bg-blue-500/20 p-6 flex flex-col items-center gap-4 transition-all hover:-translate-y-1 cursor-pointer"
        >
          <div className="briefcase-shell w-28 h-20 rounded-xl border border-blue-300/70 flex items-center justify-center">
            <span className="font-display text-5xl font-bold text-white tabular-nums">
              {otherCase.caseNumber}
            </span>
          </div>
          <div>
            <div className="flex items-center justify-center gap-1.5 text-lg font-black text-blue-300">
              <ArrowLeftRight className="w-5 h-5" />
              <span>交换为 #{otherCase.caseNumber} 号箱</span>
            </div>
            <p className="text-xs text-slate-300 mt-1">放手一搏，改换门庭</p>
          </div>
        </button>
      </div>
    </motion.div>
  );
};

interface DealPlayoutChoiceProps {
  dealAmount: number;
  playerCaseNumber: number;
  unopenedOthersCount: number;
  currency: CurrencySymbol;
  onRevealNow: () => void;
  onStartPlayout: () => void;
}

export const DealPlayoutChoice: React.FC<DealPlayoutChoiceProps> = ({
  dealAmount,
  playerCaseNumber,
  unopenedOthersCount,
  currency,
  onRevealNow,
  onStartPlayout,
}) => {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.94 }}
      animate={{ opacity: 1, scale: 1 }}
      className="w-full rounded-2xl border-2 border-emerald-400/60 bg-gradient-to-b from-[#0E2421] via-[#0C1724] to-[#090F1C] p-6 lg:p-8 text-center space-y-6 shadow-[0_0_70px_rgba(16,185,129,0.25)]"
    >
      <div className="space-y-1.5">
        <div className="text-sm font-semibold text-emerald-400">DEAL · 交易达成！</div>
        <h2 className="text-3xl lg:text-4xl font-black text-white">
          恭喜锁定奖金
        </h2>
      </div>

      <div className="py-6 px-6 rounded-2xl bg-slate-950/85 border border-emerald-400/40">
        <div className="font-display text-6xl sm:text-7xl font-bold text-emerald-300 tabular-nums">
          {formatMoney(dealAmount, currency)}
        </div>
      </div>

      <p className="text-sm lg:text-base text-slate-300 max-w-md mx-auto">
        奖金已经稳稳到手！现在最刺激的问题来了：你一开始挑的 <strong>#{playerCaseNumber} 号幸运箱</strong>里究竟藏着多少钱？
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
        <button
          type="button"
          onClick={onRevealNow}
          className="flex items-center justify-center gap-2 py-4 px-5 rounded-xl bg-amber-400 text-slate-950 font-black text-base hover:bg-amber-300 transition-colors cursor-pointer"
        >
          <Eye className="w-5 h-5" />
          <span>立刻揭晓幸运箱真相</span>
        </button>

        {unopenedOthersCount > 0 && (
          <button
            type="button"
            onClick={onStartPlayout}
            className="flex items-center justify-center gap-2 py-4 px-5 rounded-xl bg-slate-800 border border-white/15 text-white font-bold text-base hover:bg-slate-700 transition-colors cursor-pointer"
          >
            <Play className="w-5 h-5" />
            <span>先继续开箱看戏（余 {unopenedOthersCount} 箱）</span>
          </button>
        )}
      </div>
    </motion.div>
  );
};

interface GameOverStageProps {
  cases: BriefcaseItem[];
  playerCase: BriefcaseItem;
  finalWinAmount: number;
  wonViaDeal: boolean;
  swappedToCaseNumber: number | null;
  offerHistory: BankerOfferRecord[];
  currency: CurrencySymbol;
  onPlayAgain: () => void;
  onBackToSetup: () => void;
  /** 顶部小标题，默认「本局终极揭晓」 */
  heading?: string;
  /** 提供时替换底部「再来一局」按钮区（用于初步结算 + 21 号信封邀请） */
  footer?: React.ReactNode;
}

export const GameOverStage: React.FC<GameOverStageProps> = ({
  cases,
  playerCase,
  finalWinAmount,
  wonViaDeal,
  swappedToCaseNumber,
  offerHistory,
  currency,
  onPlayAgain,
  onBackToSetup,
  heading = '本局终极揭晓',
  footer,
}) => {
  const [showAllCases, setShowAllCases] = useState(false);

  const sortedAmounts = [...cases.map((c) => c.amount)].sort((a, b) => a - b);
  const topQuartileThreshold = sortedAmounts[Math.floor(sortedAmounts.length * 0.75)] ?? 0;

  const diff = finalWinAmount - playerCase.amount;
  const swappedCase =
    swappedToCaseNumber !== null
      ? cases.find((c) => c.caseNumber === swappedToCaseNumber) ?? null
      : null;

  let verdictTitle = '';
  let verdictSub = '';
  let verdictTone = 'text-amber-300';

  if (wonViaDeal) {
    if (diff > 0) {
      verdictTitle = `完胜庄家！净赚 ${formatMoney(diff, currency)}`;
      verdictSub = `你的 #${playerCase.caseNumber} 号幸运箱里其实只有 ${formatMoney(playerCase.amount, currency)}，这波高价卖给庄家血赚！`;
      verdictTone = 'text-emerald-300';
    } else if (diff === 0) {
      verdictTitle = '精准对等！分毫不差';
      verdictSub = `庄家报价与你 #${playerCase.caseNumber} 号幸运箱的金额一模一样，完美收官！`;
      verdictTone = 'text-amber-300';
    } else {
      verdictTitle = `稳健落袋 · 幸运箱原值 ${formatMoney(playerCase.amount, currency)}`;
      verdictSub = `虽然早一步成交少拿了 ${formatMoney(Math.abs(diff), currency)}，但零风险锁下 ${formatMoney(finalWinAmount, currency)} 依然漂亮！`;
      verdictTone = 'text-amber-300';
    }
  } else if (swappedCase) {
    if (swappedCase.amount > playerCase.amount) {
      verdictTitle = `神级换箱！逆转多赢 ${formatMoney(swappedCase.amount - playerCase.amount, currency)}`;
      verdictSub = `原 #${playerCase.caseNumber} 号箱只有 ${formatMoney(playerCase.amount, currency)}，临阵换到 #${swappedCase.caseNumber} 号箱一战封神！`;
      verdictTone = 'text-emerald-300';
    } else {
      verdictTitle = `惊险换箱 · 原箱藏着 ${formatMoney(playerCase.amount, currency)}`;
      verdictSub = `虽然换到了 #${swappedCase.caseNumber} 号箱的 ${formatMoney(swappedCase.amount, currency)}，但这份胆识值回票价！`;
      verdictTone = 'text-amber-300';
    }
  } else {
    if (finalWinAmount >= topQuartileThreshold) {
      verdictTitle = '坚守到底，大奖收入囊中！';
      verdictSub = `一路拒绝庄家诱惑，凭借 #${playerCase.caseNumber} 号幸运箱抱走高额大奖！`;
      verdictTone = 'text-emerald-300';
    } else {
      verdictTitle = '孤注一掷，心跳拉满的一局！';
      verdictSub = `坚持打开了自己的 #${playerCase.caseNumber} 号幸运箱，下一局再向庄家讨回来！`;
      verdictTone = 'text-amber-300';
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="w-full rounded-2xl border-2 border-amber-400/55 bg-gradient-to-b from-[#131D33] via-[#0D1424] to-[#080D18] p-3 sm:p-6 lg:p-8 space-y-3 sm:space-y-6 shadow-[0_0_80px_rgba(245,158,11,0.2)]"
    >
      <div className="text-center space-y-1 sm:space-y-2">
        <div className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-amber-400">
          <Trophy className="w-4 h-4" />
          <span>{heading}</span>
        </div>
        <h2 className={`text-lg sm:text-2xl lg:text-3xl font-black ${verdictTone} [text-wrap:balance]`}>
          {verdictTitle}
        </h2>
        <p className="text-xs sm:text-sm text-slate-300 max-w-xl mx-auto">{verdictSub}</p>
      </div>

      {/* Main Comparison Cards */}
      <div className="grid grid-cols-2 gap-2 sm:gap-4">
        <div className="rounded-xl bg-slate-950/90 border border-amber-400/50 p-2.5 sm:p-5 text-center">
          <div className="text-[10px] sm:text-xs font-semibold text-amber-400 mb-1">
            {wonViaDeal ? '最终成交收益（DEAL）' : swappedCase ? `换箱后赢得（#${swappedCase.caseNumber} 号箱）` : `坚守到底赢得（#${playerCase.caseNumber} 号箱）`}
          </div>
          <div className="font-display text-3xl sm:text-5xl lg:text-6xl font-bold text-amber-300 tabular-nums">
            {formatMoney(finalWinAmount, currency)}
          </div>
        </div>

        <div className="rounded-xl bg-slate-900/80 border border-white/15 p-2.5 sm:p-5 text-center">
          <div className="text-[10px] sm:text-xs font-semibold text-slate-400 mb-1">
            开场选中的 #{playerCase.caseNumber} 号幸运箱原值
          </div>
          <div className="font-display text-3xl sm:text-5xl lg:text-6xl font-bold text-white tabular-nums">
            {formatMoney(playerCase.amount, currency)}
          </div>
        </div>
      </div>

      {/* Offer History Timeline (hidden on the compact preliminary-result page) */}
      {offerHistory.length > 0 && !footer && (
        <div className="rounded-xl bg-slate-950/60 border border-white/10 p-2.5 sm:p-4 space-y-1.5 sm:space-y-2">
          <div className="text-xs font-semibold text-slate-400">庄家出价全记录</div>
          <div className="flex flex-wrap gap-2">
            {offerHistory.map((item) => (
              <div
                key={item.round}
                className={`px-2 sm:px-3 py-1 sm:py-1.5 rounded-lg border text-[11px] sm:text-xs tabular-nums ${
                  item.decision === 'DEAL'
                    ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200 font-bold'
                    : 'bg-slate-900 border-white/10 text-slate-300'
                }`}
              >
                第{item.round}轮 · {formatMoney(item.amount, currency)}（{item.decision === 'DEAL' ? '成交' : '拒绝'}）
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Expandable Full Board Reveal */}
      <div className={`space-y-2 sm:space-y-3 ${footer ? 'hidden' : ''}`}>
        <button
          type="button"
          onClick={() => setShowAllCases((prev) => !prev)}
          className="text-xs font-medium text-slate-400 hover:text-amber-300 transition-colors cursor-pointer"
        >
          {showAllCases ? '收起全部箱子底牌 ▲' : `查看全部 ${cases.length} 个箱子底牌分布 ▼`}
        </button>

        {showAllCases && (
          <div className="grid grid-cols-4 sm:grid-cols-6 gap-2 pt-1">
            {cases.map((c) => {
              const isHighlight = c.caseNumber === playerCase.caseNumber || c.caseNumber === swappedToCaseNumber;
              return (
                <div
                  key={c.caseNumber}
                  className={`rounded-lg p-2 text-center border ${
                    isHighlight
                      ? 'bg-amber-500/20 border-amber-400/60'
                      : 'bg-slate-950/70 border-white/10'
                  }`}
                >
                  <div className="text-[11px] text-slate-400 tabular-nums">#{c.caseNumber}</div>
                  <div className="font-display text-sm font-bold text-white tabular-nums">
                    {formatMoney(c.amount, currency)}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {footer ?? (
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-white/10">
        <button
          type="button"
          onClick={onPlayAgain}
          className="flex items-center justify-center gap-2 py-4 px-6 rounded-xl bg-gradient-to-r from-amber-500 via-amber-400 to-yellow-500 text-slate-950 font-black text-lg hover:brightness-110 transition-all cursor-pointer"
        >
          <RotateCcw className="w-5 h-5" />
          <span>原配置再来一局</span>
        </button>
        <button
          type="button"
          onClick={onBackToSetup}
          className="flex items-center justify-center gap-2 py-4 px-6 rounded-xl bg-slate-800 border border-white/15 text-white font-bold text-lg hover:bg-slate-700 transition-colors cursor-pointer"
        >
          <Settings2 className="w-5 h-5" />
          <span>修改金额或切换版本</span>
        </button>
      </div>
      )}
    </motion.div>
  );
};
