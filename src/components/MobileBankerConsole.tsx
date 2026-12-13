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
} from 'lucide-react';
import { BANKER_QUICK_NOTES, formatMoney, getSuggestedOffer } from '../data/presets';
import {
  PEER_ID_PREFIX,
  WEBRTC_ICE_CONFIG,
  type PhoneToTvMessage,
  type RoomGameSnapshot,
  type TvToPhoneMessage,
} from '../types/realtime';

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
        snapshot?.totalRounds ?? 6
      ),
    [remainingAmounts, snapshot?.roundNumber, snapshot?.totalRounds]
  );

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
    } else if (phase === 'GAME_OVER') {
      statusHeadline = `本局落幕 · 最终赢得 ${formatMoney(snapshot?.finalWinAmount ?? 0, currency)}`;
      statusDetail = '大屏点击再来一局后，手机将自动同步新一局';
    }
  }

  const boardSlots = snapshot?.boardSlots ?? [];
  const half = Math.ceil(boardSlots.length / 2);
  const leftBoard = boardSlots.slice(0, half);
  const rightBoard = boardSlots.slice(half);

  return (
    <div className="min-h-screen w-full bg-[#070B14] text-slate-100 pb-28">
      {/* Compact Sticky Top Bar (<15% height) */}
      <header className="sticky top-0 z-30 h-14 px-4 bg-[#070B14]/92 backdrop-blur-md border-b border-white/10 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          {connStatus === 'connected' ? (
            <Wifi className="w-4 h-4 text-emerald-400 shrink-0" />
          ) : (
            <WifiOff className="w-4 h-4 text-amber-400 shrink-0" />
          )}
          <span className="font-display text-base font-bold tracking-wider text-white tabular-nums truncate">
            房间 {activeRoom.code}
          </span>
          <span className="text-xs text-slate-400 truncate">
            {connStatus === 'connected'
              ? '· P2P 已直连'
              : connStatus === 'connecting'
                ? '· 连接中'
                : '· 已断开'}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {connStatus === 'disconnected' && (
            <button
              type="button"
              onClick={() => setReconnectNonce((n) => n + 1)}
              className="min-h-[40px] px-3 rounded-lg bg-amber-500 text-slate-950 font-bold text-xs flex items-center gap-1 cursor-pointer"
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
            className="min-h-[40px] px-3 rounded-lg bg-slate-900 border border-white/10 text-xs text-slate-300 flex items-center gap-1.5 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>断开</span>
          </button>
        </div>
      </header>

      {/* Responsive Container: Mobile 1-col, Desktop 2-col */}
      <main className="w-full max-w-5xl mx-auto px-4 pt-4 grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left/Primary Column: Status + Offer Composer */}
        <div className="lg:col-span-7 space-y-4">
          {/* Live Status Card */}
          <div
            className={`rounded-2xl p-4 border transition-colors ${
              canSendOfferNow
                ? 'bg-gradient-to-r from-red-950/90 via-[#1B1325] to-amber-950/80 border-amber-400/70 shadow-[0_0_30px_rgba(245,158,11,0.2)]'
                : 'bg-[#0D1526] border-white/10'
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div
                  className={`text-xs font-semibold mb-1 ${
                    canSendOfferNow ? 'text-amber-300' : 'text-slate-400'
                  }`}
                >
                  {snapshot?.playerCaseNumber
                    ? `挑战者幸运箱 #${snapshot.playerCaseNumber} · 场上余 ${remainingAmounts.length} 箱`
                    : '庄家私密后台（无服务器 P2P 直连）'}
                </div>
                <h1 className="text-xl font-black text-white leading-snug">{statusHeadline}</h1>
                <p className="text-xs text-slate-300 mt-1">{statusDetail}</p>
              </div>
              {canSendOfferNow && (
                <div className="w-10 h-10 rounded-full bg-red-600 flex items-center justify-center shrink-0">
                  <PhoneCall className="w-5 h-5 text-white" />
                </div>
              )}
            </div>
          </div>

          {/* Private Banker Math Assistant (Phone Exclusive!) */}
          {remainingAmounts.length > 0 && (
            <div className="rounded-2xl bg-[#0D1526] border border-amber-400/25 p-4 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-amber-300">庄家私密数学参考（大屏不可见）</span>
                <span className="text-slate-400 tabular-nums">
                  均值 <strong className="text-white font-display text-sm">{formatMoney(Math.round(suggestions.ev), currency)}</strong>
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setOfferText(String(suggestions.conservative));
                    setSendFeedback(null);
                  }}
                  className="min-h-[56px] px-2.5 py-2 rounded-xl bg-slate-900 border border-white/10 active:scale-[0.98] text-left cursor-pointer"
                >
                  <div className="text-[11px] text-slate-400">抠门试探</div>
                  <div className="font-display text-lg font-bold text-slate-100 tabular-nums">
                    {formatMoney(suggestions.conservative, currency)}
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOfferText(String(suggestions.fair));
                    setSendFeedback(null);
                  }}
                  className="min-h-[56px] px-2.5 py-2 rounded-xl bg-amber-500/15 border border-amber-400/50 active:scale-[0.98] text-left cursor-pointer"
                >
                  <div className="text-[11px] text-amber-300">节目标准价</div>
                  <div className="font-display text-lg font-bold text-amber-200 tabular-nums">
                    {formatMoney(suggestions.fair, currency)}
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOfferText(String(suggestions.aggressive));
                    setSendFeedback(null);
                  }}
                  className="min-h-[56px] px-2.5 py-2 rounded-xl bg-slate-900 border border-white/10 active:scale-[0.98] text-left cursor-pointer"
                >
                  <div className="text-[11px] text-emerald-400">大方诱惑</div>
                  <div className="font-display text-lg font-bold text-emerald-300 tabular-nums">
                    {formatMoney(suggestions.aggressive, currency)}
                  </div>
                </button>
              </div>
            </div>
          )}

          {/* Offer Input Form */}
          <form id="mobile-banker-form" onSubmit={handleSendOffer} className="rounded-2xl bg-[#0D1526] border border-white/10 p-4 space-y-4">
            <div>
              <label htmlFor="mobile-offer-input" className="block text-xs text-slate-400 mb-2">
                输入本轮买断报价
              </label>
              <div className="relative flex items-center">
                {currency !== '分' && (
                  <span className="absolute left-4 font-display text-3xl font-bold text-amber-400 select-none">
                    {currency}
                  </span>
                )}
                <input
                  id="mobile-offer-input"
                  type="number"
                  inputMode="decimal"
                  step="any"
                  min="0"
                  placeholder="0"
                  value={offerText}
                  onChange={(e) => {
                    setOfferText(e.target.value);
                    setSendFeedback(null);
                  }}
                  className={`w-full h-16 rounded-xl bg-slate-950 border-2 border-amber-400/45 focus:border-amber-400 focus:outline-none font-display text-4xl font-bold text-white tabular-nums ${
                    currency !== '分' ? 'pl-12 pr-4' : 'px-4'
                  }`}
                />
                {currency === '分' && (
                  <span className="absolute right-4 text-lg font-bold text-amber-400 select-none">
                    分
                  </span>
                )}
              </div>
            </div>

            {/* Quick Add Row */}
            <div className="flex flex-wrap items-center gap-2">
              {quickSteps.map((step) => (
                <button
                  key={step}
                  type="button"
                  onClick={() => handleQuickAdd(step)}
                  className="min-h-[44px] px-3.5 rounded-xl bg-slate-900 border border-white/10 font-display text-sm font-semibold text-slate-200 active:bg-slate-800 tabular-nums cursor-pointer"
                >
                  +{step.toLocaleString()}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setOfferText('')}
                className="ml-auto min-h-[44px] px-3.5 rounded-xl bg-slate-950 border border-white/10 text-xs text-slate-400 flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>清空</span>
              </button>
            </div>

            {/* Optional Banker Note */}
            <div className="space-y-2">
              <label htmlFor="mobile-note-input" className="block text-xs text-slate-400">
                附带一句庄家喊话（可选，将显示在大屏）
              </label>
              <input
                id="mobile-note-input"
                type="text"
                maxLength={40}
                placeholder="例如：见好就收，落袋为安！"
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                className="w-full h-11 rounded-xl bg-slate-950 border border-white/15 focus:border-amber-400/60 focus:outline-none px-3.5 text-sm text-white placeholder:text-slate-600"
              />
              <div className="flex flex-wrap gap-1.5">
                {BANKER_QUICK_NOTES.slice(0, 4).map((line) => (
                  <button
                    key={line}
                    type="button"
                    onClick={() => setNoteText(line)}
                    className="min-h-[36px] px-2.5 py-1 rounded-lg bg-slate-900 border border-white/10 text-xs text-slate-300 active:border-amber-400/50 cursor-pointer"
                  >
                    {line}
                  </button>
                ))}
              </div>
            </div>

            {sendFeedback && (
              <div
                className={`flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-xs font-medium ${
                  sendFeedback.type === 'ok'
                    ? 'bg-emerald-950/70 border border-emerald-400/40 text-emerald-200'
                    : 'bg-red-950/70 border border-red-400/40 text-red-200'
                }`}
              >
                {sendFeedback.type === 'ok' ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0" />
                )}
                <span>{sendFeedback.text}</span>
              </div>
            )}
          </form>
        </div>

        {/* Right/Secondary Column: Live Synced Money Board & Offer History */}
        <div className="lg:col-span-5 space-y-4">
          {boardSlots.length > 0 && (
            <div className="rounded-2xl bg-[#0D1526] border border-white/10 p-4 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-200">大屏实时奖金板</span>
                <span className="text-slate-400 tabular-nums">
                  余 {remainingAmounts.length}/{boardSlots.length}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  {leftBoard.map((slot, idx) => (
                    <div
                      key={`ml-${idx}`}
                      className={`px-2.5 py-1 rounded text-center font-display text-sm font-bold tabular-nums ${
                        slot.eliminated
                          ? 'bg-slate-950/60 text-slate-600 line-through'
                          : 'bg-blue-600/80 text-white'
                      }`}
                    >
                      {formatMoney(slot.amount, currency)}
                    </div>
                  ))}
                </div>
                <div className="space-y-1">
                  {rightBoard.map((slot, idx) => (
                    <div
                      key={`mr-${idx}`}
                      className={`px-2.5 py-1 rounded text-center font-display text-sm font-bold tabular-nums ${
                        slot.eliminated
                          ? 'bg-slate-950/60 text-slate-600 line-through'
                          : 'bg-amber-500 text-slate-950'
                      }`}
                    >
                      {formatMoney(slot.amount, currency)}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {snapshot && snapshot.offerHistory.length > 0 && (
            <div className="rounded-2xl bg-[#0D1526] border border-white/10 p-4 space-y-2">
              <div className="text-xs font-semibold text-slate-300">历史报价记录</div>
              <div className="space-y-1.5">
                {snapshot.offerHistory.map((item) => (
                  <div
                    key={item.round}
                    className="flex items-center justify-between text-xs px-3 py-2 rounded-lg bg-slate-950/70"
                  >
                    <span className="text-slate-400">第 {item.round} 轮</span>
                    <span className="font-display text-sm font-bold text-amber-300 tabular-nums">
                      {formatMoney(item.amount, currency)}
                    </span>
                    <span className={item.decision === 'DEAL' ? 'text-emerald-400 font-bold' : 'text-slate-400'}>
                      {item.decision === 'DEAL' ? '已成交' : '被拒绝'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Thumb-Zone Sticky Bottom Send CTA */}
      <div className="fixed bottom-0 inset-x-0 z-30 p-3.5 bg-gradient-to-t from-[#070B14] via-[#070B14]/95 to-transparent">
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
    </div>
  );
};
