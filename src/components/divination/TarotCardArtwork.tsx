import React, { useId } from 'react';
import { getTarotCardMeta } from '../../data/tarotDeckMeta';
import type { TarotStyleId, TarotSuit } from '../../utils/divinationTypes';

export interface TarotCardFaceProps {
  cardId: number;
  styleId: TarotStyleId;
  reversed?: boolean;
  compact?: boolean;
  className?: string;
}

export interface TarotCardBackProps {
  styleId: TarotStyleId;
  className?: string;
}

interface TarotPalette {
  outer: string;
  artBgTop: string;
  artBgBottom: string;
  borderOuter: string;
  borderInner: string;
  borderWidth: number;
  plaqueBg: string;
  plaqueText: string;
  subText: string;
  romanColor: string;
  ink: string;
  primary: string;
  secondary: string;
  accent: string;
  gold: string;
  foliage: string;
  water: string;
  sky: string;
  ground: string;
  skin: string;
  dark: boolean;
}

const TAROT_PALETTES: Record<TarotStyleId, TarotPalette> = {
  'rws-1909': {
    outer: '#f5ebd6',
    artBgTop: '#dce6ec',
    artBgBottom: '#f2e4bd',
    borderOuter: '#231d16',
    borderInner: '#473a2b',
    borderWidth: 1.5,
    plaqueBg: '#f2e5c6',
    plaqueText: '#231d16',
    subText: '#574836',
    romanColor: '#231d16',
    ink: '#231d16',
    primary: '#b83c2a',
    secondary: '#3a5a78',
    accent: '#d9a441',
    gold: '#d9a441',
    foliage: '#5b7a53',
    water: '#4c7999',
    sky: '#d9e4ea',
    ground: '#c7b589',
    skin: '#f0cfa8',
    dark: false,
  },
  'celestial-gold': {
    outer: '#0e162e',
    artBgTop: '#0d142c',
    artBgBottom: '#1c2b54',
    borderOuter: '#e8c474',
    borderInner: '#b58435',
    borderWidth: 1.6,
    plaqueBg: '#111a36',
    plaqueText: '#f5d78e',
    subText: '#cbb070',
    romanColor: '#f5d78e',
    ink: '#090f20',
    primary: '#e06377',
    secondary: '#58a6ff',
    accent: '#f5d78e',
    gold: '#f5d78e',
    foliage: '#43b08e',
    water: '#3b7dd8',
    sky: '#142042',
    ground: '#233159',
    skin: '#f2d9b8',
    dark: true,
  },
  'marseille-1760': {
    outer: '#faf6ec',
    artBgTop: '#f8f2e2',
    artBgBottom: '#f4ecd4',
    borderOuter: '#141311',
    borderInner: '#141311',
    borderWidth: 2.6,
    plaqueBg: '#faf6ec',
    plaqueText: '#141311',
    subText: '#33302b',
    romanColor: '#c82824',
    ink: '#141311',
    primary: '#c82824',
    secondary: '#1d4e89',
    accent: '#e8b824',
    gold: '#e8b824',
    foliage: '#2d7a4f',
    water: '#1d4e89',
    sky: '#f8f2e2',
    ground: '#d8c27c',
    skin: '#f0c09a',
    dark: false,
  },
  'thoth-rosy': {
    outer: '#d7d3c2',
    artBgTop: '#2a2936',
    artBgBottom: '#43384f',
    borderOuter: '#353129',
    borderInner: '#9e7d3c',
    borderWidth: 1.8,
    plaqueBg: '#cfc9b4',
    plaqueText: '#231f1a',
    subText: '#4c463b',
    romanColor: '#5b3a82',
    ink: '#1a1820',
    primary: '#a62639',
    secondary: '#1d7a85',
    accent: '#d48c28',
    gold: '#e5b95c',
    foliage: '#2b7d6f',
    water: '#1d7a85',
    sky: '#5b3a82',
    ground: '#59483b',
    skin: '#e8c49e',
    dark: true,
  },
};

function elementGlyph(element: string): string {
  switch (element) {
    case '火':
      return '△';
    case '水':
      return '▽';
    case '风':
      return '△';
    case '土':
    default:
      return '▽';
  }
}

/* ==================== Suit Relic Icons (Minor Arcana) ==================== */
const SuitIcon: React.FC<{
  suit: TarotSuit;
  p: TarotPalette;
  x?: number;
  y?: number;
  scale?: number;
  rotate?: number;
}> = ({ suit, p, x = 0, y = 0, scale = 1, rotate = 0 }) => {
  const stroke = p.dark ? '#f8e6b4' : p.ink;
  const transform = `translate(${x} ${y}) rotate(${rotate}) scale(${scale})`;

  switch (suit) {
    case 'wands':
      return (
        <g transform={transform}>
          <rect x="-3.4" y="-24" width="6.8" height="48" rx="3" fill={p.dark ? '#c9934c' : '#8b5b2d'} stroke={stroke} strokeWidth="1.2" />
          <path d="M-3 -10 Q-11 -16 -9 -22 Q-3 -18 -3 -10 Z" fill={p.foliage} stroke={stroke} strokeWidth="0.9" />
          <path d="M3 0 Q12 -6 10 -12 Q4 -8 3 0 Z" fill={p.foliage} stroke={stroke} strokeWidth="0.9" />
          <path d="M-3 11 Q-10 6 -8 0 Q-3 4 -3 11 Z" fill={p.foliage} stroke={stroke} strokeWidth="0.9" />
          <circle cx="0" cy="-24" r="3" fill={p.accent} opacity="0.85" />
        </g>
      );

    case 'cups':
      return (
        <g transform={transform}>
          <path
            d="M-13 -18 L13 -18 C13 -4 7 4 0 5 C-7 4 -13 -4 -13 -18 Z"
            fill={p.gold}
            stroke={stroke}
            strokeWidth="1.3"
          />
          <rect x="-2.4" y="4" width="4.8" height="14" fill={p.gold} stroke={stroke} strokeWidth="1.1" />
          <circle cx="0" cy="11" r="3.4" fill={p.accent} stroke={stroke} strokeWidth="1" />
          <path d="M-11 22 C-8 17 8 17 11 22 Z" fill={p.gold} stroke={stroke} strokeWidth="1.2" />
          <ellipse cx="0" cy="-18" rx="13" ry="3.2" fill={p.dark ? '#3b7dd8' : '#e8c474'} stroke={stroke} strokeWidth="1.1" />
        </g>
      );

    case 'swords':
      return (
        <g transform={transform}>
          <polygon points="0,-28 4.2,8 -4.2,8" fill={p.dark ? '#dce6f5' : '#cdd6e2'} stroke={stroke} strokeWidth="1.2" strokeLinejoin="round" />
          <line x1="0" y1="-24" x2="0" y2="7" stroke={p.dark ? '#64748b' : '#6c7a8c'} strokeWidth="0.9" />
          <path d="M-12 8 Q0 12 12 8 L11 12 Q0 15 -11 12 Z" fill={p.gold} stroke={stroke} strokeWidth="1.1" />
          <rect x="-2.4" y="12" width="4.8" height="11" fill={p.secondary} stroke={stroke} strokeWidth="1" />
          <circle cx="0" cy="25" r="3.4" fill={p.gold} stroke={stroke} strokeWidth="1" />
        </g>
      );

    case 'pentacles':
    default:
      return (
        <g transform={transform}>
          <circle cx="0" cy="0" r="16" fill={p.gold} stroke={stroke} strokeWidth="1.4" />
          <circle cx="0" cy="0" r="12.5" fill="none" stroke={p.dark ? '#5a3d0a' : '#785012'} strokeWidth="0.9" />
          <polygon
            points="0,-11 2.8,-3.5 10.6,-3.5 4.2,1.3 6.6,9 0,4.2 -6.6,9 -4.2,1.3 -10.6,-3.5 -2.8,-3.5"
            fill={p.dark ? '#1f1606' : '#fef3c7'}
            stroke={stroke}
            strokeWidth="0.9"
          />
        </g>
      );
  }
};

/* Classic balanced pip coordinates inside inner art box (center 100,148) */
const PIP_POSITIONS: Record<number, Array<[number, number, number?]>> = {
  1: [[100, 148]],
  2: [[70, 148], [130, 148]],
  3: [[100, 102], [70, 184], [130, 184]],
  4: [[68, 108], [132, 108], [68, 190], [132, 190]],
  5: [[66, 104], [134, 104], [100, 148], [66, 194], [134, 194]],
  6: [[68, 100], [132, 100], [68, 148], [132, 148], [68, 196], [132, 196]],
  7: [[66, 98], [134, 98], [100, 124], [66, 152], [134, 152], [66, 200], [134, 200]],
  8: [[68, 92], [132, 92], [68, 130], [132, 130], [68, 168], [132, 168], [68, 206], [132, 206]],
  9: [[64, 92], [136, 92], [64, 130], [136, 130], [100, 149], [64, 168], [136, 168], [64, 206], [136, 206]],
  10: [[66, 86], [134, 86], [100, 114], [66, 136], [134, 136], [66, 166], [134, 166], [100, 186], [66, 212], [134, 212]],
};

/* Thematic subtle narrative backdrop for Minor Arcana pip cards (non-Marseille) */
const MinorPipBackdrop: React.FC<{ suit: TarotSuit; rank: number; p: TarotPalette }> = ({ suit, rank, p }) => {
  if (suit === 'cups' && rank === 10) {
    return (
      <g opacity="0.72" fill="none" strokeWidth="5.5">
        <path d="M36 168 A64 64 0 0 1 164 168" stroke="#d94858" />
        <path d="M42 168 A58 58 0 0 1 158 168" stroke="#e8a445" />
        <path d="M48 168 A52 52 0 0 1 152 168" stroke="#4e9b6b" />
        <path d="M54 168 A46 46 0 0 1 146 168" stroke="#4e7bb5" />
      </g>
    );
  }
  if (suit === 'swords' && rank === 3) {
    return (
      <g>
        <path
          d="M100 186 C66 162 56 136 72 120 C84 108 96 118 100 130 C104 118 116 108 128 120 C144 136 134 162 100 186 Z"
          fill="#b82835"
          stroke={p.ink}
          strokeWidth="1.6"
        />
        <g stroke={p.water} strokeWidth="1.4" strokeLinecap="round" opacity="0.5">
          <line x1="50" y1="82" x2="44" y2="104" />
          <line x1="152" y1="82" x2="146" y2="104" />
          <line x1="60" y1="208" x2="54" y2="226" />
          <line x1="142" y1="204" x2="136" y2="224" />
        </g>
      </g>
    );
  }
  if (suit === 'pentacles' && rank === 5) {
    return (
      <g opacity="0.7">
        <path d="M62 192 L62 108 Q100 66 138 108 L138 192 Z" fill={p.dark ? '#172038' : '#2c3c52'} stroke={p.gold} strokeWidth="1.8" />
        {[
          [42, 74], [156, 86], [36, 140], [164, 152], [48, 212], [154, 218], [100, 224],
        ].map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r="2.2" fill="#ffffff" opacity="0.85" />
        ))}
      </g>
    );
  }
  if (suit === 'pentacles' && rank === 2) {
    return (
      <path
        d="M58 148 C58 108 142 188 142 148 C142 108 58 188 58 148 Z"
        fill="none"
        stroke={p.accent}
        strokeWidth="4"
        opacity="0.7"
      />
    );
  }
  if (suit === 'wands' && rank === 1) {
    return (
      <g opacity="0.4">
        <circle cx="100" cy="148" r="54" fill={p.gold} />
        <path d="M40 218 Q100 184 160 218 L160 246 L40 246 Z" fill={p.foliage} />
      </g>
    );
  }
  if (suit === 'cups' && rank === 1) {
    return (
      <g opacity="0.65">
        <circle cx="100" cy="142" r="46" fill={p.water} opacity="0.28" />
        <path d="M90 120 Q72 162 66 208 M96 122 Q86 168 84 214 M104 122 Q114 168 116 214 M110 120 Q128 162 134 208" fill="none" stroke={p.water} strokeWidth="2.2" />
      </g>
    );
  }
  if (suit === 'swords' && rank === 1) {
    return (
      <g>
        <path d="M84 94 L90 78 L100 88 L110 78 L116 94 Z" fill={p.gold} stroke={p.ink} strokeWidth="1.2" />
        <path d="M80 90 Q60 100 56 124 M120 90 Q140 100 144 124" fill="none" stroke={p.foliage} strokeWidth="3" strokeLinecap="round" />
      </g>
    );
  }
  if (suit === 'pentacles' && rank === 1) {
    return (
      <g opacity="0.7">
        <path d="M44 214 L44 120 Q100 72 156 120 L156 214" fill="none" stroke={p.foliage} strokeWidth="8" strokeLinecap="round" />
        <circle cx="52" cy="134" r="5" fill="#fffaf0" />
        <circle cx="148" cy="134" r="5" fill="#fffaf0" />
        <circle cx="100" cy="96" r="5.5" fill="#fffaf0" />
      </g>
    );
  }
  if (suit === 'wands' && rank === 4) {
    return (
      <path d="M56 108 Q100 132 144 108" fill="none" stroke={p.foliage} strokeWidth="5" opacity="0.7" />
    );
  }
  if (suit === 'swords' && rank === 10) {
    return (
      <path d="M24 196 Q100 176 176 196 L176 250 L24 250 Z" fill={p.accent} opacity="0.45" />
    );
  }
  if (suit === 'cups' && rank === 2) {
    return (
      <g opacity="0.7">
        <line x1="100" y1="92" x2="100" y2="140" stroke={p.gold} strokeWidth="2.4" />
        <circle cx="100" cy="92" r="9" fill={p.primary} stroke={p.gold} strokeWidth="1.2" />
      </g>
    );
  }
  return null;
};

/* ==================== Court Cards (Page / Knight / Queen / King) ==================== */
const CourtCardArtwork: React.FC<{
  suit: TarotSuit;
  rank: number;
  p: TarotPalette;
}> = ({ suit, rank, p }) => {
  const stroke = p.dark ? '#f5de98' : p.ink;
  const suitColor =
    suit === 'wands'
      ? p.primary
      : suit === 'cups'
      ? p.water
      : suit === 'swords'
      ? p.secondary
      : p.foliage;

  return (
    <g>
      {/* Regal framed arch behind figure */}
      <path
        d="M38 242 L38 118 Q100 66 162 118 L162 242 Z"
        fill={suitColor}
        opacity={p.dark ? 0.24 : 0.16}
        stroke={p.gold}
        strokeWidth="1.4"
      />
      {/* Knight adds galloping horse base */}
      {rank === 12 ? (
        <g>
          <path
            d="M46 218 C54 188 76 176 102 174 C118 172 132 152 142 138 C149 136 156 146 150 156 C142 162 138 172 136 184 L152 204 L144 214 L126 196 L84 198 L68 228 L56 222 Z"
            fill={p.dark ? '#b6895b' : '#855834'}
            stroke={stroke}
            strokeWidth="1.8"
          />
          <circle cx="96" cy="134" r="14" fill={p.skin} stroke={stroke} strokeWidth="1.5" />
          {/* Visored knight helm with plume */}
          <path d="M81 132 C82 112 110 112 111 132 L106 136 L86 136 Z" fill="#9ea8b8" stroke={stroke} strokeWidth="1.4" />
          <path d="M96 114 Q118 96 128 112 Q112 112 100 120 Z" fill={p.primary} />
          <path d="M82 150 L114 150 L118 182 L78 182 Z" fill={suitColor} stroke={stroke} strokeWidth="1.5" />
          <SuitIcon suit={suit} p={p} x={136} y={142} scale={0.78} rotate={18} />
        </g>
      ) : (
        <g>
          {/* Seated / standing shoulders & mantle */}
          <path
            d={
              rank === 11
                ? 'M68 232 L76 164 L124 164 L132 232 Z'
                : 'M52 234 C56 184 74 162 100 162 C126 162 144 184 148 234 Z'
            }
            fill={suitColor}
            stroke={stroke}
            strokeWidth="1.8"
          />
          {/* Inner tunic stripe */}
          <polygon points="88,162 100,208 112,162" fill={p.gold} opacity="0.88" />
          {/* Throne back hints for Queen/King */}
          {(rank === 13 || rank === 14) && (
            <g stroke={p.gold} strokeWidth="2.2" fill="none">
              <line x1="56" y1="126" x2="56" y2="232" />
              <line x1="144" y1="126" x2="144" y2="232" />
              <circle cx="56" cy="122" r="5" fill={p.gold} />
              <circle cx="144" cy="122" r="5" fill={p.gold} />
            </g>
          )}
          {/* Head */}
          <ellipse cx="100" cy="134" rx="19" ry="22" fill={p.skin} stroke={stroke} strokeWidth="1.6" />
          {/* Rank headgear */}
          {rank === 11 && (
            /* Page feathered beret */
            <g>
              <path d="M76 126 C78 106 124 106 126 126 Z" fill={suitColor} stroke={stroke} strokeWidth="1.5" />
              <path d="M114 114 Q138 92 144 106 Q126 112 118 122 Z" fill={p.gold} stroke={stroke} strokeWidth="1" />
            </g>
          )}
          {rank === 13 && (
            /* Queen ornate floral diadem */
            <path d="M78 120 L84 96 L94 110 L100 88 L106 110 L116 96 L122 120 Z" fill={p.gold} stroke={stroke} strokeWidth="1.4" />
          )}
          {rank === 14 && (
            /* King sovereign imperial crown */
            <g>
              <path d="M76 120 L78 92 L90 106 L100 82 L110 106 L122 92 L124 120 Z" fill={p.gold} stroke={stroke} strokeWidth="1.6" />
              <circle cx="100" cy="82" r="4" fill={p.primary} />
            </g>
          )}
          {/* Calm stylized features */}
          <circle cx="93" cy="133" r="2" fill={p.ink} />
          <circle cx="107" cy="133" r="2" fill={p.ink} />
          <path d="M95 144 Q100 147 105 144" fill="none" stroke={p.ink} strokeWidth="1.5" strokeLinecap="round" />
          {/* Prominent held suit relic */}
          <SuitIcon suit={suit} p={p} x={100} y={202} scale={rank === 11 ? 0.92 : 1.02} />
        </g>
      )}
    </g>
  );
};

/* ==================== All 22 Unique Major Arcana Scenes ==================== */
const MajorArcanaArtwork: React.FC<{ cardId: number; p: TarotPalette }> = ({ cardId, p }) => {
  const stroke = p.dark ? '#f3dfa6' : p.ink;

  switch (cardId) {
    case 0: // The Fool 愚者
      return (
        <g>
          <circle cx="146" cy="82" r="20" fill={p.gold} />
          {[0, 45, 90, 135, 180, 225, 270, 315].map((d) => (
            <line key={d} x1="146" y1="54" x2="146" y2="60" stroke={p.gold} strokeWidth="2.4" transform={`rotate(${d} 146 82)`} />
          ))}
          <polygon points="24,186 72,116 118,186" fill="#eef2f6" opacity="0.72" />
          <polygon points="84,188 128,128 176,188" fill="#cbd5e1" opacity="0.58" />
          {/* Cliff ledge */}
          <polygon points="24,196 122,196 112,256 24,256" fill={p.ground} stroke={stroke} strokeWidth="1.6" />
          {/* Traveler stepping joyfully */}
          <circle cx="96" cy="118" r="9.5" fill={p.skin} stroke={stroke} strokeWidth="1.4" />
          <path d="M84 148 L108 134 L112 178 L80 182 Z" fill={p.primary} stroke={stroke} strokeWidth="1.4" />
          <path d="M86 180 L78 202 M102 176 L114 196" stroke={stroke} strokeWidth="5" strokeLinecap="round" />
          <line x1="66" y1="104" x2="108" y2="152" stroke="#5b3a22" strokeWidth="3.5" strokeLinecap="round" />
          <circle cx="66" cy="114" r="9" fill={p.primary} stroke={stroke} strokeWidth="1.2" />
          {/* White rose in outstretched hand */}
          <circle cx="122" cy="128" r="5" fill="#fffaf0" stroke={p.foliage} strokeWidth="1.4" />
          {/* Leaping white dog */}
          <path d="M126 196 C130 180 146 180 150 192 L144 198 L138 192 L132 204 Z" fill="#fffdf6" stroke={stroke} strokeWidth="1.3" />
        </g>
      );

    case 1: // The Magician 魔术师
      return (
        <g>
          {/* Overhead Infinity lemniscate */}
          <path d="M78 78 C78 66 96 66 100 78 C104 90 122 90 122 78 C122 66 104 66 100 78 C96 90 78 90 78 78 Z" fill="none" stroke={p.gold} strokeWidth="2.8" />
          {/* Roses & lilies top arch */}
          <circle cx="48" cy="74" r="6" fill={p.primary} />
          <circle cx="152" cy="74" r="6" fill="#fffaf0" />
          <circle cx="72" cy="64" r="5" fill="#fffaf0" />
          <circle cx="128" cy="64" r="5" fill={p.primary} />
          {/* Figure pointing sky & earth */}
          <circle cx="100" cy="112" r="11" fill={p.skin} stroke={stroke} strokeWidth="1.4" />
          <path d="M84 126 L116 126 L124 188 L76 188 Z" fill={p.primary} stroke={stroke} strokeWidth="1.5" />
          <line x1="84" y1="134" x2="62" y2="96" stroke={p.skin} strokeWidth="5" strokeLinecap="round" />
          <line x1="62" y1="98" x2="62" y2="68" stroke="#fffaf0" strokeWidth="3.5" strokeLinecap="round" />
          <line x1="116" y1="134" x2="136" y2="174" stroke={p.skin} strokeWidth="5" strokeLinecap="round" />
          {/* Altar table with 4 suits */}
          <rect x="44" y="186" width="112" height="50" fill={p.ground} stroke={stroke} strokeWidth="1.6" />
          <line x1="38" y1="186" x2="162" y2="186" stroke={p.gold} strokeWidth="4" />
          <SuitIcon suit="wands" p={p} x={60} y={178} scale={0.45} rotate={90} />
          <SuitIcon suit="cups" p={p} x={88} y={175} scale={0.5} />
          <SuitIcon suit="swords" p={p} x={116} y={176} scale={0.45} rotate={-90} />
          <SuitIcon suit="pentacles" p={p} x={142} y={176} scale={0.5} />
        </g>
      );

    case 2: // The High Priestess 女祭司
      return (
        <g>
          {/* Twin pillars B and J */}
          <rect x="34" y="72" width="24" height="170" fill="#232026" stroke={p.gold} strokeWidth="1.4" />
          <rect x="142" y="72" width="24" height="170" fill="#f5efe2" stroke={stroke} strokeWidth="1.4" />
          <text x="46" y="100" textAnchor="middle" fontSize="14" fontWeight="700" fill="#f5efe2">B</text>
          <text x="154" y="100" textAnchor="middle" fontSize="14" fontWeight="700" fill="#232026">J</text>
          {/* Veil between pillars */}
          <rect x="58" y="88" width="84" height="114" fill={p.secondary} opacity="0.28" />
          <circle cx="76" cy="112" r="5" fill={p.primary} />
          <circle cx="124" cy="112" r="5" fill={p.primary} />
          <circle cx="100" cy="98" r="5" fill={p.primary} />
          {/* Crowned priestess with horned lunar tiara */}
          <path d="M84 102 C88 112 112 112 116 102" fill="none" stroke={p.gold} strokeWidth="3.2" />
          <circle cx="100" cy="100" r="6" fill={p.gold} />
          <circle cx="100" cy="122" r="10.5" fill={p.skin} stroke={stroke} strokeWidth="1.4" />
          <path d="M74 230 L84 136 L116 136 L126 230 Z" fill={p.secondary} stroke={stroke} strokeWidth="1.5" />
          {/* Solar cross & TORA scroll */}
          <path d="M100 144 L100 166 M90 154 L110 154" stroke="#fffaf0" strokeWidth="3" />
          <rect x="88" y="176" width="24" height="12" rx="3" fill="#f5ebd6" stroke={stroke} strokeWidth="1" />
          {/* Crescent moon at feet */}
          <path d="M84 226 A18 18 0 0 0 116 226 A16 11 0 0 1 84 226 Z" fill={p.gold} stroke={stroke} strokeWidth="1.2" />
        </g>
      );

    case 3: // The Empress 皇后
      return (
        <g>
          {/* Lush wheat field */}
          <path d="M24 202 Q100 184 176 202 L176 254 L24 254 Z" fill={p.accent} opacity="0.65" />
          {/* Winding forest river */}
          <path d="M108 168 Q132 184 118 206 Q102 224 138 250" fill="none" stroke={p.water} strokeWidth="12" opacity="0.78" />
          {/* Cypress silhouettes */}
          <ellipse cx="44" cy="148" rx="10" ry="38" fill={p.foliage} />
          <ellipse cx="156" cy="148" rx="10" ry="38" fill={p.foliage} />
          {/* Diadem & Empress */}
          <path d="M82 104 Q100 84 118 104" fill="none" stroke={p.gold} strokeWidth="2.5" strokeDasharray="3 4" />
          <circle cx="100" cy="118" r="11" fill={p.skin} stroke={stroke} strokeWidth="1.4" />
          <path d="M68 220 C72 152 84 136 100 136 C116 136 128 152 132 220 Z" fill="#f5efe2" stroke={stroke} strokeWidth="1.5" />
          {/* Venus heart-shield */}
          <path d="M126 210 C110 198 108 184 118 178 C124 175 126 182 126 182 C126 182 128 175 134 178 C144 184 142 198 126 210 Z" fill={p.gold} stroke={stroke} strokeWidth="1.4" />
          <text x="126" y="198" textAnchor="middle" fontSize="13" fontWeight="700" fill={p.ink}>♀</text>
          {/* Scepter */}
          <line x1="78" y1="184" x2="72" y2="112" stroke={p.gold} strokeWidth="3.5" />
          <circle cx="72" cy="108" r="6" fill={p.gold} />
        </g>
      );

    case 4: // The Emperor 皇帝
      return (
        <g>
          {/* Craggy crimson peaks */}
          <polygon points="24,186 58,108 100,186" fill={p.primary} opacity="0.52" />
          <polygon points="94,186 142,102 176,186" fill={p.primary} opacity="0.62" />
          {/* Massive stone throne */}
          <rect x="52" y="96" width="96" height="142" rx="4" fill="#9a958c" stroke={stroke} strokeWidth="2" />
          <circle cx="58" cy="106" r="10" fill={p.gold} stroke={stroke} strokeWidth="1.3" />
          <circle cx="142" cy="106" r="10" fill={p.gold} stroke={stroke} strokeWidth="1.3" />
          {/* Crowned armored monarch */}
          <path d="M84 106 L88 84 L100 94 L112 84 L116 106 Z" fill={p.gold} stroke={stroke} strokeWidth="1.4" />
          <circle cx="100" cy="120" r="11" fill={p.skin} stroke={stroke} strokeWidth="1.4" />
          <path d="M72 224 L76 138 L124 138 L128 224 Z" fill={p.primary} stroke={stroke} strokeWidth="1.6" />
          {/* Ankh scepter & golden orb */}
          <circle cx="68" cy="136" r="6" fill="none" stroke={p.gold} strokeWidth="3" />
          <path d="M68 142 L68 172 M60 150 L76 150" stroke={p.gold} strokeWidth="3" />
          <circle cx="132" cy="162" r="9" fill={p.gold} stroke={stroke} strokeWidth="1.3" />
        </g>
      );

    case 5: // The Hierophant 教皇
      return (
        <g>
          <rect x="34" y="68" width="20" height="176" fill="#9e968a" stroke={stroke} strokeWidth="1.4" />
          <rect x="146" y="68" width="20" height="176" fill="#9e968a" stroke={stroke} strokeWidth="1.4" />
          {/* Triple crown & triple cross */}
          <path d="M86 108 L86 78 L114 78 L114 108 Z" fill={p.gold} stroke={stroke} strokeWidth="1.4" />
          <line x1="84" y1="88" x2="116" y2="88" stroke={stroke} strokeWidth="1.5" />
          <line x1="84" y1="98" x2="116" y2="98" stroke={stroke} strokeWidth="1.5" />
          <circle cx="100" cy="120" r="10.5" fill={p.skin} stroke={stroke} strokeWidth="1.4" />
          <path d="M72 204 L78 134 L122 134 L128 204 Z" fill={p.primary} stroke={stroke} strokeWidth="1.5" />
          {/* Triple papal staff */}
          <path d="M68 92 L68 198 M58 102 L78 102 M56 116 L80 116 M60 130 L76 130" stroke={p.gold} strokeWidth="3" strokeLinecap="round" />
          {/* Crossed golden keys */}
          <g transform="translate(100 226)">
            <line x1="-18" y1="-12" x2="18" y2="12" stroke={p.gold} strokeWidth="3.5" />
            <line x1="18" y1="-12" x2="-18" y2="12" stroke={p.gold} strokeWidth="3.5" />
            <circle cx="-18" cy="-12" r="4" fill={p.gold} />
            <circle cx="18" cy="-12" r="4" fill={p.gold} />
          </g>
          {/* Two acolytes */}
          <circle cx="56" cy="222" r="8" fill={p.skin} stroke={stroke} strokeWidth="1.2" />
          <circle cx="144" cy="222" r="8" fill={p.skin} stroke={stroke} strokeWidth="1.2" />
        </g>
      );

    case 6: // The Lovers 恋人
      return (
        <g>
          {/* Radiant sun & angel wings */}
          <circle cx="100" cy="84" r="18" fill={p.gold} />
          <path d="M100 96 C62 84 40 96 34 126 C58 122 76 122 100 112 C124 122 142 122 166 126 C160 96 138 84 100 96 Z" fill={p.primary} opacity="0.82" stroke={stroke} strokeWidth="1.3" />
          <circle cx="100" cy="100" r="8" fill={p.skin} />
          {/* Distant mountain peak */}
          <polygon points="80,224 100,148 120,224" fill={p.secondary} opacity="0.55" />
          {/* Twin trees */}
          <rect x="44" y="168" width="10" height="72" fill="#6b4324" />
          <circle cx="49" cy="158" r="18" fill={p.foliage} />
          <circle cx="42" cy="152" r="3" fill={p.primary} />
          <circle cx="56" cy="160" r="3" fill={p.primary} />
          <rect x="146" y="168" width="10" height="72" fill="#6b4324" />
          <circle cx="151" cy="158" r="18" fill={p.accent} opacity="0.85" />
          {/* Couple standing */}
          <circle cx="72" cy="180" r="8.5" fill={p.skin} stroke={stroke} strokeWidth="1.2" />
          <path d="M64 190 L80 190 L82 238 L62 238 Z" fill={p.water} opacity="0.85" />
          <circle cx="128" cy="180" r="8.5" fill={p.skin} stroke={stroke} strokeWidth="1.2" />
          <path d="M120 190 L136 190 L138 238 L118 238 Z" fill={p.primary} opacity="0.85" />
          <path d="M88 212 C94 202 100 208 100 208 C100 208 106 202 112 212 C112 222 100 228 100 228 C100 228 88 222 88 212 Z" fill={p.primary} />
        </g>
      );

    case 7: // The Chariot 战车
      return (
        <g>
          {/* Starry canopy */}
          <path d="M48 76 L152 76 L152 108 L48 108 Z" fill={p.secondary} stroke={p.gold} strokeWidth="1.5" />
          <circle cx="68" cy="90" r="2.2" fill={p.gold} />
          <circle cx="100" cy="86" r="2.6" fill={p.gold} />
          <circle cx="132" cy="90" r="2.2" fill={p.gold} />
          <line x1="56" y1="108" x2="56" y2="160" stroke={p.gold} strokeWidth="2.5" />
          <line x1="144" y1="108" x2="144" y2="160" stroke={p.gold} strokeWidth="2.5" />
          {/* Crowned Charioteer */}
          <polygon points="88,120 100,104 112,120" fill={p.gold} />
          <circle cx="100" cy="128" r="10" fill={p.skin} stroke={stroke} strokeWidth="1.3" />
          <rect x="80" y="140" width="40" height="32" fill="#9ea8b8" stroke={stroke} strokeWidth="1.4" />
          {/* Stone Chariot Box with Winged Solar Disk */}
          <rect x="52" y="164" width="96" height="44" fill={p.ground} stroke={stroke} strokeWidth="1.8" />
          <path d="M74 186 Q100 176 126 186" fill="none" stroke={p.gold} strokeWidth="4" />
          <circle cx="100" cy="186" r="8" fill={p.gold} />
          {/* Opposing Dark & Light Sphinxes */}
          <path d="M36 244 L44 216 L90 216 L94 244 Z" fill="#232229" stroke={stroke} strokeWidth="1.4" />
          <path d="M106 244 L110 216 L156 216 L164 244 Z" fill="#f7f2e4" stroke={stroke} strokeWidth="1.4" />
        </g>
      );

    case 8: // Strength 力量
      return (
        <g>
          {/* Rolling hills */}
          <path d="M24 202 Q100 178 176 202 L176 254 L24 254 Z" fill={p.foliage} opacity="0.58" />
          {/* Infinity halo */}
          <path d="M78 88 C78 78 96 78 100 88 C104 98 122 98 122 88 C122 78 104 78 100 88 C96 98 78 98 78 88 Z" fill="none" stroke={p.gold} strokeWidth="2.6" />
          {/* Woman gently calming golden lion */}
          <circle cx="96" cy="122" r="10.5" fill={p.skin} stroke={stroke} strokeWidth="1.4" />
          <path d="M68 228 C72 162 82 138 96 138 C110 138 118 162 122 228 Z" fill="#fcfaf2" stroke={stroke} strokeWidth="1.5" />
          {/* Lion body & mane */}
          <ellipse cx="118" cy="202" rx="34" ry="22" fill={p.accent} stroke={stroke} strokeWidth="1.6" />
          <circle cx="138" cy="182" r="22" fill="#b87624" stroke={stroke} strokeWidth="1.5" />
          <circle cx="136" cy="182" r="14" fill={p.accent} />
          <path d="M104 164 L126 176" stroke={p.skin} strokeWidth="5.5" strokeLinecap="round" />
          <path d="M108 178 L128 190" stroke={p.skin} strokeWidth="5.5" strokeLinecap="round" />
        </g>
      );

    case 9: // The Hermit 隐士
      return (
        <g>
          {/* Snowy summit */}
          <polygon points="24,252 100,192 176,252" fill="#cbd5e1" stroke={stroke} strokeWidth="1.6" />
          {/* Cloaked sage */}
          <path d="M74 218 C78 148 84 96 104 92 C122 92 124 148 128 218 Z" fill="#6b7280" stroke={stroke} strokeWidth="1.6" />
          <circle cx="102" cy="112" r="10" fill={p.skin} stroke={stroke} strokeWidth="1.2" />
          {/* Long wooden staff */}
          <line x1="74" y1="106" x2="62" y2="232" stroke={p.gold} strokeWidth="3.5" strokeLinecap="round" />
          {/* Glowing 6-pointed star lantern */}
          <circle cx="136" cy="108" r="26" fill={p.gold} opacity="0.24" />
          <rect x="124" y="94" width="24" height="30" rx="3" fill="none" stroke={p.gold} strokeWidth="2.2" />
          <polygon points="136,98 144,114 128,114" fill={p.gold} />
          <polygon points="136,118 144,102 128,102" fill={p.gold} />
        </g>
      );

    case 10: // Wheel of Fortune 命运之轮
      return (
        <g>
          {/* Four corner clouds */}
          <circle cx="44" cy="84" r="16" fill={p.accent} opacity="0.35" />
          <circle cx="156" cy="84" r="16" fill={p.accent} opacity="0.35" />
          <circle cx="44" cy="224" r="16" fill={p.accent} opacity="0.35" />
          <circle cx="156" cy="224" r="16" fill={p.accent} opacity="0.35" />
          {/* Great Wheel */}
          <g transform="translate(100 156)">
            <circle cx="0" cy="0" r="52" fill={p.dark ? '#1d2747' : '#f2dfc0'} stroke={p.gold} strokeWidth="5" />
            <circle cx="0" cy="0" r="36" fill="none" stroke={stroke} strokeWidth="2.5" />
            <circle cx="0" cy="0" r="14" fill={p.primary} stroke={p.gold} strokeWidth="2" />
            {[0, 45, 90, 135, 180, 225, 270, 315].map((d) => (
              <line key={d} x1="0" y1="14" x2="0" y2="52" stroke={p.gold} strokeWidth="2" transform={`rotate(${d})`} />
            ))}
          </g>
          {/* Sphinx silhouette atop */}
          <path d="M84 104 L90 86 L112 86 L118 104 Z" fill={p.secondary} stroke={stroke} strokeWidth="1.4" />
          {/* Ascending/descending emblems */}
          <path d="M36 164 Q36 128 50 120" fill="none" stroke={p.foliage} strokeWidth="5" strokeLinecap="round" />
          <path d="M164 148 Q164 184 150 192" fill="none" stroke={p.primary} strokeWidth="5" strokeLinecap="round" />
        </g>
      );

    case 11: // Justice 正义
      return (
        <g>
          <rect x="34" y="70" width="18" height="176" fill="#9a948c" stroke={stroke} strokeWidth="1.4" />
          <rect x="148" y="70" width="18" height="176" fill="#9a948c" stroke={stroke} strokeWidth="1.4" />
          <rect x="52" y="76" width="96" height="132" fill="#5b3a82" opacity="0.58" />
          {/* Crowned figure */}
          <path d="M84 106 L90 88 L100 96 L110 88 L116 106 Z" fill={p.gold} stroke={stroke} strokeWidth="1.4" />
          <circle cx="100" cy="120" r="10.5" fill={p.skin} stroke={stroke} strokeWidth="1.4" />
          <path d="M74 236 L78 136 L122 136 L126 236 Z" fill={p.primary} stroke={stroke} strokeWidth="1.6" />
          {/* Upright sword left */}
          <polygon points="62,78 66,142 58,142" fill="#dbe3ee" stroke={stroke} strokeWidth="1.2" />
          <line x1="52" y1="142" x2="72" y2="142" stroke={p.gold} strokeWidth="3.2" />
          {/* Balanced brass scales right */}
          <line x1="126" y1="138" x2="160" y2="138" stroke={p.gold} strokeWidth="2.8" />
          <line x1="143" y1="122" x2="143" y2="178" stroke={p.gold} strokeWidth="2.4" />
          <path d="M118 164 L134 164 L126 138 Z" fill="none" stroke={p.gold} strokeWidth="1.5" />
          <path d="M152 164 L168 164 L160 138 Z" fill="none" stroke={p.gold} strokeWidth="1.5" />
          <ellipse cx="126" cy="166" rx="10" ry="3.5" fill={p.gold} />
          <ellipse cx="160" cy="166" rx="10" ry="3.5" fill={p.gold} />
        </g>
      );

    case 12: // The Hanged Man 倒吊人
      return (
        <g>
          {/* Living T-cross tree */}
          <rect x="44" y="78" width="112" height="12" rx="3" fill="#704523" stroke={stroke} strokeWidth="1.4" />
          <circle cx="52" cy="76" r="8" fill={p.foliage} />
          <circle cx="148" cy="76" r="8" fill={p.foliage} />
          <rect x="52" y="90" width="12" height="154" fill="#704523" stroke={stroke} strokeWidth="1.4" />
          <rect x="136" y="90" width="12" height="154" fill="#704523" stroke={stroke} strokeWidth="1.4" />
          {/* Inverted figure with figure-4 leg & golden halo */}
          <line x1="100" y1="90" x2="100" y2="128" stroke={p.gold} strokeWidth="2.4" />
          <path d="M100 128 L122 146 L100 162" fill="none" stroke={p.primary} strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M88 152 L112 152 L108 194 L92 194 Z" fill={p.secondary} stroke={stroke} strokeWidth="1.4" />
          <circle cx="100" cy="208" r="22" fill={p.gold} opacity="0.32" />
          <circle cx="100" cy="208" r="10.5" fill={p.skin} stroke={stroke} strokeWidth="1.4" />
        </g>
      );

    case 13: // Death 死神
      return (
        <g>
          {/* Rising sun between twin distant towers */}
          <circle cx="100" cy="158" r="16" fill={p.gold} />
          <rect x="64" y="138" width="18" height="44" fill="#7d786f" stroke={stroke} strokeWidth="1.2" />
          <rect x="118" y="138" width="18" height="44" fill="#7d786f" stroke={stroke} strokeWidth="1.2" />
          {/* River & pale horizon */}
          <path d="M24 182 L176 182 L176 254 L24 254 Z" fill={p.water} opacity="0.45" />
          {/* Mystic black banner with 5-petal white rose */}
          <line x1="94" y1="84" x2="94" y2="210" stroke={stroke} strokeWidth="3.2" />
          <rect x="94" y="84" width="66" height="44" fill="#18171c" stroke={p.gold} strokeWidth="1.4" />
          <g transform="translate(127 106)">
            {[0, 72, 144, 216, 288].map((d) => (
              <circle key={d} cx="0" cy="-7" r="5" fill="#fffaf0" transform={`rotate(${d})`} />
            ))}
            <circle cx="0" cy="0" r="4" fill={p.gold} />
          </g>
          {/* Armored rider silhouette */}
          <path d="M52 178 C64 166 86 168 100 182 L106 236 L48 236 Z" fill="#23232a" stroke={stroke} strokeWidth="1.5" />
          <circle cx="78" cy="158" r="11" fill="#e8e2d6" stroke={stroke} strokeWidth="1.4" />
        </g>
      );

    case 14: // Temperance 节制
      return (
        <g>
          <path d="M24 202 Q100 188 176 202 L176 254 L24 254 Z" fill={p.water} opacity="0.58" />
          <circle cx="150" cy="86" r="14" fill={p.gold} opacity="0.9" />
          {/* Great angel wings */}
          <path d="M100 124 C60 88 32 104 34 152 C58 148 80 144 100 134 C120 144 142 148 166 152 C168 104 140 88 100 124 Z" fill={p.primary} opacity="0.8" stroke={stroke} strokeWidth="1.3" />
          <circle cx="100" cy="112" r="10" fill={p.skin} stroke={stroke} strokeWidth="1.3" />
          <path d="M84 128 L116 128 L122 222 L78 222 Z" fill="#faf6ee" stroke={stroke} strokeWidth="1.4" />
          {/* Two golden chalices pouring luminous diagonal stream */}
          <rect x="64" y="146" width="14" height="18" rx="3" fill={p.gold} stroke={stroke} strokeWidth="1.2" transform="rotate(24 71 155)" />
          <rect x="122" y="168" width="14" height="18" rx="3" fill={p.gold} stroke={stroke} strokeWidth="1.2" transform="rotate(-18 129 177)" />
          <path d="M78 156 Q104 154 126 172" fill="none" stroke="#8fd3ff" strokeWidth="4.2" strokeLinecap="round" />
        </g>
      );

    case 15: // The Devil 恶魔
      return (
        <g>
          {/* Dark cavern aura */}
          <rect x="24" y="64" width="152" height="190" fill="#1b1621" opacity="0.86" />
          {/* Inverted pentagram overhead */}
          <polygon points="100,104 91,78 114,94 86,94 109,78" fill="none" stroke="#e06377" strokeWidth="2.2" />
          {/* Winged horned figure silhouette */}
          <path d="M100 138 C64 114 36 128 38 170 C62 162 82 158 100 152 C118 158 138 162 162 170 C164 128 136 114 100 138 Z" fill="#3a2f45" stroke="#b89852" strokeWidth="1.4" />
          <path d="M84 124 L76 102 L94 118 Z M116 124 L124 102 L106 118 Z" fill="#c9a15d" />
          <ellipse cx="100" cy="144" rx="14" ry="18" fill="#524361" stroke="#e0c37f" strokeWidth="1.4" />
          {/* Plinth & twin hanging chains */}
          <rect x="64" y="182" width="72" height="58" fill="#302938" stroke="#c9a15d" strokeWidth="1.6" />
          <circle cx="100" cy="196" r="8" fill="none" stroke="#e5b95c" strokeWidth="2.4" />
          <line x1="94" y1="202" x2="64" y2="236" stroke="#c9a15d" strokeWidth="2.2" strokeDasharray="5 3" />
          <line x1="106" y1="202" x2="136" y2="236" stroke="#c9a15d" strokeWidth="2.2" strokeDasharray="5 3" />
        </g>
      );

    case 16: // The Tower 高塔
      return (
        <g>
          {/* Storm sky */}
          <rect x="24" y="64" width="152" height="190" fill="#171926" opacity="0.88" />
          {/* Stone tower on crag */}
          <path d="M24 254 L66 216 L134 216 L176 254 Z" fill="#3d3936" />
          <rect x="74" y="114" width="52" height="114" fill="#7c756c" stroke="#181512" strokeWidth="2" />
          {/* Blazing windows */}
          <rect x="86" y="142" width="11" height="16" rx="2" fill="#f97316" />
          <rect x="106" y="168" width="11" height="16" rx="2" fill="#facc15" />
          {/* Jagged golden lightning striking crown */}
          <polygon points="34,74 78,108 66,114 98,136 80,104 92,98" fill="#fde047" />
          {/* Blown-off golden crown */}
          <g transform="translate(128 84) rotate(28)">
            <path d="M-20 12 L-16 -8 L-6 2 L0 -12 L6 2 L16 -8 L20 12 Z" fill={p.gold} stroke="#181512" strokeWidth="1.4" />
          </g>
          {/* Flame bursts & sparks */}
          <path d="M74 116 Q92 86 106 112 Q118 90 126 116 Z" fill="#ef4444" />
          <circle cx="48" cy="148" r="3" fill="#fde047" />
          <circle cx="154" cy="142" r="3.5" fill="#fde047" />
          <circle cx="42" cy="184" r="2.8" fill="#f97316" />
          <circle cx="158" cy="188" r="2.8" fill="#f97316" />
        </g>
      );

    case 17: // The Star 星星
      return (
        <g>
          <rect x="24" y="64" width="152" height="190" fill="#172852" opacity="0.86" />
          {/* Huge central 8-pt star */}
          <g transform="translate(100 108)">
            <circle cx="0" cy="0" r="30" fill="#f5d78e" opacity="0.22" />
            <polygon points="0,-28 6,-7 26,-10 9,5 20,24 0,10 -20,24 -9,5 -26,-10 -6,-7" fill="#fde68a" />
          </g>
          {/* 7 surrounding stars */}
          {[
            [52, 86], [148, 86], [42, 128], [158, 128], [66, 146], [134, 146], [100, 152],
          ].map(([x, y], i) => (
            <polygon key={i} transform={`translate(${x} ${y}) scale(0.42)`} points="0,-16 4,-4 16,0 4,4 0,16 -4,4 -16,0 -4,-4" fill="#fef3c7" />
          ))}
          {/* Star-maiden & pool */}
          <path d="M24 206 Q100 194 176 206 L176 254 L24 254 Z" fill="#3a7ab0" opacity="0.86" />
          <circle cx="100" cy="182" r="8.5" fill={p.skin} />
          <path d="M90 194 L110 194 L114 218 L86 218 Z" fill="#f5d78e" opacity="0.7" />
          {/* Pouring water streams */}
          <path d="M84 202 Q68 220 62 246 M116 202 Q132 220 138 246" fill="none" stroke="#b6e2fa" strokeWidth="3.5" strokeLinecap="round" />
        </g>
      );

    case 18: // The Moon 月亮
      return (
        <g>
          <rect x="24" y="64" width="152" height="190" fill="#162140" opacity="0.88" />
          {/* Radiant golden-silver full/crescent moon */}
          <circle cx="100" cy="100" r="30" fill="#f5dfa0" stroke="#c99c3c" strokeWidth="1.8" />
          <path d="M108 78 A22 22 0 1 0 108 122 A15 15 0 1 1 108 78 Z" fill="#162140" opacity="0.4" />
          {/* Dew drops */}
          <circle cx="62" cy="130" r="2.2" fill="#f5dfa0" />
          <circle cx="100" cy="144" r="2.2" fill="#f5dfa0" />
          <circle cx="138" cy="130" r="2.2" fill="#f5dfa0" />
          {/* Twin stone towers & winding path */}
          <rect x="34" y="142" width="24" height="58" fill="#6b7280" stroke="#18181f" strokeWidth="1.4" />
          <rect x="142" y="142" width="24" height="58" fill="#6b7280" stroke="#18181f" strokeWidth="1.4" />
          <path d="M24 200 L176 200 L176 254 L24 254 Z" fill="#2d4c73" />
          <path d="M84 254 Q96 220 100 182 Q104 220 116 254 Z" fill="#c9ba8e" opacity="0.7" />
          {/* Wolf & dog silhouettes */}
          <path d="M46 218 L52 198 L62 204 L60 222 Z" fill="#1f2937" />
          <path d="M154 218 L148 198 L138 204 L140 222 Z" fill="#d4a359" />
          {/* Crayfish emerging */}
          <ellipse cx="100" cy="238" rx="10" ry="6" fill="#c2524e" />
        </g>
      );

    case 19: // The Sun 太阳
      return (
        <g>
          {/* Radiant blazing sun */}
          <g transform="translate(100 112)">
            {Array.from({ length: 16 }).map((_, i) => (
              <polygon
                key={i}
                points="-3.5,-34 0,-56 3.5,-34"
                fill={i % 2 === 0 ? '#facc15' : '#f59e0b'}
                transform={`rotate(${i * 22.5})`}
              />
            ))}
            <circle cx="0" cy="0" r="32" fill="#fde047" stroke="#c78a1b" strokeWidth="1.8" />
          </g>
          {/* Low stone wall & sunflowers */}
          <rect x="24" y="182" width="152" height="24" fill="#c4bba8" stroke={stroke} strokeWidth="1.4" />
          {[42, 72, 128, 158].map((cx) => (
            <g key={cx}>
              <circle cx={cx} cy="176" r="10" fill="#eab308" />
              <circle cx={cx} cy="176" r="5" fill="#78350f" />
            </g>
          ))}
          {/* White pony & joyful red banner */}
          <path d="M24 206 L176 206 L176 254 L24 254 Z" fill="#6b9659" opacity="0.7" />
          <ellipse cx="102" cy="218" rx="28" ry="14" fill="#faf8f0" stroke={stroke} strokeWidth="1.5" />
          <circle cx="102" cy="196" r="8" fill={p.skin} />
          <line x1="88" y1="202" x2="72" y2="152" stroke="#5b3a22" strokeWidth="2.5" />
          <path d="M72 152 Q52 146 38 158 Q56 168 76 166 Z" fill={p.primary} />
        </g>
      );

    case 20: // Judgement 审判
      return (
        <g>
          {/* Winged angel in radiant clouds */}
          <path d="M100 100 C60 76 34 88 30 124 C56 120 76 118 100 112 C124 118 144 120 170 124 C166 88 140 76 100 100 Z" fill={p.primary} opacity="0.78" />
          <circle cx="100" cy="96" r="10" fill={p.skin} stroke={stroke} strokeWidth="1.3" />
          {/* Golden trumpet & cross banner */}
          <polygon points="100,112 106,156 94,156" fill={p.gold} stroke={stroke} strokeWidth="1.2" />
          <rect x="82" y="132" width="36" height="24" fill="#faf6ee" stroke={stroke} strokeWidth="1.2" />
          <path d="M100 135 L100 153 M91 144 L109 144" stroke={p.primary} strokeWidth="3.2" />
          {/* Rising joyful silhouettes */}
          <path d="M24 218 L176 218 L176 254 L24 254 Z" fill={p.water} opacity="0.65" />
          {[60, 100, 140].map((cx) => (
            <g key={cx}>
              <circle cx={cx} cy="202" r="7.5" fill={p.skin} stroke={stroke} strokeWidth="1" />
              <path d={`M${cx - 10} 214 L${cx} 226 L${cx + 10} 214`} fill="none" stroke={p.dark ? '#e6e0d0' : '#4b5563'} strokeWidth="4" strokeLinecap="round" />
            </g>
          ))}
        </g>
      );

    case 21: // The World 世界
    default:
      return (
        <g>
          {/* Four corner zodiac emblems */}
          <circle cx="40" cy="80" r="10" fill={p.accent} opacity="0.6" />
          <circle cx="160" cy="80" r="10" fill={p.secondary} opacity="0.6" />
          <circle cx="40" cy="236" r="10" fill={p.primary} opacity="0.6" />
          <circle cx="160" cy="236" r="10" fill={p.foliage} opacity="0.6" />
          {/* Grand oval laurel wreath */}
          <ellipse cx="100" cy="158" rx="54" ry="74" fill="none" stroke={p.foliage} strokeWidth="16" />
          <ellipse cx="100" cy="158" rx="54" ry="74" fill="none" stroke={p.gold} strokeWidth="2" strokeDasharray="8 6" />
          {/* Crimson top & bottom ribbons */}
          <path d="M84 82 Q100 94 116 82 L120 96 L100 88 L80 96 Z" fill={p.primary} />
          <path d="M84 234 Q100 222 116 234 L120 220 L100 228 L80 220 Z" fill={p.primary} />
          {/* Dancing central figure with twin wands */}
          <circle cx="100" cy="120" r="9.5" fill={p.skin} stroke={stroke} strokeWidth="1.3" />
          <path d="M80 156 Q100 132 120 156 Q108 188 86 198" fill="none" stroke={p.secondary} strokeWidth="8" strokeLinecap="round" opacity="0.88" />
          <line x1="94" y1="136" x2="94" y2="188" stroke={p.skin} strokeWidth="8" strokeLinecap="round" />
          <line x1="94" y1="186" x2="86" y2="218" stroke={p.skin} strokeWidth="6" strokeLinecap="round" />
          <line x1="98" y1="182" x2="118" y2="196" stroke={p.skin} strokeWidth="6" strokeLinecap="round" />
          <line x1="74" y1="126" x2="62" y2="170" stroke={p.gold} strokeWidth="3" strokeLinecap="round" />
          <line x1="126" y1="126" x2="138" y2="170" stroke={p.gold} strokeWidth="3" strokeLinecap="round" />
        </g>
      );
  }
};

export const TarotCardFace: React.FC<TarotCardFaceProps> = ({
  cardId,
  styleId,
  reversed = false,
  compact = false,
  className = '',
}) => {
  const uid = useId().replace(/:/g, '');
  const meta = getTarotCardMeta(cardId);
  const p = TAROT_PALETTES[styleId];
  const isMarseille = styleId === 'marseille-1760';
  const isCelestial = styleId === 'celestial-gold';
  const isThoth = styleId === 'thoth-rosy';

  return (
    <svg
      viewBox="0 0 200 320"
      className={`w-full h-full block rounded-[inherit] ${className}`}
      role="img"
      aria-label={`塔罗牌 ${meta.nameZh} ${reversed ? '逆位' : '正位'}`}
    >
      <defs>
        <linearGradient id={`tbg-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={p.artBgTop} />
          <stop offset="100%" stopColor={p.artBgBottom} />
        </linearGradient>
        <linearGradient id={`tgold-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#f5d78e" />
          <stop offset="50%" stopColor="#d9aa52" />
          <stop offset="100%" stopColor="#a87628" />
        </linearGradient>
        <clipPath id={`tart-${uid}`}>
          {isCelestial ? (
            <path d="M22 258 L22 92 Q100 32 178 92 L178 258 Z" />
          ) : isThoth ? (
            <polygon points="32,48 168,48 180,60 180,248 168,260 32,260 20,248 20,60" />
          ) : (
            <rect x="20" y="48" width="160" height="212" rx={isMarseille ? 0 : 2} />
          )}
        </clipPath>
      </defs>

      {/* Card base */}
      <rect width="200" height="320" rx="12" fill={p.outer} />

      {/* Outer rotatable card body for physical upright/reversed flip (native SVG transform for iOS Safari) */}
      <g transform={reversed ? 'rotate(180 100 160)' : undefined}>
        {/* Outer double border */}
        {isThoth ? (
          <>
            <polygon points="20,10 180,10 190,20 190,300 180,310 20,310 10,300 10,20" fill="none" stroke={p.borderOuter} strokeWidth={p.borderWidth} />
            <polygon points="24,15 176,15 185,24 185,296 176,305 24,305 15,296 15,24" fill="none" stroke={p.borderInner} strokeWidth="1" />
          </>
        ) : (
          <>
            <rect
              x="10"
              y="10"
              width="180"
              height="300"
              rx={isMarseille ? 2 : 8}
              fill="none"
              stroke={isCelestial ? `url(#tgold-${uid})` : p.borderOuter}
              strokeWidth={p.borderWidth}
            />
            <rect
              x="15"
              y="15"
              width="170"
              height="290"
              rx={isMarseille ? 0 : 5}
              fill="none"
              stroke={p.borderInner}
              strokeWidth={isMarseille ? 1.4 : 0.9}
              strokeOpacity="0.82"
            />
          </>
        )}

        {/* Celestial corner crescents & 4-pt stars */}
        {isCelestial && (
          <g fill={p.gold} opacity="0.86">
            {[
              [26, 28, 0], [174, 28, 90], [26, 292, -90], [174, 292, 180],
            ].map(([x, y, rot], i) => (
              <g key={i} transform={`translate(${x} ${y}) rotate(${rot})`}>
                <path d="M-2 -7 A6 6 0 1 0 5 4 A4.6 4.6 0 1 1 -2 -7 Z" />
                <polygon
                  transform="translate(4 -3) scale(0.32)"
                  points="0,-14 3.5,-3.5 14,0 3.5,3.5 0,14 -3.5,3.5 -14,0 -3.5,-3.5"
                />
              </g>
            ))}
          </g>
        )}

        {/* Top Roman numeral header */}
        {isCelestial && (
          <circle cx="100" cy="31" r="13" fill="#131e3d" stroke={`url(#tgold-${uid})`} strokeWidth="1.2" />
        )}
        <text
          x="100"
          y={isMarseille ? 36 : 36}
          textAnchor="middle"
          fontSize={meta.roman.length > 3 ? 12 : 16}
          fontWeight="700"
          letterSpacing="1.6"
          fontFamily='Georgia, "Times New Roman", serif'
          fill={p.romanColor}
        >
          {meta.roman}
        </text>

        {/* Central artwork viewport */}
        <g clipPath={`url(#tart-${uid})`}>
          <rect x="20" y="48" width="160" height="212" fill={`url(#tbg-${uid})`} />

          {/* Thoth diagonal prismatic light rays */}
          {isThoth && (
            <g opacity="0.34">
              <polygon points="20,48 92,48 20,178" fill="#5b3a82" />
              <polygon points="108,48 180,48 180,152" fill="#1d7a85" />
              <polygon points="20,210 180,118 180,260 20,260" fill="#a62639" opacity="0.45" />
              <polygon points="62,260 158,48 180,48 100,260" fill="#d48c28" opacity="0.45" />
            </g>
          )}

          {/* Celestial faint orbital rings */}
          {isCelestial && (
            <g fill="none" stroke={p.gold} strokeOpacity="0.24" strokeWidth="0.9" strokeDasharray="3 3">
              <circle cx="100" cy="148" r="68" />
              <circle cx="100" cy="148" r="46" />
            </g>
          )}

          {/* Card illustration */}
          {meta.arcana === 'major' ? (
            <MajorArcanaArtwork cardId={meta.id} p={p} />
          ) : meta.rank <= 10 ? (
            <g>
              {!isMarseille && <MinorPipBackdrop suit={meta.suit} rank={meta.rank} p={p} />}
              {(PIP_POSITIONS[meta.rank] ?? PIP_POSITIONS[1]).map(([px, py], idx) => (
                <SuitIcon
                  key={idx}
                  suit={meta.suit}
                  p={p}
                  x={px}
                  y={py}
                  scale={
                    meta.rank === 1
                      ? 1.55
                      : meta.rank <= 3
                      ? 1.1
                      : meta.rank <= 6
                      ? 0.88
                      : 0.72
                  }
                  rotate={
                    meta.suit === 'wands' && meta.rank === 8
                      ? -28
                      : meta.suit === 'wands' && meta.rank === 5
                      ? (idx % 2 === 0 ? -24 : 24)
                      : 0
                  }
                />
              ))}
            </g>
          ) : (
            <CourtCardArtwork suit={meta.suit} rank={meta.rank} p={p} />
          )}
        </g>

        {/* Crisp artwork viewport outline */}
        {isCelestial ? (
          <path d="M22 258 L22 92 Q100 32 178 92 L178 258 Z" fill="none" stroke={`url(#tgold-${uid})`} strokeWidth="1.4" />
        ) : isThoth ? (
          <polygon points="32,48 168,48 180,60 180,248 168,260 32,260 20,248 20,60" fill="none" stroke={p.gold} strokeWidth="1.5" />
        ) : (
          <rect
            x="20"
            y="48"
            width="160"
            height="212"
            rx={isMarseille ? 0 : 2}
            fill="none"
            stroke={p.borderOuter}
            strokeWidth={isMarseille ? 2.1 : 1.2}
          />
        )}

        {/* Bottom title plaque */}
        <rect
          x="20"
          y="266"
          width="160"
          height="36"
          rx={isMarseille ? 0 : 4}
          fill={p.plaqueBg}
          stroke={isCelestial ? `url(#tgold-${uid})` : p.borderInner}
          strokeWidth={isMarseille ? 1.8 : 1}
        />
        <text
          x="100"
          y={compact ? 290 : 284}
          textAnchor="middle"
          fontSize={compact ? 15.5 : 13.5}
          fontWeight="700"
          letterSpacing="1.6"
          fontFamily='"Songti SC", "PingFang SC", Georgia, serif'
          fill={p.plaqueText}
        >
          {meta.nameZh}
        </text>
        {!compact && (
          <text
            x="100"
            y="296.5"
            textAnchor="middle"
            fontSize="7.4"
            fontWeight="600"
            letterSpacing="1.1"
            fontFamily="Georgia, serif"
            fill={p.subText}
          >
            {isThoth ? `${elementGlyph(meta.element)} ${meta.nameEn.toUpperCase()}` : meta.nameEn.toUpperCase()}
          </text>
        )}
      </g>
    </svg>
  );
};

/* ==================== 4 Authentic 180°-Symmetric Tarot Card Backs ==================== */
export const TarotCardBack: React.FC<TarotCardBackProps> = ({ styleId, className = '' }) => {
  const uid = useId().replace(/:/g, '');

  switch (styleId) {
    /* 1. RWS 1909 — Roses & Lilies (strictly 180° symmetric) */
    case 'rws-1909': {
      const halfMotifs = (
        <g>
          {/* Alternating white roses & lily fleur buds */}
          {[
            [54, 52], [100, 52], [146, 52],
            [77, 88], [123, 88],
            [54, 124], [100, 124], [146, 124],
          ].map(([cx, cy], idx) => (
            <g key={idx} transform={`translate(${cx} ${cy})`}>
              {idx % 2 === 0 ? (
                /* Stylized white rose */
                <g fill="#f4f8fc" stroke="#1f3b64" strokeWidth="1.2">
                  {[0, 72, 144, 216, 288].map((d) => (
                    <circle key={d} cx="0" cy="-6" r="5" transform={`rotate(${d})`} />
                  ))}
                  <circle cx="0" cy="0" r="3.6" fill="#6b93c4" />
                </g>
              ) : (
                /* Stylized lily cross bud */
                <g fill="#e4eef9">
                  <path d="M0 -13 C5 -5 4 2 0 6 C-4 2 -5 -5 0 -13 Z" />
                  <path d="M-12 0 C-5 -4 0 -1 0 6 C-5 4 -9 3 -12 0 Z" />
                  <path d="M12 0 C5 -4 0 -1 0 6 C5 4 9 3 12 0 Z" />
                </g>
              )}
            </g>
          ))}
        </g>
      );

      return (
        <svg viewBox="0 0 200 320" className={`w-full h-full block rounded-[inherit] ${className}`}>
          <rect width="200" height="320" rx="12" fill="#fbf9f2" />
          <rect x="8" y="8" width="184" height="304" rx="8" fill="#1f3b64" />
          <rect x="14" y="14" width="172" height="292" rx="5" fill="none" stroke="#dbeafe" strokeWidth="2" />
          <rect x="20" y="20" width="160" height="280" rx="3" fill="none" stroke="#7aa0d1" strokeWidth="1" />
          {/* Exact 180° rotational lattice */}
          <g stroke="#4f75a8" strokeWidth="1" fill="none">
            <line x1="20" y1="160" x2="180" y2="160" />
            <line x1="100" y1="20" x2="100" y2="300" />
            <rect x="44" y="44" width="112" height="232" transform="rotate(0 100 160)" strokeOpacity="0.4" />
          </g>
          {halfMotifs}
          <g transform="rotate(180 100 160)">{halfMotifs}</g>
          {/* Central 180°-symmetric rosette */}
          <circle cx="100" cy="160" r="18" fill="#162d4d" stroke="#f0f5fc" strokeWidth="2" />
          <polygon points="100,145 106,154 115,160 106,166 100,175 94,166 85,160 94,154" fill="#f0f5fc" />
          <circle cx="100" cy="160" r="4" fill="#1f3b64" />
        </svg>
      );
    }

    /* 2. Celestial Gold — 16-ray Sun/Moon astrolabe (strictly 180° symmetric) */
    case 'celestial-gold':
      return (
        <svg viewBox="0 0 200 320" className={`w-full h-full block rounded-[inherit] ${className}`}>
          <defs>
            <linearGradient id={`cgGold-${uid}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#f8df9b" />
              <stop offset="50%" stopColor="#d4a24a" />
              <stop offset="100%" stopColor="#9c6e22" />
            </linearGradient>
          </defs>
          <rect width="200" height="320" rx="12" fill="#0b1226" />
          <rect x="8" y="8" width="184" height="304" rx="8" fill="none" stroke={`url(#cgGold-${uid})`} strokeWidth="2.4" />
          <rect x="16" y="16" width="168" height="288" rx="5" fill="none" stroke="#b58435" strokeWidth="1" strokeDasharray="4 3" />
          {/* Symmetric orbital rings */}
          <g transform="translate(100 160)" stroke={`url(#cgGold-${uid})`} fill="none">
            <circle cx="0" cy="0" r="76" strokeWidth="0.9" strokeDasharray="2 4" opacity="0.7" />
            <circle cx="0" cy="0" r="56" strokeWidth="1.4" />
            <circle cx="0" cy="0" r="42" strokeWidth="1" strokeOpacity="0.7" />
            {/* 16 alternating straight & wavy rays */}
            {Array.from({ length: 16 }).map((_, i) => (
              <polygon
                key={i}
                points={i % 2 === 0 ? '-2.4,-42 0,-70 2.4,-42' : '-1.8,-42 0,-58 1.8,-42'}
                fill={`url(#cgGold-${uid})`}
                stroke="none"
                transform={`rotate(${i * 22.5})`}
              />
            ))}
            {/* Center astrolabe star */}
            <circle cx="0" cy="0" r="24" fill="#0f1833" stroke={`url(#cgGold-${uid})`} strokeWidth="1.8" />
            <polygon points="0,-19 4.8,-4.8 19,0 4.8,4.8 0,19 -4.8,4.8 -19,0 -4.8,-4.8" fill="#f8df9b" />
            <circle cx="0" cy="0" r="5" fill="#0b1226" />
          </g>
          {/* Mirrored top & bottom crescent emblems */}
          <g fill={`url(#cgGold-${uid})`}>
            <path d="M90 54 A14 14 0 1 0 110 54 A10 10 0 1 1 90 54 Z" />
          </g>
          <g transform="rotate(180 100 160)" fill={`url(#cgGold-${uid})`}>
            <path d="M90 54 A14 14 0 1 0 110 54 A10 10 0 1 1 90 54 Z" />
          </g>
        </svg>
      );

    /* 3. Marseille 1760 — Grimaud classic Paris-blue tarotée diamond lattice */
    case 'marseille-1760':
      return (
        <svg viewBox="0 0 200 320" className={`w-full h-full block rounded-[inherit] ${className}`}>
          <defs>
            <pattern id={`msPat-${uid}`} width="16" height="16" patternUnits="userSpaceOnUse">
              <path d="M8 0 L16 8 L8 16 L0 8 Z" fill="none" stroke="#dbeafe" strokeOpacity="0.44" strokeWidth="0.9" />
              <circle cx="8" cy="8" r="1.8" fill="#f8fafc" fillOpacity="0.6" />
            </pattern>
          </defs>
          <rect width="200" height="320" rx="12" fill="#f9f5eb" />
          <rect x="8" y="8" width="184" height="304" rx="6" fill="#234b7a" />
          <rect x="14" y="14" width="172" height="292" rx="3" fill={`url(#msPat-${uid})`} stroke="#f9f5eb" strokeWidth="2" />
          <rect x="20" y="20" width="160" height="280" fill="none" stroke="#e8b824" strokeWidth="1" />
          {/* Four corner leaf knots (strictly 180° symmetric) */}
          {[
            [32, 32, 1, 1],
            [168, 32, -1, 1],
            [32, 288, 1, -1],
            [168, 288, -1, -1],
          ].map(([x, y, sx, sy], idx) => (
            <g key={idx} transform={`translate(${x} ${y}) scale(${sx} ${sy})`} fill="#f9f5eb" stroke="#e8b824" strokeWidth="0.9">
              <path d="M0 0 C8 0 12 4 12 12 C4 12 0 8 0 0 Z" />
              <circle cx="5" cy="5" r="2.1" fill="#c82824" stroke="none" />
            </g>
          ))}
          {/* Symmetric center diamond rosette */}
          <g transform="translate(100 160)">
            <polygon points="0,-54 38,0 0,54 -38,0" fill="#1b3a5f" stroke="#f9f5eb" strokeWidth="2.4" />
            <polygon points="0,-38 26,0 0,38 -26,0" fill="none" stroke="#e8b824" strokeWidth="1.6" />
            <polygon points="0,-16 16,0 0,16 -16,0" fill="#c82824" stroke="#f9f5eb" strokeWidth="1.4" />
            <circle cx="0" cy="0" r="5" fill="#e8b824" />
          </g>
        </svg>
      );

    /* 4. Thoth Rosy Cross — strictly 180° symmetric Thelemic cross & mystic rose */
    case 'thoth-rosy':
    default:
      return (
        <svg viewBox="0 0 200 320" className={`w-full h-full block rounded-[inherit] ${className}`}>
          <rect width="200" height="320" rx="12" fill="#2c332d" />
          {/* Diagonal geometric rays (180° symmetric) */}
          <polygon points="0,0 100,160 0,320" fill="#1d4d54" opacity="0.55" />
          <polygon points="200,0 100,160 200,320" fill="#1d4d54" opacity="0.55" />
          <polygon points="0,0 200,0 100,160" fill="#5b3a82" opacity="0.48" />
          <polygon points="0,320 200,320 100,160" fill="#5b3a82" opacity="0.48" />
          <rect x="10" y="10" width="180" height="300" rx="6" fill="none" stroke="#d4aa55" strokeWidth="2" />
          <rect x="18" y="18" width="164" height="284" rx="4" fill="none" stroke="#b58d3c" strokeWidth="1" />
          {/* Strictly 180°-symmetric Rosy Cross */}
          <g transform="translate(100 160)">
            {/* Opposing arms colored identically for exact 180° symmetry */}
            <polygon points="-14,-114 14,-114 14,114 -14,114" fill="#a62639" stroke="#e5b95c" strokeWidth="1.8" />
            <polygon points="-70,-14 70,-14 70,14 -70,14" fill="#1d7a85" stroke="#e5b95c" strokeWidth="1.8" />
            {/* Central golden saltire behind rose */}
            <line x1="-42" y1="-42" x2="42" y2="42" stroke="#e5b95c" strokeWidth="5" />
            <line x1="42" y1="-42" x2="-42" y2="42" stroke="#e5b95c" strokeWidth="5" />
            {/* Mystic 22-petal rose layers (12 outer + 10 inner = 22) */}
            <circle cx="0" cy="0" r="32" fill="#231820" stroke="#e5b95c" strokeWidth="2" />
            {Array.from({ length: 12 }).map((_, i) => (
              <ellipse
                key={`o-${i}`}
                cx="0"
                cy="-19"
                rx="5.5"
                ry="11"
                fill={i % 2 === 0 ? '#a62639' : '#c94052'}
                stroke="#f5de98"
                strokeWidth="0.7"
                transform={`rotate(${i * 30})`}
              />
            ))}
            {Array.from({ length: 10 }).map((_, i) => (
              <ellipse
                key={`i-${i}`}
                cx="0"
                cy="-11.5"
                rx="4.2"
                ry="7.5"
                fill={i % 2 === 0 ? '#d9534f' : '#e5b95c'}
                stroke="#5e1620"
                strokeWidth="0.6"
                transform={`rotate(${i * 36 + 18})`}
              />
            ))}
            <circle cx="0" cy="0" r="10" fill="#e5b95c" stroke="#5e1620" strokeWidth="1.4" />
            <circle cx="0" cy="0" r="4.5" fill="#fff3c4" />
          </g>
        </svg>
      );
  }
};
