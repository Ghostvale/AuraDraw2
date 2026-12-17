import React from 'react';

export type CardBackId = 'poker' | 'uno' | 'sgs' | 'ygo' | 'balatro' | 'clow';

export interface CardBackMeta {
  id: CardBackId;
  name: string;
}

export const CARD_BACKS: readonly CardBackMeta[] = [
  { id: 'poker', name: '古典扑克' },
  { id: 'uno', name: '经典 UNO' },
  { id: 'sgs', name: '三国勾玉' },
  { id: 'ygo', name: '次元漩涡' },
  { id: 'balatro', name: '小丑迷幻' },
  { id: 'clow', name: '星月魔法阵' },
] as const;

export const CardBackArtwork: React.FC<{ backId: CardBackId }> = ({ backId }) => {
  switch (backId) {
    case 'uno':
      return (
        <svg viewBox="0 0 120 168" className="w-full h-full rounded-[inherit]">
          <rect width="120" height="168" rx="10" fill="#111111" />
          <rect x="6" y="6" width="108" height="156" rx="7" fill="none" stroke="#ffffff" strokeWidth="2.2" />
          <ellipse
            cx="60"
            cy="84"
            rx="46"
            ry="66"
            fill="#e11d48"
            transform="rotate(-24 60 84)"
          />
          <text
            x="60"
            y="94"
            textAnchor="middle"
            fontSize="28"
            fontWeight="900"
            fill="#facc15"
            stroke="#111111"
            strokeWidth="2"
            transform="rotate(-18 60 84)"
          >
            UNO
          </text>
        </svg>
      );

    case 'sgs':
      return (
        <svg viewBox="0 0 120 168" className="w-full h-full rounded-[inherit]">
          <defs>
            <linearGradient id="sgsBg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#2c1d11" />
              <stop offset="50%" stopColor="#1a120b" />
              <stop offset="100%" stopColor="#3b2614" />
            </linearGradient>
          </defs>
          <rect width="120" height="168" rx="10" fill="url(#sgsBg)" />
          <rect x="7" y="7" width="106" height="154" rx="6" fill="none" stroke="#d97706" strokeWidth="2" />
          <rect x="12" y="12" width="96" height="144" rx="4" fill="none" stroke="#f59e0b" strokeOpacity="0.4" strokeWidth="1" />
          <circle cx="60" cy="84" r="30" fill="none" stroke="#f59e0b" strokeWidth="2" />
          <path d="M60 54 A15 15 0 0 1 60 84 A15 15 0 0 0 60 114 A30 30 0 0 1 60 54 Z" fill="#d97706" />
          <circle cx="60" cy="69" r="4.5" fill="#1a120b" />
          <circle cx="60" cy="99" r="4.5" fill="#f59e0b" />
          <text x="60" y="34" textAnchor="middle" fontSize="11" fontWeight="800" fontFamily="serif" fill="#fcd34d">
            三 國
          </text>
          <text x="60" y="142" textAnchor="middle" fontSize="10" fontWeight="700" fontFamily="serif" fill="#d97706">
            天 命 難 違
          </text>
        </svg>
      );

    case 'ygo':
      return (
        <svg viewBox="0 0 120 168" className="w-full h-full rounded-[inherit]">
          <defs>
            <radialGradient id="ygoVortex" cx="50%" cy="50%" r="55%">
              <stop offset="0%" stopColor="#090707" />
              <stop offset="48%" stopColor="#451a03" />
              <stop offset="100%" stopColor="#7c2d12" />
            </radialGradient>
          </defs>
          <rect width="120" height="168" rx="10" fill="#57240f" />
          <rect x="7" y="7" width="106" height="154" fill="url(#ygoVortex)" stroke="#d97706" strokeWidth="2.5" />
          <ellipse cx="60" cy="84" rx="28" ry="44" fill="#090707" stroke="#b45309" strokeWidth="2.5" />
          <ellipse cx="60" cy="84" rx="18" ry="29" fill="none" stroke="#f59e0b" strokeOpacity="0.45" strokeWidth="1.4" transform="rotate(14 60 84)" />
          <ellipse cx="60" cy="84" rx="9" ry="15" fill="none" stroke="#fbbf24" strokeOpacity="0.55" strokeWidth="1.2" transform="rotate(-16 60 84)" />
        </svg>
      );

    case 'balatro':
      return (
        <svg viewBox="0 0 120 168" className="w-full h-full rounded-[inherit]">
          <defs>
            <linearGradient id="balaBg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#ef4444" />
              <stop offset="50%" stopColor="#7e22ce" />
              <stop offset="100%" stopColor="#2563eb" />
            </linearGradient>
          </defs>
          <rect width="120" height="168" rx="10" fill="url(#balaBg)" />
          <rect x="7" y="7" width="106" height="154" rx="6" fill="none" stroke="#fef08a" strokeWidth="2.5" strokeDasharray="6 4" />
          <circle cx="60" cy="84" r="32" fill="#1e1b4b" stroke="#facc15" strokeWidth="2.5" />
          <text x="60" y="92" textAnchor="middle" fontSize="24" fontWeight="900" fontFamily="monospace" fill="#facc15">
            JOKER
          </text>
          <text x="20" y="28" fontSize="14" fill="#ffffff">
            ♦
          </text>
          <text x="92" y="150" fontSize="14" fill="#ffffff">
            ♠
          </text>
        </svg>
      );

    case 'clow':
      return (
        <svg viewBox="0 0 120 168" className="w-full h-full rounded-[inherit]">
          <rect width="120" height="168" rx="10" fill="#7f1d1d" />
          <rect x="6" y="6" width="108" height="156" rx="6" fill="none" stroke="#fde047" strokeWidth="2.2" />
          <rect x="11" y="11" width="98" height="146" rx="4" fill="#991b1b" stroke="#facc15" strokeWidth="1" />
          {/* Magic Circle & Sun/Moon Rays */}
          <circle cx="60" cy="84" r="36" fill="none" stroke="#fde047" strokeWidth="1.8" />
          <circle cx="60" cy="84" r="27" fill="none" stroke="#fde047" strokeWidth="1" strokeDasharray="3 3" />
          <polygon
            points="60,50 68,74 93,74 73,89 80,113 60,98 40,113 47,89 27,74 52,74"
            fill="none"
            stroke="#fef08a"
            strokeWidth="1.6"
          />
          <circle cx="60" cy="84" r="10" fill="#fde047" />
          <circle cx="64" cy="82" r="7" fill="#991b1b" />
        </svg>
      );

    case 'poker':
    default:
      return (
        <svg viewBox="0 0 120 168" className="w-full h-full rounded-[inherit]">
          <defs>
            <pattern id="pokerGrid" width="12" height="12" patternUnits="userSpaceOnUse">
              <path d="M6 0 L12 6 L6 12 L0 6 Z" fill="none" stroke="rgba(255,255,255,0.28)" strokeWidth="1.1" />
              <circle cx="6" cy="6" r="1.4" fill="rgba(255,255,255,0.45)" />
            </pattern>
          </defs>
          <rect width="120" height="168" rx="10" fill="#ffffff" />
          <rect x="6" y="6" width="108" height="156" rx="6" fill="#1e3a8a" />
          <rect x="10" y="10" width="100" height="148" rx="4" fill="url(#pokerGrid)" stroke="#93c5fd" strokeWidth="1.5" />
          <circle cx="60" cy="84" r="22" fill="#1e3a8a" stroke="#dbeafe" strokeWidth="1.8" />
          <text x="60" y="91" textAnchor="middle" fontSize="20" fontWeight="800" fill="#ffffff">
            ♠
          </text>
        </svg>
      );
  }
};
