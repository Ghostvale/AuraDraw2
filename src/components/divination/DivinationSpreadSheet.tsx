import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { BookOpen, Check, Compass, Layers, Lock, Sparkles, X } from 'lucide-react';
import type {
  DeckIntroDef,
  LenormandSpreadDef,
  TarotSpreadDef,
} from '../../utils/divinationTypes';
import { playClick } from '../../utils/sound';

export interface MiniSpreadDiagramProps {
  spread: TarotSpreadDef | LenormandSpreadDef;
  className?: string;
}

/**
 * 几何居中牌阵缩略图：以每个 slot 的 (x, y) 为矩形中心点对称缩放至 100×72 视图。
 */
export const MiniSpreadDiagram: React.FC<MiniSpreadDiagramProps> = ({
  spread,
  className = 'w-11 h-8',
}) => {
  const VB_W = 100;
  const VB_H = 72;
  const PAD_X = 6;
  const PAD_Y = 6;
  const CARD_W = spread.cardCount >= 9 ? 10 : 11;
  const CARD_H = spread.cardCount >= 9 ? 14 : 15;

  return (
    <svg
      viewBox={`0 0 ${VB_W} ${VB_H}`}
      className={`${className} shrink-0 rounded-md border`}
      style={{
        borderColor: 'var(--border-subtle)',
        background: 'var(--bg-card)',
      }}
      aria-hidden="true"
    >
      {spread.slots.map((s) => {
        const cx = PAD_X + (s.x / 100) * (VB_W - PAD_X * 2);
        const cy = PAD_Y + (s.y / 100) * (VB_H - PAD_Y * 2);
        return (
          <rect
            key={s.index}
            x={cx - CARD_W / 2}
            y={cy - CARD_H / 2}
            width={CARD_W}
            height={CARD_H}
            rx="2"
            fill="var(--accent-soft)"
            stroke="var(--accent)"
            strokeWidth="1.2"
          />
        );
      })}
    </svg>
  );
};

export interface DivinationSpreadSheetProps<T extends string> {
  open: boolean;
  spreads: readonly (TarotSpreadDef | LenormandSpreadDef)[];
  selectedSpreadId: T;
  intro: DeckIntroDef;
  edition: {
    label: string;
    title: string;
    description: string;
  };
  deckSummaryLabel: string;
  onClose: () => void;
  onSelectSpread: (spreadId: T) => void;
}

type SheetTab = 'spreads' | 'intro';

export function DivinationSpreadSheet<T extends string>({
  open,
  spreads,
  selectedSpreadId,
  intro,
  edition,
  deckSummaryLabel,
  onClose,
  onSelectSpread,
}: DivinationSpreadSheetProps<T>): React.ReactElement {
  const [tab, setTab] = useState<SheetTab>('spreads');
  const [previewId, setPreviewId] = useState<string>(selectedSpreadId);

  useEffect(() => {
    if (!open) return;
    setTab('spreads');
    setPreviewId(selectedSpreadId);
  }, [open, selectedSpreadId]);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        playClick(600);
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  const previewSpread =
    spreads.find((s) => s.id === previewId) ?? spreads[0];
  const isAlreadySelected = previewSpread.id === selectedSpreadId;

  const handleConfirm = () => {
    if (!isAlreadySelected) {
      playClick(780);
      onSelectSpread(previewSpread.id as T);
    } else {
      playClick(640);
    }
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
            onClick={() => {
              playClick(600);
              onClose();
            }}
          />

          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="divination-spread-sheet-title"
            initial={{ opacity: 0, y: 48, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 36, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            className="relative z-10 w-full sm:max-w-3xl skin-card flex flex-col max-h-[90dvh] rounded-b-none sm:rounded-b-[var(--radius-card)] overflow-hidden"
          >
            {/* Mobile Drag Handle */}
            <div
              className="sm:hidden w-10 h-1 rounded-full mx-auto mt-2.5 mb-1 opacity-30 shrink-0"
              style={{ background: 'var(--fg-muted)' }}
            />

            {/* Header */}
            <div
              className="px-4 sm:px-6 pt-3 pb-3 sm:py-4 shrink-0 space-y-3"
              style={{ borderBottom: '1px solid var(--border-subtle)' }}
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 min-w-0">
                  <Layers className="w-5 h-5 shrink-0" style={{ color: 'var(--accent)' }} />
                  <div className="min-w-0">
                    <h2
                      id="divination-spread-sheet-title"
                      className="font-display font-bold text-base sm:text-lg truncate m-0"
                    >
                      {intro.title} · 牌阵与体系简介
                    </h2>
                    <p
                      className="text-[11px] sm:text-xs truncate m-0"
                      style={{ color: 'var(--fg-muted)' }}
                    >
                      {deckSummaryLabel} · {edition.label}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    playClick(600);
                    onClose();
                  }}
                  className="skin-btn-ghost w-8 h-8 flex items-center justify-center shrink-0"
                  aria-label="关闭牌阵与简介弹窗"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* 轻量双 Tab 切换 */}
              <div
                className="inline-flex items-center gap-1 p-1 skin-well"
                role="tablist"
                aria-label="弹窗视图"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={tab === 'spreads'}
                  onClick={() => {
                    playClick(700);
                    setTab('spreads');
                  }}
                  className={`px-3.5 py-1 text-xs font-bold rounded-lg cursor-pointer transition-colors ${
                    tab === 'spreads' ? 'skin-btn-primary' : ''
                  }`}
                >
                  牌阵选择
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={tab === 'intro'}
                  onClick={() => {
                    playClick(700);
                    setTab('intro');
                  }}
                  className={`px-3.5 py-1 text-xs font-bold rounded-lg cursor-pointer transition-colors ${
                    tab === 'intro' ? 'skin-btn-primary' : ''
                  }`}
                >
                  体系简介
                </button>
              </div>
            </div>

            {/* Body */}
            {tab === 'spreads' ? (
              <div className="flex-1 min-h-0 flex flex-col md:grid md:grid-cols-[248px_1fr] overflow-hidden">
                <div
                  className="shrink-0 overflow-x-auto md:overflow-x-visible md:overflow-y-auto no-scrollbar p-3 md:p-3.5 flex md:flex-col gap-2 oracle-sheet-sidebar"
                  role="tablist"
                  aria-label="可选牌阵"
                >
                  {spreads.map((s) => {
                    const isPreview = s.id === previewSpread.id;
                    const isCurrent = s.id === selectedSpreadId;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        role="tab"
                        aria-selected={isPreview}
                        onClick={() => {
                          playClick(720);
                          setPreviewId(s.id);
                        }}
                        className="oracle-system-option shrink-0 md:shrink md:w-full text-left p-2.5 transition-all cursor-pointer flex items-center gap-2.5 min-w-[168px] md:min-w-0"
                        data-active={isPreview ? 'true' : 'false'}
                      >
                        <MiniSpreadDiagram spread={s} className="w-11 h-8" />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="font-bold text-xs sm:text-sm truncate">
                              {s.name}
                            </span>
                            {isCurrent && (
                              <span className="skin-badge text-[10px] font-bold px-1.5 py-0.5 shrink-0">
                                当前
                              </span>
                            )}
                          </div>
                          <div
                            className="text-[11px] font-mono-num mt-0.5 truncate"
                            style={{ color: 'var(--fg-muted)' }}
                          >
                            {s.cardCount} 张{s.grouped ? ' · 5 堆' : ''}
                          </div>
                        </div>
                        <Check
                          className="w-3.5 h-3.5 shrink-0 hidden md:block transition-opacity"
                          style={{
                            color: 'var(--accent)',
                            opacity: isPreview ? 1 : 0,
                          }}
                        />
                      </button>
                    );
                  })}
                </div>

                <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 space-y-4">
                  <div className="flex items-start gap-3.5">
                    <MiniSpreadDiagram spread={previewSpread} className="w-16 h-12" />
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h3 className="font-display font-bold text-lg sm:text-xl m-0">
                          {previewSpread.name}
                        </h3>
                        <span className="divination-card-pill text-[11px] font-mono-num font-bold px-2 py-0.5">
                          {previewSpread.cardCount} 张
                        </span>
                        {previewSpread.grouped && (
                          <span
                            className="text-[11px] font-bold px-2 py-0.5 rounded-full"
                            style={{
                              background: 'var(--accent-soft)',
                              color: 'var(--accent)',
                            }}
                          >
                            5 堆分组
                          </span>
                        )}
                      </div>
                      <p className="text-xs sm:text-sm m-0" style={{ color: 'var(--fg-secondary)' }}>
                        {previewSpread.tagline}
                      </p>
                    </div>
                  </div>

                  <p
                    className="text-xs sm:text-sm leading-relaxed m-0"
                    style={{ color: 'var(--fg-secondary)' }}
                  >
                    {previewSpread.description}
                  </p>

                  <div className="flex flex-wrap gap-1.5">
                    {previewSpread.bestFor.map((tag) => (
                      <span
                        key={tag}
                        className="text-[11px] font-semibold px-2.5 py-0.5 skin-well"
                        style={{ color: 'var(--fg-secondary)' }}
                      >
                        {tag}
                      </span>
                    ))}
                  </div>

                  {previewSpread.restrictions.length > 0 && (
                    <div
                      className="skin-well p-3 space-y-1 text-xs"
                      style={{
                        color: previewSpread.requiresFullDeck
                          ? 'var(--warning)'
                          : 'var(--fg-muted)',
                      }}
                    >
                      {previewSpread.restrictions.map((r) => (
                        <div key={r} className="flex items-start gap-1.5">
                          {previewSpread.requiresFullDeck && (
                            <Lock className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                          )}
                          <span>{r}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="skin-well p-3.5 space-y-2">
                    <div className="text-xs font-bold oracle-accent-label">牌位说明</div>
                    <ol className="m-0 p-0 list-none space-y-1.5 text-xs sm:text-sm">
                      {previewSpread.slots.map((slot) => (
                        <li key={slot.index} className="flex items-start gap-2">
                          <span
                            className="font-mono-num text-[11px] font-bold w-5 h-5 rounded-full flex items-center justify-center shrink-0 mt-0.5"
                            style={{
                              background: 'var(--bg-card)',
                              border: '1px solid var(--border-subtle)',
                              color: 'var(--fg-secondary)',
                            }}
                          >
                            {slot.index + 1}
                          </span>
                          <div className="min-w-0">
                            <span className="font-bold" style={{ color: 'var(--fg-primary)' }}>
                              {slot.label}
                            </span>
                            <span className="mx-1 opacity-50">—</span>
                            <span style={{ color: 'var(--fg-secondary)' }}>{slot.role}</span>
                          </div>
                        </li>
                      ))}
                    </ol>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 space-y-4">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Sparkles className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
                    <h3 className="font-display font-bold text-lg sm:text-xl m-0">
                      {intro.title}
                    </h3>
                    <span className="divination-card-pill text-[11px] font-semibold px-2 py-0.5">
                      {intro.subtitle}
                    </span>
                  </div>
                </div>

                <div className="divination-card-callout p-3.5 space-y-1 text-xs sm:text-sm leading-relaxed">
                  <div className="font-bold" style={{ color: 'var(--fg-primary)' }}>
                    {edition.title}
                  </div>
                  <p className="m-0" style={{ color: 'var(--fg-secondary)' }}>
                    {edition.description}
                  </p>
                </div>

                <div className="skin-well p-3.5 space-y-1">
                  <div className="text-xs font-bold flex items-center gap-1.5 oracle-accent-label">
                    <BookOpen className="w-3.5 h-3.5" />
                    <span>历史渊源</span>
                  </div>
                  <p
                    className="text-xs sm:text-sm leading-relaxed m-0"
                    style={{ color: 'var(--fg-secondary)' }}
                  >
                    {intro.origin}
                  </p>
                </div>

                <div className="skin-well p-3.5 space-y-1">
                  <div className="text-xs font-bold flex items-center gap-1.5 oracle-accent-label">
                    <Compass className="w-3.5 h-3.5" />
                    <span>解读原理</span>
                  </div>
                  <p
                    className="text-xs sm:text-sm leading-relaxed m-0"
                    style={{ color: 'var(--fg-secondary)' }}
                  >
                    {intro.principle}
                  </p>
                </div>

                <div className="skin-well p-3.5 space-y-1.5">
                  <div className="text-xs font-bold oracle-accent-label">使用建议</div>
                  <ul
                    className="m-0 pl-4 space-y-1 text-xs sm:text-sm leading-relaxed"
                    style={{ color: 'var(--fg-secondary)' }}
                  >
                    {intro.usageTips.map((tip) => (
                      <li key={tip}>{tip}</li>
                    ))}
                  </ul>
                </div>

                {intro.note && (
                  <div
                    className="divination-card-callout px-3.5 py-2.5 text-xs"
                    style={{ color: 'var(--fg-primary)' }}
                  >
                    {intro.note}
                  </div>
                )}
              </div>
            )}

            {/* Footer */}
            <div
              className="px-4 sm:px-6 py-3 pb-safe shrink-0 flex items-center justify-end gap-2"
              style={{
                background: 'var(--bg-card)',
                borderTop: '1px solid var(--border-subtle)',
              }}
            >
              {tab === 'spreads' ? (
                <button
                  type="button"
                  onClick={handleConfirm}
                  className={`${
                    isAlreadySelected ? 'skin-btn-ghost' : 'skin-btn-primary'
                  } px-5 py-2 text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5`}
                >
                  {isAlreadySelected ? (
                    <span>当前牌阵 · 关闭</span>
                  ) : (
                    <>
                      <Check className="w-4 h-4" />
                      <span>选用《{previewSpread.name}》</span>
                    </>
                  )}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    playClick(640);
                    onClose();
                  }}
                  className="skin-btn-primary px-5 py-2 text-xs sm:text-sm font-bold"
                >
                  知道了
                </button>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
