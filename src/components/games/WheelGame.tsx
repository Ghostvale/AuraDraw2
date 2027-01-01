import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AlertCircle, Hand, Minus, Plus, RotateCcw, SlidersHorizontal, Sparkles, Trash2, X } from 'lucide-react';
import {
  buildWheelSlices,
  formatLocalTime,
  formatWeightPercent,
  generateSignedInteger,
  isRequestAbortedError,
  pickWeightedOption,
  validateWheelOptions,
  wheelTargetAngleForSlice,
  type SignedIntegersResponse,
  type WheelOption,
} from '../../utils/randomSigned';
import { SignatureCard } from '../SignatureCard';
import { playClick, playRevealChord, playWheelTick } from '../../utils/sound';
import ManualWheelArena, { type ManualWheelResult } from './ManualWheelArena';

class ManualWheelErrorBoundary extends React.Component<
  { onClose: () => void; children: React.ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="fixed inset-0 z-50 bg-[#090d0b] text-white flex flex-col items-center justify-center px-6 text-center gap-4">
          <div className="text-base font-bold text-amber-200">3D 物理转盘加载异常</div>
          <p className="text-xs text-white/70 max-w-xs leading-relaxed">
            当前页面渲染遇到异常，请点击下方按钮返回。
          </p>
          <button
            type="button"
            onClick={this.props.onClose}
            className="px-5 py-2.5 rounded-xl bg-amber-400 text-zinc-950 font-bold text-sm cursor-pointer"
          >
            返回转盘
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

type WheelThemeId = 'aurora' | 'carnival' | 'neon' | 'macaron' | 'guofeng';

interface WheelTheme {
  id: WheelThemeId;
  name: string;
  colors: string[];
  textColor: string;
  fontFamily?: string;
  stageStyle: React.CSSProperties;
  bannerStyle: React.CSSProperties;
}

const WHEEL_THEMES: readonly WheelTheme[] = [
  {
    id: 'aurora',
    name: '极光星盘',
    colors: ['#1d4ed8', '#6d28d9', '#0f766e', '#4338ca', '#0369a1', '#7e22ce', '#047857', '#3730a3'],
    textColor: '#f8fafc',
    stageStyle: {
      background:
        'radial-gradient(circle at 50% 35%, #162248 0%, #0a1026 65%, #050814 100%)',
      border: '1px solid rgba(125, 211, 252, 0.25)',
      boxShadow: 'inset 0 0 36px rgba(56, 189, 248, 0.12)',
    },
    bannerStyle: {
      background: 'rgba(15, 23, 42, 0.78)',
      color: '#e0f2fe',
      border: '1px solid rgba(125, 211, 252, 0.45)',
    },
  },
  {
    id: 'carnival',
    name: '嘉年华灯盘',
    colors: ['#dc2626', '#f59e0b', '#059669', '#2563eb', '#9333ea', '#e11d48', '#0d9488', '#ea580c'],
    textColor: '#ffffff',
    stageStyle: {
      background:
        'radial-gradient(ellipse at 50% 40%, #451019 0%, #24070c 68%, #120306 100%)',
      border: '1px solid rgba(251, 191, 36, 0.35)',
      boxShadow: 'inset 0 0 34px rgba(245, 158, 11, 0.14)',
    },
    bannerStyle: {
      background: 'rgba(69, 10, 10, 0.85)',
      color: '#fef08a',
      border: '1px solid rgba(251, 191, 36, 0.55)',
    },
  },
  {
    id: 'neon',
    name: '赛博霓虹',
    colors: ['#22d3ee', '#f472b6', '#a3e635', '#c084fc', '#fb7185', '#38bdf8', '#facc15', '#34d399'],
    textColor: '#f8fafc',
    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
    stageStyle: {
      background:
        'radial-gradient(circle at 50% 50%, #0b132b 0%, #05070e 72%), repeating-linear-gradient(0deg, rgba(34,211,238,0.05) 0 1px, transparent 1px 22px), repeating-linear-gradient(90deg, rgba(34,211,238,0.05) 0 1px, transparent 1px 22px)',
      border: '1px solid rgba(34, 211, 238, 0.35)',
      boxShadow: 'inset 0 0 32px rgba(236, 72, 153, 0.12)',
    },
    bannerStyle: {
      background: 'rgba(5, 8, 18, 0.88)',
      color: '#67e8f9',
      border: '1px solid rgba(34, 211, 238, 0.65)',
      boxShadow: '0 0 14px rgba(34, 211, 238, 0.28)',
    },
  },
  {
    id: 'macaron',
    name: '马卡龙甜点',
    colors: ['#fda4af', '#fde68a', '#a7f3d0', '#bfdbfe', '#ddd6fe', '#fed7aa', '#a5f3fc', '#fbcfe8'],
    textColor: '#47303b',
    stageStyle: {
      background:
        'radial-gradient(circle at 50% 30%, #fffaf7 0%, #fdf0f5 65%, #f9e4ee 100%)',
      border: '1px solid rgba(244, 114, 182, 0.28)',
      boxShadow: 'inset 0 0 28px rgba(251, 182, 206, 0.22)',
    },
    bannerStyle: {
      background: 'rgba(255, 255, 255, 0.92)',
      color: '#be185d',
      border: '1px solid rgba(244, 114, 182, 0.45)',
    },
  },
  {
    id: 'guofeng',
    name: '国风罗盘',
    colors: ['#8f1d1d', '#9a5b13', '#1e3a5f', '#195443', '#6b2737', '#3f4756', '#7c2d12', '#31446b'],
    textColor: '#fef3c7',
    fontFamily: 'Georgia, "Songti SC", "STSong", serif',
    stageStyle: {
      background:
        'radial-gradient(circle at 50% 40%, #2c1a12 0%, #1b0f0a 70%, #110906 100%)',
      border: '1px solid rgba(217, 155, 67, 0.4)',
      boxShadow: 'inset 0 0 36px rgba(180, 120, 40, 0.14)',
    },
    bannerStyle: {
      background: 'rgba(42, 20, 14, 0.88)',
      color: '#fde68a',
      border: '1px solid rgba(217, 155, 67, 0.55)',
    },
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
  manual: boolean;
  localTime: string;
  resp?: SignedIntegersResponse;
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

function describeArcPath(cx: number, cy: number, r: number, startAngle: number, endAngle: number): string {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArc = endAngle - startAngle <= 180 ? '0' : '1';
  return `M ${start.x} ${start.y} A ${r} ${r} 0 ${largeArc} 0 ${end.x} ${end.y}`;
}

/** 5 套主题专属顶部指针组件 */
const ThemePointer: React.FC<{ themeId: WheelThemeId }> = ({ themeId }) => {
  switch (themeId) {
    case 'aurora':
      return (
        <svg width="38" height="44" viewBox="0 0 38 44" style={{ filter: 'drop-shadow(0 3px 6px rgba(56,189,248,0.55))' }}>
          <polygon points="19,42 7,12 19,2 31,12" fill="#e2e8f0" stroke="#38bdf8" strokeWidth="1.6" />
          <polygon points="19,38 12,13 19,6 26,13" fill="#0ea5e9" />
          <circle cx="19" cy="14" r="4.2" fill="#fef08a" stroke="#ffffff" strokeWidth="1.2" />
        </svg>
      );
    case 'carnival':
      return (
        <svg width="38" height="44" viewBox="0 0 38 44" style={{ filter: 'drop-shadow(0 4px 6px rgba(0,0,0,0.45))' }}>
          <circle cx="19" cy="12" r="10" fill="#b45309" stroke="#fde047" strokeWidth="2" />
          <path d="M11 14 L27 14 L19 42 Z" fill="#dc2626" stroke="#fef08a" strokeWidth="1.8" strokeLinejoin="round" />
          <circle cx="19" cy="12" r="4" fill="#fef3c7" />
        </svg>
      );
    case 'neon':
      return (
        <svg width="38" height="44" viewBox="0 0 38 44" style={{ filter: 'drop-shadow(0 0 8px rgba(34,211,238,0.85))' }}>
          <polygon points="19,42 5,8 19,16 33,8" fill="#090d16" stroke="#22d3ee" strokeWidth="2" />
          <polygon points="19,35 11,13 19,18 27,13" fill="#ec4899" />
          <line x1="19" y1="2" x2="19" y2="14" stroke="#22d3ee" strokeWidth="2" />
        </svg>
      );
    case 'macaron':
      return (
        <svg width="38" height="44" viewBox="0 0 38 44" style={{ filter: 'drop-shadow(0 3px 6px rgba(244,114,182,0.4))' }}>
          <path
            d="M19 41 C19 41 6 24 6 14 C6 6.8 11.8 2 19 2 C26.2 2 32 6.8 32 14 C32 24 19 41 19 41 Z"
            fill="#fb7185"
            stroke="#ffffff"
            strokeWidth="2.4"
          />
          <circle cx="19" cy="14" r="5" fill="#fff1f2" />
          <circle cx="19" cy="14" r="2.2" fill="#f43f5e" />
        </svg>
      );
    case 'guofeng':
    default:
      return (
        <svg width="40" height="46" viewBox="0 0 40 46" style={{ filter: 'drop-shadow(0 4px 7px rgba(0,0,0,0.5))' }}>
          <path
            d="M20 44 L11 18 C7 14 9 5 16 5 C18 5 19 6 20 7 C21 6 22 5 24 5 C31 5 33 14 29 18 Z"
            fill="#d99b43"
            stroke="#fef3c7"
            strokeWidth="1.5"
          />
          <circle cx="20" cy="14" r="5.2" fill="#15803d" stroke="#fde68a" strokeWidth="1.4" />
          <circle cx="20" cy="14" r="2" fill="#bbf7d0" />
        </svg>
      );
  }
};

/** 5 套主题专属静态外框（不随转盘旋转，提供强实体结构辨识度） */
const ThemeStaticFrame: React.FC<{ themeId: WheelThemeId; spinning: boolean; uid: string }> = ({
  themeId,
  spinning,
  uid,
}) => {
  const cx = 140;
  const cy = 140;

  if (themeId === 'aurora') {
    return (
      <svg viewBox="0 0 280 280" className="w-full h-full pointer-events-none">
        <defs>
          <linearGradient id={`aurBezel-${uid}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#93c5fd" />
            <stop offset="50%" stopColor="#1e3a8a" />
            <stop offset="100%" stopColor="#c4b5fd" />
          </linearGradient>
        </defs>
        {/* 星盘金属双外环 */}
        <circle cx={cx} cy={cy} r="136" fill="none" stroke={`url(#aurBezel-${uid})`} strokeWidth="6" />
        <circle cx={cx} cy={cy} r="130" fill="none" stroke="rgba(186,230,253,0.45)" strokeWidth="1" />
        {/* 36 刻度线与 12 星座节点 */}
        {Array.from({ length: 36 }).map((_, i) => {
          const deg = i * 10;
          const isMajor = i % 3 === 0;
          const p1 = polarToCartesian(cx, cy, isMajor ? 127 : 130, deg);
          const p2 = polarToCartesian(cx, cy, 136, deg);
          return (
            <g key={i}>
              <line
                x1={p1.x}
                y1={p1.y}
                x2={p2.x}
                y2={p2.y}
                stroke={isMajor ? '#fef08a' : '#7dd3fc'}
                strokeWidth={isMajor ? '1.6' : '0.8'}
                opacity={isMajor ? 0.9 : 0.5}
              />
              {isMajor && (
                <circle
                  cx={p1.x}
                  cy={p1.y}
                  r="2.2"
                  fill="#fef08a"
                />
              )}
            </g>
          );
        })}
      </svg>
    );
  }

  if (themeId === 'carnival') {
    return (
      <svg viewBox="0 0 280 280" className="w-full h-full pointer-events-none">
        <defs>
          <linearGradient id={`carWood-${uid}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#92400e" />
            <stop offset="50%" stopColor="#451a03" />
            <stop offset="100%" stopColor="#78350f" />
          </linearGradient>
        </defs>
        {/* 复古木金厚外框 */}
        <circle cx={cx} cy={cy} r="133" fill="none" stroke={`url(#carWood-${uid})`} strokeWidth="14" />
        <circle cx={cx} cy={cy} r="139" fill="none" stroke="#f59e0b" strokeWidth="2.2" />
        <circle cx={cx} cy={cy} r="126" fill="none" stroke="#fbbf24" strokeWidth="2" />
        {/* 16 颗复古游乐场跑马灯灯泡 */}
        {Array.from({ length: 16 }).map((_, i) => {
          const deg = i * 22.5;
          const pos = polarToCartesian(cx, cy, 132.5, deg);
          const isWarm = i % 2 === 0;
          return (
            <g key={i}>
              <circle
                cx={pos.x}
                cy={pos.y}
                r="6.2"
                fill={isWarm ? '#fde047' : '#fb923c'}
                opacity={spinning ? 0.55 : 0.28}
              />
              <circle
                cx={pos.x}
                cy={pos.y}
                r="3.8"
                fill={isWarm ? '#fffbeb' : '#fef08a'}
                stroke="#b45309"
                strokeWidth="0.9"
                className={spinning ? 'animate-pulse' : ''}
              />
            </g>
          );
        })}
      </svg>
    );
  }

  if (themeId === 'neon') {
    return (
      <svg viewBox="0 0 280 280" className="w-full h-full pointer-events-none">
        {/* 机甲外圈与赛博光弧 */}
        <circle cx={cx} cy={cy} r="134" fill="none" stroke="#0f172a" strokeWidth="11" />
        <circle cx={cx} cy={cy} r="139" fill="none" stroke="#22d3ee" strokeWidth="1.5" strokeDasharray="18 8 4 8" opacity="0.85" />
        <circle cx={cx} cy={cy} r="128" fill="none" stroke="#ec4899" strokeWidth="1.4" strokeDasharray="30 14" opacity="0.8" />
        {[0, 90, 180, 270].map((deg) => {
          const p1 = polarToCartesian(cx, cy, 125, deg);
          const p2 = polarToCartesian(cx, cy, 140, deg);
          return <line key={deg} x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} stroke="#22d3ee" strokeWidth="3" />;
        })}
      </svg>
    );
  }

  if (themeId === 'macaron') {
    const pearlColors = ['#fda4af', '#fde047', '#93c5fd', '#86efac', '#d8b4fe'];
    return (
      <svg viewBox="0 0 280 280" className="w-full h-full pointer-events-none">
        {/* 24 瓣奶油波浪花边 */}
        {Array.from({ length: 24 }).map((_, i) => {
          const deg = i * 15;
          const pos = polarToCartesian(cx, cy, 130, deg);
          return (
            <circle
              key={`sc-${i}`}
              cx={pos.x}
              cy={pos.y}
              r="9.5"
              fill="#fffdf9"
              stroke="#fbcfe8"
              strokeWidth="1.5"
            />
          );
        })}
        <circle cx={cx} cy={cy} r="127" fill="none" stroke="#ffffff" strokeWidth="6" />
        {/* 糖珠点缀 */}
        {Array.from({ length: 24 }).map((_, i) => {
          const deg = i * 15;
          const pos = polarToCartesian(cx, cy, 131, deg);
          return (
            <circle
              key={`pr-${i}`}
              cx={pos.x}
              cy={pos.y}
              r="2.8"
              fill={pearlColors[i % pearlColors.length]}
              stroke="#ffffff"
              strokeWidth="0.7"
            />
          );
        })}
      </svg>
    );
  }

  // guofeng: 紫檀描金回纹罗盘外框
  return (
    <svg viewBox="0 0 280 280" className="w-full h-full pointer-events-none">
      <circle cx={cx} cy={cy} r="133" fill="none" stroke="#3b1d12" strokeWidth="14" />
      <circle cx={cx} cy={cy} r="139" fill="none" stroke="#d99b43" strokeWidth="2.2" />
      <circle cx={cx} cy={cy} r="126.5" fill="none" stroke="#d99b43" strokeWidth="1.8" />
      <circle cx={cx} cy={cy} r="133" fill="none" stroke="#eab308" strokeOpacity="0.45" strokeWidth="2.5" strokeDasharray="6 4 2 4" />
      {/* 八方位金钉玉珠 */}
      {Array.from({ length: 8 }).map((_, i) => {
        const deg = i * 45;
        const pos = polarToCartesian(cx, cy, 133, deg);
        return (
          <g key={i}>
            <circle cx={pos.x} cy={pos.y} r="4.5" fill="#d99b43" stroke="#5c3409" strokeWidth="1" />
            <circle cx={pos.x} cy={pos.y} r="1.8" fill={i % 2 === 0 ? '#15803d' : '#fef3c7'} />
          </g>
        );
      })}
    </svg>
  );
};

/** 5 套主题专属中心徽章 */
const ThemeCenterHub: React.FC<{ themeId: WheelThemeId; cx: number; cy: number }> = ({ themeId, cx, cy }) => {
  switch (themeId) {
    case 'aurora':
      return (
        <g>
          <circle cx={cx} cy={cy} r="25" fill="#0f172a" stroke="#7dd3fc" strokeWidth="2.5" />
          <circle cx={cx} cy={cy} r="20" fill="#1e3a8a" stroke="#fef08a" strokeWidth="1" />
          <polygon
            points={`${cx},${cy - 14} ${cx + 4},${cy - 4} ${cx + 14},${cy} ${cx + 4},${cy + 4} ${cx},${cy + 14} ${cx - 4},${cy + 4} ${cx - 14},${cy} ${cx - 4},${cy - 4}`}
            fill="#fef08a"
          />
          <circle cx={cx} cy={cy} r="4" fill="#38bdf8" />
        </g>
      );
    case 'carnival':
      return (
        <g>
          <circle cx={cx} cy={cy} r="25" fill="#b45309" stroke="#fef08a" strokeWidth="2.8" />
          <circle cx={cx} cy={cy} r="19" fill="#dc2626" stroke="#fde047" strokeWidth="1.4" />
          <polygon
            points="0,-10 2.9,-3.2 10,-3.2 4.3,1.2 6.4,8.2 0,4 -6.4,8.2 -4.3,1.2 -10,-3.2 -2.9,-3.2"
            fill="#fef08a"
            transform={`translate(${cx} ${cy})`}
          />
        </g>
      );
    case 'neon':
      return (
        <g>
          <circle cx={cx} cy={cy} r="25" fill="#05070e" stroke="#22d3ee" strokeWidth="2.2" />
          <circle cx={cx} cy={cy} r="18" fill="none" stroke="#ec4899" strokeWidth="2" strokeDasharray="8 5" />
          <circle cx={cx} cy={cy} r="10" fill="#0e7490" stroke="#67e8f9" strokeWidth="1.5" />
          <circle cx={cx} cy={cy} r="4.5" fill="#ffffff" />
        </g>
      );
    case 'macaron':
      return (
        <g>
          <circle cx={cx} cy={cy} r="24" fill="#ffffff" stroke="#f9a8d4" strokeWidth="2.5" />
          <circle cx={cx} cy={cy} r="18" fill="#fdf2f8" stroke="#fbcfe8" strokeWidth="1.4" strokeDasharray="3 2" />
          <circle cx={cx} cy={cy} r="9" fill="#fb7185" />
          <circle cx={cx - 2.5} cy={cy - 2.5} r="2.2" fill="rgba(255,255,255,0.75)" />
        </g>
      );
    case 'guofeng':
    default:
      return (
        <g>
          <circle cx={cx} cy={cy} r="26" fill="#3b1d12" stroke="#d99b43" strokeWidth="2.6" />
          <circle cx={cx} cy={cy} r="20" fill="#14532d" stroke="#fde68a" strokeWidth="1.2" />
          <text
            x={cx}
            y={cy + 6}
            textAnchor="middle"
            fontSize="16"
            fontWeight="900"
            fontFamily='Georgia, "Songti SC", serif'
            fill="#fef3c7"
          >
            運
          </text>
        </g>
      );
  }
};

export const WheelGame: React.FC = () => {
  const uid = useId().replace(/:/g, '');
  const [options, setOptions] = useState<WheelOption[]>(DEFAULT_OPTIONS);
  const [draftOptions, setDraftOptions] = useState<WheelOption[]>(DEFAULT_OPTIONS);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editorError, setEditorError] = useState<string | null>(null);

  const [themeId, setThemeId] = useState<WheelThemeId>('aurora');
  const [angle, setAngle] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [requesting, setRequesting] = useState(false);
  const [winnerBanner, setWinnerBanner] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [manualArenaOpen, setManualArenaOpen] = useState(false);

  const [records, setRecords] = useState<WheelRecord[]>([]);
  const seqRef = useRef(1);
  const runIdRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);
  const tickTimersRef = useRef<number[]>([]);

  const clearTickTimers = () => {
    for (const id of tickTimersRef.current) {
      window.clearTimeout(id);
    }
    tickTimersRef.current = [];
  };

  useEffect(() => {
    return () => {
      runIdRef.current += 1;
      abortRef.current?.abort();
      abortRef.current = null;
      clearTickTimers();
    };
  }, []);

  const handleAbortRequest = () => {
    playClick(600);
    runIdRef.current += 1;
    abortRef.current?.abort();
    abortRef.current = null;
    clearTickTimers();
    setRequesting(false);
    setSpinning(false);
  };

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

    abortRef.current?.abort();
    const ac = new AbortController();
    abortRef.current = ac;
    const runId = ++runIdRef.current;
    clearTickTimers();

    const weightSum = validOpts.reduce((acc, o) => acc + o.weight, 0);
    playClick(760);
    setSpinning(true);
    setRequesting(true);

    try {
      const resp = await generateSignedInteger(0, weightSum - 1, { signal: ac.signal });
      if (runId !== runIdRef.current) return;
      setRequesting(false);

      const ticket = resp.data[0] ?? 0;
      const winOptionIdx = pickWeightedOption(validOpts, ticket);
      const validSlices = buildWheelSlices(validOpts);
      const candidateSlices = validSlices.filter((s) => s.optionIndex === winOptionIdx);
      const chosenSlice = candidateSlices[ticket % candidateSlices.length] ?? validSlices[0];

      const nextAngle = wheelTargetAngleForSlice(angle, chosenSlice);
      setAngle(nextAngle);

      // Play decelerating ratchet ticks during 3.8s spin
      [120, 260, 430, 630, 880, 1180, 1550, 1980, 2500, 3100].forEach((ms) => {
        const tid = window.setTimeout(() => {
          if (runId === runIdRef.current) playWheelTick();
        }, ms);
        tickTimersRef.current.push(tid);
      });

      await new Promise((r) => {
        const tid = window.setTimeout(r, 3850);
        tickTimersRef.current.push(tid);
      });
      if (runId !== runIdRef.current) return;
      clearTickTimers();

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
          manual: false,
          localTime: resp.localTime,
          resp,
        },
        ...prev,
      ]);
    } catch (err) {
      if (runId !== runIdRef.current || isRequestAbortedError(err)) return;
      clearTickTimers();
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      if (abortRef.current === ac) {
        abortRef.current = null;
      }
      if (runId === runIdRef.current) {
        setRequesting(false);
        setSpinning(false);
      }
    }
  };

  const handleOpenManualArena = () => {
    if (spinning) return;
    setError(null);
    try {
      const validOpts = validateWheelOptions(options);
      setOptions(validOpts);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      return;
    }
    playClick(780);
    setManualArenaOpen(true);
  };

  const handleAdoptManualWheel = (result: ManualWheelResult) => {
    const seq = seqRef.current++;
    setAngle(result.finalAngleDeg);
    setWinnerBanner(`${result.option.label}（权重占比 ${result.probability}）`);
    setRecords((prev) => [
      {
        id: `wheel-manual-${Date.now()}-${seq}`,
        seqNumber: seq,
        winner: result.option.label,
        probability: result.probability,
        manual: true,
        localTime: formatLocalTime(),
      },
      ...prev,
    ]);
    setManualArenaOpen(false);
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

        {/* Distinct Theme Stage */}
        <div
          className="rounded-2xl p-5 flex flex-col items-center justify-center relative overflow-hidden transition-colors duration-300"
          style={theme.stageStyle}
        >
          {/* Top 12-o'clock Theme Pointer */}
          <div className="relative z-20 -mb-5">
            <ThemePointer themeId={themeId} />
          </div>

          {/* Layered Wheel Assembly: Rotating Disc + Static Theme Frame */}
          <div className="relative w-68 h-68 sm:w-80 sm:h-80">
            {/* Rotating Inner Disc */}
            <svg
              viewBox="0 0 280 280"
              className="w-full h-full drop-shadow-xl"
              style={{
                transform: `rotate(${angle}deg)`,
                transition: spinning ? 'transform 3.8s cubic-bezier(0.14, 0.88, 0.22, 1)' : 'none',
              }}
            >
              <defs>
                <radialGradient id={`gloss-${uid}`} cx="35%" cy="25%" r="75%">
                  <stop offset="0%" stopColor="#ffffff" stopOpacity="0.22" />
                  <stop offset="55%" stopColor="#ffffff" stopOpacity="0" />
                  <stop offset="100%" stopColor="#000000" stopOpacity="0.26" />
                </radialGradient>
              </defs>

              <circle cx="140" cy="140" r="124" fill={themeId === 'neon' ? '#070b14' : '#18181b'} />

              {slices.map((slice, idx) => {
                const accentColor = theme.colors[slice.optionIndex % theme.colors.length];
                const midAngle = (slice.startDeg + slice.endDeg) / 2;
                const labelPos = polarToCartesian(140, 140, 82, midAngle);
                const shortLabel = slice.label.length > 6 ? `${slice.label.slice(0, 5)}…` : slice.label;

                // Neon theme uses dark matte carbon slices + bright neon edge & glowing text
                const sectorFill =
                  themeId === 'neon'
                    ? idx % 2 === 0
                      ? '#0d1424'
                      : '#131d33'
                    : accentColor;
                const sectorStroke =
                  themeId === 'neon'
                    ? accentColor
                    : themeId === 'guofeng'
                      ? '#d99b43'
                      : themeId === 'macaron'
                        ? '#ffffff'
                        : 'rgba(255,255,255,0.45)';
                const labelFill = themeId === 'neon' ? accentColor : theme.textColor;

                return (
                  <g key={idx}>
                    <path
                      d={describeSectorPath(140, 140, 122, slice.startDeg, slice.endDeg)}
                      fill={sectorFill}
                      stroke={sectorStroke}
                      strokeWidth={themeId === 'neon' ? '1.6' : themeId === 'macaron' ? '2' : '1.4'}
                    />
                    {/* Neon outer luminous arc strip per slice */}
                    {themeId === 'neon' && (
                      <path
                        d={describeArcPath(140, 140, 118, slice.startDeg + 1.5, slice.endDeg - 1.5)}
                        fill="none"
                        stroke={accentColor}
                        strokeWidth="4.5"
                        strokeLinecap="round"
                      />
                    )}
                    {/* Carnival brass divider peg at each sector boundary */}
                    {themeId === 'carnival' && (() => {
                      const peg = polarToCartesian(140, 140, 117, slice.startDeg);
                      return (
                        <circle cx={peg.x} cy={peg.y} r="3" fill="#fef08a" stroke="#92400e" strokeWidth="1" />
                      );
                    })()}
                    <text
                      x={labelPos.x}
                      y={labelPos.y}
                      fill={labelFill}
                      fontSize="11"
                      fontWeight="800"
                      fontFamily={theme.fontFamily}
                      textAnchor="middle"
                      dominantBaseline="middle"
                      transform={`rotate(${midAngle}, ${labelPos.x}, ${labelPos.y})`}
                    >
                      {shortLabel}
                    </text>
                  </g>
                );
              })}

              {/* Theme-specific inner decorative rings on the rotating disc */}
              {themeId === 'aurora' && (
                <>
                  <circle cx="140" cy="140" r="102" fill="none" stroke="rgba(254,240,138,0.35)" strokeWidth="1" strokeDasharray="4 4" />
                  <circle cx="140" cy="140" r="54" fill="none" stroke="rgba(125,211,252,0.4)" strokeWidth="1" />
                </>
              )}
              {themeId === 'macaron' && (
                <circle cx="140" cy="140" r="113" fill="none" stroke="rgba(255,255,255,0.85)" strokeWidth="1.6" strokeDasharray="3 4" />
              )}
              {themeId === 'guofeng' && (
                <>
                  <circle cx="140" cy="140" r="114" fill="none" stroke="#d99b43" strokeOpacity="0.65" strokeWidth="1.2" />
                  <circle cx="140" cy="140" r="52" fill="none" stroke="#d99b43" strokeOpacity="0.55" strokeWidth="1" strokeDasharray="4 3" />
                </>
              )}

              {/* Subtle 3D specular gloss over rotating surface */}
              {themeId !== 'neon' && (
                <circle cx="140" cy="140" r="122" fill={`url(#gloss-${uid})`} pointerEvents="none" />
              )}

              {/* Theme Center Hub */}
              <ThemeCenterHub themeId={themeId} cx={140} cy={140} />
            </svg>

            {/* Static Outer Bezel Overlay */}
            <div className="absolute inset-0 pointer-events-none">
              <ThemeStaticFrame themeId={themeId} spinning={spinning} uid={uid} />
            </div>
          </div>

          {winnerBanner && (
            <div
              className="mt-4 px-4 py-1.5 rounded-full text-xs sm:text-sm font-bold shadow-md"
              style={theme.bannerStyle}
            >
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

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
          {requesting ? (
            <button
              type="button"
              onClick={handleAbortRequest}
              className="sm:col-span-7 skin-btn-ghost py-3 px-4 text-base font-bold flex items-center justify-center gap-2"
              style={{ borderColor: 'var(--danger)', color: 'var(--danger)' }}
            >
              <X className="w-4 h-4" />
              <span>中止请求</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={spinning}
              onClick={() => void handleSpin()}
              className="sm:col-span-7 skin-btn-primary py-3 px-4 text-base flex items-center justify-center gap-2"
            >
              <Sparkles className={`w-4 h-4 ${spinning ? 'animate-spin' : ''}`} />
              <span>{spinning ? '转盘旋转中…' : '转动幸运转盘'}</span>
            </button>
          )}

          <button
            type="button"
            disabled={spinning}
            onClick={handleOpenManualArena}
            className="sm:col-span-5 skin-btn-ghost py-3 px-4 text-sm sm:text-base font-bold flex items-center justify-center gap-2"
          >
            <Hand className="w-4 h-4" style={{ color: 'var(--accent)' }} />
            <span>手动转盘 · 3D 物理</span>
          </button>
        </div>

        {error && (
          <div className="w-full min-w-0 max-w-full overflow-hidden text-xs sm:text-sm flex items-start gap-2" style={{ color: 'var(--danger)' }}>
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span className="min-w-0 flex-1 break-words [overflow-wrap:anywhere]">{error}</span>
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
            timeLabel={rec.localTime}
            manualBadge="自选"
            manualNote="3D 物理手动转盘 · 无需签名验签"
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
                <div className="w-full min-w-0 max-w-full break-words [overflow-wrap:anywhere] text-xs font-semibold" style={{ color: 'var(--danger)' }}>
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

      {/* Fullscreen 3D Physics Manual Wheel (Direct static mount for iOS standalone PWA reliability) */}
      {manualArenaOpen && (
        <ManualWheelErrorBoundary onClose={() => setManualArenaOpen(false)}>
          <ManualWheelArena
            options={options}
            theme={theme}
            onAdopt={handleAdoptManualWheel}
            onClose={() => setManualArenaOpen(false)}
          />
        </ManualWheelErrorBoundary>
      )}
    </div>
  );
};
