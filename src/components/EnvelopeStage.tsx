import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Gift, Mail, PartyPopper, RotateCcw, Sparkles, Trophy, UserRoundPlus, Wallet } from 'lucide-react';
import { formatMoney } from '../data/presets';
import {
  ENVELOPE_CARDS,
  ENVELOPE_FLOOR_TARGET,
  describeEnvelopeOutcome,
  getEnvelopeCard,
} from '../data/envelope';
import type { CurrencySymbol, EnvelopeCardId, EnvelopeOutcome } from '../types/game';
import { soundEngine } from '../utils/sound';

/* ------------------------------------------------------------------ */
/* Shared helpers                                                      */
/* ------------------------------------------------------------------ */

function shuffle<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/** Smoothly count a number up/down whenever the target changes */
export function useCountUp(target: number, durationMs = 1200): number {
  const [display, setDisplay] = useState(target);
  const fromRef = useRef(target);

  useEffect(() => {
    const from = fromRef.current;
    if (from === target) return;
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - t, 3);
      const value = from + (target - from) * eased;
      setDisplay(t >= 1 ? target : Math.round(value * 100) / 100);
      if (t < 1) {
        frame = requestAnimationFrame(tick);
      } else {
        fromRef.current = target;
      }
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      fromRef.current = target;
    };
  }, [target, durationMs]);

  return display;
}

function cardAccent(id: EnvelopeCardId): string {
  switch (id) {
    case 'FLOOR':
      return 'from-rose-500/30 via-amber-500/20 to-yellow-400/30 border-rose-300/70';
    case 'PLUS_2000':
      return 'from-amber-500/30 to-yellow-500/20 border-amber-300/70';
    case 'PLUS_1500':
      return 'from-amber-500/20 to-orange-500/15 border-amber-400/60';
    case 'PLUS_1000':
      return 'from-emerald-500/20 to-teal-500/15 border-emerald-300/60';
    default:
      return 'from-slate-700/40 to-slate-800/40 border-slate-400/40';
  }
}

const CardFace: React.FC<{ id: EnvelopeCardId; currency: CurrencySymbol; compact?: boolean }> = ({
  id,
  currency,
  compact,
}) => {
  const card = getEnvelopeCard(id);
  const big =
    id === 'FLOOR'
      ? formatMoney(ENVELOPE_FLOOR_TARGET, currency)
      : id === 'PLUS_0'
        ? '+0'
        : `+${formatMoney(Number(card.shortLabel.replace(/[^0-9]/g, '')), currency)}`;
  return (
    <div
      className={`h-full w-full rounded-2xl border-2 bg-gradient-to-b ${cardAccent(id)} bg-[#0D1424] flex flex-col items-center justify-center text-center ${
        compact ? 'p-2 gap-1' : 'p-3 gap-2'
      }`}
    >
      <div className={`${compact ? 'text-[11px]' : 'text-sm'} font-bold text-amber-200 tracking-wide`}>
        {id === 'FLOOR' ? '【逆天改命】' : card.title}
      </div>
      <div
        className={`font-display font-bold tabular-nums text-white leading-none ${
          compact ? 'text-xl' : 'text-3xl lg:text-4xl'
        }`}
      >
        {big}
      </div>
      <div className={`${compact ? 'text-[10px]' : 'text-xs'} text-slate-300 leading-snug`}>
        {id === 'FLOOR' ? '保底补齐（已达标则 +500）' : card.detail}
      </div>
    </div>
  );
};

const CardBack: React.FC = () => (
  <div className="h-full w-full rounded-2xl border-2 border-amber-300/80 bg-gradient-to-br from-amber-500 via-amber-600 to-amber-800 shadow-[0_10px_30px_rgba(245,158,11,0.35)] flex flex-col items-center justify-center gap-1 relative overflow-hidden">
    <div className="absolute inset-0 opacity-25 bg-[radial-gradient(circle_at_30%_20%,white,transparent_45%)]" />
    <Mail className="w-8 h-8 text-amber-950/80" />
    <div className="font-display text-4xl font-bold text-amber-950 tabular-nums">21</div>
    <div className="text-[11px] font-bold tracking-widest text-amber-950/80">神秘信封</div>
  </div>
);

/* ------------------------------------------------------------------ */
/* 1) Invitation shown under the preliminary result                    */
/* ------------------------------------------------------------------ */

interface EnvelopeInvitationProps {
  baseAmount: number;
  currency: CurrencySymbol;
  onOpen: () => void;
  onDecline: () => void;
}

export const EnvelopeInvitation: React.FC<EnvelopeInvitationProps> = ({
  baseAmount,
  currency,
  onOpen,
  onDecline,
}) => {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.25 }}
      className="rounded-2xl border-2 border-amber-300/70 bg-gradient-to-b from-amber-500/15 via-[#1A1626] to-[#0D1424] p-3 sm:p-5 lg:p-6 space-y-3 sm:space-y-5 shadow-[0_0_60px_rgba(245,158,11,0.25)]"
    >
      <div className="flex items-center gap-3 sm:gap-4">
        <motion.div
          animate={{ rotate: [0, -4, 4, -2, 0], y: [0, -3, 0] }}
          transition={{ duration: 2.4, repeat: Infinity, repeatDelay: 1 }}
          className="w-12 h-16 sm:w-20 sm:h-24 shrink-0"
        >
          <CardBack />
        </motion.div>
        <div className="flex-1 min-w-0">
          <div className="text-xs sm:text-sm font-semibold text-amber-300 flex items-center gap-1.5">
            <Sparkles className="w-4 h-4" />
            <span>终极加赛 · 21 号神秘信封</span>
          </div>
          <h3 className="text-base sm:text-2xl xl:text-3xl font-black text-white sm:mt-1 leading-snug">
            家庭福利局：本信封只奖不罚，是否开启？
          </h3>
          <p className="text-xs sm:text-sm text-slate-300 mt-1">
            当前已获奖金 <strong className="text-amber-300 font-display text-base sm:text-lg tabular-nums">{formatMoney(baseAmount, currency)}</strong>
            ，开启后将从下列 5 张卡中亲手抽取 1 张叠加到奖金上。
          </p>
        </div>
      </div>

      {/* Tablet / TV: mini cards */}
      <div className="hidden sm:grid grid-cols-5 gap-2 lg:gap-3">
        {ENVELOPE_CARDS.map((card) => (
          <div key={card.id} className="h-28 xl:h-32">
            <CardFace id={card.id} currency={currency} compact />
          </div>
        ))}
      </div>
      {/* Phone: readable pills */}
      <div className="sm:hidden flex flex-wrap gap-1.5">
        {ENVELOPE_CARDS.map((card) => (
          <span
            key={card.id}
            className={`px-2.5 py-1 rounded-full border bg-gradient-to-b text-xs font-bold text-white ${cardAccent(card.id)}`}
          >
            {card.id === 'FLOOR'
              ? '逆天改命 · 保底补齐 ¥5,500'
              : card.id === 'PLUS_0'
                ? '保持不变 +0'
                : `加码 +${formatMoney(Number(card.shortLabel.replace(/[^0-9]/g, '')), currency)}`}
          </span>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-2 sm:gap-3">
        <button
          type="button"
          onClick={onOpen}
          className="flex items-center justify-center gap-1.5 sm:gap-2 py-3 sm:py-4 px-2 sm:px-6 rounded-xl bg-gradient-to-r from-amber-500 via-amber-400 to-yellow-500 text-slate-950 font-black text-base sm:text-lg hover:brightness-110 transition-all cursor-pointer shadow-[0_10px_30px_rgba(245,158,11,0.35)]"
        >
          <Mail className="w-5 h-5" />
          <span className="sm:hidden">开启信封</span>
          <span className="hidden sm:inline">开启 21 号神秘信封</span>
        </button>
        <button
          type="button"
          onClick={onDecline}
          className="flex items-center justify-center gap-1.5 sm:gap-2 py-3 sm:py-4 px-2 sm:px-6 rounded-xl bg-slate-800 border border-white/15 text-white font-bold text-base sm:text-lg hover:bg-slate-700 transition-colors cursor-pointer"
        >
          <Wallet className="w-5 h-5" />
          <span>见好就收<span className="hidden sm:inline">，直接结算</span></span>
        </button>
      </div>
    </motion.div>
  );
};

/** Shown while the banker (on the phone) has not yet announced the envelope decision */
export const EnvelopeWaiting: React.FC = () => (
  <motion.div
    initial={{ opacity: 0, y: 12 }}
    animate={{ opacity: 1, y: 0 }}
    className="rounded-2xl border border-amber-300/40 bg-gradient-to-r from-[#1A1626] via-[#141B2E] to-[#1A1626] p-4 sm:p-6 flex items-center gap-4"
  >
    <motion.div
      animate={{ scale: [1, 1.06, 1], rotate: [0, -3, 3, 0] }}
      transition={{ duration: 1.8, repeat: Infinity }}
      className="w-12 h-16 sm:w-16 sm:h-20 shrink-0"
    >
      <CardBack />
    </motion.div>
    <div className="min-w-0">
      <div className="text-xs sm:text-sm font-semibold text-amber-300">请稍候……</div>
      <div className="text-lg sm:text-2xl font-black text-white">主持人正在斟酌是否送出 21 号神秘信封</div>
      <div className="flex gap-1.5 mt-2" aria-hidden="true">
        {[0, 1, 2].map((i) => (
          <motion.span
            key={i}
            className="w-2 h-2 rounded-full bg-amber-400"
            animate={{ opacity: [0.2, 1, 0.2] }}
            transition={{ duration: 1.2, repeat: Infinity, delay: i * 0.2 }}
          />
        ))}
      </div>
    </div>
  </motion.div>
);

/** Banker decided not to offer the envelope this game */
export const EnvelopeSkipNotice: React.FC<{ onContinue: () => void }> = ({ onContinue }) => (
  <motion.div
    initial={{ opacity: 0, y: 12 }}
    animate={{ opacity: 1, y: 0 }}
    className="rounded-2xl border border-white/15 bg-slate-950/70 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3"
  >
    <div>
      <div className="text-xs text-slate-400">主持人宣布</div>
      <div className="text-lg sm:text-xl font-black text-white">本局奖金已尘埃落定</div>
    </div>
    <button
      type="button"
      onClick={onContinue}
      className="flex items-center justify-center gap-2 py-3 sm:py-4 px-6 rounded-xl bg-gradient-to-r from-amber-500 via-amber-400 to-yellow-500 text-slate-950 font-black text-base sm:text-lg hover:brightness-110 transition-all cursor-pointer"
    >
      <Trophy className="w-5 h-5" />
      <span>进入最终结算</span>
    </button>
  </motion.div>
);

/* ------------------------------------------------------------------ */
/* 2) Card picking ceremony                                            */
/* ------------------------------------------------------------------ */

type PickStep = 'intro' | 'shuffle' | 'pick' | 'suspense' | 'reveal' | 'others' | 'done';

interface EnvelopePickStageProps {
  baseAmount: number;
  currency: CurrencySymbol;
  /** Called the moment the player taps a card; returns the outcome to show on that card. */
  onPick: () => EnvelopeOutcome;
  onContinue: () => void;
}

interface SlotState {
  key: string;
  cardId: EnvelopeCardId;
  faceUp: boolean;
}

export const EnvelopePickStage: React.FC<EnvelopePickStageProps> = ({
  baseAmount,
  currency,
  onPick,
  onContinue,
}) => {
  const [step, setStep] = useState<PickStep>('intro');
  const [slots, setSlots] = useState<SlotState[]>(() =>
    ENVELOPE_CARDS.map((c, idx) => ({ key: `slot-${idx}`, cardId: c.id, faceUp: true }))
  );
  const [pickedKey, setPickedKey] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<EnvelopeOutcome | null>(null);
  const timersRef = useRef<number[]>([]);

  const later = (fn: () => void, ms: number) => {
    timersRef.current.push(window.setTimeout(fn, ms));
  };

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((t) => window.clearTimeout(t));
    };
  }, []);

  // Intro: show faces -> flip down -> shuffle a few times -> let the player pick
  useEffect(() => {
    later(() => {
      soundEngine.playCardFlip();
      setSlots((prev) => prev.map((s) => ({ ...s, faceUp: false })));
      setStep('shuffle');
    }, 1600);
    later(() => soundEngine.playEnvelopeShuffle(), 2300);
    [2400, 2850, 3300, 3750].forEach((ms) => {
      later(() => setSlots((prev) => shuffle(prev)), ms);
    });
    later(() => setStep('pick'), 4300);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handlePick = (key: string) => {
    if (step !== 'pick') return;
    const result = onPick();
    setOutcome(result);
    setPickedKey(key);

    // Put the outcome under the picked card, distribute the remaining 4 randomly.
    const others = shuffle(ENVELOPE_CARDS.map((c) => c.id).filter((id) => id !== result.cardId));
    setSlots((prev) => {
      let cursor = 0;
      return prev.map((s) =>
        s.key === key ? { ...s, cardId: result.cardId } : { ...s, cardId: others[cursor++] }
      );
    });

    setStep('suspense');
    soundEngine.playEnvelopeSuspense();

    later(() => {
      setStep('reveal');
      soundEngine.playCardFlip();
      setSlots((prev) => prev.map((s) => (s.key === key ? { ...s, faceUp: true } : s)));
    }, 1300);

    later(() => {
      if (result.cardId === 'FLOOR' && baseAmount < ENVELOPE_FLOOR_TARGET) {
        soundEngine.playJackpotReversal();
      } else if (result.bonus > 0) {
        soundEngine.playDealVictory();
      } else {
        soundEngine.playRevealMid();
      }
    }, 1650);

    // Flip the remaining cards one by one
    later(() => setStep('others'), 3200);
    for (let i = 0; i < 4; i++) {
      later(() => {
        soundEngine.playCardFlip();
        setSlots((prev) => {
          const hidden = prev.filter((s) => !s.faceUp);
          if (hidden.length === 0) return prev;
          const target = hidden[0].key;
          return prev.map((s) => (s.key === target ? { ...s, faceUp: true } : s));
        });
      }, 3300 + i * 450);
    }
    later(() => setStep('done'), 3300 + 4 * 450 + 200);
  };

  const revealed = step === 'reveal' || step === 'others' || step === 'done';
  const finalAmount = Math.round((baseAmount + (revealed && outcome ? outcome.bonus : 0)) * 100) / 100;
  const displayAmount = useCountUp(finalAmount, 1400);
  const isReversal = outcome?.cardId === 'FLOOR' && baseAmount < ENVELOPE_FLOOR_TARGET;

  let headline = '请看清 5 张卡牌的内容';
  if (step === 'shuffle') headline = '洗牌中……';
  if (step === 'pick') headline = '请挑战者亲手点选 1 张信封卡！';
  if (step === 'suspense') headline = '命运揭晓前的三秒钟……';
  if (revealed && outcome) {
    headline = isReversal
      ? '逆天改命！保底补齐！'
      : outcome.bonus > 0
        ? `恭喜加码 ${describeEnvelopeOutcome(baseAmount, outcome, currency)}！`
        : '保持不变，稳稳收官！';
  }

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      className="w-full rounded-2xl border-2 border-amber-400/60 bg-gradient-to-b from-[#1A1626] via-[#111A2E] to-[#0A101E] p-6 lg:p-8 space-y-6 shadow-[0_0_80px_rgba(245,158,11,0.25)] relative overflow-hidden"
    >
      {revealed && outcome && outcome.bonus > 0 && (
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(245,158,11,0.22),transparent_65%)]" />
      )}

      <div className="relative text-center space-y-2">
        <div className="inline-flex items-center gap-2 text-sm font-semibold text-amber-300">
          <Mail className="w-4 h-4" />
          <span>21 号神秘信封 · 只奖不罚</span>
        </div>
        <AnimatePresence mode="wait">
          <motion.h2
            key={headline}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className={`text-3xl lg:text-4xl font-black ${
              revealed && outcome && outcome.bonus > 0 ? 'text-amber-300' : 'text-white'
            }`}
          >
            {headline}
          </motion.h2>
        </AnimatePresence>
      </div>

      <div className="relative grid grid-cols-5 gap-3 lg:gap-4 pt-6 pb-4" style={{ perspective: 1200 }}>
        {slots.map((slot) => {
          const isPicked = slot.key === pickedKey;
          const dimmed = pickedKey !== null && !isPicked;
          return (
            <motion.button
              layout
              key={slot.key}
              type="button"
              disabled={step !== 'pick'}
              onClick={() => handlePick(slot.key)}
              transition={{ layout: { type: 'spring', stiffness: 260, damping: 24 } }}
              animate={{
                y: isPicked && (step === 'suspense' || revealed) ? -18 : 0,
                scale: isPicked && step === 'suspense' ? [1, 1.06, 1, 1.06, 1.08] : isPicked && revealed ? 1.08 : 1,
                opacity: dimmed && step === 'done' ? 0.55 : 1,
              }}
              whileHover={step === 'pick' ? { y: -10, scale: 1.04 } : undefined}
              className={`relative h-44 lg:h-56 rounded-2xl ${
                step === 'pick' ? 'cursor-pointer' : 'cursor-default'
              } ${isPicked ? 'z-10 ring-4 ring-amber-300/80 ring-offset-4 ring-offset-[#0D1424]' : ''}`}
              aria-label={step === 'pick' ? '选择这张神秘信封卡' : undefined}
            >
              <motion.div
                className="absolute inset-0"
                style={{ transformStyle: 'preserve-3d' }}
                animate={{ rotateY: slot.faceUp ? 0 : 180 }}
                transition={{ duration: 0.55, ease: 'easeInOut' }}
              >
                <div className="absolute inset-0" style={{ backfaceVisibility: 'hidden' }}>
                  <CardFace id={slot.cardId} currency={currency} />
                </div>
                <div
                  className="absolute inset-0"
                  style={{ backfaceVisibility: 'hidden', transform: 'rotateY(180deg)' }}
                >
                  <CardBack />
                </div>
              </motion.div>
              {isPicked && (
                <div className="absolute -bottom-7 inset-x-0 text-center text-xs font-bold text-amber-300">
                  挑战者之选
                </div>
              )}
            </motion.button>
          );
        })}
      </div>

      <div className="relative pt-4 grid grid-cols-1 sm:grid-cols-[1fr_auto] items-center gap-4 border-t border-white/10">
        <div>
          <div className="text-xs text-slate-400">
            初步结算 {formatMoney(baseAmount, currency)}
            {revealed && outcome ? ` · 信封 ${describeEnvelopeOutcome(baseAmount, outcome, currency)}` : ''}
          </div>
          <div className="font-display text-5xl lg:text-6xl font-bold text-amber-300 tabular-nums">
            {formatMoney(displayAmount, currency)}
          </div>
        </div>
        {step === 'done' && (
          <motion.button
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            type="button"
            onClick={onContinue}
            className="flex items-center justify-center gap-2 py-4 px-8 rounded-xl bg-gradient-to-r from-amber-500 via-amber-400 to-yellow-500 text-slate-950 font-black text-lg hover:brightness-110 transition-all cursor-pointer"
          >
            <Trophy className="w-5 h-5" />
            <span>进入最终结算</span>
          </motion.button>
        )}
      </div>
    </motion.div>
  );
};

/* ------------------------------------------------------------------ */
/* 3) Final settlement page (red-packet window lives here)            */
/* ------------------------------------------------------------------ */

interface FinalSettlementStageProps {
  nickname: string;
  currency: CurrencySymbol;
  baseAmount: number;
  baseLabel: string;
  envelopeOutcome: EnvelopeOutcome | null;
  envelopeDeclined: boolean;
  redPacketBonus: number;
  finalAmount: number;
  onNextPlayer: () => void;
  onPlayAgain: () => void;
  onOpenLeaderboard: () => void;
}

export const FinalSettlementStage: React.FC<FinalSettlementStageProps> = ({
  nickname,
  currency,
  baseAmount,
  baseLabel,
  envelopeOutcome,
  envelopeDeclined,
  redPacketBonus,
  finalAmount,
  onNextPlayer,
  onPlayAgain,
  onOpenLeaderboard,
}) => {
  const displayAmount = useCountUp(finalAmount, 1600);

  const rows: { label: string; value: string; tone: string }[] = [
    { label: baseLabel, value: formatMoney(baseAmount, currency), tone: 'text-white' },
  ];
  if (envelopeOutcome) {
    rows.push({
      label: `21 号神秘信封 · ${getEnvelopeCard(envelopeOutcome.cardId).title}`,
      value:
        envelopeOutcome.bonus > 0 ? `+${formatMoney(envelopeOutcome.bonus, currency)}` : '+0',
      tone: envelopeOutcome.bonus > 0 ? 'text-amber-300' : 'text-slate-300',
    });
  } else if (envelopeDeclined) {
    rows.push({ label: '21 号神秘信封', value: '见好就收 · 未开启', tone: 'text-slate-400' });
  }
  if (redPacketBonus > 0) {
    rows.push({
      label: '主持人特别加码红包',
      value: `+${formatMoney(redPacketBonus, currency)}`,
      tone: 'text-rose-300',
    });
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="w-full rounded-2xl border-2 border-amber-400/60 bg-gradient-to-b from-[#131D33] via-[#0D1424] to-[#080D18] p-6 lg:p-8 space-y-6 shadow-[0_0_80px_rgba(245,158,11,0.22)]"
    >
      <AnimatePresence>
        {redPacketBonus > 0 && (
          <motion.div
            key="red-packet"
            initial={{ opacity: 0, scale: 0.6, y: -20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ type: 'spring', stiffness: 260, damping: 16 }}
            className="rounded-2xl border-2 border-rose-300/70 bg-gradient-to-r from-rose-700/80 via-red-600/80 to-rose-700/80 px-6 py-4 flex items-center justify-center gap-3 text-center shadow-[0_0_50px_rgba(244,63,94,0.45)]"
          >
            <Gift className="w-8 h-8 text-yellow-200 shrink-0" />
            <div className="text-xl lg:text-2xl font-black text-yellow-100">
              主持人特别加码，最终获得 {formatMoney(finalAmount, currency)}！
            </div>
            <PartyPopper className="w-8 h-8 text-yellow-200 shrink-0" />
          </motion.div>
        )}
      </AnimatePresence>

      <div className="text-center space-y-2">
        <div className="inline-flex items-center gap-2 text-sm font-semibold text-amber-400">
          <Trophy className="w-4 h-4" />
          <span>最终结算 · {nickname}</span>
        </div>
        <div className="font-display text-7xl lg:text-8xl font-bold text-amber-300 tabular-nums drop-shadow-[0_0_30px_rgba(245,158,11,0.45)]">
          {formatMoney(displayAmount, currency)}
        </div>
        <p className="text-sm text-slate-300">恭喜！这就是本局实得奖金</p>
      </div>

      <div className="rounded-xl bg-slate-950/70 border border-white/10 divide-y divide-white/5">
        {rows.map((row) => (
          <div key={row.label} className="flex items-center justify-between gap-4 px-5 py-3">
            <span className="text-sm text-slate-300">{row.label}</span>
            <span className={`font-display text-xl font-bold tabular-nums ${row.tone}`}>{row.value}</span>
          </div>
        ))}
        <div className="flex items-center justify-between gap-4 px-5 py-3 bg-amber-500/10">
          <span className="text-sm font-bold text-amber-200">最终实得</span>
          <span className="font-display text-2xl font-bold tabular-nums text-amber-300">
            {formatMoney(finalAmount, currency)}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-white/10">
        <button
          type="button"
          onClick={onNextPlayer}
          className="sm:col-span-1 flex items-center justify-center gap-2 py-4 px-5 rounded-xl bg-gradient-to-r from-amber-500 via-amber-400 to-yellow-500 text-slate-950 font-black text-base hover:brightness-110 transition-all cursor-pointer"
        >
          <UserRoundPlus className="w-5 h-5" />
          <span>下一位挑战者</span>
        </button>
        <button
          type="button"
          onClick={onPlayAgain}
          className="flex items-center justify-center gap-2 py-4 px-5 rounded-xl bg-slate-800 border border-white/15 text-white font-bold text-base hover:bg-slate-700 transition-colors cursor-pointer"
        >
          <RotateCcw className="w-5 h-5" />
          <span>原配置立即开下一局</span>
        </button>
        <button
          type="button"
          onClick={onOpenLeaderboard}
          className="flex items-center justify-center gap-2 py-4 px-5 rounded-xl bg-slate-800 border border-amber-400/30 text-amber-200 font-bold text-base hover:bg-slate-700 transition-colors cursor-pointer"
        >
          <Trophy className="w-5 h-5" />
          <span>本场荣耀榜</span>
        </button>
      </div>
    </motion.div>
  );
};
