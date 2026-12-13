import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Smartphone, Copy, Check, RefreshCw, X, Wifi } from 'lucide-react';
import type { RoomCredentials } from '../types/realtime';

interface BankerPairingModalProps {
  isOpen: boolean;
  room: RoomCredentials | null;
  pairingUrl: string;
  bankerCount: number;
  isCreating: boolean;
  error: string | null;
  onClose: () => void;
  onRegenerate: () => void;
}

export const BankerPairingModal: React.FC<BankerPairingModalProps> = ({
  isOpen,
  room,
  pairingUrl,
  bankerCount,
  isCreating,
  error,
  onClose,
  onRegenerate,
}) => {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!isOpen || !pairingUrl) return;
    let active = true;
    QRCode.toDataURL(pairingUrl, {
      width: 280,
      margin: 2,
      color: {
        dark: '#070B14',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [isOpen, pairingUrl]);

  if (!isOpen) return null;

  const handleCopyLink = async () => {
    if (!pairingUrl) return;
    try {
      await navigator.clipboard.writeText(pairingUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-label="手机庄家遥控配对"
    >
      <div className="w-full max-w-2xl rounded-2xl bg-[#0D1526] border border-amber-400/35 shadow-[0_24px_80px_rgba(0,0,0,0.7)] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <Smartphone className="w-5 h-5 text-amber-400" />
            <h2 className="text-lg font-bold text-white">手机庄家专属遥控台</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
            aria-label="关闭窗口"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
          {/* Left: QR Code */}
          <div className="md:col-span-5 flex flex-col items-center justify-center gap-3">
            <div className="w-56 h-56 rounded-2xl bg-white p-3 flex items-center justify-center shadow-lg">
              {qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt="手机扫码连接庄家控制台二维码"
                  className="w-full h-full object-contain"
                />
              ) : (
                <div className="text-xs text-slate-500 text-center px-4">
                  {isCreating ? '正在生成专属二维码...' : '二维码准备中'}
                </div>
              )}
            </div>
            <p className="text-xs text-slate-400 text-center">
              用手机相机或微信扫一扫，直接进入庄家后台
            </p>
          </div>

          {/* Right: Credentials, Status, Actions */}
          <div className="md:col-span-7 space-y-5">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <Wifi
                  className={`w-4 h-4 ${
                    bankerCount > 0 ? 'text-emerald-400' : 'text-amber-400'
                  }`}
                />
                <span className={bankerCount > 0 ? 'text-emerald-300' : 'text-amber-300'}>
                  {bankerCount > 0
                    ? `庄家手机已连线（当前 ${bankerCount} 台在线）`
                    : '等待庄家手机扫码或输入口令连接'}
                </span>
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">
                纯前端点对点直连，无需自建服务器。扫码后手机端实时同步剩余金额并私密显示数学期望，输入报价一键直达大屏！
              </p>
            </div>

            {error && (
              <div className="rounded-lg bg-red-950/60 border border-red-500/40 px-3.5 py-2.5 text-xs text-red-200">
                {error}
              </div>
            )}

            {room && (
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-slate-950/90 border border-white/10 p-3.5">
                  <div className="text-[11px] text-slate-400 mb-1">6 位客厅房间号</div>
                  <div className="font-display text-3xl font-bold tracking-[0.14em] text-white tabular-nums">
                    {room.roomCode}
                  </div>
                </div>
                <div className="rounded-xl bg-slate-950/90 border border-amber-400/30 p-3.5">
                  <div className="text-[11px] text-amber-300/90 mb-1">4 位庄家口令</div>
                  <div className="font-display text-3xl font-bold tracking-[0.18em] text-amber-300 tabular-nums">
                    {room.bankerPin}
                  </div>
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={handleCopyLink}
                disabled={!pairingUrl}
                className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500 text-slate-950 font-bold text-sm hover:bg-amber-400 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
              >
                {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                <span>{copied ? '已复制手机链接' : '复制手机庄家链接'}</span>
              </button>

              <button
                type="button"
                onClick={onRegenerate}
                disabled={isCreating}
                className="flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-slate-800 border border-white/10 text-xs font-medium text-slate-300 hover:text-white hover:bg-slate-700 transition-colors cursor-pointer whitespace-nowrap"
                title="更换新的房间号与口令"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isCreating ? 'animate-spin' : ''}`} />
                <span>刷新口令</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
