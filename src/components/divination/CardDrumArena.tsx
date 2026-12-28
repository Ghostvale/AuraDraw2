import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  ChevronLeft,
  ChevronRight,
  Layers,
  Loader2,
  RefreshCw,
  Shuffle,
  Sparkles,
  X,
} from 'lucide-react';
import { getLenormandCardMeta } from '../../data/lenormandDeckMeta';
import { getTarotCardMeta } from '../../data/tarotDeckMeta';
import {
  computeDrumRadius,
  computeReleaseVelocity,
  countCenterCrossings,
  createInitialDrumPhysicsState,
  getCenteredCardIndex,
  getVisibleDrumCards,
  isDrumSettled,
  normalizeAngle,
  shortestSignedAngleDeg,
  stepDrumPhysics,
  type DrumDragSample,
  type DrumPhysicsState,
} from '../../utils/cardDrumPhysics';
import { shuffleLenormandDrum, shuffleTarotDrum } from '../../utils/divinationCards';
import type {
  DivinationDeckId,
  DrawnLenormandCard,
  DrawnTarotCard,
  DrumCardSlot,
  LenormandSpreadDef,
  LenormandStyleId,
  TarotDeckScope,
  TarotSpreadDef,
  TarotStyleId,
} from '../../utils/divinationTypes';
import type { SignedMeta } from '../../utils/randomSigned';
import { playCardFlip, playClick, playDrumTick, playRevealChord } from '../../utils/sound';
import { DivinationFlipCard } from './DivinationFlipCard';
import { LenormandCardBack, LenormandCardFace } from './LenormandCardArtwork';
import { formatSlotShortLabel } from './SpreadBoard';
import { TarotCardBack, TarotCardFace } from './TarotCardArtwork';

export interface CardDrumResult {
  cards: (DrawnTarotCard | DrawnLenormandCard)[];
  meta: SignedMeta;
  shuffleSerials: number[];
}

export interface CardDrumArenaProps {
  deck: DivinationDeckId;
  spread: TarotSpreadDef | LenormandSpreadDef;
  tarotStyleId?: TarotStyleId;
  lenormandStyleId?: LenormandStyleId;
  deckScope?: TarotDeckScope;
  allowReversed?: boolean;
  onComplete: (result: CardDrumResult) => void;
  onClose: () => void;
}

interface PickedEntry {
  slotIndex: number;
  cardId: number;
  reversed: boolean;
}

const HALF_WINDOW = 10;
const CARD_WIDTH_MOBILE = 124;
const CARD_WIDTH_DESKTOP = 148;
const REVEAL_PAUSE_MS = 820;

const MemoTarotBack = React.memo(({ styleId }: { styleId: TarotStyleId }) => (
  <TarotCardBack styleId={styleId} className="w-full h-full" />
));

const MemoLenormandBack = React.memo(({ styleId }: { styleId: LenormandStyleId }) => (
  <LenormandCardBack styleId={styleId} className="w-full h-full" />
));

function getResponsiveCardWidth(): number {
  if (typeof window === 'undefined') return CARD_WIDTH_DESKTOP;
  return window.innerWidth < 640 ? CARD_WIDTH_MOBILE : CARD_WIDTH_DESKTOP;
}

export const CardDrumArena: React.FC<CardDrumArenaProps> = ({
  deck,
  spread,
  tarotStyleId = 'rws-1909',
  lenormandStyleId = 'blue-owl',
  deckScope = 'full',
  allowReversed = true,
  onComplete,
  onClose,
}) => {
  const isGrouped = Boolean(spread.grouped);
  const totalSlots = spread.cardCount;
  const cardAspect = deck === 'tarot' ? '200 / 320' : '200 / 300';

  const [cardWidth, setCardWidth] = useState<number>(getResponsiveCardWidth);
  const [shuffling, setShuffling] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // 单牌堆（普通塔罗 / 雷诺曼）与多牌堆（塔罗四季）状态
  const [flatDeck, setFlatDeck] = useState<DrumCardSlot[]>([]);
  const [groupDecks, setGroupDecks] = useState<Map<number, DrumCardSlot[]>>(() => new Map());
  const [activeSlotIndex, setActiveSlotIndex] = useState<number>(0);

  const [picked, setPicked] = useState<PickedEntry[]>([]);
  const [latestMeta, setLatestMeta] = useState<SignedMeta | null>(null);
  const [shuffleSerials, setShuffleSerials] = useState<number[]>([]);

  // 滚筒虚拟窗口中心索引 & 两步翻牌状态
  const [centerIdx, setCenterIdx] = useState<number>(0);
  const [focusedCardId, setFocusedCardId] = useState<number | null>(null);
  const [flippingCard, setFlippingCard] = useState<{
    slotIndex: number;
    card: DrumCardSlot;
    flipped: boolean;
  } | null>(null);

  const [reshuffleDialogOpen, setReshuffleDialogOpen] = useState(false);
  const [exitDialogOpen, setExitDialogOpen] = useState(false);

  const requestIdRef = useRef(0);
  const revealTimerRef = useRef<number | null>(null);
  const latestMetaRef = useRef<SignedMeta | null>(null);
  const shuffleSerialsRef = useRef<number[]>([]);

  const drumStateRef = useRef<DrumPhysicsState>(createInitialDrumPhysicsState(0));
  const lastFrameMsRef = useRef<number>(0);
  const rafRef = useRef<number | null>(null);
  const cardElsRef = useRef<Map<number, HTMLDivElement>>(new Map());
  const dragRef = useRef<{
    active: boolean;
    pointerId: number;
    startX: number;
    startRotDeg: number;
    lastX: number;
    moved: boolean;
    brakedOnDown: boolean;
    samples: DrumDragSample[];
  }>({
    active: false,
    pointerId: -1,
    startX: 0,
    startRotDeg: 0,
    lastX: 0,
    moved: false,
    brakedOnDown: false,
    samples: [],
  });

  latestMetaRef.current = latestMeta;
  shuffleSerialsRef.current = shuffleSerials;

  const pickedBySlot = useMemo(() => {
    const map = new Map<number, PickedEntry>();
    for (const entry of picked) {
      map.set(entry.slotIndex, entry);
    }
    return map;
  }, [picked]);

  const pickedCount = picked.length;
  const allPicked = pickedCount >= totalSlots;

  // 当前滚筒显示的牌堆（已过滤翻开后的牌）
  const activeDeck = useMemo<DrumCardSlot[]>(() => {
    if (isGrouped) {
      return groupDecks.get(activeSlotIndex) ?? [];
    }
    return flatDeck;
  }, [isGrouped, groupDecks, activeSlotIndex, flatDeck]);

  const activeDeckRef = useRef<DrumCardSlot[]>(activeDeck);
  activeDeckRef.current = activeDeck;

  const flatDeckRef = useRef<DrumCardSlot[]>(flatDeck);
  flatDeckRef.current = flatDeck;

  const radius = useMemo(
    () => computeDrumRadius(Math.max(activeDeck.length, 6), cardWidth),
    [activeDeck.length, cardWidth]
  );
  const radiusRef = useRef(radius);
  radiusRef.current = radius;

  const cardWidthRef = useRef(cardWidth);
  cardWidthRef.current = cardWidth;

  const focusedCardIdRef = useRef<number | null>(focusedCardId);
  focusedCardIdRef.current = focusedCardId;

  const flippingCardRef = useRef(flippingCard);
  flippingCardRef.current = flippingCard;

  const centerIdxRef = useRef(centerIdx);
  centerIdxRef.current = centerIdx;

  // 直接写 DOM transform，保证 60fps 丝滑无 SVG 重绘
  const applyDrumTransforms = useCallback((rotationDeg: number) => {
    const cards = activeDeckRef.current;
    const count = cards.length;
    if (count === 0) return;

    const stepDeg = 360 / count;
    const r = radiusRef.current;
    const focused = focusedCardIdRef.current;
    const flipping = flippingCardRef.current;
    const cWidth = cardWidthRef.current;

    cards.forEach((item, idx) => {
      const el = cardElsRef.current.get(item.cardId);
      if (!el) return;
      const relDeg = shortestSignedAngleDeg(rotationDeg + idx * stepDeg);
      const absRel = Math.abs(relDeg);
      const isFocused = focused !== null && item.cardId === focused;
      const isFlipping = flipping !== null && item.cardId === flipping.card.cardId;

      const liftY = isFlipping ? -26 : isFocused ? -20 : 0;
      const pushZ = isFlipping ? 42 : isFocused ? 18 : 0;
      const scale = isFlipping ? 1.09 : isFocused ? 1.06 : 1;
      const opacity = absRel > 112 ? 0 : Math.max(0.28, 1 - (absRel / 112) * 0.62);
      const zIndex = isFlipping ? 260 : isFocused ? 220 : Math.round(140 - absRel * 0.8);

      el.style.width = `${cWidth}px`;
      el.style.opacity = String(Number(opacity.toFixed(3)));
      el.style.zIndex = String(zIndex);
      el.style.transform = `translate(-50%, -50%) rotateY(${relDeg.toFixed(2)}deg) translateZ(${(r + pushZ).toFixed(1)}px) translateY(${liftY}px) scale(${scale})`;
    });
  }, []);

  const stopRaf = useCallback(() => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const ensureRaf = useCallback(() => {
    if (rafRef.current !== null) return;
    lastFrameMsRef.current = performance.now();

    const tick = (nowMs: number) => {
      const dtSec = Math.min(0.05, Math.max(0, (nowMs - lastFrameMsRef.current) / 1000));
      lastFrameMsRef.current = nowMs;

      const prev = drumStateRef.current;
      const next = stepDrumPhysics(prev, dtSec);
      drumStateRef.current = next;

      const count = activeDeckRef.current.length;
      if (count > 0) {
        const crossings = countCenterCrossings(prev.rotationDeg, next.rotationDeg, count);
        if (crossings > 0) {
          playDrumTick();
        }
        const nextCenter = getCenteredCardIndex(count, next.rotationDeg);
        if (nextCenter !== centerIdxRef.current) {
          centerIdxRef.current = nextCenter;
          setCenterIdx(nextCenter);
        }
      }

      applyDrumTransforms(next.rotationDeg);

      if (isDrumSettled(next)) {
        rafRef.current = null;
        return;
      }
      rafRef.current = window.requestAnimationFrame(tick);
    };

    rafRef.current = window.requestAnimationFrame(tick);
  }, [applyDrumTransforms]);

  // 窗口变化自适应卡片宽度
  useEffect(() => {
    const onResize = () => {
      setCardWidth(getResponsiveCardWidth());
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // 背景锁滚与在途请求清理
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      requestIdRef.current += 1;
      document.body.style.overflow = prevOverflow;
      stopRaf();
      if (revealTimerRef.current !== null) {
        window.clearTimeout(revealTimerRef.current);
        revealTimerRef.current = null;
      }
    };
  }, [stopRaf]);

  // 执行 RANDOM.ORG 真随机洗牌
  const runShuffle = useCallback(
    async (mode: 'full' | 'remaining') => {
      const requestId = ++requestIdRef.current;
      if (revealTimerRef.current !== null) {
        window.clearTimeout(revealTimerRef.current);
        revealTimerRef.current = null;
      }
      stopRaf();
      drumStateRef.current = createInitialDrumPhysicsState(0);
      centerIdxRef.current = 0;
      setCenterIdx(0);
      setFocusedCardId(null);
      setFlippingCard(null);
      setReshuffleDialogOpen(false);
      setError(null);
      setShuffling(true);

      const currentPicked = mode === 'remaining' ? picked : [];
      const excludeIds = currentPicked.map((p) => p.cardId);
      const pickedSlots = new Set(currentPicked.map((p) => p.slotIndex));
      const unpickedSlotIndices = spread.slots
        .map((s) => s.index)
        .filter((idx) => !pickedSlots.has(idx));

      try {
        if (deck === 'tarot') {
          const res = await shuffleTarotDrum(spread.id as Parameters<typeof shuffleTarotDrum>[0], {
            deckScope,
            allowReversed,
            excludeIds,
            unpickedSlotIndices: isGrouped ? unpickedSlotIndices : undefined,
          });
          if (requestId !== requestIdRef.current) return;

          if (mode === 'full') {
            setPicked([]);
          }

          if (isGrouped && res.groups) {
            setGroupDecks((prev) => {
              const next = mode === 'full' ? new Map<number, DrumCardSlot[]>() : new Map(prev);
              for (const g of res.groups!) {
                next.set(g.slotIndex, g.cards);
              }
              return next;
            });
            if (mode === 'full') {
              setActiveSlotIndex(spread.slots[0]?.index ?? 0);
            } else if (!unpickedSlotIndices.includes(activeSlotIndex) && unpickedSlotIndices.length > 0) {
              setActiveSlotIndex(unpickedSlotIndices[0]);
            }
          } else {
            setFlatDeck(res.cards);
            if (mode === 'full') {
              setActiveSlotIndex(spread.slots[0]?.index ?? 0);
            }
          }

          setLatestMeta(res.meta);
          setShuffleSerials((prev) => [...prev, res.meta.serialNumber]);
          setShuffling(false);
          playClick(760);
        } else {
          const res = await shuffleLenormandDrum(excludeIds);
          if (requestId !== requestIdRef.current) return;

          if (mode === 'full') {
            setPicked([]);
            setActiveSlotIndex(spread.slots[0]?.index ?? 0);
          }
          setFlatDeck(res.cards);
          setLatestMeta(res.meta);
          setShuffleSerials((prev) => [...prev, res.meta.serialNumber]);
          setShuffling(false);
          playClick(760);
        }
      } catch (err) {
        if (requestId !== requestIdRef.current) return;
        setError(err instanceof Error ? err.message : String(err));
        setShuffling(false);
      }
    },
    [
      activeSlotIndex,
      allowReversed,
      deck,
      deckScope,
      isGrouped,
      picked,
      spread.id,
      spread.slots,
      stopRaf,
    ]
  );

  // 进入舞台立即洗牌
  const didInitShuffleRef = useRef(false);
  useEffect(() => {
    if (didInitShuffleRef.current) return;
    didInitShuffleRef.current = true;
    void runShuffle('full');
  }, [runShuffle]);

  // 每次渲染后重新同步当前可见牌的 3D transform
  useEffect(() => {
    applyDrumTransforms(drumStateRef.current.rotationDeg);
  }, [applyDrumTransforms, activeDeck, centerIdx, focusedCardId, flippingCard, cardWidth, radius]);

  // 计算当前可视窗口（±10 张），并确保 focused / flipping 卡不会因边界而突然卸载
  const visibleItems = useMemo(() => {
    const count = activeDeck.length;
    if (count === 0) return [];
    const base = getVisibleDrumCards(count, -centerIdx * (360 / count), HALF_WINDOW);
    const seen = new Set(base.map((v) => v.index));
    const list = [...base];

    const ensureCardIncluded = (cardId: number | null) => {
      if (cardId === null) return;
      const idx = activeDeck.findIndex((c) => c.cardId === cardId);
      if (idx >= 0 && !seen.has(idx)) {
        seen.add(idx);
        list.push({ index: idx, relDeg: 0, isCentered: false, zIndex: 200, opacity: 1 });
      }
    };
    ensureCardIncluded(focusedCardId);
    ensureCardIncluded(flippingCard?.card.cardId ?? null);
    return list;
  }, [activeDeck, centerIdx, focusedCardId, flippingCard]);

  // 旋转至指定卡片索引（轻柔滑移或微调）
  const rotateToCardIndex = useCallback(
    (targetIdx: number) => {
      const count = activeDeckRef.current.length;
      if (count <= 0) return;
      const stepDeg = 360 / count;
      const targetRot = normalizeAngle(-targetIdx * stepDeg);
      stopRaf();
      drumStateRef.current = { rotationDeg: targetRot, angularVelDeg: 0 };
      centerIdxRef.current = targetIdx;
      setCenterIdx(targetIdx);
      playDrumTick();
      applyDrumTransforms(targetRot);
    },
    [applyDrumTransforms, stopRaf]
  );

  const nudge = useCallback(
    (dir: -1 | 1) => {
      if (shuffling || flippingCard || allPicked) return;
      const count = activeDeckRef.current.length;
      if (count <= 0) return;
      if (focusedCardIdRef.current !== null) {
        setFocusedCardId(null);
      }
      const nextIdx = (centerIdxRef.current + dir + count) % count;
      rotateToCardIndex(nextIdx);
    },
    [allPicked, flippingCard, rotateToCardIndex, shuffling]
  );

  // 执行第二步翻牌确认：真正写入托盘并推进下一牌位
  const confirmFlipCard = useCallback(
    (card: DrumCardSlot) => {
      if (shuffling || flippingCard || allPicked) return;

      // 确定目标牌位
      let targetSlot = activeSlotIndex;
      if (pickedBySlot.has(targetSlot)) {
        const nextEmpty = spread.slots.find((s) => !pickedBySlot.has(s.index));
        if (!nextEmpty) return;
        targetSlot = nextEmpty.index;
      }

      stopRaf();
      drumStateRef.current = { ...drumStateRef.current, angularVelDeg: 0 };

      // 若点击的牌不是中心牌，轻微对齐到中心以便正面清晰呈现
      const idx = activeDeckRef.current.findIndex((c) => c.cardId === card.cardId);
      if (idx >= 0) {
        const stepDeg = 360 / activeDeckRef.current.length;
        const targetRot = normalizeAngle(-idx * stepDeg);
        drumStateRef.current = { rotationDeg: targetRot, angularVelDeg: 0 };
        centerIdxRef.current = idx;
        setCenterIdx(idx);
      }

      setFocusedCardId(card.cardId);
      setFlippingCard({ slotIndex: targetSlot, card, flipped: false });
      playCardFlip();

      // 下一帧启动 3D 翻面动画
      window.requestAnimationFrame(() => {
        setFlippingCard((prev) => (prev ? { ...prev, flipped: true } : null));
      });

      revealTimerRef.current = window.setTimeout(() => {
        revealTimerRef.current = null;
        const nextEntry: PickedEntry = {
          slotIndex: targetSlot,
          cardId: card.cardId,
          reversed: card.reversed,
        };

        setPicked((prev) => {
          if (prev.some((p) => p.slotIndex === targetSlot)) return prev;
          const updated = [...prev, nextEntry];

          // 全部选满提示和弦
          if (updated.length >= totalSlots) {
            playRevealChord();
          }
          return updated;
        });

        const updatedPickedSlots = new Set<number>([
          ...picked.map((p) => p.slotIndex),
          targetSlot,
        ]);

        if (isGrouped) {
          // 分组模式：锁定当前组，自动滑向下一未选组
          const nextGroup = spread.slots.find((s) => !updatedPickedSlots.has(s.index));
          if (nextGroup) {
            setActiveSlotIndex(nextGroup.index);
            drumStateRef.current = createInitialDrumPhysicsState(0);
            centerIdxRef.current = 0;
            setCenterIdx(0);
          }
        } else {
          // 常规模式：在 updater 外计算剩余牌堆与指针状态，避免 StrictMode 副作用
          const nextDeck = flatDeckRef.current.filter((c) => c.cardId !== card.cardId);
          const nextIdx =
            nextDeck.length > 0 ? Math.min(centerIdxRef.current, nextDeck.length - 1) : 0;
          const nextStep = nextDeck.length > 0 ? 360 / nextDeck.length : 0;
          flatDeckRef.current = nextDeck;
          drumStateRef.current = createInitialDrumPhysicsState(normalizeAngle(-nextIdx * nextStep));
          centerIdxRef.current = nextIdx;
          setFlatDeck(nextDeck);
          setCenterIdx(nextIdx);
          const nextSlot = spread.slots.find((s) => !updatedPickedSlots.has(s.index));
          if (nextSlot) {
            setActiveSlotIndex(nextSlot.index);
          }
        }

        setFocusedCardId(null);
        setFlippingCard(null);
      }, REVEAL_PAUSE_MS);
    },
    [
      activeSlotIndex,
      allPicked,
      flippingCard,
      isGrouped,
      picked,
      pickedBySlot,
      shuffling,
      spread.slots,
      stopRaf,
      totalSlots,
    ]
  );

  // 点击可见卡片（旋转中只刹停；停稳后首次浮起聚焦，二次点击翻开）
  const handleCardTap = useCallback(
    (card: DrumCardSlot) => {
      if (shuffling || flippingCard || allPicked) return;
      if (dragRef.current.brakedOnDown || dragRef.current.moved) return;

      if (!isDrumSettled(drumStateRef.current)) {
        stopRaf();
        drumStateRef.current = { ...drumStateRef.current, angularVelDeg: 0 };
        return;
      }

      if (focusedCardIdRef.current === card.cardId) {
        confirmFlipCard(card);
      } else {
        playClick(740);
        setFocusedCardId(card.cardId);
        // 轻微将聚焦卡转到靠中视野
        const idx = activeDeckRef.current.findIndex((c) => c.cardId === card.cardId);
        if (idx >= 0) {
          const stepDeg = 360 / activeDeckRef.current.length;
          const relDeg = shortestSignedAngleDeg(drumStateRef.current.rotationDeg + idx * stepDeg);
          if (Math.abs(relDeg) > 12) {
            rotateToCardIndex(idx);
          }
        }
      }
    },
    [allPicked, confirmFlipCard, flippingCard, rotateToCardIndex, shuffling, stopRaf]
  );

  // 指针拖拽惯性控制
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (shuffling || flippingCard || allPicked) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;

    const wasSpinning = !isDrumSettled(drumStateRef.current);
    if (wasSpinning) {
      stopRaf();
      drumStateRef.current = { ...drumStateRef.current, angularVelDeg: 0 };
    }

    dragRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startRotDeg: drumStateRef.current.rotationDeg,
      lastX: e.clientX,
      moved: false,
      brakedOnDown: wasSpinning,
      samples: [{ rotationDeg: drumStateRef.current.rotationDeg, timeMs: performance.now() }],
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag.active || drag.pointerId !== e.pointerId) return;

    const dx = e.clientX - drag.startX;
    if (!drag.moved && Math.abs(dx) > 6) {
      drag.moved = true;
      // 开始拖拽时取消聚焦，避免误翻
      if (focusedCardIdRef.current !== null && !flippingCardRef.current) {
        setFocusedCardId(null);
      }
      e.currentTarget.setPointerCapture?.(e.pointerId);
    }

    if (!drag.moved) return;
    drag.lastX = e.clientX;

    // 灵敏度按半径换算为真实圆周角
    const degPerPx = (180 / Math.PI) / Math.max(120, radiusRef.current * 0.92);
    const prevRot = drumStateRef.current.rotationDeg;
    const nextRot = normalizeAngle(drag.startRotDeg + dx * degPerPx);
    drumStateRef.current = { rotationDeg: nextRot, angularVelDeg: 0 };

    const count = activeDeckRef.current.length;
    if (count > 0) {
      if (countCenterCrossings(prevRot, nextRot, count) > 0) {
        playDrumTick();
      }
      const nextCenter = getCenteredCardIndex(count, nextRot);
      if (nextCenter !== centerIdxRef.current) {
        centerIdxRef.current = nextCenter;
        setCenterIdx(nextCenter);
      }
    }

    applyDrumTransforms(nextRot);

    const nowMs = performance.now();
    drag.samples.push({ rotationDeg: nextRot, timeMs: nowMs });
    if (drag.samples.length > 16) {
      drag.samples.splice(0, drag.samples.length - 16);
    }
  };

  const handlePointerUpOrCancel = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag.active || drag.pointerId !== e.pointerId) return;
    drag.active = false;

    if (drag.moved) {
      const vel = computeReleaseVelocity(drag.samples, performance.now());
      if (Math.abs(vel) > 0) {
        drumStateRef.current = { ...drumStateRef.current, angularVelDeg: vel };
        ensureRaf();
      }
    }

    // 延迟复位 click 抑制标记，确保同一次 pointerup 不会触发子卡片 onClick
    window.setTimeout(() => {
      dragRef.current.moved = false;
      dragRef.current.brakedOnDown = false;
    }, 40);
  };

  // 桌面滚轮旋转
  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (shuffling || flippingCard || allPicked) return;
    const count = activeDeckRef.current.length;
    if (count <= 0) return;

    const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    if (Math.abs(delta) < 1) return;

    if (focusedCardIdRef.current !== null) {
      setFocusedCardId(null);
    }
    const prevRot = drumStateRef.current.rotationDeg;
    const step = Math.max(-28, Math.min(28, -delta * 0.24));
    const nextRot = normalizeAngle(prevRot + step);
    drumStateRef.current = { rotationDeg: nextRot, angularVelDeg: -delta * 1.1 };

    if (countCenterCrossings(prevRot, nextRot, count) > 0) {
      playDrumTick();
    }
    const nextCenter = getCenteredCardIndex(count, nextRot);
    if (nextCenter !== centerIdxRef.current) {
      centerIdxRef.current = nextCenter;
      setCenterIdx(nextCenter);
    }
    applyDrumTransforms(nextRot);
    ensureRaf();
  };

  // 点击重洗按钮
  const handleReshuffleClick = () => {
    if (shuffling || flippingCard) return;
    playClick(700);
    if (pickedCount === 0 || allPicked) {
      void runShuffle('full');
    } else {
      setReshuffleDialogOpen(true);
    }
  };

  // 点击关闭退出
  const handleRequestClose = useCallback(() => {
    if (pickedCount > 0 && !allPicked) {
      playClick(600);
      setExitDialogOpen(true);
      return;
    }
    playClick(600);
    onClose();
  }, [allPicked, onClose, pickedCount]);

  // Esc 键盘支持
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (reshuffleDialogOpen) {
        setReshuffleDialogOpen(false);
        return;
      }
      if (exitDialogOpen) {
        setExitDialogOpen(false);
        return;
      }
      handleRequestClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [exitDialogOpen, handleRequestClose, reshuffleDialogOpen]);

  const handleFinish = () => {
    if (!allPicked || !latestMetaRef.current) return;
    playRevealChord();
    const ordered = [...picked]
      .sort((a, b) => a.slotIndex - b.slotIndex)
      .map((item) =>
        deck === 'tarot'
          ? ({
              slotIndex: item.slotIndex,
              cardId: item.cardId,
              reversed: item.reversed,
            } satisfies DrawnTarotCard)
          : ({
              slotIndex: item.slotIndex,
              cardId: item.cardId,
            } satisfies DrawnLenormandCard)
      );

    onComplete({
      cards: ordered,
      meta: latestMetaRef.current,
      shuffleSerials: shuffleSerialsRef.current,
    });
  };

  const focusedCardObj = useMemo(
    () =>
      focusedCardId !== null
        ? activeDeck.find((c) => c.cardId === focusedCardId) ?? null
        : null,
    [activeDeck, focusedCardId]
  );

  const activeSlotDef =
    spread.slots.find((s) => s.index === activeSlotIndex) ?? spread.slots[0];

  const getShortCardName = (cardId: number, reversed: boolean) => {
    if (deck === 'tarot') {
      const m = getTarotCardMeta(cardId);
      return `${m.nameZh}${reversed ? '·逆' : '·正'}`;
    }
    const m = getLenormandCardMeta(cardId);
    return `${String(m.id).padStart(2, '0')} ${m.nameZh}`;
  };

  return (
    <div
      className="fixed inset-0 z-50 card-drum-backdrop flex flex-col justify-between overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label={`${spread.name}全屏滚筒选牌`}
    >
      {/* 顶部栏：标题 + 牌位/分组托盘 + 重洗/关闭 */}
      <header className="pt-safe px-3 sm:px-5 pt-2.5 pb-2 space-y-2.5 shrink-0 border-b border-white/10 bg-black/20 backdrop-blur-sm">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Layers className="w-4 h-4 shrink-0 text-amber-300" />
            <div className="min-w-0">
              <div className="text-sm sm:text-base font-bold truncate">
                {spread.name} · 3D 滚筒选牌
              </div>
              <div className="text-[11px] text-white/65 truncate font-mono-num">
                已选 {pickedCount}/{totalSlots}
                {shuffleSerials.length > 0 && ` · 洗牌 SN:${shuffleSerials[shuffleSerials.length - 1]}`}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              disabled={shuffling || Boolean(flippingCard)}
              onClick={handleReshuffleClick}
              className="px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-semibold border border-white/20 bg-white/10 hover:bg-white/15 disabled:opacity-45 inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Shuffle className="w-3.5 h-3.5" />
              <span>重新洗牌</span>
            </button>

            <button
              type="button"
              onClick={handleRequestClose}
              className="w-8 h-8 rounded-lg border border-white/20 bg-white/10 hover:bg-white/15 flex items-center justify-center cursor-pointer transition-colors"
              aria-label="退出选牌"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 牌位 / 四季分组槽位托盘 */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {spread.slots.map((slot) => {
            const entry = pickedBySlot.get(slot.index);
            const isActive = !allPicked && slot.index === activeSlotIndex;
            const canSwitch = isGrouped && !entry && !shuffling && !flippingCard;

            return (
              <button
                key={slot.index}
                type="button"
                disabled={!canSwitch && !isActive}
                onClick={() => {
                  if (!canSwitch || slot.index === activeSlotIndex) return;
                  playClick(720);
                  stopRaf();
                  drumStateRef.current = createInitialDrumPhysicsState(0);
                  centerIdxRef.current = 0;
                  setCenterIdx(0);
                  setFocusedCardId(null);
                  setActiveSlotIndex(slot.index);
                }}
                className={`card-drum-slot-chip px-2.5 py-1.5 shrink-0 text-left flex items-center gap-1.5 ${
                  canSwitch ? 'cursor-pointer' : 'cursor-default'
                }`}
                data-active={isActive ? 'true' : 'false'}
                data-picked={entry ? 'true' : 'false'}
              >
                <span className="text-[10px] font-mono-num opacity-75">
                  {entry ? <Check className="w-3 h-3 text-emerald-300" /> : slot.index + 1}
                </span>
                <div className="min-w-0">
                  <div className="text-[11px] font-bold leading-tight whitespace-nowrap">
                    {formatSlotShortLabel(spread.id, slot.label)}
                  </div>
                  <div className="text-[10px] leading-tight opacity-75 whitespace-nowrap">
                    {entry
                      ? getShortCardName(entry.cardId, entry.reversed)
                      : isGrouped && slot.pool
                        ? `剩 ${groupDecks.get(slot.index)?.length ?? 0} 张`
                        : '待翻开'}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </header>

      {/* 中部 3D 圆环滚筒舞台 */}
      <main
        className="card-drum-stage relative flex-1 min-h-0 flex flex-col items-center justify-center"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUpOrCancel}
        onPointerCancel={handlePointerUpOrCancel}
        onWheel={handleWheel}
      >
        {/* 中心聚焦提示线 */}
        {!shuffling && !error && !allPicked && (
          <div className="absolute top-3 left-1/2 -translate-x-1/2 z-30 pointer-events-none flex flex-col items-center gap-1">
            <div className="px-3 py-1 rounded-full bg-black/45 border border-amber-300/30 text-[11px] text-amber-100 whitespace-nowrap backdrop-blur-sm">
              {isGrouped && activeSlotDef.pool
                ? `正在抽取：${activeSlotDef.label} · 剩余 ${activeDeck.length} 张`
                : `当前牌位 ${activeSlotDef.index + 1}：${activeSlotDef.label} · 剩余 ${activeDeck.length} 张`}
            </div>
          </div>
        )}

        {/* 洗牌加载态 */}
        {shuffling && (
          <div className="flex flex-col items-center gap-3 px-6 text-center z-20">
            <div className="relative h-24 w-24 flex items-center justify-center">
              <div
                className="divination-shuffle-card-left absolute w-12 rounded-md border border-amber-200/40 bg-indigo-950/90 shadow-lg"
                style={{ aspectRatio: cardAspect }}
              />
              <div
                className="divination-shuffle-card-right absolute w-12 rounded-md border border-amber-200/40 bg-indigo-950/90 shadow-lg"
                style={{ aspectRatio: cardAspect }}
              />
              <div
                className="divination-shuffle-card-center absolute w-12 rounded-md border border-amber-300/70 bg-slate-900 flex items-center justify-center shadow-xl"
                style={{ aspectRatio: cardAspect }}
              >
                <Loader2 className="w-5 h-5 animate-spin text-amber-300" />
              </div>
            </div>
            <div className="text-sm font-bold text-amber-100">
              正在向 RANDOM.ORG 请求大气真随机洗牌…
            </div>
            <p className="text-xs text-white/60 m-0 max-w-xs">
              {isGrouped
                ? '正在独立洗匀权杖 / 圣杯 / 宝剑 / 星币 / 大阿卡那 5 组牌堆与正逆位'
                : deck === 'tarot'
                  ? `正在真随机洗匀 ${deckScope === 'major' ? '22 张大阿卡那' : '78 张全副塔罗'}排位`
                  : '正在真随机洗匀 36 张雷诺曼卡排位'}
            </p>
          </div>
        )}

        {/* 洗牌出错态 */}
        {!shuffling && error && (
          <div className="z-20 w-[min(90vw,420px)] min-w-0 p-5 rounded-2xl bg-black/55 border border-red-400/40 text-center space-y-3">
            <div className="flex items-start gap-2 text-left text-xs sm:text-sm text-red-200 min-w-0">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-400" />
              <span className="min-w-0 flex-1 break-words [overflow-wrap:anywhere]">{error}</span>
            </div>
            <button
              type="button"
              onClick={() => void runShuffle(pickedCount > 0 ? 'remaining' : 'full')}
              className="px-4 py-2 rounded-xl bg-amber-400 text-zinc-950 font-bold text-xs sm:text-sm inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              <span>重试洗牌</span>
            </button>
          </div>
        )}

        {/* 全部完成预览 */}
        {!shuffling && !error && allPicked && (
          <div className="z-20 px-4 text-center space-y-4 max-w-md">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/45 text-emerald-200 text-xs font-bold">
              <Check className="w-3.5 h-3.5" />
              <span>全部 {totalSlots} 个牌位已翻开完毕</span>
            </div>
            <div className="text-lg sm:text-xl font-display font-bold text-amber-50">
              选牌已定，点击下方生成牌阵与签名记录
            </div>
            <div className="flex flex-wrap justify-center gap-2">
              {[...picked]
                .sort((a, b) => a.slotIndex - b.slotIndex)
                .map((p) => {
                  const slot = spread.slots.find((s) => s.index === p.slotIndex);
                  return (
                    <span
                      key={p.slotIndex}
                      className="px-2.5 py-1 rounded-lg bg-white/10 border border-white/20 text-xs"
                    >
                      {slot?.label.split(' · ')[0]}：{getShortCardName(p.cardId, p.reversed)}
                    </span>
                  );
                })}
            </div>
          </div>
        )}

        {/* 3D 垂直圆环滚筒主体（仅渲染视窗 ±10 张） */}
        {!shuffling && !error && !allPicked && activeDeck.length > 0 && (
          <div
            className="card-drum-cylinder w-full h-[310px] sm:h-[360px]"
            style={{
              transform: `translateZ(${-radius}px)`,
            }}
          >
            {visibleItems.map((vis) => {
              const card = activeDeck[vis.index];
              if (!card) return null;
              const isFocused = focusedCardId === card.cardId;
              const isFlipping = flippingCard?.card.cardId === card.cardId;
              const flipped = isFlipping ? flippingCard.flipped : false;

              return (
                <div
                  key={card.cardId}
                  ref={(el) => {
                    if (el) {
                      cardElsRef.current.set(card.cardId, el);
                    } else {
                      cardElsRef.current.delete(card.cardId);
                    }
                  }}
                  className="card-drum-item cursor-pointer"
                  style={{ width: `${cardWidth}px` }}
                >
                  <div
                    className="card-drum-card-shell"
                    data-focused={isFocused || isFlipping ? 'true' : 'false'}
                  >
                    <DivinationFlipCard
                      flipped={flipped}
                      aspectRatio={cardAspect}
                      durationMs={520}
                      onClick={() => handleCardTap(card)}
                      ariaLabel={
                        flipped
                          ? getShortCardName(card.cardId, card.reversed)
                          : isFocused
                            ? '已选中此牌，再次点击翻开'
                            : '未翻开的卡牌，点击选中'
                      }
                      back={
                        deck === 'tarot' ? (
                          <MemoTarotBack styleId={tarotStyleId} />
                        ) : (
                          <MemoLenormandBack styleId={lenormandStyleId} />
                        )
                      }
                      front={
                        deck === 'tarot' ? (
                          <TarotCardFace
                            cardId={card.cardId}
                            styleId={tarotStyleId}
                            reversed={card.reversed}
                            className="w-full h-full"
                          />
                        ) : (
                          <LenormandCardFace
                            cardId={card.cardId}
                            styleId={lenormandStyleId}
                            className="w-full h-full"
                          />
                        )
                      }
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* 翻牌揭晓浮标 */}
        {flippingCard?.flipped && (
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-30 pointer-events-none px-4 py-1.5 rounded-full bg-black/75 border border-amber-300/60 text-amber-100 text-xs sm:text-sm font-bold whitespace-nowrap shadow-xl">
            {getShortCardName(flippingCard.card.cardId, flippingCard.card.reversed)}
          </div>
        )}
      </main>

      {/* 底部操作区 */}
      <footer className="pb-safe px-4 pt-2.5 pb-4 shrink-0 border-t border-white/10 bg-black/25 backdrop-blur-sm">
        <div className="max-w-lg mx-auto flex flex-col items-center gap-2.5">
          {!allPicked ? (
            <>
              <div className="w-full flex items-center justify-center gap-2.5">
                <button
                  type="button"
                  disabled={shuffling || Boolean(flippingCard) || activeDeck.length === 0}
                  onClick={() => nudge(-1)}
                  className="w-10 h-10 rounded-xl border border-white/20 bg-white/10 hover:bg-white/15 disabled:opacity-40 flex items-center justify-center cursor-pointer shrink-0"
                  aria-label="向左拨动一张"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>

                <button
                  type="button"
                  disabled={shuffling || Boolean(flippingCard) || !focusedCardObj}
                  onClick={() => focusedCardObj && confirmFlipCard(focusedCardObj)}
                  className="flex-1 max-w-[260px] py-2.5 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-zinc-950 font-bold text-sm disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>
                    {flippingCard
                      ? '正在翻牌…'
                      : focusedCardObj
                        ? '翻开这张牌'
                        : '先点击一张背面牌'}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={shuffling || Boolean(flippingCard) || activeDeck.length === 0}
                  onClick={() => nudge(1)}
                  className="w-10 h-10 rounded-xl border border-white/20 bg-white/10 hover:bg-white/15 disabled:opacity-40 flex items-center justify-center cursor-pointer shrink-0"
                  aria-label="向右拨动一张"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </div>
              <p className="text-[11px] text-white/60 text-center m-0">
                单指左右拨动圆环选牌 · 轻触刹停 · 停稳点牌浮起，再点或按按钮翻开确认
              </p>
            </>
          ) : (
            <button
              type="button"
              onClick={handleFinish}
              className="w-full max-w-xs py-3 px-6 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-zinc-950 font-bold text-sm sm:text-base inline-flex items-center justify-center gap-2 cursor-pointer shadow-lg transition-colors"
            >
              <Check className="w-5 h-5" />
              <span>完成选牌并生成结果</span>
            </button>
          )}
        </div>
      </footer>

      {/* 重新洗牌二次选择弹层 */}
      {reshuffleDialogOpen && (
        <div className="fixed inset-0 z-60 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-2xl bg-[#191c26] border border-white/15 p-5 space-y-4 text-white shadow-2xl">
            <div className="space-y-1">
              <h3 className="text-base font-bold m-0">重新洗牌</h3>
              <p className="text-xs text-white/70 m-0 leading-relaxed">
                你已翻开 {pickedCount}/{totalSlots} 张牌，请选择重洗方式：
              </p>
            </div>
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => void runShuffle('remaining')}
                className="w-full py-2.5 px-3.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-zinc-950 font-bold text-sm cursor-pointer transition-colors"
              >
                保留已选，重洗剩余牌（推荐）
              </button>
              <button
                type="button"
                onClick={() => void runShuffle('full')}
                className="w-full py-2.5 px-3.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/20 text-white font-semibold text-sm cursor-pointer transition-colors"
              >
                清空已选，全部重洗
              </button>
              <button
                type="button"
                onClick={() => setReshuffleDialogOpen(false)}
                className="w-full py-2 px-3 rounded-xl text-xs text-white/70 hover:text-white cursor-pointer"
              >
                取消
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 已选部分牌退出二次确认弹层 */}
      {exitDialogOpen && (
        <div className="fixed inset-0 z-60 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-2xl bg-[#191c26] border border-white/15 p-5 space-y-4 text-white shadow-2xl">
            <div className="space-y-1">
              <h3 className="text-base font-bold m-0">放弃当前选牌？</h3>
              <p className="text-xs text-white/70 m-0 leading-relaxed">
                已翻开的 {pickedCount} 张牌尚未生成结果记录，退出后将不会保存本次抽牌。
              </p>
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setExitDialogOpen(false)}
                className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold cursor-pointer"
              >
                继续选牌
              </button>
              <button
                type="button"
                onClick={() => {
                  setExitDialogOpen(false);
                  onClose();
                }}
                className="px-4 py-2 rounded-xl bg-red-500 hover:bg-red-400 text-white text-xs font-bold cursor-pointer"
              >
                确定退出
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
