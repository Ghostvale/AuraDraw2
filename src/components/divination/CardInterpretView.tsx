import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Briefcase,
  Check,
  Clock,
  Compass,
  Copy,
  Eye,
  Heart,
  HelpCircle,
  Layers,
  Loader2,
  RefreshCw,
  Sparkles,
  Wallet,
  X,
} from 'lucide-react';
import {
  DEFAULT_LENORMAND_STYLE_ID,
  getLenormandSpread,
  isLenormandStyleId,
} from '../../data/lenormandDeckMeta';
import {
  DEFAULT_TAROT_STYLE_ID,
  getTarotSpread,
  isTarotStyleId,
} from '../../data/tarotDeckMeta';
import { copyToClipboard } from '../../utils/clipboard';
import {
  buildDivinationCardHash,
  buildLenormandReadingStructure,
  loadReadingRecord,
  summarizeTarotSpread,
} from '../../utils/divinationCards';
import {
  getCachedLenormandDataset,
  getCachedTarotDataset,
  loadLenormandDataset,
  loadTarotDataset,
} from '../../utils/divinationLoader';
import type {
  DivinationCardRoute,
  DrawnLenormandCard,
  DrawnTarotCard,
  LenormandCardDetail,
  LenormandDataset,
  LenormandReadingRecord,
  TarotCardDetail,
  TarotDataset,
  TarotElement,
  TarotReadingRecord,
} from '../../utils/divinationTypes';
import { playClick } from '../../utils/sound';
import { LenormandCardFace } from './LenormandCardArtwork';
import { POLARITY_META, SpreadBoard } from './SpreadBoard';
import { TarotCardFace } from './TarotCardArtwork';

const ELEMENT_COLORS: Record<TarotElement, string> = {
  火: '#e05a2b',
  水: '#2563eb',
  风: '#0d9488',
  土: '#a16207',
};

interface CardInterpretViewProps {
  route: DivinationCardRoute;
  onBack: () => void;
}

export const CardInterpretView: React.FC<CardInterpretViewProps> = ({
  route,
  onBack,
}) => {
  const isTarot = route.deck === 'tarot';
  const [tarotData, setTarotData] = useState<TarotDataset | null>(() =>
    isTarot ? getCachedTarotDataset() : null
  );
  const [lenormandData, setLenormandData] = useState<LenormandDataset | null>(() =>
    !isTarot ? getCachedLenormandDataset() : null
  );
  const [loading, setLoading] = useState<boolean>(
    isTarot ? !getCachedTarotDataset() : !getCachedLenormandDataset()
  );
  const [error, setError] = useState<string | null>(null);
  const [retryNonce, setRetryNonce] = useState(0);
  const [copied, setCopied] = useState(false);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  const tarotRecord = useMemo<TarotReadingRecord | null>(
    () =>
      route.deck === 'tarot' && route.view === 'interpret'
        ? loadReadingRecord('tarot', route.recordId)
        : null,
    [route]
  );

  const lenormandRecord = useMemo<LenormandReadingRecord | null>(
    () =>
      route.deck === 'lenormand' && route.view === 'interpret'
        ? loadReadingRecord('lenormand', route.recordId)
        : null,
    [route]
  );

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = 0;
    }
  }, [route]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        playClick(600);
        onBack();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onBack]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    setError(null);

    if (route.deck === 'tarot') {
      const cached = getCachedTarotDataset();
      if (cached) {
        setTarotData(cached);
        setLoading(false);
        return;
      }
      setLoading(true);
      loadTarotDataset()
        .then((ds) => {
          if (cancelled) return;
          setTarotData(ds);
          setLoading(false);
        })
        .catch((err) => {
          if (cancelled) return;
          setError(err instanceof Error ? err.message : String(err));
          setLoading(false);
        });
    } else {
      const cached = getCachedLenormandDataset();
      if (cached) {
        setLenormandData(cached);
        setLoading(false);
        return;
      }
      setLoading(true);
      loadLenormandDataset()
        .then((ds) => {
          if (cancelled) return;
          setLenormandData(ds);
          setLoading(false);
        })
        .catch((err) => {
          if (cancelled) return;
          setError(err instanceof Error ? err.message : String(err));
          setLoading(false);
        });
    }

    return () => {
      cancelled = true;
    };
  }, [route.deck, retryNonce]);

  const jumpToSlot = (slotIndex: number) => {
    playClick(680);
    const el = document.getElementById(`card-interpret-slot-${slotIndex}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleCopyText = async () => {
    playClick(760);
    const lines: string[] = [];

    if (route.deck === 'tarot' && tarotData) {
      const cards: DrawnTarotCard[] =
        route.view === 'interpret' && tarotRecord
          ? tarotRecord.cards
          : route.view === 'card'
            ? [{ slotIndex: 0, cardId: route.cardId, reversed: route.reversed }]
            : [];
      const spread =
        route.view === 'interpret' && tarotRecord
          ? getTarotSpread(tarotRecord.spreadId)
          : null;
      lines.push(`AuraDraw · 塔罗解牌${spread ? ` · ${spread.name}` : ''}`);
      for (const drawn of cards) {
        const detail = tarotData.cards[drawn.cardId];
        if (!detail) continue;
        const slot = spread?.slots.find((s) => s.index === drawn.slotIndex);
        const reading = drawn.reversed ? detail.reversed : detail.upright;
        lines.push(
          `\n${slot ? `【${slot.label}】` : ''}${detail.nameZh}（${drawn.reversed ? '逆位' : '正位'}）· ${reading.keywords.join(' / ')}`,
          `核心：${reading.summary}`,
          `建议：${reading.advice}`
        );
      }
    } else if (route.deck === 'lenormand' && lenormandData) {
      const cards: DrawnLenormandCard[] =
        route.view === 'interpret' && lenormandRecord
          ? lenormandRecord.cards
          : route.view === 'card'
            ? [{ slotIndex: 0, cardId: route.cardId }]
            : [];
      const spread =
        route.view === 'interpret' && lenormandRecord
          ? getLenormandSpread(lenormandRecord.spreadId)
          : null;
      lines.push(`AuraDraw · 雷诺曼解牌${spread ? ` · ${spread.name}` : ''}`);
      for (const drawn of cards) {
        const detail = lenormandData.cards[drawn.cardId - 1];
        if (!detail) continue;
        const slot = spread?.slots.find((s) => s.index === drawn.slotIndex);
        lines.push(
          `\n${slot ? `【${slot.label}】` : ''}${String(detail.id).padStart(2, '0')} ${detail.nameZh}（${detail.playingCard.label}）· ${detail.motto}`,
          `核心：${detail.summary}`,
          `建议：${detail.advice}`
        );
      }
    }

    if (lines.length === 0) return;
    if (await copyToClipboard(lines.join('\n'))) {
      setCopied(true);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopied(false);
        copyTimerRef.current = null;
      }, 1800);
    }
  };

  const preferredTarotStyle = useMemo(() => {
    try {
      const raw = window.localStorage.getItem('auradraw_tarot_style');
      if (raw && isTarotStyleId(raw)) return raw;
    } catch {
      // ignore storage errors
    }
    return DEFAULT_TAROT_STYLE_ID;
  }, []);

  const preferredLenormandStyle = useMemo(() => {
    try {
      const raw = window.localStorage.getItem('auradraw_lenormand_style');
      if (raw && isLenormandStyleId(raw)) return raw;
    } catch {
      // ignore storage errors
    }
    return DEFAULT_LENORMAND_STYLE_ID;
  }, []);

  const headerTitle = useMemo(() => {
    if (route.deck === 'tarot') {
      if (route.view === 'card') {
        const card = tarotData?.cards[route.cardId];
        return card
          ? `塔罗单卡 · ${card.nameZh}${route.reversed ? '（逆位）' : '（正位）'}`
          : `塔罗单卡详解 · #${route.cardId}`;
      }
      return tarotRecord
        ? `塔罗解牌 · ${getTarotSpread(tarotRecord.spreadId).name}`
        : '塔罗解牌';
    }
    if (route.view === 'card') {
      const card = lenormandData?.cards[route.cardId - 1];
      return card
        ? `雷诺曼单卡 · ${String(card.id).padStart(2, '0')} ${card.nameZh}`
        : `雷诺曼单卡详解 · ${String(route.cardId).padStart(2, '0')}`;
    }
    return lenormandRecord
      ? `雷诺曼解牌 · ${getLenormandSpread(lenormandRecord.spreadId).name}`
      : '雷诺曼解牌';
  }, [lenormandData, lenormandRecord, route, tarotData, tarotRecord]);

  const missingRecord =
    route.view === 'interpret' &&
    ((route.deck === 'tarot' && !tarotRecord) ||
      (route.deck === 'lenormand' && !lenormandRecord));

  const renderTarotDetailCard = (
    detail: TarotCardDetail,
    reversed: boolean,
    styleId: TarotReadingRecord['styleId'],
    slotLabel?: string,
    slotRole?: string,
    slotIndex = 0
  ) => {
    const reading = reversed ? detail.reversed : detail.upright;
    const elemColor = ELEMENT_COLORS[detail.element];
    return (
      <article
        key={`${slotIndex}-${detail.id}-${reversed ? 'r' : 'u'}`}
        id={`card-interpret-slot-${slotIndex}`}
        className="skin-card p-4 sm:p-5 space-y-4"
        style={{ scrollMarginTop: '16px' }}
      >
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="w-28 sm:w-32 shrink-0 mx-auto sm:mx-0">
            <div className="rounded-lg overflow-hidden shadow-md" style={{ aspectRatio: '200 / 320' }}>
              <TarotCardFace
                cardId={detail.id}
                styleId={styleId}
                reversed={reversed}
                className="w-full h-full"
              />
            </div>
          </div>

          <div className="flex-1 min-w-0 space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              {slotLabel && (
                <span className="divination-card-pill text-xs font-bold px-2.5 py-0.5">
                  {slotIndex + 1}. {slotLabel}
                </span>
              )}
              <span
                className="text-xs font-bold px-2 py-0.5 rounded-full text-white"
                style={{ background: reversed ? 'var(--warning)' : 'var(--success)' }}
              >
                {reversed ? '逆位' : '正位'}
              </span>
              <span
                className="text-[11px] font-bold px-2 py-0.5 rounded-full"
                style={{
                  background: `color-mix(in srgb, ${elemColor} 15%, var(--bg-well))`,
                  color: elemColor,
                }}
              >
                {detail.element}元素
              </span>
              <span className="text-[11px]" style={{ color: 'var(--fg-muted)' }}>
                {detail.astrology}
              </span>
            </div>

            <div>
              <h3 className="font-display font-bold text-lg sm:text-xl m-0">
                {detail.roman} · {detail.nameZh}
                <span className="ml-2 text-xs font-normal" style={{ color: 'var(--fg-muted)' }}>
                  {detail.nameEn}
                </span>
              </h3>
              {slotRole && (
                <p className="text-xs m-0 mt-0.5" style={{ color: 'var(--fg-muted)' }}>
                  牌位角色：{slotRole}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {reading.keywords.map((kw) => (
                <span key={kw} className="skin-badge text-xs font-semibold px-2.5 py-0.5">
                  {kw}
                </span>
              ))}
            </div>

            <div className="divination-card-callout p-3 text-sm font-semibold leading-relaxed">
              {reading.summary}
            </div>
          </div>
        </div>

        <p className="text-sm leading-relaxed m-0" style={{ color: 'var(--fg-secondary)' }}>
          {reading.meaning}
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs sm:text-sm">
          <div className="divination-card-detail-block p-3 space-y-1">
            <div className="font-bold flex items-center gap-1.5" style={{ color: 'var(--accent)' }}>
              <Heart className="w-3.5 h-3.5" />
              <span>感情</span>
            </div>
            <p className="m-0 leading-relaxed" style={{ color: 'var(--fg-secondary)' }}>{reading.love}</p>
          </div>
          <div className="divination-card-detail-block p-3 space-y-1">
            <div className="font-bold flex items-center gap-1.5" style={{ color: 'var(--accent-secondary)' }}>
              <Briefcase className="w-3.5 h-3.5" />
              <span>事业</span>
            </div>
            <p className="m-0 leading-relaxed" style={{ color: 'var(--fg-secondary)' }}>{reading.career}</p>
          </div>
          <div className="divination-card-detail-block p-3 space-y-1">
            <div className="font-bold flex items-center gap-1.5" style={{ color: 'var(--warning)' }}>
              <Wallet className="w-3.5 h-3.5" />
              <span>财务</span>
            </div>
            <p className="m-0 leading-relaxed" style={{ color: 'var(--fg-secondary)' }}>{reading.wealth}</p>
          </div>
          <div className="divination-card-detail-block p-3 space-y-1">
            <div className="font-bold flex items-center gap-1.5" style={{ color: 'var(--success)' }}>
              <Compass className="w-3.5 h-3.5" />
              <span>行动建议</span>
            </div>
            <p className="m-0 leading-relaxed" style={{ color: 'var(--fg-secondary)' }}>{reading.advice}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
          <div className="divination-card-detail-block p-3 space-y-1">
            <div className="font-bold flex items-center gap-1.5" style={{ color: 'var(--fg-muted)' }}>
              <Eye className="w-3.5 h-3.5" />
              <span>画面象征</span>
            </div>
            <p className="m-0 leading-relaxed" style={{ color: 'var(--fg-secondary)' }}>
              {detail.symbolism}
            </p>
          </div>
          <div className="divination-card-detail-block p-3 space-y-1">
            <div className="font-bold flex items-center gap-1.5" style={{ color: 'var(--fg-muted)' }}>
              <HelpCircle className="w-3.5 h-3.5" />
              <span>反思问题</span>
            </div>
            <p className="m-0 leading-relaxed" style={{ color: 'var(--fg-primary)' }}>
              {detail.reflectionQuestion}
            </p>
          </div>
        </div>

        {route.view === 'interpret' && (
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => {
                playClick(720);
                window.location.hash = buildDivinationCardHash({
                  deck: 'tarot',
                  view: 'card',
                  cardId: detail.id,
                  reversed,
                });
              }}
              className="skin-btn-ghost px-3 py-1 text-xs inline-flex items-center gap-1"
            >
              <span>单卡直达视图</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>
        )}
      </article>
    );
  };

  const renderLenormandDetailCard = (
    detail: LenormandCardDetail,
    styleId: LenormandReadingRecord['styleId'],
    slotLabel?: string,
    slotRole?: string,
    slotIndex = 0
  ) => {
    const pol = POLARITY_META[detail.polarity];
    return (
      <article
        key={`${slotIndex}-${detail.id}`}
        id={`card-interpret-slot-${slotIndex}`}
        className="skin-card p-4 sm:p-5 space-y-4"
        style={{ scrollMarginTop: '16px' }}
      >
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="w-28 sm:w-32 shrink-0 mx-auto sm:mx-0">
            <div className="rounded-lg overflow-hidden shadow-md" style={{ aspectRatio: '200 / 300' }}>
              <LenormandCardFace
                cardId={detail.id}
                styleId={styleId}
                className="w-full h-full"
              />
            </div>
          </div>

          <div className="flex-1 min-w-0 space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              {slotLabel && (
                <span className="divination-card-pill text-xs font-bold px-2.5 py-0.5">
                  {slotIndex + 1}. {slotLabel}
                </span>
              )}
              <span
                className="divination-card-polarity text-xs font-bold px-2 py-0.5"
                style={{ ['--card-polarity-color' as string]: pol.color }}
              >
                {detail.polarityLabel}
              </span>
              <span className="font-mono-num text-xs font-bold px-2 py-0.5 divination-card-pill">
                {detail.playingCard.label}
              </span>
              <span className="text-[11px]" style={{ color: 'var(--fg-muted)' }}>
                {detail.playingCard.suitHint}
              </span>
            </div>

            <div>
              <h3 className="font-display font-bold text-lg sm:text-xl m-0">
                {String(detail.id).padStart(2, '0')} · {detail.nameZh}
                <span className="ml-2 text-xs font-normal" style={{ color: 'var(--fg-muted)' }}>
                  {detail.nameEn}
                </span>
              </h3>
              <p className="text-xs m-0 mt-0.5 font-semibold" style={{ color: 'var(--accent)' }}>
                古典短箴：{detail.motto}
                {slotRole ? ` · 牌位角色：${slotRole}` : ''}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {detail.keywords.map((kw) => (
                <span key={kw} className="skin-badge text-xs font-semibold px-2.5 py-0.5">
                  {kw}
                </span>
              ))}
            </div>

            <div className="divination-card-callout p-3 text-sm font-semibold leading-relaxed">
              {detail.summary}
            </div>
          </div>
        </div>

        <p className="text-sm leading-relaxed m-0" style={{ color: 'var(--fg-secondary)' }}>
          {detail.meaning}
        </p>

        <div className="divination-card-combo-box p-3 text-xs sm:text-sm space-y-1">
          <div className="font-bold flex items-center gap-1.5" style={{ color: 'var(--accent-secondary)' }}>
            <Layers className="w-3.5 h-3.5" />
            <span>连读提示</span>
          </div>
          <p className="m-0 leading-relaxed" style={{ color: 'var(--fg-secondary)' }}>
            名词主体：<strong>{detail.nounPhrase}</strong> · 修饰意象：<strong>{detail.modifierPhrase}</strong>
          </p>
          <p className="m-0 leading-relaxed" style={{ color: 'var(--fg-secondary)' }}>
            {detail.combinationTip}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs sm:text-sm">
          <div className="divination-card-detail-block p-3 space-y-1">
            <div className="font-bold flex items-center gap-1.5" style={{ color: 'var(--accent)' }}>
              <Heart className="w-3.5 h-3.5" />
              <span>感情</span>
            </div>
            <p className="m-0 leading-relaxed" style={{ color: 'var(--fg-secondary)' }}>{detail.domains.love}</p>
          </div>
          <div className="divination-card-detail-block p-3 space-y-1">
            <div className="font-bold flex items-center gap-1.5" style={{ color: 'var(--accent-secondary)' }}>
              <Briefcase className="w-3.5 h-3.5" />
              <span>事业</span>
            </div>
            <p className="m-0 leading-relaxed" style={{ color: 'var(--fg-secondary)' }}>{detail.domains.career}</p>
          </div>
          <div className="divination-card-detail-block p-3 space-y-1">
            <div className="font-bold flex items-center gap-1.5" style={{ color: 'var(--warning)' }}>
              <Wallet className="w-3.5 h-3.5" />
              <span>财务</span>
            </div>
            <p className="m-0 leading-relaxed" style={{ color: 'var(--fg-secondary)' }}>{detail.domains.wealth}</p>
          </div>
          <div className="divination-card-detail-block p-3 space-y-1">
            <div className="font-bold flex items-center gap-1.5" style={{ color: 'var(--success)' }}>
              <Clock className="w-3.5 h-3.5" />
              <span>时间节奏</span>
            </div>
            <p className="m-0 leading-relaxed" style={{ color: 'var(--fg-secondary)' }}>{detail.domains.timing}</p>
          </div>
        </div>

        <div className="divination-card-detail-block p-3 text-xs sm:text-sm">
          <span className="font-bold" style={{ color: 'var(--fg-primary)' }}>行动建议：</span>
          <span style={{ color: 'var(--fg-secondary)' }}>{detail.advice}</span>
        </div>

        {route.view === 'interpret' && (
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => {
                playClick(720);
                window.location.hash = buildDivinationCardHash({
                  deck: 'lenormand',
                  view: 'card',
                  cardId: detail.id,
                });
              }}
              className="skin-btn-ghost px-3 py-1 text-xs inline-flex items-center gap-1"
            >
              <span>单卡直达视图</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>
        )}
      </article>
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.18 }}
        className="fixed inset-0 bg-black/55 backdrop-blur-xs"
        onClick={() => {
          playClick(640);
          onBack();
        }}
      />

      <motion.div
        role="dialog"
        aria-modal="true"
        aria-labelledby="card-interpret-dialog-title"
        initial={{ opacity: 0, y: 36, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 28, scale: 0.98 }}
        transition={{ type: 'spring', stiffness: 420, damping: 34 }}
        className="relative z-10 w-full sm:max-w-4xl h-[100dvh] sm:h-auto sm:max-h-[92dvh] skin-card flex flex-col rounded-none sm:rounded-[var(--radius-card)] overflow-hidden"
      >
        {/* 顶部固定栏 */}
        <header
          className="pt-safe px-3 sm:px-5 py-2.5 sm:py-3.5 shrink-0 flex items-center justify-between gap-2"
          style={{
            background: 'var(--bg-card)',
            borderBottom: '1px solid var(--border-subtle)',
          }}
        >
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => {
                playClick(640);
                onBack();
              }}
              className="skin-btn-ghost px-3 py-1.5 text-xs sm:text-sm inline-flex items-center gap-1.5 shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>返回</span>
            </button>
            <span
              id="card-interpret-dialog-title"
              className="text-xs sm:text-sm font-bold truncate inline-flex items-center gap-1.5 min-w-0"
            >
              <Sparkles className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
              <span className="truncate">{headerTitle}</span>
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              disabled={loading || Boolean(error) || missingRecord}
              onClick={() => void handleCopyText()}
              className="skin-btn-ghost px-2.5 sm:px-3 py-1.5 text-xs sm:text-sm inline-flex items-center gap-1.5"
              aria-label="复制解牌摘要"
            >
              {copied ? (
                <>
                  <Check className="w-4 h-4" style={{ color: 'var(--success)' }} />
                  <span className="hidden sm:inline">已复制</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" />
                  <span className="hidden sm:inline">复制</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                playClick(640);
                onBack();
              }}
              className="skin-btn-ghost w-8 h-8 flex items-center justify-center"
              aria-label="关闭解牌视图"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* 独立滚动内容区 */}
        <div
          ref={scrollRef}
          className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-6 pb-safe space-y-4 sm:space-y-5"
        >
          {missingRecord && (
            <div className="skin-well p-6 sm:p-8 text-center space-y-2">
              <h2 className="font-display font-bold text-lg m-0">未找到该次占卜记录</h2>
              <p className="text-sm m-0" style={{ color: 'var(--fg-muted)' }}>
                本会话内未查询到该记录（可能已清空或在新标签页打开），请返回占卜页重新抽牌。
              </p>
            </div>
          )}

          {!missingRecord && loading && (
            <div className="skin-well p-8 sm:p-12 text-center space-y-3">
              <Loader2 className="w-7 h-7 mx-auto animate-spin" style={{ color: 'var(--accent)' }} />
              <div className="text-sm font-semibold">
                正在加载{isTarot ? '塔罗 78 张' : '雷诺曼 36 张'}深度牌义库…
              </div>
              <p className="text-xs m-0" style={{ color: 'var(--fg-muted)' }}>
                首次打开需读取完整详解 JSON，加载后本会话内可秒开。
              </p>
            </div>
          )}

          {!missingRecord && !loading && error && (
            <div className="space-y-4 p-4 sm:p-6 skin-well">
              <div
                className="w-full min-w-0 overflow-hidden px-4 py-3 text-sm flex items-start gap-2.5"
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
              <div className="flex justify-center">
                <button
                  type="button"
                  onClick={() => {
                    playClick(720);
                    setRetryNonce((n) => n + 1);
                  }}
                  className="skin-btn-primary px-5 py-2 text-sm inline-flex items-center gap-1.5"
                >
                  <RefreshCw className="w-4 h-4" />
                  <span>重新加载</span>
                </button>
              </div>
            </div>
          )}

          {/* 塔罗完整牌阵解牌 */}
          {!missingRecord && !loading && !error && route.deck === 'tarot' && route.view === 'interpret' && tarotRecord && tarotData && (() => {
            const spread = getTarotSpread(tarotRecord.spreadId);
            const summary = summarizeTarotSpread(tarotRecord.cards);
            return (
              <div className="space-y-4 sm:space-y-5">
                <section className="skin-card p-4 sm:p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="font-display font-bold text-base sm:text-lg m-0">
                      牌阵总览 · {spread.name}
                    </h2>
                    <span className="text-xs" style={{ color: 'var(--fg-muted)' }}>
                      点击牌阵中的卡牌可跳转至对应详析
                    </span>
                  </div>
                  <SpreadBoard
                    deck="tarot"
                    spread={spread}
                    cards={tarotRecord.cards}
                    tarotStyleId={tarotRecord.styleId}
                    compact
                    onCardClick={(slotIdx) => jumpToSlot(slotIdx)}
                  />
                </section>

                {/* 能量统计 */}
                <section className="skin-card p-4 sm:p-5 space-y-3.5">
                  <h2 className="font-display font-bold text-base sm:text-lg m-0">能量总览</h2>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
                    <div className="divination-card-detail-block p-3">
                      <div className="text-lg font-bold font-mono-num">{summary.majorCount}</div>
                      <div className="text-[11px]" style={{ color: 'var(--fg-muted)' }}>大阿卡那</div>
                    </div>
                    <div className="divination-card-detail-block p-3">
                      <div className="text-lg font-bold font-mono-num">{summary.minorCount}</div>
                      <div className="text-[11px]" style={{ color: 'var(--fg-muted)' }}>小阿卡那</div>
                    </div>
                    <div className="divination-card-detail-block p-3">
                      <div className="text-lg font-bold font-mono-num" style={{ color: 'var(--success)' }}>
                        {summary.uprightCount}
                      </div>
                      <div className="text-[11px]" style={{ color: 'var(--fg-muted)' }}>正位</div>
                    </div>
                    <div className="divination-card-detail-block p-3">
                      <div className="text-lg font-bold font-mono-num" style={{ color: 'var(--warning)' }}>
                        {summary.reversedCount}
                      </div>
                      <div className="text-[11px]" style={{ color: 'var(--fg-muted)' }}>
                        逆位（{Math.round(summary.reversedRatio * 100)}%）
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold" style={{ color: 'var(--fg-muted)' }}>四元素分布</span>
                      {summary.dominantElements.length > 0 && (
                        <span className="font-semibold" style={{ color: 'var(--fg-primary)' }}>
                          主导：{summary.dominantElements.join(' / ')}
                        </span>
                      )}
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      {(['火', '水', '风', '土'] as TarotElement[]).map((el) => {
                        const count = summary.elements[el];
                        const pct = summary.totalCards > 0 ? Math.round((count / summary.totalCards) * 100) : 0;
                        return (
                          <div key={el} className="space-y-1">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-bold" style={{ color: ELEMENT_COLORS[el] }}>{el}</span>
                              <span className="font-mono-num" style={{ color: 'var(--fg-muted)' }}>{count}</span>
                            </div>
                            <div className="h-2 rounded-full overflow-hidden" style={{ background: 'var(--bg-well)' }}>
                              <div
                                className="h-full rounded-full transition-all"
                                style={{ width: `${pct}%`, background: ELEMENT_COLORS[el] }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </section>

                {/* 逐牌位解析 */}
                <div className="space-y-4">
                  {[...tarotRecord.cards]
                    .sort((a, b) => a.slotIndex - b.slotIndex)
                    .map((drawn) => {
                      const detail = tarotData.cards[drawn.cardId];
                      if (!detail) return null;
                      const slot = spread.slots.find((s) => s.index === drawn.slotIndex);
                      return renderTarotDetailCard(
                        detail,
                        drawn.reversed,
                        tarotRecord.styleId,
                        slot?.label,
                        slot?.role,
                        drawn.slotIndex
                      );
                    })}
                </div>
              </div>
            );
          })()}

          {/* 塔罗单卡直达 */}
          {!missingRecord && !loading && !error && route.deck === 'tarot' && route.view === 'card' && tarotData && (() => {
            const detail = tarotData.cards[route.cardId];
            if (!detail) return null;
            return renderTarotDetailCard(detail, route.reversed, preferredTarotStyle);
          })()}

          {/* 雷诺曼完整牌阵解牌 */}
          {!missingRecord && !loading && !error && route.deck === 'lenormand' && route.view === 'interpret' && lenormandRecord && lenormandData && (() => {
            const spread = getLenormandSpread(lenormandRecord.spreadId);
            const struct = buildLenormandReadingStructure(lenormandRecord.spreadId, lenormandRecord.cards);
            const getCard = (cardId: number) => lenormandData.cards[cardId - 1];
            const renderLineCards = (cardIds: number[]) =>
              cardIds
                .map((id) => getCard(id))
                .filter((c): c is LenormandCardDetail => Boolean(c))
                .map((c) => c.nameZh)
                .join(' → ');

            return (
              <div className="space-y-4 sm:space-y-5">
                <section className="skin-card p-4 sm:p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="font-display font-bold text-base sm:text-lg m-0">
                      牌阵总览 · {spread.name}
                    </h2>
                    <span className="text-xs" style={{ color: 'var(--fg-muted)' }}>
                      点击卡牌可跳转至单牌详解
                    </span>
                  </div>
                  <SpreadBoard
                    deck="lenormand"
                    spread={spread}
                    cards={lenormandRecord.cards}
                    lenormandStyleId={lenormandRecord.styleId}
                    compact
                    onCardClick={(slotIdx) => jumpToSlot(slotIdx)}
                  />
                </section>

                {/* 极性与雷诺曼连读解析区 */}
                <section className="skin-card p-4 sm:p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="font-display font-bold text-base sm:text-lg m-0">
                      极性分布与连读结构
                    </h2>
                    <div className="flex flex-wrap items-center gap-1.5 text-xs">
                      {(['positive', 'neutral', 'negative'] as const).map((pol) => (
                        <span
                          key={pol}
                          className="divination-card-polarity px-2.5 py-0.5 font-bold"
                          style={{ ['--card-polarity-color' as string]: POLARITY_META[pol].color }}
                        >
                          {POLARITY_META[pol].label} {struct.polarityCounts[pol]}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* 枢纽/核心牌 */}
                  {struct.focusCard && (() => {
                    const fc = getCard(struct.focusCard.cardId);
                    if (!fc) return null;
                    return (
                      <div className="divination-card-callout p-3 text-xs sm:text-sm">
                        <span className="font-bold">枢纽核心牌：</span>
                        <button
                          type="button"
                          onClick={() => jumpToSlot(struct.focusCard!.slotIndex)}
                          className="underline font-bold cursor-pointer"
                        >
                          {String(fc.id).padStart(2, '0')} {fc.nameZh}
                        </button>
                        <span className="ml-2" style={{ color: 'var(--fg-secondary)' }}>
                          （{fc.motto} · {fc.summary}）
                        </span>
                      </div>
                    );
                  })()}

                  {/* 相邻两牌连读 */}
                  {struct.pairs.length > 0 && (
                    <div className="space-y-2">
                      <div className="text-xs font-bold" style={{ color: 'var(--fg-muted)' }}>
                        相邻连读短句（前牌名词主体 + 后牌修饰意象）
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {struct.pairs.map((pair) => {
                          const a = getCard(pair.fromCardId);
                          const b = getCard(pair.toCardId);
                          if (!a || !b) return null;
                          return (
                            <div
                              key={`${pair.fromSlotIndex}-${pair.toSlotIndex}`}
                              className="divination-card-combo-box p-3 space-y-1 text-xs sm:text-sm"
                            >
                              <div className="text-[11px] font-bold" style={{ color: 'var(--accent-secondary)' }}>
                                {pair.label}：{a.nameZh} + {b.nameZh}
                              </div>
                              <div className="font-semibold" style={{ color: 'var(--fg-primary)' }}>
                                「{a.nounPhrase}」带有「{b.modifierPhrase}」的特征
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* 对称镜像对 */}
                  {struct.mirrors.length > 0 && (
                    <div className="space-y-2">
                      <div className="text-xs font-bold" style={{ color: 'var(--fg-muted)' }}>
                        对称镜像呼应
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {struct.mirrors.map((m) => {
                          const a = getCard(m.leftCardId);
                          const b = getCard(m.rightCardId);
                          if (!a || !b) return null;
                          return (
                            <div
                              key={`${m.leftSlotIndex}-${m.rightSlotIndex}`}
                              className="divination-card-detail-block p-2.5 text-xs flex items-center justify-between gap-2"
                            >
                              <span className="font-bold shrink-0" style={{ color: 'var(--fg-muted)' }}>
                                {m.label}
                              </span>
                              <span className="font-semibold text-right">
                                {a.nameZh} ↔ {b.nameZh}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* 九宫格 3×3 专属矩阵解读 */}
                  {struct.box9 && (
                    <div className="space-y-3 pt-1">
                      <div className="text-xs font-bold" style={{ color: 'var(--fg-muted)' }}>
                        九宫格立体阅读（三行 · 三列 · 双对角 · 四角框架）
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs">
                        {struct.box9.rows.map((row) => (
                          <div key={row.id} className="divination-card-detail-block p-2.5 flex items-center justify-between gap-2">
                            <span className="font-bold shrink-0" style={{ color: 'var(--accent)' }}>{row.label}</span>
                            <span className="font-semibold text-right">{renderLineCards(row.cardIds)}</span>
                          </div>
                        ))}
                        {struct.box9.cols.map((col) => (
                          <div key={col.id} className="divination-card-detail-block p-2.5 flex items-center justify-between gap-2">
                            <span className="font-bold shrink-0" style={{ color: 'var(--accent-secondary)' }}>{col.label}</span>
                            <span className="font-semibold text-right">{renderLineCards(col.cardIds)}</span>
                          </div>
                        ))}
                        {struct.box9.diagonals.map((diag) => (
                          <div key={diag.id} className="divination-card-detail-block p-2.5 flex items-center justify-between gap-2">
                            <span className="font-bold shrink-0" style={{ color: 'var(--warning)' }}>{diag.label}</span>
                            <span className="font-semibold text-right">{renderLineCards(diag.cardIds)}</span>
                          </div>
                        ))}
                      </div>

                      <div className="divination-card-combo-box p-3 text-xs flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold" style={{ color: 'var(--accent-secondary)' }}>
                          四角总框架（全局背景基调）
                        </span>
                        <span className="font-semibold">
                          {struct.box9.corners
                            .map((c) => getCard(c.cardId)?.nameZh)
                            .filter(Boolean)
                            .join(' · ')}
                        </span>
                      </div>
                    </div>
                  )}
                </section>

                {/* 逐牌位解析 */}
                <div className="space-y-4">
                  {[...lenormandRecord.cards]
                    .sort((a, b) => a.slotIndex - b.slotIndex)
                    .map((drawn) => {
                      const detail = getCard(drawn.cardId);
                      if (!detail) return null;
                      const slot = spread.slots.find((s) => s.index === drawn.slotIndex);
                      return renderLenormandDetailCard(
                        detail,
                        lenormandRecord.styleId,
                        slot?.label,
                        slot?.role,
                        drawn.slotIndex
                      );
                    })}
                </div>
              </div>
            );
          })()}

          {/* 雷诺曼单卡直达 */}
          {!missingRecord && !loading && !error && route.deck === 'lenormand' && route.view === 'card' && lenormandData && (() => {
            const detail = lenormandData.cards[route.cardId - 1];
            if (!detail) return null;
            return renderLenormandDetailCard(detail, preferredLenormandStyle);
          })()}
        </div>
      </motion.div>
    </div>
  );
};
