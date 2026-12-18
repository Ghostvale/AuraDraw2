import React, { useId } from 'react';

export type CardBackId = 'poker' | 'uno' | 'sgs' | 'ygo' | 'balatro' | 'clow';

export interface CardBackMeta {
  id: CardBackId;
  name: string;
}

export const CARD_BACKS: readonly CardBackMeta[] = [
  { id: 'poker', name: '古典扑克' },
  { id: 'uno', name: '经典 UNO' },
  { id: 'sgs', name: '经典三国杀' },
  { id: 'ygo', name: '游戏王卡背' },
  { id: 'balatro', name: '小丑牌 Balatro' },
  { id: 'clow', name: '库洛牌' },
] as const;

/** 拟物卡牌纸质光泽与边缘倒角覆层 */
const CardStockOverlay: React.FC<{ uid: string; foil?: boolean }> = ({ uid, foil = false }) => (
  <>
    <defs>
      <linearGradient id={`sheen-${uid}`} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#ffffff" stopOpacity={foil ? '0.28' : '0.18'} />
        <stop offset="32%" stopColor="#ffffff" stopOpacity="0" />
        <stop offset="56%" stopColor={foil ? '#fde68a' : '#ffffff'} stopOpacity={foil ? '0.14' : '0.06'} />
        <stop offset="100%" stopColor="#000000" stopOpacity="0.22" />
      </linearGradient>
    </defs>
    <rect width="120" height="168" rx="9" fill={`url(#sheen-${uid})`} pointerEvents="none" />
    <rect
      x="0.75"
      y="0.75"
      width="118.5"
      height="166.5"
      rx="8.5"
      fill="none"
      stroke="rgba(255,255,255,0.28)"
      strokeWidth="1"
      pointerEvents="none"
    />
  </>
);

export const CardBackArtwork: React.FC<{ backId: CardBackId }> = ({ backId }) => {
  const uid = useId().replace(/:/g, '');

  switch (backId) {
    /* =================== 经典 UNO =================== */
    case 'uno':
      return (
        <svg viewBox="0 0 120 168" className="w-full h-full block rounded-[inherit]">
          <defs>
            <linearGradient id={`unoOval-${uid}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#f43f5e" />
              <stop offset="55%" stopColor="#dc2626" />
              <stop offset="100%" stopColor="#991b1b" />
            </linearGradient>
          </defs>
          <rect width="120" height="168" rx="9" fill="#f8fafc" />
          <rect x="4" y="4" width="112" height="160" rx="6.5" fill="#111215" />
          <rect x="7" y="7" width="106" height="154" rx="5" fill="none" stroke="#ffffff" strokeOpacity="0.22" strokeWidth="1" />
          {/* 倾斜红椭圆与投影 */}
          <ellipse cx="62" cy="86" rx="44" ry="64" fill="rgba(0,0,0,0.45)" transform="rotate(-24 62 86)" />
          <ellipse cx="60" cy="84" rx="44" ry="64" fill={`url(#unoOval-${uid})`} stroke="#fef2f2" strokeWidth="1.4" transform="rotate(-24 60 84)" />
          {/* UNO 立体叠影字标 */}
          <text
            x="62"
            y="95"
            textAnchor="middle"
            fontSize="29"
            fontWeight="900"
            fontStyle="italic"
            fill="#09090b"
            transform="rotate(-18 62 85)"
          >
            UNO
          </text>
          <text
            x="60"
            y="93"
            textAnchor="middle"
            fontSize="29"
            fontWeight="900"
            fontStyle="italic"
            fill="#facc15"
            stroke="#111111"
            strokeWidth="2.2"
            paintOrder="stroke"
            transform="rotate(-18 60 84)"
          >
            UNO
          </text>
          <CardStockOverlay uid={uid} />
        </svg>
      );

    /* =================== 经典三国杀 =================== */
    case 'sgs':
      return (
        <svg viewBox="0 0 120 168" className="w-full h-full block rounded-[inherit]">
          <defs>
            <linearGradient id={`sgsFrame-${uid}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#5c3d22" />
              <stop offset="45%" stopColor="#352011" />
              <stop offset="100%" stopColor="#1e1108" />
            </linearGradient>
            <radialGradient id={`sgsField-${uid}`} cx="50%" cy="46%" r="60%">
              <stop offset="0%" stopColor="#5e2119" />
              <stop offset="58%" stopColor="#32120e" />
              <stop offset="100%" stopColor="#170907" />
            </radialGradient>
            <linearGradient id={`sgsGold-${uid}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#fde68a" />
              <stop offset="50%" stopColor="#c9913b" />
              <stop offset="100%" stopColor="#784b14" />
            </linearGradient>
          </defs>
          {/* 古铜暗木外框 */}
          <rect width="120" height="168" rx="9" fill={`url(#sgsFrame-${uid})`} />
          <rect x="4.5" y="4.5" width="111" height="159" rx="6" fill={`url(#sgsField-${uid})`} stroke={`url(#sgsGold-${uid})`} strokeWidth="2" />
          {/* 内层描金边与四角回纹饰件 */}
          <rect x="9.5" y="9.5" width="101" height="149" rx="3.5" fill="none" stroke="#c9913b" strokeOpacity="0.6" strokeWidth="1" />
          {[
            [11, 11, 1, 1],
            [109, 11, -1, 1],
            [11, 157, 1, -1],
            [109, 157, -1, -1],
          ].map(([x, y, sx, sy], idx) => (
            <path
              key={idx}
              d="M0 14 L0 0 L14 0 L14 6 L6 6 L6 14 Z"
              fill="none"
              stroke={`url(#sgsGold-${uid})`}
              strokeWidth="1.5"
              transform={`translate(${x} ${y}) scale(${sx} ${sy})`}
            />
          ))}

          {/* 背景交错戈戟与暗金云纹圆环 */}
          <g stroke="#d9a04e" strokeOpacity="0.28" strokeWidth="1.4" fill="none">
            <line x1="26" y1="36" x2="94" y2="132" />
            <line x1="94" y1="36" x2="26" y2="132" />
            <circle cx="60" cy="84" r="40" strokeDasharray="5 3" />
          </g>

          {/* 经典三国杀中央赤金龙纹徽章 + 竖排书法「三國殺」 */}
          <ellipse cx="60" cy="84" rx="28" ry="46" fill="#240b09" stroke={`url(#sgsGold-${uid})`} strokeWidth="2.4" />
          <ellipse cx="60" cy="84" rx="23.5" ry="41" fill="none" stroke="#f59e0b" strokeOpacity="0.55" strokeWidth="1" />
          {/* 顶部古印红章 */}
          <rect x="52" y="25" width="16" height="11" rx="1.5" fill="#991b1b" stroke="#f59e0b" strokeWidth="0.9" />
          <text x="60" y="33.2" textAnchor="middle" fontSize="6.5" fontWeight="900" fontFamily="serif" fill="#fef3c7">
            游卡
          </text>
          {/* 竖排「三 國 殺」书法金字 */}
          <text x="60" y="65" textAnchor="middle" fontSize="19" fontWeight="900" fontFamily='Georgia, "Songti SC", serif' fill={`url(#sgsGold-${uid})`}>
            三
          </text>
          <text x="60" y="89" textAnchor="middle" fontSize="19" fontWeight="900" fontFamily='Georgia, "Songti SC", serif' fill={`url(#sgsGold-${uid})`}>
            國
          </text>
          <text x="60" y="115" textAnchor="middle" fontSize="22" fontWeight="900" fontFamily='Georgia, "Songti SC", serif' fill="#ef4444" stroke="#fde68a" strokeWidth="0.7" paintOrder="stroke">
            殺
          </text>
          {/* 底部细印 */}
          <text x="60" y="146" textAnchor="middle" fontSize="6.8" fontWeight="700" letterSpacing="2" fontFamily="serif" fill="#d9a04e" opacity="0.85">
            SANGUOSHA
          </text>
          <CardStockOverlay uid={uid} foil />
        </svg>
      );

    /* =================== 游戏王经典卡背 =================== */
    case 'ygo':
      return (
        <svg viewBox="0 0 120 168" className="w-full h-full block rounded-[inherit]">
          <defs>
            <linearGradient id={`ygoEdge-${uid}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#6b3b1e" />
              <stop offset="50%" stopColor="#4a2410" />
              <stop offset="100%" stopColor="#2c1307" />
            </linearGradient>
            <radialGradient id={`ygoSwirl-${uid}`} cx="50%" cy="50%" r="64%">
              <stop offset="0%" stopColor="#050404" />
              <stop offset="32%" stopColor="#1b0d07" />
              <stop offset="56%" stopColor="#5a270f" />
              <stop offset="78%" stopColor="#853d18" />
              <stop offset="100%" stopColor="#3b1909" />
            </radialGradient>
            <radialGradient id={`ygoPortal-${uid}`} cx="50%" cy="50%" r="52%">
              <stop offset="0%" stopColor="#020202" />
              <stop offset="75%" stopColor="#090605" />
              <stop offset="100%" stopColor="#2e1307" />
            </radialGradient>
          </defs>
          {/* 经典深褐斜纹外边框 */}
          <rect width="120" height="168" rx="8" fill={`url(#ygoEdge-${uid})`} />
          <rect x="6.5" y="6.5" width="107" height="155" rx="3" fill={`url(#ygoSwirl-${uid})`} stroke="#9a5326" strokeWidth="2.2" />
          <rect x="9.5" y="9.5" width="101" height="149" rx="2" fill="none" stroke="#240f06" strokeWidth="1.5" />

          {/* 多层旋涡暗金流光（模拟游戏王经典棕黑漩涡） */}
          <g fill="none" strokeLinecap="round">
            <path d="M18 44 C36 16 94 22 104 66 C112 104 82 150 38 148" stroke="#b45309" strokeOpacity="0.45" strokeWidth="4.5" />
            <path d="M102 124 C84 152 26 146 16 102 C8 64 38 18 82 20" stroke="#c2410c" strokeOpacity="0.38" strokeWidth="3.8" />
            <ellipse cx="60" cy="84" rx="42" ry="60" stroke="#7c2d12" strokeOpacity="0.65" strokeWidth="5" transform="rotate(-12 60 84)" />
            <ellipse cx="60" cy="84" rx="35" ry="50" stroke="#d97706" strokeOpacity="0.35" strokeWidth="2.4" strokeDasharray="24 10" transform="rotate(16 60 84)" />
            <ellipse cx="60" cy="84" rx="29" ry="43" stroke="#f59e0b" strokeOpacity="0.28" strokeWidth="1.6" strokeDasharray="16 8" transform="rotate(-18 60 84)" />
          </g>

          {/* 核心漆黑竖椭圆异次元黑洞 */}
          <ellipse cx="60" cy="84" rx="25" ry="38" fill={`url(#ygoPortal-${uid})`} stroke="#b45309" strokeWidth="2.4" />
          <ellipse cx="60" cy="84" rx="21.5" ry="33.5" fill="none" stroke="#451a03" strokeWidth="2.5" />
          <ellipse cx="60" cy="84" rx="18" ry="29" fill="#030202" />

          {/* 游戏王卡背标志性左上 / 右下暗红小铭牌 */}
          <rect x="12" y="13" width="24" height="8" rx="1" fill="#2a1107" stroke="#9a5326" strokeWidth="0.8" />
          <rect x="84" y="147" width="24" height="8" rx="1" fill="#2a1107" stroke="#9a5326" strokeWidth="0.8" />
          <CardStockOverlay uid={uid} />
        </svg>
      );

    /* =================== 小丑牌 Balatro 经典红牌背 =================== */
    case 'balatro':
      return (
        <svg viewBox="0 0 120 168" className="w-full h-full block rounded-[inherit]">
          <defs>
            <linearGradient id={`balaRed-${uid}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#ef4444" />
              <stop offset="52%" stopColor="#c81e3a" />
              <stop offset="100%" stopColor="#881337" />
            </linearGradient>
            <pattern id={`balaDot-${uid}`} width="8" height="8" patternUnits="userSpaceOnUse">
              <rect x="3" y="3" width="2" height="2" fill="rgba(255,255,255,0.14)" />
            </pattern>
          </defs>
          {/* 复古微黄厚卡纸白边 */}
          <rect width="120" height="168" rx="9" fill="#f7f3e8" />
          {/* 经典 Balatro 红牌背主色与像素网格纹 */}
          <rect x="6" y="6" width="108" height="156" rx="5.5" fill={`url(#balaRed-${uid})`} stroke="#7f1d1d" strokeWidth="1.2" />
          <rect x="6" y="6" width="108" height="156" rx="5.5" fill={`url(#balaDot-${uid})`} />

          {/* 阶梯像素风复古金线框 */}
          <path
            d="M18 13 L102 13 L102 18 L107 18 L107 150 L102 150 L102 155 L18 155 L18 150 L13 150 L13 18 L18 18 Z"
            fill="none"
            stroke="#fde047"
            strokeWidth="2"
          />
          <rect x="17" y="17" width="86" height="134" rx="2" fill="none" stroke="#1e293b" strokeWidth="1.4" />

          {/* 四角复古花色 */}
          <text x="24" y="31" textAnchor="middle" fontSize="11" fill="#fef08a">♠</text>
          <text x="96" y="31" textAnchor="middle" fontSize="11" fill="#ffffff">♥</text>
          <text x="24" y="144" textAnchor="middle" fontSize="11" fill="#ffffff">♣</text>
          <text x="96" y="144" textAnchor="middle" fontSize="11" fill="#fef08a">♦</text>

          {/* 中央菱形深蓝盾牌 + Balatro 经典三叉小丑帽（Jimbo 剪影） */}
          <polygon points="60,36 96,84 60,132 24,84" fill="#1e293b" stroke="#fde047" strokeWidth="2.2" />
          <polygon points="60,43 89,84 60,125 31,84" fill="#0f172a" stroke="#38bdf8" strokeOpacity="0.55" strokeWidth="1" />

          {/* 三叉小丑帽与铃铛 */}
          <path d="M60 80 L40 60 L48 86 Z" fill="#ef4444" stroke="#fde047" strokeWidth="1.2" />
          <path d="M60 80 L60 52 L68 82 Z" fill="#38bdf8" stroke="#fde047" strokeWidth="1.2" />
          <path d="M60 80 L80 60 L72 86 Z" fill="#f59e0b" stroke="#fde047" strokeWidth="1.2" />
          <circle cx="39" cy="59" r="3" fill="#fde047" />
          <circle cx="60" cy="50" r="3.2" fill="#fde047" />
          <circle cx="81" cy="59" r="3" fill="#fde047" />
          {/* 小丑领结与微笑 */}
          <path d="M44 86 L76 86 L70 98 L60 92 L50 98 Z" fill="#fef08a" stroke="#1e293b" strokeWidth="1" />
          <text x="60" y="113" textAnchor="middle" fontSize="8.5" fontWeight="900" letterSpacing="1.2" fontFamily="monospace" fill="#fef08a">
            BALATRO
          </text>
          <CardStockOverlay uid={uid} foil />
        </svg>
      );

    /* =================== 魔法小樱 · 库洛牌（Clow Card） =================== */
    case 'clow':
      return (
        <svg viewBox="0 0 120 168" className="w-full h-full block rounded-[inherit]">
          <defs>
            <linearGradient id={`clowBg-${uid}`} x1="0" y1="0" x2="0.4" y2="1">
              <stop offset="0%" stopColor="#9f1d28" />
              <stop offset="50%" stopColor="#7c1520" />
              <stop offset="100%" stopColor="#580e16" />
            </linearGradient>
            <linearGradient id={`clowGold-${uid}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#fef9c3" />
              <stop offset="45%" stopColor="#f5c542" />
              <stop offset="100%" stopColor="#b87d14" />
            </linearGradient>
          </defs>
          {/* 库洛牌经典赤红底色与鎏金双外框 */}
          <rect width="120" height="168" rx="9" fill={`url(#clowBg-${uid})`} />
          <rect x="4.5" y="4.5" width="111" height="159" rx="6" fill="none" stroke={`url(#clowGold-${uid})`} strokeWidth="2.4" />
          {/* 内层切角典雅金框 */}
          <path
            d="M16 10 L104 10 C104 14 106 16 110 16 L110 152 C106 152 104 154 104 158 L16 158 C16 154 14 152 10 152 L10 16 C14 16 16 14 16 10 Z"
            fill="none"
            stroke={`url(#clowGold-${uid})`}
            strokeWidth="1.2"
          />

          {/* 顶部：太阳纹章（带 8 道金芒） */}
          <g transform="translate(60 32)" stroke={`url(#clowGold-${uid})`} fill={`url(#clowGold-${uid})`}>
            {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
              <polygon key={deg} points="0,-16 2,-10 -2,-10" transform={`rotate(${deg})`} />
            ))}
            <circle cx="0" cy="0" r="8" fill="#7c1520" stroke={`url(#clowGold-${uid})`} strokeWidth="1.6" />
            <circle cx="0" cy="0" r="4.2" />
          </g>

          {/* 中央：库洛魔法阵（同心环 + 六芒星 + 羽翼光环） */}
          <g transform="translate(60 84)">
            <circle cx="0" cy="0" r="34" fill="none" stroke={`url(#clowGold-${uid})`} strokeWidth="1.8" />
            <circle cx="0" cy="0" r="29" fill="none" stroke="#fde68a" strokeOpacity="0.7" strokeWidth="0.9" strokeDasharray="2.2 2.4" />
            <circle cx="0" cy="0" r="24" fill="none" stroke={`url(#clowGold-${uid})`} strokeWidth="1.2" />
            {/* 正反双三角六芒星 */}
            <polygon points="0,-24 20.8,12 -20.8,12" fill="none" stroke={`url(#clowGold-${uid})`} strokeWidth="1.4" />
            <polygon points="0,24 20.8,-12 -20.8,-12" fill="none" stroke={`url(#clowGold-${uid})`} strokeWidth="1.4" />
            {/* 中心星芒圆盘 */}
            <circle cx="0" cy="0" r="8.5" fill="#7c1520" stroke={`url(#clowGold-${uid})`} strokeWidth="1.4" />
            <polygon points="0,-6 1.8,-1.8 6,0 1.8,1.8 0,6 -1.8,1.8 -6,0 -1.8,-1.8" fill="#fef08a" />
          </g>

          {/* 左右菱形金饰线 */}
          <line x1="17" y1="42" x2="17" y2="126" stroke={`url(#clowGold-${uid})`} strokeWidth="1" opacity="0.7" />
          <line x1="103" y1="42" x2="103" y2="126" stroke={`url(#clowGold-${uid})`} strokeWidth="1" opacity="0.7" />
          <polygon points="17,80 20,84 17,88 14,84" fill="#fde047" />
          <polygon points="103,80 106,84 103,88 100,84" fill="#fde047" />

          {/* 底部：新月与星辰纹章 */}
          <g transform="translate(60 136)">
            <path d="M-4 -10 A11 11 0 1 0 10 6 A8.5 8.5 0 1 1 -4 -10 Z" fill={`url(#clowGold-${uid})`} />
            <polygon points="7,-6 8.4,-2.6 12,-2 9.2,0.4 10,4 7,2.2 4,4 4.8,0.4 2,-2 5.6,-2.6" fill="#fef08a" />
          </g>

          <CardStockOverlay uid={uid} foil />
        </svg>
      );

    /* =================== 古典扑克 =================== */
    case 'poker':
    default:
      return (
        <svg viewBox="0 0 120 168" className="w-full h-full block rounded-[inherit]">
          <defs>
            <linearGradient id={`pkBg-${uid}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#1e40af" />
              <stop offset="55%" stopColor="#1e3a8a" />
              <stop offset="100%" stopColor="#172554" />
            </linearGradient>
            <pattern id={`pkGrid-${uid}`} width="12" height="12" patternUnits="userSpaceOnUse">
              <path d="M6 0 L12 6 L6 12 L0 6 Z" fill="none" stroke="rgba(219,234,254,0.34)" strokeWidth="1" />
              <circle cx="6" cy="6" r="1.4" fill="rgba(255,255,255,0.48)" />
            </pattern>
          </defs>
          <rect width="120" height="168" rx="9" fill="#f8fafc" />
          <rect x="5.5" y="5.5" width="109" height="157" rx="5.5" fill={`url(#pkBg-${uid})`} />
          <rect x="9.5" y="9.5" width="101" height="149" rx="3.5" fill={`url(#pkGrid-${uid})`} stroke="#93c5fd" strokeWidth="1.5" />
          <rect x="13" y="13" width="94" height="142" rx="2.5" fill="none" stroke="#dbeafe" strokeOpacity="0.45" strokeWidth="0.8" />
          {/* 四角小花饰 */}
          {[
            [20, 22],
            [100, 22],
            [20, 146],
            [100, 146],
          ].map(([cx, cy], i) => (
            <circle key={i} cx={cx} cy={cy} r="3.2" fill="#1e3a8a" stroke="#dbeafe" strokeWidth="1" />
          ))}
          {/* 中央徽章 */}
          <ellipse cx="60" cy="84" rx="22" ry="30" fill="#172554" stroke="#dbeafe" strokeWidth="1.8" />
          <ellipse cx="60" cy="84" rx="18" ry="25" fill="none" stroke="#93c5fd" strokeWidth="0.9" strokeDasharray="2.5 2" />
          <text x="60" y="92" textAnchor="middle" fontSize="22" fontWeight="800" fill="#ffffff">
            ♠
          </text>
          <CardStockOverlay uid={uid} />
        </svg>
      );
  }
};
