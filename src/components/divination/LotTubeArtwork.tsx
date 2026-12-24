import React, { useId } from 'react';
import {
  FORTUNE_TIER_META,
  type FortuneTubeStyleId,
  type OracleLot,
} from '../../utils/fortuneLots';

export type LotTubePhase = 'idle' | 'shaking' | 'ejecting' | 'revealed';

export interface LotTubeArtworkProps {
  styleId: FortuneTubeStyleId;
  phase: LotTubePhase;
  tiltX?: number;
  tiltY?: number;
  energy?: number;
  revealedLot?: OracleLot | null;
}

interface TubeMaterial {
  /** 主体横向柱面渐变（左上主光 -> 过渡 -> 核心暗部 -> 右缘反光） */
  bodyStops: readonly [string, string, string, string, string, string];
  /** 外侧轮廓描边，确保明暗模式下边缘均利落清晰 */
  bodyOutline: string;
  /** 口沿厚壁外坡面渐变 */
  rimBevel: readonly [string, string, string, string];
  rimHighlight: string;
  /** 内腔壁（左侧背光暗、右侧受光亮）与深渊阴影 */
  cavityLeft: string;
  cavityMid: string;
  cavityRight: string;
  cavityEdge: string;
  /** 金属/釉面箍环渐变 */
  bandStops: readonly [string, string, string, string, string];
  bandEdgeDark: string;
  bandEdgeLight: string;
  /** 铭牌与底足 */
  emblemBgTop: string;
  emblemBgBot: string;
  emblemText: string;
  emblemTextShadow: string;
  plinthStops: readonly [string, string, string, string];
  plinthTrim: string;
  /** 签条材质 */
  stickStops: readonly [string, string, string];
  stickStroke: string;
  stickTipTop: string;
  stickTipBot: string;
  stickTipHighlight: string;
  stickMark: string;
  stickText: string;
  /** 柱面主高光与远侧反光 */
  specColor: string;
  specOpacity: number;
  specSoftOpacity: number;
  bounceColor: string;
  bounceOpacity: number;
}

const TUBE_MATERIALS: Record<FortuneTubeStyleId, TubeMaterial> = {
  wood: {
    bodyStops: ['#c98a50', '#aa6a35', '#824b22', '#5b3013', '#3b1d0b', '#6d3d1b'],
    bodyOutline: '#2e1608',
    rimBevel: ['#d8a067', '#a86b38', '#683818', '#42220d'],
    rimHighlight: 'rgba(255,228,184,0.62)',
    cavityLeft: '#180a03',
    cavityMid: '#2d1508',
    cavityRight: '#4b2812',
    cavityEdge: '#7a4723',
    bandStops: ['#6d4d1d', '#d8b062', '#f7df9d', '#9e722b', '#4d3512'],
    bandEdgeDark: '#36230a',
    bandEdgeLight: 'rgba(255,240,196,0.58)',
    emblemBgTop: '#4e2712',
    emblemBgBot: '#291307',
    emblemText: '#f6dfa1',
    emblemTextShadow: '#1a0a02',
    plinthStops: ['#6e3c1b', '#4f2810', '#2d1407', '#4a2610'],
    plinthTrim: '#9e7430',
    stickStops: ['#f9e7c3', '#e6c389', '#b88848'],
    stickStroke: '#7f5829',
    stickTipTop: '#dc4f3b',
    stickTipBot: '#8f1e13',
    stickTipHighlight: 'rgba(255,224,208,0.52)',
    stickMark: '#6f4222',
    stickText: '#44200c',
    specColor: '#ffe7be',
    specOpacity: 0.24,
    specSoftOpacity: 0.1,
    bounceColor: '#d99557',
    bounceOpacity: 0.3,
  },
  vermilion: {
    bodyStops: ['#e04b36', '#c1281d', '#931912', '#640d09', '#380504', '#851f15'],
    bodyOutline: '#320605',
    rimBevel: ['#ee6b52', '#c32b1f', '#7a120c', '#450706'],
    rimHighlight: 'rgba(255,220,192,0.68)',
    cavityLeft: '#180202',
    cavityMid: '#310504',
    cavityRight: '#5a0e0a',
    cavityEdge: '#9e2b1f',
    bandStops: ['#8a5d14', '#e8be63', '#fff0b8', '#b88224', '#5b3c0b'],
    bandEdgeDark: '#472d07',
    bandEdgeLight: 'rgba(255,248,214,0.72)',
    emblemBgTop: '#6c100a',
    emblemBgBot: '#320504',
    emblemText: '#ffe8a8',
    emblemTextShadow: '#2b0603',
    plinthStops: ['#7d1610', '#510b08', '#2a0403', '#5c100b'],
    plinthTrim: '#e7bd62',
    stickStops: ['#fce9d6', '#e3a588', '#b95c44'],
    stickStroke: '#7f2c1f',
    stickTipTop: '#f5cf70',
    stickTipBot: '#9c6514',
    stickTipHighlight: 'rgba(255,250,224,0.8)',
    stickMark: '#7d2016',
    stickText: '#58120c',
    specColor: '#fff3e8',
    specOpacity: 0.44,
    specSoftOpacity: 0.16,
    bounceColor: '#e85d3d',
    bounceOpacity: 0.34,
  },
  jade: {
    bodyStops: ['#9bd0c1', '#6ba796', '#467c6e', '#2c594d', '#18362e', '#4c8677'],
    bodyOutline: '#1d3e35',
    rimBevel: ['#eaf7f2', '#a8d3c6', '#619385', '#346055'],
    rimHighlight: 'rgba(255,255,255,0.85)',
    cavityLeft: '#0e241f',
    cavityMid: '#1d4138',
    cavityRight: '#3c6e61',
    cavityEdge: '#7ab0a1',
    bandStops: ['#7a9e94', '#d8eee7', '#f7fcfa', '#8ab0a5', '#44685f'],
    bandEdgeDark: '#2c4d45',
    bandEdgeLight: 'rgba(255,255,255,0.82)',
    emblemBgTop: '#3e7365',
    emblemBgBot: '#21483e',
    emblemText: '#ecf8f4',
    emblemTextShadow: '#122b25',
    plinthStops: ['#d4ddd7', '#9ead9f', '#617068', '#8c9c92'],
    plinthTrim: '#eef7f4',
    stickStops: ['#fdfbf5', '#eae3d2', '#c3bba8'],
    stickStroke: '#73827a',
    stickTipTop: '#6cb09c',
    stickTipBot: '#205245',
    stickTipHighlight: 'rgba(235,255,248,0.72)',
    stickMark: '#3c6e60',
    stickText: '#1e4238',
    specColor: '#f4fffa',
    specOpacity: 0.42,
    specSoftOpacity: 0.17,
    bounceColor: '#a6dfd0',
    bounceOpacity: 0.36,
  },
  ink: {
    bodyStops: ['#555c6a', '#353943', '#20232a', '#13151a', '#090a0e', '#2d323c'],
    bodyOutline: '#06070a',
    rimBevel: ['#6d7586', '#3d424e', '#1e2027', '#0d0e12'],
    rimHighlight: 'rgba(216,225,240,0.45)',
    cavityLeft: '#040507',
    cavityMid: '#0d0f13',
    cavityRight: '#252932',
    cavityEdge: '#484f5e',
    bandStops: ['#6a5223', '#d7b264', '#fae3a5', '#96722d', '#433316'],
    bandEdgeDark: '#261c0b',
    bandEdgeLight: 'rgba(255,235,180,0.62)',
    emblemBgTop: '#1f222a',
    emblemBgBot: '#0d0e12',
    emblemText: '#f4d68c',
    emblemTextShadow: '#050608',
    plinthStops: ['#383b44', '#22242b', '#0d0e12', '#262930'],
    plinthTrim: '#d7b264',
    stickStops: ['#d2ba8a', '#987c4b', '#5d4728'],
    stickStroke: '#3b2e1b',
    stickTipTop: '#fae19e',
    stickTipBot: '#946d23',
    stickTipHighlight: 'rgba(255,248,214,0.74)',
    stickMark: '#332613',
    stickText: '#1e160a',
    specColor: '#dce6f7',
    specOpacity: 0.28,
    specSoftOpacity: 0.1,
    bounceColor: '#98a6bf',
    bounceOpacity: 0.26,
  },
};

interface StickSpec {
  x: number;
  yTop: number;
  width: number;
  angle: number;
  delayMs: number;
  depth: 'back' | 'front';
  tipH: number;
  marks: number;
}

// 确定性 15 支双层签条排布（自然高低错落的竹签束，后排 7 支较暗 + 前排 8 支立体高光，零随机数）
const STICK_SPECS: readonly StickSpec[] = [
  // 后排 7 支
  { x: 105, yTop: 68, width: 8.2, angle: -14, delayMs: 25, depth: 'back', tipH: 8, marks: 0 },
  { x: 116, yTop: 51, width: 8.2, angle: -9.5, delayMs: 85, depth: 'back', tipH: 8.5, marks: 0 },
  { x: 127, yTop: 43, width: 8.4, angle: -4.5, delayMs: 140, depth: 'back', tipH: 8.5, marks: 0 },
  { x: 140, yTop: 48, width: 8.4, angle: 0.5, delayMs: 55, depth: 'back', tipH: 8.5, marks: 0 },
  { x: 153, yTop: 42, width: 8.4, angle: 5, delayMs: 115, depth: 'back', tipH: 8.5, marks: 0 },
  { x: 164, yTop: 54, width: 8.2, angle: 9.5, delayMs: 170, depth: 'back', tipH: 8, marks: 0 },
  { x: 175, yTop: 67, width: 8.2, angle: 14, delayMs: 40, depth: 'back', tipH: 8, marks: 0 },
  // 前排 8 支
  { x: 108, yTop: 61, width: 9.2, angle: -11.5, delayMs: 0, depth: 'front', tipH: 9, marks: 2 },
  { x: 118, yTop: 46, width: 9.4, angle: -7.5, delayMs: 60, depth: 'front', tipH: 9.5, marks: 3 },
  { x: 128, yTop: 56, width: 9.4, angle: -3.5, delayMs: 120, depth: 'front', tipH: 9, marks: 2 },
  { x: 137, yTop: 44, width: 9.6, angle: -1, delayMs: 180, depth: 'front', tipH: 9.5, marks: 3 },
  { x: 146, yTop: 53, width: 9.6, angle: 2, delayMs: 30, depth: 'front', tipH: 9.5, marks: 2 },
  { x: 156, yTop: 45, width: 9.4, angle: 5.5, delayMs: 95, depth: 'front', tipH: 9, marks: 3 },
  { x: 166, yTop: 58, width: 9.2, angle: 8.5, delayMs: 150, depth: 'front', tipH: 9, marks: 2 },
  { x: 173, yTop: 68, width: 9, angle: 12, delayMs: 70, depth: 'front', tipH: 8.5, marks: 1 },
];

// 圆柱前景透视坐标 helper（phi ∈ [-π/2, π/2]）
function cylX(phiDeg: number, rx: number): number {
  return 140 + Math.sin((phiDeg * Math.PI) / 180) * rx;
}
function cylSag(phiDeg: number, sag: number): number {
  return Math.cos((phiDeg * Math.PI) / 180) * sag;
}

// 经典竹木：竖向木纹、竹节、锤打铜箍与铆钉
const WOOD_GRAINS: readonly string[] = [
  'M 96 108 C 97 140, 96 172, 99 212',
  'M 103 111 C 102 146, 105 180, 104 214',
  'M 111 114 C 112 138, 110 176, 112 216',
  'M 121 115 C 119 148, 122 182, 121 217',
  'M 131 116 C 132 152, 130 184, 132 218',
  'M 149 116 C 150 144, 148 186, 149 218',
  'M 159 115 C 158 148, 160 182, 158 217',
  'M 168 113 C 169 142, 166 178, 167 215',
  'M 176 111 C 175 144, 177 176, 175 213',
  'M 183 108 C 182 138, 183 172, 181 211',
];

const WOOD_RIVET_ANGLES: readonly number[] = [-72, -46, -20, 20, 46, 72];
const WOOD_SPECKLES: readonly [number, number, number][] = [
  [107, 134, 0.9], [115, 168, 0.8], [164, 136, 0.85], [173, 162, 1.0],
  [124, 177, 0.75], [156, 174, 0.75], [112, 204, 0.85], [168, 206, 0.8],
];

// 素玉青瓷：冰裂开片细纹网络（双层茶褐纹 + 釉面微高光）
const JADE_CRACKLES: readonly string[] = [
  'M 94 128 L 108 134 L 114 149 L 104 166 L 95 174',
  'M 108 134 L 122 126 L 135 130',
  'M 114 149 L 125 154',
  'M 104 166 L 119 175 L 131 171',
  'M 157 128 L 171 136 L 184 130',
  'M 171 136 L 166 154 L 179 164 L 186 176',
  'M 166 154 L 154 161',
  'M 160 174 L 174 179',
  'M 100 198 L 114 203 L 127 199 L 138 208',
  'M 152 204 L 166 199 L 179 205',
  'M 118 122 L 116 112',
  'M 169 124 L 174 114',
];

// 玄墨鎏金：错金竖肋透视角度
const INK_RIB_ANGLES: readonly number[] = [-68, -48, -30, 30, 48, 68];

// 朱漆庙堂：鎏金圆徽内圈 16 颗珠点（中心 140, 161）
const VERMILION_BEADS: readonly [number, number][] = Array.from({ length: 16 }, (_, i) => {
  const rad = (i * Math.PI * 2) / 16;
  return [140 + Math.cos(rad) * 20.6, 161 + Math.sin(rad) * 20.6];
});

// 柱面水平带状路径（使用 SVG 椭圆弧 A 严格拟合圆柱透视，零接缝偏差）
function bandPath(yTop: number, height: number, rxTop: number, rxBot: number, ry: number): string {
  const yBot = yTop + height;
  const xTL = 140 - rxTop;
  const xTR = 140 + rxTop;
  const xBL = 140 - rxBot;
  const xBR = 140 + rxBot;
  return `M ${xTL} ${yTop} A ${rxTop} ${ry} 0 0 0 ${xTR} ${yTop} L ${xBR} ${yBot} A ${rxBot} ${ry} 0 0 1 ${xBL} ${yBot} Z`;
}

// 柱面单条前椭圆弧线
function arcPath(y: number, rx: number, ry: number): string {
  return `M ${140 - rx} ${y} A ${rx} ${ry} 0 0 0 ${140 + rx} ${y}`;
}

export const LotTubeArtwork: React.FC<LotTubeArtworkProps> = ({
  styleId,
  phase,
  tiltX = 0,
  tiltY = 0,
  energy = 0,
  revealedLot = null,
}) => {
  const uid = useId().replace(/:/g, '');
  const mat = TUBE_MATERIALS[styleId];
  const clampedEnergy = Math.min(1, Math.max(0, energy));
  const clampedTiltX = Math.min(1, Math.max(-1, tiltX));
  const clampedTiltY = Math.min(1, Math.max(-1, tiltY));

  const ringRadius = 112;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringDashOffset = ringCircumference * (1 - clampedEnergy);

  const isShaking = phase === 'shaking';
  const isEjecting = phase === 'ejecting';
  const isRevealed = phase === 'revealed' && revealedLot !== null;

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
            transform: 'translate(-2px, 1px) rotate(-4.5deg)',
            transition: 'transform 360ms cubic-bezier(0.22, 1, 0.36, 1)',
          }
        : undefined;

  const tierMeta = revealedLot ? FORTUNE_TIER_META[revealedLot.tier] : null;
  const formattedLotNo = revealedLot
    ? String(revealedLot.id).padStart(revealedLot.id >= 100 ? 3 : 2, '0')
    : '';
  const stickTierText = revealedLot
    ? revealedLot.tierLabel.length <= 2
      ? revealedLot.tierLabel
      : revealedLot.tierLabel.slice(0, 2)
    : '';

  // 主筒身外轮廓路径（精确椭圆弧拟合，微收束器型，上宽下稳）
  const bodySilhouette =
    'M 88 102 L 93.4 211 A 46.6 12.2 0 0 0 186.6 211 L 192 102 A 52 14.5 0 0 1 88 102 Z';

  // 回纹 / 错金带状饰纹（按柱面透视排布）
  const renderKeyFretBand = (yCenter: number, rx: number, sag: number, stroke: string, amp: number, count: number) => {
    const segs: React.ReactNode[] = [];
    for (let i = 0; i < count; i++) {
      const a0 = -76 + (i * 152) / count;
      const a1 = a0 + 152 / count;
      const am = (a0 + a1) / 2;
      const q1 = a0 + (a1 - a0) * 0.28;
      const q3 = a0 + (a1 - a0) * 0.72;
      const x0 = cylX(a0, rx);
      const y0 = yCenter + cylSag(a0, sag);
      const x1 = cylX(q1, rx);
      const y1 = yCenter + cylSag(q1, sag);
      const xm = cylX(am, rx);
      const ym = yCenter + cylSag(am, sag);
      const x3 = cylX(q3, rx);
      const y3 = yCenter + cylSag(q3, sag);
      const x4 = cylX(a1, rx);
      const y4 = yCenter + cylSag(a1, sag);
      segs.push(
        <path
          key={i}
          d={`M ${x0.toFixed(1)} ${(y0 + amp * 0.5).toFixed(1)} L ${x0.toFixed(1)} ${(y0 - amp * 0.55).toFixed(1)} L ${x3.toFixed(1)} ${(y3 - amp * 0.55).toFixed(1)} L ${x3.toFixed(1)} ${(y3 + amp * 0.28).toFixed(1)} L ${x1.toFixed(1)} ${(y1 + amp * 0.28).toFixed(1)} L ${x1.toFixed(1)} ${(y1 - amp * 0.12).toFixed(1)} L ${xm.toFixed(1)} ${(ym - amp * 0.12).toFixed(1)} L ${x4.toFixed(1)} ${(y4 + amp * 0.5).toFixed(1)}`}
          stroke={stroke}
          strokeWidth="0.95"
          strokeLinejoin="miter"
          fill="none"
          opacity={Math.max(0.28, 0.92 - Math.abs(am) / 108)}
        />
      );
    }
    return segs;
  };

  // 材质专属表面纹理（裁剪在筒身轮廓内）
  const renderBodyTexture = () => {
    switch (styleId) {
      case 'wood':
        return (
          <g>
            {/* 竖向竹木纹理丝 */}
            {WOOD_GRAINS.map((d, i) => (
              <path
                key={i}
                d={d}
                stroke={i % 2 === 0 ? 'rgba(42,18,6,0.28)' : 'rgba(255,214,158,0.16)'}
                strokeWidth={i % 3 === 0 ? '1.3' : '0.85'}
                fill="none"
              />
            ))}
            {/* 拟真竹节凸起与凹槽阴线（横向穿行于铭牌后方） */}
            <path d={arcPath(136.5, 50.4, 13.4)} stroke="rgba(255,222,172,0.34)" strokeWidth="1.9" fill="none" />
            <path d={arcPath(138.6, 50.3, 13.4)} stroke="rgba(34,14,4,0.56)" strokeWidth="1.6" fill="none" />
            <path d={arcPath(140.5, 50.2, 13.4)} stroke="rgba(240,192,130,0.24)" strokeWidth="0.9" fill="none" />
            <path d={arcPath(200.5, 47.2, 12.2)} stroke="rgba(255,218,162,0.22)" strokeWidth="1.1" fill="none" />
            <path d={arcPath(202, 47.1, 12.2)} stroke="rgba(34,14,4,0.4)" strokeWidth="1.1" fill="none" />
            {/* 天然老竹细微斑点 */}
            {WOOD_SPECKLES.map(([cx, cy, r], i) => (
              <ellipse key={i} cx={cx} cy={cy} rx={r} ry={r * 1.6} fill="rgba(42,18,6,0.22)" />
            ))}
          </g>
        );
      case 'vermilion':
        return (
          <g>
            {/* 宫廷大漆锐利镜像竖向反光带 */}
            <path
              d="M 101 110 L 104 214 L 111 216 L 108 112 Z"
              fill="rgba(255,246,235,0.44)"
            />
            <path
              d="M 114 113 L 116 216 L 118.5 216.5 L 116.5 113.5 Z"
              fill="rgba(255,230,210,0.28)"
            />
            {/* 漆面极细描金弦线 */}
            <path d={arcPath(120, 51.1, 14.2)} stroke="#f7d782" strokeWidth="0.9" opacity="0.78" fill="none" />
            <path d={arcPath(179, 48.3, 12.4)} stroke="#f7d782" strokeWidth="0.9" opacity="0.7" fill="none" />
            <path d={arcPath(202.5, 47.1, 12.2)} stroke="#f7d782" strokeWidth="0.9" opacity="0.6" fill="none" />
            {/* 口沿下深紫红积漆暗过渡 */}
            <path d={arcPath(121.8, 51, 14.2)} stroke="rgba(45,4,3,0.42)" strokeWidth="2.4" fill="none" />
          </g>
        );
      case 'jade':
        return (
          <g>
            {/* 温润青瓷玉质内透次表面微光 */}
            <ellipse cx="122" cy="164" rx="44" ry="52" fill={`url(#jadeGlow-${uid})`} />
            {/* 龙泉青瓷冰裂开片细纹（双层茶褐纹 + 釉裂高光） */}
            {JADE_CRACKLES.map((d, i) => (
              <g key={i}>
                <path d={d} stroke="rgba(232,255,248,0.34)" strokeWidth="1" transform="translate(0.6 0.6)" fill="none" />
                <path d={d} stroke="rgba(36,54,48,0.34)" strokeWidth="0.75" fill="none" />
              </g>
            ))}
            {/* 底部釉层积厚莹润光带 */}
            <path
              d={bandPath(197, 13, 47.3, 46.7, 12.2)}
              fill="rgba(220,248,238,0.18)"
            />
            {/* 湿润玻璃釉弧形光泽 */}
            <path d="M 99 109 C 102 145, 102 180, 104 212 L 112 214 C 110 180, 110 146, 107 111 Z" fill="rgba(255,255,255,0.28)" />
          </g>
        );
      case 'ink':
        return (
          <g>
            {/* 玄墨乌木细密暗纹 */}
            {WOOD_GRAINS.map((d, i) => (
              <path
                key={i}
                d={d}
                stroke={i % 2 === 0 ? 'rgba(0,0,0,0.42)' : 'rgba(180,194,218,0.065)'}
                strokeWidth="0.85"
                fill="none"
              />
            ))}
            {/* 错金竖肋（精确锚定于口沿箍与束腰箍之间） */}
            {INK_RIB_ANGLES.map((deg) => {
              const xTop = cylX(deg, 51.2);
              const xBot = cylX(deg, 48.1);
              const y1 = 114.5 + cylSag(deg, 14.5);
              const y2 = 183.5 + cylSag(deg, 12.2);
              const op = Math.max(0.24, 0.82 - Math.abs(deg) / 96);
              return (
                <g key={deg} opacity={op}>
                  <line x1={xTop} y1={y1} x2={xBot} y2={y2} stroke="#e8c87a" strokeWidth="1" />
                  <line x1={xTop + 0.9} y1={y1} x2={xBot + 0.9} y2={y2} stroke="rgba(0,0,0,0.65)" strokeWidth="0.7" />
                </g>
              );
            })}
            {/* 冷调哑光缎面高光 */}
            <path d="M 101 110 L 104 213 L 113 215 L 110 112 Z" fill="rgba(205,218,240,0.12)" />
          </g>
        );
    }
  };

  // 材质专属束腰箍环
  const renderWaistBand = () => {
    const band = bandPath(183, 14, 48.2, 47.6, 12.2);
    return (
      <g>
        {/* 箍环下沿投影（制造凸起厚度） */}
        <path d={arcPath(198.2, 47.6, 12.2)} stroke="rgba(0,0,0,0.44)" strokeWidth="2.8" fill="none" />
        {/* 箍环主体 */}
        <path d={band} fill={`url(#band-${uid})`} stroke={mat.bandEdgeDark} strokeWidth="0.8" />
        {/* 上下翻边亮暗棱 */}
        <path d={arcPath(184.2, 48.1, 12.2)} stroke={mat.bandEdgeLight} strokeWidth="1" fill="none" />
        <path d={arcPath(196, 47.6, 12.2)} stroke="rgba(0,0,0,0.38)" strokeWidth="1" fill="none" />

        {styleId === 'wood' && (
          <g>
            {/* 锤打铜面暗痕与透视铆钉 */}
            <path d={arcPath(190, 47.8, 12.2)} stroke="rgba(54,35,10,0.22)" strokeWidth="1.2" strokeDasharray="3 5" fill="none" />
            {WOOD_RIVET_ANGLES.map((deg) => {
              const cx = cylX(deg, 47.8);
              const cy = 190 + cylSag(deg, 12.2);
              return (
                <g key={deg}>
                  <circle cx={cx + 0.5} cy={cy + 0.7} r="1.9" fill="rgba(30,16,4,0.55)" />
                  <circle cx={cx} cy={cy} r="1.75" fill="#d9b060" stroke="#5b3d14" strokeWidth="0.55" />
                  <circle cx={cx - 0.55} cy={cy - 0.55} r="0.6" fill="#fff4d1" />
                </g>
              );
            })}
          </g>
        )}

        {styleId === 'vermilion' && (
          <g>
            {/* 宫廷回纹阴刻暗槽与鎏金回纹 */}
            <path d={bandPath(185.6, 8.8, 48, 47.7, 12.2)} fill="rgba(80,42,6,0.35)" />
            {renderKeyFretBand(190, 47.5, 12.2, '#ffeaa6', 5.2, 10)}
          </g>
        )}

        {styleId === 'jade' && (
          <g>
            {/* 素银青瓷双弦纹 */}
            <path d={arcPath(187.8, 47.9, 12.2)} stroke="#2d5248" strokeWidth="0.8" opacity="0.5" fill="none" />
            <path d={arcPath(192.2, 47.7, 12.2)} stroke="#ffffff" strokeWidth="0.85" opacity="0.7" fill="none" />
            {/* 珍珠光泽中心微点 */}
            <ellipse cx="118" cy="198" rx="9" ry="2.2" fill="rgba(255,255,255,0.45)" />
          </g>
        )}

        {styleId === 'ink' && (
          <g>
            {/* 乌木错金几何菱格与折线纹 */}
            <path d={bandPath(185.5, 9, 48, 47.7, 12.2)} fill="#1a1814" />
            {renderKeyFretBand(190, 47.5, 12.2, '#ecc878', 5, 9)}
          </g>
        )}
      </g>
    );
  };

  // 材质专属铭牌「籤」（中心 140, 161，上下均留充足视觉呼吸）
  const renderEmblem = () => {
    switch (styleId) {
      case 'wood':
        // 内凹老檀木长椭圆牌 + 铜钉
        return (
          <g>
            <ellipse cx="141.5" cy="162.5" rx="20.5" ry="25" fill="rgba(24,10,2,0.5)" />
            <ellipse cx="140" cy="161" rx="20.5" ry="25" fill={`url(#band-${uid})`} stroke="#382208" strokeWidth="0.9" />
            <ellipse cx="140" cy="161" rx="17" ry="21.5" fill={`url(#emblem-${uid})`} stroke="#210d04" strokeWidth="1.2" />
            <path d="M 126 150 A 15 20 0 0 1 153 149" stroke="rgba(255,220,160,0.22)" strokeWidth="1" fill="none" />
            {/* 上下铜固定钉 */}
            <circle cx="140" cy="139.8" r="1.5" fill="#f1d38c" stroke="#4a3110" strokeWidth="0.5" />
            <circle cx="140" cy="182.2" r="1.5" fill="#f1d38c" stroke="#4a3110" strokeWidth="0.5" />
            <text x="140.8" y="169.2" textAnchor="middle" fill={mat.emblemTextShadow} fontSize="22" fontWeight="700" fontFamily="var(--font-display)">籤</text>
            <text x="140" y="168" textAnchor="middle" fill={mat.emblemText} fontSize="22" fontWeight="700" fontFamily="var(--font-display)">籤</text>
          </g>
        );
      case 'vermilion':
        // 宫廷双层鎏金珠边圆徽
        return (
          <g>
            <circle cx="141.5" cy="162.5" r="24" fill="rgba(36,4,3,0.52)" />
            <circle cx="140" cy="161" r="24" fill={`url(#band-${uid})`} stroke="#4f3308" strokeWidth="0.9" />
            <circle cx="140" cy="161" r="20.6" fill="none" stroke="#613b06" strokeWidth="2.8" opacity="0.48" />
            {VERMILION_BEADS.map(([cx, cy], i) => (
              <circle key={i} cx={cx} cy={cy} r="1.15" fill="#fff2be" />
            ))}
            <circle cx="140" cy="161" r="18" fill={`url(#emblem-${uid})`} stroke={`url(#band-${uid})`} strokeWidth="1.4" />
            <path d="M 126 151 A 16 16 0 0 1 151 148" stroke="rgba(255,255,255,0.22)" strokeWidth="1.5" strokeLinecap="round" fill="none" />
            <text x="141" y="169.2" textAnchor="middle" fill={mat.emblemTextShadow} fontSize="21.5" fontWeight="700" fontFamily="var(--font-display)">籤</text>
            <text x="140" y="168" textAnchor="middle" fill={mat.emblemText} fontSize="21.5" fontWeight="700" fontFamily="var(--font-display)">籤</text>
          </g>
        );
      case 'jade':
        // 温润阴刻青玉圆角铭牌（左上暗、右下亮呈现凹雕感）
        return (
          <g>
            <rect x="120" y="138" width="40" height="46" rx="14" fill="rgba(16,42,36,0.34)" stroke="rgba(255,255,255,0.48)" strokeWidth="1" />
            <rect x="121.5" y="139.5" width="37" height="43" rx="12.5" fill={`url(#emblem-${uid})`} stroke="#1d443a" strokeWidth="1" />
            <rect x="124.5" y="142.5" width="31" height="37" rx="10" fill="none" stroke="rgba(220,248,239,0.5)" strokeWidth="0.9" />
            <text x="139.3" y="167.4" textAnchor="middle" fill={mat.emblemTextShadow} fontSize="21" fontWeight="700" fontFamily="var(--font-display)">籤</text>
            <text x="140" y="168" textAnchor="middle" fill={mat.emblemText} fontSize="21" fontWeight="700" fontFamily="var(--font-display)">籤</text>
          </g>
        );
      case 'ink':
        // 八角玄金古印牌
        return (
          <g>
            <polygon points="129,138 154,138 164,148 164,176 154,186 129,186 119,176 119,148" fill="rgba(0,0,0,0.62)" />
            <polygon points="128,137 152,137 162,147 162,175 152,185 128,185 118,175 118,147" fill={`url(#band-${uid})`} stroke="#2b200d" strokeWidth="0.8" />
            <polygon points="130,140.5 150,140.5 158.5,149 158.5,173 150,181.5 130,181.5 121.5,173 121.5,149" fill={`url(#emblem-${uid})`} stroke="#1f1a10" strokeWidth="1" />
            <polygon points="131.5,143 148.5,143 156,150.5 156,171.5 148.5,179 131.5,179 124,171.5 124,150.5" fill="none" stroke="#d8b468" strokeWidth="0.7" opacity="0.65" />
            <text x="140.8" y="169" textAnchor="middle" fill={mat.emblemTextShadow} fontSize="21" fontWeight="700" fontFamily="var(--font-display)">籤</text>
            <text x="140" y="168" textAnchor="middle" fill={mat.emblemText} fontSize="21" fontWeight="700" fontFamily="var(--font-display)">籤</text>
          </g>
        );
    }
  };

  // 材质专属底足 / 底座（前弧底峰精准落于 y≈234 接触影中心）
  const renderPlinth = () => {
    switch (styleId) {
      case 'wood':
        // 车削阶梯老木座
        return (
          <g>
            <path d={bandPath(206, 7, 46.9, 49.4, 12.2)} fill={`url(#plinth-${uid})`} stroke="#241106" strokeWidth="0.8" />
            <path d={arcPath(207, 46.9, 12.2)} stroke={mat.plinthTrim} strokeWidth="0.9" opacity="0.65" fill="none" />
            <path d={bandPath(212, 9, 49.6, 48.2, 13)} fill={`url(#plinth-${uid})`} stroke="#1e0e05" strokeWidth="0.8" />
            <path d={arcPath(213.2, 49.5, 13)} stroke="rgba(255,212,158,0.28)" strokeWidth="1" fill="none" />
          </g>
        );
      case 'vermilion':
        // 宫廷描金须弥座
        return (
          <g>
            <path d={bandPath(206, 5.5, 46.9, 49.8, 12.2)} fill={`url(#plinth-${uid})`} stroke="#2a0403" strokeWidth="0.7" />
            <path d={bandPath(211, 3, 50.2, 50.4, 12.8)} fill={`url(#band-${uid})`} />
            <path d={bandPath(213.5, 7.5, 50, 52, 13)} fill={`url(#plinth-${uid})`} stroke="#240302" strokeWidth="0.8" />
            <path d={arcPath(220.4, 51.8, 13)} stroke={mat.plinthTrim} strokeWidth="1.2" opacity="0.82" fill="none" />
          </g>
        );
      case 'jade':
        // 宋瓷釉垂 + 素烧圈足（釉层微垂覆盖较窄圈足顶部）
        return (
          <g>
            <path d={bandPath(212.5, 9, 45.2, 46.2, 12.4)} fill={`url(#plinth-${uid})`} stroke="#4f5b55" strokeWidth="0.8" />
            <path d={arcPath(220.8, 46, 12.4)} stroke="rgba(255,255,255,0.34)" strokeWidth="0.8" fill="none" />
            <path d={arcPath(213.6, 46.8, 12)} stroke="rgba(0,0,0,0.36)" strokeWidth="1.8" fill="none" />
            <path d={bandPath(208, 5, 46.8, 47.4, 12)} fill="#2c594d" stroke="#18362e" strokeWidth="0.7" />
            <path d={arcPath(212.2, 47.2, 12)} stroke="rgba(235,255,248,0.62)" strokeWidth="1.2" fill="none" />
          </g>
        );
      case 'ink':
        // 重型暗铜倒角基座 + 金线嵌边
        return (
          <g>
            <path d={bandPath(206, 5.5, 46.9, 50, 12.2)} fill={`url(#plinth-${uid})`} stroke="#090a0d" strokeWidth="0.8" />
            <path d={arcPath(207.8, 47.5, 12.2)} stroke={mat.plinthTrim} strokeWidth="1.15" opacity="0.88" fill="none" />
            <path d={bandPath(211, 10, 50.6, 51.4, 13)} fill={`url(#plinth-${uid})`} stroke="#050608" strokeWidth="0.9" />
            <path d={arcPath(212.4, 50.5, 13)} stroke="rgba(218,228,245,0.22)" strokeWidth="1" fill="none" />
            <path d={arcPath(220.4, 51.2, 13)} stroke={mat.plinthTrim} strokeWidth="0.85" opacity="0.62" fill="none" />
          </g>
        );
    }
  };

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

      {/* 拟物签筒主分层 SVG */}
      <svg
        className="w-[280px] h-[260px] overflow-visible"
        viewBox="0 0 280 260"
        fill="none"
        role="img"
        aria-label="占卜签筒动画"
      >
        <defs>
          <linearGradient id={`body-${uid}`} x1="88" y1="150" x2="192" y2="150" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={mat.bodyStops[0]} />
            <stop offset="18%" stopColor={mat.bodyStops[1]} />
            <stop offset="40%" stopColor={mat.bodyStops[2]} />
            <stop offset="68%" stopColor={mat.bodyStops[3]} />
            <stop offset="88%" stopColor={mat.bodyStops[4]} />
            <stop offset="100%" stopColor={mat.bodyStops[5]} />
          </linearGradient>

          <linearGradient id={`bodyVAO-${uid}`} x1="0" y1="104" x2="0" y2="228" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="rgba(0,0,0,0.42)" />
            <stop offset="14%" stopColor="rgba(0,0,0,0)" />
            <stop offset="76%" stopColor="rgba(0,0,0,0)" />
            <stop offset="100%" stopColor="rgba(0,0,0,0.34)" />
          </linearGradient>

          <linearGradient id={`rimBevel-${uid}`} x1="88" y1="102" x2="192" y2="102" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={mat.rimBevel[0]} />
            <stop offset="28%" stopColor={mat.rimBevel[1]} />
            <stop offset="74%" stopColor={mat.rimBevel[2]} />
            <stop offset="100%" stopColor={mat.rimBevel[3]} />
          </linearGradient>

          <linearGradient id={`cavity-${uid}`} x1="96" y1="92" x2="184" y2="112" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={mat.cavityLeft} />
            <stop offset="45%" stopColor={mat.cavityMid} />
            <stop offset="86%" stopColor={mat.cavityRight} />
            <stop offset="100%" stopColor={mat.cavityEdge} />
          </linearGradient>

          <linearGradient id={`band-${uid}`} x1="88" y1="0" x2="192" y2="0" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={mat.bandStops[0]} />
            <stop offset="22%" stopColor={mat.bandStops[1]} />
            <stop offset="40%" stopColor={mat.bandStops[2]} />
            <stop offset="74%" stopColor={mat.bandStops[3]} />
            <stop offset="100%" stopColor={mat.bandStops[4]} />
          </linearGradient>

          <linearGradient id={`emblem-${uid}`} x1="0" y1="0" x2="0.4" y2="1">
            <stop offset="0%" stopColor={mat.emblemBgTop} />
            <stop offset="100%" stopColor={mat.emblemBgBot} />
          </linearGradient>

          <linearGradient id={`plinth-${uid}`} x1="88" y1="220" x2="192" y2="220" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={mat.plinthStops[0]} />
            <stop offset="32%" stopColor={mat.plinthStops[1]} />
            <stop offset="80%" stopColor={mat.plinthStops[2]} />
            <stop offset="100%" stopColor={mat.plinthStops[3]} />
          </linearGradient>

          <linearGradient id={`stick-${uid}`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor={mat.stickStops[0]} />
            <stop offset="48%" stopColor={mat.stickStops[1]} />
            <stop offset="100%" stopColor={mat.stickStops[2]} />
          </linearGradient>

          <linearGradient id={`stickTip-${uid}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={mat.stickTipTop} />
            <stop offset="100%" stopColor={mat.stickTipBot} />
          </linearGradient>

          <linearGradient id={`stickAO-${uid}`} x1="0" y1="88" x2="0" y2="113" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="rgba(0,0,0,0)" />
            <stop offset="100%" stopColor="rgba(0,0,0,0.48)" />
          </linearGradient>

          <radialGradient id={`jadeGlow-${uid}`} cx="38%" cy="42%" r="60%">
            <stop offset="0%" stopColor="#d9fff2" stopOpacity="0.34" />
            <stop offset="52%" stopColor="#77c7b2" stopOpacity="0.12" />
            <stop offset="100%" stopColor="#1e493e" stopOpacity="0" />
          </radialGradient>

          <radialGradient id={`ambientShadow-${uid}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="rgba(0,0,0,0.34)" />
            <stop offset="58%" stopColor="rgba(0,0,0,0.14)" />
            <stop offset="100%" stopColor="rgba(0,0,0,0)" />
          </radialGradient>

          <radialGradient id={`contactShadow-${uid}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="rgba(0,0,0,0.52)" />
            <stop offset="72%" stopColor="rgba(0,0,0,0.2)" />
            <stop offset="100%" stopColor="rgba(0,0,0,0)" />
          </radialGradient>

          <clipPath id={`bodyClip-${uid}`}>
            <path d={bodySilhouette} />
          </clipPath>

          {/* 严格裁剪签条下缘于内腔前缘椭圆弧线内，使签束真实“插在筒中” */}
          <clipPath id={`sticksClip-${uid}`}>
            <path d="M 55 -50 L 225 -50 L 225 102.5 L 183.5 102.5 A 43.5 10.5 0 0 1 96.5 102.5 L 55 102.5 Z" />
          </clipPath>
        </defs>

        {/* 多层桌面阴影（远端柔和投影 + 贴底接触暗影） */}
        <ellipse cx="148" cy="238" rx="74" ry="13" fill={`url(#ambientShadow-${uid})`} />
        <ellipse cx="140" cy="234" rx="54" ry="7.5" fill={`url(#contactShadow-${uid})`} />

        {/* 摇晃速度弧线（仅 shaking 或高能量时显现） */}
        {(isShaking || clampedEnergy > 0.35) && (
          <g stroke="var(--accent)" strokeWidth="2.4" strokeLinecap="round" opacity={isShaking ? 0.85 : clampedEnergy * 0.65}>
            <path d="M 62 112 C 52 134, 52 162, 64 184" />
            <path d="M 50 125 C 43 142, 43 156, 51 171" opacity="0.6" />
            <path d="M 218 112 C 228 134, 228 162, 216 184" />
            <path d="M 230 125 C 237 142, 237 156, 229 171" opacity="0.6" />
          </g>
        )}

        <g className={tubeClass} style={inlineTubeStyle}>
          {/* 筒口厚壁外圈与内腔深壁 */}
          <ellipse cx="140" cy="102" rx="52" ry="14.5" fill={`url(#rimBevel-${uid})`} stroke={mat.bodyOutline} strokeWidth="0.9" />
          <ellipse cx="140" cy="102.2" rx="47.7" ry="12.4" fill="none" stroke={mat.rimHighlight} strokeWidth="1" opacity="0.58" />
          <ellipse cx="140" cy="102.5" rx="43.5" ry="10.5" fill={`url(#cavity-${uid})`} />

          {/* 签束（按内腔前弧裁剪） */}
          <g clipPath={`url(#sticksClip-${uid})`}>
            {STICK_SPECS.map((spec, idx) => {
              const rattleActive = isShaking || clampedEnergy > 0.12;
              const isBack = spec.depth === 'back';
              const halfW = spec.width / 2;
              return (
                <g key={idx} transform={`rotate(${spec.angle} ${spec.x} 116)`}>
                  <g
                    className={rattleActive ? 'lot-stick-rattle' : undefined}
                    style={rattleActive ? { animationDelay: `-${spec.delayMs}ms` } : undefined}
                  >
                    {/* 签条主体（平削倒角竹签轮廓） */}
                    <rect
                      x={spec.x - halfW}
                      y={spec.yTop}
                      width={spec.width}
                      height="74"
                      rx="1.6"
                      fill={`url(#stick-${uid})`}
                      stroke={mat.stickStroke}
                      strokeWidth={isBack ? '0.65' : '0.85'}
                      opacity={isBack ? 0.72 : 1}
                    />
                    {/* 签头蘸漆/鎏金/青釉端 */}
                    <rect
                      x={spec.x - halfW + 0.35}
                      y={spec.yTop + 0.35}
                      width={spec.width - 0.7}
                      height={spec.tipH}
                      rx="1.2"
                      fill={`url(#stickTip-${uid})`}
                      opacity={isBack ? 0.78 : 1}
                    />
                    {/* 签头下沿漆面收边线 */}
                    <line
                      x1={spec.x - halfW + 0.4}
                      y1={spec.yTop + spec.tipH + 0.35}
                      x2={spec.x + halfW - 0.4}
                      y2={spec.yTop + spec.tipH + 0.35}
                      stroke="rgba(0,0,0,0.22)"
                      strokeWidth="0.65"
                      opacity={isBack ? 0.5 : 0.9}
                    />
                    {/* 签头削角高光 */}
                    {!isBack && (
                      <>
                        <line
                          x1={spec.x - halfW + 1.4}
                          y1={spec.yTop + 2}
                          x2={spec.x - halfW + 1.4}
                          y2={spec.yTop + spec.tipH - 1.4}
                          stroke={mat.stickTipHighlight}
                          strokeWidth="1"
                          strokeLinecap="round"
                        />
                        <line
                          x1={spec.x - halfW + 1.3}
                          y1={spec.yTop + spec.tipH + 3}
                          x2={spec.x - halfW + 1.3}
                          y2={spec.yTop + 56}
                          stroke="rgba(255,255,255,0.3)"
                          strokeWidth="0.8"
                        />
                        {/* 微细竖向刻记模拟签文墨迹 */}
                        {Array.from({ length: spec.marks }, (_, m) => (
                          <line
                            key={m}
                            x1={spec.x - 1.3}
                            y1={spec.yTop + spec.tipH + 5.5 + m * 7}
                            x2={spec.x + 1.7}
                            y2={spec.yTop + spec.tipH + 6.5 + m * 7}
                            stroke={mat.stickMark}
                            strokeWidth="0.95"
                            strokeLinecap="round"
                            opacity="0.52"
                          />
                        ))}
                      </>
                    )}
                  </g>
                </g>
              );
            })}

            {/* 抽中目标签条（从筒口滑出并在揭晓态稳稳突出呈示） */}
            {(isEjecting || isRevealed) && (
              <g
                className={isEjecting ? 'lot-stick-ejecting' : undefined}
                style={
                  isRevealed
                    ? { transform: 'translate(-4px, -36px) rotate(-2.5deg)', transformOrigin: '140px 104px' }
                    : { transformOrigin: '140px 104px' }
                }
              >
                {/* 锐利偏移投影（零模糊高性能立体分离） */}
                <rect x="128.5" y="42.5" width="27" height="122" rx="2.8" fill="rgba(0,0,0,0.32)" />
                {/* 签身主体（兼容 3 位签号与签等印记） */}
                <rect
                  x="126.5"
                  y="40"
                  width="27"
                  height="122"
                  rx="2.6"
                  fill={`url(#stick-${uid})`}
                  stroke={tierMeta?.accentColor ?? mat.stickTipBot}
                  strokeWidth="1.6"
                />
                {/* 左侧削边高光 */}
                <line x1="128.8" y1="58" x2="128.8" y2="152" stroke="rgba(255,255,255,0.42)" strokeWidth="1.2" />
                {/* 蘸漆/吉凶色签头 */}
                <rect
                  x="126.8"
                  y="40.3"
                  width="26.4"
                  height="16.5"
                  rx="2.1"
                  fill={tierMeta?.accentColor ?? mat.stickTipBot}
                />
                <line x1="129.5" y1="43" x2="129.5" y2="53.5" stroke="rgba(255,255,255,0.42)" strokeWidth="1.5" strokeLinecap="round" />
                <line x1="127" y1="56.8" x2="153" y2="56.8" stroke="rgba(0,0,0,0.24)" strokeWidth="1" />
                {/* 签身墨线框与签号/签等 */}
                <rect x="129.5" y="61" width="21" height="64" rx="1.5" fill="none" stroke={mat.stickStroke} strokeWidth="0.7" opacity="0.5" />
                {formattedLotNo && (
                  <text
                    x="140"
                    y="78"
                    textAnchor="middle"
                    fill={mat.stickText}
                    fontSize={formattedLotNo.length >= 3 ? '9.5' : '11.5'}
                    fontWeight="800"
                    fontFamily="var(--font-mono)"
                  >
                    {formattedLotNo}
                  </text>
                )}
                {stickTierText && (
                  <text
                    x="140"
                    y="92"
                    textAnchor="middle"
                    fill={tierMeta?.accentColor ?? mat.stickText}
                    fontSize="8.5"
                    fontWeight="700"
                    fontFamily="var(--font-display)"
                  >
                    {stickTierText}
                  </text>
                )}
                <line x1="134.5" y1="99" x2="145.5" y2="99" stroke={mat.stickMark} strokeWidth="0.9" opacity="0.52" />
                <line x1="134.5" y1="105" x2="145.5" y2="105" stroke={mat.stickMark} strokeWidth="0.9" opacity="0.42" />
                <line x1="136.5" y1="111" x2="143.5" y2="111" stroke={mat.stickMark} strokeWidth="0.9" opacity="0.34" />
              </g>
            )}

            {/* 内腔底部环境光遮蔽 AO，让签束根部自然沉入暗部 */}
            <rect x="94" y="88" width="92" height="26" fill={`url(#stickAO-${uid})`} pointerEvents="none" />
          </g>

          {/* 筒身主体前壁（含材质纹理与立体光影层） */}
          <path d={bodySilhouette} fill={`url(#body-${uid})`} stroke={mat.bodyOutline} strokeWidth="0.9" />
          <g clipPath={`url(#bodyClip-${uid})`}>
            {/* 材质专属纹理 */}
            {renderBodyTexture()}

            {/* 柔和左前柱面高光 */}
            <path
              d="M 97 104 L 101 224 L 122 226 L 118 109 Z"
              fill={mat.specColor}
              opacity={mat.specSoftOpacity}
            />
            <path
              d="M 103 107 L 106.5 222 L 112 223 L 108.5 108 Z"
              fill={mat.specColor}
              opacity={mat.specOpacity * 0.6}
            />
            {/* 右侧远缘环境反光 */}
            <path
              d="M 183 105 L 179.5 220 L 185 218 L 189.5 104 Z"
              fill={mat.bounceColor}
              opacity={mat.bounceOpacity}
            />
            {/* 上下环境光遮蔽 */}
            <path d={bodySilhouette} fill={`url(#bodyVAO-${uid})`} />
          </g>

          {/* 筒口厚壁前缘箍环与倒角亮线 */}
          <path
            d={bandPath(102, 13, 52, 51.3, 14.5)}
            fill={`url(#band-${uid})`}
            stroke={mat.bandEdgeDark}
            strokeWidth="0.85"
          />
          {styleId === 'vermilion' && (
            <g>
              <path d={bandPath(104.2, 8.2, 51.7, 51.4, 14.5)} fill="rgba(78,38,6,0.34)" />
              {renderKeyFretBand(108.4, 51.2, 14.5, '#ffeaa8', 4.6, 11)}
            </g>
          )}
          {styleId === 'ink' && (
            <g>
              <path d={bandPath(104.5, 8, 51.7, 51.4, 14.5)} fill="#181612" />
              {renderKeyFretBand(108.5, 51.2, 14.5, '#ecc878', 4.5, 10)}
            </g>
          )}
          {styleId === 'wood' && (
            <g>
              <path d={arcPath(108.5, 51.6, 14.5)} stroke="rgba(54,35,10,0.28)" strokeWidth="1.2" strokeDasharray="3 5" fill="none" />
              {[-66, -34, 0, 34, 66].map((deg) => (
                <circle key={deg} cx={cylX(deg, 51.2)} cy={108.5 + cylSag(deg, 14.5)} r="1.4" fill="#f1cf86" stroke="#5b3d14" strokeWidth="0.45" />
              ))}
            </g>
          )}
          {styleId === 'jade' && (
            <path d={arcPath(107.2, 51.6, 14.5)} stroke="rgba(255,255,255,0.68)" strokeWidth="1.3" fill="none" />
          )}
          {/* 口沿顶棱高光与下沿阴影 */}
          <path d={arcPath(102.6, 51.8, 14.5)} stroke={mat.rimHighlight} strokeWidth="1.2" fill="none" />
          <path d={arcPath(116.2, 51.3, 14.5)} stroke="rgba(0,0,0,0.42)" strokeWidth="2.4" fill="none" />

          {/* 束腰箍环 */}
          {renderWaistBand()}

          {/* 底足 / 底座 */}
          {renderPlinth()}

          {/* 中央「籤」字铭牌 */}
          {renderEmblem()}
        </g>
      </svg>

      {/* 揭晓态签号与吉凶浮标 */}
      {isRevealed && revealedLot && tierMeta && (
        <div
          className="absolute -top-1 right-1 sm:right-2 max-w-[196px] px-2.5 py-1.5 shadow-sm flex items-center gap-2 pointer-events-none"
          style={{
            background: 'var(--bg-card)',
            border: `1.5px solid ${tierMeta.accentColor}`,
            borderRadius: 'var(--radius-control)',
          }}
        >
          <span
            className="text-xs font-bold px-1.5 py-0.5 lot-tier-seal shrink-0"
            style={{ ['--lot-tier-color' as string]: tierMeta.accentColor }}
          >
            {revealedLot.tierLabel}
          </span>
          <div className="text-left leading-tight min-w-0">
            <div className="text-[11px] font-mono-num font-bold truncate" style={{ color: 'var(--fg-muted)' }}>
              {revealedLot.codeLabel}
            </div>
            <div className="text-xs font-display font-bold truncate">《{revealedLot.title}》</div>
          </div>
        </div>
      )}
    </div>
  );
};
