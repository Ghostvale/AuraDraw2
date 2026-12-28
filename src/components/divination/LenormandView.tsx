import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  ChevronDown,
  Layers,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  DEFAULT_LENORMAND_STYLE_ID,
  LENORMAND_INTRO,
  LENORMAND_SPREADS,
  LENORMAND_STYLES,
  getLenormandSpread,
  isLenormandStyleId,
} from '../../data/lenormandDeckMeta';
import {
  buildDivinationCardHash,
  buildLenormandReadingStructure,
  clearReadingRecords,
  deleteReadingRecord,
  drawLenormandSpread,
  listReadingRecords,
  saveReadingRecord,
} from '../../utils/divinationCards';
import { prefetchDivinationDataset } from '../../utils/divinationLoader';
import type {
  DrawnLenormandCard,
  LenormandReadingRecord,
  LenormandSpreadDef,
  LenormandSpreadId,
  LenormandStyleId,
} from '../../utils/divinationTypes';
import { clampAdvisoryDelayMs, formatLocalTime } from '../../utils/randomSigned';
import { playCardFlip, playClick, playRevealChord } from '../../utils/sound';
import { SignatureCard } from '../SignatureCard';
import { CardDrumArena, type CardDrumResult } from './CardDrumArena';
import { LenormandCardBack, LenormandCardFace } from './LenormandCardArtwork';
import { POLARITY_META, SpreadBoard } from './SpreadBoard';

const LENORMAND_STYLE_KEY = 'auradraw_lenormand_style';
const MAX_LOCAL_RECORDS = 30;
const SHUFFLE_MIN_MS = 780;
const DEAL_STEP_MS = 120;
const FLIP_STEP_MS = 175;

type AutoPhase = 'idle' | 'shuffling' | 'dealing' | 'flipping' | 'revealed';

function readStoredLenormandStyle(): LenormandStyleId {
  if (typeof window === 'undefined') return DEFAULT_LENORMAND_STYLE_ID;
  try {
    const raw = window.localStorage.getItem(LENORMAND_STYLE_KEY);
    if (raw && isLenormandStyleId(raw)) return raw;
  } catch {
    // ignore storage errors
  }
  return DEFAULT_LENORMAND_STYLE_ID;
}

function MiniLenormandDiagram({ spread }: { spread: LenormandSpreadDef }) {
  return (
    <svg
      viewBox="0 0 100 72"
      className="w-12 h-9 shrink-0 rounded-md border"
      style={{
        borderColor: 'var(--border-subtle)',
        background: 'var(--bg-card)',
      }}
      aria-hidden="true"
    >
      {spread.slots.map((s) => (
        <rect
          key={s.index}
          x={(s.x / 100) * 80 + 4}
          y={(s.y / 100) * 52 + 4}
          width={spread.cardCount >= 9 ? '11' : '10'}
          height={spread.cardCount >= 9 ? '14' : '15'}
          rx="2"
          fill="var(--accent-soft)"
          stroke="var(--accent)"
          strokeWidth="1.2"
        />
      ))}
    </svg>
  );
}

interface LenormandViewProps {
  isActive: boolean;
  onBeforeOpenInterpret?: () => void;
}

export const LenormandView: React.FC<LenormandViewProps> = ({
  isActive,
  onBeforeOpenInterpret,
}) => {
  const [introOpen, setIntroOpen] = useState(false);
  const [styleId, setStyleId] = useState<LenormandStyleId>(readStoredLenormandStyle);
  const [spreadId, setSpreadId] = useState<LenormandSpreadId>('line-3');
  const [records, setRecords] = useState<LenormandReadingRecord[]>(() =>
    listReadingRecords('lenormand')
  );

  const [phase, setPhase] = useState<AutoPhase>('idle');
  const [stageCards, setStageCards] = useState<DrawnLenormandCard[]>([]);
  const [stageSpreadId, setStageSpreadId] = useState<LenormandSpreadId>('line-3');
  const [dealtSlots, setDealtSlots] = useState<Set<number>>(() => new Set());
  const [flippedSlots, setFlippedSlots] = useState<Set<number>>(() => new Set());
  const [latestRecord, setLatestRecord] = useState<LenormandReadingRecord | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(false);
  const [drumOpen, setDrumOpen] = useState(false);

  const runIdRef = useRef(0);
  const timersRef = useRef<number[]>([]);
  const cooldownTimerRef = useRef<number | null>(null);

  const currentSpread = getLenormandSpread(spreadId);
  const stageSpread = getLenormandSpread(stageSpreadId);
  const isBusy = phase === 'shuffling' || phase === 'dealing' || phase === 'flipping';

  const clearTimers = useCallback(() => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
  }, []);

  useEffect(() => {
    return () => {
      runIdRef.current += 1;
      clearTimers();
      if (cooldownTimerRef.current !== null) {
        window.clearTimeout(cooldownTimerRef.current);
      }
    };
  }, [clearTimers]);

  useEffect(() => {
    try {
      window.localStorage.setItem(LENORMAND_STYLE_KEY, styleId);
    } catch {
      // ignore storage errors
    }
  }, [styleId]);

  useEffect(() => {
    if (isActive) {
      prefetchDivinationDataset('lenormand');
    }
  }, [isActive]);

  const commitRecord = useCallback((record: LenormandReadingRecord) => {
    saveReadingRecord(record, 'lenormand');
    setLatestRecord(record);
    setRecords((prev) => [record, ...prev.filter((r) => r.id !== record.id)].slice(0, MAX_LOCAL_RECORDS));
  }, []);

  const startAutoDraw = async () => {
    if (isBusy || cooldown) return;
    playClick(740);
    const runId = ++runIdRef.current;
    clearTimers();
    setError(null);
    setDealtSlots(new Set());
    setFlippedSlots(new Set());
    setStageSpreadId(spreadId);
    setStageCards([]);
    setPhase('shuffling');

    const startedAt = Date.now();
    const targetSpread = getLenormandSpread(spreadId);
    const styleSnapshot = styleId;

    try {
      const result = await drawLenormandSpread(spreadId);
      if (runId !== runIdRef.current) return;

      const elapsed = Date.now() - startedAt;
      if (elapsed < SHUFFLE_MIN_MS) {
        await new Promise((resolve) => setTimeout(resolve, SHUFFLE_MIN_MS - elapsed));
        if (runId !== runIdRef.current) return;
      }

      setStageCards(result.cards);
      setPhase('dealing');

      result.cards.forEach((card, idx) => {
        const tid = window.setTimeout(() => {
          if (runId !== runIdRef.current) return;
          setDealtSlots((prev) => {
            const next = new Set(prev);
            next.add(card.slotIndex);
            return next;
          });
          playClick(640 + idx * 35);
        }, idx * DEAL_STEP_MS + 60);
        timersRef.current.push(tid);
      });

      const dealTotalMs = result.cards.length * DEAL_STEP_MS + 180;
      const startFlipTid = window.setTimeout(() => {
        if (runId !== runIdRef.current) return;
        setPhase('flipping');

        result.cards.forEach((card, idx) => {
          const ftid = window.setTimeout(() => {
            if (runId !== runIdRef.current) return;
            setFlippedSlots((prev) => {
              const next = new Set(prev);
              next.add(card.slotIndex);
              return next;
            });
            playCardFlip();

            if (idx === result.cards.length - 1) {
              const finishTid = window.setTimeout(() => {
                if (runId !== runIdRef.current) return;
                setPhase('revealed');
                playRevealChord();
                const record: LenormandReadingRecord = {
                  id: `lenormand-${Date.now()}-${result.meta.serialNumber}`,
                  createdAt: result.meta.localTime || formatLocalTime(),
                  spreadId: targetSpread.id,
                  styleId: styleSnapshot,
                  mode: 'auto',
                  cards: result.cards,
                  meta: result.meta,
                };
                commitRecord(record);

                const delay = clampAdvisoryDelayMs(result.meta.advisoryDelay);
                if (delay > 0) {
                  setCooldown(true);
                  if (cooldownTimerRef.current !== null) {
                    window.clearTimeout(cooldownTimerRef.current);
                  }
                  cooldownTimerRef.current = window.setTimeout(() => {
                    setCooldown(false);
                    cooldownTimerRef.current = null;
                  }, delay);
                }
              }, 240);
              timersRef.current.push(finishTid);
            }
          }, idx * FLIP_STEP_MS);
          timersRef.current.push(ftid);
        });
      }, dealTotalMs);
      timersRef.current.push(startFlipTid);
    } catch (err) {
      if (runId !== runIdRef.current) return;
      clearTimers();
      setPhase('idle');
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const handleDrumComplete = (result: CardDrumResult) => {
    setDrumOpen(false);
    setError(null);
    const cards = result.cards as DrawnLenormandCard[];
    const record: LenormandReadingRecord = {
      id: `lenormand-${Date.now()}-${result.meta.serialNumber}`,
      createdAt: result.meta.localTime || formatLocalTime(),
      spreadId,
      styleId,
      mode: 'manual',
      cards,
      meta: result.meta,
      shuffleSerials: result.shuffleSerials,
    };
    commitRecord(record);
    setStageSpreadId(spreadId);
    setStageCards(cards);
    setDealtSlots(new Set(cards.map((c) => c.slotIndex)));
    setFlippedSlots(new Set(cards.map((c) => c.slotIndex)));
    setPhase('revealed');
  };

  const handleOpenInterpret = (record: LenormandReadingRecord) => {
    playClick(760);
    saveReadingRecord(record, 'lenormand');
    onBeforeOpenInterpret?.();
    window.location.hash = buildDivinationCardHash({
      deck: 'lenormand',
      view: 'interpret',
      recordId: record.id,
    });
  };

  const handleDeleteRecord = (id: string) => {
    deleteReadingRecord('lenormand', id);
    setRecords((prev) => prev.filter((r) => r.id !== id));
    setLatestRecord((prev) => (prev?.id === id ? null : prev));
  };

  const handleClearAll = () => {
    playClick(540);
    setRecords([]);
    setLatestRecord(null);
    clearReadingRecords('lenormand');
  };

  const activeStyleMeta =
    LENORMAND_STYLES.find((s) => s.id === styleId) ?? LENORMAND_STYLES[0];

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* 雷诺曼简介（紧凑可展开） */}
      <section className="skin-card overflow-hidden">
        <button
          type="button"
          onClick={() => {
            playClick(700);
            setIntroOpen((v) => !v);
          }}
          aria-expanded={introOpen}
          className="w-full p-4 sm:p-5 text-left flex items-center justify-between gap-3 cursor-pointer"
        >
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Sparkles className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
              <h2 className="font-display font-bold text-base sm:text-lg m-0">
                {LENORMAND_INTRO.title}
              </h2>
              <span className="divination-card-pill text-[11px] font-semibold px-2 py-0.5">
                {LENORMAND_INTRO.subtitle}
              </span>
            </div>
            <p className="text-xs sm:text-sm m-0 truncate" style={{ color: 'var(--fg-secondary)' }}>
              正统雷诺曼 36 张无正逆位，重在牌面客观意象与相邻组合连读。
            </p>
          </div>
          <ChevronDown
            className={`w-4 h-4 shrink-0 transition-transform ${introOpen ? 'rotate-180' : ''}`}
            style={{ color: 'var(--fg-muted)' }}
          />
        </button>

        {introOpen && (
          <div
            className="px-4 sm:px-5 pb-4 sm:pb-5 pt-3 space-y-3 text-xs sm:text-sm leading-relaxed"
            style={{ borderTop: '1px solid var(--border-subtle)', color: 'var(--fg-secondary)' }}
          >
            <p className="m-0">{LENORMAND_INTRO.origin}</p>
            <p className="m-0">{LENORMAND_INTRO.principle}</p>
            <ul className="m-0 pl-4 space-y-1">
              {LENORMAND_INTRO.usageTips.map((tip) => (
                <li key={tip}>{tip}</li>
              ))}
            </ul>
            {LENORMAND_INTRO.note && (
              <div className="divination-card-callout px-3 py-2 text-xs" style={{ color: 'var(--fg-primary)' }}>
                {LENORMAND_INTRO.note}
              </div>
            )}
          </div>
        )}
      </section>

      {/* 4 套经典风格 + 4 个牌阵 */}
      <section className="skin-card p-4 sm:p-5 space-y-5">
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold" style={{ color: 'var(--fg-muted)' }}>
              牌面风格（4 套经典版本）
            </span>
            <span className="text-[11px]" style={{ color: 'var(--fg-muted)' }}>
              {activeStyleMeta.origin}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {LENORMAND_STYLES.map((style) => {
              const active = style.id === styleId;
              return (
                <button
                  key={style.id}
                  type="button"
                  disabled={isBusy}
                  onClick={() => {
                    playClick(720);
                    setStyleId(style.id);
                  }}
                  data-active={active ? 'true' : 'false'}
                  className="divination-card-style-btn p-2.5 text-left flex items-center gap-2.5 cursor-pointer"
                >
                  <div className="flex items-center -space-x-3 shrink-0">
                    <div className="w-8 rounded shadow-sm overflow-hidden" style={{ aspectRatio: '200 / 300' }}>
                      <LenormandCardBack styleId={style.id} className="w-full h-full" />
                    </div>
                    <div className="w-8 rounded shadow-sm overflow-hidden rotate-6" style={{ aspectRatio: '200 / 300' }}>
                      <LenormandCardFace cardId={31} styleId={style.id} compact className="w-full h-full" />
                    </div>
                  </div>
                  <div className="min-w-0 space-y-0.5">
                    <div className="text-xs sm:text-sm font-bold truncate">{style.name}</div>
                    <div className="text-[11px] truncate" style={{ color: 'var(--fg-muted)' }}>
                      {style.era}
                    </div>
                    <div className="flex items-center gap-1 pt-0.5">
                      {style.swatchColors.map((hex) => (
                        <span
                          key={hex}
                          className="w-2.5 h-2.5 rounded-full border border-black/15"
                          style={{ background: hex }}
                        />
                      ))}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          <p className="text-[11px] sm:text-xs m-0" style={{ color: 'var(--fg-muted)' }}>
            正面：{activeStyleMeta.frontDesc} · 牌背：{activeStyleMeta.backDesc}
          </p>
        </div>

        {/* 牌阵选择 */}
        <div className="pt-3.5 space-y-2.5" style={{ borderTop: '1px solid var(--border-subtle)' }}>
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold" style={{ color: 'var(--fg-muted)' }}>
              选择牌阵
            </span>
            <span className="text-[11px] font-mono-num" style={{ color: 'var(--fg-muted)' }}>
              36 张德式扑克对应 · 无正逆位
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {LENORMAND_SPREADS.map((spread) => {
              const active = spread.id === spreadId;
              return (
                <button
                  key={spread.id}
                  type="button"
                  disabled={isBusy}
                  onClick={() => {
                    playClick(720);
                    setSpreadId(spread.id);
                    setError(null);
                  }}
                  data-active={active ? 'true' : 'false'}
                  className="divination-card-spread-btn p-3 text-left flex items-center gap-3 cursor-pointer"
                >
                  <MiniLenormandDiagram spread={spread} />
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs sm:text-sm font-bold">{spread.name}</span>
                      <span className="text-[10px] font-mono-num px-1.5 py-0.5 divination-card-pill">
                        {spread.cardCount} 张
                      </span>
                    </div>
                    <div className="text-[11px] truncate" style={{ color: 'var(--fg-muted)' }}>
                      {spread.tagline}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="divination-card-detail-block p-3.5 space-y-2 text-xs">
            <p className="m-0 leading-relaxed" style={{ color: 'var(--fg-secondary)' }}>
              {currentSpread.description}
            </p>
            <div className="flex flex-wrap items-center gap-1.5">
              {currentSpread.bestFor.map((tag) => (
                <span
                  key={tag}
                  className="px-2 py-0.5 text-[11px] font-medium"
                  style={{
                    background: 'var(--bg-card)',
                    border: '1px solid var(--border-subtle)',
                    borderRadius: 'var(--radius-pill)',
                    color: 'var(--fg-secondary)',
                  }}
                >
                  {tag}
                </span>
              ))}
            </div>
            {currentSpread.restrictions.length > 0 && (
              <div className="pt-0.5 text-[11px]" style={{ color: 'var(--fg-muted)' }}>
                {currentSpread.restrictions.join(' ')}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 双入口操作舞台 */}
      <section className="skin-card p-4 sm:p-5 space-y-4">
        <div className="divination-card-stage p-4 sm:p-5 min-h-[200px] flex flex-col items-center justify-center">
          {phase === 'shuffling' && (
            <div className="flex flex-col items-center gap-3 py-4 text-center">
              <div className="relative w-32 h-28 flex items-center justify-center">
                <div className="divination-shuffle-card-left absolute w-14 shadow-lg" style={{ aspectRatio: '200 / 300' }}>
                  <LenormandCardBack styleId={styleId} className="w-full h-full" />
                </div>
                <div className="divination-shuffle-card-right absolute w-14 shadow-lg" style={{ aspectRatio: '200 / 300' }}>
                  <LenormandCardBack styleId={styleId} className="w-full h-full" />
                </div>
                <div className="divination-shuffle-card-center absolute w-14 shadow-xl" style={{ aspectRatio: '200 / 300' }}>
                  <LenormandCardBack styleId={styleId} className="w-full h-full" />
                </div>
              </div>
              <p className="text-sm font-semibold m-0 oracle-accent-label">
                正在交错洗牌并向 RANDOM.ORG 请求真随机雷诺曼牌阵…
              </p>
            </div>
          )}

          {phase === 'idle' && (
            <div className="flex flex-col items-center gap-3 py-3 text-center">
              <div className="flex items-center justify-center -space-x-5">
                <div className="w-16 sm:w-20 shadow-md -rotate-6 overflow-hidden rounded-md" style={{ aspectRatio: '200 / 300' }}>
                  <LenormandCardBack styleId={styleId} className="w-full h-full" />
                </div>
                <div className="w-16 sm:w-20 shadow-lg z-10 overflow-hidden rounded-md" style={{ aspectRatio: '200 / 300' }}>
                  <LenormandCardFace cardId={1} styleId={styleId} compact className="w-full h-full" />
                </div>
                <div className="w-16 sm:w-20 shadow-md rotate-6 overflow-hidden rounded-md" style={{ aspectRatio: '200 / 300' }}>
                  <LenormandCardBack styleId={styleId} className="w-full h-full" />
                </div>
              </div>
              <p className="text-xs sm:text-sm m-0 max-w-md" style={{ color: 'var(--fg-secondary)' }}>
                聚焦一个具体现实问题，可一键「真随机自动抽牌」，或进入「全屏滚筒手动选牌」从 36 张背面牌中逐张翻开。
              </p>
            </div>
          )}

          {(phase === 'dealing' || phase === 'flipping' || phase === 'revealed') && stageCards.length > 0 && (
            <div className="w-full space-y-3">
              <SpreadBoard
                deck="lenormand"
                spread={stageSpread}
                cards={stageCards}
                lenormandStyleId={styleId}
                dealtSlotIndices={dealtSlots}
                flippedSlotIndices={flippedSlots}
              />
              {phase === 'dealing' && (
                <p className="text-center text-xs font-semibold m-0 oracle-accent-label">
                  正在依序发牌落位…
                </p>
              )}
              {phase === 'flipping' && (
                <p className="text-center text-xs font-semibold m-0 oracle-accent-label">
                  正在依次揭晓牌面…
                </p>
              )}
              {phase === 'revealed' && latestRecord && (
                <div className="flex justify-center pt-1">
                  <button
                    type="button"
                    onClick={() => handleOpenInterpret(latestRecord)}
                    className="skin-btn-primary px-4 py-1.5 text-xs sm:text-sm inline-flex items-center gap-1.5"
                  >
                    <span>查看完整解牌</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            disabled={isBusy || cooldown}
            onClick={() => void startAutoDraw()}
            className="skin-btn-primary px-5 py-2.5 text-sm inline-flex items-center gap-2"
          >
            <Sparkles className="w-4 h-4" />
            <span>{cooldown ? '冷却中…' : isBusy ? '抽牌中…' : '真随机自动抽牌'}</span>
          </button>

          <button
            type="button"
            disabled={isBusy}
            onClick={() => {
              playClick(760);
              setDrumOpen(true);
            }}
            className="skin-btn-ghost px-5 py-2.5 text-sm inline-flex items-center gap-2"
          >
            <Layers className="w-4 h-4" />
            <span>全屏滚筒手动选牌</span>
          </button>
        </div>

        {error && (
          <div
            className="w-full max-w-lg min-w-0 overflow-hidden mx-auto px-3.5 py-2.5 text-xs sm:text-sm flex items-start gap-2"
            style={{
              background: 'color-mix(in srgb, var(--danger) 10%, var(--bg-card))',
              border: '1px solid color-mix(in srgb, var(--danger) 35%, transparent)',
              borderRadius: 'var(--radius-control)',
              color: 'var(--danger)',
            }}
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span className="min-w-0 flex-1 break-words [overflow-wrap:anywhere]">{error}</span>
          </div>
        )}
      </section>

      {/* 结果历史列表 */}
      <section className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-2">
            <h3 className="font-display font-bold text-base m-0">占卜记录</h3>
            <span
              className="text-xs font-mono-num px-2 py-0.5 skin-well"
              style={{ color: 'var(--fg-muted)' }}
            >
              {records.length}
            </span>
          </div>

          {records.length > 0 && (
            <button
              type="button"
              onClick={handleClearAll}
              className="skin-btn-ghost px-2.5 py-1 text-xs inline-flex items-center gap-1"
              style={{ color: 'var(--danger)' }}
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>清空</span>
            </button>
          )}
        </div>

        {records.length === 0 ? (
          <div className="skin-card p-6 text-center text-xs sm:text-sm" style={{ color: 'var(--fg-muted)' }}>
            尚未抽牌。完成一次自动抽牌或全屏滚筒选牌后，将在此展示连读牌阵与 RANDOM.ORG 数字签名记录。
          </div>
        ) : (
          <div className="space-y-3">
            {records.map((record, idx) => {
              const recSpread = getLenormandSpread(record.spreadId);
              const struct = buildLenormandReadingStructure(record.spreadId, record.cards);
              const badge =
                record.mode === 'manual' ? '真随机洗牌 · 手动翻牌' : '真随机抽牌';
              const subtitle =
                record.mode === 'manual' && record.shuffleSerials && record.shuffleSerials.length > 0
                  ? `历次洗牌 SN：${record.shuffleSerials.map((s) => `#${s}`).join(' → ')}`
                  : undefined;

              return (
                <SignatureCard
                  key={record.id}
                  seqNumber={records.length - idx}
                  badge={badge}
                  title={`${recSpread.name} · 36 张经典`}
                  subtitle={subtitle}
                  meta={record.meta}
                  highlight={idx === 0}
                  onDelete={() => handleDeleteRecord(record.id)}
                >
                  <div className="space-y-3">
                    <SpreadBoard
                      deck="lenormand"
                      spread={recSpread}
                      cards={record.cards}
                      lenormandStyleId={record.styleId}
                      compact={recSpread.cardCount >= 5}
                    />

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                        {(['positive', 'neutral', 'negative'] as const).map((pol) => (
                          <span
                            key={pol}
                            className="divination-card-polarity px-2 py-0.5 font-semibold"
                            style={{ ['--card-polarity-color' as string]: POLARITY_META[pol].color }}
                          >
                            {POLARITY_META[pol].label} {struct.polarityCounts[pol]}
                          </span>
                        ))}
                      </div>

                      <button
                        type="button"
                        onClick={() => handleOpenInterpret(record)}
                        className="skin-btn-primary px-4 py-1.5 text-xs sm:text-sm inline-flex items-center gap-1.5 shrink-0"
                      >
                        <span>查看完整解牌</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </SignatureCard>
              );
            })}
          </div>
        )}
      </section>

      {drumOpen && (
        <CardDrumArena
          deck="lenormand"
          spread={currentSpread}
          lenormandStyleId={styleId}
          onComplete={handleDrumComplete}
          onClose={() => setDrumOpen(false)}
        />
      )}
    </div>
  );
};
