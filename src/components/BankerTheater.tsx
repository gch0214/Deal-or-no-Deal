import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { PhoneCall, Eye, EyeOff, Handshake, Flame, RotateCcw, Check, X, Smartphone } from 'lucide-react';
import { BANKER_QUICK_NOTES, formatMoney, getSuggestedOffer } from '../data/presets';
import type { BankerOfferRecord, CurrencySymbol, GamePhase } from '../types/game';

import bankerBoothImg from '../assets/images/banker_silhouette_booth_1797172184644.jpg';

const BANKER_BOOTH_IMAGE = bankerBoothImg;

interface BankerTheaterProps {
  phase: Extract<GamePhase, 'BANKER_CALLING' | 'BANKER_INPUT' | 'OFFER_DECISION'>;
  roundNumber: number;
  totalRounds: number;
  currency: CurrencySymbol;
  remainingAmounts: number[];
  offerHistory: BankerOfferRecord[];
  currentOffer: number | null;
  currentNote: string;
  playerCaseNumber: number;
  bankerPhoneConnected: boolean;
  caseCount?: number;
  onOpenPairing: () => void;
  onAnswerCall: () => void;
  onSubmitOffer: (offer: number, note: string) => void;
  onChooseDeal: () => void;
  onChooseNoDeal: () => void;
}

export const BankerTheater: React.FC<BankerTheaterProps> = ({
  phase,
  roundNumber,
  totalRounds,
  currency,
  remainingAmounts,
  offerHistory,
  currentOffer,
  currentNote,
  playerCaseNumber,
  bankerPhoneConnected,
  caseCount,
  onOpenPairing,
  onAnswerCall,
  onSubmitOffer,
  onChooseDeal,
  onChooseNoDeal,
}) => {
  const [offerText, setOfferText] = useState('');
  const [noteText, setNoteText] = useState('');
  const [showMathHint, setShowMathHint] = useState(false);
  const [confirmingDeal, setConfirmingDeal] = useState(false);
  const [boothImgFailed, setBoothImgFailed] = useState(false);
  const [inputError, setInputError] = useState('');

  const suggestions = useMemo(
    () => getSuggestedOffer(remainingAmounts, roundNumber - 1, totalRounds, caseCount),
    [remainingAmounts, roundNumber, totalRounds, caseCount]
  );

  // Dynamically choose quick-add increments matching the scale of remaining amounts
  const quickSteps = useMemo(() => {
    const max = suggestions.max;
    if (max >= 100000) return [1000, 5000, 10000, 50000];
    if (max >= 5000) return [100, 500, 1000, 2000];
    if (max >= 500) return [10, 50, 100, 200];
    return [1, 5, 10, 50];
  }, [suggestions.max]);

  const handleQuickAdd = (delta: number) => {
    const current = parseFloat(offerText) || 0;
    const next = Math.max(0, Math.round((current + delta) * 100) / 100);
    setOfferText(String(next));
    setInputError('');
  };

  const handleOfferSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseFloat(offerText);
    if (Number.isNaN(parsed) || parsed < 0 || offerText.trim() === '') {
      setInputError('请输入有效的庄家报价金额');
      return;
    }
    setInputError('');
    setConfirmingDeal(false);
    onSubmitOffer(parsed, noteText.trim());
    setOfferText('');
    setNoteText('');
    setShowMathHint(false);
  };

  const isFinalOffer = remainingAmounts.length === 2;

  return (
    <div className="w-full h-full flex flex-col justify-center">
      {/* Phase 1: BANKER CALLING */}
      {phase === 'BANKER_CALLING' && (
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.25 }}
          className="relative overflow-hidden rounded-2xl border border-red-500/40 bg-[#0D1322] shadow-[0_0_50px_rgba(220,38,38,0.22)]"
        >
          {/* Atmospheric Banker Booth Banner */}
          <div className="relative h-56 sm:h-64 w-full overflow-hidden">
            {!boothImgFailed ? (
              <img
                src={BANKER_BOOTH_IMAGE}
                alt="神秘庄家包厢"
                referrerPolicy="no-referrer"
                onError={() => setBoothImgFailed(true)}
                className="h-full w-full object-cover object-center"
              />
            ) : (
              <div className="h-full w-full bg-gradient-to-br from-red-950 via-slate-950 to-amber-950" />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-[#0D1322] via-[#0D1322]/45 to-black/30" />

            <div className="absolute inset-x-0 bottom-4 px-6 flex items-end justify-between gap-4">
              <div>
                <div className="text-sm font-semibold text-red-400 mb-1">
                  第 {roundNumber} 轮开箱完毕 · 场上剩余 {remainingAmounts.length} 个箱子
                </div>
                <h2 className="text-3xl lg:text-4xl font-black text-white tracking-tight">
                  {isFinalOffer ? '终极庄家来电！' : '庄家来电！'}
                </h2>
              </div>
              <motion.div
                animate={{ rotate: [-12, 12, -12, 12, 0] }}
                transition={{ repeat: Infinity, duration: 1.4, repeatDelay: 0.8 }}
                className="w-14 h-14 rounded-full bg-red-600/90 border border-red-300/60 flex items-center justify-center shadow-[0_0_24px_rgba(220,38,38,0.65)] shrink-0"
              >
                <PhoneCall className="w-7 h-7 text-white" />
              </motion.div>
            </div>
          </div>

          <div className="p-6 lg:p-8 space-y-5">
            {bankerPhoneConnected ? (
              <>
                <div className="rounded-xl bg-emerald-950/50 border border-emerald-400/40 px-5 py-4 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <Smartphone className="w-6 h-6 text-emerald-400 shrink-0" />
                    <div>
                      <div className="text-base font-bold text-emerald-200">
                        庄家手机已连线 · 正在私密斟酌报价...
                      </div>
                      <p className="text-xs text-slate-300 mt-0.5">
                        庄家在手机上点击「立即推送报价」后，大屏将瞬间亮出本轮金额
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <span className="text-xs text-slate-400">
                    手机不在手边？也可直接在电视上输入
                  </span>
                  <button
                    type="button"
                    onClick={onAnswerCall}
                    className="px-4 py-2 rounded-lg bg-slate-800/90 border border-white/10 text-xs font-medium text-slate-200 hover:bg-slate-700 hover:text-white transition-colors cursor-pointer whitespace-nowrap"
                  >
                    改用大屏本机输入报价
                  </button>
                </div>
              </>
            ) : (
              <>
                <p className="text-base text-slate-300 leading-relaxed">
                  请担任<span className="text-amber-300 font-bold">庄家</span>的主持人查看左右两侧剩余金额，用手机扫码私密报价或直接在大屏输入本轮买断价格。
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                  <button
                    type="button"
                    onClick={onAnswerCall}
                    className="sm:col-span-7 flex items-center justify-center gap-2.5 px-6 py-4 rounded-xl bg-gradient-to-r from-red-600 via-red-500 to-amber-600 text-white font-black text-lg tracking-wide shadow-[0_8px_28px_rgba(220,38,38,0.4)] hover:brightness-110 active:scale-[0.99] transition-all cursor-pointer"
                  >
                    <PhoneCall className="w-5 h-5" />
                    <span>接听电话 · 大屏输入报价</span>
                  </button>

                  <button
                    type="button"
                    onClick={onOpenPairing}
                    className="sm:col-span-5 flex items-center justify-center gap-2 px-5 py-4 rounded-xl bg-slate-900 border border-amber-400/40 text-amber-300 font-bold text-base hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Smartphone className="w-5 h-5" />
                    <span>手机扫码私密报价</span>
                  </button>
                </div>
              </>
            )}
          </div>
        </motion.div>
      )}

      {/* Phase 2: BANKER INPUT */}
      {phase === 'BANKER_INPUT' && (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22 }}
          className="rounded-2xl border border-amber-400/35 bg-[#0D1526]/95 p-6 lg:p-7 space-y-5 shadow-[0_12px_45px_rgba(0,0,0,0.55)]"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/10">
            <div>
              <div className="text-xs font-semibold text-amber-400">
                庄家控制台 · 第 {roundNumber} 轮{isFinalOffer ? '（最终报价）' : ''}
              </div>
              <h2 className="text-2xl font-black text-white mt-0.5">请输入庄家出价</h2>
            </div>

            <button
              type="button"
              onClick={() => setShowMathHint((prev) => !prev)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800/90 border border-white/10 text-xs font-medium text-slate-300 hover:text-amber-300 hover:border-amber-400/40 transition-colors cursor-pointer whitespace-nowrap"
            >
              {showMathHint ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              <span>{showMathHint ? '隐藏数学参考' : '查看数学参考'}</span>
            </button>
          </div>

          {/* Optional collapsible EV reference for the Banker */}
          {showMathHint && (
            <div className="rounded-xl bg-slate-900/90 border border-amber-400/25 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300">
                <span>
                  剩余均值 (EV)：<strong className="font-display text-sm text-amber-300 tabular-nums">{formatMoney(Math.round(suggestions.ev), currency)}</strong>
                </span>
                <span className="text-slate-400 tabular-nums">
                  区间 {formatMoney(suggestions.min, currency)} ～ {formatMoney(suggestions.max, currency)}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setOfferText(String(suggestions.conservative));
                    setInputError('');
                  }}
                  className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-left transition-colors cursor-pointer"
                >
                  <div className="text-[11px] text-slate-400">抠门试探</div>
                  <div className="font-display text-base font-bold text-slate-100 tabular-nums">
                    {formatMoney(suggestions.conservative, currency)}
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOfferText(String(suggestions.fair));
                    setInputError('');
                  }}
                  className="px-3 py-2 rounded-lg bg-amber-500/15 border border-amber-400/40 hover:bg-amber-500/25 text-left transition-colors cursor-pointer"
                >
                  <div className="text-[11px] text-amber-300">节目标准价</div>
                  <div className="font-display text-base font-bold text-amber-200 tabular-nums">
                    {formatMoney(suggestions.fair, currency)}
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOfferText(String(suggestions.aggressive));
                    setInputError('');
                  }}
                  className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-left transition-colors cursor-pointer"
                >
                  <div className="text-[11px] text-emerald-400">大方诱惑</div>
                  <div className="font-display text-base font-bold text-emerald-300 tabular-nums">
                    {formatMoney(suggestions.aggressive, currency)}
                  </div>
                </button>
              </div>
            </div>
          )}

          <form onSubmit={handleOfferSubmit} className="space-y-4">
            {/* Giant Currency Offer Input */}
            <div>
              <label htmlFor="banker-offer-input" className="block text-xs text-slate-400 mb-2">
                买断挑战者 #{playerCaseNumber} 号幸运箱的报价
              </label>
              <div className="relative flex items-center">
                {currency !== '分' && (
                  <span className="absolute left-5 font-display text-4xl font-bold text-amber-400 select-none">
                    {currency}
                  </span>
                )}
                <input
                  id="banker-offer-input"
                  type="number"
                  step="any"
                  min="0"
                  autoFocus
                  placeholder="输入金额"
                  value={offerText}
                  onChange={(e) => {
                    setOfferText(e.target.value);
                    setInputError('');
                  }}
                  className={`w-full rounded-xl bg-slate-950 border-2 border-amber-400/50 focus:border-amber-400 focus:outline-none py-4 font-display text-4xl lg:text-5xl font-bold text-white tabular-nums ${
                    currency !== '分' ? 'pl-14 pr-5' : 'px-5'
                  }`}
                />
                {currency === '分' && (
                  <span className="absolute right-5 text-xl font-bold text-amber-400 select-none">
                    分
                  </span>
                )}
              </div>
              {inputError && <p className="text-xs text-red-400 mt-1.5">{inputError}</p>}
            </div>

            {/* Quick Adjust Buttons */}
            <div className="flex flex-wrap items-center gap-2">
              {quickSteps.map((step) => (
                <button
                  key={step}
                  type="button"
                  onClick={() => handleQuickAdd(step)}
                  className="px-3 py-1.5 rounded-lg bg-slate-800/90 border border-white/10 font-display text-sm font-semibold text-slate-200 hover:bg-slate-700 hover:text-amber-300 transition-colors tabular-nums cursor-pointer"
                >
                  +{step.toLocaleString()}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setOfferText('')}
                className="ml-auto flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 border border-white/10 text-xs text-slate-400 hover:text-white transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>清空</span>
              </button>
            </div>

            {/* Optional Banker Remark */}
            <div className="space-y-2 pt-1">
              <label htmlFor="banker-note-input" className="block text-xs text-slate-400">
                庄家喊话（可选，亮出报价时显示在大屏上）
              </label>
              <input
                id="banker-note-input"
                type="text"
                maxLength={40}
                placeholder="例如：见好就收吧，再开下去大奖就没了！"
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                className="w-full rounded-lg bg-slate-950/80 border border-white/15 focus:border-amber-400/70 focus:outline-none px-4 py-2.5 text-sm text-white placeholder:text-slate-600"
              />
              <div className="flex flex-wrap gap-1.5">
                {BANKER_QUICK_NOTES.slice(0, 4).map((line) => (
                  <button
                    key={line}
                    type="button"
                    onClick={() => setNoteText(line)}
                    className="text-xs px-2.5 py-1 rounded bg-slate-900/90 border border-white/10 text-slate-400 hover:text-amber-200 hover:border-amber-400/35 transition-colors cursor-pointer"
                  >
                    {line}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-4 rounded-xl bg-gradient-to-r from-amber-500 via-amber-400 to-yellow-500 text-slate-950 font-black text-xl tracking-wide shadow-[0_8px_30px_rgba(245,158,11,0.35)] hover:brightness-110 active:scale-[0.99] transition-all cursor-pointer"
            >
              正式亮出庄家报价
            </button>
          </form>
        </motion.div>
      )}

      {/* Phase 3: OFFER DECISION (DEAL OR NO DEAL!) */}
      {phase === 'OFFER_DECISION' && currentOffer !== null && (
        <motion.div
          initial={{ opacity: 0, scale: 0.94 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
          className="rounded-2xl border-2 border-amber-400/60 bg-gradient-to-b from-[#131C31] via-[#0D1424] to-[#090F1C] p-6 lg:p-8 text-center space-y-6 shadow-[0_0_70px_rgba(245,158,11,0.22)]"
        >
          <div className="space-y-1.5">
            <div className="text-sm font-semibold text-amber-400 tracking-wide">
              第 {roundNumber} 轮 · {isFinalOffer ? '庄家最终报价' : '庄家正式报价'}
            </div>
            {currentNote && (
              <p className="text-base lg:text-lg text-slate-200 font-medium">
                “{currentNote}”
              </p>
            )}
          </div>

          {/* Giant Illuminated Offer Box */}
          <motion.div
            initial={{ scale: 0.85, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ delay: 0.08, duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
            className="py-7 px-6 rounded-2xl bg-slate-950/90 border border-amber-400/45 shadow-[inset_0_0_40px_rgba(245,158,11,0.12)]"
          >
            <div className="font-display text-6xl sm:text-7xl lg:text-8xl font-bold tracking-wider text-amber-300 tabular-nums drop-shadow-[0_4px_20px_rgba(245,158,11,0.4)]">
              {formatMoney(currentOffer, currency)}
            </div>
          </motion.div>

          {/* Offer History Strip */}
          {offerHistory.length > 0 && (
            <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-slate-400">
              <span>历史报价：</span>
              {offerHistory.map((item) => (
                <span key={item.round} className="tabular-nums">
                  第{item.round}轮 {formatMoney(item.amount, currency)}
                </span>
              ))}
            </div>
          )}

          {/* DEAL vs NO DEAL Action Buttons */}
          {!confirmingDeal ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <button
                type="button"
                onClick={() => setConfirmingDeal(true)}
                className="flex flex-col items-center justify-center gap-1 py-5 px-6 rounded-xl bg-gradient-to-b from-emerald-500 to-emerald-700 border border-emerald-300/60 text-white shadow-[0_8px_28px_rgba(16,185,129,0.35)] hover:brightness-110 active:scale-[0.98] transition-all cursor-pointer"
              >
                <div className="flex items-center gap-2 font-display text-3xl font-bold tracking-wider">
                  <Handshake className="w-7 h-7" />
                  <span>DEAL</span>
                </div>
                <span className="text-sm font-semibold text-emerald-100">
                  成交！直接拿走 {formatMoney(currentOffer, currency)}
                </span>
              </button>

              <button
                type="button"
                onClick={onChooseNoDeal}
                className="flex flex-col items-center justify-center gap-1 py-5 px-6 rounded-xl bg-gradient-to-b from-red-600 to-red-800 border border-red-400/60 text-white shadow-[0_8px_28px_rgba(220,38,38,0.35)] hover:brightness-110 active:scale-[0.98] transition-all cursor-pointer"
              >
                <div className="flex items-center gap-2 font-display text-3xl font-bold tracking-wider">
                  <Flame className="w-7 h-7" />
                  <span>NO DEAL</span>
                </div>
                <span className="text-sm font-semibold text-red-100">
                  {isFinalOffer ? '拒绝报价 · 进入终极开箱！' : '不成交！继续开箱搏大奖'}
                </span>
              </button>
            </div>
          ) : (
            <div className="rounded-xl bg-emerald-950/70 border border-emerald-400/50 p-5 space-y-4">
              <div className="text-lg font-bold text-white">
                确认拍板成交，收下 <span className="font-display text-2xl text-emerald-300 tabular-nums">{formatMoney(currentOffer, currency)}</span> 吗？
              </div>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setConfirmingDeal(false)}
                  className="flex items-center justify-center gap-2 py-3 px-4 rounded-lg bg-slate-800 text-slate-200 font-semibold hover:bg-slate-700 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                  <span>我再想想</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setConfirmingDeal(false);
                    onChooseDeal();
                  }}
                  className="flex items-center justify-center gap-2 py-3 px-4 rounded-lg bg-emerald-500 text-slate-950 font-black hover:bg-emerald-400 transition-colors cursor-pointer"
                >
                  <Check className="w-5 h-5" />
                  <span>最终确认成交！</span>
                </button>
              </div>
            </div>
          )}
        </motion.div>
      )}
    </div>
  );
};
