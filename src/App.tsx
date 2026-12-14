import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Maximize2, Minimize2, RotateCcw, Volume2, VolumeX, Eye, Smartphone, Trophy } from 'lucide-react';
import {
  BUILT_IN_PRESETS,
  ROUNDS_BY_CASE_COUNT,
  formatMoney,
  loadSavedSetup,
  saveSetup,
} from './data/presets';
import {
  ENVELOPE_CASE_COUNT,
  RED_PACKET_TARGET,
  describeEnvelopeOutcome,
  resolveEnvelope,
} from './data/envelope';
import {
  computePayoutStats,
  defaultNickname,
  loadLeaderboard,
  saveLeaderboard,
} from './data/leaderboard';
import type {
  ActiveReveal,
  BankerOfferRecord,
  BriefcaseItem,
  CaseCountOption,
  CurrencySymbol,
  EnvelopeOfferDecision,
  EnvelopeOutcome,
  EnvelopePreset,
  GamePhase,
  GameRecord,
} from './types/game';
import type {
  BankerControlCommand,
  BankerControlResult,
  RemoteBankerOffer,
  RoomGameSnapshot,
} from './types/realtime';
import { soundEngine } from './utils/sound';
import { useTvRoom } from './hooks/useTvRoom';
import { SetupScreen } from './components/SetupScreen';
import { MoneyBoard } from './components/MoneyBoard';
import { BriefcaseGrid, PlayerCasePodium } from './components/BriefcaseGrid';
import { CaseRevealModal } from './components/CaseRevealModal';
import { BankerTheater } from './components/BankerTheater';
import { DealPlayoutChoice, FinalSwapStage, GameOverStage } from './components/EndgameStage';
import { BankerPairingModal } from './components/BankerPairingModal';
import { MobileBankerConsole } from './components/MobileBankerConsole';
import {
  EnvelopeInvitation,
  EnvelopeSkipNotice,
  EnvelopeWaiting,
  EnvelopePickStage,
  FinalSettlementStage,
} from './components/EnvelopeStage';
import { LeaderboardModal } from './components/LeaderboardModal';

import studioBackdropImg from './assets/images/studio_stage_backdrop_1797172182483.jpg';

const STUDIO_BACKDROP = studioBackdropImg;

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function roundCents(v: number): number {
  return Math.round(v * 100) / 100;
}

function newGameId(): string {
  return typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function getInitialUrlParams(): { isBankerMode: boolean; room: string; pin: string } {
  if (typeof window === 'undefined') {
    return { isBankerMode: false, room: '', pin: '' };
  }
  const params = new URLSearchParams(window.location.search);
  const mode = params.get('mode');
  const room = (params.get('room') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
  const pin = (params.get('pin') || '').replace(/\D/g, '').slice(0, 4);
  return {
    isBankerMode: mode === 'banker',
    room,
    pin,
  };
}

export default function App() {
  const initialUrl = useMemo(() => getInitialUrlParams(), []);
  const [isBankerMobileMode, setIsBankerMobileMode] = useState(initialUrl.isBankerMode);
  const [isPairingOpen, setIsPairingOpen] = useState(false);

  // Setup Configuration (persisted in localStorage)
  const initialSaved = useMemo(() => loadSavedSetup(), []);
  const [selectedPresetId, setSelectedPresetId] = useState<string>(
    initialSaved?.presetId ?? BUILT_IN_PRESETS[0].id
  );
  const [currency, setCurrency] = useState<CurrencySymbol>(
    initialSaved?.currency ?? BUILT_IN_PRESETS[0].currency
  );
  const [configuredAmounts, setConfiguredAmounts] = useState<number[]>(
    initialSaved?.amounts ?? [...BUILT_IN_PRESETS[0].amounts]
  );

  // Audio & Display preferences
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [confirmingExit, setConfirmingExit] = useState(false);

  // Active Game State Machine
  const [phase, setPhase] = useState<GamePhase>('SETUP');
  const [cases, setCases] = useState<BriefcaseItem[]>([]);
  const [sortedBoardAmounts, setSortedBoardAmounts] = useState<number[]>([]);
  const [roundIndex, setRoundIndex] = useState(0);
  const [openedInCurrentRound, setOpenedInCurrentRound] = useState(0);
  const [activeReveal, setActiveReveal] = useState<ActiveReveal | null>(null);
  const [lastEliminatedAmount, setLastEliminatedAmount] = useState<number | null>(null);

  // Banker State
  const [currentOffer, setCurrentOffer] = useState<number | null>(null);
  const [currentOfferNote, setCurrentOfferNote] = useState('');
  const [offerHistory, setOfferHistory] = useState<BankerOfferRecord[]>([]);

  // Endgame State
  const [dealWinAmount, setDealWinAmount] = useState<number | null>(null);
  const [finalWinAmount, setFinalWinAmount] = useState<number>(0);
  const [swappedToCaseNumber, setSwappedToCaseNumber] = useState<number | null>(null);

  // 21 号神秘信封 & 庄家红包（福利局）
  const [envelopePreset, setEnvelopePreset] = useState<EnvelopePreset>('AUTO');
  const envelopePresetRef = useRef<EnvelopePreset>('AUTO');
  const [envelopeOutcome, setEnvelopeOutcome] = useState<EnvelopeOutcome | null>(null);
  const [envelopeDeclined, setEnvelopeDeclined] = useState(false);
  const [envelopeOffer, setEnvelopeOffer] = useState<EnvelopeOfferDecision>('PENDING');
  const [envelopeSkipped, setEnvelopeSkipped] = useState(false);
  const [redPacketBonus, setRedPacketBonus] = useState(0);

  // 挑战者昵称 & 本场荣耀榜
  const [playerNameInput, setPlayerNameInput] = useState('');
  const [currentPlayerName, setCurrentPlayerName] = useState('');
  const [records, setRecords] = useState<GameRecord[]>(() => loadLeaderboard());
  const [isLeaderboardOpen, setIsLeaderboardOpen] = useState(false);
  const gameIdRef = useRef<string>(newGameId());

  const phaseRef = useRef(phase);
  phaseRef.current = phase;

  // Latest values the phone's hidden control commands validate against
  const controlStateRef = useRef({
    phase: phase as GamePhase,
    envelopeEnabled: false,
    envelopeLocked: false,
    effectiveOffer: 'PENDING' as EnvelopeOfferDecision,
    totalWin: 0,
    redPacketBonus: 0,
  });

  const handleSubmitBankerOffer = useCallback((offerAmount: number, note: string) => {
    soundEngine.stopPhoneRing();
    soundEngine.playOfferReveal();
    setCurrentOffer(offerAmount);
    setCurrentOfferNote(note);
    setPhase('OFFER_DECISION');
  }, []);

  // Receive live offers pushed from the Banker's smartphone
  const handleRemoteBankerOffer = useCallback(
    (offer: RemoteBankerOffer) => {
      if (phaseRef.current !== 'BANKER_CALLING' && phaseRef.current !== 'BANKER_INPUT') {
        return;
      }
      setIsPairingOpen(false);
      handleSubmitBankerOffer(offer.amount, offer.note);
    },
    [handleSubmitBankerOffer]
  );

  // Hidden banker controls from the phone: envelope preset & red-packet top-up
  const handleRemoteControl = useCallback(
    (command: BankerControlCommand): BankerControlResult => {
      const st = controlStateRef.current;
      if (!st.envelopeEnabled) {
        return { ok: false, message: '当前赛制未启用福利局（仅 20 箱欢聚万元版）' };
      }

      if (command.kind === 'offer') {
        if (st.phase === 'SETUP') {
          return { ok: false, message: '请在大屏开局后再决定是否发信封' };
        }
        if (st.envelopeLocked || st.phase === 'ENVELOPE_PICK') {
          return { ok: false, message: '本局信封环节已结束，无法再修改' };
        }
        if (st.phase === 'PRELIM_RESULT' && st.effectiveOffer !== 'PENDING') {
          return { ok: false, message: '大屏已经公布了本局安排，无法再修改' };
        }
        controlStateRef.current = {
          ...st,
          effectiveOffer: st.phase === 'PRELIM_RESULT' ? command.decision : st.effectiveOffer,
        };
        setEnvelopeOffer(command.decision);
        if (command.decision === 'OFFER' && st.phase === 'PRELIM_RESULT') {
          soundEngine.playOfferReveal();
        }
        return { ok: true };
      }

      if (command.kind === 'envelope') {
        if (st.phase === 'SETUP') {
          return { ok: false, message: '请在大屏开局后再设置信封结果' };
        }
        if (st.envelopeLocked) {
          return { ok: false, message: '本局信封已揭晓或已放弃，无法再修改' };
        }
        envelopePresetRef.current = command.preset;
        setEnvelopePreset(command.preset);
        return { ok: true };
      }

      // Red packet top-up
      if (st.phase !== 'GAME_OVER') {
        return { ok: false, message: '请等大屏进入最终结算页后再加发红包' };
      }
      if (st.redPacketBonus > 0) {
        return { ok: false, message: '本局红包已发放' };
      }
      if (st.totalWin >= RED_PACKET_TARGET) {
        return { ok: false, message: '当前奖金已不低于 ¥5,000，无需补齐' };
      }
      const bonus = roundCents(RED_PACKET_TARGET - st.totalWin);
      controlStateRef.current = { ...st, redPacketBonus: bonus };
      setRedPacketBonus(bonus);
      soundEngine.playJackpotReversal();
      return { ok: true };
    },
    []
  );

  // TV Room real-time WebSocket hook (active whenever running in TV mode)
  const tvRoom = useTvRoom({
    enabled: !isBankerMobileMode,
    onRemoteOffer: handleRemoteBankerOffer,
    onRemoteControl: handleRemoteControl,
  });

  // Persist setup changes
  useEffect(() => {
    saveSetup({
      presetId: selectedPresetId,
      currency,
      amounts: configuredAmounts,
    });
  }, [selectedPresetId, currency, configuredAmounts]);

  // Sync audio enabled flag & stop phone ring when leaving BANKER_CALLING
  useEffect(() => {
    soundEngine.setEnabled(soundEnabled);
  }, [soundEnabled]);

  useEffect(() => {
    if (!isBankerMobileMode && phase === 'BANKER_CALLING') {
      soundEngine.startPhoneRing();
    } else {
      soundEngine.stopPhoneRing();
    }
    return () => {
      soundEngine.stopPhoneRing();
    };
  }, [phase, isBankerMobileMode]);

  // Track fullscreen changes
  useEffect(() => {
    const handleFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => document.removeEventListener('fullscreenchange', handleFsChange);
  }, []);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  const handleToggleSound = () => {
    setSoundEnabled((prev) => !prev);
  };

  const handleSelectPreset = (presetId: string) => {
    const preset = BUILT_IN_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setSelectedPresetId(preset.id);
    setCurrency(preset.currency);
    setConfiguredAmounts([...preset.amounts]);
  };

  // Start a fresh game with current configuration
  const startNewGame = useCallback((nicknameOverride?: string) => {
    const sorted = [...configuredAmounts].sort((a, b) => a - b);
    const shuffled = shuffleArray(sorted);
    const newCases: BriefcaseItem[] = shuffled.map((amount, idx) => ({
      caseNumber: idx + 1,
      amount,
      isOpened: false,
      isPlayerCase: false,
    }));

    setSortedBoardAmounts(sorted);
    setCases(newCases);
    setRoundIndex(0);
    setOpenedInCurrentRound(0);
    setActiveReveal(null);
    setLastEliminatedAmount(null);
    setCurrentOffer(null);
    setCurrentOfferNote('');
    setOfferHistory([]);
    setDealWinAmount(null);
    setFinalWinAmount(0);
    setSwappedToCaseNumber(null);
    setConfirmingExit(false);
    envelopePresetRef.current = 'AUTO';
    setEnvelopePreset('AUTO');
    setEnvelopeOutcome(null);
    setEnvelopeDeclined(false);
    setEnvelopeOffer('PENDING');
    setEnvelopeSkipped(false);
    setRedPacketBonus(0);
    gameIdRef.current = newGameId();
    const typed = (nicknameOverride ?? playerNameInput).trim().slice(0, 16);
    setCurrentPlayerName(typed || defaultNickname(records));
    setPhase('PICK_PLAYER_CASE');
  }, [configuredAmounts, playerNameInput, records]);

  const caseCount = (sortedBoardAmounts.length || configuredAmounts.length) as CaseCountOption;
  const roundSchedule = ROUNDS_BY_CASE_COUNT[caseCount] || ROUNDS_BY_CASE_COUNT[16];
  const envelopeEnabled = caseCount === ENVELOPE_CASE_COUNT;
  const resultPhase: GamePhase = envelopeEnabled ? 'PRELIM_RESULT' : 'GAME_OVER';
  const isResultPhase =
    phase === 'PRELIM_RESULT' || phase === 'ENVELOPE_PICK' || phase === 'GAME_OVER';
  const envelopeBonus = envelopeOutcome?.bonus ?? 0;
  const totalWinAmount = roundCents(finalWinAmount + envelopeBonus + redPacketBonus);

  // No phone connected → the TV offers the envelope by itself so the show never stalls
  const effectiveEnvelopeOffer: EnvelopeOfferDecision =
    envelopeOffer !== 'PENDING' ? envelopeOffer : tvRoom.bankerCount === 0 ? 'OFFER' : 'PENDING';

  controlStateRef.current = {
    phase,
    envelopeEnabled,
    effectiveOffer: effectiveEnvelopeOffer,
    envelopeLocked:
      envelopeOutcome !== null || envelopeDeclined || envelopeSkipped || phase === 'GAME_OVER',
    totalWin: totalWinAmount,
    redPacketBonus,
  };

  const payoutStats = useMemo(() => computePayoutStats(records, currency), [records, currency]);
  const currentRoundTarget = roundSchedule[roundIndex] ?? 1;
  const remainingInRound = Math.max(0, currentRoundTarget - openedInCurrentRound);

  const playerCase = useMemo(
    () => cases.find((c) => c.isPlayerCase) ?? null,
    [cases]
  );

  const unopenedNonPlayerCases = useMemo(
    () => cases.filter((c) => !c.isOpened && !c.isPlayerCase),
    [cases]
  );

  const remainingAmounts = useMemo(
    () => cases.filter((c) => !c.isOpened).map((c) => c.amount),
    [cases]
  );

  // Build MoneyBoard slots safely even if custom amounts include duplicates
  const { leftSlots, rightSlots, allSlotsFlat } = useMemo(() => {
    const openedCounts = new Map<number, number>();
    for (const c of cases) {
      if (c.isOpened) {
        openedCounts.set(c.amount, (openedCounts.get(c.amount) ?? 0) + 1);
      }
    }

    const usedCounts = new Map<number, number>();
    let markedJustEliminated = false;

    const allSlots = sortedBoardAmounts.map((amount, idx) => {
      const openedTotal = openedCounts.get(amount) ?? 0;
      const alreadyUsed = usedCounts.get(amount) ?? 0;
      const eliminated = alreadyUsed < openedTotal;
      if (eliminated) {
        usedCounts.set(amount, alreadyUsed + 1);
      }
      let justEliminated = false;
      if (eliminated && !markedJustEliminated && lastEliminatedAmount === amount) {
        if (alreadyUsed + 1 === openedTotal) {
          justEliminated = true;
          markedJustEliminated = true;
        }
      }
      return {
        id: `${idx}-${amount}`,
        amount,
        eliminated,
        justEliminated,
      };
    });

    const half = Math.ceil(allSlots.length / 2);
    return {
      leftSlots: allSlots.slice(0, half),
      rightSlots: allSlots.slice(half),
      allSlotsFlat: allSlots,
    };
  }, [cases, sortedBoardAmounts, lastEliminatedAmount]);

  // Push live state snapshot from TV to any paired Banker smartphone
  useEffect(() => {
    if (isBankerMobileMode || !tvRoom.room) return;

    const setupBoardSlots = [...configuredAmounts]
      .sort((a, b) => a - b)
      .map((amount) => ({ amount, eliminated: false }));

    const snapshot: RoomGameSnapshot = {
      phase,
      currency,
      roundNumber: roundIndex + 1,
      totalRounds: roundSchedule.length,
      currentRoundTarget,
      openedInCurrentRound,
      playerCaseNumber: playerCase?.caseNumber ?? null,
      remainingAmounts:
        phase === 'SETUP' ? [...configuredAmounts].sort((a, b) => a - b) : remainingAmounts,
      boardSlots:
        phase === 'SETUP'
          ? setupBoardSlots
          : allSlotsFlat.map((s) => ({ amount: s.amount, eliminated: s.eliminated })),
      offerHistory,
      currentOffer,
      currentOfferNote,
      dealWinAmount,
      finalWinAmount: isResultPhase ? totalWinAmount : null,
      caseCount,
      playerName: currentPlayerName,
      envelopeEnabled,
      envelopePreset,
      envelopeOffer,
      envelopeSkipped,
      baseWinAmount: isResultPhase ? finalWinAmount : null,
      envelopeOutcome,
      envelopeDeclined,
      redPacketBonus,
      stats: payoutStats,
      updatedAt: Date.now(),
    };

    tvRoom.syncSnapshot(snapshot);
  }, [
    isBankerMobileMode,
    tvRoom.room,
    tvRoom.syncSnapshot,
    phase,
    currency,
    configuredAmounts,
    roundIndex,
    roundSchedule.length,
    currentRoundTarget,
    openedInCurrentRound,
    playerCase?.caseNumber,
    remainingAmounts,
    allSlotsFlat,
    offerHistory,
    currentOffer,
    currentOfferNote,
    dealWinAmount,
    finalWinAmount,
    isResultPhase,
    totalWinAmount,
    caseCount,
    currentPlayerName,
    envelopeEnabled,
    envelopePreset,
    envelopeOffer,
    envelopeSkipped,
    envelopeOutcome,
    envelopeDeclined,
    redPacketBonus,
    payoutStats,
  ]);

  // Describe how the base prize was won (used on the settlement page & leaderboard)
  const dealRound = offerHistory.find((o) => o.decision === 'DEAL')?.round ?? null;
  const baseLabel =
    dealWinAmount !== null
      ? `第 ${dealRound ?? '?'} 轮成交`
      : swappedToCaseNumber !== null
        ? `换箱开出 #${swappedToCaseNumber} 号箱`
        : `坚守开出 #${playerCase?.caseNumber ?? '?'} 号箱`;

  // Upsert this game's record into the leaderboard once the final settlement is shown.
  // Re-runs if the banker's red packet lands afterwards, so the payout is never missed.
  useEffect(() => {
    if (isBankerMobileMode || phase !== 'GAME_OVER') return;

    const parts = [`${baseLabel} ${formatMoney(finalWinAmount, currency)}`];
    if (envelopeOutcome) {
      parts.push(`信封 ${describeEnvelopeOutcome(finalWinAmount, envelopeOutcome, currency)}`);
    } else if (envelopeDeclined) {
      parts.push('见好就收');
    }
    if (redPacketBonus > 0) {
      parts.push(`红包补至 ${formatMoney(totalWinAmount, currency)}`);
    }

    const record: GameRecord = {
      id: gameIdRef.current,
      nickname: currentPlayerName || '挑战者',
      currency,
      caseCount,
      baseAmount: finalWinAmount,
      envelopeBonus,
      envelopeCardId: envelopeOutcome?.cardId ?? null,
      envelopeDeclined,
      redPacketBonus,
      finalAmount: totalWinAmount,
      path: parts.join(' → '),
      playedAt: Date.now(),
    };

    setRecords((prev) => {
      const existing = prev.find((r) => r.id === record.id);
      const next = existing
        ? prev.map((r) => (r.id === record.id ? { ...record, playedAt: existing.playedAt } : r))
        : [...prev, record];
      saveLeaderboard(next);
      return next;
    });
  }, [
    isBankerMobileMode,
    phase,
    baseLabel,
    finalWinAmount,
    currency,
    caseCount,
    envelopeOutcome,
    envelopeDeclined,
    envelopeBonus,
    redPacketBonus,
    totalWinAmount,
    currentPlayerName,
  ]);

  const handleClearLeaderboard = useCallback(() => {
    setRecords([]);
    saveLeaderboard([]);
  }, []);

  // Render dedicated Mobile Banker Console if opened in Banker mode
  if (isBankerMobileMode) {
    return (
      <MobileBankerConsole
        initialRoomCode={initialUrl.room}
        initialPin={initialUrl.pin}
        onExitToTv={() => {
          setIsBankerMobileMode(false);
          if (window.location.search) {
            window.history.replaceState({}, '', window.location.pathname);
          }
        }}
      />
    );
  }

  // Determine emotional tier of an opened amount for sound & reveal color
  const getAmountTier = (amount: number): 'low' | 'mid' | 'high' => {
    const idx = sortedBoardAmounts.indexOf(amount);
    const ratio = sortedBoardAmounts.length > 1 ? idx / (sortedBoardAmounts.length - 1) : 0;
    if (ratio < 0.48) return 'low';
    if (ratio < 0.72) return 'mid';
    return 'high';
  };

  // Handle clicking a briefcase on the stage
  const handleSelectCase = (caseNumber: number) => {
    if (phase === 'PICK_PLAYER_CASE') {
      soundEngine.playPickLuckyCase();
      setCases((prev) =>
        prev.map((c) =>
          c.caseNumber === caseNumber ? { ...c, isPlayerCase: true } : c
        )
      );
      setPhase('OPEN_CASES');
      return;
    }

    if (phase === 'OPEN_CASES' || phase === 'PLAYOUT_OPENING') {
      const target = cases.find((c) => c.caseNumber === caseNumber);
      if (!target || target.isOpened || target.isPlayerCase) return;

      soundEngine.playCaseLatch();
      const tier = getAmountTier(target.amount);
      window.setTimeout(() => {
        if (tier === 'low') soundEngine.playRevealLow();
        else if (tier === 'mid') soundEngine.playRevealMid();
        else soundEngine.playRevealHigh();
      }, 110);

      setCases((prev) =>
        prev.map((c) =>
          c.caseNumber === caseNumber
            ? { ...c, isOpened: true, openedInRound: roundIndex + 1 }
            : c
        )
      );
      setLastEliminatedAmount(target.amount);
      setActiveReveal({
        caseNumber: target.caseNumber,
        amount: target.amount,
        tier,
      });

      if (phase === 'OPEN_CASES') {
        setOpenedInCurrentRound((prev) => prev + 1);
        setPhase('REVEAL_CASE');
      } else {
        setPhase('PLAYOUT_REVEAL');
      }
    }
  };

  // Confirm closing the reveal modal
  const handleConfirmReveal = () => {
    setActiveReveal(null);

    if (phase === 'PLAYOUT_REVEAL') {
      const stillLeft = cases.filter((c) => !c.isOpened && !c.isPlayerCase);
      if (stillLeft.length === 0) {
        soundEngine.playDealVictory();
        setPhase(resultPhase);
      } else {
        setPhase('PLAYOUT_OPENING');
      }
      return;
    }

    if (phase === 'REVEAL_CASE') {
      const stillUnopenedOthers = cases.filter((c) => !c.isOpened && !c.isPlayerCase);
      if (openedInCurrentRound >= currentRoundTarget || stillUnopenedOthers.length === 1) {
        setPhase('BANKER_CALLING');
      } else {
        setPhase('OPEN_CASES');
      }
    }
  };

  // Banker actions
  const handleAnswerCall = () => {
    soundEngine.stopPhoneRing();
    setPhase('BANKER_INPUT');
  };

  const handleChooseDeal = () => {
    if (currentOffer === null) return;
    soundEngine.playDealVictory();

    const ev =
      remainingAmounts.length > 0
        ? remainingAmounts.reduce((a, b) => a + b, 0) / remainingAmounts.length
        : 0;

    setOfferHistory((prev) => [
      ...prev,
      {
        round: roundIndex + 1,
        amount: currentOffer,
        note: currentOfferNote || undefined,
        decision: 'DEAL',
        expectedValueAtOffer: ev,
        remainingCasesCount: remainingAmounts.length,
      },
    ]);
    setDealWinAmount(currentOffer);
    setFinalWinAmount(currentOffer);
    setPhase('DEAL_PLAYOUT_CHOICE');
  };

  const handleChooseNoDeal = () => {
    if (currentOffer === null) return;
    soundEngine.playNoDeal();

    const ev =
      remainingAmounts.length > 0
        ? remainingAmounts.reduce((a, b) => a + b, 0) / remainingAmounts.length
        : 0;

    setOfferHistory((prev) => [
      ...prev,
      {
        round: roundIndex + 1,
        amount: currentOffer,
        note: currentOfferNote || undefined,
        decision: 'NO_DEAL',
        expectedValueAtOffer: ev,
        remainingCasesCount: remainingAmounts.length,
      },
    ]);
    setCurrentOffer(null);
    setCurrentOfferNote('');

    // If only 2 cases remain (Player's case + 1 other case), move to Final Two Swap!
    if (unopenedNonPlayerCases.length <= 1) {
      setPhase('FINAL_TWO_SWAP');
    } else {
      setRoundIndex((prev) => prev + 1);
      setOpenedInCurrentRound(0);
      setPhase('OPEN_CASES');
    }
  };

  // Final Two Swap / Keep decision
  const handleFinalSwapDecision = (swap: boolean) => {
    if (!playerCase) return;
    const otherCase = unopenedNonPlayerCases[0];
    soundEngine.playDealVictory();

    if (swap && otherCase) {
      setSwappedToCaseNumber(otherCase.caseNumber);
      setFinalWinAmount(otherCase.amount);
    } else {
      setSwappedToCaseNumber(null);
      setFinalWinAmount(playerCase.amount);
    }

    setCases((prev) => prev.map((c) => ({ ...c, isOpened: true })));
    setPhase(resultPhase);
  };

  // Reveal all immediately from Deal Playout
  const handleRevealAllAfterDeal = () => {
    soundEngine.playOfferReveal();
    setCases((prev) => prev.map((c) => ({ ...c, isOpened: true })));
    setPhase(resultPhase);
  };

  // 21 号神秘信封
  const handleOpenEnvelope = () => {
    soundEngine.playOfferReveal();
    setPhase('ENVELOPE_PICK');
  };

  // Banker chose not to offer the envelope this game
  const handleSkipEnvelope = () => {
    soundEngine.playDealVictory();
    setEnvelopeSkipped(true);
    setPhase('GAME_OVER');
  };

  const handleDeclineEnvelope = () => {
    soundEngine.playDealVictory();
    setEnvelopeDeclined(true);
    setPhase('GAME_OVER');
  };

  // Called synchronously when the player taps a card: the banker's preset (if any) wins
  const handlePickEnvelope = (): EnvelopeOutcome => {
    if (envelopeOutcome) return envelopeOutcome;
    const outcome = resolveEnvelope(finalWinAmount, envelopePresetRef.current);
    controlStateRef.current = { ...controlStateRef.current, envelopeLocked: true };
    setEnvelopeOutcome(outcome);
    return outcome;
  };

  // Leaving the final settlement: the record is already saved, just move on
  const goToNextPlayer = () => {
    setPlayerNameInput('');
    setPhase('SETUP');
  };

  const playAgainWithNextPlayer = () => {
    setPlayerNameInput('');
    startNewGame(defaultNickname(records));
  };

  if (phase === 'SETUP') {
    return (
      <>
        <SetupScreen
          selectedPresetId={selectedPresetId}
          currency={currency}
          amounts={configuredAmounts}
          soundEnabled={soundEnabled}
          bankerPhoneCount={tvRoom.bankerCount}
          onToggleSound={handleToggleSound}
          onOpenPairing={() => setIsPairingOpen(true)}
          onSwitchToMobileBanker={() => setIsBankerMobileMode(true)}
          onSelectPreset={handleSelectPreset}
          onChangeCurrency={setCurrency}
          onChangeAmounts={setConfiguredAmounts}
          onStartGame={() => startNewGame()}
          playerName={playerNameInput}
          playerNamePlaceholder={defaultNickname(records)}
          onChangePlayerName={setPlayerNameInput}
          leaderboardCount={records.length}
          onOpenLeaderboard={() => setIsLeaderboardOpen(true)}
        />

        <LeaderboardModal
          isOpen={isLeaderboardOpen}
          records={records}
          onClose={() => setIsLeaderboardOpen(false)}
          onClear={handleClearLeaderboard}
        />

        <BankerPairingModal
          isOpen={isPairingOpen}
          room={tvRoom.room}
          pairingUrl={tvRoom.pairingUrl}
          bankerCount={tvRoom.bankerCount}
          isCreating={tvRoom.isCreating}
          error={tvRoom.error}
          onClose={() => setIsPairingOpen(false)}
          onRegenerate={() => void tvRoom.regenerateRoom()}
        />
      </>
    );
  }

  // Compute clear single-line broadcast stage banner copy
  let stageHeadline = '';
  let stageSubline = '';

  if (phase === 'PICK_PLAYER_CASE') {
    stageHeadline = '请挑战者挑选 1 个属于你的幸运箱';
    stageSubline = '选定后将全程封存至终局，其余箱子用于逐轮开箱排雷';
  } else if (phase === 'OPEN_CASES' || phase === 'REVEAL_CASE') {
    stageHeadline = `第 ${roundIndex + 1} 轮 · 请再开启 ${remainingInRound} 个箱子`;
    stageSubline = `本轮共需开 ${currentRoundTarget} 箱，完成后庄家将打来电话出价`;
  } else if (phase === 'BANKER_CALLING') {
    stageHeadline = `第 ${roundIndex + 1} 轮开箱完毕 · 庄家来电`;
    stageSubline =
      tvRoom.bankerCount > 0
        ? '庄家正在手机端斟酌报价，稍后大屏将自动亮出金额'
        : '请庄家接听电话并输入本轮报价';
  } else if (phase === 'BANKER_INPUT') {
    stageHeadline = `第 ${roundIndex + 1} 轮 · 庄家正在斟酌报价`;
    stageSubline = '参考左右两侧剩余奖金，输入你愿意买断的价格';
  } else if (phase === 'OFFER_DECISION') {
    stageHeadline = 'DEAL OR NO DEAL · 成交还是继续？';
    stageSubline = '结合左右奖金板剩余筹码，做出你的最终选择';
  } else if (phase === 'FINAL_TWO_SWAP') {
    stageHeadline = '终极对决 · 最后两个箱子';
    stageSubline = '坚守开场直觉，还是交换最后一个神秘箱？';
  } else if (phase === 'DEAL_PLAYOUT_CHOICE') {
    stageHeadline = `已成交锁定 ${formatMoney(dealWinAmount ?? 0, currency)}`;
    stageSubline = '现在可以立刻揭晓幸运箱，或继续开箱看看原本会发生什么';
  } else if (phase === 'PLAYOUT_OPENING' || phase === 'PLAYOUT_REVEAL') {
    stageHeadline = `演练看戏模式 · 场上还剩 ${unopenedNonPlayerCases.length} 个箱子`;
    stageSubline = '点击剩余箱子看看命运原本的剧本，随时可一键揭晓幸运箱';
  } else if (phase === 'PRELIM_RESULT') {
    stageHeadline = `初步结算 ${formatMoney(finalWinAmount, currency)}`;
    stageSubline =
      effectiveEnvelopeOffer === 'OFFER'
        ? '家庭福利局：本信封只奖不罚，是否开启？'
        : '等待主持人宣布';
  } else if (phase === 'ENVELOPE_PICK') {
    stageHeadline = '21 号神秘信封 · 亲手抽取命运之卡';
    stageSubline = '5 张卡牌洗乱后由挑战者亲自点选';
  } else if (phase === 'GAME_OVER') {
    stageHeadline = envelopeEnabled
      ? `最终结算 · 实得 ${formatMoney(totalWinAmount, currency)}`
      : '全场底牌揭晓 · 本局圆满落幕';
    stageSubline = '再来一局或切换金额板，继续下一位家人的挑战';
  }

  const isBankerPhase =
    phase === 'BANKER_CALLING' || phase === 'BANKER_INPUT' || phase === 'OFFER_DECISION';

  return (
    <div className="relative min-h-screen w-full bg-[#070B14] text-slate-100 flex flex-col overflow-x-hidden">
      {/* Subtle Studio Background Atmosphere */}
      <div className="pointer-events-none fixed inset-0 z-0">
        <img
          src={STUDIO_BACKDROP}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover opacity-18"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#070B14]/88 via-[#070B14]/82 to-[#070B14]/96" />
      </div>

      {/* Broadcast Top Header */}
      <header className="relative z-20 flex items-center justify-between gap-2 sm:gap-6 px-3 sm:px-5 lg:px-8 py-2 sm:py-3.5 border-b border-white/10 bg-[#070B14]/80 backdrop-blur-md">
        <div className="font-display text-base sm:text-lg lg:text-xl font-bold tracking-wider text-amber-400 whitespace-nowrap shrink-0">
          <span className="hidden sm:inline">DEAL OR NO DEAL · </span>一掷千金
        </div>

        {currentPlayerName && (
          <span className="md:hidden min-w-0 truncate px-2 py-0.5 rounded-md bg-amber-500/15 border border-amber-400/40 text-[11px] font-bold text-amber-200">
            {currentPlayerName}
          </span>
        )}

        <div className="hidden md:flex items-center gap-3 text-sm text-slate-300 truncate">
          {currentPlayerName && (
            <>
              <span className="px-2 py-0.5 rounded-md bg-amber-500/15 border border-amber-400/40 text-xs font-bold text-amber-200 whitespace-nowrap">
                {currentPlayerName}
              </span>
            </>
          )}
          <span className="font-semibold text-white truncate">{stageHeadline}</span>
          {offerHistory.length > 0 && !isResultPhase && (
            <>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span className="text-xs text-amber-300/90 tabular-nums whitespace-nowrap">
                上轮报价 {formatMoney(offerHistory[offerHistory.length - 1].amount, currency)}
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setIsPairingOpen(true)}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              tvRoom.bankerCount > 0
                ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-200 hover:bg-emerald-500/25'
                : 'bg-slate-900/90 border-amber-400/35 text-amber-300 hover:bg-slate-800'
            }`}
            title="用手机扫码连接庄家控制台"
          >
            <Smartphone className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">
              {tvRoom.bankerCount > 0
                ? `手机庄家在线 (${tvRoom.bankerCount})`
                : '手机庄家配对'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setIsLeaderboardOpen(true)}
            className="p-2 rounded-lg bg-slate-900/90 border border-white/10 text-amber-300 hover:text-amber-200 hover:border-amber-400/40 transition-colors cursor-pointer"
            title="本场荣耀榜"
            aria-label="本场荣耀榜"
          >
            <Trophy className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={handleToggleSound}
            className="p-2 rounded-lg bg-slate-900/90 border border-white/10 text-slate-300 hover:text-amber-300 hover:border-amber-400/40 transition-colors cursor-pointer"
            title={soundEnabled ? '关闭音效' : '开启音效'}
            aria-label={soundEnabled ? '关闭音效' : '开启音效'}
          >
            {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={toggleFullscreen}
            className="hidden sm:flex p-2 rounded-lg bg-slate-900/90 border border-white/10 text-slate-300 hover:text-amber-300 hover:border-amber-400/40 transition-colors cursor-pointer"
            title={isFullscreen ? '退出全屏' : '客厅大屏全屏模式'}
            aria-label={isFullscreen ? '退出全屏' : '全屏模式'}
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>

          {!confirmingExit ? (
            <button
              type="button"
              onClick={() => {
                if (phase === 'GAME_OVER') {
                  goToNextPlayer();
                } else {
                  setConfirmingExit(true);
                }
              }}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900/90 border border-white/10 text-xs font-medium text-slate-300 hover:text-white hover:border-white/25 transition-colors whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">重开 / 设置</span>
            </button>
          ) : (
            <div className="flex items-center gap-1.5 bg-slate-900 border border-amber-400/50 rounded-lg px-2 py-1">
              <button
                type="button"
                onClick={() => {
                  setConfirmingExit(false);
                  startNewGame();
                }}
                className="px-2.5 py-1 rounded bg-amber-500 text-slate-950 text-xs font-bold hover:bg-amber-400 cursor-pointer whitespace-nowrap"
              >
                直接重开
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmingExit(false);
                  setPhase('SETUP');
                }}
                className="px-2.5 py-1 rounded bg-slate-800 text-slate-200 text-xs hover:bg-slate-700 cursor-pointer whitespace-nowrap"
              >
                改金额
              </button>
              <button
                type="button"
                onClick={() => setConfirmingExit(false)}
                className="px-2 py-1 text-xs text-slate-400 hover:text-white cursor-pointer whitespace-nowrap"
              >
                取消
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Main 3-Column Broadcast TV Stage */}
      <main className="relative z-10 flex-1 w-full max-w-[1600px] mx-auto px-2.5 sm:px-4 lg:px-7 py-2.5 sm:py-4 xl:py-5 grid grid-cols-1 lg:grid-cols-12 gap-2.5 sm:gap-5 lg:gap-6 items-start">
        {/* Phone / tablet: compact side-by-side money boards under the stage */}
        <div className="order-2 lg:hidden grid grid-cols-2 gap-2 sm:gap-3">
          <MoneyBoard side="left" slots={leftSlots} currency={currency} variant="grid" />
          <MoneyBoard side="right" slots={rightSlots} currency={currency} variant="grid" />
        </div>

        {/* Left Money Board (Low Tier) */}
        <div className="hidden lg:block lg:order-1 lg:col-span-2 xl:col-span-2">
          <MoneyBoard side="left" slots={leftSlots} currency={currency} />
        </div>

        {/* Center Stage */}
        <section className="order-1 lg:order-2 lg:col-span-8 xl:col-span-8 flex flex-col gap-2.5 sm:gap-5 lg:min-h-[540px]">
          {/* Dynamic Stage Prompt Banner */}
          {!isBankerPhase && !isResultPhase && (
            <div className="rounded-xl sm:rounded-2xl bg-[#0E1629]/90 border border-white/10 px-3 sm:px-6 py-2 sm:py-4 flex flex-wrap items-center justify-between gap-2 sm:gap-4">
              <div className="min-w-0">
                <h1 className="text-base sm:text-2xl lg:text-3xl font-black text-white tracking-tight">
                  {stageHeadline}
                </h1>
                <p className="hidden sm:block text-xs lg:text-sm text-slate-400 mt-1">{stageSubline}</p>
              </div>

              {phase === 'OPEN_CASES' && (
                <div className="flex items-center gap-2 shrink-0">
                  {Array.from({ length: currentRoundTarget }).map((_, idx) => {
                    const done = idx < openedInCurrentRound;
                    return (
                      <div
                        key={idx}
                        className={`w-2.5 h-2.5 sm:w-3.5 sm:h-3.5 rounded-full border transition-colors ${
                          done
                            ? 'bg-amber-400 border-amber-200'
                            : 'bg-slate-900 border-slate-600'
                        }`}
                        aria-hidden="true"
                      />
                    );
                  })}
                  <span className="ml-1 sm:ml-2 font-display text-base sm:text-lg font-bold text-amber-300 tabular-nums">
                    {openedInCurrentRound}/{currentRoundTarget}
                  </span>
                </div>
              )}

              {phase === 'PLAYOUT_OPENING' && (
                <button
                  type="button"
                  onClick={handleRevealAllAfterDeal}
                  className="flex items-center gap-2 px-3 sm:px-4 py-2 sm:py-2.5 rounded-xl bg-amber-400 text-slate-950 font-black text-xs sm:text-sm hover:bg-amber-300 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Eye className="w-4 h-4" />
                  <span>直接揭晓幸运箱</span>
                </button>
              )}
            </div>
          )}

          {/* Main Interactive Center Area */}
          {isBankerPhase && playerCase && (
            <BankerTheater
              caseCount={caseCount}
              phase={phase}
              roundNumber={roundIndex + 1}
              totalRounds={roundSchedule.length}
              currency={currency}
              remainingAmounts={remainingAmounts}
              offerHistory={offerHistory}
              currentOffer={currentOffer}
              currentNote={currentOfferNote}
              playerCaseNumber={playerCase.caseNumber}
              bankerPhoneConnected={tvRoom.bankerCount > 0}
              onOpenPairing={() => setIsPairingOpen(true)}
              onAnswerCall={handleAnswerCall}
              onSubmitOffer={handleSubmitBankerOffer}
              onChooseDeal={handleChooseDeal}
              onChooseNoDeal={handleChooseNoDeal}
            />
          )}

          {phase === 'FINAL_TWO_SWAP' && playerCase && unopenedNonPlayerCases[0] && (
            <FinalSwapStage
              playerCase={playerCase}
              otherCase={unopenedNonPlayerCases[0]}
              onDecide={handleFinalSwapDecision}
            />
          )}

          {phase === 'DEAL_PLAYOUT_CHOICE' && playerCase && dealWinAmount !== null && (
            <DealPlayoutChoice
              dealAmount={dealWinAmount}
              playerCaseNumber={playerCase.caseNumber}
              unopenedOthersCount={unopenedNonPlayerCases.length}
              currency={currency}
              onRevealNow={handleRevealAllAfterDeal}
              onStartPlayout={() => setPhase('PLAYOUT_OPENING')}
            />
          )}

          {phase === 'PRELIM_RESULT' && playerCase && (
            <GameOverStage
              cases={cases}
              playerCase={playerCase}
              finalWinAmount={finalWinAmount}
              wonViaDeal={dealWinAmount !== null}
              swappedToCaseNumber={swappedToCaseNumber}
              offerHistory={offerHistory}
              currency={currency}
              onPlayAgain={playAgainWithNextPlayer}
              onBackToSetup={goToNextPlayer}
              heading="本局初步结算"
              footer={
                effectiveEnvelopeOffer === 'OFFER' ? (
                  <EnvelopeInvitation
                    baseAmount={finalWinAmount}
                    currency={currency}
                    onOpen={handleOpenEnvelope}
                    onDecline={handleDeclineEnvelope}
                  />
                ) : effectiveEnvelopeOffer === 'SKIP' ? (
                  <EnvelopeSkipNotice onContinue={handleSkipEnvelope} />
                ) : (
                  <EnvelopeWaiting />
                )
              }
            />
          )}

          {phase === 'ENVELOPE_PICK' && (
            <EnvelopePickStage
              baseAmount={finalWinAmount}
              currency={currency}
              onPick={handlePickEnvelope}
              onContinue={() => setPhase('GAME_OVER')}
            />
          )}

          {phase === 'GAME_OVER' && envelopeEnabled && (
            <FinalSettlementStage
              nickname={currentPlayerName}
              currency={currency}
              baseAmount={finalWinAmount}
              baseLabel={`初步结算 · ${baseLabel}`}
              envelopeOutcome={envelopeOutcome}
              envelopeDeclined={envelopeDeclined}
              redPacketBonus={redPacketBonus}
              finalAmount={totalWinAmount}
              onNextPlayer={goToNextPlayer}
              onPlayAgain={playAgainWithNextPlayer}
              onOpenLeaderboard={() => setIsLeaderboardOpen(true)}
            />
          )}

          {phase === 'GAME_OVER' && !envelopeEnabled && playerCase && (
            <GameOverStage
              cases={cases}
              playerCase={playerCase}
              finalWinAmount={finalWinAmount}
              wonViaDeal={dealWinAmount !== null}
              swappedToCaseNumber={swappedToCaseNumber}
              offerHistory={offerHistory}
              currency={currency}
              onPlayAgain={playAgainWithNextPlayer}
              onBackToSetup={goToNextPlayer}
            />
          )}

          {(phase === 'PICK_PLAYER_CASE' ||
            phase === 'OPEN_CASES' ||
            phase === 'REVEAL_CASE' ||
            phase === 'PLAYOUT_OPENING' ||
            phase === 'PLAYOUT_REVEAL') && (
            <>
              <div className="flex-1 flex items-center justify-center sm:py-1">
                <BriefcaseGrid
                  cases={cases}
                  currency={currency}
                  selectable={
                    phase === 'PICK_PLAYER_CASE' ||
                    phase === 'OPEN_CASES' ||
                    phase === 'PLAYOUT_OPENING'
                  }
                  isPickingPlayerCase={phase === 'PICK_PLAYER_CASE'}
                  onSelectCase={handleSelectCase}
                />
              </div>

              <PlayerCasePodium
                playerCase={playerCase}
                playoutDealAmount={phase === 'PLAYOUT_OPENING' || phase === 'PLAYOUT_REVEAL' ? dealWinAmount : null}
                currency={currency}
              />
            </>
          )}
        </section>

        {/* Right Money Board (High Tier) */}
        <div className="hidden lg:block lg:order-3 lg:col-span-2 xl:col-span-2">
          <MoneyBoard side="right" slots={rightSlots} currency={currency} />
        </div>
      </main>

      {/* Briefcase Reveal Spotlight Modal */}
      {(phase === 'REVEAL_CASE' || phase === 'PLAYOUT_REVEAL') && activeReveal && (
        <CaseRevealModal
          reveal={activeReveal}
          currency={currency}
          remainingInRound={remainingInRound}
          isPlayout={phase === 'PLAYOUT_REVEAL'}
          onConfirm={handleConfirmReveal}
        />
      )}

      <LeaderboardModal
        isOpen={isLeaderboardOpen}
        records={records}
        highlightId={phase === 'GAME_OVER' ? gameIdRef.current : null}
        onClose={() => setIsLeaderboardOpen(false)}
        onClear={handleClearLeaderboard}
      />

      {/* TV -> Phone Banker Pairing Modal */}
      <BankerPairingModal
        isOpen={isPairingOpen}
        room={tvRoom.room}
        pairingUrl={tvRoom.pairingUrl}
        bankerCount={tvRoom.bankerCount}
        isCreating={tvRoom.isCreating}
        error={tvRoom.error}
        onClose={() => setIsPairingOpen(false)}
        onRegenerate={() => void tvRoom.regenerateRoom()}
      />
    </div>
  );
}
