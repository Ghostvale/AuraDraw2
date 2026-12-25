import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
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
  X,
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

interface LotInterpretViewProps {
  systemId: OracleSystemId;
  lotNo: number;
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
  const [copied, setCopied] = useState(false);
  const [openFaqKeys, setOpenFaqKeys] = useState<Record<string, boolean>>({ 'lot-0': true });
  const copyTimerRef = useRef<number | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setOpenFaqKeys({ 'lot-0': true });
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = 0;
    }
  }, [systemId, lotNo]);

  // 支持 Escape 快捷返回原列表位置（背景滚动锁由 DivinationPage 统一控制，确保关闭时先解锁再复原滚位）
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        playClick(600);
        onBack();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [onBack]);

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

  const handleClose = () => {
    playClick(640);
    onBack();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
      {/* 半透明遮罩（点击关闭并回到原抽签列表位置） */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.18 }}
        className="fixed inset-0 bg-black/55 backdrop-blur-xs"
        onClick={handleClose}
      />

      {/* 独立解签展开视图（移动端全屏独立滚动，桌面端居中宽幅抽屉弹窗） */}
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-labelledby="lot-interpret-dialog-title"
        initial={{ opacity: 0, y: 36, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 28, scale: 0.98 }}
        transition={{ type: 'spring', stiffness: 420, damping: 34 }}
        className="relative z-10 w-full sm:max-w-4xl h-[100dvh] sm:h-auto sm:max-h-[92dvh] skin-card flex flex-col rounded-none sm:rounded-[var(--radius-card)] overflow-hidden"
      >
        {/* 顶部固定操作栏：返回按钮、体系徽标、复制签文与关闭按钮 */}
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
              onClick={handleClose}
              className="skin-btn-ghost px-3 py-1.5 text-xs sm:text-sm inline-flex items-center gap-1.5 shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>返回</span>
            </button>

            <span
              id="lot-interpret-dialog-title"
              className="lot-tier-seal text-[11px] sm:text-xs font-bold px-2.5 py-1 inline-flex items-center gap-1.5 min-w-0 truncate"
              style={{ ['--lot-tier-color' as string]: systemMeta.accentColor }}
            >
              <ScrollText className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">
                {systemMeta.shortName} · 第 {lotNo} 签解签
              </span>
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {isValidRange && (
              <button
                type="button"
                disabled={!lot}
                onClick={() => void handleCopyLotText()}
                className="skin-btn-ghost px-2.5 sm:px-3 py-1.5 text-xs sm:text-sm inline-flex items-center gap-1.5 shrink-0"
                aria-label="复制完整签文"
              >
                {copied ? (
                  <>
                    <Check className="w-4 h-4" style={{ color: 'var(--success)' }} />
                    <span className="hidden sm:inline">已复制</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
                    <span className="hidden sm:inline">复制签文</span>
                  </>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={handleClose}
              className="skin-btn-ghost w-8 h-8 flex items-center justify-center shrink-0"
              aria-label="关闭解签视图"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* 独立滚动内容区 */}
        <div
          ref={scrollContainerRef}
          className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-6 pb-safe space-y-4 sm:space-y-5"
        >
          {!isValidRange && (
            <div className="skin-well p-6 sm:p-8 text-center space-y-2">
              <h1 className="font-display font-bold text-lg">未找到对应签文</h1>
              <p className="text-sm m-0" style={{ color: 'var(--fg-muted)' }}>
                签号 {lotNo} 不在「{systemMeta.name}」有效范围（1–{systemMeta.totalLots}）内，请返回掷签页面重新抽取。
              </p>
            </div>
          )}

          {/* 加载态 */}
          {isValidRange && loading && (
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
      {isValidRange && !loading && error && (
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
      {isValidRange && !loading && !error && lot && (() => {
        const tierMeta = FORTUNE_TIER_META[lot.tier];
        const poemLongLine = lot.poem.some((line) => line.length > 14);
        const poemDense = lot.poem.length >= 5;

        return (
          <div className="space-y-4 sm:space-y-5">
            {/* 轻量锚点导航条（贴顶于独立滚动容器内，不改写 URL Hash） */}
            <nav
              className="oracle-anchor-bar flex items-center gap-1.5 overflow-x-auto no-scrollbar p-1.5"
              style={{ top: 0 }}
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
            <section
              id="sec-signals"
              className="skin-card p-5 sm:p-6 space-y-4 lot-section-anchor"
              style={{ scrollMarginTop: '56px' }}
            >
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
              style={{ scrollMarginTop: '56px' }}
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
            <section
              id="sec-allusion"
              className="skin-card p-5 sm:p-6 space-y-4 lot-section-anchor"
              style={{ scrollMarginTop: '56px' }}
            >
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
            <section
              id="sec-original"
              className="skin-card p-5 sm:p-6 space-y-4 lot-section-anchor"
              style={{ scrollMarginTop: '56px' }}
            >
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
            <section
              id="sec-faqs"
              className="skin-card p-5 sm:p-6 space-y-4 lot-section-anchor"
              style={{ scrollMarginTop: '56px' }}
            >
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

            {/* 模块 7：签尾寄语（解签视图不展示随机数验签证明，验签保留在抽签结果列表卡片） */}
            <section className="skin-card p-5 sm:p-6">
              <div className="text-xs font-bold mb-1.5" style={{ color: 'var(--fg-muted)' }}>
                签尾寄语
              </div>
              <p className="font-display text-sm sm:text-base leading-relaxed m-0">
                {lot.closingNote}
              </p>
            </section>
          </div>
        );
      })()}
        </div>
      </motion.div>
    </div>
  );
};
