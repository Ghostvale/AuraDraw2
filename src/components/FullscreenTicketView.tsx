import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, Copy, RotateCcw, X } from 'lucide-react';
import {
  countTicketPageBets,
  formatTicketNumber,
  formatTicketPageText,
  getTicketEntryBetCount,
  isLottoCompound,
  lotteryKindLabel,
  lotteryKindTitle,
  summarizeTicketSources,
  type TicketPage,
} from '../utils/randomSigned';
import type { TicketStyle } from '../utils/ticketCanvas';
import { copyToClipboard } from '../utils/clipboard';
import { playClick } from '../utils/sound';

const CIRCLED_NUMS = ['①', '②', '③', '④', '⑤', '⑥', '⑦', '⑧', '⑨', '⑩'];

interface FullscreenTicketViewProps {
  open: boolean;
  pages: TicketPage[];
  initialPageIndex?: number;
  ticketStyle?: TicketStyle;
  onClose: () => void;
}

/**
 * 彩票站打票专用全屏亮号视图：
 * - 严格沿用用户在打票弹窗中选中的票面风格（拟真热敏 / 大字打票），不受暗夜模式影响；
 * - 轻点任意一条可打勾标记「已打完」，防止漏打或重打；
 * - 打开时自动申请 Screen Wake Lock 保持屏幕常亮（不支持时静默降级）。
 */
export const FullscreenTicketView: React.FC<FullscreenTicketViewProps> = ({
  open,
  pages,
  initialPageIndex = 0,
  ticketStyle = 'large',
  onClose,
}) => {
  const [activeIdx, setActiveIdx] = useState(0);
  const [checkedIds, setCheckedIds] = useState<Set<string>>(() => new Set());
  const [copied, setCopied] = useState(false);

  const nowStr = useMemo(() => {
    const d = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }, [open]);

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
  const totalBets = countTicketPageBets(currentPage.entries);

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
  const isThermal = ticketStyle === 'thermal';
  const summary = summarizeTicketSources(currentPage.entries);

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className={`fixed inset-0 z-[60] flex flex-col select-text ${
          isThermal ? 'bg-[#f1ece0] text-zinc-900' : 'bg-white text-zinc-950'
        }`}
        style={{ paddingTop: 'env(safe-area-inset-top)', paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        {/* Top Accent Strip */}
        <div className="h-2 w-full shrink-0" style={{ backgroundColor: accent }} />

        {/* Header Bar */}
        <header
          className={`px-4 sm:px-6 py-3 border-b flex items-center justify-between gap-3 shrink-0 ${
            isThermal ? 'border-[#dfd8c7] bg-[#fffdf7]' : 'border-zinc-200 bg-white'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <h2 className="font-display font-black text-xl sm:text-2xl tracking-tight text-zinc-950 truncate">
              {isThermal ? lotteryKindTitle(currentPage.kind) : lotteryKindLabel(currentPage.kind)}
            </h2>
            <span
              className="px-2.5 py-0.5 rounded-md text-xs sm:text-sm font-bold shrink-0"
              style={{ backgroundColor: `${accent}18`, color: accent }}
            >
              共 {totalBets} 注
              {totalBets !== currentPage.entries.length ? ` · ${currentPage.entries.length} 条` : ''}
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
                      : { backgroundColor: isThermal ? '#fffdf7' : '#f4f4f5', borderColor: isThermal ? '#e0d8c6' : '#e4e4e7', color: '#3f3f46' }
                  }
                >
                  {lotteryKindLabel(p.kind)}（{countTicketPageBets(p.entries)} 注）
                </button>
              );
            })}
          </div>
        )}

        {/* Main Ticket Content: Thermal Realistic vs Large-Print High Contrast */}
        <main className="flex-1 overflow-y-auto px-3 sm:px-6 py-4">
          {isThermal ? (
            <div className="max-w-xl mx-auto">
              <div
                className="px-5 sm:px-7 pt-5 pb-4 text-zinc-900 shadow-xl relative"
                style={{
                  background: '#fffdf7',
                  borderLeft: '1px solid #e6e0d2',
                  borderRight: '1px solid #e6e0d2',
                  '--ticket-bg': '#fffdf7',
                } as React.CSSProperties}
              >
                <div className="h-1.5 w-full mb-3.5" style={{ backgroundColor: accent }} />

                <div className="flex items-baseline justify-between gap-2">
                  <div className="font-bold text-lg sm:text-xl tracking-tight text-zinc-900">
                    {lotteryKindTitle(currentPage.kind)}
                  </div>
                  <span
                    className="font-mono-num text-xs sm:text-sm font-bold px-2 py-0.5 rounded-xs shrink-0"
                    style={{ backgroundColor: `${accent}18`, color: accent }}
                  >
                    {pages.length > 1 ? `第 ${activeIdx + 1}/${pages.length} 张` : '正式票面'}
                  </span>
                </div>

                <div className="mt-2 text-xs sm:text-sm font-mono-num text-zinc-500 space-y-0.5">
                  <div className="flex justify-between gap-2">
                    <span>终端: AD20-{currentPage.kind.toUpperCase()}</span>
                    <span>
                      共 {totalBets} 注
                      {totalBets !== currentPage.entries.length ? ` · ${currentPage.entries.length} 条` : ''}
                    </span>
                  </div>
                  <div>打印时间: {nowStr}</div>
                </div>

                <div className="my-3.5 border-t border-dashed border-zinc-300" />

                <div className="space-y-3 font-mono-num">
                  {currentPage.entries.map((entry, idx) => {
                    const done = checkedIds.has(entry.id);
                    const prefix = CIRCLED_NUMS[idx] ?? `${String(idx + 1).padStart(2, '0')}.`;
                    const isCompound =
                      currentPage.kind === 'lotto' &&
                      isLottoCompound(entry.front.length, entry.back.length);
                    const betCount = getTicketEntryBetCount(entry);
                    return (
                      <button
                        key={entry.id}
                        type="button"
                        onClick={() => toggleChecked(entry.id)}
                        className={`w-full text-left rounded-xl px-3 py-2.5 transition cursor-pointer border ${
                          done
                            ? 'bg-zinc-100/80 border-zinc-200 opacity-45'
                            : 'bg-transparent border-transparent hover:bg-amber-50/70 hover:border-[#e6decb]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2 font-bold">
                          <div
                            className={`tracking-tight text-zinc-900 flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 min-w-0 ${
                              isCompound ? 'text-base sm:text-xl' : 'text-lg sm:text-2xl'
                            } ${done ? 'line-through' : ''}`}
                          >
                            <span className="mr-0.5 shrink-0">{done ? '✓' : prefix}</span>
                            <span className="break-words">
                              {entry.front.map((n) => formatTicketNumber(n, currentPage.kind)).join(' ')}
                            </span>
                            <span className="mx-0.5 shrink-0" style={{ color: accent }}>+</span>
                            <span className="break-words" style={{ color: accent }}>
                              {entry.back.map((n) => formatTicketNumber(n, currentPage.kind)).join(' ')}
                            </span>
                          </div>
                          {done && (
                            <span className="w-6 h-6 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0 mt-0.5">
                              <Check className="w-3.5 h-3.5" />
                            </span>
                          )}
                        </div>
                        <div className="pl-6 text-xs mt-1 flex flex-wrap items-center gap-1.5 text-zinc-500">
                          {entry.packageTag && (
                            <span
                              className="px-1.5 py-0.5 rounded-xs font-semibold"
                              style={{ backgroundColor: `${accent}14`, color: accent }}
                            >
                              [{entry.packageTag}]
                            </span>
                          )}
                          {isCompound && (
                            <span
                              className="px-1.5 py-0.5 rounded-xs font-semibold"
                              style={{ backgroundColor: `${accent}14`, color: accent }}
                            >
                              [复式 {entry.front.length}+{entry.back.length}·{betCount}注]
                            </span>
                          )}
                          {entry.append && (
                            <span className="px-1.5 py-0.5 rounded-xs font-semibold bg-amber-100 text-amber-800">
                              [追加]
                            </span>
                          )}
                          {entry.manual ? (
                            <span>[手动自选]</span>
                          ) : entry.fallback ? (
                            <span className="text-amber-700 font-medium">[系统熵降级]</span>
                          ) : (
                            <span className="text-emerald-700 font-medium">
                              [大气随机 SN#{entry.serialNumber ?? entry.seqNumber ?? idx + 1}]
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="my-3.5 border-t border-dashed border-zinc-300" />

                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs sm:text-sm text-zinc-600 space-y-0.5 min-w-0">
                    <div className="font-semibold text-zinc-800 break-words">{summary.summaryText}</div>
                    <div className="font-mono-num text-[11px] text-zinc-400">{summary.footerTag}</div>
                  </div>

                  <div
                    className="px-2.5 py-1 text-xs font-bold tracking-wider border-[1.5px] -rotate-6 shrink-0"
                    style={{
                      borderColor: 'rgba(200, 62, 43, 0.8)',
                      color: 'rgba(200, 62, 43, 0.88)',
                    }}
                  >
                    {summary.stampText}
                  </div>
                </div>

                <div
                  className="mt-3.5 h-6 w-full opacity-80"
                  style={{
                    backgroundImage:
                      'repeating-linear-gradient(90deg, #18181b 0px, #18181b 2px, transparent 2px, transparent 4px, #18181b 4px, #18181b 5px, transparent 5px, transparent 8px)',
                  }}
                />
              </div>

              <div
                className="ticket-serrated-bottom"
                style={{ '--ticket-bg': '#fffdf7' } as React.CSSProperties}
              />
            </div>
          ) : (
            <div className="max-w-3xl mx-auto space-y-3">
              {currentPage.entries.map((entry, idx) => {
                const done = checkedIds.has(entry.id);
                const isCompound =
                  currentPage.kind === 'lotto' &&
                  isLottoCompound(entry.front.length, entry.back.length);
                const betCount = getTicketEntryBetCount(entry);
                const hasMeta = isCompound || Boolean(entry.packageTag) || Boolean(entry.append);
                const stackBack = isCompound || entry.front.length > 5 || entry.back.length > 2;

                return (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => toggleChecked(entry.id)}
                    className={`w-full text-left rounded-2xl border-2 px-3.5 sm:px-5 py-3.5 sm:py-4 cursor-pointer transition ${
                      done
                        ? 'bg-zinc-100 border-zinc-200 opacity-45'
                        : idx % 2 === 1
                          ? 'bg-zinc-50 border-zinc-200 hover:border-zinc-400'
                          : 'bg-white border-zinc-200 hover:border-zinc-400'
                    }`}
                  >
                    {hasMeta && (
                      <div className="pl-9 sm:pl-13 mb-2 flex flex-wrap items-center gap-1.5 text-xs font-bold">
                        {entry.packageTag && (
                          <span
                            className="px-2 py-0.5 rounded-md"
                            style={{ backgroundColor: `${accent}16`, color: accent }}
                          >
                            {entry.packageTag}
                          </span>
                        )}
                        {isCompound && (
                          <span
                            className="px-2 py-0.5 rounded-md"
                            style={{ backgroundColor: `${accent}16`, color: accent }}
                          >
                            复式 {entry.front.length}+{entry.back.length} · {betCount}注
                          </span>
                        )}
                        {entry.append && (
                          <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-800">
                            追加
                          </span>
                        )}
                      </div>
                    )}

                    {stackBack ? (
                      <div className="flex items-start gap-2.5 sm:gap-4">
                        <span
                          className={`w-7 h-7 sm:w-9 sm:h-9 mt-0.5 rounded-lg flex items-center justify-center font-mono-num font-black text-xs sm:text-base shrink-0 ${
                            done ? 'bg-emerald-600 text-white' : 'bg-zinc-200 text-zinc-700'
                          }`}
                        >
                          {done ? <Check className="w-4 h-4 sm:w-5 sm:h-5" /> : String(idx + 1).padStart(2, '0')}
                        </span>
                        <div className="min-w-0 flex-1 space-y-2.5">
                          <div
                            className={`font-mono-num font-black tracking-wide leading-tight flex flex-wrap items-center gap-x-2.5 sm:gap-x-3.5 gap-y-1 text-xl sm:text-3xl md:text-4xl text-zinc-950 ${
                              done ? 'line-through' : ''
                            }`}
                          >
                            {entry.front.map((n, i) => (
                              <span key={`f-${i}`}>{formatTicketNumber(n, currentPage.kind)}</span>
                            ))}
                          </div>
                          <div
                            className="inline-flex flex-wrap items-center gap-x-2.5 sm:gap-x-3 gap-y-1 px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl font-mono-num font-black tracking-wide leading-tight text-xl sm:text-3xl md:text-4xl text-white max-w-full"
                            style={{ backgroundColor: accent }}
                          >
                            {entry.back.map((n, i) => (
                              <span key={`b-${i}`}>{formatTicketNumber(n, currentPage.kind)}</span>
                            ))}
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between gap-2 sm:gap-4">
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
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </main>

        {/* Bottom Utility Bar */}
        <footer
          className={`px-4 sm:px-6 py-3 border-t flex flex-wrap items-center justify-between gap-2 shrink-0 ${
            isThermal ? 'border-[#dfd8c7] bg-[#fffdf7]' : 'border-zinc-200 bg-zinc-50'
          }`}
        >
          <div className="text-xs sm:text-sm text-zinc-600 font-medium">
            {checkedInPage > 0
              ? `已标记 ${checkedInPage}/${currentPage.entries.length} 条已打完`
              : '轻点任意一行可打勾标记「已打完」'}
          </div>

          <div className="flex items-center gap-2">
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
