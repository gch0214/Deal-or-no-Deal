import React, { useState } from 'react';
import { SlidersHorizontal, Play, RotateCcw, Check, Volume2, VolumeX, Smartphone, Trophy, UserRound, Zap } from 'lucide-react';
import {
  BUILT_IN_PRESETS,
  ROUNDS_BY_CASE_COUNT,
  WELFARE_BOARDS_20,
  formatMoney,
  sameAmountMultiset,
  sumAmounts,
} from '../data/presets';
import type { CaseCountOption, CurrencySymbol } from '../types/game';

import studioBackdropImg from '../assets/images/studio_stage_backdrop_1797172182483.jpg';

const STUDIO_BACKDROP = studioBackdropImg;

interface SetupScreenProps {
  selectedPresetId: string;
  currency: CurrencySymbol;
  amounts: number[];
  soundEnabled: boolean;
  bankerPhoneCount: number;
  onToggleSound: () => void;
  onOpenPairing: () => void;
  onSwitchToMobileBanker: () => void;
  onSelectPreset: (presetId: string) => void;
  onChangeCurrency: (currency: CurrencySymbol) => void;
  onChangeAmounts: (amounts: number[]) => void;
  onStartGame: () => void;
  playerName: string;
  playerNamePlaceholder: string;
  onChangePlayerName: (name: string) => void;
  leaderboardCount: number;
  onOpenLeaderboard: () => void;
}

const CURRENCIES: { symbol: CurrencySymbol; label: string }[] = [
  { symbol: '¥', label: '人民币 ¥' },
  { symbol: '$', label: '美元 $' },
  { symbol: '€', label: '欧元 €' },
  { symbol: '分', label: '积分 分' },
];

export const SetupScreen: React.FC<SetupScreenProps> = ({
  selectedPresetId,
  currency,
  amounts,
  soundEnabled,
  bankerPhoneCount,
  onToggleSound,
  onOpenPairing,
  onSwitchToMobileBanker,
  onSelectPreset,
  onChangeCurrency,
  onChangeAmounts,
  onStartGame,
  playerName,
  playerNamePlaceholder,
  onChangePlayerName,
  leaderboardCount,
  onOpenLeaderboard,
}) => {
  const [isEditingAmounts, setIsEditingAmounts] = useState(false);
  const [backdropFailed, setBackdropFailed] = useState(false);

  const caseCount = amounts.length as CaseCountOption;
  const rounds = ROUNDS_BY_CASE_COUNT[caseCount] || ROUNDS_BY_CASE_COUNT[16];
  const half = Math.ceil(amounts.length / 2);
  const leftAmounts = amounts.slice(0, half);
  const rightAmounts = amounts.slice(half);

  const totalPool = sumAmounts(amounts);
  const averagePerCase = amounts.length > 0 ? totalPool / amounts.length : 0;

  const handleApplyQuickBoard = (boardAmounts: number[]) => {
    onChangeAmounts([...boardAmounts].sort((a, b) => a - b));
  };

  const handleAmountEdit = (index: number, raw: string) => {
    const cleaned = raw.replace(/[^0-9.]/g, '');
    const parsed = cleaned === '' ? 0 : parseFloat(cleaned);
    if (Number.isNaN(parsed)) return;
    const next = [...amounts];
    next[index] = parsed;
    onChangeAmounts(next);
  };

  const handleSortAmounts = () => {
    const sorted = [...amounts].sort((a, b) => a - b);
    onChangeAmounts(sorted);
  };

  const handleScaleAmounts = (factor: number) => {
    const scaled = amounts.map((val) => {
      const next = val * factor;
      return next >= 1 ? Math.round(next) : Math.round(next * 100) / 100;
    });
    onChangeAmounts(scaled);
  };

  const handleResetPreset = () => {
    const base = BUILT_IN_PRESETS.find((p) => p.id === selectedPresetId) || BUILT_IN_PRESETS[0];
    onChangeAmounts([...base.amounts]);
    onChangeCurrency(base.currency);
  };

  const handleStartClick = () => {
    // Ensure amounts are sorted ascending before starting the show
    const sorted = [...amounts].sort((a, b) => a - b);
    onChangeAmounts(sorted);
    onStartGame();
  };

  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-[#070B14] text-slate-100 flex flex-col">
      {/* Studio Backdrop with high-contrast scrim */}
      <div className="pointer-events-none absolute inset-0 z-0">
        {!backdropFailed ? (
          <img
            src={STUDIO_BACKDROP}
            alt="演播厅舞台背景"
            referrerPolicy="no-referrer"
            onError={() => setBackdropFailed(true)}
            className="h-full w-full object-cover opacity-35"
          />
        ) : (
          <div className="h-full w-full bg-[radial-gradient(ellipse_at_top,_rgba(245,158,11,0.16),_transparent_58%)]" />
        )}
        <div className="absolute inset-0 bg-gradient-to-b from-[#070B14]/80 via-[#070B14]/75 to-[#070B14]" />
      </div>

      {/* Minimal Top Bar */}
      <header className="relative z-10 flex items-center justify-between gap-2 sm:gap-8 px-3 sm:px-6 lg:px-12 py-2 sm:py-4 xl:py-5 border-b border-white/10">
        <div className="font-display text-base sm:text-xl lg:text-2xl font-bold tracking-wider text-amber-400 whitespace-nowrap shrink-0">
          <span className="hidden sm:inline">DEAL OR NO DEAL · </span>一掷千金
        </div>

        <div className="hidden md:flex items-center gap-4 text-sm text-slate-400 whitespace-nowrap">
          <span>客厅电视大屏互动版</span>
          <span aria-hidden="true">·</span>
          <span>真人庄家实时出价</span>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onOpenLeaderboard}
            className="flex items-center gap-1.5 px-2.5 sm:px-3.5 py-2 rounded-lg bg-slate-900/80 border border-amber-400/30 text-xs sm:text-sm text-amber-200 hover:bg-slate-800 hover:border-amber-400/60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Trophy className="w-4 h-4 text-amber-400" />
            <span className="hidden sm:inline">本场荣耀榜</span>
            {leaderboardCount > 0 && <span className="tabular-nums">{`（${leaderboardCount}）`}</span>}
          </button>

          <button
            type="button"
            onClick={onSwitchToMobileBanker}
            className="flex items-center gap-1.5 px-2.5 sm:px-3.5 py-2 rounded-lg bg-slate-900/80 border border-white/10 text-xs sm:text-sm text-slate-200 hover:bg-slate-800 hover:border-amber-400/40 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Smartphone className="w-4 h-4 text-amber-400" />
            <span className="hidden sm:inline">我是手机庄家</span>
          </button>

          <button
            type="button"
            onClick={onToggleSound}
            className="flex items-center gap-2 px-2.5 sm:px-3.5 py-2 rounded-lg bg-slate-900/80 border border-white/10 text-xs sm:text-sm text-slate-200 hover:bg-slate-800 hover:border-amber-400/40 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            aria-label={soundEnabled ? '关闭音效' : '开启音效'}
          >
            {soundEnabled ? <Volume2 className="w-4 h-4 text-amber-400" /> : <VolumeX className="w-4 h-4 text-slate-400" />}
            <span className="hidden sm:inline">{soundEnabled ? '音效开启' : '静音模式'}</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 flex-1 w-full max-w-[1380px] mx-auto px-3 sm:px-6 lg:px-12 py-3 sm:py-6 lg:py-5 xl:py-10 flex flex-col justify-center">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 sm:gap-6 lg:gap-10 items-stretch">
          {/* Left Column: Show Intro, Preset Selector, Rules, Start CTA */}
          <div className="lg:col-span-6 flex flex-col justify-between gap-3 sm:gap-5 xl:gap-8">
            <div className="space-y-2 sm:space-y-4">
              <h1 className="text-2xl sm:text-4xl xl:text-5xl font-black tracking-tight text-white leading-tight [text-wrap:balance]">
                挑中幸运箱，与<span className="text-amber-400">庄家</span>心理博弈
              </h1>
              <p className="hidden md:block text-base lg:text-lg text-slate-300 leading-relaxed max-w-xl">
                把客厅电视变成演播厅。挑战者挑出 1 个幸运箱后逐轮开箱排雷，每轮结束由你作为庄家亲自输入报价，全家围观拍板成交还是继续搏大奖。
              </p>
            </div>

            {/* Preset Selection */}
            <div className="space-y-2 sm:space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-300">选择赛制与箱子规模</h2>
                <span className="text-xs text-slate-400 tabular-nums">
                  共 {amounts.length} 箱 · {rounds.length} 轮庄家出价
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2 sm:gap-3">
                {BUILT_IN_PRESETS.map((preset) => {
                  const active = preset.id === selectedPresetId;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        onSelectPreset(preset.id);
                        setIsEditingAmounts(false);
                      }}
                      className={`text-left p-2 sm:p-4 rounded-xl border transition-all cursor-pointer ${
                        active
                          ? 'bg-amber-500/15 border-amber-400 text-white shadow-[0_0_24px_rgba(245,158,11,0.18)]'
                          : 'bg-slate-900/70 border-white/10 text-slate-300 hover:bg-slate-800/80 hover:border-white/25'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-x-2 sm:mb-1.5">
                        <span className="font-bold text-sm sm:text-base whitespace-nowrap">{preset.name}</span>
                        <span
                          className={`font-display text-sm font-semibold tabular-nums ${
                            active ? 'text-amber-300' : 'text-slate-400'
                          }`}
                        >
                          {preset.amounts.length}箱
                        </span>
                      </div>
                      <p className="hidden sm:block text-xs text-slate-400 leading-relaxed line-clamp-2">
                        最高 {formatMoney(Math.max(...preset.amounts), preset.currency)} · {preset.rounds.length} 轮出价
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Currency & Compact Rules */}
            <div className="space-y-3 sm:space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-4 pt-2 border-t border-white/10">
                <span className="text-sm font-medium text-slate-300">金额单位</span>
                <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-900/90 border border-white/10">
                  {CURRENCIES.map((c) => (
                    <button
                      key={c.symbol}
                      type="button"
                      onClick={() => onChangeCurrency(c.symbol)}
                      className={`px-2 sm:px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                        currency === c.symbol
                          ? 'bg-amber-500 text-slate-950 font-bold'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {c.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="hidden lg:grid grid-cols-3 gap-4 text-xs text-slate-400 pt-2">
                <div>
                  <div className="text-slate-200 font-semibold mb-1">01. 选幸运箱</div>
                  <div>开场先锁 1 个底箱，直至最后揭晓。</div>
                </div>
                <div>
                  <div className="text-slate-200 font-semibold mb-1">02. 逐轮排雷</div>
                  <div>每轮依次开启 {rounds.slice(0, 4).join('-')}… 个箱子。</div>
                </div>
                <div>
                  <div className="text-slate-200 font-semibold mb-1">03. 真人出价</div>
                  <div>每轮结束由你输入报价，对方决定成交或拒绝。</div>
                </div>
              </div>
            </div>

            {/* Challenger nickname */}
            <div className="sm:pt-2 space-y-1.5 sm:space-y-2">
              <label htmlFor="player-name-input" className="hidden sm:flex items-center gap-1.5 text-sm font-semibold text-slate-300">
                <UserRound className="w-4 h-4 text-amber-400" />
                <span>本局挑战者</span>
              </label>
              <input
                id="player-name-input"
                type="text"
                maxLength={16}
                value={playerName}
                placeholder={playerNamePlaceholder}
                onChange={(e) => onChangePlayerName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleStartClick();
                }}
                className="w-full max-w-sm h-10 sm:h-12 rounded-xl bg-slate-950/80 border border-white/15 focus:border-amber-400/70 focus:outline-none px-4 text-base text-white placeholder:text-slate-500"
              />
            </div>

            {/* Primary CTA + Phone Banker Pairing */}
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleStartClick}
                className="flex-1 sm:flex-none sm:min-w-[240px] flex items-center justify-center gap-2 sm:gap-3 px-4 sm:px-8 py-3 sm:py-4 rounded-xl bg-gradient-to-r from-amber-500 via-amber-400 to-yellow-500 text-slate-950 font-black text-lg tracking-wide shadow-[0_10px_35px_rgba(245,158,11,0.35)] hover:brightness-110 active:scale-[0.99] transition-all cursor-pointer"
              >
                <Play className="w-5 h-5 fill-slate-950" />
                <span className="sm:hidden">开始游戏</span>
                <span className="hidden sm:inline">开启舞台 · 开始游戏</span>
              </button>

              <button
                type="button"
                onClick={onOpenPairing}
                className={`flex items-center justify-center gap-2 px-3 sm:px-5 py-3 sm:py-4 rounded-xl border font-bold text-sm transition-all cursor-pointer whitespace-nowrap ${
                  bankerPhoneCount > 0
                    ? 'bg-emerald-500/15 border-emerald-400/60 text-emerald-200 hover:bg-emerald-500/25'
                    : 'bg-slate-900/90 border-white/15 text-slate-200 hover:border-amber-400/50 hover:text-amber-300'
                }`}
              >
                <Smartphone className="w-4 h-4" />
                <span>
                  {bankerPhoneCount > 0
                    ? `手机庄家已连线（${bankerPhoneCount}）`
                    : '手机扫码当庄家'}
                </span>
              </button>
            </div>
          </div>

          {/* Right Column: Live Money Board Preview & Custom Prize Editor */}
          <div className="lg:col-span-6 bg-[#0D1424]/90 border border-white/10 rounded-2xl p-3 sm:p-6 lg:p-5 xl:p-6 flex flex-col justify-between gap-2.5 sm:gap-5 lg:gap-3 xl:gap-5">
            <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3 pb-2 sm:pb-4 border-b border-white/10">
              <div>
                <h2 className="text-base sm:text-lg font-bold text-white">本局奖金分布板</h2>
                <p className="hidden sm:block text-xs text-slate-400 mt-0.5">
                  开局后将随机装入 {amounts.length} 个密封手提箱，支持随时自定义金额
                </p>
              </div>

              <div className="flex items-center gap-2">
                {isEditingAmounts ? (
                  <>
                    <button
                      type="button"
                      onClick={() => handleScaleAmounts(0.5)}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-800 text-xs text-slate-200 hover:bg-slate-700 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      ×0.5
                    </button>
                    <button
                      type="button"
                      onClick={() => handleScaleAmounts(2)}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-800 text-xs text-slate-200 hover:bg-slate-700 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      ×2
                    </button>
                    <button
                      type="button"
                      onClick={handleResetPreset}
                      className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 text-xs text-slate-300 hover:text-white transition-colors cursor-pointer whitespace-nowrap"
                      title="恢复预设默认金额"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>重置</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        handleSortAmounts();
                        setIsEditingAmounts(false);
                      }}
                      className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-amber-500 text-slate-950 text-xs font-bold hover:bg-amber-400 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>完成编辑</span>
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => setIsEditingAmounts(true)}
                    className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-800/90 border border-white/10 text-xs font-medium text-slate-200 hover:border-amber-400/50 hover:text-amber-300 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                    <span>自定义金额</span>
                  </button>
                )}
              </div>
            </div>

            {/* 20-case welfare quick boards (only while editing custom amounts) */}
            {isEditingAmounts && amounts.length === 20 && (
              <div className="space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-300">
                  <Zap className="w-3.5 h-3.5" />
                  <span>福利局快捷金额板 · 一键填充</span>
                </div>
                <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
                  {WELFARE_BOARDS_20.map((board) => {
                    const active = sameAmountMultiset(board.amounts, amounts);
                    const boardTotal = sumAmounts(board.amounts);
                    return (
                      <button
                        key={board.id}
                        type="button"
                        onClick={() => handleApplyQuickBoard(board.amounts)}
                        className={`text-left px-2 sm:px-3 py-1.5 sm:py-2.5 rounded-xl border transition-colors cursor-pointer ${
                          active
                            ? 'bg-amber-500/20 border-amber-400 text-white'
                            : 'bg-slate-900/80 border-white/10 text-slate-300 hover:border-amber-400/50'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs sm:text-sm font-bold sm:whitespace-nowrap">{board.name}</span>
                          {active && <Check className="w-4 h-4 text-amber-300 shrink-0" />}
                        </div>
                        <div className="hidden sm:block text-[11px] text-slate-400 mt-0.5">{board.tagline}</div>
                        <div className="text-[11px] text-amber-200/90 mt-1 tabular-nums">
                          均值 {formatMoney(Math.round(boardTotal / board.amounts.length), currency)}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Two-Column Preview Grid */}
            <div className="grid grid-cols-2 gap-2 sm:gap-3 flex-1 items-start">
              {/* Left Low-Tier Column */}
              <div className="space-y-1 lg:space-y-1.5">
                <div className="text-xs font-medium text-blue-300/90 px-1 pb-1">
                  低额区（共 {leftAmounts.length} 项）
                </div>
                {leftAmounts.map((val, idx) => (
                  <div
                    key={`left-${idx}`}
                    className="flex items-center justify-between px-2 sm:px-3 py-0.5 xl:py-1.5 rounded-md bg-blue-600/20 border border-blue-500/30"
                  >
                    <span className="text-[11px] text-blue-300/70 tabular-nums w-5">
                      {idx + 1}
                    </span>
                    {isEditingAmounts ? (
                      <input
                        type="number"
                        step="any"
                        min="0"
                        value={val}
                        onChange={(e) => handleAmountEdit(idx, e.target.value)}
                        className="w-full text-right bg-slate-950/80 border border-blue-400/40 rounded px-2 py-0.5 font-display text-sm font-semibold text-white tabular-nums focus:outline-none focus:border-amber-400"
                      />
                    ) : (
                      <span className="font-display text-sm lg:text-base font-semibold tracking-wide text-blue-100 tabular-nums">
                        {formatMoney(val, currency)}
                      </span>
                    )}
                  </div>
                ))}
              </div>

              {/* Right High-Tier Column */}
              <div className="space-y-1 lg:space-y-1.5">
                <div className="text-xs font-medium text-amber-300/90 px-1 pb-1">
                  高额大奖区（共 {rightAmounts.length} 项）
                </div>
                {rightAmounts.map((val, idx) => {
                  const globalIdx = half + idx;
                  return (
                    <div
                      key={`right-${idx}`}
                      className="flex items-center justify-between px-2 sm:px-3 py-0.5 xl:py-1.5 rounded-md bg-amber-500/20 border border-amber-500/35"
                    >
                      <span className="text-[11px] text-amber-300/70 tabular-nums w-5">
                        {globalIdx + 1}
                      </span>
                      {isEditingAmounts ? (
                        <input
                          type="number"
                          step="any"
                          min="0"
                          value={val}
                          onChange={(e) => handleAmountEdit(globalIdx, e.target.value)}
                          className="w-full text-right bg-slate-950/80 border border-amber-400/50 rounded px-2 py-0.5 font-display text-sm font-semibold text-amber-200 tabular-nums focus:outline-none focus:border-amber-300"
                        />
                      ) : (
                        <span className="font-display text-sm lg:text-base font-bold tracking-wide text-amber-200 tabular-nums">
                          {formatMoney(val, currency)}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center justify-between text-xs text-slate-400 pt-3 border-t border-white/10">
              <span className="tabular-nums">
                总奖池 <strong className="text-slate-200">{formatMoney(totalPool, currency)}</strong>
                {' · '}单箱均值 <strong className="text-amber-300">{formatMoney(Math.round(averagePerCase), currency)}</strong>
              </span>
              <span className="tabular-nums">最高头奖：{formatMoney(Math.max(...amounts), currency)}</span>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};
