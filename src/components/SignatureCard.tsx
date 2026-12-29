import React, { useState } from 'react';
import { Check, ChevronDown, ChevronUp, Copy, Cpu, Hand, ShieldCheck, Trash2 } from 'lucide-react';
import { isSystemEntropyMeta, type SignedMeta } from '../utils/randomSigned';
import { copyToClipboard } from '../utils/clipboard';
import { playClick } from '../utils/sound';

export interface SignatureCardProps {
  seqNumber: number;
  badge?: string;
  title?: string;
  subtitle?: string;
  meta?: SignedMeta;
  /** 无数字签名（自选 / 本地手动）记录的时间显示 */
  timeLabel?: string;
  /** 无数字签名记录的顶部标记文案，默认「自选」 */
  manualBadge?: string;
  /** 无数字签名记录的底部说明文案 */
  manualNote?: string;
  highlight?: boolean;
  onDelete?: () => void;
  children: React.ReactNode;
}

function shortenSignature(sig: string): string {
  if (sig.length <= 22) return sig;
  return `${sig.slice(0, 10)}…${sig.slice(-10)}`;
}

export const SignatureCard: React.FC<SignatureCardProps> = ({
  seqNumber,
  badge,
  title,
  subtitle,
  meta,
  timeLabel,
  manualBadge = '自选',
  manualNote = '手动自选 · 无需签名验签',
  highlight = false,
  onDelete,
  children,
}) => {
  const [expanded, setExpanded] = useState(false);
  const [copiedMode, setCopiedMode] = useState<'sig' | 'full' | null>(null);
  const isFallback = isSystemEntropyMeta(meta);
  const isSignedAtmospheric = Boolean(meta && !isFallback);

  const handleCopy = async (kind: 'sig' | 'full') => {
    if (!meta || isFallback) return;
    playClick(780);
    const content =
      kind === 'sig'
        ? meta.signature
        : JSON.stringify(
            {
              random: meta.rawRandom,
              signature: meta.signature,
            },
            null,
            2
          );
    const ok = await copyToClipboard(content);
    if (ok) {
      setCopiedMode(kind);
      setTimeout(() => setCopiedMode(null), 1800);
    }
  };

  const displayTime = meta?.localTime ?? timeLabel ?? '';

  return (
    <article
      className="skin-card p-4 sm:p-5 transition-all"
      style={
        highlight
          ? {
              borderColor: 'var(--accent)',
            }
          : undefined
      }
    >
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className="font-mono-num text-xs font-bold px-2 py-0.5"
            style={{
              background: highlight ? 'var(--accent)' : 'var(--bg-well)',
              color: highlight ? 'var(--accent-fg)' : 'var(--fg-secondary)',
              borderRadius: 'var(--radius-pill)',
              border: '1px solid var(--border-subtle)',
            }}
          >
            #{seqNumber}
          </span>
          {badge && <span className="skin-badge text-xs font-semibold px-2.5 py-0.5">{badge}</span>}
          {isFallback && (
            <span className="skin-badge-manual text-xs font-bold px-2 py-0.5 inline-flex items-center gap-1 shrink-0">
              <Cpu className="w-3 h-3" />
              <span>系统熵降级</span>
            </span>
          )}
          {!meta && (
            <span className="skin-badge-manual text-xs font-bold px-2 py-0.5 inline-flex items-center gap-1 shrink-0">
              <Hand className="w-3 h-3" />
              <span>{manualBadge}</span>
            </span>
          )}
          {title && <span className="text-sm font-semibold truncate">{title}</span>}
        </div>

        {displayTime && (
          <div className="text-xs font-mono-num" style={{ color: 'var(--fg-muted)' }}>
            {displayTime}
          </div>
        )}
      </div>

      {/* Main Visual Content */}
      <div className="py-1">{children}</div>

      {subtitle && (
        <div className="mt-2 text-xs" style={{ color: 'var(--fg-muted)' }}>
          {subtitle}
        </div>
      )}

      {/* Footer Signature / Manual Tag & Actions Bar */}
      <div
        className="mt-3.5 pt-3 flex flex-wrap items-center justify-between gap-2 text-xs"
        style={{ borderTop: '1px dashed var(--border-subtle)' }}
      >
        {isSignedAtmospheric && meta ? (
          <div className="flex items-center gap-1.5 min-w-0" style={{ color: 'var(--fg-muted)' }}>
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--success)' }} />
            <span className="font-mono-num truncate">
              大气随机数 · SN:{meta.serialNumber} · {shortenSignature(meta.signature)}
            </span>
          </div>
        ) : isFallback ? (
          <div className="flex items-center gap-1.5 min-w-0" style={{ color: 'var(--fg-muted)' }}>
            <Cpu className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--warning)' }} />
            <span className="truncate">系统熵降级（Web Crypto）· 无数字签名</span>
          </div>
        ) : (
          <div className="flex items-center gap-1.5 min-w-0" style={{ color: 'var(--fg-muted)' }}>
            <Hand className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--warning)' }} />
            <span className="truncate">{manualNote}</span>
          </div>
        )}

        <div className="flex items-center gap-1.5 shrink-0 ml-auto">
          {isSignedAtmospheric && (
            <>
              <button
                type="button"
                onClick={() => handleCopy('sig')}
                className="skin-btn-ghost px-2.5 py-1 text-xs inline-flex items-center gap-1"
                title="复制 Base64 数字签名"
              >
                {copiedMode === 'sig' ? (
                  <>
                    <Check className="w-3.5 h-3.5" style={{ color: 'var(--success)' }} />
                    <span>已复制</span>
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
                onClick={() => {
                  playClick(660);
                  setExpanded((v) => !v);
                }}
                className="skin-btn-ghost px-2.5 py-1 text-xs inline-flex items-center gap-1"
              >
                <span>{expanded ? '收起' : '验签详情'}</span>
                {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </button>
            </>
          )}

          {isFallback && meta?.fallbackReason && (
            <button
              type="button"
              onClick={() => {
                playClick(660);
                setExpanded((v) => !v);
              }}
              className="skin-btn-ghost px-2.5 py-1 text-xs inline-flex items-center gap-1"
            >
              <span>{expanded ? '收起' : '降级说明'}</span>
              {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
          )}

          {onDelete && (
            <button
              type="button"
              onClick={() => {
                playClick(520);
                onDelete();
              }}
              className="skin-btn-ghost px-2 py-1 text-xs inline-flex items-center gap-1 hover:opacity-90"
              style={{ color: 'var(--danger)' }}
              title="删除此条记录（保留其余卡片序号）"
              aria-label="删除记录"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">删除</span>
            </button>
          )}
        </div>
      </div>

      {/* Expandable Full Cryptographic Payload or Fallback Details */}
      {isSignedAtmospheric && meta && expanded && (
        <div className="mt-3 p-3 skin-well text-xs space-y-2 font-mono-num">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5" style={{ color: 'var(--fg-secondary)' }}>
            <div>方法: {meta.method}</div>
            <div>序列号: #{meta.serialNumber}</div>
            <div>消耗熵: {meta.bitsUsed} bits</div>
          </div>
          <div style={{ color: 'var(--fg-muted)' }}>UTC 完成时间: {meta.completionTime}</div>
          <div>
            <div className="mb-1 font-semibold" style={{ color: 'var(--fg-secondary)' }}>
              RSA-SHA512 数字签名 (Base64):
            </div>
            <div
              className="p-2 break-all text-[11px] leading-relaxed select-all"
              style={{
                background: 'var(--bg-card)',
                borderRadius: 'var(--radius-control)',
                border: '1px solid var(--border-subtle)',
              }}
            >
              {meta.signature}
            </div>
          </div>
          <div className="flex justify-end pt-1">
            <button
              type="button"
              onClick={() => handleCopy('full')}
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
                  <span>复制完整验签载荷 (random + signature)</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {isFallback && meta && expanded && (
        <div className="mt-3 p-3 skin-well text-xs space-y-1.5">
          <div className="font-semibold" style={{ color: 'var(--fg-secondary)' }}>
            系统熵降级详情（Web Crypto CSPRNG）
          </div>
          <div className="break-words [overflow-wrap:anywhere]" style={{ color: 'var(--fg-muted)' }}>
            降级原因：{meta.fallbackReason || '大气随机数暂不可用'}
          </div>
          <div className="font-mono-num" style={{ color: 'var(--fg-muted)' }}>
            生成时间：{meta.localTime} · 本地序号 #{meta.serialNumber}（无官方数字签名）
          </div>
        </div>
      )}
    </article>
  );
};
