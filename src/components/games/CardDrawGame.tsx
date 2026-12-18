import React, { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AlertCircle, Eye, Plus, RotateCcw, Shuffle, SlidersHorizontal, Sparkles, Trash2, X } from 'lucide-react';
import {
  applyCardOrder,
  generateSignedIntegers,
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

type DeckPhase = 'idle' | 'gathering' | 'shuffling' | 'dealt';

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
  const [shuffledDeck, setShuffledDeck] = useState<string[]>(DEFAULT_CARDS.map((c) => c.label));
  const [flippedSlots, setFlippedSlots] = useState<boolean[]>(new Array(DEFAULT_CARDS.length).fill(false));
  const [currentSignedResp, setCurrentSignedResp] = useState<SignedIntegersResponse | null>(null);
  const [pickedFirstSlot, setPickedFirstSlot] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [records, setRecords] = useState<CardDrawRecord[]>([]);
  const seqRef = useRef(1);

  const handleShuffleDeal = async () => {
    if (phase === 'gathering' || phase === 'shuffling') return;
    setError(null);

    const labels = options.map((o) => o.label.trim()).filter(Boolean);
    if (labels.length < 2 || labels.length > 12) {
      setError('抽卡选项需保持在 2–12 项之间。');
      return;
    }

    playCardFlip();
    setFlippedSlots(new Array(labels.length).fill(false));
    setPickedFirstSlot(null);
    setPhase('gathering');

    await new Promise((r) => setTimeout(r, 320));
    setPhase('shuffling');
    const riffleTimer = window.setInterval(() => playCardFlip(), 180);

    const startedAt = Date.now();
    try {
      // True random permutation without replacement from RANDOM.ORG
      const resp = await generateSignedIntegers(labels.length, 0, labels.length - 1, false);
      const elapsed = Date.now() - startedAt;
      if (elapsed < 780) {
        await new Promise((r) => setTimeout(r, 780 - elapsed));
      }
      window.clearInterval(riffleTimer);

      const ordered = applyCardOrder(labels, resp.data);
      setShuffledDeck(ordered);
      setCurrentSignedResp(resp);
      setFlippedSlots(new Array(ordered.length).fill(false));
      setPhase('dealt');
      playCardFlip();
    } catch (err) {
      window.clearInterval(riffleTimer);
      setPhase('idle');
      setError(err instanceof Error ? err.message : String(err));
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
    setPhase('idle');
    setCurrentSignedResp(null);
    setEditorOpen(false);
  };

  const allRevealed = phase === 'dealt' && flippedSlots.every(Boolean);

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
            disabled={phase === 'gathering' || phase === 'shuffling'}
            onClick={openEditor}
            className="skin-btn-ghost px-3 py-1.5 text-xs inline-flex items-center gap-1.5 shrink-0"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
            <span>编辑牌库 ({options.length} 张)</span>
          </button>
        </div>

        {/* Interactive Card Table */}
        <div className="skin-well p-4 sm:p-5 min-h-[250px] flex flex-col justify-between gap-4 overflow-hidden">
          <div className="flex items-center justify-between text-xs" style={{ color: 'var(--fg-muted)' }}>
            <span>
              {phase === 'idle'
                ? '点击下方「真随机洗牌发牌」开始本轮抽卡'
                : phase === 'gathering'
                  ? '正在收拢牌堆…'
                  : phase === 'shuffling'
                    ? '正在交错切牌并请求 RANDOM.ORG 全排列签名…'
                    : '洗牌完成！请点击任意卡牌 3D 翻面揭晓'}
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

          {/* Cards Grid / Shuffle Stack */}
          {phase === 'gathering' || phase === 'shuffling' ? (
            <div className="h-44 flex items-center justify-center relative">
              {options.slice(0, 6).map((item, idx) => {
                const isLeft = idx % 2 === 0;
                return (
                  <motion.div
                    key={item.id}
                    initial={{ scale: 0.95, opacity: 0.9 }}
                    animate={
                      phase === 'gathering'
                        ? { x: (idx - 2.5) * 3, y: -idx * 1.5, rotate: (idx - 2.5) * 2 }
                        : {
                            x: isLeft ? [-42, 16, -6, 0] : [42, -16, 6, 0],
                            y: [0, -8, 0],
                            rotate: isLeft ? [-10, 4, 0] : [10, -4, 0],
                          }
                    }
                    transition={
                      phase === 'shuffling'
                        ? { repeat: Infinity, duration: 0.56, delay: idx * 0.03 }
                        : { type: 'spring', stiffness: 360, damping: 26 }
                    }
                    className="w-24 h-34 rounded-xl shadow-xl absolute"
                  >
                    <CardBackArtwork backId={backId} />
                  </motion.div>
                );
              })}
            </div>
          ) : (
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2.5 sm:gap-3 place-items-center py-1">
              {(phase === 'dealt' ? shuffledDeck : options.map((o) => o.label)).map((label, idx) => {
                const isFlipped = phase === 'dealt' && flippedSlots[idx];
                const isFirstPick = pickedFirstSlot === idx;

                return (
                  <motion.button
                    key={`${idx}-${options.length}`}
                    type="button"
                    initial={{ opacity: 0, y: 16, scale: 0.9 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    transition={{
                      type: 'spring',
                      stiffness: 380,
                      damping: 26,
                      delay: phase === 'dealt' ? idx * 0.045 : 0,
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
                        <div className="text-[10px] font-mono-num opacity-45">SIGNED</div>
                      </div>
                    </div>
                  </motion.button>
                );
              })}
            </div>
          )}
        </div>

        <button
          type="button"
          disabled={phase === 'gathering' || phase === 'shuffling'}
          onClick={handleShuffleDeal}
          className="skin-btn-primary w-full py-3 text-base flex items-center justify-center gap-2"
        >
          {phase === 'gathering' || phase === 'shuffling' ? (
            <Sparkles className="w-4 h-4 animate-spin" />
          ) : (
            <Shuffle className="w-4 h-4" />
          )}
          <span>
            {phase === 'gathering' || phase === 'shuffling'
              ? '真随机洗牌发牌中…'
              : phase === 'dealt'
                ? '重新真随机洗牌发牌'
                : '开始真随机洗牌发牌'}
          </span>
        </button>

        {error && (
          <div className="text-xs sm:text-sm flex items-start gap-2" style={{ color: 'var(--danger)' }}>
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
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
                <div className="text-xs font-semibold" style={{ color: 'var(--danger)' }}>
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
