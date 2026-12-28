import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  ChevronDown,
  Layers,
  Lock,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  DEFAULT_TAROT_STYLE_ID,
  TAROT_INTRO,
  TAROT_SPREADS,
  TAROT_STYLES,
  getTarotSpread,
  isTarotStyleId,
} from '../../data/tarotDeckMeta';
import {
  buildDivinationCardHash,
  clearReadingRecords,
  deleteReadingRecord,
  drawTarotSpread,
  listReadingRecords,
  saveReadingRecord,
  summarizeTarotSpread,
} from '../../utils/divinationCards';
import { prefetchDivinationDataset } from '../../utils/divinationLoader';
import type {
  DrawnTarotCard,
  TarotDeckScope,
  TarotReadingRecord,
  TarotSpreadDef,
  TarotSpreadId,
  TarotStyleId,
} from '../../utils/divinationTypes';
import { clampAdvisoryDelayMs, formatLocalTime } from '../../utils/randomSigned';
import { playCardFlip, playClick, playRevealChord } from '../../utils/sound';
import { SignatureCard } from '../SignatureCard';
import { CardDrumArena, type CardDrumResult } from './CardDrumArena';
import { SpreadBoard } from './SpreadBoard';
import { TarotCardBack, TarotCardFace } from './TarotCardArtwork';

const TAROT_STYLE_KEY = 'auradraw_tarot_style';
const MAX_LOCAL_RECORDS = 30;
const SHUFFLE_MIN_MS = 780;
const DEAL_STEP_MS = 160;
const FLIP_STEP_MS = 230;

type AutoPhase = 'idle' | 'shuffling' | 'dealing' | 'flipping' | 'revealed';

function readStoredTarotStyle(): TarotStyleId {
  if (typeof window === 'undefined') return DEFAULT_TAROT_STYLE_ID;
  try {
    const raw = window.localStorage.getItem(TAROT_STYLE_KEY);
    if (raw && isTarotStyleId(raw)) return raw;
  } catch {
    // ignore storage errors
  }
  return DEFAULT_TAROT_STYLE_ID;
}

function MiniSpreadDiagram({ spread }: { spread: TarotSpreadDef }) {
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
          width="11"
          height="16"
          rx="2"
          fill="var(--accent-soft)"
          stroke="var(--accent)"
          strokeWidth="1.2"
        />
      ))}
    </svg>
  );
}

interface TarotViewProps {
  isActive: boolean;
  onBeforeOpenInterpret?: () => void;
}

export const TarotView: React.FC<TarotViewProps> = ({
  isActive,
  onBeforeOpenInterpret,
}) => {
  const [introOpen, setIntroOpen] = useState(false);
  const [styleId, setStyleId] = useState<TarotStyleId>(readStoredTarotStyle);
  const [spreadId, setSpreadId] = useState<TarotSpreadId>('three-time');
  const [deckScope, setDeckScope] = useState<TarotDeckScope>('full');
  const [allowReversed, setAllowReversed] = useState(true);
  const [records, setRecords] = useState<TarotReadingRecord[]>(() =>
    listReadingRecords('tarot')
  );

  const [phase, setPhase] = useState<AutoPhase>('idle');
  const [stageCards, setStageCards] = useState<DrawnTarotCard[]>([]);
  const [stageSpreadId, setStageSpreadId] = useState<TarotSpreadId>('three-time');
  const [dealtSlots, setDealtSlots] = useState<Set<number>>(() => new Set());
  const [flippedSlots, setFlippedSlots] = useState<Set<number>>(() => new Set());
  const [latestRecord, setLatestRecord] = useState<TarotReadingRecord | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(false);
  const [drumOpen, setDrumOpen] = useState(false);

  const runIdRef = useRef(0);
  const timersRef = useRef<number[]>([]);
  const cooldownTimerRef = useRef<number | null>(null);

  const currentSpread = getTarotSpread(spreadId);
  const stageSpread = getTarotSpread(stageSpreadId);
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
      window.localStorage.setItem(TAROT_STYLE_KEY, styleId);
    } catch {
      // ignore storage errors
    }
  }, [styleId]);

  useEffect(() => {
    if (isActive) {
      prefetchDivinationDataset('tarot');
    }
  }, [isActive]);

  const handleSelectSpread = (nextId: TarotSpreadId) => {
    playClick(720);
    setSpreadId(nextId);
    setError(null);
    const meta = getTarotSpread(nextId);
    if (meta.requiresFullDeck) {
      setDeckScope('full');
    }
  };

  const commitRecord = useCallback((record: TarotReadingRecord) => {
    saveReadingRecord(record, 'tarot');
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
    const targetSpread = getTarotSpread(spreadId);
    const effectiveScope: TarotDeckScope = targetSpread.requiresFullDeck ? 'full' : deckScope;
    const styleSnapshot = styleId;
    const allowRevSnapshot = allowReversed;

    try {
      const result = await drawTarotSpread(spreadId, {
        deckScope: effectiveScope,
        allowReversed: allowRevSnapshot,
      });
      if (runId !== runIdRef.current) return;

      const elapsed = Date.now() - startedAt;
      if (elapsed < SHUFFLE_MIN_MS) {
        await new Promise((resolve) => setTimeout(resolve, SHUFFLE_MIN_MS - elapsed));
        if (runId !== runIdRef.current) return;
      }

      setStageCards(result.cards);
      setPhase('dealing');

      // 逐张发牌落位
      result.cards.forEach((card, idx) => {
        const tid = window.setTimeout(() => {
          if (runId !== runIdRef.current) return;
          setDealtSlots((prev) => {
            const next = new Set(prev);
            next.add(card.slotIndex);
            return next;
          });
          playClick(640 + idx * 45);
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
                const record: TarotReadingRecord = {
                  id: `tarot-${Date.now()}-${result.meta.serialNumber}`,
                  createdAt: result.meta.localTime || formatLocalTime(),
                  spreadId: targetSpread.id,
                  styleId: styleSnapshot,
                  mode: 'auto',
                  deckScope: effectiveScope,
                  allowReversed: allowRevSnapshot,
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
              }, 260);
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
    const cards = result.cards as DrawnTarotCard[];
    const record: TarotReadingRecord = {
      id: `tarot-${Date.now()}-${result.meta.serialNumber}`,
      createdAt: result.meta.localTime || formatLocalTime(),
      spreadId,
      styleId,
      mode: 'manual',
      deckScope: currentSpread.requiresFullDeck ? 'full' : deckScope,
      allowReversed,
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

  const handleOpenInterpret = (record: TarotReadingRecord) => {
    playClick(760);
    saveReadingRecord(record, 'tarot');
    onBeforeOpenInterpret?.();
    window.location.hash = buildDivinationCardHash({
      deck: 'tarot',
      view: 'interpret',
      recordId: record.id,
    });
  };

  const handleDeleteRecord = (id: string) => {
    deleteReadingRecord('tarot', id);
    setRecords((prev) => prev.filter((r) => r.id !== id));
    setLatestRecord((prev) => (prev?.id === id ? null : prev));
  };

  const handleClearAll = () => {
    playClick(540);
    setRecords([]);
    setLatestRecord(null);
    clearReadingRecords('tarot');
  };

  const activeStyleMeta = TAROT_STYLES.find((s) => s.id === styleId) ?? TAROT_STYLES[0];

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* 塔罗简介（紧凑可展开） */}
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
                {TAROT_INTRO.title}
              </h2>
              <span className="divination-card-pill text-[11px] font-semibold px-2 py-0.5">
                {TAROT_INTRO.subtitle}
              </span>
            </div>
            <p className="text-xs sm:text-sm m-0 truncate" style={{ color: 'var(--fg-secondary)' }}>
              {TAROT_INTRO.origin}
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
            <p className="m-0">{TAROT_INTRO.origin}</p>
            <p className="m-0">{TAROT_INTRO.principle}</p>
            <ul className="m-0 pl-4 space-y-1">
              {TAROT_INTRO.usageTips.map((tip) => (
                <li key={tip}>{tip}</li>
              ))}
            </ul>
            {TAROT_INTRO.note && (
              <div className="divination-card-callout px-3 py-2 text-xs" style={{ color: 'var(--fg-primary)' }}>
                {TAROT_INTRO.note}
              </div>
            )}
          </div>
        )}
      </section>

      {/* 牌面风格 + 牌阵 + 范围设置 */}
      <section className="skin-card p-4 sm:p-5 space-y-5">
        {/* 4 套真实经典牌面风格 */}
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
            {TAROT_STYLES.map((style) => {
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
                    <div className="w-8 rounded shadow-sm overflow-hidden" style={{ aspectRatio: '200 / 320' }}>
                      <TarotCardBack styleId={style.id} className="w-full h-full" />
                    </div>
                    <div className="w-8 rounded shadow-sm overflow-hidden rotate-6" style={{ aspectRatio: '200 / 320' }}>
                      <TarotCardFace cardId={19} styleId={style.id} compact className="w-full h-full" />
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
              当前：{currentSpread.cardCount} 张
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {TAROT_SPREADS.map((spread) => {
              const active = spread.id === spreadId;
              return (
                <button
                  key={spread.id}
                  type="button"
                  disabled={isBusy}
                  onClick={() => handleSelectSpread(spread.id)}
                  data-active={active ? 'true' : 'false'}
                  className="divination-card-spread-btn p-3 text-left flex items-center gap-3 cursor-pointer"
                >
                  <MiniSpreadDiagram spread={spread} />
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs sm:text-sm font-bold">{spread.name}</span>
                      <span className="text-[10px] font-mono-num px-1.5 py-0.5 divination-card-pill">
                        {spread.cardCount} 张
                      </span>
                      {spread.grouped && (
                        <span
                          className="text-[10px] font-bold px-1.5 py-0.5 rounded-full"
                          style={{
                            background: 'var(--accent-soft)',
                            color: 'var(--accent)',
                          }}
                        >
                          5 堆分组
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] truncate" style={{ color: 'var(--fg-muted)' }}>
                      {spread.tagline}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* 当前牌阵说明与限制 */}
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
              <div
                className="pt-1 space-y-1 text-[11px]"
                style={{ color: currentSpread.grouped ? 'var(--warning)' : 'var(--fg-muted)' }}
              >
                {currentSpread.restrictions.map((r) => (
                  <div key={r} className="flex items-start gap-1.5">
                    {currentSpread.grouped && <Lock className="w-3 h-3 shrink-0 mt-0.5" />}
                    <span>{r}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* 牌组范围 & 正逆位开关 */}
        <div
          className="pt-3.5 flex flex-wrap items-center justify-between gap-3"
          style={{ borderTop: '1px solid var(--border-subtle)' }}
        >
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold" style={{ color: 'var(--fg-muted)' }}>
              牌组范围
            </span>
            <div className="inline-flex items-center gap-1 p-1 skin-well">
              <button
                type="button"
                disabled={isBusy}
                onClick={() => {
                  playClick(700);
                  setDeckScope('full');
                }}
                className={`px-3 py-1 text-xs font-bold rounded-lg cursor-pointer transition-colors ${
                  deckScope === 'full' || currentSpread.requiresFullDeck
                    ? 'skin-btn-primary'
                    : ''
                }`}
              >
                78 张全副
              </button>
              <button
                type="button"
                disabled={isBusy || Boolean(currentSpread.requiresFullDeck)}
                onClick={() => {
                  playClick(700);
                  setDeckScope('major');
                }}
                className={`px-3 py-1 text-xs font-bold rounded-lg transition-colors ${
                  currentSpread.requiresFullDeck
                    ? 'opacity-40 cursor-not-allowed'
                    : deckScope === 'major'
                      ? 'skin-btn-primary cursor-pointer'
                      : 'cursor-pointer'
                }`}
              >
                仅 22 大阿卡那
              </button>
            </div>
            {currentSpread.requiresFullDeck && (
              <span className="text-[11px] font-semibold" style={{ color: 'var(--warning)' }}>
                四季牌阵已锁定 78 张全副
              </span>
            )}
          </div>

          <button
            type="button"
            disabled={isBusy}
            aria-pressed={allowReversed}
            onClick={() => {
              playClick(700);
              setAllowReversed((v) => !v);
            }}
            className={`px-3.5 py-1.5 text-xs font-bold inline-flex items-center gap-2 cursor-pointer ${
              allowReversed ? 'skin-btn-primary' : 'skin-btn-ghost'
            }`}
          >
            <span>正逆位</span>
            <span className="opacity-85">{allowReversed ? '开启' : '关闭'}</span>
          </button>
        </div>
      </section>

      {/* 双入口操作舞台 */}
      <section className="skin-card p-4 sm:p-5 space-y-4">
        <div className="divination-card-stage p-4 sm:p-5 min-h-[200px] flex flex-col items-center justify-center">
          {phase === 'shuffling' && (
            <div className="flex flex-col items-center gap-3 py-4 text-center">
              <div className="relative w-32 h-28 flex items-center justify-center">
                <div className="divination-shuffle-card-left absolute w-14 shadow-lg" style={{ aspectRatio: '200 / 320' }}>
                  <TarotCardBack styleId={styleId} className="w-full h-full" />
                </div>
                <div className="divination-shuffle-card-right absolute w-14 shadow-lg" style={{ aspectRatio: '200 / 320' }}>
                  <TarotCardBack styleId={styleId} className="w-full h-full" />
                </div>
                <div className="divination-shuffle-card-center absolute w-14 shadow-xl" style={{ aspectRatio: '200 / 320' }}>
                  <TarotCardBack styleId={styleId} className="w-full h-full" />
                </div>
              </div>
              <p className="text-sm font-semibold m-0 oracle-accent-label">
                正在交错洗牌并向 RANDOM.ORG 请求真随机牌阵…
              </p>
            </div>
          )}

          {phase === 'idle' && (
            <div className="flex flex-col items-center gap-3 py-3 text-center">
              <div className="flex items-center justify-center -space-x-5">
                <div className="w-16 sm:w-20 shadow-md -rotate-6 overflow-hidden rounded-md" style={{ aspectRatio: '200 / 320' }}>
                  <TarotCardBack styleId={styleId} className="w-full h-full" />
                </div>
                <div className="w-16 sm:w-20 shadow-lg z-10 overflow-hidden rounded-md" style={{ aspectRatio: '200 / 320' }}>
                  <TarotCardFace cardId={0} styleId={styleId} compact className="w-full h-full" />
                </div>
                <div className="w-16 sm:w-20 shadow-md rotate-6 overflow-hidden rounded-md" style={{ aspectRatio: '200 / 320' }}>
                  <TarotCardBack styleId={styleId} className="w-full h-full" />
                </div>
              </div>
              <p className="text-xs sm:text-sm m-0 max-w-md" style={{ color: 'var(--fg-secondary)' }}>
                静心默念所问之事，可一键「真随机自动抽牌」，或进入「全屏滚筒手动选牌」亲手拨动圆环翻牌。
              </p>
            </div>
          )}

          {(phase === 'dealing' || phase === 'flipping' || phase === 'revealed') && stageCards.length > 0 && (
            <div className="w-full space-y-3">
              <SpreadBoard
                deck="tarot"
                spread={stageSpread}
                cards={stageCards}
                tarotStyleId={styleId}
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

        {/* 双入口按钮 */}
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
            尚未抽牌。完成一次自动抽牌或全屏滚筒选牌后，将在此保存几何牌阵与 RANDOM.ORG 数字签名记录。
          </div>
        ) : (
          <div className="space-y-3">
            {records.map((record, idx) => {
              const recSpread = getTarotSpread(record.spreadId);
              const summary = summarizeTarotSpread(record.cards);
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
                  title={`${recSpread.name} · ${record.deckScope === 'major' ? '仅大牌' : '78 全副'}`}
                  subtitle={subtitle}
                  meta={record.meta}
                  highlight={idx === 0}
                  onDelete={() => handleDeleteRecord(record.id)}
                >
                  <div className="space-y-3">
                    <SpreadBoard
                      deck="tarot"
                      spread={recSpread}
                      cards={record.cards}
                      tarotStyleId={record.styleId}
                      compact={recSpread.cardCount > 3}
                    />

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                        <span className="divination-card-pill px-2 py-0.5 font-semibold">
                          正 {summary.uprightCount} / 逆 {summary.reversedCount}
                        </span>
                        <span className="divination-card-pill px-2 py-0.5 font-semibold">
                          大 {summary.majorCount} / 小 {summary.minorCount}
                        </span>
                        {summary.dominantElements.length > 0 && (
                          <span className="divination-card-pill px-2 py-0.5 font-semibold">
                            主导元素：{summary.dominantElements.join('、')}
                          </span>
                        )}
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

      {/* 全屏 3D 垂直圆环滚筒选牌舞台 */}
      {drumOpen && (
        <CardDrumArena
          deck="tarot"
          spread={currentSpread}
          tarotStyleId={styleId}
          deckScope={currentSpread.requiresFullDeck ? 'full' : deckScope}
          allowReversed={allowReversed}
          onComplete={handleDrumComplete}
          onClose={() => setDrumOpen(false)}
        />
      )}
    </div>
  );
};
