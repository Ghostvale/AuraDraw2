import React, { useId } from 'react';
import type { VisualDimension } from './Die3D';

export type CoinStyleId = 'classic' | 'rmb' | 'usd' | 'eur' | 'silver' | 'bronze' | 'chip';

export interface CoinStyleMeta {
  id: CoinStyleId;
  name: string;
  edgeColor: string;
  edgeHighlight: string;
}

export const COIN_STYLES: readonly CoinStyleMeta[] = [
  { id: 'classic', name: '皇家金币', edgeColor: '#8c5a12', edgeHighlight: '#f6d887' },
  { id: 'rmb', name: '人民币 1 元', edgeColor: '#6b7280', edgeHighlight: '#e5e7eb' },
  { id: 'usd', name: '美利坚银币', edgeColor: '#52525b', edgeHighlight: '#d4d4d8' },
  { id: 'eur', name: '欧元双色币', edgeColor: '#926213', edgeHighlight: '#fde047' },
  { id: 'silver', name: '古风银元', edgeColor: '#4b5563', edgeHighlight: '#cbd5e1' },
  { id: 'bronze', name: '开元古铜钱', edgeColor: '#4d2b12', edgeHighlight: '#b4743c' },
  { id: 'chip', name: '皇家筹码', edgeColor: '#7f1d1d', edgeHighlight: '#fca5a5' },
] as const;

interface CoinVisualProps {
  styleId: CoinStyleId;
  /** 1 = 正面, 0 = 反面, null = 待投掷初始展示 */
  side: 1 | 0 | null;
  dimension?: VisualDimension;
  size?: 'sm' | 'md' | 'lg';
  flipping?: boolean;
}

/** 共用浮雕文字与金属光晕滤镜 */
const EmbossFilter: React.FC<{ id: string; dark?: string; light?: string }> = ({
  id,
  dark = 'rgba(0,0,0,0.48)',
  light = 'rgba(255,255,255,0.65)',
}) => (
  <filter id={id} x="-15%" y="-15%" width="130%" height="130%">
    <feDropShadow dx="0.65" dy="0.9" stdDeviation="0.45" floodColor={dark} />
    <feDropShadow dx="-0.4" dy="-0.45" stdDeviation="0.25" floodColor={light} />
  </filter>
);

const CoinFaceSvg: React.FC<{ styleId: CoinStyleId; side: 1 | 0 | null }> = ({ styleId, side }) => {
  const uid = useId().replace(/:/g, '');
  const isHeads = side !== 0;

  switch (styleId) {
    case 'rmb':
      return (
        <svg viewBox="0 0 100 100" className="w-full h-full block">
          <defs>
            <radialGradient id={`rmbBase-${uid}`} cx="34%" cy="28%" r="74%">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="28%" stopColor="#e4e8ee" />
              <stop offset="68%" stopColor="#adb7c4" />
              <stop offset="100%" stopColor="#6c7685" />
            </radialGradient>
            <linearGradient id={`rmbRim-${uid}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#f8fafc" />
              <stop offset="50%" stopColor="#94a3b8" />
              <stop offset="100%" stopColor="#475569" />
            </linearGradient>
            <linearGradient id={`rmbSheen-${uid}`} x1="0.15" y1="0" x2="0.85" y2="1">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.55" />
              <stop offset="35%" stopColor="#ffffff" stopOpacity="0" />
              <stop offset="60%" stopColor="#ffffff" stopOpacity="0.18" />
              <stop offset="100%" stopColor="#0f172a" stopOpacity="0.22" />
            </linearGradient>
            <EmbossFilter id={`emb-${uid}`} dark="rgba(15,23,42,0.45)" light="rgba(255,255,255,0.85)" />
          </defs>
          {/* 外圈滚边与立体凸缘 */}
          <circle cx="50" cy="50" r="49" fill={`url(#rmbRim-${uid})`} />
          <circle cx="50" cy="50" r="47.2" fill="none" stroke="#475569" strokeWidth="1.4" strokeDasharray="1.1 1.3" opacity="0.65" />
          <circle cx="50" cy="50" r="44.8" fill={`url(#rmbBase-${uid})`} stroke="#f8fafc" strokeWidth="1.2" />
          <circle cx="50" cy="50" r="41.5" fill="none" stroke="#64748b" strokeWidth="0.7" opacity="0.5" />
          <circle cx="50" cy="50" r="40" fill="none" stroke="#ffffff" strokeWidth="0.9" strokeDasharray="1.4 2.1" opacity="0.85" />

          <g filter={`url(#emb-${uid})`}>
            {isHeads ? (
              <>
                <text x="50" y="29" textAnchor="middle" fontSize="8.2" fontWeight="700" letterSpacing="1" fill="#475569">
                  中国人民银行
                </text>
                <text x="46" y="65" textAnchor="middle" fontSize="37" fontWeight="900" fontFamily="Georgia, serif" fill="#334155">
                  1
                </text>
                <text x="67" y="61" textAnchor="middle" fontSize="12" fontWeight="800" fill="#475569">
                  元
                </text>
                <text x="50" y="79" textAnchor="middle" fontSize="7.6" fontWeight="700" letterSpacing="1.1" fontFamily="monospace" fill="#475569">
                  YI YUAN
                </text>
              </>
            ) : (
              <>
                {/* 写实层叠菊花浮雕 */}
                {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((deg) => (
                  <path
                    key={`o-${deg}`}
                    d="M50 50 C45 36 47 22 50 18 C53 22 55 36 50 50 Z"
                    fill="#dce3ec"
                    stroke="#64748b"
                    strokeWidth="0.7"
                    transform={`rotate(${deg} 50 50)`}
                  />
                ))}
                {[15, 45, 75, 105, 135, 165, 195, 225, 255, 285, 315, 345].map((deg) => (
                  <path
                    key={`i-${deg}`}
                    d="M50 50 C46.5 40 47.8 29 50 26 C52.2 29 53.5 40 50 50 Z"
                    fill="#f1f5f9"
                    stroke="#64748b"
                    strokeWidth="0.65"
                    transform={`rotate(${deg} 50 50)`}
                  />
                ))}
                <circle cx="50" cy="50" r="8.5" fill="#cbd5e1" stroke="#475569" strokeWidth="1" />
                <circle cx="50" cy="50" r="4.5" fill="#e2e8f0" stroke="#64748b" strokeWidth="0.7" strokeDasharray="1.2 1.2" />
              </>
            )}
          </g>
          <circle cx="50" cy="50" r="48" fill={`url(#rmbSheen-${uid})`} pointerEvents="none" />
        </svg>
      );

    case 'usd':
      return (
        <svg viewBox="0 0 100 100" className="w-full h-full block">
          <defs>
            <radialGradient id={`usdBase-${uid}`} cx="32%" cy="26%" r="74%">
              <stop offset="0%" stopColor="#f8fafc" />
              <stop offset="35%" stopColor="#cbd5e1" />
              <stop offset="72%" stopColor="#8d99a8" />
              <stop offset="100%" stopColor="#4c5563" />
            </radialGradient>
            <linearGradient id={`usdSheen-${uid}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.45" />
              <stop offset="45%" stopColor="#ffffff" stopOpacity="0" />
              <stop offset="100%" stopColor="#09090b" stopOpacity="0.28" />
            </linearGradient>
            <EmbossFilter id={`emb-${uid}`} dark="rgba(15,23,42,0.55)" light="rgba(255,255,255,0.75)" />
            {/* 银币反面上下弧形铭文轨道（严格贴合内圈珠环以内，杜绝文字溢出） */}
            <path id={`usdRevTop-${uid}`} d="M 16.5 50 A 33.5 33.5 0 1 1 83.5 50" fill="none" />
            <path id={`usdRevBot-${uid}`} d="M 12.5 50 A 37.5 37.5 0 0 0 87.5 50" fill="none" />
          </defs>
          <circle cx="50" cy="50" r="49" fill="#64748b" />
          <circle cx="50" cy="50" r="47.2" fill="none" stroke="#1e293b" strokeWidth="1.6" strokeDasharray="1.1 1.2" opacity="0.7" />
          <circle cx="50" cy="50" r="44.5" fill={`url(#usdBase-${uid})`} stroke="#e2e8f0" strokeWidth="1.2" />
          <circle cx="50" cy="50" r="40.5" fill="none" stroke="#334155" strokeWidth="1" strokeDasharray="1.5 1.8" opacity="0.65" />

          <g filter={`url(#emb-${uid})`}>
            {isHeads ? (
              <>
                <text x="50" y="25" textAnchor="middle" fontSize="8" fontWeight="800" letterSpacing="2" fontFamily="Georgia, serif" fill="#334155">
                  LIBERTY
                </text>
                {/* 盾徽与月桂枝 */}
                <path d="M24 64 Q19 46 31 30" fill="none" stroke="#475569" strokeWidth="1.6" strokeLinecap="round" />
                <path d="M76 64 Q81 46 69 30" fill="none" stroke="#475569" strokeWidth="1.6" strokeLinecap="round" />
                <text x="50" y="61" textAnchor="middle" fontSize="30" fontWeight="900" fontFamily="Georgia, serif" fill="#273142">
                  $1
                </text>
                <text x="50" y="79" textAnchor="middle" fontSize="5.4" fontWeight="700" letterSpacing="0.4" fill="#334155">
                  IN GOD WE TRUST
                </text>
              </>
            ) : (
              <>
                <text textAnchor="middle" fontSize="4.9" fontWeight="800" letterSpacing="0.25" fontFamily="Georgia, serif" fill="#334155">
                  <textPath href={`#usdRevTop-${uid}`} startOffset="50%">
                    UNITED STATES OF AMERICA
                  </textPath>
                </text>
                {/* 浮雕展翅白头鹰 */}
                <path
                  d="M21 44 C30 38 41 40 48 45 L50 38 L52 45 C59 40 70 38 79 44 C72 50 64 53 56 54 L61 65 L50 61 L39 65 L44 54 C36 53 28 50 21 44 Z"
                  fill="#475569"
                  stroke="#e2e8f0"
                  strokeWidth="0.6"
                />
                <path d="M45 48 L55 48 L53 58 L50 60 L47 58 Z" fill="#cbd5e1" stroke="#334155" strokeWidth="0.8" />
                <text textAnchor="middle" fontSize="6" fontWeight="800" letterSpacing="0.8" fontFamily="Georgia, serif" fill="#334155">
                  <textPath href={`#usdRevBot-${uid}`} startOffset="50%">
                    ONE DOLLAR
                  </textPath>
                </text>
              </>
            )}
          </g>
          <circle cx="50" cy="50" r="48" fill={`url(#usdSheen-${uid})`} pointerEvents="none" />
        </svg>
      );

    case 'eur':
      return (
        <svg viewBox="0 0 100 100" className="w-full h-full block">
          <defs>
            <radialGradient id={`eurGold-${uid}`} cx="30%" cy="25%" r="76%">
              <stop offset="0%" stopColor="#fef08a" />
              <stop offset="40%" stopColor="#d9a426" />
              <stop offset="82%" stopColor="#9f6d11" />
              <stop offset="100%" stopColor="#6b4508" />
            </radialGradient>
            <radialGradient id={`eurCore-${uid}`} cx="35%" cy="30%" r="72%">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="50%" stopColor="#cbd5e1" />
              <stop offset="100%" stopColor="#7a8594" />
            </radialGradient>
            <linearGradient id={`eurSheen-${uid}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.4" />
              <stop offset="45%" stopColor="#ffffff" stopOpacity="0" />
              <stop offset="100%" stopColor="#000000" stopOpacity="0.24" />
            </linearGradient>
            <EmbossFilter id={`emb-${uid}`} dark="rgba(15,23,42,0.5)" light="rgba(255,255,255,0.75)" />
          </defs>
          {/* 外层北欧金环 */}
          <circle cx="50" cy="50" r="49" fill={`url(#eurGold-${uid})`} />
          <circle cx="50" cy="50" r="47.2" fill="none" stroke="#713f12" strokeWidth="1.5" strokeDasharray="1.2 1.2" opacity="0.65" />
          <circle cx="50" cy="50" r="44.8" fill="none" stroke="#fef9c3" strokeWidth="0.9" opacity="0.6" />
          {/* 12 颗浮雕欧盟星 */}
          {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((deg) => {
            const rad = (deg * Math.PI) / 180;
            const cx = 50 + Math.cos(rad) * 39.2;
            const cy = 50 + Math.sin(rad) * 39.2;
            return (
              <polygon
                key={deg}
                points="0,-2.8 0.8,-0.8 2.8,-0.8 1.2,0.5 1.8,2.5 0,1.2 -1.8,2.5 -1.2,0.5 -2.8,-0.8 -0.8,-0.8"
                fill="#fef3c7"
                stroke="#854d0e"
                strokeWidth="0.35"
                transform={`translate(${cx} ${cy})`}
              />
            );
          })}
          {/* 双色镶嵌内银芯与接缝阴刻 */}
          <circle cx="50" cy="50" r="32.8" fill={`url(#eurCore-${uid})`} stroke="#713f12" strokeWidth="1.6" />
          <circle cx="50" cy="50" r="31.3" fill="none" stroke="#ffffff" strokeWidth="0.8" opacity="0.7" />

          <g filter={`url(#emb-${uid})`}>
            {isHeads ? (
              <>
                <line x1="58" y1="24" x2="58" y2="76" stroke="#94a3b8" strokeWidth="0.8" />
                <line x1="63" y1="26" x2="63" y2="74" stroke="#94a3b8" strokeWidth="0.8" />
                <text x="48" y="60" textAnchor="middle" fontSize="29" fontWeight="900" fontFamily="Georgia, serif" fill="#334155">
                  €1
                </text>
                <text x="50" y="73" textAnchor="middle" fontSize="7" fontWeight="800" letterSpacing="1.2" fill="#475569">
                  EURO
                </text>
              </>
            ) : (
              <>
                {/* 地球经纬浮雕 */}
                <circle cx="50" cy="49" r="17" fill="none" stroke="#475569" strokeWidth="1.5" />
                <ellipse cx="50" cy="49" rx="8.5" ry="17" fill="none" stroke="#475569" strokeWidth="1.2" />
                <line x1="33" y1="49" x2="67" y2="49" stroke="#475569" strokeWidth="1.2" />
                <path d="M36 40 Q50 44 64 40" fill="none" stroke="#475569" strokeWidth="1" />
                <path d="M36 58 Q50 54 64 58" fill="none" stroke="#475569" strokeWidth="1" />
                <text x="50" y="74" textAnchor="middle" fontSize="6.8" fontWeight="800" letterSpacing="1" fill="#475569">
                  EUROPE
                </text>
              </>
            )}
          </g>
          <circle cx="50" cy="50" r="48" fill={`url(#eurSheen-${uid})`} pointerEvents="none" />
        </svg>
      );

    case 'silver':
      return (
        <svg viewBox="0 0 100 100" className="w-full h-full block">
          <defs>
            <radialGradient id={`silBase-${uid}`} cx="34%" cy="30%" r="72%">
              <stop offset="0%" stopColor="#f3f4f6" />
              <stop offset="45%" stopColor="#b8bec8" />
              <stop offset="78%" stopColor="#7a828f" />
              <stop offset="100%" stopColor="#434a54" />
            </radialGradient>
            <EmbossFilter id={`emb-${uid}`} dark="rgba(17,24,39,0.62)" light="rgba(255,255,255,0.72)" />
          </defs>
          {/* 民国/清代包浆老银元 */}
          <circle cx="50" cy="50" r="49" fill="#525866" />
          <circle cx="50" cy="50" r="46.8" fill="none" stroke="#1f2937" strokeWidth="1.8" strokeDasharray="1.1 1.2" opacity="0.75" />
          <circle cx="50" cy="50" r="44.2" fill={`url(#silBase-${uid})`} stroke="#d1d5db" strokeWidth="1.1" />
          {/* 经典珠圈 */}
          <circle cx="50" cy="50" r="39.5" fill="none" stroke="#374151" strokeWidth="1.8" strokeDasharray="1.3 2.5" />

          <g filter={`url(#emb-${uid})`}>
            {isHeads ? (
              <>
                {/* 左右嘉禾稻穗浮雕 */}
                <path d="M31 74 C21 62 21 38 34 25" fill="none" stroke="#374151" strokeWidth="2.1" strokeLinecap="round" />
                <path d="M69 74 C79 62 79 38 66 25" fill="none" stroke="#374151" strokeWidth="2.1" strokeLinecap="round" />
                {[32, 42, 52, 62].map((y, i) => (
                  <g key={y}>
                    <ellipse cx={25 + i * 0.5} cy={y} rx="3.2" ry="1.5" fill="#4b5563" transform={`rotate(-35 ${25 + i * 0.5} ${y})`} />
                    <ellipse cx={75 - i * 0.5} cy={y} rx="3.2" ry="1.5" fill="#4b5563" transform={`rotate(35 ${75 - i * 0.5} ${y})`} />
                  </g>
                ))}
                <text x="50" y="47" textAnchor="middle" fontSize="19" fontWeight="900" fontFamily="serif" fill="#1f2937">
                  壹圓
                </text>
                <text x="50" y="66" textAnchor="middle" fontSize="9" fontWeight="800" fontFamily="serif" letterSpacing="1.2" fill="#374151">
                  嘉禾银元
                </text>
                {/* 底部绶带结 */}
                <path d="M40 74 Q50 80 60 74" fill="none" stroke="#374151" strokeWidth="1.8" strokeLinecap="round" />
              </>
            ) : (
              <>
                {/* 蟠龙珠圈浮雕 */}
                <circle cx="50" cy="50" r="30" fill="none" stroke="#374151" strokeWidth="1.4" strokeDasharray="4 2.5" />
                <path
                  d="M32 38 C42 26 62 28 68 42 C74 56 62 72 46 72 C34 72 28 62 32 52 C35 44 45 41 54 45"
                  fill="none"
                  stroke="#374151"
                  strokeWidth="2.6"
                  strokeLinecap="round"
                />
                <text x="50" y="56" textAnchor="middle" fontSize="18" fontWeight="900" fontFamily="serif" fill="#1f2937">
                  龍洋
                </text>
              </>
            )}
          </g>
        </svg>
      );

    case 'bronze': {
      // 真实镂空方孔开元古铜钱（带铜绿包浆与立体铸边）
      const topChar = side === null ? '铜' : isHeads ? '開' : '';
      const bottomChar = side === null ? '钱' : isHeads ? '元' : '';
      const rightChar = side === null ? '通' : isHeads ? '通' : '';
      const leftChar = side === null ? '寶' : isHeads ? '寶' : '';
      return (
        <svg viewBox="0 0 100 100" className="w-full h-full block">
          <defs>
            <radialGradient id={`brzBase-${uid}`} cx="34%" cy="28%" r="74%">
              <stop offset="0%" stopColor="#c99049" />
              <stop offset="42%" stopColor="#8c5a27" />
              <stop offset="78%" stopColor="#5c3815" />
              <stop offset="100%" stopColor="#38200a" />
            </radialGradient>
            <radialGradient id={`patina-${uid}`} cx="68%" cy="72%" r="48%">
              <stop offset="0%" stopColor="#2f6f5e" stopOpacity="0.42" />
              <stop offset="100%" stopColor="#2f6f5e" stopOpacity="0" />
            </radialGradient>
            {/* 真正镂空中间方孔 */}
            <mask id={`hole-${uid}`}>
              <rect width="100" height="100" fill="#ffffff" />
              <rect x="39" y="39" width="22" height="22" rx="1.2" fill="#000000" />
            </mask>
            <EmbossFilter id={`emb-${uid}`} dark="rgba(20,10,3,0.75)" light="rgba(253,224,155,0.45)" />
          </defs>
          <g mask={`url(#hole-${uid})`}>
            {/* 厚重外廓 */}
            <circle cx="50" cy="50" r="49" fill="#4a2b10" />
            <circle cx="50" cy="50" r="46.5" fill={`url(#brzBase-${uid})`} stroke="#b7803f" strokeWidth="2.4" />
            {/* 铜绿古韵包浆 */}
            <circle cx="50" cy="50" r="45" fill={`url(#patina-${uid})`} />
            {/* 外廓内阴刻线 */}
            <circle cx="50" cy="50" r="41.2" fill="none" stroke="#361e09" strokeWidth="1.6" />
            <circle cx="50" cy="50" r="40" fill="none" stroke="#d8a25e" strokeOpacity="0.45" strokeWidth="0.9" />

            {/* 穿口凸起方郭 */}
            <rect x="35.5" y="35.5" width="29" height="29" rx="2" fill="none" stroke="#b98241" strokeWidth="3.2" />
            <rect x="36.8" y="36.8" width="26.4" height="26.4" rx="1.4" fill="none" stroke="#3a200a" strokeWidth="1.1" />

            <g filter={`url(#emb-${uid})`}>
              {side !== 0 ? (
                <>
                  <text x="50" y="28" textAnchor="middle" fontSize="14.5" fontWeight="900" fontFamily="serif" fill="#e6be82">
                    {topChar}
                  </text>
                  <text x="50" y="83" textAnchor="middle" fontSize="14.5" fontWeight="900" fontFamily="serif" fill="#e6be82">
                    {bottomChar}
                  </text>
                  <text x="78" y="55" textAnchor="middle" fontSize="14" fontWeight="900" fontFamily="serif" fill="#e6be82">
                    {rightChar}
                  </text>
                  <text x="22" y="55" textAnchor="middle" fontSize="14" fontWeight="900" fontFamily="serif" fill="#e6be82">
                    {leftChar}
                  </text>
                </>
              ) : (
                <>
                  {/* 经典开元背上月纹 */}
                  <path d="M40 21 Q50 30 60 21 Q50 25.5 40 21 Z" fill="#dfba7f" />
                  <text x="50" y="83" textAnchor="middle" fontSize="10.5" fontWeight="800" fontFamily="serif" fill="#dfba7f">
                    背月纹
                  </text>
                </>
              )}
            </g>
          </g>
        </svg>
      );
    }

    case 'chip':
      return (
        <svg viewBox="0 0 100 100" className="w-full h-full block">
          <defs>
            <radialGradient id={`chipBody-${uid}`} cx="34%" cy="28%" r="74%">
              <stop offset="0%" stopColor={isHeads ? '#dc2626' : '#334155'} />
              <stop offset="65%" stopColor={isHeads ? '#991b1b' : '#1e293b'} />
              <stop offset="100%" stopColor={isHeads ? '#5b0e0e' : '#090d16'} />
            </radialGradient>
            <radialGradient id={`chipInlay-${uid}`} cx="40%" cy="30%" r="70%">
              <stop offset="0%" stopColor="#fffef8" />
              <stop offset="75%" stopColor="#f2eadc" />
              <stop offset="100%" stopColor="#d7ccb8" />
            </radialGradient>
            <EmbossFilter id={`emb-${uid}`} dark="rgba(0,0,0,0.42)" light="rgba(255,255,255,0.7)" />
          </defs>
          {/* 粘土复合重质筹码主体 */}
          <circle cx="50" cy="50" r="49" fill={`url(#chipBody-${uid})`} stroke="#27272a" strokeWidth="1" />
          {/* 6 道经典镶嵌边条 */}
          {[0, 60, 120, 180, 240, 300].map((deg) => (
            <rect
              key={deg}
              x="44.5"
              y="1.5"
              width="11"
              height="10.5"
              rx="1.2"
              fill="#f8f4ea"
              stroke="rgba(0,0,0,0.22)"
              strokeWidth="0.6"
              transform={`rotate(${deg} 50 50)`}
            />
          ))}
          {/* 菱形压模防滑外环 */}
          <circle cx="50" cy="50" r="39" fill="none" stroke="#fde68a" strokeOpacity="0.45" strokeWidth="1.2" strokeDasharray="2 3.2" />
          {/* 下凹镀金中心铭牌 */}
          <circle cx="50" cy="50" r="32.5" fill="#1f1410" opacity="0.35" />
          <circle cx="50" cy="50" r="31" fill={`url(#chipInlay-${uid})`} stroke="#ca8a04" strokeWidth="2.2" />
          <circle cx="50" cy="50" r="27.5" fill="none" stroke="#b91c1c" strokeWidth="0.8" strokeDasharray="1.6 1.8" />

          <g filter={`url(#emb-${uid})`}>
            {isHeads ? (
              <>
                <path d="M40 37 L44 30 L50 35 L56 30 L60 37 Z" fill="#ca8a04" stroke="#713f12" strokeWidth="0.6" />
                <text x="50" y="57" textAnchor="middle" fontSize="19" fontWeight="900" fontFamily="Georgia, serif" fill="#18181b">
                  100
                </text>
                <text x="50" y="69" textAnchor="middle" fontSize="6.5" fontWeight="800" letterSpacing="1.4" fill="#991b1b">
                  ROYAL CLUB
                </text>
              </>
            ) : (
              <>
                <text x="50" y="56" textAnchor="middle" fontSize="25" fill="#b91c1c">
                  ♠
                </text>
                <text x="50" y="70" textAnchor="middle" fontSize="6.4" fontWeight="800" letterSpacing="1.2" fill="#1e293b">
                  AURA RESERVE
                </text>
              </>
            )}
          </g>
        </svg>
      );

    case 'classic':
    default:
      return (
        <svg viewBox="0 0 100 100" className="w-full h-full block">
          <defs>
            <radialGradient id={`goldBase-${uid}`} cx="32%" cy="26%" r="74%">
              <stop offset="0%" stopColor="#fff7c2" />
              <stop offset="30%" stopColor="#f3c95b" />
              <stop offset="68%" stopColor="#c5871e" />
              <stop offset="100%" stopColor="#7c4c09" />
            </radialGradient>
            <linearGradient id={`goldRim-${uid}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#fef9c3" />
              <stop offset="50%" stopColor="#ca8a04" />
              <stop offset="100%" stopColor="#653d06" />
            </linearGradient>
            <linearGradient id={`goldSheen-${uid}`} x1="0.1" y1="0" x2="0.9" y2="1">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.48" />
              <stop offset="36%" stopColor="#ffffff" stopOpacity="0" />
              <stop offset="62%" stopColor="#fef08a" stopOpacity="0.16" />
              <stop offset="100%" stopColor="#422006" stopOpacity="0.26" />
            </linearGradient>
            <EmbossFilter id={`emb-${uid}`} dark="rgba(78,42,6,0.62)" light="rgba(255,251,214,0.82)" />
          </defs>
          {/* 24K 实心浮雕金币外圈滚齿 */}
          <circle cx="50" cy="50" r="49" fill={`url(#goldRim-${uid})`} />
          <circle cx="50" cy="50" r="47.2" fill="none" stroke="#6b3e07" strokeWidth="1.5" strokeDasharray="1.1 1.2" opacity="0.72" />
          <circle cx="50" cy="50" r="44.6" fill={`url(#goldBase-${uid})`} stroke="#fef3c7" strokeWidth="1.2" />
          <circle cx="50" cy="50" r="40.2" fill="none" stroke="#78350f" strokeWidth="1.1" strokeDasharray="1.4 1.9" opacity="0.7" />
          <circle cx="50" cy="50" r="37.8" fill="none" stroke="#fef9c3" strokeWidth="0.6" opacity="0.65" />

          <g filter={`url(#emb-${uid})`}>
            {isHeads ? (
              <>
                {/* 浮雕皇家王冠徽章 */}
                <path
                  d="M28 57 L32 36 L42 46 L50 30 L58 46 L68 36 L72 57 Z"
                  fill="#fde08d"
                  stroke="#7c470b"
                  strokeWidth="1.2"
                  strokeLinejoin="round"
                />
                <rect x="28" y="59" width="44" height="5.5" rx="2" fill="#f6c758" stroke="#7c470b" strokeWidth="1" />
                <circle cx="32" cy="34" r="2.2" fill="#fff7cc" />
                <circle cx="50" cy="28" r="2.6" fill="#fff7cc" />
                <circle cx="68" cy="34" r="2.2" fill="#fff7cc" />
                <text x="50" y="77" textAnchor="middle" fontSize="7.4" fontWeight="800" letterSpacing="1.2" fontFamily="Georgia, serif" fill="#6b3b07">
                  HEADS · 正
                </text>
              </>
            ) : (
              <>
                {/* 背面双月桂枝与太阳纹 */}
                <path d="M29 66 C22 52 24 36 37 26" fill="none" stroke="#7c470b" strokeWidth="1.8" strokeLinecap="round" />
                <path d="M71 66 C78 52 76 36 63 26" fill="none" stroke="#7c470b" strokeWidth="1.8" strokeLinecap="round" />
                <circle cx="50" cy="48" r="14" fill="none" stroke="#7c470b" strokeWidth="1.3" />
                <text x="50" y="54" textAnchor="middle" fontSize="17" fontWeight="900" fontFamily="serif" fill="#6b3b07">
                  反
                </text>
                <text x="50" y="77" textAnchor="middle" fontSize="7" fontWeight="800" letterSpacing="1.1" fontFamily="Georgia, serif" fill="#6b3b07">
                  999.9 FINE GOLD
                </text>
              </>
            )}
          </g>
          <circle cx="50" cy="50" r="48" fill={`url(#goldSheen-${uid})`} pointerEvents="none" />
        </svg>
      );
  }
};

export const CoinVisual: React.FC<CoinVisualProps> = ({
  styleId,
  side,
  dimension = '3d',
  size = 'md',
  flipping = false,
}) => {
  const px = size === 'sm' ? 40 : size === 'lg' ? 68 : 56;
  const meta = COIN_STYLES.find((c) => c.id === styleId) ?? COIN_STYLES[0];
  const isBronze = styleId === 'bronze';

  // True two-sided 3D coin used during mid-air flipping (both Heads and Tails visible as it rotates!)
  if (flipping) {
    return (
      <div
        className="inline-flex items-center justify-center shrink-0"
        style={{ width: `${px}px`, height: `${px}px`, perspective: '680px' }}
      >
        <div className="relative w-full h-full preserve-3d">
          {/* Metallic Rim Core (skip solid center for bronze square-hole coin) */}
          {!isBronze && (
            <div
              className="absolute inset-0 rounded-full"
              style={{
                background: `linear-gradient(90deg, ${meta.edgeColor}, ${meta.edgeHighlight}, ${meta.edgeColor})`,
              }}
            />
          )}
          {/* Obverse (正面) */}
          <div
            className="absolute inset-0 rounded-full backface-hidden overflow-hidden"
            style={{ transform: 'translateZ(2.6px)' }}
          >
            <CoinFaceSvg styleId={styleId} side={1} />
          </div>
          {/* Reverse (反面) */}
          <div
            className="absolute inset-0 rounded-full backface-hidden overflow-hidden"
            style={{ transform: 'rotateY(180deg) translateZ(2.6px)' }}
          >
            <CoinFaceSvg styleId={styleId} side={0} />
          </div>
        </div>
      </div>
    );
  }

  // Settled / Idle state: realistic metallic thickness + grounded drop shadow
  return (
    <div
      className="inline-flex flex-col items-center gap-1 shrink-0"
      style={{ perspective: '640px' }}
    >
      <div
        className="relative rounded-full"
        style={{
          width: `${px}px`,
          height: `${px}px`,
          transform: dimension === '3d' ? 'rotateX(14deg) rotateY(0deg)' : 'none',
          boxShadow:
            dimension === '3d'
              ? `0 2px 0 ${meta.edgeHighlight}, 0 5px 0 ${meta.edgeColor}, 0 6px 0 rgba(0,0,0,0.35), 0 11px 18px rgba(0,0,0,0.34)`
              : '0 3px 8px rgba(0,0,0,0.2)',
        }}
      >
        <CoinFaceSvg styleId={styleId} side={side} />
      </div>
    </div>
  );
};
