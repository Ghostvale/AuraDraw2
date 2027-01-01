import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AlertCircle, Eye, Plus, RotateCcw, Shuffle, SlidersHorizontal, Sparkles, Trash2, X } from 'lucide-react';
import {
  applyCardOrder,
  generateSignedIntegers,
  isRequestAbortedError,
  type SignedIntegersResponse,
} from '../../utils/randomSigned';
import { CARD_BACKS, CardBackArtwork, type CardBackId } from './CardBackArtwork';
import { SignatureCard } from '../SignatureCard';
import { playCardFlip, playClick, playRevealChord } from '../../utils/sound';

interface CardItemOption {
  id: string;
  label: string;
}

const DEFAULT_CARDS: CardItemOption[] = [
  { id: 'c1', label: '大吉 · 万事顺遂' },
  { id: 'c2', label: '免洗碗券 ×1' },
  { id: 'c3', label: '请客喝奶茶' },
  { id: 'c4', label: '再来一局' },
  { id: 'c5', label: '今日锦鲤' },
  { id: 'c6', label: '真心话一题' },
];

type DeckPhase = 'idle' | 'gathering' | 'shuffling' | 'dealing' | 'dealt';

interface CardDrawRecord {
  id: string;
  seqNumber: number;
  slotIndex: number;
  pickedLabel: string;
  backId: CardBackId;
  resp: SignedIntegersResponse;
}

export const CardDrawGame: React.FC = () => {
  const [options, setOptions] = useState<CardItemOption[]>(DEFAULT_CARDS);
  const [draftOptions, setDraftOptions] = useState<CardItemOption[]>(DEFAULT_CARDS);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editorError, setEditorError] = useState<string | null>(null);

  const [backId, setBackId] = useState<CardBackId>('poker');
  const [phase, setPhase] = useState<DeckPhase>('idle');
  const [dealtCount, setDealtCount] = useState<number>(DEFAULT_CARDS.length);
  const [dealRunId, setDealRunId] = useState(0);
  const [shuffledDeck, setShuffledDeck] = useState<string[]>(DEFAULT_CARDS.map((c) => c.label));
  const [flippedSlots, setFlippedSlots] = useState<boolean[]>(new Array(DEFAULT_CARDS.length).fill(false));
  const [currentSignedResp, setCurrentSignedResp] = useState<SignedIntegersResponse | null>(null);
  const [pickedFirstSlot, setPickedFirstSlot] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [records, setRecords] = useState<CardDrawRecord[]>([]);
  const seqRef = useRef(1);
  const runTokenRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);
  const riffleTimerRef = useRef<number | null>(null);

  const clearRiffleTimer = () => {
    if (riffleTimerRef.current !== null) {
      window.clearInterval(riffleTimerRef.current);
      riffleTimerRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      runTokenRef.current += 1;
      abortRef.current?.abort();
      abortRef.current = null;
      clearRiffleTimer();
    };
  }, []);

  const handleAbortRequest = () => {
    playClick(600);
    runTokenRef.current += 1;
    abortRef.current?.abort();
    abortRef.current = null;
    clearRiffleTimer();
    setPhase('idle');
  };

  const isBusy = phase === 'gathering' || phase === 'shuffling' || phase === 'dealing';

  const handleShuffleDeal = async () => {
    if (isBusy) return;
    setError(null);

    const labels = options.map((o) => o.label.trim()).filter(Boolean);
    if (labels.length < 2 || labels.length > 12) {
      setError('抽卡选项需保持在 2–12 项之间。');
      return;
    }

    abortRef.current?.abort();
    const ac = new AbortController();
    abortRef.current = ac;
    clearRiffleTimer();

    const token = ++runTokenRef.current;
    playCardFlip();
    setFlippedSlots(new Array(labels.length).fill(false));
    setPickedFirstSlot(null);

    // Phase 1: 收拢牌堆（所有牌向中心收拢成一叠）
    setPhase('gathering');
    const apiPromise = generateSignedIntegers(labels.length, 0, labels.length - 1, false, {
      signal: ac.signal,
    });
    // Prevent unhandled promise rejection if aborted or failed during pre-await animation
    apiPromise.catch(() => {});

    try {
      await new Promise((r) => setTimeout(r, 420));
      if (runTokenRef.current !== token) return;

      // Phase 2: 分叠切牌 / 交错洗牌
      setPhase('shuffling');
      playCardFlip();
      riffleTimerRef.current = window.setInterval(() => playCardFlip(), 165);

      const shuffleStart = Date.now();
      const resp = await apiPromise;
      if (runTokenRef.current !== token) {
        clearRiffleTimer();
        return;
      }

      const elapsed = Date.now() - shuffleStart;
      if (elapsed < 900) {
        await new Promise((r) => setTimeout(r, 900 - elapsed));
      }
      clearRiffleTimer();
      if (runTokenRef.current !== token) return;

      const ordered = applyCardOrder(labels, resp.data);
      setShuffledDeck(ordered);
      setCurrentSignedResp(resp);
      setFlippedSlots(new Array(ordered.length).fill(false));

      // Phase 3: 从牌堆一张张发下去
      setDealtCount(0);
      setDealRunId((r) => r + 1);
      setPhase('dealing');

      for (let i = 1; i <= ordered.length; i++) {
        await new Promise((r) => setTimeout(r, i === 1 ? 80 : 120));
        if (runTokenRef.current !== token) return;
        setDealtCount(i);
        playCardFlip();
      }

      await new Promise((r) => setTimeout(r, 260));
      if (runTokenRef.current !== token) return;
      setPhase('dealt');
    } catch (err) {
      clearRiffleTimer();
      if (runTokenRef.current !== token || isRequestAbortedError(err)) return;
      setPhase('idle');
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      if (abortRef.current === ac) {
        abortRef.current = null;
      }
    }
  };

  const handleFlipCard = (slotIdx: number) => {
    if (phase !== 'dealt' || flippedSlots[slotIdx] || !currentSignedResp) return;
    playCardFlip();
    playRevealChord();

    setFlippedSlots((prev) => prev.map((v, i) => (i === slotIdx ? true : v)));
    if (pickedFirstSlot === null) {
      setPickedFirstSlot(slotIdx);
    }

    const seq = seqRef.current++;
    setRecords((prev) => [
      {
        id: `card-${Date.now()}-${seq}`,
        seqNumber: seq,
        slotIndex: slotIdx + 1,
        pickedLabel: shuffledDeck[slotIdx] ?? '',
        backId,
        resp: currentSignedResp,
      },
      ...prev,
    ]);
  };

  const handleRevealAll = () => {
    if (phase !== 'dealt') return;
    playCardFlip();
    setFlippedSlots((prev) => prev.map(() => true));
  };

  const openEditor = () => {
    playClick(700);
    setDraftOptions(options.map((o) => ({ ...o })));
    setEditorError(null);
    setEditorOpen(true);
  };

  const saveEditor = () => {
    const cleaned = draftOptions
      .map((o) => ({ id: o.id, label: o.label.trim() }))
      .filter((o) => o.label.length > 0);
    if (cleaned.length < 2) {
      setEditorError('抽卡至少需要 2 个非空卡面内容。');
      return;
    }
    if (cleaned.length > 12) {
      setEditorError('抽卡最多支持 12 张牌。');
      return;
    }
    playClick(800);
    setOptions(cleaned);
    setShuffledDeck(cleaned.map((c) => c.label));
    setFlippedSlots(new Array(cleaned.length).fill(false));
    setDealtCount(cleaned.length);
    setPhase('idle');
    setCurrentSignedResp(null);
    setEditorOpen(false);
  };

  const allRevealed = phase === 'dealt' && flippedSlots.every(Boolean);
  const deckLabels = phase === 'dealing' || phase === 'dealt' ? shuffledDeck : options.map((o) => o.label);
  const remainingInShoe = Math.max(0, deckLabels.length - dealtCount);

  return (
    <div className="space-y-4">
      <div className="skin-card p-5 space-y-4">
        {/* Card Back Style Bar + Options Editor */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="max-w-full min-w-0 flex items-center gap-1.5 flex-nowrap overflow-x-auto overflow-y-hidden no-scrollbar touch-pan-x overscroll-x-contain overscroll-y-none py-1.5 px-1 -mx-1">
            {CARD_BACKS.map((cb) => (
              <button
                key={cb.id}
                type="button"
                onClick={() => {
                  playCardFlip();
                  setBackId(cb.id);
                }}
                className={`px-2.5 py-1 text-xs font-semibold shrink-0 cursor-pointer ${
                  backId === cb.id ? 'skin-btn-primary' : 'skin-btn-ghost'
                }`}
              >
                {cb.name}
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={isBusy}
            onClick={openEditor}
            className="skin-btn-ghost px-3 py-1.5 text-xs inline-flex items-center gap-1.5 shrink-0"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
            <span>编辑牌库 ({options.length} 张)</span>
          </button>
        </div>

        {/* Interactive Card Table */}
        <div className="skin-well p-4 sm:p-5 min-h-[268px] flex flex-col justify-between gap-4 overflow-hidden relative">
          <div className="flex items-center justify-between text-xs" style={{ color: 'var(--fg-muted)' }}>
            <span>
              {phase === 'idle'
                ? '点击下方「洗牌发牌」以大气随机数开始本轮抽卡'
                : phase === 'gathering'
                  ? '正在收拢全部卡牌成叠…'
                  : phase === 'shuffling'
                    ? '正在以大气随机数交错洗牌…'
                    : phase === 'dealing'
                      ? `正在逐张发牌（${dealtCount} / ${deckLabels.length}）…`
                      : '发牌完成！请点击任意卡牌 3D 翻面揭晓'}
            </span>

            {phase === 'dealt' && !allRevealed && (
              <button
                type="button"
                onClick={handleRevealAll}
                className="skin-btn-ghost px-2.5 py-1 text-xs inline-flex items-center gap-1 shrink-0"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>翻开全部</span>
              </button>
            )}
          </div>

          {/* Phase 1 & 2: 收拢成堆 → 交错洗牌 */}
          {phase === 'gathering' || phase === 'shuffling' ? (
            <div className="h-48 flex items-center justify-center relative">
              {options.slice(0, Math.min(8, options.length)).map((item, idx, arr) => {
                const mid = (arr.length - 1) / 2;
                const spreadX = (idx - mid) * 34;
                const isLeftHalf = idx % 2 === 0;
                return (
                  <motion.div
                    key={item.id}
                    initial={{
                      x: spreadX,
                      y: (idx % 3 - 1) * 18,
                      rotate: (idx - mid) * 6,
                      scale: 0.92,
                    }}
                    animate={
                      phase === 'gathering'
                        ? {
                            x: (idx - mid) * 1.4,
                            y: -idx * 1.6,
                            rotate: (idx - mid) * 0.8,
                            scale: 1,
                          }
                        : {
                            x: isLeftHalf ? [0, -52, -46, 0] : [0, 52, 46, 0],
                            y: [-idx * 1.5, -idx * 1.5 - 10, -idx * 1.5 - 4, -idx * 1.5],
                            rotate: isLeftHalf ? [0, -11, -5, 0] : [0, 11, 5, 0],
                            scale: [1, 1.03, 1.01, 1],
                          }
                    }
                    transition={
                      phase === 'shuffling'
                        ? {
                            repeat: Infinity,
                            duration: 0.54,
                            delay: idx * 0.025,
                            ease: 'easeInOut',
                          }
                        : { type: 'spring', stiffness: 320, damping: 26 }
                    }
                    className="w-24 aspect-[5/7] rounded-xl shadow-xl absolute"
                    style={{ zIndex: idx + 1 }}
                  >
                    <CardBackArtwork backId={backId} />
                  </motion.div>
                );
              })}
            </div>
          ) : (
            <div className="space-y-3">
              {/* 发牌阶段顶部可见「剩余牌堆」，每发一张厚度递减 */}
              <AnimatePresence>
                {phase === 'dealing' && remainingInShoe > 0 && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.85, y: -6 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.75, y: -12 }}
                    transition={{ duration: 0.22 }}
                    className="flex items-center justify-center pt-1 pb-2"
                  >
                    <div className="relative w-16 aspect-[5/7]">
                      {Array.from({ length: Math.min(remainingInShoe, 5) }).map((_, stackIdx) => (
                        <div
                          key={stackIdx}
                          className="absolute inset-0 rounded-lg shadow-md"
                          style={{
                            transform: `translate(${stackIdx * 1.2}px, ${-stackIdx * 2}px)`,
                          }}
                        >
                          <CardBackArtwork backId={backId} />
                        </div>
                      ))}
                      <span className="absolute -right-7 top-1/2 -translate-y-1/2 text-[11px] font-mono-num font-bold skin-badge px-1.5 py-0.5">
                        ×{remainingInShoe}
                      </span>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* 卡牌台面网格（发牌阶段一张张从上方发牌堆飞入） */}
              <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2.5 sm:gap-3 place-items-center py-1">
                {deckLabels.map((label, idx) => {
                  const isVisible = phase !== 'dealing' || idx < dealtCount;
                  const isFlipped = phase === 'dealt' && flippedSlots[idx];
                  const isFirstPick = pickedFirstSlot === idx;

                  // 计算每张牌相对网格中轴的水平偏移，让飞入轨迹真实指向顶部牌堆
                  const colOffset = ((idx % 3) - 1) * -42;

                  if (!isVisible) {
                    return (
                      <div
                        key={`placeholder-${idx}`}
                        className="w-full max-w-[108px] aspect-[5/7] rounded-xl border border-dashed opacity-20"
                        style={{ borderColor: 'var(--fg-muted)' }}
                      />
                    );
                  }

                  return (
                    <motion.button
                      key={`${dealRunId}-${idx}-${options.length}`}
                      type="button"
                      initial={
                        phase === 'dealing'
                          ? { opacity: 0.2, x: colOffset, y: -110, rotate: colOffset > 0 ? 14 : -14, scale: 0.68 }
                          : { opacity: 1, x: 0, y: 0, rotate: 0, scale: 1 }
                      }
                      animate={{ opacity: 1, x: 0, y: 0, rotate: 0, scale: 1 }}
                      transition={{
                        type: 'spring',
                        stiffness: 340,
                        damping: 25,
                      }}
                      onClick={() => handleFlipCard(idx)}
                      disabled={phase !== 'dealt' || isFlipped}
                      className="w-full max-w-[108px] aspect-[5/7] perspective-1000 cursor-pointer disabled:cursor-default group"
                    >
                      <div
                        className="relative w-full h-full preserve-3d transition-transform duration-500"
                        style={{
                          transform: isFlipped ? 'rotateY(180deg)' : 'rotateY(0deg)',
                        }}
                      >
                        {/* Back Face */}
                        <div className="absolute inset-0 backface-hidden rounded-xl shadow-md overflow-hidden transition-transform group-hover:-translate-y-1">
                          <CardBackArtwork backId={backId} />
                          <span className="absolute bottom-1.5 right-2 text-[10px] font-mono-num font-bold px-1.5 py-0.2 rounded-xs bg-black/60 text-white">
                            #{idx + 1}
                          </span>
                        </div>

                        {/* Front Revealed Face */}
                        <div
                          className="absolute inset-0 backface-hidden rounded-xl p-2.5 flex flex-col items-center justify-between text-center shadow-lg"
                          style={{
                            transform: 'rotateY(180deg)',
                            background: '#fffdf9',
                            color: '#18181b',
                            border: `2px solid ${isFirstPick ? 'var(--accent)' : '#d4d4d8'}`,
                          }}
                        >
                          <div className="w-full flex items-center justify-between text-[10px] font-mono-num opacity-60">
                            <span>#{idx + 1}</span>
                            {isFirstPick && (
                              <span
                                className="px-1 rounded-xs font-sans font-bold"
                                style={{ background: 'var(--accent)', color: 'var(--accent-fg)' }}
                              >
                                首抽
                              </span>
                            )}
                          </div>
                          <div className="font-bold text-xs sm:text-sm leading-snug break-words px-0.5">
                            {label}
                          </div>
                          <div className="text-[10px] font-mono-num opacity-45">DRAWN</div>
                        </div>
                      </div>
                    </motion.button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={isBusy}
            onClick={() => void handleShuffleDeal()}
            className="skin-btn-primary flex-1 min-w-[160px] py-3 text-base flex items-center justify-center gap-2"
          >
            {isBusy ? <Sparkles className="w-4 h-4 animate-spin" /> : <Shuffle className="w-4 h-4" />}
            <span>
              {phase === 'gathering'
                ? '正在收拢牌堆…'
                : phase === 'shuffling'
                  ? '正在洗牌采样中…'
                  : phase === 'dealing'
                    ? '正在逐张发牌…'
                    : phase === 'dealt'
                      ? '重新洗牌发牌'
                      : '开始洗牌发牌'}
            </span>
          </button>

          {(phase === 'gathering' || phase === 'shuffling') && (
            <button
              type="button"
              onClick={handleAbortRequest}
              className="skin-btn-ghost py-3 px-4 text-sm font-bold inline-flex items-center justify-center gap-1.5 shrink-0"
              style={{ borderColor: 'var(--danger)', color: 'var(--danger)' }}
            >
              <X className="w-4 h-4" />
              <span>中止请求</span>
            </button>
          )}
        </div>

        {error && (
          <div className="w-full min-w-0 max-w-full overflow-hidden text-xs sm:text-sm flex items-start gap-2" style={{ color: 'var(--danger)' }}>
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span className="min-w-0 flex-1 break-words [overflow-wrap:anywhere]">{error}</span>
          </div>
        )}
      </div>

      {/* Picked Card History */}
      <div className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <span className="text-sm font-bold">翻牌记录 ({records.length})</span>
          {records.length > 0 && (
            <button
              type="button"
              onClick={() => {
                playClick(520);
                setRecords([]);
                seqRef.current = 1;
              }}
              className="skin-btn-ghost px-2.5 py-1 text-xs inline-flex items-center gap-1"
              style={{ color: 'var(--danger)' }}
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>清空</span>
            </button>
          )}
        </div>

        {records.map((rec, idx) => (
          <SignatureCard
            key={rec.id}
            seqNumber={rec.seqNumber}
            badge={`第 ${rec.slotIndex} 号牌位`}
            meta={rec.resp}
            highlight={idx === 0}
            onDelete={() => setRecords((prev) => prev.filter((x) => x.id !== rec.id))}
          >
            <div className="skin-well p-3 flex items-center gap-3">
              <div className="w-9 h-12 rounded-md overflow-hidden shrink-0 shadow-xs">
                <CardBackArtwork backId={rec.backId} />
              </div>
              <div className="font-bold text-base sm:text-lg">{rec.pickedLabel}</div>
            </div>
          </SignatureCard>
        ))}
      </div>

      {/* Card Deck Editor Modal */}
      <AnimatePresence>
        {editorOpen && (
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/60 backdrop-blur-xs"
              onClick={() => setEditorOpen(false)}
            />
            <motion.div
              initial={{ opacity: 0, y: 36 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 24 }}
              className="relative z-10 w-full sm:max-w-lg skin-card p-5 pb-safe max-h-[88dvh] overflow-y-auto space-y-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-display font-bold text-base">编辑抽卡牌面 (2–12 张，等概率无放回)</h3>
                <button
                  type="button"
                  onClick={() => setEditorOpen(false)}
                  className="skin-btn-ghost w-8 h-8 flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                {draftOptions.map((item, idx) => (
                  <div key={item.id} className="flex items-center gap-2">
                    <span className="text-xs font-mono-num w-6 opacity-60">#{idx + 1}</span>
                    <input
                      type="text"
                      value={item.label}
                      placeholder={`牌面 ${idx + 1}`}
                      onChange={(e) => {
                        const val = e.target.value;
                        setDraftOptions((prev) =>
                          prev.map((r) => (r.id === item.id ? { ...r, label: val } : r))
                        );
                      }}
                      className="skin-input flex-1 px-3 py-1.5 text-sm"
                    />
                    <button
                      type="button"
                      disabled={draftOptions.length <= 2}
                      onClick={() => setDraftOptions((prev) => prev.filter((r) => r.id !== item.id))}
                      className="p-1.5 opacity-70 hover:opacity-100 disabled:opacity-25 cursor-pointer"
                      style={{ color: 'var(--danger)' }}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>

              {editorError && (
                <div className="w-full min-w-0 max-w-full break-words [overflow-wrap:anywhere] text-xs font-semibold" style={{ color: 'var(--danger)' }}>
                  {editorError}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={draftOptions.length >= 12}
                    onClick={() =>
                      setDraftOptions((prev) => [
                        ...prev,
                        { id: `c-${Date.now()}`, label: `新卡牌 ${prev.length + 1}` },
                      ])
                    }
                    className="skin-btn-ghost px-3 py-1.5 text-xs inline-flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>新增卡牌</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setDraftOptions(DEFAULT_CARDS.map((c) => ({ ...c })))}
                    className="skin-btn-ghost px-2.5 py-1.5 text-xs inline-flex items-center gap-1"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>恢复默认</span>
                  </button>
                </div>

                <button type="button" onClick={saveEditor} className="skin-btn-primary px-5 py-2 text-xs">
                  保存牌库
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
