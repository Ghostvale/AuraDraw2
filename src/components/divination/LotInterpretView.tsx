import React, { useMemo, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  BookOpen,
  Briefcase,
  Check,
  CheckCircle2,
  Compass,
  Copy,
  Heart,
  Plane,
  ShieldCheck,
  Sparkles,
  Wallet,
  XCircle,
} from 'lucide-react';
import {
  ASPECT_LABELS,
  FORTUNE_TIER_META,
  getFortuneStick,
  type AspectLevel,
  type FortuneStick,
} from '../../utils/fortuneLots';
import { copyToClipboard } from '../../utils/clipboard';
import { playClick } from '../../utils/sound';
import { readStoredLotRecords } from './FortuneLotsView';

interface LotInterpretViewProps {
  lotNo: number;
  recordId?: string;
  onBack: () => void;
}

type AspectKey = keyof FortuneStick['aspects'];

const ASPECT_ORDER: readonly AspectKey[] = [
  'career',
  'wealth',
  'love',
  'study',
  'health',
  'travel',
];

const ASPECT_ICONS: Record<AspectKey, React.ComponentType<{ className?: string }>> = {
  career: Briefcase,
  wealth: Wallet,
  love: Heart,
  study: BookOpen,
  health: Activity,
  travel: Plane,
};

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

export const LotInterpretView: React.FC<LotInterpretViewProps> = ({
  lotNo,
  recordId,
  onBack,
}) => {
  const [copiedMode, setCopiedMode] = useState<'lot' | 'sig' | 'full' | null>(null);

  const stick = getFortuneStick(lotNo);
  const matchedRecord = useMemo(() => {
    if (!recordId) return null;
    const list = readStoredLotRecords();
    return list.find((item) => item.id === recordId && item.lotNo === lotNo) ?? null;
  }, [lotNo, recordId]);

  const handleCopyLotText = async () => {
    if (!stick) return;
    playClick(760);
    const tierMeta = FORTUNE_TIER_META[stick.tier];
    const text = [
      `AuraDraw 2.0 · 第 ${String(stick.id).padStart(2, '0')} 签 · ${tierMeta.label} · 《${stick.title}》（五行·${stick.element}）`,
      stick.poem.join(' '),
      `总断：${stick.summary}`,
      `建议：${stick.advice}`,
    ].join('\n');
    if (await copyToClipboard(text)) {
      setCopiedMode('lot');
      setTimeout(() => setCopiedMode(null), 1800);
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
      setCopiedMode(kind);
      setTimeout(() => setCopiedMode(null), 1800);
    }
  };

  if (!stick) {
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
            签号 {lotNo} 不在有效范围内，请返回掷签页面重新抽取。
          </p>
        </div>
      </div>
    );
  }

  const tierMeta = FORTUNE_TIER_META[stick.tier];
  const lotCode = `第 ${String(stick.id).padStart(2, '0')} 签`;

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* 顶部返回与复制栏 */}
      <div className="flex flex-wrap items-center justify-between gap-2">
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

        <button
          type="button"
          onClick={() => void handleCopyLotText()}
          className="skin-btn-ghost px-3 py-2 text-xs sm:text-sm inline-flex items-center gap-1.5"
        >
          {copiedMode === 'lot' ? (
            <>
              <Check className="w-4 h-4" style={{ color: 'var(--success)' }} />
              <span>已复制签文</span>
            </>
          ) : (
            <>
              <Copy className="w-4 h-4" />
              <span>复制签文</span>
            </>
          )}
        </button>
      </div>

      {/* 主签面与四句签诗卡 */}
      <section
        className="skin-card p-5 sm:p-7 space-y-5"
        style={{ borderColor: `color-mix(in srgb, ${tierMeta.accentColor} 48%, var(--border-card))` }}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <span
              className="text-sm font-bold px-3 py-1 lot-tier-seal"
              style={{ ['--lot-tier-color' as string]: tierMeta.accentColor }}
            >
              {tierMeta.label}
            </span>
            <span className="font-mono-num text-sm font-bold" style={{ color: 'var(--fg-muted)' }}>
              {lotCode}
            </span>
            <span className="text-xs font-semibold px-2.5 py-1 skin-well" style={{ color: 'var(--fg-secondary)' }}>
              五行 · {stick.element}
            </span>
          </div>

          <span className="text-xs" style={{ color: 'var(--fg-muted)' }}>
            {tierMeta.toneHint}
          </span>
        </div>

        <div className="space-y-2">
          <h1 className="font-display font-bold text-2xl sm:text-3xl tracking-tight">
            《{stick.title}》
          </h1>
          <div className="flex flex-wrap items-center gap-1.5">
            {stick.keywords.map((kw) => (
              <span key={kw} className="skin-badge text-xs font-semibold px-2.5 py-0.5">
                {kw}
              </span>
            ))}
          </div>
        </div>

        {/* 签诗卡片 */}
        <div
          className="lot-slip-paper p-5 sm:p-6 text-center space-y-2 font-display text-lg sm:text-xl tracking-widest leading-relaxed"
          style={{ ['--lot-tier-color' as string]: tierMeta.accentColor }}
        >
          {stick.poem.map((line, idx) => (
            <p key={idx} className="m-0">
              {line}
            </p>
          ))}
        </div>
      </section>

      {/* 总断与诗意白话 */}
      <section className="skin-card p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Compass className="w-4 h-4" style={{ color: 'var(--accent)' }} />
          <h2 className="font-display font-bold text-base sm:text-lg">总断与诗意白话</h2>
        </div>

        <div
          className="p-3.5 text-sm sm:text-base font-semibold leading-relaxed"
          style={{
            background: 'var(--accent-soft)',
            borderRadius: 'var(--radius-control)',
            border: '1px solid color-mix(in srgb, var(--accent) 24%, transparent)',
          }}
        >
          {stick.summary}
        </div>

        <p className="text-sm sm:text-base leading-relaxed m-0" style={{ color: 'var(--fg-secondary)' }}>
          {stick.plainMeaning}
        </p>

        <div className="skin-well p-3.5 sm:p-4 space-y-1.5">
          <div className="text-xs font-bold flex items-center gap-1.5" style={{ color: 'var(--accent)' }}>
            <Sparkles className="w-3.5 h-3.5" />
            <span>核心建议</span>
          </div>
          <p className="text-sm leading-relaxed m-0" style={{ color: 'var(--fg-primary)' }}>
            {stick.advice}
          </p>
        </div>
      </section>

      {/* 6 项现代运势 */}
      <section className="skin-card p-5 sm:p-6 space-y-4">
        <h2 className="font-display font-bold text-base sm:text-lg">分项运势</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {ASPECT_ORDER.map((key) => {
            const aspect = stick.aspects[key];
            const Icon = ASPECT_ICONS[key];
            const levelColor = aspectLevelColor(aspect.level);
            return (
              <div key={key} className="skin-well p-3.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 font-bold text-sm">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{ASPECT_LABELS[key]}</span>
                  </div>
                  <span
                    className="text-xs font-bold px-2 py-0.5 lot-tier-seal"
                    style={{ ['--lot-tier-color' as string]: levelColor }}
                  >
                    {aspect.level}
                  </span>
                </div>
                <p className="text-xs sm:text-sm leading-relaxed m-0" style={{ color: 'var(--fg-secondary)' }}>
                  {aspect.text}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* 宜 / 忌 双卡 */}
      <section className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="skin-card p-4 sm:p-5 space-y-3">
          <div className="flex items-center gap-2 font-display font-bold text-base" style={{ color: 'var(--success)' }}>
            <CheckCircle2 className="w-4 h-4" />
            <span>宜</span>
          </div>
          <ul className="space-y-2 m-0 pl-0 list-none text-sm">
            {stick.dos.map((item) => (
              <li
                key={item}
                className="px-3 py-2 skin-well leading-relaxed"
                style={{ color: 'var(--fg-primary)' }}
              >
                {item}
              </li>
            ))}
          </ul>
        </div>

        <div className="skin-card p-4 sm:p-5 space-y-3">
          <div className="flex items-center gap-2 font-display font-bold text-base" style={{ color: 'var(--danger)' }}>
            <XCircle className="w-4 h-4" />
            <span>忌</span>
          </div>
          <ul className="space-y-2 m-0 pl-0 list-none text-sm">
            {stick.donts.map((item) => (
              <li
                key={item}
                className="px-3 py-2 skin-well leading-relaxed"
                style={{ color: 'var(--fg-primary)' }}
              >
                {item}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* 签尾寄语 */}
      <section className="skin-card p-5 sm:p-6">
        <div className="text-xs font-bold mb-1.5" style={{ color: 'var(--fg-muted)' }}>
          签尾寄语
        </div>
        <p className="font-display text-sm sm:text-base leading-relaxed m-0">
          {stick.closingNote}
        </p>
      </section>

      {/* 验签证明（仅当匹配当前标签页 sessionStorage 记录时展示） */}
      {matchedRecord && (
        <section className="skin-card p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-bold">
              <ShieldCheck className="w-4 h-4" style={{ color: 'var(--success)' }} />
              <span>本次抽签真随机验签证明</span>
            </div>
            <span className="text-xs font-mono-num" style={{ color: 'var(--fg-muted)' }}>
              {matchedRecord.localTime}
            </span>
          </div>

          <div className="skin-well p-3 text-xs font-mono-num space-y-2">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5" style={{ color: 'var(--fg-secondary)' }}>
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
};
