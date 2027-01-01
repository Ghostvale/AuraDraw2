import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, Cpu, ExternalLink, Moon, Palette, ShieldCheck, Sun, Timer, Volume2, VolumeX, X } from 'lucide-react';
import { SKIN_LIST } from '../theme/skins';
import { useTheme } from '../theme/ThemeContext';
import {
  isLocalDevFallbackDefault,
  MAX_REQUEST_TIMEOUT_MS,
  MIN_REQUEST_TIMEOUT_MS,
} from '../utils/randomSigned';
import { playClick } from '../utils/sound';

const TIMEOUT_PRESETS_SEC = [3, 5, 10, 15, 30] as const;
const MIN_TIMEOUT_SEC = Math.round(MIN_REQUEST_TIMEOUT_MS / 1000);
const MAX_TIMEOUT_SEC = Math.round(MAX_REQUEST_TIMEOUT_MS / 1000);

interface SettingsSheetProps {
  open: boolean;
  onClose: () => void;
}

export const SettingsSheet: React.FC<SettingsSheetProps> = ({ open, onClose }) => {
  const {
    skin,
    setSkin,
    mode,
    setMode,
    soundEnabled,
    setSoundEnabled,
    allowEntropyFallback,
    setAllowEntropyFallback,
    requestTimeoutMs,
    setRequestTimeoutMs,
  } = useTheme();
  const isLocalDev = isLocalDevFallbackDefault();
  const currentTimeoutSec = Math.round(requestTimeoutMs / 1000);
  const [customSecInput, setCustomSecInput] = useState<string>(String(currentTimeoutSec));

  useEffect(() => {
    setCustomSecInput(String(currentTimeoutSec));
  }, [currentTimeoutSec]);

  const commitCustomTimeout = () => {
    const parsed = Number(customSecInput.trim());
    if (!Number.isFinite(parsed) || customSecInput.trim() === '') {
      setCustomSecInput(String(currentTimeoutSec));
      return;
    }
    const nextSec = Math.min(MAX_TIMEOUT_SEC, Math.max(MIN_TIMEOUT_SEC, Math.round(parsed)));
    setRequestTimeoutMs(nextSec * 1000);
    setCustomSecInput(String(nextSec));
  };

  const handleClose = () => {
    commitCustomTimeout();
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
            onClick={handleClose}
          />

          {/* Responsive Sheet / Dialog */}
          <motion.div
            initial={{ opacity: 0, y: 48, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 36, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            className="relative z-10 w-full sm:max-w-lg skin-card p-5 sm:p-6 pb-safe max-h-[88dvh] overflow-y-auto"
            style={{
              borderBottomLeftRadius: window.innerWidth < 640 ? 0 : undefined,
              borderBottomRightRadius: window.innerWidth < 640 ? 0 : undefined,
            }}
          >
            {/* Mobile Drag Handle */}
            <div className="sm:hidden w-10 h-1 rounded-full mx-auto mb-3 opacity-30" style={{ background: 'var(--fg-muted)' }} />

            <div className="flex items-center justify-between mb-5">
              <div className="flex items-center gap-2">
                <Palette className="w-5 h-5" style={{ color: 'var(--accent)' }} />
                <h2 className="font-display font-bold text-lg">外观风格与终端设置</h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  playClick(600);
                  handleClose();
                }}
                className="skin-btn-ghost w-8 h-8 flex items-center justify-center"
                aria-label="关闭设置"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Section 1: Visual Skin Selector */}
            <div className="space-y-2.5 mb-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--fg-muted)' }}>
                  视觉风格主题（Skin）
                </span>
                <span className="text-[11px] font-mono-num" style={{ color: 'var(--fg-muted)' }}>
                  可扩展 Token 引擎
                </span>
              </div>

              <div className="grid grid-cols-1 gap-2.5">
                {SKIN_LIST.map((item) => {
                  const selected = skin === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        playClick(760);
                        setSkin(item.id);
                      }}
                      className="w-full text-left p-3.5 transition-all cursor-pointer flex items-center justify-between gap-3"
                      style={{
                        background: selected ? 'var(--accent-soft)' : 'var(--bg-well)',
                        border: `var(--border-w) solid ${selected ? 'var(--accent)' : 'var(--border-subtle)'}`,
                        borderRadius: 'var(--radius-control)',
                      }}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-sm">{item.name}</span>
                          <span className="text-xs font-mono-num opacity-65">{item.englishName}</span>
                        </div>
                        <p className="text-xs mt-0.5 truncate" style={{ color: 'var(--fg-muted)' }}>
                          {item.tagline}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <div className="flex -space-x-1">
                          {item.swatches.map((hex, i) => (
                            <span
                              key={i}
                              className="w-4 h-4 rounded-full border border-black/20 inline-block"
                              style={{ backgroundColor: hex }}
                            />
                          ))}
                        </div>
                        <div
                          className="w-5 h-5 rounded-full flex items-center justify-center"
                          style={{
                            background: selected ? 'var(--accent)' : 'transparent',
                            color: selected ? 'var(--accent-fg)' : 'transparent',
                            border: selected ? 'none' : '1px solid var(--border-strong)',
                          }}
                        >
                          <Check className="w-3.5 h-3.5" />
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Section 2: Light / Dark Mode */}
            <div className="space-y-2 mb-5">
              <span className="text-xs font-bold uppercase tracking-wider block" style={{ color: 'var(--fg-muted)' }}>
                明暗模式（Color Mode）
              </span>
              <div className="grid grid-cols-2 gap-2 p-1 skin-well">
                <button
                  type="button"
                  onClick={() => {
                    playClick(680);
                    setMode('light');
                  }}
                  className={`py-2 px-3 text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer ${
                    mode === 'light' ? 'skin-btn-primary' : ''
                  }`}
                  style={mode === 'light' ? undefined : { color: 'var(--fg-secondary)' }}
                >
                  <Sun className="w-4 h-4" />
                  <span>浅色模式</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playClick(680);
                    setMode('dark');
                  }}
                  className={`py-2 px-3 text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer ${
                    mode === 'dark' ? 'skin-btn-primary' : ''
                  }`}
                  style={mode === 'dark' ? undefined : { color: 'var(--fg-secondary)' }}
                >
                  <Moon className="w-4 h-4" />
                  <span>暗夜模式</span>
                </button>
              </div>
            </div>

            {/* Section 3: Procedural Sound Effects */}
            <div className="p-3.5 skin-well flex items-center justify-between gap-3 mb-3.5">
              <div className="flex items-center gap-2.5">
                {soundEnabled ? (
                  <Volume2 className="w-5 h-5 shrink-0" style={{ color: 'var(--accent)' }} />
                ) : (
                  <VolumeX className="w-5 h-5 shrink-0" style={{ color: 'var(--fg-muted)' }} />
                )}
                <div>
                  <div className="text-sm font-semibold">拟真物理音效</div>
                  <div className="text-xs" style={{ color: 'var(--fg-muted)' }}>
                    按键微动、摇奖落球、硬币清鸣与热敏出票走纸声
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  const next = !soundEnabled;
                  setSoundEnabled(next);
                  if (next) setTimeout(() => playClick(860), 15);
                }}
                className={soundEnabled ? 'skin-btn-primary px-3 py-1.5 text-xs shrink-0' : 'skin-btn-ghost px-3 py-1.5 text-xs shrink-0'}
              >
                {soundEnabled ? '已开启' : '已静音'}
              </button>
            </div>

            {/* Section 4: Request Timeout */}
            <div className="p-3.5 skin-well space-y-2.5 mb-3.5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5 min-w-0">
                  <Timer className="w-5 h-5 shrink-0 mt-0.5" style={{ color: 'var(--accent)' }} />
                  <div className="min-w-0">
                    <div className="text-sm font-semibold">请求超时时间</div>
                    <p className="text-xs mt-1 leading-relaxed" style={{ color: 'var(--fg-muted)' }}>
                      超时后未开启系统熵降级将直接报错；已开启降级将自动切换系统熵兜底。
                    </p>
                  </div>
                </div>
                <span
                  className="text-xs font-mono-num font-semibold shrink-0 px-2 py-0.5"
                  style={{
                    color: 'var(--accent)',
                    background: 'var(--accent-soft)',
                    borderRadius: 'var(--radius-control)',
                  }}
                >
                  {currentTimeoutSec} 秒
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {TIMEOUT_PRESETS_SEC.map((sec) => {
                  const selected = requestTimeoutMs === sec * 1000;
                  return (
                    <button
                      key={sec}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => {
                        playClick(720);
                        setRequestTimeoutMs(sec * 1000);
                      }}
                      className={
                        selected
                          ? 'skin-btn-primary px-2.5 py-1 text-xs font-mono-num'
                          : 'skin-btn-ghost px-2.5 py-1 text-xs font-mono-num'
                      }
                    >
                      {sec}秒
                    </button>
                  );
                })}
                <label className="inline-flex items-center gap-1.5 ml-auto text-xs" style={{ color: 'var(--fg-muted)' }}>
                  <span>自定义</span>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={MIN_TIMEOUT_SEC}
                    max={MAX_TIMEOUT_SEC}
                    step={1}
                    value={customSecInput}
                    aria-label="自定义请求超时时间（秒）"
                    onChange={(e) => setCustomSecInput(e.target.value)}
                    onBlur={commitCustomTimeout}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        commitCustomTimeout();
                        e.currentTarget.blur();
                      }
                    }}
                    className="w-14 px-2 py-1 text-xs font-mono-num text-center"
                    style={{
                      background: 'var(--bg-card)',
                      color: 'var(--fg-primary)',
                      border: '1px solid var(--border-subtle)',
                      borderRadius: 'var(--radius-control)',
                    }}
                  />
                  <span>秒</span>
                </label>
              </div>
            </div>

            {/* Section 5: System-Entropy Fallback Consent */}
            <div className="p-3.5 skin-well space-y-2.5 mb-5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5 min-w-0">
                  <Cpu
                    className="w-5 h-5 shrink-0 mt-0.5"
                    style={{ color: allowEntropyFallback ? 'var(--warning)' : 'var(--fg-muted)' }}
                  />
                  <div className="min-w-0">
                    <div className="text-sm font-semibold">
                      允许在大气随机数不可用时，使用系统熵降级
                    </div>
                    <p className="text-xs mt-1 leading-relaxed" style={{ color: 'var(--fg-muted)' }}>
                      此选项仅代表您<strong>同意兜底降级</strong>，并非主动切换随机源。正常情况下始终优先使用大气随机数；仅当服务不可用时才降级为本机系统熵（Web Crypto，无数字签名）。
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  aria-pressed={allowEntropyFallback}
                  onClick={() => {
                    playClick(720);
                    setAllowEntropyFallback(!allowEntropyFallback);
                  }}
                  className={
                    allowEntropyFallback
                      ? 'skin-btn-primary px-3 py-1.5 text-xs shrink-0'
                      : 'skin-btn-ghost px-3 py-1.5 text-xs shrink-0'
                  }
                >
                  {allowEntropyFallback ? '同意降级' : '不允许'}
                </button>
              </div>
              {isLocalDev && (
                <div
                  className="text-[11px] px-2.5 py-1.5"
                  style={{
                    background: 'color-mix(in srgb, var(--warning) 12%, var(--bg-card))',
                    color: 'var(--fg-secondary)',
                    borderRadius: 'var(--radius-control)',
                    border: '1px solid color-mix(in srgb, var(--warning) 35%, transparent)',
                  }}
                >
                  当前为本地测试环境：同意降级时默认直接使用系统熵；如需联调线上大气随机数，请关闭此项或配置代理。
                </div>
              )}
            </div>

            {/* Section 6: Compact Verification Link */}
            <div
              className="p-3 flex items-center justify-between gap-3 text-xs"
              style={{
                background: 'var(--bg-well)',
                borderRadius: 'var(--radius-control)',
                border: '1px dashed var(--border-strong)',
              }}
            >
              <div className="flex items-center gap-2 min-w-0">
                <ShieldCheck className="w-4 h-4 shrink-0" style={{ color: 'var(--success)' }} />
                <span className="truncate" style={{ color: 'var(--fg-secondary)' }}>
                  大气随机数结果均可在卡片展开验签详情。
                </span>
              </div>
              <a
                href="https://api.random.org/signatures/form"
                target="_blank"
                rel="noopener noreferrer"
                className="shrink-0 inline-flex items-center gap-1 font-semibold underline"
                style={{ color: 'var(--accent)' }}
              >
                <span>官方验签</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
