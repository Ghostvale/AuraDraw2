import React from 'react';
import {
  LENORMAND_CARD_ASPECT,
  getLenormandCardMeta,
} from '../../data/lenormandDeckMeta';
import {
  TAROT_CARD_ASPECT,
  getTarotCardMeta,
} from '../../data/tarotDeckMeta';
import type {
  DivinationDeckId,
  DrawnLenormandCard,
  DrawnTarotCard,
  LenormandPolarity,
  LenormandSpreadDef,
  TarotSpreadDef,
} from '../../utils/divinationTypes';
import { DivinationFlipCard } from './DivinationFlipCard';
import { LenormandCardBack, LenormandCardFace } from './LenormandCardArtwork';
import { TarotCardBack, TarotCardFace } from './TarotCardArtwork';

export const POLARITY_META: Record<
  LenormandPolarity,
  { label: string; shortLabel: string; color: string }
> = {
  positive: { label: '吉象', shortLabel: '吉', color: 'var(--success)' },
  neutral: { label: '中性', shortLabel: '中', color: 'var(--accent-secondary)' },
  negative: { label: '警示', shortLabel: '慎', color: 'var(--warning)' },
};

const SUIT_COLOR_MAP = {
  hearts: '#c82824',
  diamonds: '#c82824',
  spades: '#1e293b',
  clubs: '#1e293b',
} as const;

const COL_SHORT_MAP: Record<string, string> = {
  过去: '过',
  现在: '现',
  未来: '未',
};

/** 保留九宫格行列语义的紧凑短标（避免截断丢失 过/现/未 区分） */
export function formatSlotShortLabel(spreadId: string, slotLabel: string): string {
  const parts = slotLabel.split(' · ');
  if (spreadId === 'box-9' && parts.length === 2) {
    if (parts[0] === '中心') return '中心';
    const colShort = COL_SHORT_MAP[parts[1]] ?? parts[1];
    return `${parts[0]}·${colShort}`;
  }
  return parts[0];
}

function mapSafeY(y: number, spreadId: string): number {
  switch (spreadId) {
    case 'two-choices':
      // 将 16 / 50 / 84 对称映射至 17.5 / 50 / 82.5，显著释放三行间距
      return 50 + ((y - 50) / 34) * 32.5;
    case 'four-seasons':
    case 'box-9':
      return 4 + (y / 100) * 90;
    default:
      return 3 + (y / 100) * 88;
  }
}

interface SpreadBoardProps {
  deck: DivinationDeckId;
  spread: TarotSpreadDef | LenormandSpreadDef;
  cards: readonly (DrawnTarotCard | DrawnLenormandCard)[];
  flippedSlotIndices?: ReadonlySet<number>;
  dealtSlotIndices?: ReadonlySet<number>;
  activeSlotIndex?: number | null;
  compact?: boolean;
  showLabels?: boolean;
  onCardClick?: (slotIndex: number, cardId: number, reversed: boolean) => void;
}

function getCardLayout(spreadId: string, compact: boolean): {
  widthPct: number;
  maxWidthPx: number;
  minWidthPx: number;
  stageAspect: string;
  stageMaxWidthPx: number;
} {
  switch (spreadId) {
    case 'single':
      return {
        widthPct: compact ? 36 : 34,
        maxWidthPx: compact ? 108 : 168,
        minWidthPx: compact ? 76 : 110,
        stageAspect: compact ? '4 / 3.6' : '4 / 3.3',
        stageMaxWidthPx: 360,
      };
    case 'three-time':
      return {
        widthPct: 24,
        maxWidthPx: compact ? 92 : 132,
        minWidthPx: compact ? 60 : 72,
        stageAspect: compact ? '16 / 11.4' : '16 / 10.6',
        stageMaxWidthPx: 620,
      };
    case 'two-choices':
      return {
        widthPct: 15.5,
        maxWidthPx: compact ? 64 : 84,
        minWidthPx: 42,
        stageAspect: compact ? '1 / 1.56' : '1 / 1.5',
        stageMaxWidthPx: compact ? 400 : 480,
      };
    case 'four-seasons':
      return {
        widthPct: 14.8,
        maxWidthPx: compact ? 64 : 86,
        minWidthPx: 42,
        stageAspect: compact ? '1 / 1.56' : '1 / 1.5',
        stageMaxWidthPx: compact ? 420 : 500,
      };
    case 'line-3':
      return {
        widthPct: 24.5,
        maxWidthPx: compact ? 94 : 136,
        minWidthPx: compact ? 62 : 74,
        stageAspect: compact ? '16 / 10.6' : '16 / 9.8',
        stageMaxWidthPx: 620,
      };
    case 'line-5':
      return {
        widthPct: 16.2,
        maxWidthPx: compact ? 72 : 108,
        minWidthPx: compact ? 42 : 44,
        stageAspect: compact ? '16 / 9.8' : '16 / 8.8',
        stageMaxWidthPx: 660,
      };
    case 'box-9':
      return {
        widthPct: 16.2,
        maxWidthPx: compact ? 68 : 96,
        minWidthPx: compact ? 42 : 44,
        stageAspect: compact ? '1 / 1.44' : '1 / 1.4',
        stageMaxWidthPx: compact ? 420 : 540,
      };
    default:
      return {
        widthPct: 20,
        maxWidthPx: 112,
        minWidthPx: 56,
        stageAspect: '4 / 3',
        stageMaxWidthPx: 560,
      };
  }
}

function renderConnectorLines(
  spread: TarotSpreadDef | LenormandSpreadDef
): React.ReactNode {
  const stroke = 'color-mix(in srgb, var(--fg-muted) 28%, transparent)';
  const y = (raw: number) => mapSafeY(raw, spread.id);

  if (spread.id === 'two-choices') {
    const s0 = spread.slots[0];
    const s1 = spread.slots[1];
    const s2 = spread.slots[2];
    const s3 = spread.slots[3];
    const s4 = spread.slots[4];
    if (!s0 || !s1 || !s2 || !s3 || !s4) return null;
    return (
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className="absolute inset-0 w-full h-full pointer-events-none"
        aria-hidden="true"
      >
        <path
          d={`M ${s0.x} ${y(s0.y)} L ${s1.x} ${y(s1.y)} L ${s3.x} ${y(s3.y)} M ${s0.x} ${y(s0.y)} L ${s2.x} ${y(s2.y)} L ${s4.x} ${y(s4.y)}`}
          fill="none"
          stroke={stroke}
          strokeWidth="0.6"
          strokeDasharray="1.8 1.6"
        />
      </svg>
    );
  }
  if (spread.id === 'four-seasons') {
    return (
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className="absolute inset-0 w-full h-full pointer-events-none"
        aria-hidden="true"
      >
        <path
          d={`M 50 ${y(16)} L 82 ${y(50)} L 50 ${y(84)} L 18 ${y(50)} Z M 50 ${y(16)} L 50 ${y(84)} M 18 ${y(50)} L 82 ${y(50)}`}
          fill="none"
          stroke={stroke}
          strokeWidth="0.55"
          strokeDasharray="1.6 1.6"
        />
      </svg>
    );
  }
  if (spread.id === 'three-time' || spread.id === 'line-3' || spread.id === 'line-5') {
    const startX = spread.id === 'line-5' ? 10 : 18;
    const endX = spread.id === 'line-5' ? 90 : 82;
    const lineY = y(50);
    return (
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className="absolute inset-0 w-full h-full pointer-events-none"
        aria-hidden="true"
      >
        <line
          x1={startX}
          y1={lineY}
          x2={endX}
          y2={lineY}
          stroke={stroke}
          strokeWidth="0.55"
          strokeDasharray="1.8 1.5"
        />
      </svg>
    );
  }
  if (spread.id === 'box-9') {
    const r1 = y(18);
    const r2 = y(50);
    const r3 = y(82);
    return (
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className="absolute inset-0 w-full h-full pointer-events-none"
        aria-hidden="true"
      >
        <path
          d={`M 18 ${r1} L 82 ${r1} M 18 ${r2} L 82 ${r2} M 18 ${r3} L 82 ${r3} M 18 ${r1} L 18 ${r3} M 50 ${r1} L 50 ${r3} M 82 ${r1} L 82 ${r3}`}
          fill="none"
          stroke={stroke}
          strokeWidth="0.45"
          strokeDasharray="1.5 1.5"
        />
      </svg>
    );
  }
  return null;
}

export const SpreadBoard: React.FC<SpreadBoardProps> = ({
  deck,
  spread,
  cards,
  flippedSlotIndices,
  dealtSlotIndices,
  activeSlotIndex = null,
  compact = false,
  showLabels = true,
  onCardClick,
}) => {
  const bySlot = new Map<number, DrawnTarotCard | DrawnLenormandCard>();
  for (const card of cards) {
    bySlot.set(card.slotIndex, card);
  }

  const layout = getCardLayout(spread.id, compact);
  const isDense =
    spread.id === 'box-9' ||
    spread.id === 'four-seasons' ||
    spread.id === 'line-5' ||
    spread.id === 'two-choices';
  const cardAspect = deck === 'tarot' ? TAROT_CARD_ASPECT : LENORMAND_CARD_ASPECT;

  return (
    <div
      className={`spread-board-surface ${compact ? 'px-2 pt-2 pb-3.5 sm:px-3 sm:pt-3 sm:pb-4' : 'px-2 pt-2.5 pb-4 sm:px-4 sm:pt-4 sm:pb-5'}`}
      role="group"
      aria-label={`${spread.name}牌阵`}
    >
      <div
        className="relative w-full mx-auto"
        style={{
          aspectRatio: layout.stageAspect,
          maxWidth: `${layout.stageMaxWidthPx}px`,
        }}
      >
        {renderConnectorLines(spread)}

        {spread.slots.map((slot) => {
          const drawn = bySlot.get(slot.index);
          const isDealt = dealtSlotIndices ? dealtSlotIndices.has(slot.index) : Boolean(drawn);
          const isFlipped = flippedSlotIndices ? flippedSlotIndices.has(slot.index) : Boolean(drawn);
          const isReversed = Boolean(drawn && 'reversed' in drawn && drawn.reversed);
          const isActive = activeSlotIndex === slot.index;
          const clickable = Boolean(onCardClick && drawn && isFlipped);
          const safeY = mapSafeY(slot.y, spread.id);
          const labelAbove =
            spread.id === 'two-choices' && (slot.index === 3 || slot.index === 4);

          const tarotMeta =
            deck === 'tarot' && drawn ? getTarotCardMeta(drawn.cardId) : null;
          const lenormandMeta =
            deck === 'lenormand' && drawn ? getLenormandCardMeta(drawn.cardId) : null;

          const cardLabel = tarotMeta
            ? `${tarotMeta.nameZh}${isReversed ? '（逆位）' : '（正位）'}`
            : lenormandMeta
              ? `${String(lenormandMeta.id).padStart(2, '0')} ${lenormandMeta.nameZh} ${lenormandMeta.playingCard.label}`
              : slot.label;

          const labelNode = showLabels ? (
            <div
              className={`${labelAbove ? 'mb-2' : 'mt-1'} flex flex-col items-center gap-0.5 w-max max-w-[145%] pointer-events-none`}
            >
              <span
                className={`spread-board-label px-1.5 py-0.5 leading-tight text-center whitespace-nowrap font-semibold ${
                  compact || isDense ? 'text-[8.5px] sm:text-[10px]' : 'text-[10px] sm:text-xs'
                }`}
              >
                <span className="opacity-65 mr-0.5 font-mono-num">{slot.index + 1}</span>
                {formatSlotShortLabel(spread.id, slot.label)}
              </span>

              {isFlipped && (tarotMeta || lenormandMeta) && (
                <span
                  className={`text-center leading-tight truncate max-w-full font-bold ${
                    compact || isDense ? 'text-[8.5px] sm:text-[10px]' : 'text-[10px] sm:text-xs'
                  }`}
                  style={{ color: 'var(--fg-primary)' }}
                >
                  {tarotMeta ? (
                    tarotMeta.nameZh
                  ) : lenormandMeta ? (
                    <span className="inline-flex items-center gap-0.5">
                      {!isDense && !compact && (
                        <span className="font-mono-num opacity-70">
                          {String(lenormandMeta.id).padStart(2, '0')}
                        </span>
                      )}
                      <span>{lenormandMeta.nameZh}</span>
                      {!compact && !isDense && (
                        <span
                          className="font-mono-num text-[9px] px-0.5 rounded bg-white/85"
                          style={{
                            color: SUIT_COLOR_MAP[lenormandMeta.playingCard.suit],
                          }}
                        >
                          {lenormandMeta.playingCard.label}
                        </span>
                      )}
                    </span>
                  ) : null}
                </span>
              )}
            </div>
          ) : null;

          return (
            <div
              key={slot.index}
              className={`spread-board-slot flex flex-col items-center ${
                clickable ? 'spread-board-slot-clickable cursor-pointer' : ''
              }`}
              data-dealt={isDealt ? 'true' : 'false'}
              data-active={isActive ? 'true' : 'false'}
              style={{
                left: `${slot.x}%`,
                top: `${safeY}%`,
                width: `${layout.widthPct}%`,
                maxWidth: `${layout.maxWidthPx}px`,
                minWidth: `${layout.minWidthPx}px`,
                zIndex: isActive ? 25 : 10 + Math.round(slot.y / 10),
              }}
            >
              {labelAbove && labelNode}

              {/* 卡面区域 */}
              <div className="spread-board-card-frame relative w-full">
                {drawn ? (
                  <DivinationFlipCard
                    flipped={isFlipped}
                    aspectRatio={cardAspect}
                    durationMs={460}
                    ariaLabel={`${slot.index + 1}. ${slot.label}：${isFlipped ? cardLabel : '未翻开'}`}
                    onClick={
                      clickable
                        ? () => onCardClick?.(slot.index, drawn.cardId, isReversed)
                        : undefined
                    }
                    back={
                      deck === 'tarot' ? (
                        <TarotCardBack priority={!compact} className="w-full h-full" />
                      ) : (
                        <LenormandCardBack priority={!compact} className="w-full h-full" />
                      )
                    }
                    front={
                      deck === 'tarot' ? (
                        <TarotCardFace
                          cardId={drawn.cardId}
                          reversed={isReversed}
                          priority={!compact}
                          className="w-full h-full"
                        />
                      ) : (
                        <LenormandCardFace
                          cardId={drawn.cardId}
                          priority={!compact}
                          className="w-full h-full"
                        />
                      )
                    }
                  />
                ) : (
                  <div
                    className="w-full border border-dashed flex items-center justify-center text-[10px] font-bold"
                    style={{
                      aspectRatio: cardAspect,
                      borderColor: 'var(--border-strong)',
                      borderRadius: '8px',
                      color: 'var(--fg-muted)',
                      background: 'color-mix(in srgb, var(--bg-card) 45%, transparent)',
                    }}
                  >
                    {slot.index + 1}
                  </div>
                )}

                {/* 塔罗正逆位徽标 */}
                {isFlipped && deck === 'tarot' && drawn && (
                  <span
                    className="absolute -top-1.5 -right-1.5 text-[9px] sm:text-[10px] font-bold px-1.5 py-0.5 leading-none shadow-sm pointer-events-none"
                    style={{
                      borderRadius: '9999px',
                      background: isReversed ? 'var(--warning)' : 'var(--success)',
                      color: '#ffffff',
                    }}
                  >
                    {isReversed ? '逆' : '正'}
                  </span>
                )}

                {/* 雷诺曼极性角标 */}
                {isFlipped && deck === 'lenormand' && lenormandMeta && (
                  <span
                    className="absolute -top-1.5 -right-1.5 text-[9px] sm:text-[10px] font-bold px-1.5 py-0.5 leading-none shadow-sm pointer-events-none"
                    style={{
                      borderRadius: '9999px',
                      background: POLARITY_META[lenormandMeta.polarity].color,
                      color: '#ffffff',
                    }}
                    title={POLARITY_META[lenormandMeta.polarity].label}
                  >
                    {POLARITY_META[lenormandMeta.polarity].shortLabel}
                  </span>
                )}
              </div>

              {!labelAbove && labelNode}
            </div>
          );
        })}
      </div>
    </div>
  );
};
