import React, { useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AlertCircle, Minus, Plus, RotateCcw, SlidersHorizontal, Sparkles, Trash2, X } from 'lucide-react';
import {
  buildWheelSlices,
  formatWeightPercent,
  generateSignedInteger,
  pickWeightedOption,
  validateWheelOptions,
  wheelTargetAngleForSlice,
  type SignedIntegersResponse,
  type WheelOption,
} from '../../utils/randomSigned';
import { SignatureCard } from '../SignatureCard';
import { playClick, playRevealChord, playWheelTick } from '../../utils/sound';

interface WheelTheme {
  id: string;
  name: string;
  colors: string[];
  textColor: string;
}

const WHEEL_THEMES: readonly WheelTheme[] = [
  {
    id: 'aurora',
    name: '极光星云',
    colors: ['#2563eb', '#7c3aed', '#0d9488', '#ea580c', '#db2777', '#4f46e5', '#059669', '#d97706'],
    textColor: '#ffffff',
  },
  {
    id: 'carnival',
    name: '嘉年华',
    colors: ['#ef4444', '#f59e0b', '#10b981', '#3b82f6', '#8b5cf6', '#ec4899', '#14b8a6', '#f97316'],
    textColor: '#ffffff',
  },
  {
    id: 'neon',
    name: '赛博霓虹',
    colors: ['#06b6d4', '#ec4899', '#84cc16', '#a855f7', '#f43f5e', '#3b82f6', '#eab308', '#10b981'],
    textColor: '#09090b',
  },
  {
    id: 'macaron',
    name: '马卡龙',
    colors: ['#fda4af', '#fde047', '#86efac', '#93c5fd', '#d8b4fe', '#fdba74', '#67e8f9', '#f9a8d4'],
    textColor: '#1e293b',
  },
  {
    id: 'guofeng',
    name: '国风丹青',
    colors: ['#991b1b', '#b45309', '#1e3a8a', '#065f46', '#7c2d12', '#374151', '#831843', '#4338ca'],
    textColor: '#fef3c7',
  },
] as const;

const DEFAULT_OPTIONS: WheelOption[] = [
  { id: 'w1', label: '火锅', weight: 2 },
  { id: 'w2', label: '烧烤', weight: 2 },
  { id: 'w3', label: '日料寿喜烧', weight: 1 },
  { id: 'w4', label: '粤式茶餐厅', weight: 2 },
  { id: 'w5', label: '轻食沙拉', weight: 1 },
];

interface WheelRecord {
  id: string;
  seqNumber: number;
  winner: string;
  probability: string;
  resp: SignedIntegersResponse;
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeSectorPath(cx: number, cy: number, r: number, startAngle: number, endAngle: number): string {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArc = endAngle - startAngle <= 180 ? '0' : '1';
  return `M ${cx} ${cy} L ${start.x} ${start.y} A ${r} ${r} 0 ${largeArc} 0 ${end.x} ${end.y} Z`;
}

export const WheelGame: React.FC = () => {
  const [options, setOptions] = useState<WheelOption[]>(DEFAULT_OPTIONS);
  const [draftOptions, setDraftOptions] = useState<WheelOption[]>(DEFAULT_OPTIONS);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editorError, setEditorError] = useState<string | null>(null);

  const [themeId, setThemeId] = useState<string>('aurora');
  const [angle, setAngle] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [winnerBanner, setWinnerBanner] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [records, setRecords] = useState<WheelRecord[]>([]);
  const seqRef = useRef(1);

  const theme = WHEEL_THEMES.find((t) => t.id === themeId) ?? WHEEL_THEMES[0];
  const slices = useMemo(() => buildWheelSlices(options), [options]);
  const totalWeight = useMemo(() => options.reduce((a, b) => a + b.weight, 0), [options]);

  const handleSpin = async () => {
    if (spinning) return;
    setError(null);
    setWinnerBanner(null);

    let validOpts: WheelOption[];
    try {
      validOpts = validateWheelOptions(options);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      return;
    }

    const weightSum = validOpts.reduce((acc, o) => acc + o.weight, 0);
    playClick(760);
    setSpinning(true);

    try {
      const resp = await generateSignedInteger(0, weightSum - 1);
      const ticket = resp.data[0] ?? 0;
      const winOptionIdx = pickWeightedOption(validOpts, ticket);
      const validSlices = buildWheelSlices(validOpts);
      const candidateSlices = validSlices.filter((s) => s.optionIndex === winOptionIdx);
      const chosenSlice = candidateSlices[ticket % candidateSlices.length] ?? validSlices[0];

      const nextAngle = wheelTargetAngleForSlice(angle, chosenSlice);
      setAngle(nextAngle);

      // Play decelerating ratchet ticks during 3.8s spin
      [120, 260, 430, 630, 880, 1180, 1550, 1980, 2500, 3100].forEach((ms) => {
        window.setTimeout(() => playWheelTick(), ms);
      });

      await new Promise((r) => setTimeout(r, 3850));

      const winOpt = validOpts[winOptionIdx];
      const prob = formatWeightPercent(winOpt.weight, weightSum);
      setWinnerBanner(`${winOpt.label}（权重占比 ${prob}）`);
      playRevealChord();

      const seq = seqRef.current++;
      setRecords((prev) => [
        {
          id: `wheel-${Date.now()}-${seq}`,
          seqNumber: seq,
          winner: winOpt.label,
          probability: prob,
          resp,
        },
        ...prev,
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSpinning(false);
    }
  };

  const openEditor = () => {
    playClick(700);
    setDraftOptions(options.map((o) => ({ ...o })));
    setEditorError(null);
    setEditorOpen(true);
  };

  const saveEditor = () => {
    try {
      const cleaned = validateWheelOptions(draftOptions);
      playClick(800);
      setOptions(cleaned);
      setEditorOpen(false);
    } catch (err) {
      setEditorError(err instanceof Error ? err.message : String(err));
    }
  };

  const draftTotalWeight = draftOptions.reduce((acc, o) => acc + (o.label.trim() ? o.weight : 0), 0);

  return (
    <div className="space-y-4">
      <div className="skin-card p-5 space-y-4">
        {/* Top Controls: Theme Pills + Edit Options */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="max-w-full min-w-0 flex items-center gap-1.5 flex-nowrap overflow-x-auto overflow-y-hidden no-scrollbar touch-pan-x overscroll-x-contain overscroll-y-none py-1.5 px-1 -mx-1">
            {WHEEL_THEMES.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  playClick(680);
                  setThemeId(t.id);
                }}
                className={`px-2.5 py-1 text-xs font-semibold shrink-0 cursor-pointer ${
                  themeId === t.id ? 'skin-btn-primary' : 'skin-btn-ghost'
                }`}
              >
                {t.name}
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={spinning}
            onClick={openEditor}
            className="skin-btn-ghost px-3 py-1.5 text-xs inline-flex items-center gap-1.5 shrink-0"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
            <span>编辑选项与权重 ({options.length})</span>
          </button>
        </div>

        {/* Wheel Stage */}
        <div className="skin-well p-5 flex flex-col items-center justify-center relative">
          {/* Top 12-o'clock Pointer Pawl */}
          <div className="relative z-10 -mb-3">
            <svg width="30" height="32" viewBox="0 0 30 32">
              <polygon
                points="15,30 3,4 27,4"
                fill="var(--accent)"
                stroke="#ffffff"
                strokeWidth="2.5"
              />
            </svg>
          </div>

          <div className="relative w-64 h-64 sm:w-76 sm:h-76">
            <svg
              viewBox="0 0 260 260"
              className="w-full h-full drop-shadow-lg"
              style={{
                transform: `rotate(${angle}deg)`,
                transition: spinning ? 'transform 3.8s cubic-bezier(0.14, 0.88, 0.22, 1)' : 'none',
              }}
            >
              <circle cx="130" cy="130" r="126" fill="#18181b" />
              {slices.map((slice, idx) => {
                const color = theme.colors[slice.optionIndex % theme.colors.length];
                const midAngle = (slice.startDeg + slice.endDeg) / 2;
                const labelPos = polarToCartesian(130, 130, 80, midAngle);
                const shortLabel = slice.label.length > 6 ? `${slice.label.slice(0, 5)}…` : slice.label;

                return (
                  <g key={idx}>
                    <path
                      d={describeSectorPath(130, 130, 120, slice.startDeg, slice.endDeg)}
                      fill={color}
                      stroke="rgba(255,255,255,0.4)"
                      strokeWidth="1.4"
                    />
                    <text
                      x={labelPos.x}
                      y={labelPos.y}
                      fill={theme.textColor}
                      fontSize="10.5"
                      fontWeight="800"
                      textAnchor="middle"
                      dominantBaseline="middle"
                      transform={`rotate(${midAngle}, ${labelPos.x}, ${labelPos.y})`}
                    >
                      {shortLabel}
                    </text>
                  </g>
                );
              })}
              {/* Center Cap */}
              <circle cx="130" cy="130" r="22" fill="#18181b" stroke="#ffffff" strokeWidth="3" />
              <circle cx="130" cy="130" r="8" fill="var(--accent)" />
            </svg>
          </div>

          {winnerBanner && (
            <div className="mt-3 px-3.5 py-1.5 skin-badge text-xs sm:text-sm font-bold">
              🎉 命中：{winnerBanner}
            </div>
          )}
        </div>

        {/* Weight Summary Chips */}
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          {options.map((o) => (
            <span key={o.id} className="skin-well px-2.5 py-1 font-mono-num">
              {o.label} <strong style={{ color: 'var(--accent)' }}>{formatWeightPercent(o.weight, totalWeight)}</strong>
            </span>
          ))}
        </div>

        <button
          type="button"
          disabled={spinning}
          onClick={handleSpin}
          className="skin-btn-primary w-full py-3 text-base flex items-center justify-center gap-2"
        >
          <Sparkles className={`w-4 h-4 ${spinning ? 'animate-spin' : ''}`} />
          <span>{spinning ? '真随机采样旋转中…' : '转动幸运转盘'}</span>
        </button>

        {error && (
          <div className="text-xs sm:text-sm flex items-start gap-2" style={{ color: 'var(--danger)' }}>
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}
      </div>

      {/* Records */}
      <div className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <span className="text-sm font-bold">转盘记录 ({records.length})</span>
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
            badge="加权转盘"
            meta={rec.resp}
            highlight={idx === 0}
            onDelete={() => setRecords((prev) => prev.filter((x) => x.id !== rec.id))}
          >
            <div className="skin-well px-4 py-3 flex items-center justify-between gap-2">
              <span className="font-bold text-lg">{rec.winner}</span>
              <span className="skin-badge px-2.5 py-0.5 text-xs font-mono-num font-semibold">
                概率 {rec.probability}
              </span>
            </div>
          </SignatureCard>
        ))}
      </div>

      {/* Weighted Options Editor Modal / Sheet */}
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
                <h3 className="font-display font-bold text-base">编辑转盘选项与权重 (2–12 项)</h3>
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
                    <input
                      type="text"
                      value={item.label}
                      placeholder={`选项 ${idx + 1}`}
                      onChange={(e) => {
                        const val = e.target.value;
                        setDraftOptions((prev) =>
                          prev.map((row) => (row.id === item.id ? { ...row, label: val } : row))
                        );
                      }}
                      className="skin-input flex-1 px-3 py-1.5 text-sm min-w-0"
                    />

                    {/* Weight Stepper 1..10 */}
                    <div className="flex items-center gap-1 skin-well px-1.5 py-1 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          setDraftOptions((prev) =>
                            prev.map((r) =>
                              r.id === item.id ? { ...r, weight: Math.max(1, r.weight - 1) } : r
                            )
                          )
                        }
                        className="w-6 h-6 flex items-center justify-center cursor-pointer"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="font-mono-num text-xs font-bold w-5 text-center">{item.weight}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setDraftOptions((prev) =>
                            prev.map((r) =>
                              r.id === item.id ? { ...r, weight: Math.min(10, r.weight + 1) } : r
                            )
                          )
                        }
                        className="w-6 h-6 flex items-center justify-center cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>

                    <span className="font-mono-num text-xs w-11 text-right shrink-0" style={{ color: 'var(--fg-muted)' }}>
                      {item.label.trim() ? formatWeightPercent(item.weight, draftTotalWeight) : '0%'}
                    </span>

                    <button
                      type="button"
                      disabled={draftOptions.length <= 2}
                      onClick={() =>
                        setDraftOptions((prev) => prev.filter((r) => r.id !== item.id))
                      }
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
                        { id: `w-${Date.now()}`, label: `选项 ${prev.length + 1}`, weight: 1 },
                      ])
                    }
                    className="skin-btn-ghost px-3 py-1.5 text-xs inline-flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>添加选项</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setDraftOptions(DEFAULT_OPTIONS.map((o) => ({ ...o })))}
                    className="skin-btn-ghost px-2.5 py-1.5 text-xs inline-flex items-center gap-1"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>恢复默认</span>
                  </button>
                </div>

                <button type="button" onClick={saveEditor} className="skin-btn-primary px-5 py-2 text-xs">
                  保存生效
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
