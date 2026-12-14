import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Crown, Trash2, Trophy, X } from 'lucide-react';
import { formatMoney } from '../data/presets';
import { sortLeaderboard } from '../data/leaderboard';
import type { GameRecord } from '../types/game';

interface LeaderboardModalProps {
  isOpen: boolean;
  records: GameRecord[];
  highlightId?: string | null;
  onClose: () => void;
  onClear: () => void;
}

const MEDALS = ['text-yellow-300', 'text-slate-200', 'text-amber-600'];

export const LeaderboardModal: React.FC<LeaderboardModalProps> = ({
  isOpen,
  records,
  highlightId,
  onClose,
  onClear,
}) => {
  const [confirmingClear, setConfirmingClear] = useState(false);

  useEffect(() => {
    if (!isOpen) setConfirmingClear(false);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  const sorted = sortLeaderboard(records);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
          onClick={onClose}
          role="dialog"
          aria-modal="true"
          aria-label="本场荣耀榜"
        >
          <motion.div
            initial={{ scale: 0.94, y: 12 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.94, y: 12 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-3xl max-h-[88vh] flex flex-col rounded-2xl border-2 border-amber-400/50 bg-gradient-to-b from-[#131D33] to-[#0A101E] shadow-[0_0_80px_rgba(245,158,11,0.25)]"
          >
            <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-white/10">
              <div className="flex items-center gap-2">
                <Trophy className="w-6 h-6 text-amber-400" />
                <h2 className="text-2xl font-black text-white">本场荣耀榜</h2>
                <span className="text-xs text-slate-400 tabular-nums ml-1">共 {records.length} 局</span>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-lg bg-slate-800 text-slate-300 hover:text-white cursor-pointer"
                aria-label="关闭荣耀榜"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-4 py-3">
              {sorted.length === 0 ? (
                <div className="py-16 text-center text-slate-400">
                  还没有战绩，完成第一局后将自动上榜
                </div>
              ) : (
                <ol className="space-y-2">
                  {sorted.map((record, idx) => {
                    const highlight = record.id === highlightId;
                    return (
                      <li
                        key={record.id}
                        className={`flex items-center gap-4 rounded-xl px-4 py-3 border ${
                          highlight
                            ? 'bg-amber-500/15 border-amber-400/60'
                            : 'bg-slate-950/60 border-white/10'
                        }`}
                      >
                        <div className="w-10 shrink-0 text-center">
                          {idx < 3 ? (
                            <Crown className={`w-7 h-7 mx-auto ${MEDALS[idx]}`} />
                          ) : (
                            <span className="font-display text-xl font-bold text-slate-400 tabular-nums">
                              {idx + 1}
                            </span>
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="font-bold text-white truncate">{record.nickname}</div>
                          <div className="text-xs text-slate-400 truncate">{record.path}</div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="font-display text-2xl font-bold text-amber-300 tabular-nums">
                            {formatMoney(record.finalAmount, record.currency)}
                          </div>
                          <div className="text-[11px] text-slate-500 tabular-nums">
                            {new Date(record.playedAt).toLocaleTimeString('zh-CN', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ol>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 px-6 py-4 border-t border-white/10">
              {records.length > 0 &&
                (confirmingClear ? (
                  <>
                    <span className="text-sm text-rose-300 mr-2">确定清空全部战绩？此操作不可撤销</span>
                    <button
                      type="button"
                      onClick={() => {
                        onClear();
                        setConfirmingClear(false);
                      }}
                      className="px-4 py-2 rounded-lg bg-rose-600 text-white text-sm font-bold hover:bg-rose-500 cursor-pointer"
                    >
                      确认清空
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmingClear(false)}
                      className="px-4 py-2 rounded-lg bg-slate-800 text-slate-200 text-sm hover:bg-slate-700 cursor-pointer"
                    >
                      取消
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmingClear(true)}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-800 border border-white/10 text-slate-300 text-sm hover:text-rose-300 hover:border-rose-400/40 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>一键清空重置</span>
                  </button>
                ))}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
