import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Check,
  Copy,
  Download,
  FastForward,
  Maximize2,
  Plus,
  Printer,
  RotateCcw,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  formatTicketNumber,
  formatTicketPageText,
  groupTicketPages,
  lotteryKindLabel,
  lotteryKindTitle,
  validateCustomLotto,
  validateCustomQixing,
  type LotteryKind,
  type TicketEntry,
  type TicketPage,
} from '../utils/randomSigned';
import { copyToClipboard } from '../utils/clipboard';
import { downloadTicketPng, type TicketStyle } from '../utils/ticketCanvas';
import { FullscreenTicketView } from './FullscreenTicketView';
import { playClick, playPaperTear, playPrinterStep, playRevealChord } from '../utils/sound';

interface TicketPrinterModalProps {
  open: boolean;
  initialEntries: TicketEntry[];
  defaultManualKind: LotteryKind;
  initialShowAddForm?: boolean;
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
        <span>全屏打票</span>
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
  const randomCount = page.entries.filter((e) => !e.manual).length;
  const manualCount = page.entries.length - randomCount;
  const nowStr = useMemo(() => {
    const d = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }, []);

  return (
    <div className="w-full max-w-[360px] mx-auto select-text">
      {/* Paper Top */}
      <div
        className="px-4 pt-4 pb-3.5 text-zinc-900 shadow-xl relative"
        style={{
          background: '#fffdf7',
          borderLeft: '1px solid #e6e0d2',
          borderRight: '1px solid #e6e0d2',
          '--ticket-bg': '#fffdf7',
        } as React.CSSProperties}
      >
        {/* Top Color Bar */}
        <div className="h-1 w-full mb-2.5" style={{ backgroundColor: accent }} />

        {/* Ticket Header */}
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
          <div className="flex justify-between">
            <span>终端: AD20-{page.kind.toUpperCase()}</span>
            <span>共 {page.entries.length} 注</span>
          </div>
          <div>打印时间: {nowStr}</div>
        </div>

        {/* Dashed Perforation */}
        <div className="my-2.5 border-t border-dashed border-zinc-300" />

        {/* Entries Matrix */}
        <div className="space-y-2.5 font-mono-num">
          {page.entries.map((entry, idx) => {
            const prefix = CIRCLED_NUMS[idx] ?? `${String(idx + 1).padStart(2, '0')}.`;
            return (
              <div key={entry.id} className="text-xs sm:text-[13px]">
                <div className="flex flex-wrap items-center justify-between gap-1 font-bold">
                  <div className="tracking-tight text-zinc-900">
                    <span className="mr-1">{prefix}</span>
                    <span>{entry.front.map((n) => formatTicketNumber(n, page.kind)).join(' ')}</span>
                    <span className="mx-1.5" style={{ color: accent }}>
                      +
                    </span>
                    <span style={{ color: accent }}>
                      {entry.back.map((n) => formatTicketNumber(n, page.kind)).join(' ')}
                    </span>
                  </div>
                </div>
                <div className="pl-4 text-[10.5px] mt-0.5 flex items-center justify-between text-zinc-500">
                  {entry.manual ? (
                    <span>[手动自选]</span>
                  ) : (
                    <span className="text-emerald-700 font-medium truncate">
                      [真随机 SN#{entry.serialNumber ?? entry.seqNumber ?? idx + 1}]
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div className="my-2.5 border-t border-dashed border-zinc-300" />

        {/* Summary + Vermilion Verification Stamp */}
        <div className="flex items-center justify-between gap-2">
          <div className="text-[11px] text-zinc-600 space-y-0.5">
            <div className="font-semibold text-zinc-800">
              真随机 {randomCount} 注 · 自选 {manualCount} 注
            </div>
            <div className="font-mono-num text-[10px] text-zinc-400">
              RANDOM.ORG RSA-SHA512 VERIFIED
            </div>
          </div>

          <div
            className="px-2 py-0.5 text-[10px] font-bold tracking-wider border-[1.5px] -rotate-6 shrink-0"
            style={{
              borderColor: 'rgba(200, 62, 43, 0.8)',
              color: 'rgba(200, 62, 43, 0.88)',
            }}
          >
            {randomCount > 0 ? '真随机验签' : '自选纪念票'}
          </div>
        </div>

        {/* Simulated Barcode Strip */}
        <div
          className="mt-2.5 h-5 w-full opacity-80"
          style={{
            backgroundImage:
              'repeating-linear-gradient(90deg, #18181b 0px, #18181b 2px, transparent 2px, transparent 4px, #18181b 4px, #18181b 5px, transparent 5px, transparent 8px)',
          }}
        />
      </div>

      {/* Serrated Bottom Edge */}
      <div
        className="ticket-serrated-bottom"
        style={{ '--ticket-bg': '#fffdf7' } as React.CSSProperties}
      />

      {/* Per-Ticket Action Buttons */}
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
  const randomCount = page.entries.filter((e) => !e.manual).length;
  const manualCount = page.entries.length - randomCount;

  return (
    <div className="w-full max-w-[400px] mx-auto select-text">
      <div className="rounded-2xl bg-white text-zinc-950 shadow-xl border border-zinc-200 overflow-hidden">
        <div className="h-2 w-full" style={{ backgroundColor: accent }} />

        <div className="px-4 pt-3.5 pb-3 border-b border-zinc-200 flex items-center justify-between gap-2">
          <div>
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
            {totalPages > 1 ? `第 ${pageIndex + 1}/${totalPages} 张 · ` : ''}共 {page.entries.length} 注
          </span>
        </div>

        <div className="p-2.5 space-y-1.5">
          {page.entries.map((entry, idx) => (
            <div
              key={entry.id}
              className={`rounded-xl px-2.5 py-2.5 flex items-center justify-between gap-2 ${
                idx % 2 === 1 ? 'bg-zinc-100' : 'bg-white'
              }`}
            >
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
          ))}
        </div>

        <div className="px-4 py-2.5 border-t border-zinc-200 bg-zinc-50 text-[11px] text-zinc-500 flex items-center justify-between">
          <span>真随机 {randomCount} 注 · 自选 {manualCount} 注</span>
          <span>AuraDraw 打票单</span>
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
  initialEntries,
  defaultManualKind,
  initialShowAddForm = false,
  onClose,
}) => {
  const [entries, setEntries] = useState<TicketEntry[]>([]);
  const [phase, setPhase] = useState<'ask' | 'printing' | 'finished'>('ask');
  const [showAddForm, setShowAddForm] = useState(false);

  // Manual picker state
  const [manualKind, setManualKind] = useState<LotteryKind>(defaultManualKind);
  const [lottoFront, setLottoFront] = useState<number[]>([]);
  const [lottoBack, setLottoBack] = useState<number[]>([]);
  const [qixingDigits, setQixingDigits] = useState<number[]>([0, 0, 0, 0, 0, 0]);
  const [qixingBack, setQixingBack] = useState<number>(0);
  const [formError, setFormError] = useState<string | null>(null);

  // Printing animation state
  const [printingTicketIdx, setPrintingTicketIdx] = useState(0);
  const [feedPercent, setFeedPercent] = useState(0); // 0..100 stepped
  const [printedPagesCount, setPrintedPagesCount] = useState(0);
  const [activeViewTab, setActiveViewTab] = useState(0);
  const [ticketStyle, setTicketStyle] = useState<TicketStyle>('thermal');
  const [fullscreenIdx, setFullscreenIdx] = useState<number | null>(null);
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const [previewPngUrl, setPreviewPngUrl] = useState<string | null>(null);

  // Reset when modal opens
  useEffect(() => {
    if (!open) return;
    setEntries(initialEntries);
    setPhase('ask');
    setShowAddForm(initialShowAddForm || initialEntries.length === 0);
    setManualKind(defaultManualKind);
    setLottoFront([]);
    setLottoBack([]);
    setQixingDigits([0, 0, 0, 0, 0, 0]);
    setQixingBack(0);
    setFormError(null);
    setPrintingTicketIdx(0);
    setFeedPercent(0);
    setPrintedPagesCount(0);
    setActiveViewTab(0);
    setFullscreenIdx(null);
    setPreviewPngUrl(null);
  }, [open, initialEntries, defaultManualKind, initialShowAddForm]);

  const pages = useMemo(() => groupTicketPages(entries), [entries]);

  // Stepper-motor continuous printing loop (handles 1 ticket or 2 consecutive tickets!)
  useEffect(() => {
    if (!open || phase !== 'printing') return;
    if (pages.length === 0) {
      setPhase('ask');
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
            // Automatically start printing Ticket #2 (the second lottery game)!
            setPrintingTicketIdx(finishedCount);
            setFeedPercent(0);
          } else {
            playRevealChord();
            setPhase('finished');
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

  const handleToggleLottoFront = (n: number) => {
    playClick(720);
    setFormError(null);
    setLottoFront((prev) => {
      if (prev.includes(n)) return prev.filter((x) => x !== n);
      if (prev.length >= 5) return prev;
      return [...prev, n];
    });
  };

  const handleToggleLottoBack = (n: number) => {
    playClick(760);
    setFormError(null);
    setLottoBack((prev) => {
      if (prev.includes(n)) return prev.filter((x) => x !== n);
      if (prev.length >= 2) return prev;
      return [...prev, n];
    });
  };

  const handleAddManualEntry = () => {
    setFormError(null);
    try {
      if (manualKind === 'lotto') {
        const valid = validateCustomLotto(lottoFront, lottoBack);
        playClick(840);
        setEntries((prev) => [
          ...prev,
          {
            id: `manual-${Date.now()}-${prev.length}`,
            kind: 'lotto',
            front: valid.front,
            back: valid.back,
            manual: true,
          },
        ]);
        setLottoFront([]);
        setLottoBack([]);
      } else {
        const valid = validateCustomQixing(qixingDigits, [qixingBack]);
        playClick(840);
        setEntries((prev) => [
          ...prev,
          {
            id: `manual-${Date.now()}-${prev.length}`,
            kind: 'qixing',
            front: valid.front,
            back: valid.back,
            manual: true,
          },
        ]);
      }
    } catch (err) {
      setFormError(err instanceof Error ? err.message : String(err));
    }
  };

  const startPrinting = () => {
    if (pages.length === 0) {
      setFormError('请至少保留或添加 1 注号码后再打印彩票。');
      return;
    }
    playClick(820);
    setPrintingTicketIdx(0);
    setPrintedPagesCount(0);
    setFeedPercent(0);
    setPhase('printing');
  };

  const skipPrintingAnimation = () => {
    playPaperTear();
    setPrintedPagesCount(pages.length);
    setFeedPercent(100);
    setPhase('finished');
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
              phase === 'finished' && pages.length > 1 ? 'sm:max-w-3xl' : 'sm:max-w-xl'
            } skin-card p-4 sm:p-6 pb-safe max-h-[92dvh] overflow-y-auto`}
            style={{
              borderBottomLeftRadius: window.innerWidth < 640 ? 0 : undefined,
              borderBottomRightRadius: window.innerWidth < 640 ? 0 : undefined,
            }}
          >
            {/* Modal Top Header */}
            <div className="flex items-center justify-between gap-2 mb-4">
              <div className="flex items-center gap-2">
                <Printer className="w-5 h-5" style={{ color: 'var(--accent)' }} />
                <h2 className="font-display font-bold text-lg">
                  {phase === 'ask'
                    ? '号码确认 · 打印 / 全屏亮号'
                    : phase === 'printing'
                      ? `正在打印彩票 (${printingTicketIdx + 1}/${pages.length} 张)`
                      : `出票完成 · 共 ${pages.length} 张彩票`}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  playClick(580);
                  onClose();
                }}
                className="skin-btn-ghost w-8 h-8 flex items-center justify-center"
                aria-label="关闭出票机"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* ============================================================
                STEP 1: 询问是否手动添加自选号码 + 待打列表管理
               ============================================================ */}
            {phase === 'ask' && (
              <div className="space-y-4">
                <div className="skin-well p-3.5 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-bold">
                      确认号码清单：可先添加自选号码，再全屏亮号或打印彩票
                    </span>
                    <span className="text-xs skin-badge px-2 py-0.5 font-mono-num font-semibold">
                      共 {entries.length} 注 · {pages.length} 张
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed" style={{ color: 'var(--fg-muted)' }}>
                    <strong>直接全屏亮号</strong>可立即以纯白超大号数字给体彩店看屏打票；<strong>打印拟真彩票</strong>则按彩种自动分张出票并支持导出 3x 高清图。
                  </p>
                </div>

                {/* Primary Actions: Direct Fullscreen vs Realistic Printer + Toggle Manual Picker */}
                <div className="space-y-2">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      disabled={pages.length === 0}
                      onClick={() => handleOpenFullscreen(0)}
                      className="skin-btn-primary py-2.5 px-4 text-sm flex items-center justify-center gap-2"
                    >
                      <Maximize2 className="w-4 h-4" />
                      <span>直接全屏亮号 ({entries.length} 注)</span>
                    </button>

                    <button
                      type="button"
                      disabled={pages.length === 0}
                      onClick={startPrinting}
                      className="skin-btn-ghost py-2.5 px-4 text-sm font-bold flex items-center justify-center gap-2"
                    >
                      <Printer className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                      <span>打印拟真彩票 ({pages.length} 张)</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      playClick(700);
                      setShowAddForm((v) => !v);
                    }}
                    className="skin-btn-ghost w-full py-2 px-4 text-xs font-bold flex items-center justify-center gap-1.5"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{showAddForm ? '收起自选加号盘' : '手动添加自选号码（大乐透 / 七星彩）'}</span>
                  </button>
                </div>

                {/* Interactive Manual Ball Picker */}
                {showAddForm && (
                  <div className="skin-card p-4 space-y-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold" style={{ color: 'var(--fg-secondary)' }}>
                        选择要添加的彩种：
                      </span>
                      <div className="flex gap-1.5 p-1 skin-well">
                        {(['lotto', 'qixing'] as LotteryKind[]).map((k) => (
                          <button
                            key={k}
                            type="button"
                            onClick={() => {
                              playClick(680);
                              setManualKind(k);
                              setFormError(null);
                            }}
                            className={`px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                              manualKind === k ? 'skin-btn-primary' : ''
                            }`}
                          >
                            {lotteryKindLabel(k)}
                          </button>
                        ))}
                      </div>
                    </div>

                    {manualKind === 'lotto' ? (
                      <div className="space-y-3">
                        <div>
                          <div className="text-xs font-semibold mb-1.5 flex justify-between">
                            <span>前区：点选 5 个号码 (1–35)</span>
                            <span className="font-mono-num" style={{ color: 'var(--accent)' }}>
                              已选 {lottoFront.length}/5
                            </span>
                          </div>
                          <div className="grid grid-cols-7 sm:grid-cols-9 gap-1.5">
                            {Array.from({ length: 35 }, (_, i) => i + 1).map((n) => {
                              const active = lottoFront.includes(n);
                              return (
                                <button
                                  key={n}
                                  type="button"
                                  onClick={() => handleToggleLottoFront(n)}
                                  className={`h-8 text-xs font-mono-num font-bold cursor-pointer transition-all ${
                                    active ? 'lotto-ball-front scale-105' : 'skin-well opacity-80 hover:opacity-100'
                                  }`}
                                >
                                  {n}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        <div>
                          <div className="text-xs font-semibold mb-1.5 flex justify-between">
                            <span>后区：点选 2 个号码 (1–12)</span>
                            <span className="font-mono-num" style={{ color: 'var(--accent-secondary)' }}>
                              已选 {lottoBack.length}/2
                            </span>
                          </div>
                          <div className="grid grid-cols-6 sm:grid-cols-12 gap-1.5">
                            {Array.from({ length: 12 }, (_, i) => i + 1).map((n) => {
                              const active = lottoBack.includes(n);
                              return (
                                <button
                                  key={n}
                                  type="button"
                                  onClick={() => handleToggleLottoBack(n)}
                                  className={`h-8 text-xs font-mono-num font-bold cursor-pointer transition-all ${
                                    active ? 'lotto-ball-back scale-105' : 'skin-well opacity-80 hover:opacity-100'
                                  }`}
                                >
                                  {n}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        <div className="text-xs font-semibold">前区 6 位（每位 0–9，按位点选）：</div>
                        <div className="space-y-1.5">
                          {qixingDigits.map((val, pos) => (
                            <div key={pos} className="flex items-center gap-1.5">
                              <span className="text-[11px] font-mono-num w-10 shrink-0" style={{ color: 'var(--fg-muted)' }}>
                                第{pos + 1}位
                              </span>
                              <div className="grid grid-cols-10 gap-1 flex-1">
                                {Array.from({ length: 10 }, (_, d) => d).map((d) => (
                                  <button
                                    key={d}
                                    type="button"
                                    onClick={() => {
                                      playClick(720);
                                      setQixingDigits((prev) => prev.map((v, idx) => (idx === pos ? d : v)));
                                    }}
                                    className={`h-7 text-xs font-mono-num font-bold cursor-pointer ${
                                      val === d ? 'lotto-ball-front' : 'skin-well opacity-80'
                                    }`}
                                  >
                                    {d}
                                  </button>
                                ))}
                              </div>
                            </div>
                          ))}
                        </div>

                        <div>
                          <div className="text-xs font-semibold mb-1.5">后区特别号 (0–14)：</div>
                          <div className="grid grid-cols-8 sm:grid-cols-15 gap-1">
                            {Array.from({ length: 15 }, (_, d) => d).map((d) => (
                              <button
                                key={d}
                                type="button"
                                onClick={() => {
                                  playClick(760);
                                  setQixingBack(d);
                                }}
                                className={`h-7 text-xs font-mono-num font-bold cursor-pointer ${
                                  qixingBack === d ? 'lotto-ball-back' : 'skin-well opacity-80'
                                }`}
                              >
                                {d}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}

                    {formError && (
                      <div className="text-xs font-semibold" style={{ color: 'var(--danger)' }}>
                        {formError}
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={handleAddManualEntry}
                      className="skin-btn-ghost w-full py-2 text-xs font-bold flex items-center justify-center gap-1.5"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>加入号码清单（标记为自选）</span>
                    </button>
                  </div>
                )}

                {/* Pending Print Queue List */}
                <div className="space-y-2">
                  <div className="text-xs font-bold flex items-center justify-between" style={{ color: 'var(--fg-muted)' }}>
                    <span>当前号码清单（共 {entries.length} 注）</span>
                    {pages.length === 2 && (
                      <span style={{ color: 'var(--accent)' }}>含 2 个彩种 → 自动连打 2 张票</span>
                    )}
                  </div>

                  {entries.length === 0 ? (
                    <div className="skin-well p-4 text-center text-xs" style={{ color: 'var(--fg-muted)' }}>
                      待打印清单为空，请在上方手动添加号码或返回先摇奖。
                    </div>
                  ) : (
                    <div className="max-h-44 overflow-y-auto space-y-1.5 pr-1">
                      {entries.map((item) => (
                        <div
                          key={item.id}
                          className="skin-well px-3 py-2 flex items-center justify-between gap-2 text-xs font-mono-num"
                        >
                          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                            <span className="font-sans font-bold">{lotteryKindLabel(item.kind)}</span>
                            <span>{item.front.map((n) => formatTicketNumber(n, item.kind)).join(' ')}</span>
                            <span style={{ color: 'var(--accent)' }}>
                              + {item.back.map((n) => formatTicketNumber(n, item.kind)).join(' ')}
                            </span>
                            <span
                              className="text-[10px] px-1.5 py-0.2 rounded-xs"
                              style={{
                                background: item.manual ? 'var(--bg-card)' : 'var(--accent-soft)',
                                color: item.manual ? 'var(--fg-muted)' : 'var(--accent)',
                              }}
                            >
                              {item.manual ? '自选' : '真随机'}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              playClick(540);
                              setEntries((prev) => prev.filter((x) => x.id !== item.id));
                            }}
                            className="p-1 opacity-65 hover:opacity-100 cursor-pointer"
                            style={{ color: 'var(--danger)' }}
                            title="从本次打印中移除"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ============================================================
                STEP 2: 拟真热敏彩票机步进吐票动画舞台
               ============================================================ */}
            {phase === 'printing' && currentPrintingPage && (
              <div className="space-y-4 py-1">
                {/* Realistic Thermal Terminal Printer Head */}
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

                    {/* Progress bar on LCD */}
                    <div className="h-1.5 w-full bg-black/60 rounded-full overflow-hidden mb-2.5">
                      <div
                        className="h-full bg-emerald-400 transition-all duration-75"
                        style={{ width: `${feedPercent}%` }}
                      />
                    </div>

                    {/* Dark Recessed Paper Exit Mouth */}
                    <div
                      className="h-3.5 mx-1 rounded-xs"
                      style={{
                        background: '#07080a',
                        boxShadow: 'inset 0 3px 6px rgba(0,0,0,0.95), 0 1px 0 rgba(255,255,255,0.08)',
                      }}
                    />
                  </div>

                  {/* Clipping Viewport Directly Below Printer Mouth so Paper Physically Slides Out */}
                  <div className="overflow-hidden px-2 pt-0 pb-4 bg-black/10 rounded-b-xl min-h-[290px]">
                    <div
                      className="transition-transform duration-95 ease-linear"
                      style={{
                        transform: `translateY(${-(100 - feedPercent)}%)`,
                      }}
                    >
                      <ThermalTicketPaper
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
                    <span>跳过出票动画</span>
                  </button>
                </div>
              </div>
            )}

            {/* ============================================================
                STEP 3: 出票完成检视（双彩种支持并排/切换查看 + 导图 + 重打）
               ============================================================ */}
            {phase === 'finished' && (
              <div className="space-y-4">
                {/* Top Toolbar: Multi-ticket tabs on mobile + Replay / Back to edit */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  {pages.length > 1 ? (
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
                            activeViewTab === idx ? 'skin-btn-primary' : ''
                          }`}
                        >
                          第 {idx + 1} 张 · {lotteryKindLabel(p.kind)}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <div className="text-xs font-semibold inline-flex items-center gap-1.5" style={{ color: 'var(--success)' }}>
                      <Sparkles className="w-4 h-4" />
                      <span>热敏彩票打印完成</span>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2 ml-auto">
                    {/* Ticket Style Switcher: Thermal vs Large Print */}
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
                          className={`px-2.5 py-1 text-xs font-bold cursor-pointer transition ${
                            ticketStyle === opt.id ? 'skin-btn-primary' : ''
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        playClick(680);
                        setPhase('ask');
                      }}
                      className="skin-btn-ghost px-2.5 py-1 text-xs inline-flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>增删号码</span>
                    </button>

                    <button
                      type="button"
                      onClick={startPrinting}
                      className="skin-btn-ghost px-2.5 py-1 text-xs inline-flex items-center gap-1"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>重播打票</span>
                    </button>
                  </div>
                </div>

                {/* Desktop: Side-by-side when 2 tickets! Mobile: Active tab ticket */}
                {pages.length > 1 ? (
                  <>
                    {/* Mobile single active view */}
                    <div className="sm:hidden">
                      <TicketPaper
                        page={pages[activeViewTab] ?? pages[0]}
                        pageIndex={activeViewTab}
                        totalPages={pages.length}
                        onCopy={handleCopyTicket}
                        onDownload={handleDownloadTicket}
                        onFullscreen={handleOpenFullscreen}
                        copiedIdx={copiedIdx}
                        showActions={true}
                      />
                    </div>
                    {/* Desktop dual side-by-side view */}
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

                {/* iOS Standalone Long-Press Fallback Preview */}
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
            onEditEntries={() => {
              setFullscreenIdx(null);
              setPhase('ask');
              setShowAddForm(true);
            }}
            onClose={() => setFullscreenIdx(null)}
          />
        </div>
      )}
    </AnimatePresence>
  );
};
