import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Check,
  Copy,
  Download,
  FastForward,
  Maximize2,
  Printer,
  RotateCcw,
  X,
} from 'lucide-react';
import {
  countTicketPageBets,
  formatTicketNumber,
  formatTicketPageText,
  getTicketEntryBetCount,
  groupTicketPages,
  isLottoCompound,
  lotteryKindLabel,
  lotteryKindTitle,
  summarizeTicketSources,
  type TicketEntry,
  type TicketPage,
} from '../utils/randomSigned';
import { copyToClipboard } from '../utils/clipboard';
import { downloadTicketPng, type TicketStyle } from '../utils/ticketCanvas';
import { FullscreenTicketView } from './FullscreenTicketView';
import { playClick, playPaperTear, playPrinterStep, playRevealChord } from '../utils/sound';

interface TicketPrinterModalProps {
  open: boolean;
  entries: TicketEntry[];
  onClose: () => void;
}

const CIRCLED_NUMS = ['①', '②', '③', '④', '⑤', '⑥', '⑦', '⑧', '⑨', '⑩'];

interface TicketPaperProps {
  page: TicketPage;
  pageIndex: number;
  totalPages: number;
  onCopy: (page: TicketPage, idx: number) => void;
  onDownload: (page: TicketPage, idx: number) => void;
  onFullscreen?: (idx: number) => void;
  copiedIdx: number | null;
  showActions: boolean;
}

const TicketActionBar: React.FC<{
  page: TicketPage;
  pageIndex: number;
  onCopy: (page: TicketPage, idx: number) => void;
  onDownload: (page: TicketPage, idx: number) => void;
  onFullscreen?: (idx: number) => void;
  copiedIdx: number | null;
}> = ({ page, pageIndex, onCopy, onDownload, onFullscreen, copiedIdx }) => (
  <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
    {onFullscreen && (
      <button
        type="button"
        onClick={() => onFullscreen(pageIndex)}
        className="skin-btn-primary px-3 py-1.5 text-xs inline-flex items-center gap-1.5"
      >
        <Maximize2 className="w-3.5 h-3.5" />
        <span>全屏亮号</span>
      </button>
    )}

    <button
      type="button"
      onClick={() => onCopy(page, pageIndex)}
      className="skin-btn-ghost px-3 py-1.5 text-xs inline-flex items-center gap-1.5"
    >
      {copiedIdx === pageIndex ? (
        <>
          <Check className="w-3.5 h-3.5" style={{ color: 'var(--success)' }} />
          <span>已复制</span>
        </>
      ) : (
        <>
          <Copy className="w-3.5 h-3.5" />
          <span>复制号码</span>
        </>
      )}
    </button>

    <button
      type="button"
      onClick={() => onDownload(page, pageIndex)}
      className="skin-btn-ghost px-3 py-1.5 text-xs inline-flex items-center gap-1.5"
    >
      <Download className="w-3.5 h-3.5" />
      <span>保存高清图</span>
    </button>
  </div>
);

const ThermalTicketPaper: React.FC<TicketPaperProps> = ({
  page,
  pageIndex,
  totalPages,
  onCopy,
  onDownload,
  onFullscreen,
  copiedIdx,
  showActions,
}) => {
  const accent = page.kind === 'lotto' ? '#d9381e' : '#1d4ed8';
  const summary = summarizeTicketSources(page.entries);
  const totalBets = countTicketPageBets(page.entries);
  const nowStr = useMemo(() => {
    const d = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }, []);

  return (
    <div className="w-full max-w-[360px] mx-auto select-text">
      <div
        className="px-4 pt-4 pb-3.5 text-zinc-900 shadow-xl relative"
        style={{
          background: '#fffdf7',
          borderLeft: '1px solid #e6e0d2',
          borderRight: '1px solid #e6e0d2',
          '--ticket-bg': '#fffdf7',
        } as React.CSSProperties}
      >
        <div className="h-1 w-full mb-2.5" style={{ backgroundColor: accent }} />

        <div className="flex items-baseline justify-between gap-2">
          <div className="font-bold text-sm sm:text-base tracking-tight text-zinc-900">
            {lotteryKindTitle(page.kind)}
          </div>
          <span
            className="font-mono-num text-[11px] font-bold px-1.5 py-0.5 rounded-xs shrink-0"
            style={{ backgroundColor: `${accent}18`, color: accent }}
          >
            {totalPages > 1 ? `第 ${pageIndex + 1}/${totalPages} 张` : '正式票面'}
          </span>
        </div>

        <div className="mt-1.5 text-[11px] font-mono-num text-zinc-500 space-y-0.5">
          <div className="flex justify-between gap-2">
            <span>终端: AD20-{page.kind.toUpperCase()}</span>
            <span>
              共 {totalBets} 注{totalBets !== page.entries.length ? ` · ${page.entries.length} 条` : ''}
            </span>
          </div>
          <div>打印时间: {nowStr}</div>
        </div>

        <div className="my-2.5 border-t border-dashed border-zinc-300" />

        <div className="space-y-2.5 font-mono-num">
          {page.entries.map((entry, idx) => {
            const prefix = CIRCLED_NUMS[idx] ?? `${String(idx + 1).padStart(2, '0')}.`;
            const isCompound =
              page.kind === 'lotto' && isLottoCompound(entry.front.length, entry.back.length);
            const betCount = getTicketEntryBetCount(entry);
            return (
              <div key={entry.id} className="text-xs sm:text-[13px]">
                <div className="flex flex-wrap items-baseline gap-x-1 gap-y-0.5 font-bold tracking-tight text-zinc-900">
                  <span className="mr-0.5 shrink-0">{prefix}</span>
                  <span className="break-words">
                    {entry.front.map((n) => formatTicketNumber(n, page.kind)).join(' ')}
                  </span>
                  <span className="mx-0.5 shrink-0" style={{ color: accent }}>
                    +
                  </span>
                  <span className="break-words" style={{ color: accent }}>
                    {entry.back.map((n) => formatTicketNumber(n, page.kind)).join(' ')}
                  </span>
                </div>
                <div className="pl-4 text-[10.5px] mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-zinc-500">
                  {entry.packageTag && (
                    <span
                      className="px-1 py-px rounded-xs font-semibold"
                      style={{ backgroundColor: `${accent}14`, color: accent }}
                    >
                      [{entry.packageTag}]
                    </span>
                  )}
                  {isCompound && (
                    <span
                      className="px-1 py-px rounded-xs font-semibold"
                      style={{ backgroundColor: `${accent}14`, color: accent }}
                    >
                      [复式 {entry.front.length}+{entry.back.length}·{betCount}注]
                    </span>
                  )}
                  {entry.append && (
                    <span className="px-1 py-px rounded-xs font-semibold bg-amber-100 text-amber-800">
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
              </div>
            );
          })}
        </div>

        <div className="my-2.5 border-t border-dashed border-zinc-300" />

        <div className="flex items-center justify-between gap-2">
          <div className="text-[11px] text-zinc-600 space-y-0.5 min-w-0">
            <div className="font-semibold text-zinc-800 break-words">{summary.summaryText}</div>
            <div className="font-mono-num text-[10px] text-zinc-400">{summary.footerTag}</div>
          </div>

          <div
            className="px-2 py-0.5 text-[10px] font-bold tracking-wider border-[1.5px] -rotate-6 shrink-0"
            style={{
              borderColor: 'rgba(200, 62, 43, 0.8)',
              color: 'rgba(200, 62, 43, 0.88)',
            }}
          >
            {summary.stampText}
          </div>
        </div>

        <div
          className="mt-2.5 h-5 w-full opacity-80"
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

      {showActions && (
        <TicketActionBar
          page={page}
          pageIndex={pageIndex}
          onCopy={onCopy}
          onDownload={onDownload}
          onFullscreen={onFullscreen}
          copiedIdx={copiedIdx}
        />
      )}
    </div>
  );
};

/**
 * 大字打票版票面：纯白极高对比、超大号等宽数字、前后区强区分，适合给体彩店老板看屏或微信发图打票。
 */
const LargePrintTicketPaper: React.FC<TicketPaperProps> = ({
  page,
  pageIndex,
  totalPages,
  onCopy,
  onDownload,
  onFullscreen,
  copiedIdx,
  showActions,
}) => {
  const accent = page.kind === 'lotto' ? '#d9381e' : '#1d4ed8';
  const summary = summarizeTicketSources(page.entries);
  const totalBets = countTicketPageBets(page.entries);

  return (
    <div className="w-full max-w-[400px] mx-auto select-text">
      <div className="rounded-2xl bg-white text-zinc-950 shadow-xl border border-zinc-200 overflow-hidden">
        <div className="h-2 w-full" style={{ backgroundColor: accent }} />

        <div className="px-4 pt-3.5 pb-3 border-b border-zinc-200 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="font-display font-black text-base sm:text-lg tracking-tight text-zinc-950">
              {lotteryKindLabel(page.kind)} · 大字打票单
            </div>
            <div className="text-[11px] text-zinc-500 mt-0.5">
              {page.kind === 'lotto' ? '前区（黑字）+ 后区（彩底）' : '前区 6 位（黑字）+ 后区特别号（彩底）'}
            </div>
          </div>
          <span
            className="font-mono-num text-xs font-bold px-2 py-1 rounded-lg shrink-0"
            style={{ backgroundColor: `${accent}18`, color: accent }}
          >
            {totalPages > 1 ? `第 ${pageIndex + 1}/${totalPages} 张 · ` : ''}共 {totalBets} 注
            {totalBets !== page.entries.length ? `·${page.entries.length}条` : ''}
          </span>
        </div>

        <div className="p-2.5 space-y-1.5">
          {page.entries.map((entry, idx) => {
            const isCompound =
              page.kind === 'lotto' && isLottoCompound(entry.front.length, entry.back.length);
            const betCount = getTicketEntryBetCount(entry);
            const hasMeta = isCompound || Boolean(entry.packageTag) || Boolean(entry.append);
            const stackBack = isCompound || entry.front.length > 6 || entry.back.length > 3;

            return (
              <div
                key={entry.id}
                className={`rounded-xl px-2.5 py-2.5 ${
                  idx % 2 === 1 ? 'bg-zinc-100' : 'bg-white'
                }`}
              >
                {hasMeta && (
                  <div className="pl-8 mb-1.5 flex flex-wrap items-center gap-1 text-[10px] font-bold">
                    {entry.packageTag && (
                      <span
                        className="px-1.5 py-0.5 rounded-sm"
                        style={{ backgroundColor: `${accent}16`, color: accent }}
                      >
                        {entry.packageTag}
                      </span>
                    )}
                    {isCompound && (
                      <span
                        className="px-1.5 py-0.5 rounded-sm"
                        style={{ backgroundColor: `${accent}16`, color: accent }}
                      >
                        复式 {entry.front.length}+{entry.back.length} · {betCount}注
                      </span>
                    )}
                    {entry.append && (
                      <span className="px-1.5 py-0.5 rounded-sm bg-amber-100 text-amber-800">
                        追加
                      </span>
                    )}
                  </div>
                )}

                {stackBack ? (
                  <div className="flex items-start gap-2">
                    <span className="w-6 h-6 mt-0.5 rounded-md bg-zinc-200 text-zinc-700 font-mono-num font-bold text-xs flex items-center justify-center shrink-0">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="font-mono-num font-black text-base sm:text-lg leading-snug tracking-tight text-zinc-950 flex flex-wrap gap-x-2 gap-y-0.5">
                        {entry.front.map((n, i) => (
                          <span key={`f-${i}`}>{formatTicketNumber(n, page.kind)}</span>
                        ))}
                      </div>
                      <div
                        className="inline-flex flex-wrap items-center gap-x-2 gap-y-0.5 px-2.5 py-1 rounded-lg font-mono-num font-black text-base sm:text-lg leading-snug text-white max-w-full"
                        style={{ backgroundColor: accent }}
                      >
                        {entry.back.map((n, i) => (
                          <span key={`b-${i}`}>{formatTicketNumber(n, page.kind)}</span>
                        ))}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-6 h-6 rounded-md bg-zinc-200 text-zinc-700 font-mono-num font-bold text-xs flex items-center justify-center shrink-0">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <div className="font-mono-num font-black text-lg sm:text-[21px] tracking-tight text-zinc-950 flex flex-wrap gap-x-2">
                        {entry.front.map((n, i) => (
                          <span key={`f-${i}`}>{formatTicketNumber(n, page.kind)}</span>
                        ))}
                      </div>
                    </div>

                    <div
                      className="px-2.5 py-1 rounded-lg font-mono-num font-black text-lg sm:text-[21px] text-white shrink-0 flex items-center gap-1.5"
                      style={{ backgroundColor: accent }}
                    >
                      {entry.back.map((n, i) => (
                        <span key={`b-${i}`}>{formatTicketNumber(n, page.kind)}</span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="px-4 py-2.5 border-t border-zinc-200 bg-zinc-50 text-[11px] text-zinc-500 flex items-center justify-between gap-2">
          <span className="truncate">{summary.summaryText}</span>
          <span className="shrink-0">AuraDraw 打票单</span>
        </div>
      </div>

      {showActions && (
        <TicketActionBar
          page={page}
          pageIndex={pageIndex}
          onCopy={onCopy}
          onDownload={onDownload}
          onFullscreen={onFullscreen}
          copiedIdx={copiedIdx}
        />
      )}
    </div>
  );
};

export const TicketPrinterModal: React.FC<TicketPrinterModalProps> = ({
  open,
  entries,
  onClose,
}) => {
  const [phase, setPhase] = useState<'view' | 'printing'>('view');
  const [printingTicketIdx, setPrintingTicketIdx] = useState(0);
  const [feedPercent, setFeedPercent] = useState(0);
  const [printedPagesCount, setPrintedPagesCount] = useState(0);
  const [activeViewTab, setActiveViewTab] = useState(0);
  const [ticketStyle, setTicketStyle] = useState<TicketStyle>('thermal');
  const [fullscreenIdx, setFullscreenIdx] = useState<number | null>(null);
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const [previewPngUrl, setPreviewPngUrl] = useState<string | null>(null);

  const pages = useMemo(() => groupTicketPages(entries), [entries]);
  const totalBetsAll = useMemo(() => countTicketPageBets(entries), [entries]);

  useEffect(() => {
    if (!open) return;
    setPhase(pages.length > 0 ? 'printing' : 'view');
    setPrintingTicketIdx(0);
    setFeedPercent(0);
    setPrintedPagesCount(0);
    setActiveViewTab(0);
    setFullscreenIdx(null);
    setCopiedIdx(null);
    setPreviewPngUrl(null);
  }, [open, pages.length]);

  // Escape closes modal when fullscreen overlay is not active
  useEffect(() => {
    if (!open || fullscreenIdx !== null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, fullscreenIdx, onClose]);

  // Stepper-motor continuous printing animation (supports 1 or 2 consecutive tickets)
  useEffect(() => {
    if (!open || phase !== 'printing') return;
    if (pages.length === 0) {
      setPhase('view');
      return;
    }

    let step = 0;
    const totalSteps = 14;
    let tearTimer: number | undefined;

    const interval = window.setInterval(() => {
      step += 1;
      const pct = Math.min(100, Math.round((step / totalSteps) * 100));
      setFeedPercent(pct);
      playPrinterStep(step);

      if (step >= totalSteps) {
        window.clearInterval(interval);
        playPaperTear();

        tearTimer = window.setTimeout(() => {
          const finishedCount = printingTicketIdx + 1;
          setPrintedPagesCount(finishedCount);

          if (finishedCount < pages.length) {
            setPrintingTicketIdx(finishedCount);
            setFeedPercent(0);
          } else {
            playRevealChord();
            setPhase('view');
            setActiveViewTab(0);
          }
        }, 460);
      }
    }, 95);

    return () => {
      window.clearInterval(interval);
      if (tearTimer) window.clearTimeout(tearTimer);
    };
  }, [open, phase, printingTicketIdx, pages.length]);

  const startPrintingAnimation = () => {
    if (pages.length === 0) return;
    playClick(820);
    setPreviewPngUrl(null);
    setPrintingTicketIdx(0);
    setPrintedPagesCount(0);
    setFeedPercent(0);
    setPhase('printing');
  };

  const skipPrintingAnimation = () => {
    playPaperTear();
    setPrintedPagesCount(pages.length);
    setFeedPercent(100);
    setPhase('view');
  };

  const handleCopyTicket = async (page: TicketPage, idx: number) => {
    playClick(760);
    const ok = await copyToClipboard(formatTicketPageText(page));
    if (ok) {
      setCopiedIdx(idx);
      setTimeout(() => setCopiedIdx(null), 1800);
    }
  };

  const handleDownloadTicket = (page: TicketPage, idx: number) => {
    playClick(800);
    const url = downloadTicketPng(page, idx, pages.length, ticketStyle);
    setPreviewPngUrl(url);
  };

  const handleOpenFullscreen = (idx: number) => {
    playClick(820);
    setFullscreenIdx(idx);
  };

  const TicketPaper = ticketStyle === 'large' ? LargePrintTicketPaper : ThermalTicketPaper;
  const currentPrintingPage = pages[printingTicketIdx] ?? pages[0];
  const safeTab = Math.min(activeViewTab, Math.max(0, pages.length - 1));

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/65 backdrop-blur-xs"
            onClick={onClose}
          />

          <motion.div
            initial={{ opacity: 0, y: 40, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 30, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 400, damping: 32 }}
            className={`relative z-10 w-full ${
              phase === 'view' && pages.length > 1 ? 'sm:max-w-3xl' : 'sm:max-w-xl'
            } skin-card p-4 sm:p-6 pb-safe max-h-[92dvh] overflow-y-auto rounded-b-none sm:rounded-b-[var(--radius-card)]`}
          >
            {/* Modal Top Header */}
            <div className="flex items-center justify-between gap-2 mb-4">
              <div className="flex items-center gap-2 min-w-0">
                <Printer className="w-5 h-5 shrink-0" style={{ color: 'var(--accent)' }} />
                <h2 className="font-display font-bold text-lg truncate">
                  {phase === 'printing'
                    ? `模拟吐票中 (${printingTicketIdx + 1}/${pages.length} 张)`
                    : `打票展示 · 共 ${totalBetsAll} 注${
                        totalBetsAll !== entries.length ? ` · ${entries.length} 条` : ''
                      }${pages.length > 1 ? `（${pages.length} 张）` : ''}`}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  playClick(580);
                  onClose();
                }}
                className="skin-btn-ghost w-8 h-8 flex items-center justify-center shrink-0"
                aria-label="关闭打票展示"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {pages.length === 0 ? (
              <div className="skin-well p-6 text-center text-sm" style={{ color: 'var(--fg-muted)' }}>
                暂无可展示的号码，请先在摇奖主页摇奖或添加自选号码。
              </div>
            ) : phase === 'printing' && currentPrintingPage ? (
              /* 拟真热敏彩票机步进吐票动画舞台 */
              <div className="space-y-4 py-1">
                <div className="max-w-[400px] mx-auto">
                  <div
                    className="rounded-t-2xl p-3.5 border border-zinc-700 shadow-lg"
                    style={{
                      background: 'linear-gradient(180deg, #2d323a 0%, #1d2026 100%)',
                      color: '#e4e7ec',
                    }}
                  >
                    <div className="flex items-center justify-between text-xs font-mono-num mb-2">
                      <div className="flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full bg-amber-400 animate-ping" />
                        <span className="font-bold tracking-wider">SPORTS LOTTERY TERMINAL</span>
                      </div>
                      <span className="px-2 py-0.5 rounded-xs bg-black/50 text-emerald-400 text-[11px]">
                        {printingTicketIdx + 1} / {pages.length} 张 · {feedPercent}%
                      </span>
                    </div>

                    <div className="h-1.5 w-full bg-black/60 rounded-full overflow-hidden mb-2.5">
                      <div
                        className="h-full bg-emerald-400 transition-all duration-75"
                        style={{ width: `${feedPercent}%` }}
                      />
                    </div>

                    <div
                      className="h-3.5 mx-1 rounded-xs"
                      style={{
                        background: '#07080a',
                        boxShadow: 'inset 0 3px 6px rgba(0,0,0,0.95), 0 1px 0 rgba(255,255,255,0.08)',
                      }}
                    />
                  </div>

                  <div className="overflow-hidden px-2 pt-0 pb-4 bg-black/10 rounded-b-xl min-h-[290px]">
                    <div
                      className="transition-transform duration-95 ease-linear"
                      style={{
                        transform: `translateY(${-(100 - feedPercent)}%)`,
                      }}
                    >
                      <TicketPaper
                        page={currentPrintingPage}
                        pageIndex={printingTicketIdx}
                        totalPages={pages.length}
                        onCopy={handleCopyTicket}
                        onDownload={handleDownloadTicket}
                        copiedIdx={copiedIdx}
                        showActions={false}
                      />
                    </div>
                  </div>
                </div>

                {printedPagesCount > 0 && pages.length > 1 && (
                  <div className="text-center text-xs font-semibold" style={{ color: 'var(--success)' }}>
                    ✓ 第 1 张（{lotteryKindLabel(pages[0].kind)}）已撕纸落盘，正在连续打印第 2 张…
                  </div>
                )}

                <div className="flex justify-center">
                  <button
                    type="button"
                    onClick={skipPrintingAnimation}
                    className="skin-btn-ghost px-4 py-1.5 text-xs inline-flex items-center gap-1.5"
                  >
                    <FastForward className="w-3.5 h-3.5" />
                    <span>跳过吐票动画</span>
                  </button>
                </div>
              </div>
            ) : (
              /* 多样式展示视图：拟真热敏 / 大字打票 / 全屏亮号 / 模拟吐票 */
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  {/* Display Style Switcher */}
                  <div className="flex items-center gap-1 p-0.5 skin-well">
                    {([
                      { id: 'thermal', label: '拟真热敏' },
                      { id: 'large', label: '大字打票' },
                    ] as const).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          playClick(720);
                          setTicketStyle(opt.id);
                          setPreviewPngUrl(null);
                        }}
                        className={`px-3 py-1.5 text-xs font-bold cursor-pointer transition ${
                          ticketStyle === opt.id ? 'skin-btn-primary' : ''
                        }`}
                        style={ticketStyle === opt.id ? undefined : { color: 'var(--fg-secondary)' }}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  {/* Secondary Display Modes */}
                  <div className="flex flex-wrap items-center gap-2 ml-auto">
                    <button
                      type="button"
                      onClick={startPrintingAnimation}
                      className="skin-btn-ghost px-3 py-1.5 text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>模拟吐票</span>
                    </button>
                  </div>
                </div>

                {/* Mobile multi-ticket switcher */}
                {pages.length > 1 && (
                  <div className="flex items-center gap-1.5 p-1 skin-well sm:hidden w-full">
                    {pages.map((p, idx) => (
                      <button
                        key={p.kind}
                        type="button"
                        onClick={() => {
                          playClick(700);
                          setActiveViewTab(idx);
                        }}
                        className={`flex-1 py-1.5 text-xs font-bold cursor-pointer ${
                          safeTab === idx ? 'skin-btn-primary' : ''
                        }`}
                      >
                        第 {idx + 1} 张 · {lotteryKindLabel(p.kind)}
                      </button>
                    ))}
                  </div>
                )}

                {/* Ticket Showcase */}
                {pages.length > 1 ? (
                  <>
                    <div className="sm:hidden">
                      <TicketPaper
                        page={pages[safeTab] ?? pages[0]}
                        pageIndex={safeTab}
                        totalPages={pages.length}
                        onCopy={handleCopyTicket}
                        onDownload={handleDownloadTicket}
                        onFullscreen={handleOpenFullscreen}
                        copiedIdx={copiedIdx}
                        showActions={true}
                      />
                    </div>
                    <div className="hidden sm:grid sm:grid-cols-2 gap-5 items-start pt-1">
                      {pages.map((p, idx) => (
                        <motion.div
                          key={`${p.kind}-${ticketStyle}`}
                          initial={{ opacity: 0, y: 14 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: idx * 0.08 }}
                        >
                          <TicketPaper
                            page={p}
                            pageIndex={idx}
                            totalPages={pages.length}
                            onCopy={handleCopyTicket}
                            onDownload={handleDownloadTicket}
                            onFullscreen={handleOpenFullscreen}
                            copiedIdx={copiedIdx}
                            showActions={true}
                          />
                        </motion.div>
                      ))}
                    </div>
                  </>
                ) : (
                  pages[0] && (
                    <TicketPaper
                      page={pages[0]}
                      pageIndex={0}
                      totalPages={1}
                      onCopy={handleCopyTicket}
                      onDownload={handleDownloadTicket}
                      onFullscreen={handleOpenFullscreen}
                      copiedIdx={copiedIdx}
                      showActions={true}
                    />
                  )
                )}

                {previewPngUrl && (
                  <div className="skin-well p-3 flex items-center justify-between gap-3 text-xs">
                    <span style={{ color: 'var(--fg-secondary)' }}>
                      已生成高清 PNG 彩票图（若手机主屏幕模式未自动弹窗下载，可长按右侧缩略图保存至相册）：
                    </span>
                    <img
                      src={previewPngUrl}
                      alt="高清彩票导出预览"
                      className="w-14 h-auto rounded-xs border border-black/20 shrink-0"
                    />
                  </div>
                )}
              </div>
            )}
          </motion.div>

          <FullscreenTicketView
            open={fullscreenIdx !== null}
            pages={pages}
            initialPageIndex={fullscreenIdx ?? 0}
            ticketStyle={ticketStyle}
            onClose={() => setFullscreenIdx(null)}
          />
        </div>
      )}
    </AnimatePresence>
  );
};
