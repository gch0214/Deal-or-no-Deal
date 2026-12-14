import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Peer, { type DataConnection } from 'peerjs';
import {
  PhoneCall,
  Send,
  Wifi,
  WifiOff,
  RotateCcw,
  LogOut,
  CheckCircle2,
  AlertCircle,
  Tv,
  RefreshCw,
  Mail,
  Gift,
  Wallet,
  Loader2,
} from 'lucide-react';
import { BANKER_QUICK_NOTES, formatMoney, getSuggestedOffer } from '../data/presets';
import {
  ENVELOPE_AUTO_FLOOR_THRESHOLD,
  ENVELOPE_CARDS,
  RED_PACKET_TARGET,
  describeEnvelopeOutcome,
} from '../data/envelope';
import type { EnvelopeOfferDecision, EnvelopePreset } from '../types/game';
import {
  type ControlKind,
  PEER_ID_PREFIX,
  WEBRTC_ICE_CONFIG,
  type PhoneToTvMessage,
  type RoomGameSnapshot,
  type TvToPhoneMessage,
} from '../types/realtime';

type Feedback = { type: 'ok' | 'err'; text: string };

const BUDGET_KEY = 'dond_banker_budget_cap_v1';

function loadBudgetCap(): number | null {
  try {
    const raw = localStorage.getItem(BUDGET_KEY);
    const n = raw ? Number(raw) : NaN;
    return Number.isFinite(n) && n > 0 ? n : null;
  } catch {
    return null;
  }
}

function saveBudgetCap(cap: number | null): void {
  try {
    if (cap === null) localStorage.removeItem(BUDGET_KEY);
    else localStorage.setItem(BUDGET_KEY, String(cap));
  } catch {
    // Ignore storage errors
  }
}

const PRESET_OPTIONS: { value: EnvelopePreset; label: string; hint: string }[] = [
  {
    value: 'AUTO',
    label: '自动随机',
    hint: `奖金 < ${ENVELOPE_AUTO_FLOOR_THRESHOLD.toLocaleString()} 必出保底；否则按权重随机加码`,
  },
  ...ENVELOPE_CARDS.map((c) => ({
    value: c.id as EnvelopePreset,
    label: c.id === 'FLOOR' ? '保底补齐至 5500' : c.id === 'PLUS_0' ? '保持不变' : c.shortLabel,
    hint: c.detail,
  })),
];

function newMessageId(): string {
  return typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

interface MobileBankerConsoleProps {
  initialRoomCode: string;
  initialPin: string;
  onExitToTv: () => void;
}

export const MobileBankerConsole: React.FC<MobileBankerConsoleProps> = ({
  initialRoomCode,
  initialPin,
  onExitToTv,
}) => {
  const [roomCodeInput, setRoomCodeInput] = useState(initialRoomCode.toUpperCase());
  const [pinInput, setPinInput] = useState(initialPin);

  const [activeRoom, setActiveRoom] = useState<{ code: string; pin: string } | null>(
    initialRoomCode && initialPin
      ? { code: initialRoomCode.toUpperCase(), pin: initialPin }
      : null
  );
  const [reconnectNonce, setReconnectNonce] = useState(0);

  const [snapshot, setSnapshot] = useState<RoomGameSnapshot | null>(null);
  const [connStatus, setConnStatus] = useState<'idle' | 'connecting' | 'connected' | 'disconnected'>(
    'idle'
  );
  const [authError, setAuthError] = useState('');

  // Offer Composer state
  const [offerText, setOfferText] = useState('');
  const [noteText, setNoteText] = useState('');
  const [sendingOffer, setSendingOffer] = useState(false);
  const [sendFeedback, setSendFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const peerRef = useRef<Peer | null>(null);
  const connRef = useRef<DataConnection | null>(null);
  const prevPhaseRef = useRef<string | null>(null);
  const pendingAckTimerRef = useRef<number | null>(null);
  const pendingOfferMetaRef = useRef<{ id: string; amount: number } | null>(null);

  // Hidden welfare controls (envelope preset & red packet)
  const [controlPending, setControlPending] = useState<
    Partial<Record<ControlKind, EnvelopePreset | EnvelopeOfferDecision | true>>
  >({});
  const [controlFeedback, setControlFeedback] = useState<Partial<Record<ControlKind, Feedback>>>({});
  const controlTimersRef = useRef<Partial<Record<ControlKind, number>>>({});
  const [activeTab, setActiveTab] = useState<'offer' | 'welfare' | 'board'>('offer');

  // Budget cap (phone-only setting)
  const [budgetCap, setBudgetCap] = useState<number | null>(() => loadBudgetCap());
  const [editingBudget, setEditingBudget] = useState(false);
  const [budgetText, setBudgetText] = useState('');

  // Vibrate phone gently when TV enters BANKER_CALLING so the Banker feels the "call"!
  useEffect(() => {
    const phase = snapshot?.phase ?? null;
    if (
      phase &&
      phase !== prevPhaseRef.current &&
      (phase === 'BANKER_CALLING' || phase === 'BANKER_INPUT')
    ) {
      try {
        navigator.vibrate?.([140, 80, 140]);
      } catch {
        // Ignore unsupported vibration API
      }
      setSendFeedback(null);
    }
    prevPhaseRef.current = phase;
  }, [snapshot?.phase]);

  // Connect directly to TV browser via serverless WebRTC PeerJS
  useEffect(() => {
    if (!activeRoom) {
      setConnStatus('idle');
      return;
    }

    let cancelled = false;
    let joinedSuccessfully = false;
    let pingTimer: number | null = null;
    let connectTimeout: number | null = null;

    setConnStatus('connecting');
    setAuthError('');

    const peer = new Peer({
      config: WEBRTC_ICE_CONFIG,
      debug: 0,
    });
    peerRef.current = peer;

    const clearTimers = () => {
      if (pingTimer !== null) {
        window.clearInterval(pingTimer);
        pingTimer = null;
      }
      if (connectTimeout !== null) {
        window.clearTimeout(connectTimeout);
        connectTimeout = null;
      }
      if (pendingAckTimerRef.current !== null) {
        window.clearTimeout(pendingAckTimerRef.current);
        pendingAckTimerRef.current = null;
      }
    };

    const failBeforeJoin = (message: string) => {
      if (cancelled) return;
      clearTimers();
      setAuthError(message);
      setConnStatus('idle');
      setActiveRoom(null);
    };

    connectTimeout = window.setTimeout(() => {
      if (!joinedSuccessfully && !cancelled) {
        failBeforeJoin('连接电视超时，请确认大屏已打开且房间号正确');
      }
    }, 15000);

    peer.on('open', () => {
      if (cancelled) return;
      const targetPeerId = `${PEER_ID_PREFIX}${activeRoom.code}`;
      const conn = peer.connect(targetPeerId, { reliable: true });
      connRef.current = conn;

      conn.on('open', () => {
        if (cancelled) return;
        const authMsg: PhoneToTvMessage = { type: 'auth', pin: activeRoom.pin };
        conn.send(authMsg);
      });

      conn.on('data', (raw) => {
        if (cancelled || !raw || typeof raw !== 'object') return;
        const msg = raw as TvToPhoneMessage;

        if (msg.type === 'joined') {
          joinedSuccessfully = true;
          if (connectTimeout !== null) {
            window.clearTimeout(connectTimeout);
            connectTimeout = null;
          }
          setConnStatus('connected');
          if (msg.snapshot) setSnapshot(msg.snapshot);

          // Keep DataChannel warm while playing
          pingTimer = window.setInterval(() => {
            if (conn.open) {
              conn.send({ type: 'ping' } satisfies PhoneToTvMessage);
            }
          }, 12000);
          return;
        }

        if (msg.type === 'room:state') {
          setSnapshot(msg.snapshot);
          return;
        }

        if (msg.type === 'offer:ack') {
          if (pendingAckTimerRef.current !== null) {
            window.clearTimeout(pendingAckTimerRef.current);
            pendingAckTimerRef.current = null;
          }
          setSendingOffer(false);
          const meta = pendingOfferMetaRef.current;
          pendingOfferMetaRef.current = null;

          if (msg.ok) {
            const amt = meta?.amount ?? 0;
            const cur = snapshot?.currency ?? '¥';
            setSendFeedback({
              type: 'ok',
              text: `已将 ${formatMoney(amt, cur)} 直连推送至电视大屏！`,
            });
            setOfferText('');
            setNoteText('');
          } else {
            setSendFeedback({
              type: 'err',
              text: msg.message || '推送失败，请重试',
            });
          }
          return;
        }

        if (msg.type === 'control:ack') {
          const kind = msg.kind;
          const timer = controlTimersRef.current[kind];
          if (timer !== undefined) {
            window.clearTimeout(timer);
            delete controlTimersRef.current[kind];
          }
          setControlPending((prev) => ({ ...prev, [kind]: undefined }));
          setControlFeedback((prev) => ({
            ...prev,
            [kind]: msg.ok
              ? {
                  type: 'ok',
                  text:
                    kind === 'envelope'
                      ? '✓ 已生效，大屏翻开时必出此结果'
                      : kind === 'offer'
                        ? '✓ 已生效'
                        : '✓ 红包已发放，大屏正在庆祝',
                }
              : { type: 'err', text: msg.message || '指令未生效，请重试' },
          }));
          return;
        }

        if (msg.type === 'error') {
          if (!joinedSuccessfully) {
            failBeforeJoin(msg.message);
          } else {
            setSendFeedback({ type: 'err', text: msg.message });
          }
        }
      });

      conn.on('close', () => {
        if (cancelled) return;
        clearTimers();
        if (!joinedSuccessfully) {
          failBeforeJoin('大屏拒绝了连接，请核对 4 位庄家口令');
        } else {
          setConnStatus('disconnected');
        }
      });

      conn.on('error', () => {
        if (cancelled) return;
        clearTimers();
        if (!joinedSuccessfully) {
          failBeforeJoin('直连大屏失败，请重试或重新扫码');
        } else {
          setConnStatus('disconnected');
        }
      });
    });

    peer.on('error', (err) => {
      if (cancelled) return;
      if (!joinedSuccessfully) {
        if (err.type === 'peer-unavailable') {
          failBeforeJoin('未找到该客厅大屏房间，请确认大屏处于开启状态');
        } else {
          failBeforeJoin('P2P 直连网络初始化失败，请切换网络或重试');
        }
      } else {
        setConnStatus('disconnected');
      }
    });

    return () => {
      cancelled = true;
      clearTimers();
      try {
        connRef.current?.close();
      } catch {
        // Ignore
      }
      connRef.current = null;
      try {
        peer.destroy();
      } catch {
        // Ignore
      }
      peerRef.current = null;
    };
  }, [activeRoom, reconnectNonce]);

  // Auto-reconnect if mobile phone wakes from screen lock and connection had dropped
  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === 'visible' && activeRoom && connStatus === 'disconnected') {
        setReconnectNonce((n) => n + 1);
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [activeRoom, connStatus]);

  const handleManualJoin = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedCode = roomCodeInput.toUpperCase().replace(/[^A-Z0-9]/g, '').trim();
    const cleanedPin = pinInput.replace(/\D/g, '').trim();
    if (cleanedCode.length !== 6) {
      setAuthError('请输入大屏显示的 6 位房间号');
      return;
    }
    if (cleanedPin.length !== 4) {
      setAuthError('请输入 4 位数字庄家口令');
      return;
    }
    setAuthError('');
    setActiveRoom({ code: cleanedCode, pin: cleanedPin });
  };

  const currency = snapshot?.currency ?? '¥';
  const remainingAmounts = snapshot?.remainingAmounts ?? [];

  const suggestions = useMemo(
    () =>
      getSuggestedOffer(
        remainingAmounts,
        Math.max(0, (snapshot?.roundNumber ?? 1) - 1),
        snapshot?.totalRounds ?? 6,
        snapshot?.caseCount
      ),
    [remainingAmounts, snapshot?.roundNumber, snapshot?.totalRounds, snapshot?.caseCount]
  );

  const sendControl = useCallback(
    (kind: ControlKind, msg: PhoneToTvMessage, pendingValue: EnvelopePreset | EnvelopeOfferDecision | true) => {
      const conn = connRef.current;
      if (!conn || !conn.open) {
        setControlFeedback((prev) => ({
          ...prev,
          [kind]: { type: 'err', text: '与电视的连接已断开，请先点击顶部重连' },
        }));
        return;
      }
      setControlPending((prev) => ({ ...prev, [kind]: pendingValue }));
      setControlFeedback((prev) => ({ ...prev, [kind]: undefined }));
      conn.send(msg);
      const existing = controlTimersRef.current[kind];
      if (existing !== undefined) window.clearTimeout(existing);
      controlTimersRef.current[kind] = window.setTimeout(() => {
        delete controlTimersRef.current[kind];
        setControlPending((prev) => ({ ...prev, [kind]: undefined }));
        setControlFeedback((prev) => ({
          ...prev,
          [kind]: { type: 'err', text: '大屏未确认，指令可能未生效，请重试' },
        }));
      }, 6000);
    },
    []
  );

  const handleSetEnvelopePreset = (preset: EnvelopePreset) => {
    sendControl('envelope', { type: 'banker:envelope', id: newMessageId(), preset }, preset);
  };

  const handleEnvelopeOffer = (decision: EnvelopeOfferDecision) => {
    sendControl('offer', { type: 'banker:envelope-offer', id: newMessageId(), decision }, decision);
  };

  const handleRedPacket = () => {
    sendControl('topup', { type: 'banker:topup', id: newMessageId() }, true);
  };

  // Clear stale control feedback whenever a new game starts; auto-switch tabs by phase
  useEffect(() => {
    const ph = snapshot?.phase;
    if (ph === 'PICK_PLAYER_CASE') {
      setControlFeedback({});
    }
    if (ph === 'BANKER_CALLING' || ph === 'BANKER_INPUT' || ph === 'PICK_PLAYER_CASE') {
      setActiveTab('offer');
    } else if (ph === 'PRELIM_RESULT' || ph === 'ENVELOPE_PICK' || ph === 'GAME_OVER') {
      setActiveTab('welfare');
    }
  }, [snapshot?.phase]);

  // Buzz when the TV is waiting for the banker's envelope decision
  const awaitingOfferDecision =
    snapshot?.phase === 'PRELIM_RESULT' &&
    Boolean(snapshot?.envelopeEnabled) &&
    snapshot?.envelopeOffer === 'PENDING';
  useEffect(() => {
    if (!awaitingOfferDecision) return;
    try {
      navigator.vibrate?.([200, 100, 200, 100, 200]);
    } catch {
      // Ignore unsupported vibration API
    }
  }, [awaitingOfferDecision]);

  const handleSaveBudget = () => {
    const n = parseFloat(budgetText);
    const cap = Number.isFinite(n) && n > 0 ? n : null;
    setBudgetCap(cap);
    saveBudgetCap(cap);
    setEditingBudget(false);
  };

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
    setSendFeedback(null);
  };

  const canSendOfferNow =
    connStatus === 'connected' &&
    (snapshot?.phase === 'BANKER_CALLING' || snapshot?.phase === 'BANKER_INPUT');

  const handleSendOffer = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      if (!canSendOfferNow) return;

      const conn = connRef.current;
      if (!conn || !conn.open) {
        setSendFeedback({ type: 'err', text: '与电视的连接已断开，请先点击顶部重连' });
        setConnStatus('disconnected');
        return;
      }

      const parsed = parseFloat(offerText);
      if (Number.isNaN(parsed) || parsed < 0 || offerText.trim() === '') {
        setSendFeedback({ type: 'err', text: '请先输入有效的报价金额' });
        return;
      }

      const offerId =
        typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2)}`;

      setSendingOffer(true);
      setSendFeedback(null);
      pendingOfferMetaRef.current = { id: offerId, amount: parsed };

      const msg: PhoneToTvMessage = {
        type: 'banker:offer',
        id: offerId,
        amount: parsed,
        note: noteText.trim(),
        roundNumber: snapshot?.roundNumber ?? 1,
      };
      conn.send(msg);

      if (pendingAckTimerRef.current !== null) {
        window.clearTimeout(pendingAckTimerRef.current);
      }
      pendingAckTimerRef.current = window.setTimeout(() => {
        setSendingOffer(false);
        setSendFeedback({ type: 'err', text: '大屏未响应，请点击重连后再试' });
      }, 6000);
    },
    [canSendOfferNow, offerText, noteText, snapshot?.roundNumber]
  );

  // Join Screen (when opened without valid room+pin or after disconnect)
  if (!activeRoom) {
    return (
      <div className="min-h-screen w-full bg-[#070B14] text-slate-100 flex flex-col">
        <header className="flex items-center justify-between px-5 h-14 border-b border-white/10">
          <div className="font-display text-lg font-bold tracking-wider text-amber-400">
            庄家手机控制台
          </div>
          <button
            type="button"
            onClick={onExitToTv}
            className="flex items-center gap-1.5 text-xs text-slate-300 hover:text-white px-3 py-2 rounded-lg bg-slate-900 border border-white/10 cursor-pointer"
          >
            <Tv className="w-3.5 h-3.5" />
            <span>返回大屏模式</span>
          </button>
        </header>

        <main className="flex-1 w-full max-w-md mx-auto px-5 py-10 flex flex-col justify-center">
          <div className="rounded-2xl bg-[#0D1526] border border-white/10 p-6 space-y-6">
            <div className="space-y-1.5">
              <h1 className="text-2xl font-black text-white">点对点直连客厅电视</h1>
              <p className="text-sm text-slate-400 leading-relaxed">
                无需服务器，请输入电视「手机扫码当庄家」弹窗里的 6 位房间号与 4 位庄家口令，或直接用手机扫大屏二维码。
              </p>
            </div>

            {authError && (
              <div className="flex items-center gap-2 rounded-xl bg-red-950/70 border border-red-500/40 px-4 py-3 text-sm text-red-200">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{authError}</span>
              </div>
            )}

            <form onSubmit={handleManualJoin} className="space-y-4">
              <div>
                <label htmlFor="room-code" className="block text-xs font-medium text-slate-300 mb-1.5">
                  6 位房间号
                </label>
                <input
                  id="room-code"
                  type="text"
                  maxLength={6}
                  autoCapitalize="characters"
                  placeholder="例如 K7M9P2"
                  value={roomCodeInput}
                  onChange={(e) => setRoomCodeInput(e.target.value.toUpperCase())}
                  className="w-full h-13 rounded-xl bg-slate-950 border border-white/15 focus:border-amber-400 focus:outline-none px-4 font-display text-2xl font-bold tracking-[0.2em] text-white uppercase"
                />
              </div>

              <div>
                <label htmlFor="banker-pin" className="block text-xs font-medium text-slate-300 mb-1.5">
                  4 位庄家口令
                </label>
                <input
                  id="banker-pin"
                  type="tel"
                  inputMode="numeric"
                  maxLength={4}
                  placeholder="4 位数字"
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  className="w-full h-13 rounded-xl bg-slate-950 border border-white/15 focus:border-amber-400 focus:outline-none px-4 font-display text-2xl font-bold tracking-[0.25em] text-amber-300"
                />
              </div>

              <button
                type="submit"
                className="w-full h-13 rounded-xl bg-gradient-to-r from-amber-500 via-amber-400 to-yellow-500 text-slate-950 font-black text-base hover:brightness-110 active:scale-[0.98] transition-all cursor-pointer"
              >
                直连客厅大屏
              </button>
            </form>
          </div>
        </main>
      </div>
    );
  }

  // Compute readable phase status for the Banker's phone
  const phase = snapshot?.phase ?? 'SETUP';
  const remainingInRound = snapshot
    ? Math.max(0, snapshot.currentRoundTarget - snapshot.openedInCurrentRound)
    : 0;

  let statusHeadline = connStatus === 'connecting' ? '正在与客厅大屏建立直连...' : '等待大屏开局';
  let statusDetail =
    connStatus === 'connecting'
      ? 'P2P 点对点握手通常只需 1～2 秒'
      : '客厅电视正在配置奖金板，开局后此处将实时同步';

  if (connStatus === 'disconnected') {
    statusHeadline = '与电视大屏暂时断开';
    statusDetail = '可能是手机息屏或网络切换导致，点击右上角「重连」即可恢复';
  } else if (connStatus === 'connected') {
    if (phase === 'PICK_PLAYER_CASE') {
      statusHeadline = '挑战者正在挑选幸运箱';
      statusDetail = '选定底箱后即将进入第 1 轮开箱';
    } else if (phase === 'OPEN_CASES' || phase === 'REVEAL_CASE') {
      statusHeadline = `第 ${snapshot?.roundNumber ?? 1} 轮开箱中 · 还剩 ${remainingInRound} 箱`;
      statusDetail = '你可以提前构思并填入本轮报价，开完箱即可一键推送';
    } else if (phase === 'BANKER_CALLING' || phase === 'BANKER_INPUT') {
      statusHeadline = `轮到你报价！第 ${snapshot?.roundNumber ?? 1} 轮`;
      statusDetail = '电视正在响铃等待你的报价，点击下方按钮立即推送上屏';
    } else if (phase === 'OFFER_DECISION') {
      statusHeadline = `大屏已亮出报价 ${formatMoney(snapshot?.currentOffer ?? 0, currency)}`;
      statusDetail = '等待挑战者拍板 DEAL（成交）或 NO DEAL（拒绝）';
    } else if (phase === 'FINAL_TWO_SWAP') {
      statusHeadline = '终极二选一 · 坚守还是换箱';
      statusDetail = '场上仅剩最后 2 个箱子，挑战者正在做最终决定';
    } else if (phase === 'DEAL_PLAYOUT_CHOICE' || phase === 'PLAYOUT_OPENING' || phase === 'PLAYOUT_REVEAL') {
      statusHeadline = `已成交 ${formatMoney(snapshot?.dealWinAmount ?? 0, currency)}`;
      statusDetail = '大屏正在揭晓幸运箱或进行看戏演练';
    } else if (phase === 'PRELIM_RESULT') {
      statusHeadline = `初步结算 ${formatMoney(snapshot?.baseWinAmount ?? 0, currency)}`;
      statusDetail =
        snapshot?.envelopeEnabled && snapshot?.envelopeOffer === 'PENDING'
          ? '大屏正在等你决定：本局是否送出 21 号神秘信封'
          : snapshot?.envelopeOffer === 'SKIP'
            ? '你已选择本局不送信封，等待大屏进入最终结算'
            : '大屏正在邀请挑战者开启 21 号神秘信封';
    } else if (phase === 'ENVELOPE_PICK') {
      statusHeadline = '挑战者正在抽取 21 号信封';
      statusDetail = snapshot?.envelopeOutcome
        ? '结果已锁定，大屏正在播放揭晓动画'
        : '玩家点选卡牌前，你仍可修改信封预设';
    } else if (phase === 'GAME_OVER') {
      statusHeadline = `本局落幕 · 最终实得 ${formatMoney(snapshot?.finalWinAmount ?? 0, currency)}`;
      statusDetail = '大屏点击下一位挑战者后，手机将自动同步新一局';
    }
  }

  const stats = snapshot?.stats ?? { games: 0, total: 0, average: 0, max: 0 };
  const budgetRatio = budgetCap ? stats.total / budgetCap : 0;
  const isResultPhase = phase === 'PRELIM_RESULT' || phase === 'ENVELOPE_PICK' || phase === 'GAME_OVER';
  const envelopeEnabled = Boolean(snapshot?.envelopeEnabled);
  const envelopeLocked =
    Boolean(snapshot?.envelopeOutcome) ||
    Boolean(snapshot?.envelopeDeclined) ||
    Boolean(snapshot?.envelopeSkipped) ||
    phase === 'GAME_OVER';
  const envelopeOfferValue: EnvelopeOfferDecision = snapshot?.envelopeOffer ?? 'PENDING';
  const offerDecisionLocked =
    envelopeLocked ||
    phase === 'ENVELOPE_PICK' ||
    (phase === 'PRELIM_RESULT' && envelopeOfferValue !== 'PENDING');
  const baseWin = snapshot?.baseWinAmount ?? null;
  const totalWin = snapshot?.finalWinAmount ?? null;
  const redPacketBonus = snapshot?.redPacketBonus ?? 0;
  const canSendRedPacket =
    connStatus === 'connected' &&
    envelopeEnabled &&
    phase === 'GAME_OVER' &&
    totalWin !== null &&
    totalWin < RED_PACKET_TARGET &&
    redPacketBonus === 0 &&
    !controlPending.topup;
  const effectivePreset: EnvelopePreset = snapshot?.envelopePreset ?? 'AUTO';

  const renderFeedback = (fb?: Feedback) =>
    fb ? (
      <div
        className={`flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium ${
          fb.type === 'ok'
            ? 'bg-emerald-950/70 border border-emerald-400/40 text-emerald-200'
            : 'bg-red-950/70 border border-red-400/40 text-red-200'
        }`}
      >
        {fb.type === 'ok' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
        <span>{fb.text}</span>
      </div>
    ) : null;

  const boardSlots = snapshot?.boardSlots ?? [];
  const half = Math.ceil(boardSlots.length / 2);
  const leftBoard = boardSlots.slice(0, half);
  const rightBoard = boardSlots.slice(half);

  const OFFER_DECISIONS: { value: EnvelopeOfferDecision; label: string }[] = [
    { value: 'PENDING', label: '结算时再定' },
    { value: 'OFFER', label: '送出信封' },
    { value: 'SKIP', label: '本局不送' },
  ];

  /* ---------------- Reusable blocks ---------------- */

  const statusCard = (
    <div
      className={`rounded-2xl px-3.5 py-2.5 border transition-colors ${
        canSendOfferNow || awaitingOfferDecision
          ? 'bg-gradient-to-r from-red-950/90 via-[#1B1325] to-amber-950/80 border-amber-400/70 shadow-[0_0_30px_rgba(245,158,11,0.2)]'
          : 'bg-[#0D1526] border-white/10'
      }`}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div
            className={`text-[11px] font-semibold truncate ${
              canSendOfferNow || awaitingOfferDecision ? 'text-amber-300' : 'text-slate-400'
            }`}
          >
            {snapshot?.playerName ? `${snapshot.playerName} · ` : ''}
            {snapshot?.playerCaseNumber && !isResultPhase
              ? `幸运箱 #${snapshot.playerCaseNumber} · 场上余 ${remainingAmounts.length} 箱`
              : '庄家私密后台'}
          </div>
          <h1 className="text-lg font-black text-white leading-snug">{statusHeadline}</h1>
          <p className="text-[11px] text-slate-300 leading-snug">{statusDetail}</p>
        </div>
        {(canSendOfferNow || awaitingOfferDecision) && (
          <div className="w-9 h-9 rounded-full bg-red-600 flex items-center justify-center shrink-0">
            {awaitingOfferDecision ? <Mail className="w-4 h-4 text-white" /> : <PhoneCall className="w-4 h-4 text-white" />}
          </div>
        )}
      </div>
    </div>
  );

  const boardAndHistory = (
    <div className="space-y-3">
      {boardSlots.length > 0 ? (
        <div className="rounded-2xl bg-[#0D1526] border border-white/10 p-3 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-200">大屏实时奖金板</span>
            <span className="text-slate-400 tabular-nums">
              余 {remainingAmounts.length}/{boardSlots.length}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {[leftBoard, rightBoard].map((col, colIdx) => (
              <div key={colIdx} className="grid grid-cols-2 gap-1 content-start">
                {col.map((slot, idx) => (
                  <div
                    key={`${colIdx}-${idx}`}
                    className={`px-1 py-1 rounded text-center font-display text-xs font-bold tabular-nums ${
                      slot.eliminated
                        ? 'bg-slate-950/60 text-slate-600 line-through'
                        : colIdx === 0
                          ? 'bg-blue-600/80 text-white'
                          : 'bg-amber-500 text-slate-950'
                    }`}
                  >
                    {formatMoney(slot.amount, currency)}
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="rounded-2xl bg-[#0D1526] border border-white/10 p-6 text-center text-xs text-slate-400">
          开局后此处同步大屏奖金板
        </div>
      )}

      {snapshot && snapshot.offerHistory.length > 0 && (
        <div className="rounded-2xl bg-[#0D1526] border border-white/10 p-3 space-y-1.5">
          <div className="text-xs font-semibold text-slate-300">历史报价记录</div>
          <div className="grid grid-cols-2 gap-1.5">
            {snapshot.offerHistory.map((item) => (
              <div
                key={item.round}
                className="flex items-center justify-between gap-1 text-[11px] px-2.5 py-1.5 rounded-lg bg-slate-950/70"
              >
                <span className="text-slate-400">第{item.round}轮</span>
                <span className="font-display text-xs font-bold text-amber-300 tabular-nums">
                  {formatMoney(item.amount, currency)}
                </span>
                <span className={item.decision === 'DEAL' ? 'text-emerald-400 font-bold' : 'text-slate-500'}>
                  {item.decision === 'DEAL' ? '成交' : '拒'}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );

  const offerTab = (
    <div className="space-y-2.5">
      {remainingAmounts.length > 0 && !isResultPhase && (
        <div className="rounded-2xl bg-[#0D1526] border border-amber-400/25 p-3 space-y-2">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-semibold text-amber-300">私密数学参考（大屏不可见）</span>
            <span className="text-slate-400">
              第 {snapshot?.roundNumber ?? 1} 轮{suggestions.roundLabel ? ` · ${suggestions.roundLabel}` : ''}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-xl bg-slate-950/70 px-2.5 py-1.5">
              <div className="text-[10px] text-slate-400">当前剩余箱子数学期望</div>
              <div className="font-display text-lg font-bold text-white tabular-nums leading-tight">
                {formatMoney(Math.round(suggestions.ev), currency)}
              </div>
            </div>
            <div className="rounded-xl bg-slate-950/70 px-2.5 py-1.5">
              <div className="text-[10px] text-slate-400 truncate">
                建议区间
                {suggestions.factorLow !== undefined && suggestions.factorHigh !== undefined
                  ? `（${Math.round(suggestions.factorLow * 100)}%~${Math.round(suggestions.factorHigh * 100)}%）`
                  : ''}
              </div>
              <div className="font-display text-sm font-bold text-amber-200 tabular-nums leading-tight">
                {formatMoney(suggestions.conservative, currency)} ~ {formatMoney(suggestions.aggressive, currency)}
              </div>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {(
              [
                ['conservative', suggestions.factorLow !== undefined ? '区间下限' : '抠门试探', 'text-slate-400', 'bg-slate-900 border-white/10', 'text-slate-100'],
                ['fair', suggestions.factorLow !== undefined ? '建议中值' : '节目标准价', 'text-amber-300', 'bg-amber-500/15 border-amber-400/50', 'text-amber-200'],
                ['aggressive', suggestions.factorLow !== undefined ? '区间上限' : '大方诱惑', 'text-emerald-400', 'bg-slate-900 border-white/10', 'text-emerald-300'],
              ] as const
            ).map(([key, label, labelTone, boxTone, valueTone]) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setOfferText(String(suggestions[key]));
                  setSendFeedback(null);
                }}
                className={`min-h-[46px] px-2 py-1 rounded-xl border active:scale-[0.98] text-left cursor-pointer ${boxTone}`}
              >
                <div className={`text-[10px] ${labelTone}`}>{label}</div>
                <div className={`font-display text-base font-bold tabular-nums leading-tight ${valueTone}`}>
                  {formatMoney(suggestions[key], currency)}
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      <form
        id="mobile-banker-form"
        onSubmit={handleSendOffer}
        className="rounded-2xl bg-[#0D1526] border border-white/10 p-3 space-y-2.5"
      >
        <div className="relative flex items-center">
          {currency !== '分' && (
            <span className="absolute left-3.5 font-display text-2xl font-bold text-amber-400 select-none">
              {currency}
            </span>
          )}
          <input
            id="mobile-offer-input"
            type="number"
            inputMode="decimal"
            step="any"
            min="0"
            placeholder="输入本轮买断报价"
            aria-label="输入本轮买断报价"
            value={offerText}
            onChange={(e) => {
              setOfferText(e.target.value);
              setSendFeedback(null);
            }}
            className={`w-full h-14 rounded-xl bg-slate-950 border-2 border-amber-400/45 focus:border-amber-400 focus:outline-none font-display text-3xl font-bold text-white tabular-nums placeholder:text-base placeholder:font-sans placeholder:font-normal placeholder:text-slate-600 ${
              currency !== '分' ? 'pl-10 pr-3' : 'px-3'
            }`}
          />
          {currency === '分' && (
            <span className="absolute right-3.5 text-lg font-bold text-amber-400 select-none">分</span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {quickSteps.map((step) => (
            <button
              key={step}
              type="button"
              onClick={() => handleQuickAdd(step)}
              className="flex-1 min-h-[40px] rounded-xl bg-slate-900 border border-white/10 font-display text-sm font-semibold text-slate-200 active:bg-slate-800 tabular-nums cursor-pointer"
            >
              +{step.toLocaleString()}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setOfferText('')}
            aria-label="清空报价"
            className="min-h-[40px] px-3 rounded-xl bg-slate-950 border border-white/10 text-slate-400 flex items-center cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>

        <input
          id="mobile-note-input"
          type="text"
          maxLength={40}
          placeholder="庄家喊话（可选，显示在大屏）"
          aria-label="庄家喊话"
          value={noteText}
          onChange={(e) => setNoteText(e.target.value)}
          className="w-full h-10 rounded-xl bg-slate-950 border border-white/15 focus:border-amber-400/60 focus:outline-none px-3 text-sm text-white placeholder:text-slate-600"
        />
        <div className="flex gap-1.5 overflow-x-auto -mx-1 px-1 pb-0.5 [scrollbar-width:none]">
          {BANKER_QUICK_NOTES.map((line) => (
            <button
              key={line}
              type="button"
              onClick={() => setNoteText(line)}
              className="shrink-0 min-h-[32px] px-2.5 rounded-lg bg-slate-900 border border-white/10 text-[11px] text-slate-300 active:border-amber-400/50 cursor-pointer whitespace-nowrap"
            >
              {line}
            </button>
          ))}
        </div>

        {renderFeedback(sendFeedback ?? undefined)}
      </form>
    </div>
  );

  const welfareTab = !envelopeEnabled ? (
    <div className="rounded-2xl bg-[#0D1526] border border-white/10 p-5 text-center text-xs text-slate-400">
      {phase === 'SETUP'
        ? '开局后可在此控制 21 号信封与吉利红包'
        : '当前赛制未开启福利局（仅 20 箱「欢聚万元版」支持信封与红包）'}
    </div>
  ) : (
    <div className="space-y-2.5">
      {/* 1) Whether to offer the envelope */}
      <div
        className={`rounded-2xl border p-3 space-y-2 ${
          awaitingOfferDecision ? 'bg-amber-500/10 border-amber-400/70' : 'bg-[#0D1526] border-amber-400/30'
        }`}
      >
        <div className="flex items-center justify-between text-[11px]">
          <span className="font-semibold text-amber-300 flex items-center gap-1.5">
            <Mail className="w-4 h-4" />
            本局是否送出 21 号信封
          </span>
          {controlPending.offer && <Loader2 className="w-4 h-4 animate-spin text-amber-300" />}
        </div>
        {awaitingOfferDecision ? (
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={Boolean(controlPending.offer) || connStatus !== 'connected'}
              onClick={() => handleEnvelopeOffer('OFFER')}
              className="min-h-[52px] rounded-xl bg-gradient-to-r from-amber-500 via-amber-400 to-yellow-500 text-slate-950 font-black text-base active:scale-[0.98] cursor-pointer disabled:opacity-60"
            >
              送出信封
            </button>
            <button
              type="button"
              disabled={Boolean(controlPending.offer) || connStatus !== 'connected'}
              onClick={() => handleEnvelopeOffer('SKIP')}
              className="min-h-[52px] rounded-xl bg-slate-800 border border-white/15 text-white font-bold text-base active:scale-[0.98] cursor-pointer disabled:opacity-60"
            >
              本局不送
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-950/70">
            {OFFER_DECISIONS.map((opt) => {
              const selected = envelopeOfferValue === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  disabled={offerDecisionLocked || Boolean(controlPending.offer) || connStatus !== 'connected'}
                  onClick={() => handleEnvelopeOffer(opt.value)}
                  className={`min-h-[38px] rounded-lg text-xs font-bold transition-colors cursor-pointer disabled:cursor-not-allowed ${
                    selected ? 'bg-amber-500 text-slate-950' : 'text-slate-300 disabled:text-slate-600'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        )}
        <p className="text-[10px] text-slate-500 leading-snug">
          {snapshot?.envelopeSkipped
            ? '本局未送信封'
            : offerDecisionLocked
              ? '大屏已公布本局安排'
              : '「结算时再定」：出结果后大屏会等你现场决定；也可提前选好'}
        </p>
        {renderFeedback(controlFeedback.offer)}
      </div>

      {/* 2) Envelope outcome preset */}
      {!snapshot?.envelopeSkipped && envelopeOfferValue !== 'SKIP' && (
        <div className="rounded-2xl bg-[#0D1526] border border-amber-400/30 p-3 space-y-2">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-semibold text-amber-300">信封结果预设（大屏不可见）</span>
            {controlPending.envelope && <Loader2 className="w-4 h-4 animate-spin text-amber-300" />}
          </div>
          {envelopeLocked ? (
            <p className="text-xs text-slate-300">
              {snapshot?.envelopeOutcome && baseWin !== null
                ? `本局信封已揭晓：${describeEnvelopeOutcome(baseWin, snapshot.envelopeOutcome, currency)}${snapshot.envelopeOutcome.forced ? '（按你的指定）' : '（自动）'}`
                : snapshot?.envelopeDeclined
                  ? '挑战者选择见好就收，本局信封未开启'
                  : '本局信封环节已结束'}
            </p>
          ) : (
            <>
              <div className="grid grid-cols-3 gap-1.5">
                {PRESET_OPTIONS.map((opt) => {
                  const selected = effectivePreset === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      disabled={connStatus !== 'connected' || Boolean(controlPending.envelope)}
                      onClick={() => handleSetEnvelopePreset(opt.value)}
                      className={`min-h-[44px] px-1.5 py-1 rounded-xl border text-center transition-colors cursor-pointer disabled:cursor-not-allowed ${
                        selected ? 'bg-amber-500/20 border-amber-400 text-white' : 'bg-slate-900 border-white/10 text-slate-300'
                      }`}
                    >
                      <div className="text-xs font-bold leading-tight flex items-center justify-center gap-1">
                        {selected && <CheckCircle2 className="w-3.5 h-3.5 text-amber-300 shrink-0" />}
                        <span>{opt.label}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
              <p className="text-[10px] text-slate-500 leading-snug">
                {baseWin !== null
                  ? `初步结算 ${formatMoney(baseWin, currency)}，自动模式将出：${
                      baseWin < ENVELOPE_AUTO_FLOOR_THRESHOLD ? '保底卡（补齐至 5,500）' : '随机加码（不含保底卡）'
                    }`
                  : `自动：奖金 < ${ENVELOPE_AUTO_FLOOR_THRESHOLD.toLocaleString()} 必出保底，否则随机加码。指定后玩家抽中的那张必是该结果。`}
              </p>
            </>
          )}
          {renderFeedback(controlFeedback.envelope)}
        </div>
      )}

      {/* 3) Settlement & red packet */}
      {isResultPhase && (
        <div className="rounded-2xl bg-[#0D1526] border border-rose-400/35 p-3 space-y-2">
          <div className="text-[11px] font-semibold text-rose-300 flex items-center gap-1.5">
            <Gift className="w-4 h-4" />
            结算控制区（大屏不可见）
          </div>
          <div className="grid grid-cols-3 gap-1.5 text-center">
            <div className="rounded-lg bg-slate-950/70 py-1.5">
              <div className="text-[10px] text-slate-400">初步结算</div>
              <div className="font-display text-sm font-bold text-white tabular-nums">
                {baseWin !== null ? formatMoney(baseWin, currency) : '—'}
              </div>
            </div>
            <div className="rounded-lg bg-slate-950/70 py-1.5">
              <div className="text-[10px] text-slate-400">信封 / 红包</div>
              <div className="font-display text-sm font-bold text-amber-300 tabular-nums">
                {snapshot?.envelopeOutcome && baseWin !== null
                  ? describeEnvelopeOutcome(baseWin, snapshot.envelopeOutcome, currency)
                  : snapshot?.envelopeDeclined
                    ? '已放弃'
                    : snapshot?.envelopeSkipped
                      ? '未送'
                      : '待定'}
                {redPacketBonus > 0 ? ` +红包` : ''}
              </div>
            </div>
            <div className="rounded-lg bg-amber-500/10 py-1.5">
              <div className="text-[10px] text-amber-200">当前实得</div>
              <div className="font-display text-base font-bold text-amber-300 tabular-nums">
                {totalWin !== null ? formatMoney(totalWin, currency) : '—'}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={handleRedPacket}
            disabled={!canSendRedPacket}
            className={`w-full min-h-[48px] rounded-xl font-black text-sm flex items-center justify-center gap-2 transition-all ${
              canSendRedPacket
                ? 'bg-gradient-to-r from-rose-600 via-red-500 to-rose-600 text-yellow-100 shadow-[0_8px_24px_rgba(244,63,94,0.35)] active:scale-[0.98] cursor-pointer'
                : 'bg-slate-800/90 text-slate-500 border border-white/10 cursor-not-allowed'
            }`}
          >
            {controlPending.topup ? <Loader2 className="w-5 h-5 animate-spin" /> : <Gift className="w-5 h-5" />}
            <span>加发吉利红包（补齐至 {formatMoney(RED_PACKET_TARGET, currency)}）</span>
          </button>
          {!controlFeedback.topup && !canSendRedPacket && (
            <p className="text-[10px] text-slate-500">
              {redPacketBonus > 0
                ? '本局红包已发放'
                : phase !== 'GAME_OVER'
                  ? '大屏进入最终结算页后可用'
                  : totalWin !== null && totalWin >= RED_PACKET_TARGET
                    ? `当前实得已不低于 ${formatMoney(RED_PACKET_TARGET, currency)}，无需补齐`
                    : '等待与大屏连接'}
            </p>
          )}
          {renderFeedback(controlFeedback.topup)}
        </div>
      )}
    </div>
  );

  const tabs: { key: 'offer' | 'welfare' | 'board'; label: string; mobileOnly?: boolean; alert?: boolean }[] = [
    { key: 'offer', label: '报价', alert: canSendOfferNow && activeTab !== 'offer' },
    { key: 'welfare', label: '福利控盘', alert: awaitingOfferDecision && activeTab !== 'welfare' },
    { key: 'board', label: '奖金板', mobileOnly: true },
  ];
  // On tablets the board always sits in the right column
  const leftTab = activeTab === 'board' ? 'board' : activeTab;

  return (
    <div className={`min-h-[100dvh] w-full bg-[#070B14] text-slate-100 ${activeTab === 'offer' ? 'pb-24' : 'pb-6'}`}>
      {/* Sticky top: room + payout tracker + tabs */}
      <div className="sticky top-0 z-30 bg-[#070B14]/95 backdrop-blur-md border-b border-white/10">
        <header className="h-12 px-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            {connStatus === 'connected' ? (
              <Wifi className="w-4 h-4 text-emerald-400 shrink-0" />
            ) : (
              <WifiOff className="w-4 h-4 text-amber-400 shrink-0" />
            )}
            <span className="font-display text-sm font-bold tracking-wider text-white tabular-nums truncate">
              房间 {activeRoom.code}
            </span>
            <span className="text-[11px] text-slate-400 truncate">
              {connStatus === 'connected' ? '· 已直连' : connStatus === 'connecting' ? '· 连接中' : '· 已断开'}
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {connStatus === 'disconnected' && (
              <button
                type="button"
                onClick={() => setReconnectNonce((n) => n + 1)}
                className="h-9 px-3 rounded-lg bg-amber-500 text-slate-950 font-bold text-xs flex items-center gap-1 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>重连</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setActiveRoom(null);
                setSnapshot(null);
              }}
              className="h-9 px-2.5 rounded-lg bg-slate-900 border border-white/10 text-xs text-slate-300 flex items-center gap-1 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>断开</span>
            </button>
          </div>
        </header>

        {/* Private payout tracker */}
        <div className="px-3 pb-1.5 max-w-5xl mx-auto">
          <div className="grid grid-cols-4 gap-1 text-center">
            {[
              ['已完成', `${stats.games} 局`, 'text-white'],
              ['累计发放', formatMoney(stats.total, currency), 'text-amber-300'],
              ['人均', formatMoney(Math.round(stats.average), currency), 'text-white'],
              ['最高单人', formatMoney(stats.max, currency), 'text-white'],
            ].map(([label, value, tone]) => (
              <div key={label} className="min-w-0">
                <div className="text-[10px] text-slate-500">{label}</div>
                <div className={`font-display text-[13px] font-bold tabular-nums truncate ${tone}`}>{value}</div>
              </div>
            ))}
          </div>
          <div className="mt-1 flex items-center gap-2 text-[10px]">
            <Wallet className="w-3 h-3 text-slate-500 shrink-0" />
            {editingBudget ? (
              <>
                <input
                  type="number"
                  inputMode="decimal"
                  min="0"
                  autoFocus
                  value={budgetText}
                  placeholder="例如 80000，留空取消"
                  onChange={(e) => setBudgetText(e.target.value)}
                  className="flex-1 h-7 rounded-md bg-slate-950 border border-white/15 focus:border-amber-400/60 focus:outline-none px-2 text-xs text-white tabular-nums"
                />
                <button type="button" onClick={handleSaveBudget} className="h-7 px-2.5 rounded-md bg-amber-500 text-slate-950 font-bold cursor-pointer">
                  保存
                </button>
                <button type="button" onClick={() => setEditingBudget(false)} className="h-7 px-1.5 text-slate-400 cursor-pointer">
                  取消
                </button>
              </>
            ) : budgetCap ? (
              <>
                <div className="flex-1 h-1.5 rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      budgetRatio >= 1 ? 'bg-red-500' : budgetRatio >= 0.8 ? 'bg-orange-400' : 'bg-emerald-400'
                    }`}
                    style={{ width: `${Math.min(100, budgetRatio * 100)}%` }}
                  />
                </div>
                <span
                  className={`tabular-nums whitespace-nowrap ${
                    budgetRatio >= 1 ? 'text-red-300 font-bold' : budgetRatio >= 0.8 ? 'text-orange-300 font-bold' : 'text-slate-400'
                  }`}
                >
                  预算 {formatMoney(budgetCap, currency)} · {Math.round(budgetRatio * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setBudgetText(String(budgetCap));
                    setEditingBudget(true);
                  }}
                  className="text-amber-300 cursor-pointer whitespace-nowrap"
                >
                  修改
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setBudgetText('');
                  setEditingBudget(true);
                }}
                className="text-slate-400 underline underline-offset-2 cursor-pointer"
              >
                设置总预算上限（超 80% 变色提醒）
              </button>
            )}
          </div>
        </div>

        {/* Tabs */}
        <div className="px-3 pb-2 max-w-5xl mx-auto">
          <div className="grid grid-cols-3 md:grid-cols-2 gap-1 p-1 rounded-xl bg-slate-900/90 border border-white/10" role="tablist">
            {tabs.map((tab) => (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={activeTab === tab.key}
                onClick={() => setActiveTab(tab.key)}
                className={`relative h-9 rounded-lg text-sm font-bold transition-colors cursor-pointer ${
                  tab.mobileOnly ? 'md:hidden' : ''
                } ${activeTab === tab.key ? 'bg-amber-500 text-slate-950' : 'text-slate-300'}`}
              >
                {tab.label}
                {tab.alert && (
                  <span className="absolute top-1.5 right-2 w-2 h-2 rounded-full bg-red-500 animate-pulse" />
                )}
              </button>
            ))}
          </div>
        </div>
      </div>

      <main className="w-full max-w-5xl mx-auto px-3 pt-2.5 grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className={`space-y-2.5 ${leftTab === 'board' ? 'md:hidden' : ''}`}>
          {leftTab !== 'board' && statusCard}
          {leftTab === 'offer' && offerTab}
          {leftTab === 'welfare' && welfareTab}
          {leftTab === 'board' && boardAndHistory}
        </div>
        {/* Tablet: board pinned on the right; also shown when 'board' tab picked on a tablet */}
        <div className="hidden md:block space-y-2.5">
          {leftTab === 'board' && statusCard}
          {boardAndHistory}
        </div>
      </main>

      {/* Thumb-zone send CTA (offer tab only) */}
      {activeTab === 'offer' && (
        <div className="fixed bottom-0 inset-x-0 z-30 px-3 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] bg-gradient-to-t from-[#070B14] via-[#070B14]/95 to-transparent">
          <div className="max-w-5xl mx-auto">
            <button
              type="submit"
              form="mobile-banker-form"
              disabled={!canSendOfferNow || sendingOffer}
              className={`w-full h-13 rounded-xl font-black text-base flex items-center justify-center gap-2 transition-all cursor-pointer ${
                canSendOfferNow
                  ? 'bg-gradient-to-r from-amber-500 via-amber-400 to-yellow-500 text-slate-950 shadow-[0_8px_28px_rgba(245,158,11,0.35)] active:scale-[0.98]'
                  : 'bg-slate-800/90 text-slate-400 border border-white/10 cursor-not-allowed'
              }`}
            >
              <Send className="w-5 h-5" />
              <span>
                {sendingOffer
                  ? '正在直连推送至电视...'
                  : connStatus !== 'connected'
                    ? '等待与电视大屏连接...'
                    : canSendOfferNow
                      ? '立即推送报价到电视大屏'
                      : phase === 'OPEN_CASES' || phase === 'REVEAL_CASE'
                        ? `等待本轮开箱结束（还剩 ${remainingInRound} 箱）`
                        : '等待下一轮报价环节'}
              </span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
