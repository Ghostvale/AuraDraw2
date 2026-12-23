import React, { useId } from 'react';
import {
  FORTUNE_TIER_META,
  type FortuneTier,
  type FortuneTubeStyleId,
} from '../../utils/fortuneLots';

export type LotTubePhase = 'idle' | 'shaking' | 'ejecting' | 'revealed';

export interface LotTubeArtworkProps {
  styleId: FortuneTubeStyleId;
  phase: LotTubePhase;
  tiltX?: number;
  tiltY?: number;
  energy?: number;
  revealedStick?: {
    id: number;
    tier: FortuneTier;
    title: string;
  } | null;
}

interface TubePalette {
  bodyStart: string;
  bodyMid: string;
  bodyEnd: string;
  rimOuter: string;
  rimInner: string;
  bandStart: string;
  bandMid: string;
  bandEnd: string;
  emblemBg: string;
  emblemText: string;
  plinth: string;
  stickStart: string;
  stickEnd: string;
  stickTip: string;
  stickStroke: string;
}

const TUBE_PALETTES: Record<FortuneTubeStyleId, TubePalette> = {
  wood: {
    bodyStart: '#9f6438',
    bodyMid: '#7c4724',
    bodyEnd: '#462410',
    rimOuter: '#b87a46',
    rimInner: '#2e1609',
    bandStart: '#8f6928',
    bandMid: '#f1cf86',
    bandEnd: '#6e4f1b',
    emblemBg: '#3e200f',
    emblemText: '#f6dfa4',
    plinth: '#3c1e0e',
    stickStart: '#f2d9ad',
    stickEnd: '#cfa467',
    stickTip: '#c13f2c',
    stickStroke: '#8d6634',
  },
  vermilion: {
    bodyStart: '#c43728',
    bodyMid: '#961f17',
    bodyEnd: '#520f0b',
    rimOuter: '#d94d38',
    rimInner: '#360805',
    bandStart: '#a97922',
    bandMid: '#ffe29c',
    bandEnd: '#7d5514',
    emblemBg: '#4c0d09',
    emblemText: '#ffe29a',
    plinth: '#4a0c09',
    stickStart: '#fce5c8',
    stickEnd: '#d87a5e',
    stickTip: '#f5be4f',
    stickStroke: '#7f2419',
  },
  jade: {
    bodyStart: '#639e8d',
    bodyMid: '#3f7667',
    bodyEnd: '#21473d',
    rimOuter: '#84baa9',
    rimInner: '#18332c',
    bandStart: '#8fb4aa',
    bandMid: '#e6f5f0',
    bandEnd: '#4b776b',
    emblemBg: '#1c3b33',
    emblemText: '#d9f2ea',
    plinth: '#1b3931',
    stickStart: '#f7f4ec',
    stickEnd: '#d7cfc0',
    stickTip: '#2f6f5e',
    stickStroke: '#7d8a82',
  },
  ink: {
    bodyStart: '#3d414a',
    bodyMid: '#23262d',
    bodyEnd: '#101216',
    rimOuter: '#595f6c',
    rimInner: '#0a0b0d',
    bandStart: '#8f7236',
    bandMid: '#ecd08c',
    bandEnd: '#634d22',
    emblemBg: '#13151a',
    emblemText: '#efd28d',
    plinth: '#0f1014',
    stickStart: '#e7d3a5',
    stickEnd: '#a98c53',
    stickTip: '#d9a441',
    stickStroke: '#574626',
  },
};

interface StickSpec {
  x: number;
  yTop: number;
  angle: number;
  delayMs: number;
}

// 确定性 11 支背景签排布（零随机数，确保渲染稳定）
const BG_STICKS: readonly StickSpec[] = [
  { x: 103, yTop: 62, angle: -14, delayMs: 0 },
  { x: 112, yTop: 50, angle: -10, delayMs: 45 },
  { x: 120, yTop: 58, angle: -7, delayMs: 90 },
  { x: 128, yTop: 44, angle: -4, delayMs: 135 },
  { x: 136, yTop: 53, angle: -2, delayMs: 180 },
  { x: 144, yTop: 46, angle: 1, delayMs: 30 },
  { x: 152, yTop: 56, angle: 4, delayMs: 75 },
  { x: 160, yTop: 48, angle: 7, delayMs: 120 },
  { x: 168, yTop: 59, angle: 10, delayMs: 165 },
  { x: 176, yTop: 66, angle: 13, delayMs: 60 },
  { x: 139, yTop: 60, angle: 0, delayMs: 105 },
];

export const LotTubeArtwork: React.FC<LotTubeArtworkProps> = ({
  styleId,
  phase,
  tiltX = 0,
  tiltY = 0,
  energy = 0,
  revealedStick = null,
}) => {
  const uid = useId().replace(/:/g, '');
  const palette = TUBE_PALETTES[styleId];
  const clampedEnergy = Math.min(1, Math.max(0, energy));
  const clampedTiltX = Math.min(1, Math.max(-1, tiltX));
  const clampedTiltY = Math.min(1, Math.max(-1, tiltY));

  const ringRadius = 112;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringDashOffset = ringCircumference * (1 - clampedEnergy);

  const isShaking = phase === 'shaking';
  const isEjecting = phase === 'ejecting';
  const isRevealed = phase === 'revealed' && revealedStick !== null;

  const liveRotateDeg = clampedTiltX * 14;
  const liveShiftX = clampedTiltX * 8;
  const liveShiftY = clampedTiltY * 6;

  const tubeClass = isShaking
    ? 'lot-tube-group lot-tube-shaking'
    : isEjecting
      ? 'lot-tube-group lot-tube-ejecting'
      : 'lot-tube-group';

  const inlineTubeStyle: React.CSSProperties | undefined =
    phase === 'idle'
      ? {
          transform: `translate(${liveShiftX}px, ${liveShiftY}px) rotate(${liveRotateDeg}deg)`,
          transition: 'transform 110ms ease-out',
        }
      : isRevealed
        ? {
            transform: 'translate(-4px, 4px) rotate(-10deg)',
            transition: 'transform 360ms cubic-bezier(0.22, 1, 0.36, 1)',
          }
        : undefined;

  const tierMeta = revealedStick ? FORTUNE_TIER_META[revealedStick.tier] : null;
  const formattedLotNo = revealedStick ? String(revealedStick.id).padStart(2, '0') : '';

  return (
    <div className="relative w-full max-w-[300px] h-[270px] mx-auto flex items-center justify-center lot-stage-aura select-none">
      {/* 体感摇签环形蓄力指示 */}
      {clampedEnergy > 0.01 && (
        <svg
          className="absolute inset-0 w-full h-full pointer-events-none"
          viewBox="0 0 280 260"
          aria-hidden="true"
        >
          <circle
            cx="140"
            cy="132"
            r={ringRadius}
            fill="none"
            stroke="var(--border-subtle)"
            strokeWidth="4"
            opacity="0.45"
          />
          <circle
            cx="140"
            cy="132"
            r={ringRadius}
            fill="none"
            stroke="var(--accent)"
            strokeWidth="5"
            strokeLinecap="round"
            strokeDasharray={ringCircumference}
            strokeDashoffset={ringDashOffset}
            transform="rotate(-90 140 132)"
            style={{ transition: 'stroke-dashoffset 100ms ease-out' }}
          />
        </svg>
      )}

      {/* 签筒与签条主分层 SVG */}
      <svg
        className="w-[280px] h-[260px] overflow-visible"
        viewBox="0 0 280 260"
        fill="none"
        role="img"
        aria-label="占卜签筒动画"
      >
        <defs>
          <linearGradient id={`body-${uid}`} x1="88" y1="100" x2="192" y2="100" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={palette.bodyStart} />
            <stop offset="32%" stopColor={palette.bodyMid} />
            <stop offset="70%" stopColor={palette.bodyStart} />
            <stop offset="100%" stopColor={palette.bodyEnd} />
          </linearGradient>

          <linearGradient id={`band-${uid}`} x1="86" y1="0" x2="194" y2="0" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={palette.bandStart} />
            <stop offset="42%" stopColor={palette.bandMid} />
            <stop offset="78%" stopColor={palette.bandStart} />
            <stop offset="100%" stopColor={palette.bandEnd} />
          </linearGradient>

          <linearGradient id={`stick-${uid}`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor={palette.stickStart} />
            <stop offset="100%" stopColor={palette.stickEnd} />
          </linearGradient>

          <radialGradient id={`shadow-${uid}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="rgba(0,0,0,0.34)" />
            <stop offset="100%" stopColor="rgba(0,0,0,0)" />
          </radialGradient>
        </defs>

        {/* 底部落地阴影 */}
        <ellipse cx="140" cy="236" rx="68" ry="12" fill={`url(#shadow-${uid})`} />

        {/* 摇晃速度弧线（仅 shaking 或高能量时显现） */}
        {(isShaking || clampedEnergy > 0.35) && (
          <g stroke="var(--accent)" strokeWidth="2.4" strokeLinecap="round" opacity={isShaking ? 0.85 : clampedEnergy * 0.65}>
            <path d="M 64 114 C 54 134, 54 162, 66 182" />
            <path d="M 52 126 C 45 142, 45 156, 53 170" opacity="0.6" />
            <path d="M 216 114 C 226 134, 226 162, 214 182" />
            <path d="M 228 126 C 235 142, 235 156, 227 170" opacity="0.6" />
          </g>
        )}

        <g className={tubeClass} style={inlineTubeStyle}>
          {/* 筒口后壁与内腔暗部 */}
          <ellipse cx="140" cy="100" rx="50" ry="13" fill={palette.rimOuter} />
          <ellipse cx="140" cy="101" rx="44" ry="10" fill={palette.rimInner} />

          {/* 背景 11 支竹签（按确定性相位摇动） */}
          <g>
            {BG_STICKS.map((spec, idx) => {
              const rattleActive = isShaking || clampedEnergy > 0.12;
              return (
                <g key={idx} transform={`rotate(${spec.angle} ${spec.x} 112)`}>
                  <g
                    className={rattleActive ? 'lot-stick-rattle' : undefined}
                    style={rattleActive ? { animationDelay: `-${spec.delayMs}ms` } : undefined}
                  >
                    <rect
                      x={spec.x - 4.5}
                      y={spec.yTop}
                      width="9"
                      height="68"
                      rx="2.5"
                      fill={`url(#stick-${uid})`}
                      stroke={palette.stickStroke}
                      strokeWidth="0.9"
                    />
                    <rect
                      x={spec.x - 4.5}
                      y={spec.yTop}
                      width="9"
                      height="13"
                      rx="2"
                      fill={palette.stickTip}
                    />
                  </g>
                </g>
              );
            })}
          </g>

          {/* 抽中目标签条（掉签 / 揭晓态突出滑出） */}
          {(isEjecting || isRevealed) && (
            <g
              className={isEjecting ? 'lot-stick-ejecting' : undefined}
              style={
                isRevealed
                  ? { transform: 'translate(-6px, -66px) rotate(-10deg)', transformOrigin: '140px 104px' }
                  : { transformOrigin: '140px 104px' }
              }
            >
              <rect
                x="130"
                y="40"
                width="20"
                height="96"
                rx="4"
                fill={`url(#stick-${uid})`}
                stroke={tierMeta?.accentColor ?? palette.stickTip}
                strokeWidth="1.8"
              />
              <rect
                x="130"
                y="40"
                width="20"
                height="18"
                rx="3.5"
                fill={tierMeta?.accentColor ?? palette.stickTip}
              />
              {formattedLotNo && (
                <text
                  x="140"
                  y="78"
                  textAnchor="middle"
                  fill={palette.emblemBg}
                  fontSize="11"
                  fontWeight="800"
                  fontFamily="var(--font-mono)"
                >
                  {formattedLotNo}
                </text>
              )}
              <line x1="135" y1="88" x2="145" y2="88" stroke={palette.stickStroke} strokeWidth="1" opacity="0.5" />
              <line x1="135" y1="95" x2="145" y2="95" stroke={palette.stickStroke} strokeWidth="1" opacity="0.5" />
            </g>
          )}

          {/* 筒身主体前壁 */}
          <path
            d="M 90 100 L 95 216 C 95 224 115 230 140 230 C 165 230 185 224 185 216 L 190 100 C 190 107 168 113 140 113 C 112 113 90 107 90 100 Z"
            fill={`url(#body-${uid})`}
          />

          {/* 左侧纵光高光带 */}
          <path
            d="M 103 108 L 106 218 C 106 221 113 223 118 224 L 116 111 C 111 110 106 109 103 108 Z"
            fill="rgba(255,255,255,0.14)"
          />

          {/* 筒口前缘亮环 */}
          <path
            d="M 90 100 C 90 107 112 113 140 113 C 168 113 190 107 190 100 L 190 106 C 190 113 168 119 140 119 C 112 119 90 113 90 106 Z"
            fill={`url(#band-${uid})`}
          />

          {/* 筒身束腰金属箍环 */}
          <path
            d="M 93 186 C 93 192 114 197 140 197 C 166 197 187 192 187 186 L 187 194 C 187 200 166 205 140 205 C 114 205 93 200 93 194 Z"
            fill={`url(#band-${uid})`}
          />

          {/* 底部底座 */}
          <path
            d="M 95 212 C 95 220 115 226 140 226 C 165 226 185 220 185 212 L 185 220 C 185 228 165 234 140 234 C 115 234 95 228 95 220 Z"
            fill={palette.plinth}
          />

          {/* 中央圆徽印章「籤」 */}
          <circle cx="140" cy="150" r="22" fill={palette.emblemBg} stroke={`url(#band-${uid})`} strokeWidth="2.5" />
          <circle cx="140" cy="150" r="17" fill="none" stroke={`url(#band-${uid})`} strokeWidth="0.9" opacity="0.65" />
          <text
            x="140"
            y="157"
            textAnchor="middle"
            fill={palette.emblemText}
            fontSize="20"
            fontWeight="700"
            fontFamily="var(--font-display)"
          >
            籤
          </text>
        </g>
      </svg>

      {/* 揭晓态签号与吉凶浮标 */}
      {isRevealed && revealedStick && tierMeta && (
        <div
          className="absolute -top-1 right-1 sm:right-2 px-2.5 py-1.5 shadow-sm flex items-center gap-2 pointer-events-none"
          style={{
            background: 'var(--bg-card)',
            border: `1.5px solid ${tierMeta.accentColor}`,
            borderRadius: 'var(--radius-control)',
          }}
        >
          <span
            className="text-xs font-bold px-1.5 py-0.5 lot-tier-seal"
            style={{ ['--lot-tier-color' as string]: tierMeta.accentColor }}
          >
            {tierMeta.label}
          </span>
          <div className="text-left leading-tight">
            <div className="text-[11px] font-mono-num font-bold" style={{ color: 'var(--fg-muted)' }}>
              第 {formattedLotNo} 签
            </div>
            <div className="text-xs font-display font-bold">《{revealedStick.title}》</div>
          </div>
        </div>
      )}
    </div>
  );
};
