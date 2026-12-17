import React, { useId } from 'react';
import type { VisualDimension } from './Die3D';

export type CoinStyleId = 'classic' | 'rmb' | 'usd' | 'eur' | 'silver' | 'bronze' | 'chip';

export interface CoinStyleMeta {
  id: CoinStyleId;
  name: string;
  edgeColor: string;
}

export const COIN_STYLES: readonly CoinStyleMeta[] = [
  { id: 'classic', name: '皇家金币', edgeColor: '#b45309' },
  { id: 'rmb', name: '人民币 1 元', edgeColor: '#94a3b8' },
  { id: 'usd', name: '美利坚银币', edgeColor: '#64748b' },
  { id: 'eur', name: '欧元双色币', edgeColor: '#ca8a04' },
  { id: 'silver', name: '古风银元', edgeColor: '#6b7280' },
  { id: 'bronze', name: '开元古铜钱', edgeColor: '#78350f' },
  { id: 'chip', name: '皇家筹码', edgeColor: '#991b1b' },
] as const;

interface CoinVisualProps {
  styleId: CoinStyleId;
  /** 1 = 正面, 0 = 反面, null = 待投掷初始展示 */
  side: 1 | 0 | null;
  dimension?: VisualDimension;
  size?: 'sm' | 'md' | 'lg';
  flipping?: boolean;
}

const CoinFaceSvg: React.FC<{ styleId: CoinStyleId; side: 1 | 0 | null }> = ({ styleId, side }) => {
  const uid = useId().replace(/:/g, '');
  const isHeads = side !== 0; // null defaults to obverse preview (with bronze idle '铜/钱')

  switch (styleId) {
    case 'rmb':
      return (
        <svg viewBox="0 0 100 100" className="w-full h-full block">
          <defs>
            <radialGradient id={`rmb-${uid}`} cx="32%" cy="28%" r="72%">
              <stop offset="0%" stopColor="#f8fafc" />
              <stop offset="55%" stopColor="#cbd5e1" />
              <stop offset="100%" stopColor="#64748b" />
            </radialGradient>
          </defs>
          <circle cx="50" cy="50" r="48" fill={`url(#rmb-${uid})`} stroke="#94a3b8" strokeWidth="2.5" />
          <circle cx="50" cy="50" r="42" fill="none" stroke="#f1f5f9" strokeWidth="1.2" strokeDasharray="2 2" />
          {isHeads ? (
            <>
              <text x="50" y="31" textAnchor="middle" fontSize="9" fontWeight="700" fill="#334155">
                中国人民银行
              </text>
              <text x="50" y="63" textAnchor="middle" fontSize="32" fontWeight="800" fill="#1e293b">
                1
              </text>
              <text x="70" y="61" textAnchor="middle" fontSize="11" fontWeight="700" fill="#334155">
                元
              </text>
              <text x="50" y="81" textAnchor="middle" fontSize="8.5" fontFamily="monospace" fill="#475569">
                YI YUAN
              </text>
            </>
          ) : (
            <>
              {/* Peony floral relief */}
              {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
                <ellipse
                  key={deg}
                  cx="50"
                  cy="34"
                  rx="8"
                  ry="15"
                  fill="rgba(255,255,255,0.45)"
                  stroke="#475569"
                  strokeWidth="1.2"
                  transform={`rotate(${deg} 50 50)`}
                />
              ))}
              <circle cx="50" cy="50" r="8" fill="#e2e8f0" stroke="#475569" strokeWidth="1.4" />
              <text x="50" y="86" textAnchor="middle" fontSize="8" fontWeight="700" fill="#334155">
                菊花浮雕 · 反面
              </text>
            </>
          )}
        </svg>
      );

    case 'usd':
      return (
        <svg viewBox="0 0 100 100" className="w-full h-full block">
          <defs>
            <radialGradient id={`usd-${uid}`} cx="30%" cy="30%" r="72%">
              <stop offset="0%" stopColor="#f1f5f9" />
              <stop offset="60%" stopColor="#94a3b8" />
              <stop offset="100%" stopColor="#475569" />
            </radialGradient>
          </defs>
          <circle cx="50" cy="50" r="48" fill={`url(#usd-${uid})`} stroke="#64748b" strokeWidth="2.5" />
          <circle cx="50" cy="50" r="43" fill="none" stroke="#e2e8f0" strokeWidth="1.2" strokeDasharray="1.8 2.2" />
          {isHeads ? (
            <>
              <text x="50" y="25" textAnchor="middle" fontSize="8.5" fontWeight="800" letterSpacing="1.5" fill="#1e293b">
                LIBERTY
              </text>
              <text x="50" y="62" textAnchor="middle" fontSize="30" fontWeight="900" fontFamily="Georgia, serif" fill="#0f172a">
                $1
              </text>
              <text x="50" y="81" textAnchor="middle" fontSize="7.5" fontWeight="700" fill="#334155">
                IN GOD WE TRUST
              </text>
            </>
          ) : (
            <>
              <text x="50" y="25" textAnchor="middle" fontSize="7.5" fontWeight="800" fill="#1e293b">
                UNITED STATES
              </text>
              <path
                d="M26 52 L50 36 L74 52 L63 54 L50 45 L37 54 Z M43 54 L57 54 L54 68 L46 68 Z"
                fill="#1e293b"
              />
              <text x="50" y="82" textAnchor="middle" fontSize="8" fontWeight="800" fill="#1e293b">
                EAGLE · TAILS
              </text>
            </>
          )}
        </svg>
      );

    case 'eur':
      return (
        <svg viewBox="0 0 100 100" className="w-full h-full">
          {/* Bi-metallic outer gold ring + inner silver core */}
          <circle cx="50" cy="50" r="48" fill="#eab308" stroke="#a16207" strokeWidth="2.5" />
          <circle cx="50" cy="50" r="33" fill="#e2e8f0" stroke="#94a3b8" strokeWidth="1.8" />
          {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((deg) => {
            const rad = (deg * Math.PI) / 180;
            const cx = 50 + Math.cos(rad) * 40.5;
            const cy = 50 + Math.sin(rad) * 40.5;
            return <circle key={deg} cx={cx} cy={cy} r="2.1" fill="#fef9c3" />;
          })}
          {isHeads ? (
            <>
              <text x="50" y="60" textAnchor="middle" fontSize="28" fontWeight="900" fill="#1e293b">
                €1
              </text>
              <text x="50" y="74" textAnchor="middle" fontSize="7.5" fontWeight="700" fill="#475569">
                EURO
              </text>
            </>
          ) : (
            <>
              <path d="M36 52 Q50 34 64 52 Q50 68 36 52 Z" fill="none" stroke="#334155" strokeWidth="2" />
              <line x1="34" y1="52" x2="66" y2="52" stroke="#334155" strokeWidth="1.5" />
              <line x1="50" y1="38" x2="50" y2="66" stroke="#334155" strokeWidth="1.5" />
              <text x="50" y="75" textAnchor="middle" fontSize="7" fontWeight="700" fill="#334155">
                GLOBE
              </text>
            </>
          )}
        </svg>
      );

    case 'silver':
      return (
        <svg viewBox="0 0 100 100" className="w-full h-full block">
          <defs>
            <radialGradient id={`silv-${uid}`} cx="35%" cy="30%" r="70%">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="60%" stopColor="#d1d5db" />
              <stop offset="100%" stopColor="#6b7280" />
            </radialGradient>
          </defs>
          <circle cx="50" cy="50" r="48" fill={`url(#silv-${uid})`} stroke="#4b5563" strokeWidth="2.5" />
          <circle cx="50" cy="50" r="42" fill="none" stroke="#374151" strokeWidth="1.2" strokeDasharray="2 1.5" />
          {isHeads ? (
            <>
              <text x="50" y="45" textAnchor="middle" fontSize="18" fontWeight="800" fontFamily="serif" fill="#1f2937">
                壹圆
              </text>
              <text x="50" y="68" textAnchor="middle" fontSize="10" fontWeight="700" fontFamily="serif" fill="#374151">
                嘉禾银币
              </text>
              <path d="M26 62 Q24 40 38 26" fill="none" stroke="#4b5563" strokeWidth="2" />
              <path d="M74 62 Q76 40 62 26" fill="none" stroke="#4b5563" strokeWidth="2" />
            </>
          ) : (
            <>
              <circle cx="50" cy="50" r="24" fill="none" stroke="#374151" strokeWidth="1.8" strokeDasharray="5 3" />
              <text x="50" y="56" textAnchor="middle" fontSize="20" fontWeight="800" fontFamily="serif" fill="#1f2937">
                龍洋
              </text>
            </>
          )}
        </svg>
      );

    case 'bronze': {
      // Square-hole ancient Chinese bronze cash coin (idle null shows 铜 / 钱!)
      const topChar = side === null ? '铜' : isHeads ? '開' : '乾';
      const bottomChar = side === null ? '钱' : isHeads ? '元' : '隆';
      const rightChar = isHeads ? '通' : '通';
      const leftChar = isHeads ? '寶' : '寶';
      return (
        <svg viewBox="0 0 100 100" className="w-full h-full block">
          <defs>
            <radialGradient id={`brz-${uid}`} cx="32%" cy="28%" r="72%">
              <stop offset="0%" stopColor="#f59e0b" />
              <stop offset="60%" stopColor="#b45309" />
              <stop offset="100%" stopColor="#652b09" />
            </radialGradient>
          </defs>
          <circle cx="50" cy="50" r="48" fill={`url(#brz-${uid})`} stroke="#78350f" strokeWidth="3.5" />
          <circle cx="50" cy="50" r="43" fill="none" stroke="#fcd34d" strokeOpacity="0.45" strokeWidth="1.2" />
          {/* Authentic Central Square Hole Rim & Cutout */}
          <rect x="38" y="38" width="24" height="24" rx="2" fill="#271306" stroke="#fbbf24" strokeWidth="2" />
          {side !== 0 ? (
            <>
              <text x="50" y="28" textAnchor="middle" fontSize="14" fontWeight="800" fontFamily="serif" fill="#fef3c7">
                {topChar}
              </text>
              <text x="50" y="82" textAnchor="middle" fontSize="14" fontWeight="800" fontFamily="serif" fill="#fef3c7">
                {bottomChar}
              </text>
              <text x="77" y="55" textAnchor="middle" fontSize="13.5" fontWeight="800" fontFamily="serif" fill="#fef3c7">
                {rightChar}
              </text>
              <text x="23" y="55" textAnchor="middle" fontSize="13.5" fontWeight="800" fontFamily="serif" fill="#fef3c7">
                {leftChar}
              </text>
            </>
          ) : (
            <>
              {/* Reverse crescent moon & auspicious cloud mark */}
              <path d="M42 22 Q50 30 58 22 Q50 26 42 22 Z" fill="#fde68a" />
              <text x="50" y="82" textAnchor="middle" fontSize="11" fontWeight="800" fontFamily="serif" fill="#fde68a">
                背月纹
              </text>
            </>
          )}
        </svg>
      );
    }

    case 'chip':
      return (
        <svg viewBox="0 0 100 100" className="w-full h-full">
          <circle cx="50" cy="50" r="48" fill={isHeads ? '#dc2626' : '#1e293b'} stroke="#f8fafc" strokeWidth="2.5" />
          <circle
            cx="50"
            cy="50"
            r="43"
            fill="none"
            stroke="#ffffff"
            strokeWidth="7"
            strokeDasharray="10 12.5"
          />
          <circle cx="50" cy="50" r="33" fill="#fffbeb" stroke="#b91c1c" strokeWidth="2" />
          {isHeads ? (
            <>
              <text x="50" y="45" textAnchor="middle" fontSize="11" fontWeight="900" fill="#991b1b">
                ROYAL
              </text>
              <text x="50" y="64" textAnchor="middle" fontSize="18" fontWeight="900" fontFamily="monospace" fill="#111827">
                100
              </text>
            </>
          ) : (
            <>
              <text x="50" y="57" textAnchor="middle" fontSize="24" fill="#dc2626">
                ♠
              </text>
              <text x="50" y="72" textAnchor="middle" fontSize="8" fontWeight="800" fill="#1e293b">
                CROWN CHIP
              </text>
            </>
          )}
        </svg>
      );

    case 'classic':
    default:
      return (
        <svg viewBox="0 0 100 100" className="w-full h-full block">
          <defs>
            <radialGradient id={`gold-${uid}`} cx="30%" cy="28%" r="72%">
              <stop offset="0%" stopColor="#fef08a" />
              <stop offset="55%" stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#92400e" />
            </radialGradient>
          </defs>
          <circle cx="50" cy="50" r="48" fill={`url(#gold-${uid})`} stroke="#b45309" strokeWidth="2.5" />
          <circle cx="50" cy="50" r="41" fill="none" stroke="#fef3c7" strokeWidth="1.5" strokeDasharray="3 2" />
          {isHeads ? (
            <>
              <polygon
                points="50,23 56.5,39 74,40 60.5,51 65,68 50,58.5 35,68 39.5,51 26,40 43.5,39"
                fill="#fef9c3"
                stroke="#92400e"
                strokeWidth="1.5"
              />
              <text x="50" y="83" textAnchor="middle" fontSize="9" fontWeight="800" fill="#78350f">
                HEADS · 正
              </text>
            </>
          ) : (
            <>
              <text x="50" y="59" textAnchor="middle" fontSize="28" fontWeight="900" fontFamily="serif" fill="#78350f">
                反
              </text>
              <text x="50" y="81" textAnchor="middle" fontSize="8.5" fontWeight="800" fill="#78350f">
                TAILS · 背面
              </text>
            </>
          )}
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
  const px = size === 'sm' ? 42 : size === 'lg' ? 80 : 64;
  const meta = COIN_STYLES.find((c) => c.id === styleId) ?? COIN_STYLES[0];

  // True two-sided 3D coin used during mid-air flipping (both Heads and Tails visible as it rotates!)
  if (flipping) {
    return (
      <div
        className="inline-flex items-center justify-center shrink-0"
        style={{ width: `${px}px`, height: `${px}px`, perspective: '600px' }}
      >
        <div className="relative w-full h-full preserve-3d">
          {/* Metallic Rim Core */}
          <div
            className="absolute inset-0 rounded-full"
            style={{ backgroundColor: meta.edgeColor }}
          />
          {/* Obverse (正面) */}
          <div
            className="absolute inset-0 rounded-full backface-hidden overflow-hidden"
            style={{ transform: 'translateZ(2.5px)' }}
          >
            <CoinFaceSvg styleId={styleId} side={1} />
          </div>
          {/* Reverse (反面) */}
          <div
            className="absolute inset-0 rounded-full backface-hidden overflow-hidden"
            style={{ transform: 'rotateY(180deg) translateZ(2.5px)' }}
          >
            <CoinFaceSvg styleId={styleId} side={0} />
          </div>
        </div>
      </div>
    );
  }

  // Settled / Idle state: renders target face squarely facing viewer (0deg Y rotation, zero edge-on lock)
  return (
    <div
      className="inline-flex flex-col items-center gap-1 shrink-0"
      style={{ perspective: '600px' }}
    >
      <div
        className="relative rounded-full"
        style={{
          width: `${px}px`,
          height: `${px}px`,
          transform: dimension === '3d' ? 'rotateX(12deg) rotateY(0deg)' : 'none',
          boxShadow:
            dimension === '3d'
              ? `0 5px 0 ${meta.edgeColor}, 0 9px 16px rgba(0,0,0,0.28)`
              : '0 2px 5px rgba(0,0,0,0.16)',
        }}
      >
        <CoinFaceSvg styleId={styleId} side={side} />
        {/* Specular Metallic Sheen Overlay */}
        <div
          className="absolute inset-0 rounded-full pointer-events-none"
          style={{
            background:
              'linear-gradient(130deg, rgba(255,255,255,0.34) 0%, rgba(255,255,255,0) 46%, rgba(0,0,0,0.12) 100%)',
          }}
        />
      </div>
    </div>
  );
};
