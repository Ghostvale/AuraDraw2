import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  ChevronRight,
  Layers,
  Lock,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  TAROT_CARD_ASPECT,
  TAROT_DECK_EDITION,
  TAROT_INTRO,
  TAROT_SPREADS,
  getTarotSpread,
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
  TarotSpreadId,
} from '../../utils/divinationTypes';
import { clampAdvisoryDelayMs, formatLocalTime, isRequestAbortedError } from '../../utils/randomSigned';
import { playCardFlip, playClick, playRevealChord } from '../../utils/sound';
import { SignatureCard } from '../SignatureCard';
import { CardDrumArena, type CardDrumResult } from './CardDrumArena';
import {
  DivinationSpreadSheet,
  MiniSpreadDiagram,
} from './DivinationSpreadSheet';
import { SpreadBoard } from './SpreadBoard';
import { TarotCardBack, TarotCardFace } from './TarotCardArtwork';

const MAX_LOCAL_RECORDS = 30;
const SHUFFLE_MIN_MS = 780;
const DEAL_STEP_MS = 160;
const FLIP_STEP_MS = 230;

type AutoPhase = 'idle' | 'shuffling' | 'dealing' | 'flipping' | 'revealed';

interface TarotViewProps {
  isActive: boolean;
  onBeforeOpenInterpret?: () => void;
}

export const TarotView: React.FC<TarotViewProps> = ({
  isActive,
  onBeforeOpenInterpret,
}) => {
  const [spreadSheetOpen, setSpreadSheetOpen] = useState(false);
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
  const abortRef = useRef<AbortController | null>(null);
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
      abortRef.current?.abort();
      abortRef.current = null;
      clearTimers();
      if (cooldownTimerRef.current !== null) {
        window.clearTimeout(cooldownTimerRef.current);
      }
    };
  }, [clearTimers]);

  const handleAbortDraw = () => {
    playClick(600);
    runIdRef.current += 1;
    abortRef.current?.abort();
    abortRef.current = null;
    clearTimers();
    setPhase('idle');
  };

  useEffect(() => {
    if (isActive) {
      prefetchDivinationDataset('tarot');
    }
  }, [isActive]);

  const handleSelectSpread = (nextId: TarotSpreadId) => {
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
    setRecords((prev) =>
      [record, ...prev.filter((r) => r.id !== record.id)].slice(0, MAX_LOCAL_RECORDS)
    );
  }, []);

  const startAutoDraw = async () => {
    if (isBusy || cooldown) return;
    playClick(740);
    abortRef.current?.abort();
    const ac = new AbortController();
    abortRef.current = ac;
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
    const allowRevSnapshot = allowReversed;

    try {
      const result = await drawTarotSpread(
        spreadId,
        {
          deckScope: effectiveScope,
          allowReversed: allowRevSnapshot,
        },
        { signal: ac.signal }
      );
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
      if (runId !== runIdRef.current || isRequestAbortedError(err)) return;
      clearTimers();
      setPhase('idle');
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      if (abortRef.current === ac) {
        abortRef.current = null;
      }
    }
  };

  const handleDrumComplete = (result: CardDrumResult, opts?: { keepOpen?: boolean }) => {
    if (!opts?.keepOpen) {
      setDrumOpen(false);
    }
    setError(null);
    const cards = result.cards as DrawnTarotCard[];
    const record: TarotReadingRecord = {
      id: `tarot-${Date.now()}-${result.meta.serialNumber}`,
      createdAt: result.meta.localTime || formatLocalTime(),
      spreadId,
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

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* 紧凑设置摘要卡（对标 FortuneLotsView） */}
      <section className="skin-card p-3.5 sm:p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <MiniSpreadDiagram spread={currentSpread} className="w-11 h-8" />
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <h2 className="font-display font-bold text-base sm:text-lg m-0 truncate">
                  {currentSpread.name}
                </h2>
                <span className="divination-card-pill text-[11px] font-mono-num font-bold px-2 py-0.5 shrink-0">
                  {currentSpread.cardCount} 张
                </span>
                {currentSpread.grouped && (
                  <span
                    className="text-[11px] font-bold px-2 py-0.5 rounded-full shrink-0"
                    style={{
                      background: 'var(--accent-soft)',
                      color: 'var(--accent)',
                    }}
                  >
                    5 堆分组
                  </span>
                )}
                <span className="divination-card-pill text-[11px] font-semibold px-2 py-0.5 shrink-0">
                  {TAROT_DECK_EDITION.label}
                </span>
              </div>
              <p className="text-xs sm:text-sm m-0 truncate" style={{ color: 'var(--fg-secondary)' }}>
                {currentSpread.tagline}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={isBusy}
            onClick={() => {
              playClick(720);
              setSpreadSheetOpen(true);
            }}
            className="skin-btn-primary px-3.5 py-2 text-xs sm:text-sm inline-flex items-center justify-center gap-1 shrink-0"
          >
            <span>切换牌阵 / 简介</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {/* 牌组范围与正逆位紧凑行 */}
        <div
          className="pt-2.5 flex flex-wrap items-center justify-between gap-2"
          style={{ borderTop: '1px solid var(--border-subtle)' }}
        >
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold" style={{ color: 'var(--fg-muted)' }}>
              牌组范围
            </span>
            <div className="inline-flex items-center gap-1 p-0.5 skin-well">
              <button
                type="button"
                disabled={isBusy}
                onClick={() => {
                  playClick(700);
                  setDeckScope('full');
                }}
                className={`px-2.5 py-1 text-xs font-bold rounded-lg cursor-pointer transition-colors ${
                  deckScope === 'full' || currentSpread.requiresFullDeck
                    ? 'skin-btn-primary'
                    : ''
                }`}
              >
                78 全副
              </button>
              <button
                type="button"
                disabled={isBusy || Boolean(currentSpread.requiresFullDeck)}
                onClick={() => {
                  playClick(700);
                  setDeckScope('major');
                }}
                className={`px-2.5 py-1 text-xs font-bold rounded-lg transition-colors ${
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
              <span
                className="text-[11px] font-semibold inline-flex items-center gap-1"
                style={{ color: 'var(--warning)' }}
              >
                <Lock className="w-3 h-3 shrink-0" />
                <span>四季锁定 78 全副</span>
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
            className={`px-3 py-1 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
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
                <div
                  className="divination-shuffle-card-left absolute w-14 shadow-lg"
                  style={{ aspectRatio: TAROT_CARD_ASPECT }}
                >
                  <TarotCardBack className="w-full h-full" />
                </div>
                <div
                  className="divination-shuffle-card-right absolute w-14 shadow-lg"
                  style={{ aspectRatio: TAROT_CARD_ASPECT }}
                >
                  <TarotCardBack className="w-full h-full" />
                </div>
                <div
                  className="divination-shuffle-card-center absolute w-14 shadow-xl"
                  style={{ aspectRatio: TAROT_CARD_ASPECT }}
                >
                  <TarotCardBack className="w-full h-full" />
                </div>
              </div>
              <p className="text-sm font-semibold m-0 oracle-accent-label">
                正在以大气随机数洗牌排阵…
              </p>
            </div>
          )}

          {phase === 'idle' && (
            <div className="flex flex-col items-center gap-3 py-3 text-center">
              <div className="flex items-center justify-center -space-x-5">
                <div
                  className="w-16 sm:w-20 shadow-md -rotate-6 overflow-hidden rounded-md"
                  style={{ aspectRatio: TAROT_CARD_ASPECT }}
                >
                  <TarotCardBack className="w-full h-full" />
                </div>
                <div
                  className="w-16 sm:w-20 shadow-lg z-10 overflow-hidden rounded-md"
                  style={{ aspectRatio: TAROT_CARD_ASPECT }}
                >
                  <TarotCardFace cardId={0} priority className="w-full h-full" />
                </div>
                <div
                  className="w-16 sm:w-20 shadow-md rotate-6 overflow-hidden rounded-md"
                  style={{ aspectRatio: TAROT_CARD_ASPECT }}
                >
                  <TarotCardBack className="w-full h-full" />
                </div>
              </div>
              <p className="text-xs sm:text-sm m-0 max-w-md" style={{ color: 'var(--fg-secondary)' }}>
                静心默念所问之事，可一键「自动抽牌」，或进入「全屏扇面手动选牌」亲手拨动翻牌（由大气随机数洗牌）。
              </p>
            </div>
          )}

          {(phase === 'dealing' || phase === 'flipping' || phase === 'revealed') &&
            stageCards.length > 0 && (
              <div className="w-full space-y-3">
                <SpreadBoard
                  deck="tarot"
                  spread={stageSpread}
                  cards={stageCards}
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
            <span>{cooldown ? '冷却中…' : isBusy ? '抽牌中…' : '自动抽牌'}</span>
          </button>

          {phase === 'shuffling' && (
            <button
              type="button"
              onClick={handleAbortDraw}
              className="skin-btn-ghost px-4 py-2.5 text-sm inline-flex items-center gap-1.5"
              style={{ borderColor: 'var(--danger)', color: 'var(--danger)' }}
            >
              <X className="w-4 h-4" />
              <span>中止请求</span>
            </button>
          )}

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
            <span>全屏扇面手动选牌</span>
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
          <div
            className="skin-card p-6 text-center text-xs sm:text-sm"
            style={{ color: 'var(--fg-muted)' }}
          >
            尚未抽牌。完成一次自动抽牌或全屏扇面选牌后，将在此保存牌阵记录并支持查看完整解牌。
          </div>
        ) : (
          <div className="space-y-3">
            {records.map((record, idx) => {
              const recSpread = getTarotSpread(record.spreadId);
              const summary = summarizeTarotSpread(record.cards);
              const badge =
                record.mode === 'manual' ? '手动翻牌' : '自动抽牌';
              const subtitle =
                record.mode === 'manual' &&
                record.shuffleSerials &&
                record.shuffleSerials.length > 0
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

      <DivinationSpreadSheet
        open={spreadSheetOpen}
        spreads={TAROT_SPREADS}
        selectedSpreadId={spreadId}
        intro={TAROT_INTRO}
        edition={TAROT_DECK_EDITION}
        deckSummaryLabel="78 张原型象征体系"
        onClose={() => setSpreadSheetOpen(false)}
        onSelectSpread={handleSelectSpread}
      />

      {drumOpen && (
        <CardDrumArena
          deck="tarot"
          spread={currentSpread}
          deckScope={currentSpread.requiresFullDeck ? 'full' : deckScope}
          allowReversed={allowReversed}
          onComplete={handleDrumComplete}
          onClose={() => setDrumOpen(false)}
        />
      )}
    </div>
  );
};
