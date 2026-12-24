import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertCircle,
  ArrowLeft,
  BookMarked,
  BookOpen,
  Briefcase,
  Check,
  CheckCircle2,
  ChevronDown,
  Compass,
  Copy,
  Feather,
  Heart,
  HeartHandshake,
  HelpCircle,
  Loader2,
  Plane,
  RefreshCw,
  RotateCcw,
  ScrollText,
  ShieldCheck,
  Sparkles,
  Users,
  Wallet,
  XCircle,
} from 'lucide-react';
import {
  FORTUNE_TIER_META,
  getCachedOracleLot,
  getOracleSystemMeta,
  loadOracleLot,
  type AspectLevel,
  type OracleLot,
  type OracleSystemId,
  type SignalTone,
} from '../../utils/fortuneLots';
import { copyToClipboard } from '../../utils/clipboard';
import { playClick } from '../../utils/sound';
import { readStoredLotRecords } from './FortuneLotsView';

interface LotInterpretViewProps {
  systemId: OracleSystemId;
  lotNo: number;
  recordId?: string;
  onBack: () => void;
}

const ANCHOR_ITEMS: readonly { id: string; label: string }[] = [
  { id: 'sec-signals', label: '信号' },
  { id: 'sec-interpretation', label: '解签' },
  { id: 'sec-allusion', label: '典故' },
  { id: 'sec-original', label: '原文' },
  { id: 'sec-faqs', label: '问答' },
];

function getAspectIcon(key: string): React.ComponentType<{ className?: string }> {
  switch (key) {
    // 通用 6 维
    case 'career':
      return Briefcase;
    case 'wealth':
      return Wallet;
    case 'love':
      return Heart;
    case 'study':
      return BookOpen;
    case 'health':
      return Activity;
    case 'travel':
      return Plane;
    // 月老 6 维
    case 'single':
      return Sparkles;
    case 'crush':
      return Heart;
    case 'dating':
      return HeartHandshake;
    case 'reunion':
      return RotateCcw;
    case 'marriage':
      return ShieldCheck;
    case 'harmony':
      return Users;
    default:
      return Compass;
  }
}

function aspectLevelColor(level: AspectLevel): string {
  switch (level) {
    case '旺':
      return 'var(--success)';
    case '顺':
      return 'var(--accent-secondary)';
    case '平':
      return 'var(--fg-muted)';
    case '缓':
      return 'var(--warning)';
    case '慎':
    default:
      return 'var(--danger)';
  }
}

function signalToneColor(tone: SignalTone): string {
  switch (tone) {
    case 'positive':
      return 'var(--success)';
    case 'caution':
      return 'var(--warning)';
    case 'neutral':
    default:
      return 'var(--accent-secondary)';
  }
}

export const LotInterpretView: React.FC<LotInterpretViewProps> = ({
  systemId,
  lotNo,
  recordId,
  onBack,
}) => {
  const systemMeta = getOracleSystemMeta(systemId);
  const isValidRange =
    Number.isInteger(lotNo) && lotNo >= 1 && lotNo <= systemMeta.totalLots;

  const cachedLot = useMemo(
    () => (isValidRange ? getCachedOracleLot(systemId, lotNo) : null),
    [isValidRange, systemId, lotNo]
  );

  const [lot, setLot] = useState<OracleLot | null>(cachedLot);
  const [loading, setLoading] = useState<boolean>(isValidRange && !cachedLot);
  const [error, setError] = useState<string | null>(null);
  const [retryNonce, setRetryNonce] = useState(0);
  const [copiedMode, setCopiedMode] = useState<'lot' | 'sig' | 'full' | null>(null);
  const [openFaqKeys, setOpenFaqKeys] = useState<Record<string, boolean>>({ 'lot-0': true });
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setOpenFaqKeys({ 'lot-0': true });
  }, [systemId, lotNo]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!isValidRange) {
      setLot(null);
      setLoading(false);
      setError(null);
      return;
    }

    const hit = getCachedOracleLot(systemId, lotNo);
    if (hit) {
      setLot(hit);
      setLoading(false);
      setError(null);
      return;
    }

    let cancelled = false;
    setLot(null);
    setLoading(true);
    setError(null);

    loadOracleLot(systemId, lotNo)
      .then((loaded) => {
        if (cancelled) return;
        setLot(loaded);
        setLoading(false);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : String(err));
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isValidRange, systemId, lotNo, retryNonce]);

  const handleRetry = () => {
    playClick(720);
    setRetryNonce((n) => n + 1);
  };

  const flashCopied = (mode: 'lot' | 'sig' | 'full') => {
    setCopiedMode(mode);
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = window.setTimeout(() => {
      setCopiedMode(null);
      copyTimerRef.current = null;
    }, 1800);
  };

  const matchedRecord = useMemo(() => {
    if (!recordId) return null;
    const list = readStoredLotRecords();
    return (
      list.find(
        (item) =>
          item.id === recordId && item.systemId === systemId && item.lotNo === lotNo
      ) ?? null
    );
  }, [lotNo, recordId, systemId]);

  const toggleFaq = (key: string) => {
    playClick(700);
    setOpenFaqKeys((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleJumpSection = (sectionId: string) => {
    playClick(680);
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleCopyLotText = async () => {
    if (!lot) return;
    playClick(760);
    const originalLines = lot.originalText.map(
      (block) => `【${block.label}】${block.content}`
    );
    const text = [
      `AuraDraw · ${systemMeta.name} · ${lot.codeLabel} · ${lot.tierLabel} · 《${lot.title}》${
        lot.subtitle ? `（${lot.subtitle}）` : ''
      }`,
      ...lot.poem,
      '',
      `总断：${lot.interpretation.summary}`,
      `白话：${lot.interpretation.plainMeaning}`,
      `建议：${lot.interpretation.advice}`,
      `典故：${lot.allusion.title} — ${lot.allusion.meaning}`,
      ...originalLines,
      `寄语：${lot.closingNote}`,
    ].join('\n');
    if (await copyToClipboard(text)) {
      flashCopied('lot');
    }
  };

  const handleCopyProof = async (kind: 'sig' | 'full') => {
    if (!matchedRecord) return;
    playClick(780);
    const content =
      kind === 'sig'
        ? matchedRecord.resp.signature
        : JSON.stringify(
            {
              random: matchedRecord.resp.rawRandom,
              signature: matchedRecord.resp.signature,
            },
            null,
            2
          );
    if (await copyToClipboard(content)) {
      flashCopied(kind);
    }
  };

  if (!isValidRange) {
    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={() => {
            playClick(680);
            onBack();
          }}
          className="skin-btn-ghost px-3.5 py-2 text-sm inline-flex items-center gap-1.5"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>返回掷签</span>
        </button>

        <div className="skin-card p-6 sm:p-8 text-center space-y-2">
          <h1 className="font-display font-bold text-lg">未找到对应签文</h1>
          <p className="text-sm" style={{ color: 'var(--fg-muted)' }}>
            签号 {lotNo} 不在「{systemMeta.name}」有效范围（1–{systemMeta.totalLots}）内，请返回掷签页面重新抽取。
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* 顶部返回、体系徽标与复制栏 */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => {
              playClick(680);
              onBack();
            }}
            className="skin-btn-ghost px-3.5 py-2 text-sm inline-flex items-center gap-1.5 shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>返回掷签</span>
          </button>

          <span
            className="lot-tier-seal text-xs font-bold px-2.5 py-1 inline-flex items-center gap-1.5 shrink-0"
            style={{ ['--lot-tier-color' as string]: systemMeta.accentColor }}
          >
            <ScrollText className="w-3.5 h-3.5" />
            <span>
              {systemMeta.name} · {systemMeta.totalLots} 签
            </span>
          </span>
        </div>

        <button
          type="button"
          disabled={!lot}
          onClick={() => void handleCopyLotText()}
          className="skin-btn-ghost px-3 py-2 text-xs sm:text-sm inline-flex items-center gap-1.5 shrink-0"
        >
          {copiedMode === 'lot' ? (
            <>
              <Check className="w-4 h-4" style={{ color: 'var(--success)' }} />
              <span>已复制完整签文</span>
            </>
          ) : (
            <>
              <Copy className="w-4 h-4" />
              <span>复制完整签文</span>
            </>
          )}
        </button>
      </div>

      {/* 加载态 */}
      {loading && (
        <div className="skin-card p-8 sm:p-12 text-center space-y-3">
          <Loader2
            className="w-7 h-7 mx-auto animate-spin"
            style={{ color: 'var(--accent)' }}
          />
          <div className="text-sm font-semibold">
            正在加载「{systemMeta.name}」第 {lotNo} 签详解…
          </div>
          <p className="text-xs m-0" style={{ color: 'var(--fg-muted)' }}>
            首次打开该体系需读取完整签文库，加载后本会话内可秒开。
          </p>
        </div>
      )}

      {/* 报错态 */}
      {!loading && error && (
        <div className="skin-card p-6 sm:p-8 space-y-4">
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

          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={handleRetry}
              className="skin-btn-primary px-5 py-2 text-sm inline-flex items-center gap-1.5"
            >
              <RefreshCw className="w-4 h-4" />
              <span>重新加载</span>
            </button>
          </div>
        </div>
      )}

      {/* 七模块深度解签正文 */}
      {!loading && !error && lot && (() => {
        const tierMeta = FORTUNE_TIER_META[lot.tier];
        const poemLongLine = lot.poem.some((line) => line.length > 14);
        const poemDense = lot.poem.length >= 5;

        return (
          <div className="space-y-4 sm:space-y-5">
            {/* 轻量锚点导航条（不改写 URL Hash） */}
            <nav
              className="oracle-anchor-bar flex items-center gap-1.5 overflow-x-auto no-scrollbar p-1.5"
              aria-label="解签章节导航"
            >
              {ANCHOR_ITEMS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleJumpSection(item.id)}
                  className="skin-btn-ghost px-3 py-1.5 text-xs font-bold shrink-0"
                >
                  {item.label}
                </button>
              ))}
            </nav>

            {/* 模块 1：主签面 & 变长签诗卡 */}
            <section
              className="skin-card p-5 sm:p-7 space-y-5"
              style={{
                borderColor: `color-mix(in srgb, ${tierMeta.accentColor} 48%, var(--border-card))`,
              }}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className="text-xs font-bold px-2.5 py-1 skin-well"
                    style={{ color: 'var(--fg-secondary)' }}
                  >
                    {systemMeta.shortName}
                  </span>
                  <span
                    className="text-sm font-bold px-3 py-1 lot-tier-seal"
                    style={{ ['--lot-tier-color' as string]: tierMeta.accentColor }}
                  >
                    {lot.tierLabel}
                  </span>
                  <span
                    className="font-mono-num text-sm font-bold"
                    style={{ color: 'var(--fg-muted)' }}
                  >
                    {lot.codeLabel}
                  </span>
                  {lot.subtitle && (
                    <span
                      className="text-xs font-semibold px-2.5 py-1 skin-well"
                      style={{ color: 'var(--fg-secondary)' }}
                    >
                      {lot.subtitle}
                    </span>
                  )}
                </div>

                <span className="text-xs" style={{ color: 'var(--fg-muted)' }}>
                  {tierMeta.toneHint}
                </span>
              </div>

              <div className="space-y-2">
                <h1 className="font-display font-bold text-2xl sm:text-3xl tracking-tight">
                  《{lot.title}》
                </h1>
                <div className="flex flex-wrap items-center gap-1.5">
                  {lot.keywords.map((kw) => (
                    <span key={kw} className="skin-badge text-xs font-semibold px-2.5 py-0.5">
                      {kw}
                    </span>
                  ))}
                </div>
              </div>

              {/* 自适应 1–8 句长短句签诗卡 */}
              <div
                className={`lot-slip-paper p-5 sm:p-6 text-center font-display leading-relaxed ${
                  poemDense
                    ? 'space-y-1.5 text-base sm:text-lg'
                    : poemLongLine
                      ? 'space-y-2 text-base sm:text-xl'
                      : 'space-y-2 text-lg sm:text-xl tracking-widest'
                }`}
                style={{ ['--lot-tier-color' as string]: tierMeta.accentColor }}
              >
                {lot.poem.map((line, idx) => (
                  <p key={idx} className="m-0 break-words">
                    {line}
                  </p>
                ))}
              </div>
            </section>

            {/* 模块 2：信号 */}
            <section id="sec-signals" className="skin-card p-5 sm:p-6 space-y-4 lot-section-anchor">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                  <h2 className="font-display font-bold text-base sm:text-lg">信号</h2>
                </div>
                <span className="text-xs" style={{ color: 'var(--fg-muted)' }}>
                  {lot.signals.length} 维核心提示
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {lot.signals.map((signal, idx) => {
                  const toneColor = signalToneColor(signal.tone);
                  return (
                    <div
                      key={`${signal.category}-${idx}`}
                      className="oracle-signal-card p-3.5 sm:p-4 space-y-1.5"
                      style={{ ['--signal-tone-color' as string]: toneColor }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className="text-xs font-bold"
                          style={{ color: 'var(--fg-muted)' }}
                        >
                          {signal.category}
                        </span>
                        <span
                          className="text-xs font-bold px-2 py-0.5 lot-tier-seal shrink-0"
                          style={{ ['--lot-tier-color' as string]: toneColor }}
                        >
                          {signal.label}
                        </span>
                      </div>
                      <p
                        className="text-xs sm:text-sm leading-relaxed m-0"
                        style={{ color: 'var(--fg-secondary)' }}
                      >
                        {signal.detail}
                      </p>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* 模块 3：解签 */}
            <section
              id="sec-interpretation"
              className="skin-card p-5 sm:p-6 space-y-5 lot-section-anchor"
            >
              <div className="flex items-center gap-2">
                <Compass className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                <h2 className="font-display font-bold text-base sm:text-lg">解签</h2>
              </div>

              {/* 总断高亮框 */}
              <div
                className="p-3.5 sm:p-4 text-sm sm:text-base font-semibold leading-relaxed"
                style={{
                  background: 'var(--accent-soft)',
                  borderRadius: 'var(--radius-control)',
                  border: '1px solid color-mix(in srgb, var(--accent) 24%, transparent)',
                }}
              >
                {lot.interpretation.summary}
              </div>

              {/* 白话详解 */}
              <div className="space-y-1.5">
                <div className="text-xs font-bold" style={{ color: 'var(--fg-muted)' }}>
                  白话详解
                </div>
                <p
                  className="text-sm sm:text-base leading-relaxed m-0"
                  style={{ color: 'var(--fg-secondary)' }}
                >
                  {lot.interpretation.plainMeaning}
                </p>
              </div>

              {/* 核心建议 */}
              <div className="skin-well p-3.5 sm:p-4 space-y-1.5">
                <div className="text-xs font-bold flex items-center gap-1.5 oracle-accent-label">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>核心建议</span>
                </div>
                <p
                  className="text-sm leading-relaxed m-0"
                  style={{ color: 'var(--fg-primary)' }}
                >
                  {lot.interpretation.advice}
                </p>
              </div>

              {/* 动态分项运势网格 */}
              <div className="space-y-3">
                <div className="text-xs font-bold" style={{ color: 'var(--fg-muted)' }}>
                  {systemId === 'yuelao' ? '姻缘六维细析' : '分项运势'}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {lot.interpretation.aspects.map((aspect) => {
                    const Icon = getAspectIcon(aspect.key);
                    const levelColor = aspectLevelColor(aspect.level);
                    return (
                      <div key={aspect.key} className="skin-well p-3.5 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 font-bold text-sm">
                            <Icon className="w-4 h-4 shrink-0" />
                            <span>{aspect.label}</span>
                          </div>
                          <span
                            className="text-xs font-bold px-2 py-0.5 lot-tier-seal"
                            style={{ ['--lot-tier-color' as string]: levelColor }}
                          >
                            {aspect.level}
                          </span>
                        </div>
                        <p
                          className="text-xs sm:text-sm leading-relaxed m-0"
                          style={{ color: 'var(--fg-secondary)' }}
                        >
                          {aspect.text}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* 宜 / 忌 双卡 */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
                <div className="skin-well p-4 space-y-2.5">
                  <div
                    className="flex items-center gap-1.5 font-display font-bold text-sm sm:text-base"
                    style={{ color: 'var(--success)' }}
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>宜</span>
                  </div>
                  <ul className="space-y-2 m-0 pl-0 list-none text-xs sm:text-sm">
                    {lot.interpretation.dos.map((item) => (
                      <li
                        key={item}
                        className="px-3 py-2 leading-relaxed"
                        style={{
                          background: 'var(--bg-card)',
                          borderRadius: 'var(--radius-control)',
                          border: '1px solid var(--border-subtle)',
                          color: 'var(--fg-primary)',
                        }}
                      >
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="skin-well p-4 space-y-2.5">
                  <div
                    className="flex items-center gap-1.5 font-display font-bold text-sm sm:text-base"
                    style={{ color: 'var(--danger)' }}
                  >
                    <XCircle className="w-4 h-4" />
                    <span>忌</span>
                  </div>
                  <ul className="space-y-2 m-0 pl-0 list-none text-xs sm:text-sm">
                    {lot.interpretation.donts.map((item) => (
                      <li
                        key={item}
                        className="px-3 py-2 leading-relaxed"
                        style={{
                          background: 'var(--bg-card)',
                          borderRadius: 'var(--radius-control)',
                          border: '1px solid var(--border-subtle)',
                          color: 'var(--fg-primary)',
                        }}
                      >
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </section>

            {/* 模块 4：典故 */}
            <section id="sec-allusion" className="skin-card p-5 sm:p-6 space-y-4 lot-section-anchor">
              <div className="flex items-center gap-2">
                <BookMarked className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                <h2 className="font-display font-bold text-base sm:text-lg">典故</h2>
              </div>

              <div className="space-y-3">
                <h3 className="font-display font-bold text-lg sm:text-xl m-0">
                  {lot.allusion.title}
                </h3>

                <p
                  className="text-sm sm:text-base leading-relaxed m-0"
                  style={{ color: 'var(--fg-secondary)' }}
                >
                  {lot.allusion.story}
                </p>

                <div className="skin-well p-3.5 sm:p-4 space-y-1">
                  <div className="text-xs font-bold oracle-accent-label">
                    现代寓意映射
                  </div>
                  <p
                    className="text-xs sm:text-sm leading-relaxed m-0"
                    style={{ color: 'var(--fg-primary)' }}
                  >
                    {lot.allusion.meaning}
                  </p>
                </div>
              </div>
            </section>

            {/* 模块 5：原文 */}
            <section id="sec-original" className="skin-card p-5 sm:p-6 space-y-4 lot-section-anchor">
              <div className="flex items-center gap-2">
                <Feather className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                <h2 className="font-display font-bold text-base sm:text-lg">原文</h2>
              </div>

              <div className="space-y-3">
                {lot.originalText.map((block, idx) => (
                  <div
                    key={`${block.label}-${idx}`}
                    className="oracle-original-block p-3.5 sm:p-4 space-y-1.5"
                  >
                    <div className="text-xs font-bold tracking-wider oracle-accent-label">
                      {block.label}
                    </div>
                    <p
                      className="font-display text-sm sm:text-base leading-relaxed m-0 whitespace-pre-line break-words"
                      style={{ color: 'var(--fg-primary)' }}
                    >
                      {block.content}
                    </p>
                  </div>
                ))}
              </div>
            </section>

            {/* 模块 6：常见问题（手风琴，默认展开第 1 条） */}
            <section id="sec-faqs" className="skin-card p-5 sm:p-6 space-y-4 lot-section-anchor">
              <div className="flex items-center gap-2">
                <HelpCircle className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                <h2 className="font-display font-bold text-base sm:text-lg">常见问题</h2>
              </div>

              <div className="space-y-2">
                {lot.faqs.map((faq, idx) => {
                  const key = `lot-${idx}`;
                  const isOpen = Boolean(openFaqKeys[key]);
                  return (
                    <div key={key} className="oracle-faq-item">
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        onClick={() => toggleFaq(key)}
                        className="w-full px-3.5 py-3 text-left flex items-center justify-between gap-3 cursor-pointer"
                      >
                        <span className="text-sm font-semibold leading-snug">
                          {faq.q}
                        </span>
                        <ChevronDown
                          className={`w-4 h-4 shrink-0 transition-transform ${
                            isOpen ? 'rotate-180' : ''
                          }`}
                          style={{ color: 'var(--fg-muted)' }}
                        />
                      </button>
                      {isOpen && (
                        <div
                          className="px-3.5 pb-3.5 pt-0.5 text-xs sm:text-sm leading-relaxed"
                          style={{ color: 'var(--fg-secondary)' }}
                        >
                          {faq.a}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {systemMeta.commonFaqs.length > 0 && (
                <div
                  className="pt-3 space-y-2"
                  style={{ borderTop: '1px dashed var(--border-subtle)' }}
                >
                  <div className="text-xs font-bold" style={{ color: 'var(--fg-muted)' }}>
                    {systemMeta.shortName}体系通用问答
                  </div>
                  <div className="space-y-2">
                    {systemMeta.commonFaqs.map((faq, idx) => {
                      const key = `sys-${idx}`;
                      const isOpen = Boolean(openFaqKeys[key]);
                      return (
                        <div key={key} className="oracle-faq-item">
                          <button
                            type="button"
                            aria-expanded={isOpen}
                            onClick={() => toggleFaq(key)}
                            className="w-full px-3.5 py-3 text-left flex items-center justify-between gap-3 cursor-pointer"
                          >
                            <span className="text-sm font-semibold leading-snug">
                              {faq.q}
                            </span>
                            <ChevronDown
                              className={`w-4 h-4 shrink-0 transition-transform ${
                                isOpen ? 'rotate-180' : ''
                              }`}
                              style={{ color: 'var(--fg-muted)' }}
                            />
                          </button>
                          {isOpen && (
                            <div
                              className="px-3.5 pb-3.5 pt-0.5 text-xs sm:text-sm leading-relaxed"
                              style={{ color: 'var(--fg-secondary)' }}
                            >
                              {faq.a}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </section>

            {/* 模块 7：签尾寄语 & RANDOM.ORG 验签证明 */}
            <section className="skin-card p-5 sm:p-6">
              <div className="text-xs font-bold mb-1.5" style={{ color: 'var(--fg-muted)' }}>
                签尾寄语
              </div>
              <p className="font-display text-sm sm:text-base leading-relaxed m-0">
                {lot.closingNote}
              </p>
            </section>

            {matchedRecord && (
              <section className="skin-card p-4 sm:p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-bold">
                    <ShieldCheck className="w-4 h-4" style={{ color: 'var(--success)' }} />
                    <span>本次抽签真随机验签证明</span>
                  </div>
                  <span
                    className="text-xs font-mono-num"
                    style={{ color: 'var(--fg-muted)' }}
                  >
                    {matchedRecord.localTime}
                  </span>
                </div>

                <div className="skin-well p-3 text-xs font-mono-num space-y-2">
                  <div
                    className="grid grid-cols-1 sm:grid-cols-3 gap-1.5"
                    style={{ color: 'var(--fg-secondary)' }}
                  >
                    <div>序列号: #{matchedRecord.resp.serialNumber}</div>
                    <div>方法: {matchedRecord.resp.method}</div>
                    <div>消耗熵: {matchedRecord.resp.bitsUsed} bits</div>
                  </div>
                  <div style={{ color: 'var(--fg-muted)' }}>
                    UTC 完成时间: {matchedRecord.resp.completionTime}
                  </div>
                  <div
                    className="p-2 break-all text-[11px] leading-relaxed select-all"
                    style={{
                      background: 'var(--bg-card)',
                      borderRadius: 'var(--radius-control)',
                      border: '1px solid var(--border-subtle)',
                    }}
                  >
                    {matchedRecord.resp.signature}
                  </div>
                </div>

                <div className="flex flex-wrap justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => void handleCopyProof('sig')}
                    className="skin-btn-ghost px-2.5 py-1 text-xs inline-flex items-center gap-1"
                  >
                    {copiedMode === 'sig' ? (
                      <>
                        <Check className="w-3.5 h-3.5" style={{ color: 'var(--success)' }} />
                        <span>已复制签名</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>复制签名</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCopyProof('full')}
                    className="skin-btn-ghost px-2.5 py-1 text-xs inline-flex items-center gap-1"
                  >
                    {copiedMode === 'full' ? (
                      <>
                        <Check className="w-3.5 h-3.5" style={{ color: 'var(--success)' }} />
                        <span>已复制完整 JSON</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>复制完整验签载荷</span>
                      </>
                    )}
                  </button>
                </div>
              </section>
            )}
          </div>
        );
      })()}
    </div>
  );
};
