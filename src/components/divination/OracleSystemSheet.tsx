import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BookOpen,
  Check,
  Compass,
  Layers,
  ScrollText,
  Sparkles,
  X,
} from 'lucide-react';
import {
  FORTUNE_TUBE_STYLES,
  ORACLE_SYSTEMS,
  getOracleSystemMeta,
  type FortuneTubeStyleId,
  type OracleSystemId,
} from '../../utils/fortuneLots';
import { playClick } from '../../utils/sound';

interface OracleSystemSheetProps {
  open: boolean;
  selectedSystemId: OracleSystemId;
  currentTubeStyle: FortuneTubeStyleId;
  onClose: () => void;
  onSelectSystem: (
    systemId: OracleSystemId,
    options: { applyRecommendedTube: boolean }
  ) => void;
}

export const OracleSystemSheet: React.FC<OracleSystemSheetProps> = ({
  open,
  selectedSystemId,
  currentTubeStyle,
  onClose,
  onSelectSystem,
}) => {
  const [previewId, setPreviewId] = useState<OracleSystemId>(selectedSystemId);
  const [applyRecommendedTube, setApplyRecommendedTube] = useState(false);

  useEffect(() => {
    if (!open) return;
    setPreviewId(selectedSystemId);
    setApplyRecommendedTube(false);
  }, [open, selectedSystemId]);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        playClick(600);
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  const previewMeta = getOracleSystemMeta(previewId);
  const recommendedTube =
    FORTUNE_TUBE_STYLES.find((s) => s.id === previewMeta.recommendedTubeStyle) ??
    FORTUNE_TUBE_STYLES[0];
  const isAlreadySelected = previewId === selectedSystemId;
  const tubeMatchesRecommendation = currentTubeStyle === recommendedTube.id;

  const handleConfirm = () => {
    if (isAlreadySelected && !(applyRecommendedTube && !tubeMatchesRecommendation)) {
      playClick(640);
      onClose();
      return;
    }
    playClick(780);
    onSelectSystem(previewId, {
      applyRecommendedTube: applyRecommendedTube && !tubeMatchesRecommendation,
    });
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
            onClick={() => {
              playClick(600);
              onClose();
            }}
          />

          {/* Responsive Bottom Sheet (Mobile) / Centered Dialog (Desktop) */}
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="oracle-system-sheet-title"
            initial={{ opacity: 0, y: 48, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 36, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            className="relative z-10 w-full sm:max-w-3xl skin-card flex flex-col max-h-[90dvh] rounded-b-none sm:rounded-b-[var(--radius-card)] overflow-hidden"
          >
            {/* Mobile Drag Handle */}
            <div
              className="sm:hidden w-10 h-1 rounded-full mx-auto mt-2.5 mb-1 opacity-30 shrink-0"
              style={{ background: 'var(--fg-muted)' }}
            />

            {/* Header */}
            <div
              className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3.5 sm:py-4 shrink-0"
              style={{ borderBottom: '1px solid var(--border-subtle)' }}
            >
              <div className="flex items-center gap-2 min-w-0">
                <ScrollText className="w-5 h-5 shrink-0" style={{ color: 'var(--accent)' }} />
                <div className="min-w-0">
                  <h2
                    id="oracle-system-sheet-title"
                    className="font-display font-bold text-base sm:text-lg truncate"
                  >
                    灵签体系选择与简介
                  </h2>
                  <p className="text-[11px] sm:text-xs truncate" style={{ color: 'var(--fg-muted)' }}>
                    共 7 套体系 · 先览渊源与指引，再确认切换
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  playClick(600);
                  onClose();
                }}
                className="skin-btn-ghost w-8 h-8 flex items-center justify-center shrink-0"
                aria-label="关闭灵签体系选择弹窗"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Body: Left System List + Right Full Preview */}
            <div className="flex-1 min-h-0 flex flex-col md:grid md:grid-cols-[240px_1fr] overflow-hidden">
              {/* System Selector List (Horizontal Scroll on Mobile, Vertical Sidebar on Desktop) */}
              <div
                className="shrink-0 overflow-x-auto md:overflow-x-visible md:overflow-y-auto no-scrollbar p-3 md:p-3.5 flex md:flex-col gap-2 oracle-sheet-sidebar"
                role="tablist"
                aria-label="可选灵签体系"
              >
                {ORACLE_SYSTEMS.map((sys) => {
                  const isPreview = sys.id === previewId;
                  const isCurrent = sys.id === selectedSystemId;
                  return (
                    <button
                      key={sys.id}
                      type="button"
                      role="tab"
                      aria-selected={isPreview}
                      onClick={() => {
                        playClick(720);
                        setPreviewId(sys.id);
                      }}
                      className="oracle-system-option shrink-0 md:shrink md:w-full text-left p-2.5 sm:p-3 transition-all cursor-pointer flex items-center justify-between gap-2 min-w-[144px] md:min-w-0"
                      data-active={isPreview ? 'true' : 'false'}
                      style={{ ['--oracle-sys-color' as string]: sys.accentColor }}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span
                            className="w-2 h-2 rounded-full shrink-0"
                            style={{ backgroundColor: sys.accentColor }}
                          />
                          <span className="font-bold text-xs sm:text-sm truncate">
                            {sys.shortName}
                          </span>
                          {isCurrent && (
                            <span className="skin-badge text-[10px] font-bold px-1.5 py-0.5 shrink-0">
                              当前
                            </span>
                          )}
                        </div>
                        <div
                          className="text-[11px] font-mono-num mt-0.5 truncate"
                          style={{ color: 'var(--fg-muted)' }}
                        >
                          {sys.badgeText}
                        </div>
                      </div>
                      <Check
                        className="w-3.5 h-3.5 shrink-0 hidden md:block transition-opacity"
                        style={{
                          color: 'var(--accent)',
                          opacity: isPreview ? 1 : 0,
                        }}
                      />
                    </button>
                  );
                })}
              </div>

              {/* Right Preview Detail Panel */}
              <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 space-y-4">
                {/* Title & Tagline */}
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className="lot-tier-seal text-xs font-bold px-2.5 py-0.5"
                      style={{ ['--lot-tier-color' as string]: previewMeta.accentColor }}
                    >
                      {previewMeta.badgeText}
                    </span>
                    <span
                      className="text-xs font-mono-num px-2 py-0.5 skin-well"
                      style={{ color: 'var(--fg-muted)' }}
                    >
                      共 {previewMeta.totalLots} 签 · RANDOM.ORG 真随机
                    </span>
                    {isAlreadySelected && (
                      <span className="skin-badge text-[11px] font-bold px-2 py-0.5">
                        当前使用中
                      </span>
                    )}
                  </div>

                  <div>
                    <h3 className="font-display font-bold text-xl sm:text-2xl tracking-tight">
                      {previewMeta.name}
                    </h3>
                    <p
                      className="text-xs sm:text-sm font-medium mt-1"
                      style={{ color: 'var(--fg-secondary)' }}
                    >
                      {previewMeta.tagline}
                    </p>
                  </div>

                  {/* Focus Areas */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {previewMeta.focusAreas.map((area) => (
                      <span
                        key={area}
                        className="text-[11px] font-semibold px-2.5 py-0.5 skin-well"
                        style={{ color: 'var(--fg-secondary)' }}
                      >
                        {area}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Intro */}
                <div
                  className="p-3.5 text-xs sm:text-sm leading-relaxed"
                  style={{
                    background: 'var(--accent-soft)',
                    borderRadius: 'var(--radius-control)',
                    border: '1px solid color-mix(in srgb, var(--accent) 24%, transparent)',
                    color: 'var(--fg-primary)',
                  }}
                >
                  {previewMeta.intro}
                </div>

                {/* Structured Meta Sections */}
                <div className="grid grid-cols-1 gap-3">
                  <div className="skin-well p-3.5 space-y-1">
                    <div className="text-xs font-bold flex items-center gap-1.5 oracle-accent-label">
                      <BookOpen className="w-3.5 h-3.5" />
                      <span>历史渊源</span>
                    </div>
                    <p
                      className="text-xs sm:text-sm leading-relaxed m-0"
                      style={{ color: 'var(--fg-secondary)' }}
                    >
                      {previewMeta.origin}
                    </p>
                  </div>

                  <div className="skin-well p-3.5 space-y-1">
                    <div className="text-xs font-bold flex items-center gap-1.5 oracle-accent-label">
                      <Compass className="w-3.5 h-3.5" />
                      <span>求签指引</span>
                    </div>
                    <p
                      className="text-xs sm:text-sm leading-relaxed m-0"
                      style={{ color: 'var(--fg-secondary)' }}
                    >
                      {previewMeta.ritualGuide}
                    </p>
                  </div>

                  <div className="skin-well p-3.5 space-y-1">
                    <div className="text-xs font-bold flex items-center gap-1.5 oracle-accent-label">
                      <Layers className="w-3.5 h-3.5" />
                      <span>签等说明</span>
                    </div>
                    <p
                      className="text-xs sm:text-sm leading-relaxed m-0"
                      style={{ color: 'var(--fg-secondary)' }}
                    >
                      {previewMeta.tierGuide}
                    </p>
                  </div>
                </div>

                {/* Signal Dimensions & Recommended Tube */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="skin-well p-3.5 space-y-2">
                    <div
                      className="text-xs font-bold flex items-center gap-1.5"
                      style={{ color: 'var(--fg-muted)' }}
                    >
                      <Sparkles className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                      <span>核心信号维度</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {previewMeta.signalDimensions.map((dim) => (
                        <span
                          key={dim}
                          className="text-[11px] font-semibold px-2 py-0.5"
                          style={{
                            background: 'var(--bg-card)',
                            color: 'var(--fg-primary)',
                            border: '1px solid var(--border-subtle)',
                            borderRadius: 'var(--radius-pill)',
                          }}
                        >
                          {dim}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="skin-well p-3.5 space-y-2">
                    <div className="text-xs font-bold" style={{ color: 'var(--fg-muted)' }}>
                      推荐签筒材质
                    </div>
                    <div className="flex items-center gap-2.5">
                      <span
                        className="w-7 h-7 rounded-full shrink-0 border border-black/20"
                        style={{
                          background: `radial-gradient(circle at 30% 30%, ${recommendedTube.accent}, ${recommendedTube.swatch} 72%)`,
                        }}
                      />
                      <div className="min-w-0">
                        <div className="text-xs sm:text-sm font-bold truncate">
                          {recommendedTube.label}
                        </div>
                        <div
                          className="text-[11px] truncate"
                          style={{ color: 'var(--fg-muted)' }}
                        >
                          {recommendedTube.subtitle}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Footer Actions */}
            <div
              className="px-4 sm:px-6 py-3 sm:py-3.5 pb-safe shrink-0 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5"
              style={{
                background: 'var(--bg-card)',
                borderTop: '1px solid var(--border-subtle)',
              }}
            >
              {!tubeMatchesRecommendation ? (
                <label className="inline-flex items-center gap-2 text-xs cursor-pointer select-none min-w-0">
                  <input
                    type="checkbox"
                    checked={applyRecommendedTube}
                    onChange={(e) => {
                      playClick(680);
                      setApplyRecommendedTube(e.target.checked);
                    }}
                    className="w-4 h-4 rounded accent-[var(--accent)] shrink-0 cursor-pointer"
                  />
                  <span className="truncate" style={{ color: 'var(--fg-secondary)' }}>
                    同步切换为推荐签筒材质（{recommendedTube.label}）
                  </span>
                </label>
              ) : (
                <span className="text-xs" style={{ color: 'var(--fg-muted)' }}>
                  当前已使用推荐签筒材质：{recommendedTube.label}
                </span>
              )}

              <button
                type="button"
                onClick={handleConfirm}
                className={`${
                  isAlreadySelected && !(applyRecommendedTube && !tubeMatchesRecommendation)
                    ? 'skin-btn-ghost'
                    : 'skin-btn-primary'
                } px-5 py-2.5 text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 shrink-0`}
              >
                {isAlreadySelected && !(applyRecommendedTube && !tubeMatchesRecommendation) ? (
                  <span>当前体系 · 关闭</span>
                ) : isAlreadySelected ? (
                  <span>应用推荐材质 · 关闭</span>
                ) : (
                  <>
                    <Check className="w-4 h-4" />
                    <span>选用《{previewMeta.name}》</span>
                  </>
                )}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
