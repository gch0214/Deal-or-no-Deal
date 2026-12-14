import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Peer, { type DataConnection } from 'peerjs';
import { isEnvelopePreset } from '../data/envelope';
import {
  type BankerControlCommand,
  type BankerControlResult,
  PEER_ID_PREFIX,
  WEBRTC_ICE_CONFIG,
  type PhoneToTvMessage,
  type RemoteBankerOffer,
  type RoomCredentials,
  type RoomGameSnapshot,
  type TvToPhoneMessage,
} from '../types/realtime';

const ROOM_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function randomInt(maxExclusive: number): number {
  const arr = new Uint32Array(1);
  crypto.getRandomValues(arr);
  return arr[0] % maxExclusive;
}

function createLocalCredentials(): RoomCredentials {
  let roomCode = '';
  for (let i = 0; i < 6; i++) {
    roomCode += ROOM_ALPHABET[randomInt(ROOM_ALPHABET.length)];
  }
  const bankerPin = String(1000 + randomInt(9000));
  return { roomCode, bankerPin };
}

interface UseTvRoomOptions {
  enabled: boolean;
  onRemoteOffer: (offer: RemoteBankerOffer) => void;
  /** 手机庄家的隐蔽控盘指令（信封预设 / 红包加码），同步返回是否生效 */
  onRemoteControl: (command: BankerControlCommand) => BankerControlResult;
}

export function useTvRoom({ enabled, onRemoteOffer, onRemoteControl }: UseTvRoomOptions) {
  const [room, setRoom] = useState<RoomCredentials | null>(() =>
    enabled ? createLocalCredentials() : null
  );
  const [bankerCount, setBankerCount] = useState(0);
  const [peerReady, setPeerReady] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const peerRef = useRef<Peer | null>(null);
  const authedConnsRef = useRef<Set<DataConnection>>(new Set());
  const latestSnapshotRef = useRef<RoomGameSnapshot | null>(null);
  const processedOfferIdsRef = useRef<Set<string>>(new Set());
  const onRemoteOfferRef = useRef(onRemoteOffer);
  onRemoteOfferRef.current = onRemoteOffer;
  const onRemoteControlRef = useRef(onRemoteControl);
  onRemoteControlRef.current = onRemoteControl;

  const regenerateRoom = useCallback(() => {
    setIsCreating(true);
    setError(null);
    setBankerCount(0);
    setRoom(createLocalCredentials());
  }, []);

  // Ensure credentials exist when enabled
  useEffect(() => {
    if (enabled && !room) {
      setRoom(createLocalCredentials());
    }
  }, [enabled, room]);

  // Open serverless WebRTC PeerJS listener for this TV room
  useEffect(() => {
    if (!enabled || !room) return;

    let cancelled = false;
    setIsCreating(true);
    setPeerReady(false);
    setError(null);
    authedConnsRef.current.clear();
    setBankerCount(0);

    const peerId = `${PEER_ID_PREFIX}${room.roomCode}`;
    const peer = new Peer(peerId, {
      config: WEBRTC_ICE_CONFIG,
      debug: 0,
    });
    peerRef.current = peer;

    const sendToConn = (conn: DataConnection, msg: TvToPhoneMessage) => {
      if (conn.open) {
        conn.send(msg);
      }
    };

    const syncBankerCount = () => {
      if (!cancelled) {
        setBankerCount(authedConnsRef.current.size);
      }
    };

    peer.on('open', () => {
      if (cancelled) return;
      setPeerReady(true);
      setIsCreating(false);
      setError(null);
    });

    peer.on('connection', (conn) => {
      if (cancelled) {
        conn.close();
        return;
      }

      let isAuthed = false;

      // Require PIN authentication within 10s
      const authTimeout = window.setTimeout(() => {
        if (!isAuthed) {
          sendToConn(conn, { type: 'error', message: '验证超时，请重新扫码连接' });
          conn.close();
        }
      }, 10000);

      conn.on('data', (raw) => {
        if (!raw || typeof raw !== 'object') return;
        const msg = raw as Partial<PhoneToTvMessage>;

        if (msg.type === 'auth') {
          const pin = typeof msg.pin === 'string' ? msg.pin.trim() : '';
          if (pin !== room.bankerPin) {
            sendToConn(conn, {
              type: 'error',
              message: '4 位庄家口令不正确，请核对电视大屏',
            });
            window.setTimeout(() => conn.close(), 120);
            return;
          }
          window.clearTimeout(authTimeout);
          isAuthed = true;
          authedConnsRef.current.add(conn);
          syncBankerCount();

          sendToConn(conn, {
            type: 'joined',
            roomCode: room.roomCode,
            snapshot: latestSnapshotRef.current,
          });
          return;
        }

        if (!isAuthed) {
          sendToConn(conn, { type: 'error', message: '未验证口令' });
          conn.close();
          return;
        }

        if (msg.type === 'ping') {
          sendToConn(conn, { type: 'pong' });
          return;
        }

        if (
          msg.type === 'banker:envelope' ||
          msg.type === 'banker:topup' ||
          msg.type === 'banker:envelope-offer'
        ) {
          const kind =
            msg.type === 'banker:envelope'
              ? 'envelope'
              : msg.type === 'banker:topup'
                ? 'topup'
                : 'offer';
          const controlId = typeof msg.id === 'string' && msg.id ? msg.id : String(Date.now());
          let command: BankerControlCommand;
          if (msg.type === 'banker:envelope') {
            if (!isEnvelopePreset(msg.preset)) {
              sendToConn(conn, {
                type: 'control:ack',
                id: controlId,
                kind,
                ok: false,
                message: '无效的信封预设',
              });
              return;
            }
            command = { kind: 'envelope', preset: msg.preset };
          } else if (msg.type === 'banker:envelope-offer') {
            const decision = msg.decision;
            if (decision !== 'PENDING' && decision !== 'OFFER' && decision !== 'SKIP') {
              sendToConn(conn, {
                type: 'control:ack',
                id: controlId,
                kind,
                ok: false,
                message: '无效的信封发放指令',
              });
              return;
            }
            command = { kind: 'offer', decision };
          } else {
            command = { kind: 'topup' };
          }
          let result: BankerControlResult;
          try {
            result = onRemoteControlRef.current(command);
          } catch {
            result = { ok: false, message: '大屏处理指令失败，请重试' };
          }
          sendToConn(conn, { type: 'control:ack', id: controlId, kind, ...result });
          return;
        }

        if (msg.type === 'banker:offer') {
          const offerId = typeof msg.id === 'string' && msg.id ? msg.id : String(Date.now());
          const amount = typeof msg.amount === 'number' ? msg.amount : Number(msg.amount);
          const note = typeof msg.note === 'string' ? msg.note.trim().slice(0, 40) : '';
          const roundNumber =
            typeof msg.roundNumber === 'number' && Number.isInteger(msg.roundNumber)
              ? msg.roundNumber
              : latestSnapshotRef.current?.roundNumber ?? 1;

          if (!Number.isFinite(amount) || amount < 0 || amount > 1_000_000_000) {
            sendToConn(conn, {
              type: 'offer:ack',
              id: offerId,
              ok: false,
              message: '报价金额无效，请输入 0 到 10 亿之间的数字',
            });
            return;
          }

          const currentPhase = latestSnapshotRef.current?.phase;
          if (currentPhase && currentPhase !== 'BANKER_CALLING' && currentPhase !== 'BANKER_INPUT') {
            sendToConn(conn, {
              type: 'offer:ack',
              id: offerId,
              ok: false,
              message: '当前大屏不在庄家报价环节，请等待本轮开箱结束',
            });
            return;
          }

          if (processedOfferIdsRef.current.has(offerId)) {
            sendToConn(conn, { type: 'offer:ack', id: offerId, ok: true });
            return;
          }
          processedOfferIdsRef.current.add(offerId);

          const roundedAmount = Math.round(amount * 100) / 100;
          sendToConn(conn, { type: 'offer:ack', id: offerId, ok: true });
          onRemoteOfferRef.current({
            id: offerId,
            amount: roundedAmount,
            note,
            roundNumber,
            createdAt: Date.now(),
          });
        }
      });

      const cleanupConn = () => {
        window.clearTimeout(authTimeout);
        if (authedConnsRef.current.delete(conn)) {
          syncBankerCount();
        }
      };

      conn.on('close', cleanupConn);
      conn.on('error', cleanupConn);
    });

    peer.on('disconnected', () => {
      if (cancelled) return;
      setPeerReady(false);
      // Reconnect to PeerJS signaling server while keeping existing P2P DataChannels alive
      try {
        peer.reconnect();
      } catch {
        // Handled by error listener if permanent
      }
    });

    peer.on('error', (err) => {
      if (cancelled) return;
      if (err.type === 'unavailable-id') {
        // Rare collision on public PeerJS broker -> immediately roll a fresh room code
        setRoom(createLocalCredentials());
        return;
      }
      setIsCreating(false);
      setError('直连通道暂时不稳定，仍可点击刷新口令重连或在大屏本机出价');
    });

    return () => {
      cancelled = true;
      for (const conn of authedConnsRef.current) {
        try {
          conn.close();
        } catch {
          // Ignore close errors
        }
      }
      authedConnsRef.current.clear();
      try {
        peer.destroy();
      } catch {
        // Ignore destroy errors
      }
      peerRef.current = null;
    };
  }, [enabled, room]);

  const syncSnapshot = useCallback((snapshot: RoomGameSnapshot) => {
    latestSnapshotRef.current = snapshot;
    const msg: TvToPhoneMessage = { type: 'room:state', snapshot };
    for (const conn of authedConnsRef.current) {
      if (conn.open) {
        conn.send(msg);
      }
    }
  }, []);

  const pairingUrl = useMemo(() => {
    if (!room) return '';
    // Preserves repository subpath when deployed to GitHub Pages (e.g. /deal-or-no-deal/)
    const base = `${window.location.origin}${window.location.pathname}`;
    const params = new URLSearchParams({
      mode: 'banker',
      room: room.roomCode,
      pin: room.bankerPin,
    });
    return `${base}?${params.toString()}`;
  }, [room]);

  return {
    room,
    pairingUrl,
    bankerCount,
    wsConnected: peerReady,
    isCreating,
    error,
    syncSnapshot,
    regenerateRoom,
  };
}
