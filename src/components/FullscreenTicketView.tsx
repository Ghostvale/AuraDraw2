import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, Copy, Plus, RotateCcw, X } from 'lucide-react';
import {
  formatTicketNumber,
  formatTicketPageText,
  lotteryKindLabel,
  type TicketPage,
} from '../utils/randomSigned';
import { copyToClipboard } from '../utils/clipboard';
import { playClick } from '../utils/sound';

interface FullscreenTicketViewProps {
  open: boolean;
  pages: TicketPage[];
  initialPageIndex?: number;
  onEditEntries?: () => void;
  onClose: () => void;
}

/**
 * 彩票站打票专用全屏大字亮号视图：
 * - 纯白极高对比底色，不受深色主题影响，柜台玻璃后清晰易读；
 * - 轻点任意一注可打勾标记「已打完」，防止漏打或重打；
 * - 打开时自动申请 Screen Wake Lock 保持屏幕常亮（不支持时静默降级）。
 */
export const FullscreenTicketView: React.FC<FullscreenTicketViewProps> = ({
  open,
  pages,
  initialPageIndex = 0,
  onEditEntries,
  onClose,
}) => {
  const [activeIdx, setActiveIdx] = useState(0);
  const [checkedIds, setCheckedIds] = useState<Set<string>>(() => new Set());
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) return;
    setActiveIdx(Math.min(initialPageIndex, Math.max(0, pages.length - 1)));
    setCopied(false);
  }, [open, initialPageIndex, pages.length]);

  // Escape key to close + Screen Wake Lock while open
  useEffect(() => {
    if (!open) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);

    let wakeLock: { release: () => Promise<void> } | null = null;
    const nav = navigator as Navigator & {
      wakeLock?: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> };
    };
    nav.wakeLock?.request('screen').then((lock) => {
      wakeLock = lock;
    }).catch(() => {
      // Ignore if unsupported or denied
    });

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      wakeLock?.release().catch(() => {});
    };
  }, [open, onClose]);

  const currentPage = pages[activeIdx] ?? pages[0];
  if (!open || !currentPage) return null;

  const accent = currentPage.kind === 'lotto' ? '#d9381e' : '#1d4ed8';

  const toggleChecked = (id: string) => {
    playClick(760);
    setCheckedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleCopy = async () => {
    playClick(740);
    const ok = await copyToClipboard(formatTicketPageText(currentPage));
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  const checkedInPage = currentPage.entries.filter((e) => checkedIds.has(e.id)).length;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[60] bg-white text-zinc-950 flex flex-col select-text"
        style={{ paddingTop: 'env(safe-area-inset-top)', paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        {/* Top Accent Strip */}
        <div className="h-2 w-full shrink-0" style={{ backgroundColor: accent }} />

        {/* Header Bar */}
        <header className="px-4 sm:px-6 py-3 border-b border-zinc-200 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <h2 className="font-display font-black text-xl sm:text-2xl tracking-tight text-zinc-950 truncate">
              {lotteryKindLabel(currentPage.kind)}
            </h2>
            <span
              className="px-2.5 py-0.5 rounded-md text-xs sm:text-sm font-bold shrink-0"
              style={{ backgroundColor: `${accent}18`, color: accent }}
            >
              共 {currentPage.entries.length} 注
            </span>
          </div>

          <button
            type="button"
            onClick={() => {
              playClick(580);
              onClose();
            }}
            className="px-3.5 py-2 rounded-xl bg-zinc-100 hover:bg-zinc-200 active:scale-95 text-zinc-900 font-bold text-sm inline-flex items-center gap-1.5 cursor-pointer shrink-0 transition"
            aria-label="退出全屏展示"
          >
            <X className="w-4 h-4" />
            <span>关闭</span>
          </button>
        </header>

        {/* Multi-Game Switcher when both Lotto and Qixing exist */}
        {pages.length > 1 && (
          <div className="px-4 sm:px-6 pt-3 pb-1 flex gap-2 shrink-0">
            {pages.map((p, idx) => {
              const pAccent = p.kind === 'lotto' ? '#d9381e' : '#1d4ed8';
              const active = idx === activeIdx;
              return (
                <button
                  key={p.kind}
                  type="button"
                  onClick={() => {
                    playClick(700);
                    setActiveIdx(idx);
                    setCopied(false);
                  }}
                  className="flex-1 py-2.5 px-3 rounded-xl font-bold text-sm sm:text-base cursor-pointer transition border-2"
                  style={
                    active
                      ? { backgroundColor: pAccent, borderColor: pAccent, color: '#ffffff' }
                      : { backgroundColor: '#f4f4f5', borderColor: '#e4e4e7', color: '#3f3f46' }
                  }
                >
                  {lotteryKindLabel(p.kind)}（{p.entries.length} 注）
                </button>
              );
            })}
          </div>
        )}

        {/* Huge High-Contrast Number Rows */}
        <main className="flex-1 overflow-y-auto px-3 sm:px-6 py-4">
          <div className="max-w-3xl mx-auto space-y-3">
            {currentPage.entries.map((entry, idx) => {
              const done = checkedIds.has(entry.id);
              return (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => toggleChecked(entry.id)}
                  className={`w-full text-left rounded-2xl border-2 px-3.5 sm:px-5 py-3.5 sm:py-4 flex items-center justify-between gap-2 sm:gap-4 cursor-pointer transition ${
                    done
                      ? 'bg-zinc-100 border-zinc-200 opacity-45'
                      : idx % 2 === 1
                        ? 'bg-zinc-50 border-zinc-200 hover:border-zinc-400'
                        : 'bg-white border-zinc-200 hover:border-zinc-400'
                  }`}
                >
                  {/* Left: Row Number + Front Numbers */}
                  <div className="flex items-center gap-2.5 sm:gap-4 min-w-0 flex-wrap">
                    <span
                      className={`w-7 h-7 sm:w-9 sm:h-9 rounded-lg flex items-center justify-center font-mono-num font-black text-xs sm:text-base shrink-0 ${
                        done ? 'bg-emerald-600 text-white' : 'bg-zinc-200 text-zinc-700'
                      }`}
                    >
                      {done ? <Check className="w-4 h-4 sm:w-5 sm:h-5" /> : String(idx + 1).padStart(2, '0')}
                    </span>

                    <div
                      className={`font-mono-num font-black tracking-wide leading-none flex flex-wrap items-center gap-x-2.5 sm:gap-x-4 gap-y-1 text-2xl sm:text-4xl md:text-5xl text-zinc-950 ${
                        done ? 'line-through' : ''
                      }`}
                    >
                      {entry.front.map((n, i) => (
                        <span key={`f-${i}`}>{formatTicketNumber(n, currentPage.kind)}</span>
                      ))}
                    </div>
                  </div>

                  {/* Right: High-Contrast Back Numbers Pill */}
                  <div
                    className="px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl font-mono-num font-black tracking-wide leading-none text-2xl sm:text-4xl md:text-5xl text-white shrink-0 flex items-center gap-2 sm:gap-3"
                    style={{ backgroundColor: accent }}
                  >
                    {entry.back.map((n, i) => (
                      <span key={`b-${i}`}>{formatTicketNumber(n, currentPage.kind)}</span>
                    ))}
                  </div>
                </button>
              );
            })}
          </div>
        </main>

        {/* Bottom Utility Bar */}
        <footer className="px-4 sm:px-6 py-3 border-t border-zinc-200 bg-zinc-50 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="text-xs sm:text-sm text-zinc-600 font-medium">
            {checkedInPage > 0
              ? `已标记 ${checkedInPage}/${currentPage.entries.length} 注已打完`
              : '轻点任意一行可打勾标记「已打完」'}
          </div>

          <div className="flex items-center gap-2">
            {onEditEntries && (
              <button
                type="button"
                onClick={() => {
                  playClick(700);
                  onEditEntries();
                }}
                className="px-3 py-1.5 rounded-lg bg-white border border-zinc-300 text-zinc-900 text-xs sm:text-sm font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>加自选</span>
              </button>
            )}

            {checkedInPage > 0 && (
              <button
                type="button"
                onClick={() => {
                  playClick(640);
                  setCheckedIds(new Set());
                }}
                className="px-3 py-1.5 rounded-lg bg-white border border-zinc-300 text-zinc-700 text-xs sm:text-sm font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>重置勾选</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleCopy}
              className="px-3.5 py-1.5 rounded-lg bg-zinc-900 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? '已复制号码' : '复制本页号码'}</span>
            </button>
          </div>
        </footer>
      </motion.div>
    </AnimatePresence>
  );
};
