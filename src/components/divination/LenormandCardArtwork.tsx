import React, { useId } from 'react';
import { getLenormandCardMeta } from '../../data/lenormandDeckMeta';
import type { LenormandStyleId, PlayingCardSuit } from '../../utils/divinationTypes';

export interface LenormandCardFaceProps {
  cardId: number;
  styleId: LenormandStyleId;
  compact?: boolean;
  className?: string;
}

export interface LenormandCardBackProps {
  styleId: LenormandStyleId;
  className?: string;
}

interface LenormandPalette {
  outer: string;
  frameOuter: string;
  frameInner: string;
  artBgTop: string;
  artBgBottom: string;
  bannerBg: string;
  bannerText: string;
  numColor: string;
  subText: string;
  insetBg: string;
  insetBorder: string;
  gold: string;
  red: string;
  ink: string;
  skyTint: string;
  ground: string;
  foliage: string;
  dark: boolean;
}

const LENORMAND_PALETTES: Record<LenormandStyleId, LenormandPalette> = {
  'blue-owl': {
    outer: '#f7f1e3',
    frameOuter: '#1c3f73',
    frameInner: '#2c4c7c',
    artBgTop: '#dce6ef',
    artBgBottom: '#f2ead8',
    bannerBg: '#edf2f7',
    bannerText: '#1c3f73',
    numColor: '#1c3f73',
    subText: '#3f5a80',
    insetBg: '#fffdf7',
    insetBorder: '#2c4c7c',
    gold: '#c7973c',
    red: '#c22b26',
    ink: '#1a2433',
    skyTint: '#c8d9e8',
    ground: '#c7bc98',
    foliage: '#4c7351',
    dark: false,
  },
  'red-owl': {
    outer: '#f9f0e2',
    frameOuter: '#7d1c24',
    frameInner: '#a0333a',
    artBgTop: '#f3e1cc',
    artBgBottom: '#efe4d0',
    bannerBg: '#f4e6d2',
    bannerText: '#7d1c24',
    numColor: '#7d1c24',
    subText: '#924034',
    insetBg: '#fffbf2',
    insetBorder: '#8c2228',
    gold: '#b98830',
    red: '#b91c22',
    ink: '#2d1c19',
    skyTint: '#ead4bc',
    ground: '#c8b38f',
    foliage: '#586e44',
    dark: false,
  },
  'dondorf-1880': {
    outer: '#f2ead9',
    frameOuter: '#5c4d6e',
    frameInner: '#b69148',
    artBgTop: '#e6dfd1',
    artBgBottom: '#d8ceb9',
    bannerBg: '#eae1cf',
    bannerText: '#483d5e',
    numColor: '#5c4d6e',
    subText: '#6f5c43',
    insetBg: '#faf5ea',
    insetBorder: '#8a7243',
    gold: '#b69148',
    red: '#a33a3c',
    ink: '#2f2936',
    skyTint: '#d6d0de',
    ground: '#b9ab8d',
    foliage: '#566d56',
    dark: false,
  },
  'gilded-reverie': {
    outer: '#15141c',
    frameOuter: '#e7c16c',
    frameInner: '#a87a2a',
    artBgTop: '#242942',
    artBgBottom: '#161826',
    bannerBg: '#1c1b26',
    bannerText: '#f3d68b',
    numColor: '#f3d68b',
    subText: '#c8a962',
    insetBg: '#1f1d28',
    insetBorder: '#cfa34e',
    gold: '#e7c16c',
    red: '#d94858',
    ink: '#efe8d6',
    skyTint: '#2f3d63',
    ground: '#2b323b',
    foliage: '#3d7d6a',
    dark: true,
  },
};

function suitGlyph(suit: PlayingCardSuit): { symbol: string; isRed: boolean } {
  switch (suit) {
    case 'hearts':
      return { symbol: '♥', isRed: true };
    case 'diamonds':
      return { symbol: '♦', isRed: true };
    case 'spades':
      return { symbol: '♠', isRed: false };
    case 'clubs':
      return { symbol: '♣', isRed: false };
  }
}

/** Tiny corner miniature playing card inset used on classic Lenormand cards */
const PlayingCardInset: React.FC<{
  suit: PlayingCardSuit;
  rank: string;
  p: LenormandPalette;
}> = ({ suit, rank, p }) => {
  const { symbol, isRed } = suitGlyph(suit);
  const color = isRed ? (p.dark ? '#f06a72' : '#c62828') : p.dark ? '#e6e1d4' : '#181c24';
  return (
    <g transform="translate(148 16)">
      <rect
        x="0"
        y="0"
        width="34"
        height="46"
        rx="3.5"
        fill={p.insetBg}
        stroke={p.insetBorder}
        strokeWidth="1.4"
      />
      <rect
        x="2.2"
        y="2.2"
        width="29.6"
        height="41.6"
        rx="2"
        fill="none"
        stroke={p.insetBorder}
        strokeOpacity="0.3"
        strokeWidth="0.7"
      />
      <text
        x="6.5"
        y="12.5"
        fontSize="10"
        fontWeight="800"
        fontFamily="Georgia, serif"
        fill={color}
      >
        {rank}
      </text>
      <text
        x="17"
        y="30"
        textAnchor="middle"
        fontSize="19"
        fill={color}
      >
        {symbol}
      </text>
      <text
        x="27.5"
        y="40.5"
        textAnchor="end"
        fontSize="8.5"
        fontWeight="700"
        fill={color}
      >
        {symbol}
      </text>
    </g>
  );
};

/** 36 unmistakable central subjects for Lenormand */
const LenormandSubject: React.FC<{
  cardId: number;
  p: LenormandPalette;
}> = ({ cardId, p }) => {
  const strokeInk = p.dark ? '#0f1017' : '#26201a';
  const strokeLight = p.dark ? '#f1e5c4' : '#33291e';

  switch (cardId) {
    case 1: // Rider 骑士
      return (
        <g>
          <path d="M28 206 Q100 186 172 206 L172 230 L28 230 Z" fill={p.ground} opacity="0.75" />
          {/* Horse silhouette leaping right */}
          <path
            d="M52 178 C58 158 76 146 98 144 C112 142 124 128 134 114 C140 108 148 112 152 120 C146 124 142 132 138 142 C146 150 156 156 164 166 L157 174 C149 164 140 159 130 158 L138 190 L129 194 L118 168 L84 168 L68 198 L58 194 L66 168 C58 168 50 176 42 184 C38 176 43 166 52 178 Z"
            fill={p.dark ? '#b67d4c' : '#7c4c29'}
            stroke={strokeInk}
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          {/* Rider & fluttering scarf */}
          <circle cx="101" cy="110" r="8.5" fill="#f1cfb3" stroke={strokeInk} strokeWidth="1.4" />
          <path d="M92 108 Q101 97 112 105 L108 109 L91 110 Z" fill={p.frameOuter} />
          <path d="M92 119 L112 119 L118 149 L89 148 Z" fill={p.red} stroke={strokeInk} strokeWidth="1.4" />
          {/* Fluttering scarf */}
          <path d="M93 121 Q72 114 50 124 Q68 130 92 128 Z" fill={p.gold} stroke={strokeInk} strokeWidth="1.1" />
          {/* Outstretched hand with sealed letter */}
          <path d="M111 125 L134 118" stroke={strokeLight} strokeWidth="4" strokeLinecap="round" />
          <rect x="132" y="110" width="16" height="11" rx="1.5" fill="#fffaf0" stroke={strokeInk} strokeWidth="1.2" transform="rotate(-14 140 115)" />
          <circle cx="140" cy="115" r="2.1" fill="#c62828" />
        </g>
      );

    case 2: // Clover 四叶草
      return (
        <g transform="translate(100 148)">
          <path d="M0 10 C4 34 14 54 24 68" fill="none" stroke="#2f6632" strokeWidth="5.5" strokeLinecap="round" />
          {[0, 90, 180, 270].map((deg) => (
            <g key={deg} transform={`rotate(${deg})`}>
              <path
                d="M0 0 C-18 -14 -34 -34 -18 -49 C-8 -58 0 -46 0 -38 C0 -46 8 -58 18 -49 C34 -34 18 -14 0 0 Z"
                fill={deg % 180 === 0 ? '#4e9b47' : '#3d853a'}
                stroke="#224e23"
                strokeWidth="1.8"
              />
              <path d="M0 -4 L0 -31" stroke="#8fd175" strokeWidth="1.5" strokeLinecap="round" />
            </g>
          ))}
          <circle cx="0" cy="0" r="6" fill="#d9f0a3" stroke="#224e23" strokeWidth="1.2" />
          <circle cx="-19" cy="-32" r="2.8" fill="#fef9c3" opacity="0.85" />
          <circle cx="24" cy="-16" r="2.2" fill="#e0f2fe" opacity="0.85" />
          <circle cx="-38" cy="24" r="2" fill={p.gold} />
          <circle cx="38" cy="-36" r="2.2" fill={p.gold} />
        </g>
      );

    case 3: // Ship 帆船
      return (
        <g>
          {/* Rolling waves */}
          <path d="M24 182 Q44 172 64 182 T104 182 T144 182 T176 182 L176 230 L24 230 Z" fill="#2c6392" opacity="0.9" />
          <path d="M24 196 Q44 187 64 196 T104 196 T144 196 T176 196" fill="none" stroke="#9fd3f2" strokeWidth="2.2" />
          <path d="M32 212 Q56 204 80 212 T128 212 T172 212" fill="none" stroke="#d5eefc" strokeWidth="1.6" opacity="0.7" />
          {/* Hull */}
          <path d="M48 164 L154 164 L142 186 L62 186 Z" fill="#6b3e23" stroke={strokeInk} strokeWidth="1.8" />
          <path d="M148 164 L168 152 L152 168 Z" fill="#4f2d19" />
          <line x1="56" y1="173" x2="148" y2="173" stroke={p.gold} strokeWidth="2" />
          {/* Masts & billowing sails */}
          <line x1="80" y1="164" x2="80" y2="108" stroke={strokeInk} strokeWidth="2.6" />
          <line x1="112" y1="164" x2="112" y2="90" stroke={strokeInk} strokeWidth="3" />
          <line x1="138" y1="164" x2="138" y2="118" stroke={strokeInk} strokeWidth="2.4" />
          <path d="M62 118 Q84 128 62 154 L94 154 Q112 134 94 118 Z" fill="#fcf7ea" stroke={strokeInk} strokeWidth="1.3" />
          <path d="M94 98 Q120 112 96 150 L130 150 Q148 124 128 98 Z" fill="#fffdf6" stroke={strokeInk} strokeWidth="1.4" />
          <path d="M132 124 Q150 132 134 154 L158 152 Z" fill="#f5edd9" stroke={strokeInk} strokeWidth="1.2" />
          <path d="M112 90 L126 94 L112 98 Z" fill={p.red} />
          <circle cx="52" cy="100" r="10" fill={p.gold} opacity="0.85" />
        </g>
      );

    case 4: // House 房屋
      return (
        <g>
          <path d="M24 202 Q100 192 176 202 L176 230 L24 230 Z" fill={p.foliage} opacity="0.7" />
          {/* Chimney & smoke */}
          <rect x="122" y="102" width="16" height="32" fill="#8e4a38" stroke={strokeInk} strokeWidth="1.5" />
          <path d="M130 98 Q124 88 134 80 Q144 74 138 66" fill="none" stroke={p.dark ? '#cbd5e1' : '#858585'} strokeWidth="3" strokeLinecap="round" opacity="0.6" />
          {/* Cottage body */}
          <rect x="52" y="142" width="96" height="62" fill="#f4e6cc" stroke={strokeInk} strokeWidth="1.8" />
          {/* Pitched red roof */}
          <polygon points="38,145 100,98 162,145" fill="#b44233" stroke={strokeInk} strokeWidth="2" strokeLinejoin="round" />
          {/* Door */}
          <path d="M90 204 L90 172 Q100 164 110 172 L110 204 Z" fill="#704026" stroke={strokeInk} strokeWidth="1.5" />
          <circle cx="105" cy="188" r="2" fill={p.gold} />
          {/* Warm lit windows */}
          <rect x="63" y="156" width="18" height="18" fill="#f6c967" stroke="#5b3c22" strokeWidth="1.6" />
          <line x1="72" y1="156" x2="72" y2="174" stroke="#5b3c22" strokeWidth="1.2" />
          <line x1="63" y1="165" x2="81" y2="165" stroke="#5b3c22" strokeWidth="1.2" />
          <rect x="119" y="156" width="18" height="18" fill="#f6c967" stroke="#5b3c22" strokeWidth="1.6" />
          <line x1="128" y1="156" x2="128" y2="174" stroke="#5b3c22" strokeWidth="1.2" />
          <line x1="119" y1="165" x2="137" y2="165" stroke="#5b3c22" strokeWidth="1.2" />
          {/* Garden bushes */}
          <circle cx="44" cy="198" r="12" fill="#3e7242" stroke={strokeInk} strokeWidth="1.3" />
          <circle cx="156" cy="198" r="12" fill="#3e7242" stroke={strokeInk} strokeWidth="1.3" />
          <path d="M94 204 L106 204 L120 230 L80 230 Z" fill="#d5c39c" />
        </g>
      );

    case 5: // Tree 大树
      return (
        <g>
          <path d="M24 200 Q100 192 176 200 L176 230 L24 230 Z" fill={p.ground} opacity="0.8" />
          {/* Trunk & roots */}
          <path
            d="M84 146 L88 190 Q70 202 52 212 Q78 206 94 200 L106 200 Q122 206 148 212 Q130 202 112 190 L116 146 Z"
            fill="#6c4324"
            stroke={strokeInk}
            strokeWidth="1.8"
          />
          <path d="M98 156 L82 140 M103 160 L120 140" stroke="#6c4324" strokeWidth="5" strokeLinecap="round" />
          {/* Lush layered oak canopy */}
          <g stroke="#214624" strokeWidth="1.6">
            <circle cx="64" cy="134" r="24" fill="#3d733e" />
            <circle cx="136" cy="134" r="24" fill="#3d733e" />
            <circle cx="78" cy="108" r="26" fill="#4f8c49" />
            <circle cx="122" cy="108" r="26" fill="#4f8c49" />
            <circle cx="100" cy="96" r="28" fill="#5da052" />
            <circle cx="100" cy="128" r="24" fill="#488244" />
          </g>
          <circle cx="88" cy="106" r="4" fill="#b4d97e" opacity="0.6" />
          <circle cx="116" cy="116" r="3.5" fill="#b4d97e" opacity="0.5" />
          <circle cx="100" cy="84" r="4" fill="#d8ee9f" opacity="0.55" />
        </g>
      );

    case 6: // Clouds 云雾
      return (
        <g>
          {/* Bright side left */}
          <circle cx="68" cy="116" r="14" fill="#f7d36c" opacity="0.85" />
          <path
            d="M36 160 C32 140 50 128 66 134 C74 118 98 118 106 134 C122 132 128 150 116 162 L44 162 Z"
            fill="#f7f4ec"
            stroke="#8a96a3"
            strokeWidth="1.8"
          />
          {/* Dark storm side right */}
          <path
            d="M84 168 C78 148 96 134 116 138 C126 122 152 124 160 144 C174 146 178 164 164 174 L92 174 Z"
            fill="#3f4a5a"
            stroke="#222a36"
            strokeWidth="1.9"
          />
          {/* Rain streaks & bolt */}
          <g stroke="#6c8aa6" strokeWidth="1.8" strokeLinecap="round">
            <line x1="106" y1="180" x2="100" y2="206" />
            <line x1="122" y1="184" x2="116" y2="212" />
            <line x1="138" y1="180" x2="132" y2="208" />
            <line x1="154" y1="182" x2="148" y2="206" />
          </g>
          <polygon points="128,172 119,192 128,192 122,214 140,186 131,186" fill={p.gold} stroke={strokeInk} strokeWidth="0.9" />
        </g>
      );

    case 7: // Snake 毒蛇
      return (
        <g>
          <path d="M24 202 Q100 192 176 202 L176 230 L24 230 Z" fill={p.ground} opacity="0.65" />
          {/* Sinuous S-coil body */}
          <path
            d="M148 206 C114 214 58 206 58 184 C58 162 140 164 140 140 C140 116 74 126 76 102 C78 88 94 84 106 90"
            fill="none"
            stroke="#244a2a"
            strokeWidth="22"
            strokeLinecap="round"
          />
          <path
            d="M148 206 C114 214 58 206 58 184 C58 162 140 164 140 140 C140 116 74 126 76 102 C78 88 94 84 106 90"
            fill="none"
            stroke="#519449"
            strokeWidth="16"
            strokeLinecap="round"
          />
          <path
            d="M148 206 C114 214 58 206 58 184 C58 162 140 164 140 140 C140 116 74 126 76 102 C78 88 94 84 106 90"
            fill="none"
            stroke="#d8c35f"
            strokeWidth="4"
            strokeDasharray="6 10"
            strokeLinecap="round"
          />
          {/* Head & flicking red tongue */}
          <ellipse cx="109" cy="91" rx="14" ry="9" fill="#3a7537" stroke="#1f3b21" strokeWidth="1.8" transform="rotate(14 109 91)" />
          <circle cx="111" cy="87" r="2.6" fill="#fde047" />
          <circle cx="112" cy="87" r="1.2" fill="#111" />
          <path d="M122 94 L138 98 M132 96 L138 92 M132 96 L137 104" stroke="#d12a2a" strokeWidth="2" strokeLinecap="round" />
        </g>
      );

    case 8: // Coffin 棺材
      return (
        <g>
          <ellipse cx="100" cy="212" rx="52" ry="12" fill="#000000" opacity="0.18" />
          {/* Classic hexagonal mahogany coffin */}
          <polygon
            points="72,86 128,86 146,128 124,214 76,214 54,128"
            fill="#5e2e20"
            stroke={strokeInk}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <polygon
            points="77,94 123,94 138,128 119,206 81,206 62,128"
            fill="#7a3e2c"
            stroke={p.gold}
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          {/* Brass cross inlay */}
          <rect x="96" y="108" width="8" height="72" rx="1" fill={p.gold} stroke="#4a2812" strokeWidth="0.9" />
          <rect x="78" y="126" width="44" height="8" rx="1" fill={p.gold} stroke="#4a2812" strokeWidth="0.9" />
          {/* Corner brass studs */}
          {[
            [74, 96],
            [126, 96],
            [82, 202],
            [118, 202],
          ].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r="2.2" fill="#f3d47f" />
          ))}
        </g>
      );

    case 9: // Bouquet 花束
      return (
        <g>
          {/* Green foliage fan */}
          <g fill="#3e7844" stroke="#224526" strokeWidth="1.4">
            <ellipse cx="70" cy="136" rx="12" ry="30" transform="rotate(-36 70 136)" />
            <ellipse cx="130" cy="136" rx="12" ry="30" transform="rotate(36 130 136)" />
            <ellipse cx="86" cy="110" rx="10" ry="26" transform="rotate(-14 86 110)" />
            <ellipse cx="114" cy="110" rx="10" ry="26" transform="rotate(14 114 110)" />
          </g>
          {/* Stems */}
          <path d="M84 150 L98 208 M100 144 L100 212 M116 150 L102 208" stroke="#2e5e33" strokeWidth="4" strokeLinecap="round" />
          {/* Silk ribbon bow */}
          <path d="M82 174 C72 168 72 188 94 182 M118 174 C128 168 128 188 106 182" fill={p.gold} stroke="#734f16" strokeWidth="1.3" />
          <path d="M95 180 L84 214 L93 206 L100 184 L107 206 L116 214 L105 180 Z" fill={p.gold} stroke="#734f16" strokeWidth="1.1" />
          <circle cx="100" cy="179" r="6" fill="#e6b64c" stroke="#734f16" strokeWidth="1.2" />
          {/* Blossoms */}
          <g stroke={strokeInk} strokeWidth="1.2">
            <circle cx="100" cy="122" r="18" fill="#c93644" />
            <circle cx="100" cy="122" r="10" fill="#e86a76" />
            <circle cx="72" cy="142" r="14" fill="#f7f4eb" />
            <circle cx="72" cy="142" r="5" fill="#eab308" />
            <circle cx="128" cy="142" r="14" fill="#4f74b5" />
            <circle cx="128" cy="142" r="5" fill="#fde047" />
            <circle cx="80" cy="108" r="11" fill="#ec8d9e" />
            <circle cx="120" cy="108" r="11" fill="#f4d06f" />
            <circle cx="100" cy="150" r="12" fill="#e85d75" />
          </g>
        </g>
      );

    case 10: // Scythe 镰刀
      return (
        <g>
          {/* Golden wheat bundle */}
          <g transform="translate(120 176)" stroke="#9e6d1c" strokeWidth="1.6">
            {[-18, -10, -2, 6, 14].map((x, idx) => (
              <path key={idx} d={`M${x * 0.5} 38 Q${x} 0 ${x * 1.4} -32`} fill="none" stroke="#d9a441" strokeWidth="3.2" strokeLinecap="round" />
            ))}
            <rect x="-16" y="4" width="32" height="7" rx="3" fill="#b44233" />
          </g>
          {/* Long wooden snath handle */}
          <path d="M52 216 L136 88" stroke="#6f4321" strokeWidth="9" strokeLinecap="round" />
          <path d="M90 156 L112 164" stroke="#6f4321" strokeWidth="6" strokeLinecap="round" />
          {/* Curved gleaming steel blade */}
          <path
            d="M132 90 C92 80 56 96 36 130 C64 114 96 106 132 108 Z"
            fill="#d3dae3"
            stroke="#364152"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path d="M126 94 C92 86 64 98 44 122" fill="none" stroke="#ffffff" strokeWidth="1.8" />
        </g>
      );

    case 11: // Whip 鞭子
      return (
        <g>
          {/* Crossed birch broom bundle */}
          <g transform="rotate(-32 100 154)">
            <line x1="100" y1="74" x2="100" y2="170" stroke="#7d4f28" strokeWidth="7" strokeLinecap="round" />
            <path d="M92 152 L74 218 M96 152 L88 222 M100 152 L100 224 M104 152 L112 222 M108 152 L126 218" stroke="#b68740" strokeWidth="3" strokeLinecap="round" />
            <rect x="90" y="148" width="20" height="8" rx="2" fill={p.red} />
          </g>
          {/* Crossed leather whip */}
          <g transform="rotate(28 100 150)">
            <line x1="100" y1="76" x2="100" y2="150" stroke="#47281c" strokeWidth="9" strokeLinecap="round" />
            <rect x="95" y="138" width="10" height="10" fill={p.gold} />
            <path
              d="M100 150 C100 180 62 178 66 204 C70 224 128 224 134 196 C136 184 118 182 118 192"
              fill="none"
              stroke="#3b1d14"
              strokeWidth="4.6"
              strokeLinecap="round"
            />
            <path d="M118 192 L106 186" stroke={p.red} strokeWidth="2.5" strokeLinecap="round" />
          </g>
        </g>
      );

    case 12: // Birds 鸟儿
      return (
        <g>
          {/* Flowering branch */}
          <path d="M28 178 Q100 152 172 162" fill="none" stroke="#6c4527" strokeWidth="6" strokeLinecap="round" />
          <circle cx="48" cy="171" r="6" fill="#f7d2dc" stroke="#9d4c63" strokeWidth="1" />
          <circle cx="152" cy="159" r="6" fill="#f7d2dc" stroke="#9d4c63" strokeWidth="1" />
          {/* Left songbird (blue/gold) */}
          <g transform="translate(64 134)">
            <ellipse cx="14" cy="14" rx="18" ry="12" fill="#4f7ea8" stroke={strokeInk} strokeWidth="1.5" />
            <circle cx="28" cy="6" r="10" fill="#4f7ea8" stroke={strokeInk} strokeWidth="1.4" />
            <polygon points="36,4 46,8 36,11" fill="#e5a93b" />
            <circle cx="31" cy="4" r="1.8" fill="#111" />
            <path d="M-2 12 L-22 24 L-12 28 L4 18 Z" fill="#32597d" />
            <path d="M8 10 Q18 22 28 14" fill="none" stroke="#e5c06d" strokeWidth="3" />
          </g>
          {/* Right songbird (coral/cream) */}
          <g transform="translate(114 130)">
            <ellipse cx="16" cy="14" rx="17" ry="11" fill="#c95b4e" stroke={strokeInk} strokeWidth="1.5" />
            <circle cx="2" cy="6" r="9.5" fill="#c95b4e" stroke={strokeInk} strokeWidth="1.4" />
            <polygon points="-6,5 -16,8 -6,11" fill="#e5a93b" />
            <circle cx="-1" cy="4" r="1.8" fill="#111" />
            <path d="M32 12 L52 24 L42 28 L26 18 Z" fill="#993b30" />
          </g>
          {/* Chirping notes */}
          <text x="95" y="102" fontSize="18" fill={p.gold}>♪</text>
          <text x="114" y="88" fontSize="14" fill={p.frameOuter}>♫</text>
        </g>
      );

    case 13: // Child 孩童
      return (
        <g>
          <path d="M24 202 Q100 190 176 202 L176 230 L24 230 Z" fill="#6b9659" />
          {/* Child silhouette chasing butterfly */}
          <circle cx="88" cy="116" r="14" fill="#f3d2b6" stroke={strokeInk} strokeWidth="1.5" />
          <path d="M74 114 Q86 98 102 110 Q96 104 82 108 Z" fill="#966135" />
          <path d="M74 132 L102 132 L110 176 L68 176 Z" fill="#e8a445" stroke={strokeInk} strokeWidth="1.6" />
          <path d="M78 176 L72 204 M98 176 L108 204" stroke="#f3d2b6" strokeWidth="7" strokeLinecap="round" />
          <path d="M98 140 L122 124" stroke="#f3d2b6" strokeWidth="6" strokeLinecap="round" />
          <path d="M76 140 L58 156" stroke="#f3d2b6" strokeWidth="6" strokeLinecap="round" />
          {/* Fluttering golden butterfly */}
          <g transform="translate(138 104)">
            <ellipse cx="-8" cy="-4" rx="10" ry="7" fill="#63b3ed" stroke={strokeInk} strokeWidth="1.2" transform="rotate(-24 -8 -4)" />
            <ellipse cx="8" cy="-4" rx="10" ry="7" fill="#f6e05e" stroke={strokeInk} strokeWidth="1.2" transform="rotate(24 8 -4)" />
            <ellipse cx="-6" cy="5" rx="7" ry="5" fill="#63b3ed" stroke={strokeInk} strokeWidth="1.1" />
            <ellipse cx="6" cy="5" rx="7" ry="5" fill="#f6e05e" stroke={strokeInk} strokeWidth="1.1" />
            <line x1="0" y1="-8" x2="0" y2="10" stroke="#2d261f" strokeWidth="2" />
          </g>
          {/* Meadow flowers */}
          <circle cx="48" cy="210" r="4" fill="#fffaf0" />
          <circle cx="148" cy="214" r="4" fill="#fef08a" />
          <circle cx="160" cy="204" r="3.5" fill="#f9a8d4" />
        </g>
      );

    case 14: // Fox 狐狸
      return (
        <g>
          <path d="M24 202 Q100 194 176 202 L176 230 L24 230 Z" fill={p.ground} opacity="0.7" />
          {/* Fluffy white-tipped tail */}
          <path d="M88 188 C52 198 38 170 46 146 C62 152 74 172 94 178 Z" fill="#c95b2a" stroke={strokeInk} strokeWidth="1.7" />
          <path d="M46 146 C50 140 58 148 58 158 L46 164 Z" fill="#fcf7ee" />
          {/* Seated fox body */}
          <path d="M78 198 C82 166 94 134 114 132 L134 198 Z" fill="#d9672f" stroke={strokeInk} strokeWidth="1.8" />
          <path d="M104 148 C114 162 118 180 118 198 L102 198 Z" fill="#fcf4e6" />
          {/* Pointed alert head & ears */}
          <polygon points="104,132 108,96 124,118" fill="#c95b2a" stroke={strokeInk} strokeWidth="1.5" />
          <polygon points="122,126 134,98 140,126" fill="#c95b2a" stroke={strokeInk} strokeWidth="1.5" />
          <path d="M100 128 C114 114 138 118 156 136 C138 144 116 146 100 128 Z" fill="#e06f34" stroke={strokeInk} strokeWidth="1.6" />
          <path d="M102 130 C116 134 134 138 156 136 C138 144 116 146 102 130 Z" fill="#fcf4e6" />
          <circle cx="155" cy="136" r="3" fill="#181818" />
          <circle cx="128" cy="127" r="2.4" fill="#181818" />
          <circle cx="129" cy="126" r="0.8" fill="#fff" />
        </g>
      );

    case 15: // Bear 熊
      return (
        <g>
          {/* Pine trees backdrop */}
          <polygon points="42,190 56,118 70,190" fill="#2d4c3b" opacity="0.7" />
          <polygon points="134,190 150,112 166,190" fill="#2d4c3b" opacity="0.7" />
          <path d="M24 198 Q100 190 176 198 L176 230 L24 230 Z" fill={p.ground} opacity="0.85" />
          {/* Mighty brown bear */}
          <path
            d="M52 198 L54 166 C54 140 72 128 96 128 C108 110 132 106 146 124 L154 130 C156 138 148 142 142 142 L144 198 L124 198 L122 172 L96 172 L92 198 L74 198 L72 174 L68 198 Z"
            fill="#5e3a24"
            stroke={strokeInk}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          {/* Rounded ears & snout */}
          <circle cx="122" cy="108" r="6" fill="#5e3a24" stroke={strokeInk} strokeWidth="1.6" />
          <circle cx="138" cy="112" r="5.5" fill="#5e3a24" stroke={strokeInk} strokeWidth="1.6" />
          <ellipse cx="147" cy="133" rx="6" ry="4.5" fill="#9c6e49" />
          <circle cx="151" cy="131" r="2.2" fill="#18120e" />
          <circle cx="133" cy="123" r="2" fill="#111" />
        </g>
      );

    case 16: // Stars 星星
      return (
        <g>
          <rect x="26" y="72" width="148" height="154" rx="8" fill="#16254a" />
          {/* Central radiant 8-pt star */}
          <g transform="translate(100 144)">
            <circle cx="0" cy="0" r="46" fill="#f5d78e" opacity="0.14" />
            <polygon
              points="0,-40 8,-10 38,-14 14,6 32,32 0,14 -32,32 -14,6 -38,-14 -8,-10"
              fill="#f5d78e"
              stroke="#c9932f"
              strokeWidth="1.4"
            />
            <circle cx="0" cy="0" r="8" fill="#fff9d6" />
          </g>
          {/* Surrounding twinkling constellation */}
          {[
            [52, 100, 11],
            [148, 100, 11],
            [48, 178, 9],
            [152, 178, 9],
            [100, 88, 7],
            [74, 200, 6],
            [126, 200, 6],
          ].map(([x, y, s], i) => (
            <polygon
              key={i}
              transform={`translate(${x} ${y}) scale(${s / 10})`}
              points="0,-10 2.5,-2.5 10,0 2.5,2.5 0,10 -2.5,2.5 -10,0 -2.5,-2.5"
              fill="#fef08a"
            />
          ))}
        </g>
      );

    case 17: // Stork 鹳鸟
      return (
        <g>
          {/* Sunlit village rooftop hint */}
          <polygon points="36,230 100,192 164,230" fill="#a84a38" opacity="0.65" />
          <rect x="82" y="198" width="36" height="10" rx="2" fill="#8b6239" />
          {/* Graceful soaring stork */}
          <g transform="translate(100 136)">
            <path d="M-8 0 C-30 -24 -60 -36 -74 -26 C-52 -12 -32 0 -8 10 Z" fill="#fcfaf2" stroke={strokeInk} strokeWidth="1.6" />
            <path d="M-74 -26 C-62 -20 -48 -14 -38 -8 L-52 0 C-62 -8 -70 -16 -74 -26 Z" fill="#1e242c" />
            <path d="M8 -2 C28 -26 58 -36 74 -24 C52 -10 34 2 8 10 Z" fill="#fcfaf2" stroke={strokeInk} strokeWidth="1.6" />
            <path d="M74 -24 C62 -18 48 -12 38 -6 L52 2 C62 -6 70 -14 74 -24 Z" fill="#1e242c" />
            <ellipse cx="0" cy="10" rx="18" ry="12" fill="#fcfaf2" stroke={strokeInk} strokeWidth="1.6" />
            <path d="M10 2 Q22 -14 26 -24" fill="none" stroke="#fcfaf2" strokeWidth="7" strokeLinecap="round" />
            <circle cx="26" cy="-26" r="6" fill="#fcfaf2" stroke={strokeInk} strokeWidth="1.4" />
            <polygon points="31,-28 52,-24 31,-22" fill="#d94e34" />
            {/* Long trailing legs */}
            <path d="M-12 18 L-48 42 M-4 20 L-36 46" stroke="#d94e34" strokeWidth="3" strokeLinecap="round" />
          </g>
        </g>
      );

    case 18: // Dog 忠犬
      return (
        <g>
          <path d="M24 204 Q100 194 176 204 L176 230 L24 230 Z" fill={p.ground} opacity="0.7" />
          {/* Seated golden hound */}
          <path
            d="M72 204 C68 176 76 146 92 132 L116 132 C126 148 130 176 132 204 L118 204 L116 176 L92 176 L88 204 Z"
            fill="#d49e58"
            stroke={strokeInk}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          {/* Wagging tail */}
          <path d="M74 190 Q52 172 56 148" fill="none" stroke="#b57d3b" strokeWidth="9" strokeLinecap="round" />
          {/* Red collar & gold tag */}
          <path d="M88 134 Q104 142 120 134" fill="none" stroke={p.red} strokeWidth="6" strokeLinecap="round" />
          <circle cx="104" cy="144" r="4" fill={p.gold} stroke={strokeInk} strokeWidth="0.9" />
          {/* Noble head & floppy ears */}
          <circle cx="104" cy="112" r="20" fill="#d49e58" stroke={strokeInk} strokeWidth="1.9" />
          <path d="M88 104 C76 112 76 132 86 136 C92 132 94 118 92 106 Z" fill="#9a6830" stroke={strokeInk} strokeWidth="1.4" />
          <path d="M120 104 C132 112 132 132 122 136 C116 132 114 118 116 106 Z" fill="#9a6830" stroke={strokeInk} strokeWidth="1.4" />
          <ellipse cx="104" cy="120" rx="8" ry="6" fill="#eed0a0" />
          <circle cx="104" cy="118" r="3.4" fill="#1e1712" />
          <circle cx="96" cy="109" r="2.5" fill="#18120e" />
          <circle cx="112" cy="109" r="2.5" fill="#18120e" />
        </g>
      );

    case 19: // Tower 高塔
      return (
        <g>
          <path d="M24 206 Q100 198 176 206 L176 230 L24 230 Z" fill={p.foliage} opacity="0.65" />
          {/* Tall medieval stone keep */}
          <rect x="74" y="102" width="52" height="106" fill="#a8a296" stroke={strokeInk} strokeWidth="2" />
          {/* Battlements */}
          <path d="M68 104 L68 88 L80 88 L80 96 L94 96 L94 88 L106 88 L106 96 L120 96 L120 88 L132 88 L132 104 Z" fill="#8d877b" stroke={strokeInk} strokeWidth="1.9" />
          {/* Pennant flag */}
          <line x1="100" y1="88" x2="100" y2="66" stroke={strokeInk} strokeWidth="2" />
          <polygon points="100,66 126,72 100,79" fill={p.red} />
          {/* Arched gate & slit windows */}
          <path d="M89 208 L89 182 Q100 172 111 182 L111 208 Z" fill="#3a2e28" stroke={strokeInk} strokeWidth="1.6" />
          <rect x="95" y="118" width="10" height="18" rx="4" fill="#2c3240" />
          <rect x="95" y="148" width="10" height="16" rx="4" fill="#2c3240" />
          {/* Stone brick accents */}
          <path d="M74 134 L90 134 M110 158 L126 158 M76 168 L88 168 M112 126 L124 126" stroke="#6f6a60" strokeWidth="1.4" />
        </g>
      );

    case 20: // Garden 花园
      return (
        <g>
          <path d="M24 196 Q100 184 176 196 L176 230 L24 230 Z" fill="#779e65" />
          {/* Gravel walkway */}
          <path d="M82 230 L94 190 L106 190 L118 230 Z" fill="#e6d8bd" />
          {/* Topiary cypresses */}
          <ellipse cx="48" cy="156" rx="14" ry="30" fill="#3c6e42" stroke={strokeInk} strokeWidth="1.4" />
          <ellipse cx="152" cy="156" rx="14" ry="30" fill="#3c6e42" stroke={strokeInk} strokeWidth="1.4" />
          <circle cx="64" cy="182" r="14" fill="#4f884f" stroke={strokeInk} strokeWidth="1.2" />
          <circle cx="136" cy="182" r="14" fill="#4f884f" stroke={strokeInk} strokeWidth="1.2" />
          {/* Tiered central fountain */}
          <ellipse cx="100" cy="186" rx="34" ry="11" fill="#d9d2c5" stroke={strokeInk} strokeWidth="1.6" />
          <ellipse cx="100" cy="185" rx="28" ry="8" fill="#63a4c9" />
          <rect x="94" y="152" width="12" height="32" fill="#e3ddd2" stroke={strokeInk} strokeWidth="1.4" />
          <ellipse cx="100" cy="152" rx="18" ry="6" fill="#d9d2c5" stroke={strokeInk} strokeWidth="1.4" />
          {/* Water jet arcs */}
          <path d="M100 148 Q84 126 78 182 M100 148 Q116 126 122 182 M100 148 Q100 120 100 146" fill="none" stroke="#b3e1f7" strokeWidth="2.4" strokeLinecap="round" />
          {/* Flower dots */}
          <circle cx="54" cy="208" r="3.5" fill="#f472b6" />
          <circle cx="64" cy="214" r="3.5" fill="#fde047" />
          <circle cx="144" cy="208" r="3.5" fill="#f472b6" />
          <circle cx="134" cy="214" r="3.5" fill="#fde047" />
        </g>
      );

    case 21: // Mountain 高山
      return (
        <g>
          {/* Rear peak */}
          <polygon points="94,202 138,108 176,202" fill="#5e6573" stroke={strokeInk} strokeWidth="1.8" strokeLinejoin="round" />
          <polygon points="138,108 124,136 138,132 150,142" fill="#f7f5f0" />
          {/* Dominant central snow-capped peak */}
          <polygon points="28,206 96,86 164,206" fill="#6c717d" stroke={strokeInk} strokeWidth="2.1" strokeLinejoin="round" />
          <polygon points="96,86 164,206 96,206" fill="#4f5460" />
          <polygon points="96,86 72,128 88,122 96,138 110,124 120,130" fill="#fcfaf5" stroke="#858c99" strokeWidth="1" />
          {/* Mist band */}
          <path d="M24 202 Q68 188 100 202 T176 202 L176 230 L24 230 Z" fill={p.artBgBottom} opacity="0.88" />
        </g>
      );

    case 22: // Crossroads 十字路口
      return (
        <g>
          <path d="M24 148 L176 148 L176 230 L24 230 Z" fill="#70945b" />
          {/* Forking Y-road */}
          <path d="M84 230 C88 192 92 174 30 154 L42 146 C94 162 106 162 158 146 L170 154 C108 174 112 192 116 230 Z" fill="#dfd0ad" stroke="#9e8e6a" strokeWidth="1.4" />
          {/* Wooden dual-arrow signpost */}
          <rect x="96" y="104" width="8" height="72" fill="#6e4425" stroke={strokeInk} strokeWidth="1.5" />
          <polygon points="98,112 144,112 156,120 144,128 98,128" fill="#d4b179" stroke={strokeInk} strokeWidth="1.5" />
          <polygon points="102,130 56,130 44,138 56,146 102,146" fill="#c49e64" stroke={strokeInk} strokeWidth="1.5" />
          <circle cx="100" cy="104" r="5" fill={p.gold} stroke={strokeInk} strokeWidth="1.2" />
        </g>
      );

    case 23: // Mice 老鼠
      return (
        <g>
          {/* Wedge of golden cheese */}
          <polygon points="96,178 158,154 158,200 96,214" fill="#e8ba42" stroke="#8a6318" strokeWidth="1.8" strokeLinejoin="round" />
          <polygon points="96,178 134,142 158,154" fill="#f7d56c" stroke="#8a6318" strokeWidth="1.6" />
          <circle cx="122" cy="188" r="5" fill="#c69628" />
          <circle cx="142" cy="176" r="6" fill="#c69628" />
          {/* Lead grey mouse */}
          <g transform="translate(56 176)">
            <path d="M-8 10 Q-26 2 -32 -14" fill="none" stroke="#c9a5a2" strokeWidth="2.6" strokeLinecap="round" />
            <ellipse cx="12" cy="8" rx="20" ry="12" fill="#7d828a" stroke={strokeInk} strokeWidth="1.5" />
            <circle cx="24" cy="0" r="7" fill="#7d828a" stroke={strokeInk} strokeWidth="1.4" />
            <circle cx="24" cy="0" r="3.6" fill="#d9b5b2" />
            <circle cx="30" cy="7" r="2" fill="#111" />
            <circle cx="34" cy="10" r="2" fill="#c97b84" />
          </g>
          {/* Second smaller mouse peeking behind */}
          <g transform="translate(96 134) scale(0.82)">
            <path d="M-8 10 Q-26 16 -36 10" fill="none" stroke="#c9a5a2" strokeWidth="2.6" strokeLinecap="round" />
            <ellipse cx="12" cy="8" rx="19" ry="11" fill="#686d75" stroke={strokeInk} strokeWidth="1.5" />
            <circle cx="22" cy="-1" r="6.5" fill="#686d75" stroke={strokeInk} strokeWidth="1.4" />
            <circle cx="22" cy="-1" r="3.2" fill="#d9b5b2" />
            <circle cx="29" cy="6" r="2" fill="#111" />
          </g>
        </g>
      );

    case 24: // Heart 爱心
      return (
        <g transform="translate(100 152)">
          {/* Soft radiant aura */}
          {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((d) => (
            <line key={d} x1="0" y1="-54" x2="0" y2="-66" stroke={p.gold} strokeWidth="2" transform={`rotate(${d})`} opacity="0.65" />
          ))}
          {/* Sculpted crimson heart */}
          <path
            d="M0 48 C-46 18 -62 -16 -44 -38 C-28 -56 -6 -42 0 -24 C6 -42 28 -56 44 -38 C62 -16 46 18 0 48 Z"
            fill="#c92434"
            stroke={p.gold}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <path
            d="M-30 -28 C-38 -20 -36 -6 -22 6"
            fill="none"
            stroke="#ff9aa2"
            strokeWidth="5"
            strokeLinecap="round"
            opacity="0.65"
          />
        </g>
      );

    case 25: // Ring 戒指
      return (
        <g>
          {/* Velvet cushion */}
          <ellipse cx="100" cy="204" rx="54" ry="18" fill="#5e1b2d" stroke={p.gold} strokeWidth="1.6" />
          {/* Tilted golden band */}
          <g transform="translate(100 148) rotate(-14)">
            <ellipse cx="0" cy="12" rx="34" ry="38" fill="none" stroke="#b88424" strokeWidth="14" />
            <ellipse cx="0" cy="12" rx="34" ry="38" fill="none" stroke="#f5d273" strokeWidth="7" />
            {/* Pronged diamond setting */}
            <polygon points="0,-48 16,-32 0,-18 -16,-32" fill="#e0f2fe" stroke="#64748b" strokeWidth="1.6" />
            <polygon points="0,-48 8,-32 0,-18 -8,-32" fill="#ffffff" />
            {/* Sparkle cross */}
            <path d="M-24 -52 L-24 -36 M-32 -44 L-16 -44" stroke={p.gold} strokeWidth="2.2" strokeLinecap="round" />
            <path d="M26 -42 L26 -30 M20 -36 L32 -36" stroke={p.gold} strokeWidth="2" strokeLinecap="round" />
          </g>
        </g>
      );

    case 26: // Book 书本
      return (
        <g transform="translate(100 150) rotate(-6)">
          {/* Thick gilt page block */}
          <polygon points="-44,-46 42,-46 52,-34 52,48 -36,48 -44,36" fill="#e8d8ad" stroke={strokeInk} strokeWidth="1.6" />
          {/* Leather cover */}
          <rect x="-48" y="-48" width="88" height="86" rx="4" fill="#3a4c7a" stroke={strokeInk} strokeWidth="2" />
          <rect x="-38" y="-38" width="68" height="66" rx="2" fill="none" stroke={p.gold} strokeWidth="1.8" />
          {/* Spine bands */}
          <rect x="-48" y="-48" width="12" height="86" rx="2" fill="#273454" />
          <line x1="-48" y1="-26" x2="-36" y2="-26" stroke={p.gold} strokeWidth="2.2" />
          <line x1="-48" y1="22" x2="-36" y2="22" stroke={p.gold} strokeWidth="2.2" />
          {/* Central gold emblem */}
          <circle cx="-4" cy="-5" r="14" fill="none" stroke={p.gold} strokeWidth="1.6" />
          <polygon points="-4,-15 0,-5 10,-5 2,1 5,11 -4,5 -13,11 -10,1 -18,-5 -8,-5" fill={p.gold} />
          {/* Brass clasp & bookmark ribbon */}
          <rect x="34" y="-12" width="16" height="14" rx="2" fill={p.gold} stroke="#6b4a13" strokeWidth="1.2" />
          <path d="M4 38 L4 66 L10 58 L16 66 L16 38 Z" fill="#b82c3a" />
        </g>
      );

    case 27: // Letter 信件
      return (
        <g transform="translate(100 154) rotate(-5)">
          {/* Feather quill behind */}
          <path d="M22 -14 C36 -56 62 -76 68 -78 C64 -52 50 -24 24 -8 Z" fill="#f7f4ec" stroke={strokeInk} strokeWidth="1.3" />
          <line x1="20" y1="0" x2="64" y2="-72" stroke="#5e4730" strokeWidth="1.8" />
          {/* Crisp folded envelope */}
          <rect x="-56" y="-34" width="112" height="72" rx="4" fill="#fbf5e6" stroke={strokeInk} strokeWidth="2" />
          <polyline points="-56,38 0,-2 56,38" fill="none" stroke="#c8b897" strokeWidth="1.6" />
          <polygon points="-56,-34 0,8 56,-34" fill="#f2e6cc" stroke={strokeInk} strokeWidth="1.6" strokeLinejoin="round" />
          {/* Crimson wax seal */}
          <circle cx="0" cy="6" r="12" fill="#b8252d" stroke="#7a161b" strokeWidth="1.6" />
          <circle cx="0" cy="6" r="8" fill="none" stroke="#f09a9e" strokeWidth="0.9" />
          <path d="M0 10 C-4 7 -5 4 -3 3 C-1 2 0 4 0 4 C0 4 1 2 3 3 C5 4 4 7 0 10 Z" fill="#fce7e8" />
        </g>
      );

    case 28: // Man 绅士
      return (
        <g>
          {/* Oval cameo portrait frame */}
          <ellipse cx="100" cy="150" rx="52" ry="68" fill={p.skyTint} stroke={p.gold} strokeWidth="2.4" />
          {/* Shoulders & tailored dark coat */}
          <path d="M56 202 C60 170 78 158 100 158 C122 158 140 170 144 202 C132 212 116 218 100 218 C84 218 68 212 56 202 Z" fill="#28354c" stroke={strokeInk} strokeWidth="1.8" />
          {/* White shirt & cravat */}
          <polygon points="88,158 100,192 112,158" fill="#fbf8f0" />
          <polygon points="94,162 100,182 106,162" fill={p.red} />
          {/* Head & sculpted hair */}
          <ellipse cx="100" cy="128" rx="22" ry="26" fill="#f0ccb0" stroke={strokeInk} strokeWidth="1.6" />
          <path d="M77 122 C76 96 124 94 123 122 C118 110 106 106 96 108 C86 110 80 116 77 122 Z" fill="#3a2c24" />
          {/* Subtle moustache & dignified features */}
          <path d="M90 140 Q96 136 100 139 Q104 136 110 140" fill="none" stroke="#3a2c24" strokeWidth="2.6" strokeLinecap="round" />
          <circle cx="92" cy="126" r="2.1" fill="#241c17" />
          <circle cx="108" cy="126" r="2.1" fill="#241c17" />
        </g>
      );

    case 29: // Woman 淑女
      return (
        <g>
          {/* Oval cameo portrait frame */}
          <ellipse cx="100" cy="150" rx="52" ry="68" fill={p.dark ? '#382c4e' : '#f2dde0'} stroke={p.gold} strokeWidth="2.4" />
          {/* Gown shoulders */}
          <path d="M56 202 C62 172 80 162 100 162 C120 162 138 172 144 202 C132 212 116 218 100 218 C84 218 68 212 56 202 Z" fill="#8f3c58" stroke={strokeInk} strokeWidth="1.8" />
          {/* Lace collar & cameo brooch */}
          <path d="M80 166 Q100 182 120 166" fill="none" stroke="#fcf7f0" strokeWidth="6" strokeLinecap="round" />
          <ellipse cx="100" cy="176" rx="5.5" ry="7" fill={p.gold} stroke="#634012" strokeWidth="1" />
          {/* Graceful face & updo hair */}
          <rect x="93" y="148" width="14" height="18" fill="#f5d5bf" />
          <circle cx="100" cy="96" r="14" fill="#4f3326" />
          <ellipse cx="100" cy="128" rx="20" ry="24" fill="#f5d5bf" stroke={strokeInk} strokeWidth="1.6" />
          <path d="M79 124 C78 96 122 96 121 124 C112 110 100 110 79 124 Z" fill="#4f3326" />
          <circle cx="93" cy="127" r="2" fill="#241c17" />
          <circle cx="107" cy="127" r="2" fill="#241c17" />
          <path d="M95 140 Q100 144 105 140" fill="none" stroke="#b9485a" strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="114" cy="112" r="4" fill="#f8b4c4" />
        </g>
      );

    case 30: // Lily 百合
      return (
        <g>
          {/* Green stems & leaves */}
          <path d="M100 220 L100 120 M100 198 Q78 170 64 134 M100 198 Q122 170 136 134" fill="none" stroke="#366c3b" strokeWidth="4.2" strokeLinecap="round" />
          <path d="M100 202 Q66 196 52 174 Q74 176 100 196 Z" fill="#4e8c4c" stroke="#264e2a" strokeWidth="1.2" />
          <path d="M100 202 Q134 196 148 174 Q126 176 100 196 Z" fill="#4e8c4c" stroke="#264e2a" strokeWidth="1.2" />
          {/* Three pure white lily blossoms */}
          {[
            [100, 108, 0, 1],
            [62, 134, -26, 0.85],
            [138, 134, 26, 0.85],
          ].map(([cx, cy, rot, sc], idx) => (
            <g key={idx} transform={`translate(${cx} ${cy}) rotate(${rot}) scale(${sc})`}>
              <path d="M0 10 C-18 -4 -22 -24 0 -30 C22 -24 18 -4 0 10 Z" fill="#fffef9" stroke="#859485" strokeWidth="1.4" />
              <path d="M0 10 C-26 4 -34 -12 -18 -20 C-8 -16 -4 -4 0 10 Z" fill="#f7f5ed" stroke="#859485" strokeWidth="1.3" />
              <path d="M0 10 C26 4 34 -12 18 -20 C8 -16 4 -4 0 10 Z" fill="#f7f5ed" stroke="#859485" strokeWidth="1.3" />
              <line x1="0" y1="6" x2="-6" y2="-16" stroke="#c8a238" strokeWidth="1.6" />
              <line x1="0" y1="6" x2="6" y2="-16" stroke="#c8a238" strokeWidth="1.6" />
              <circle cx="-6" cy="-16" r="2.6" fill="#d97706" />
              <circle cx="6" cy="-16" r="2.6" fill="#d97706" />
            </g>
          ))}
        </g>
      );

    case 31: // Sun 太阳
      return (
        <g>
          <path d="M24 202 Q100 188 176 202 L176 230 L24 230 Z" fill="#89a85d" opacity="0.7" />
          <g transform="translate(100 144)">
            {/* Alternating straight & flame rays */}
            {Array.from({ length: 16 }).map((_, i) => {
              const deg = i * 22.5;
              return i % 2 === 0 ? (
                <polygon
                  key={i}
                  points="-4,-38 0,-66 4,-38"
                  fill="#eab308"
                  stroke="#b47110"
                  strokeWidth="0.9"
                  transform={`rotate(${deg})`}
                />
              ) : (
                <path
                  key={i}
                  d="M0 -38 Q6 -48 0 -58 Q-6 -48 0 -38"
                  fill="#f59e0b"
                  transform={`rotate(${deg})`}
                />
              );
            })}
            <circle cx="0" cy="0" r="36" fill="#facc15" stroke="#b47110" strokeWidth="2" />
            <circle cx="0" cy="0" r="29" fill="#fde047" />
            {/* Serene solar face */}
            <path d="M-14 -6 Q-9 -12 -4 -6 M4 -6 Q9 -12 14 -6" fill="none" stroke="#854d0e" strokeWidth="2.2" strokeLinecap="round" />
            <path d="M-10 10 Q0 20 10 10" fill="none" stroke="#854d0e" strokeWidth="2.2" strokeLinecap="round" />
            <circle cx="-16" cy="4" r="4" fill="#f97316" opacity="0.35" />
            <circle cx="16" cy="4" r="4" fill="#f97316" opacity="0.35" />
          </g>
        </g>
      );

    case 32: // Moon 月亮
      return (
        <g>
          <rect x="26" y="72" width="148" height="154" rx="8" fill="#182747" />
          {/* Crescent moon */}
          <path
            d="M112 96 A38 38 0 1 0 132 162 A28 28 0 1 1 112 96 Z"
            fill="#f5dfa0"
            stroke="#c99c3c"
            strokeWidth="1.6"
          />
          {/* Twinkling stars */}
          <circle cx="136" cy="96" r="2.4" fill="#fef08a" />
          <circle cx="152" cy="122" r="1.8" fill="#fef08a" />
          <circle cx="52" cy="108" r="2" fill="#fef08a" />
          <circle cx="62" cy="86" r="1.6" fill="#fff" />
          {/* Shimmering lake reflection */}
          <path d="M26 184 L174 184 L174 226 L26 226 Z" fill="#1f3a68" />
          <ellipse cx="100" cy="196" rx="34" ry="2.8" fill="#f5dfa0" opacity="0.6" />
          <ellipse cx="100" cy="206" rx="22" ry="2.2" fill="#f5dfa0" opacity="0.45" />
          <ellipse cx="100" cy="215" rx="12" ry="1.8" fill="#f5dfa0" opacity="0.35" />
        </g>
      );

    case 33: // Key 钥匙
      return (
        <g transform="translate(100 150) rotate(-36)">
          {/* Soft glow behind key */}
          <circle cx="-30" cy="0" r="28" fill={p.gold} opacity="0.18" />
          {/* Ornate trefoil bow */}
          <circle cx="-30" cy="0" r="24" fill="none" stroke="#b58122" strokeWidth="9" />
          <circle cx="-30" cy="0" r="24" fill="none" stroke="#f5d57a" strokeWidth="4" />
          <circle cx="-30" cy="0" r="10" fill={p.gold} opacity="0.35" />
          {/* Shaft */}
          <rect x="-8" y="-5" width="76" height="10" rx="3" fill="#c9932c" stroke="#634210" strokeWidth="1.4" />
          <rect x="-4" y="-2" width="68" height="3" fill="#fae299" opacity="0.7" />
          {/* Collar rings */}
          <rect x="0" y="-9" width="6" height="18" rx="2" fill="#e6b64c" stroke="#634210" strokeWidth="1" />
          {/* Intricate key bit teeth */}
          <path d="M44 5 L44 28 L52 28 L52 18 L58 18 L58 28 L66 28 L66 5 Z" fill="#c9932c" stroke="#634210" strokeWidth="1.4" />
          {/* Star glint */}
          <path d="M60 -18 L60 -4 M53 -11 L67 -11" stroke={p.gold} strokeWidth="2.4" strokeLinecap="round" />
        </g>
      );

    case 34: // Fish 鱼群
      return (
        <g>
          <rect x="26" y="72" width="148" height="154" rx="8" fill="#1e5370" opacity="0.9" />
          {/* Rippling rings & bubbles */}
          <circle cx="100" cy="150" r="54" fill="none" stroke="#85cce0" strokeWidth="1.4" strokeDasharray="8 6" opacity="0.5" />
          <circle cx="52" cy="108" r="5" fill="none" stroke="#d1f0fa" strokeWidth="1.4" />
          <circle cx="144" cy="112" r="4" fill="none" stroke="#d1f0fa" strokeWidth="1.3" />
          <circle cx="140" cy="196" r="5" fill="none" stroke="#d1f0fa" strokeWidth="1.3" />
          {/* Three circling shimmering fish */}
          {[
            { x: 102, y: 118, rot: -12, fill: '#f2954d', fin: '#fbd09e' },
            { x: 82, y: 162, rot: 162, fill: '#79b9d6', fin: '#cdeaf7' },
            { x: 120, y: 186, rot: 22, fill: '#e6be57', fin: '#fae6a8' },
          ].map((f, i) => (
            <g key={i} transform={`translate(${f.x} ${f.y}) rotate(${f.rot})`}>
              <polygon points="-22,0 -38,-12 -34,0 -38,12" fill={f.fin} stroke={strokeInk} strokeWidth="1.1" />
              <ellipse cx="0" cy="0" rx="24" ry="11" fill={f.fill} stroke={strokeInk} strokeWidth="1.4" />
              <circle cx="14" cy="-3" r="2.2" fill="#111" />
              <path d="M2 -10 Q-6 -20 -12 -10" fill={f.fin} stroke={strokeInk} strokeWidth="1" />
            </g>
          ))}
        </g>
      );

    case 35: // Anchor 船锚
      return (
        <g>
          <path d="M24 196 Q54 184 84 196 T144 196 T176 196 L176 230 L24 230 Z" fill="#2c6392" opacity="0.82" />
          {/* Entwined rope */}
          <path
            d="M100 94 C132 96 130 132 100 144 C70 156 66 192 98 202"
            fill="none"
            stroke="#d4b179"
            strokeWidth="6"
            strokeDasharray="6 3"
            strokeLinecap="round"
          />
          {/* Heavy maritime anchor */}
          <g fill="#4c5a6e" stroke={strokeInk} strokeWidth="2">
            <circle cx="100" cy="96" r="10" fill="none" stroke="#4c5a6e" strokeWidth="6" />
            <rect x="94" y="104" width="12" height="90" rx="3" />
            <rect x="64" y="118" width="72" height="10" rx="4" />
            <path d="M48 164 C52 204 82 214 100 214 C118 214 148 204 152 164 L142 164 C138 190 116 202 100 202 C84 202 62 190 58 164 Z" />
            {/* Fluke arrowheads */}
            <polygon points="44,164 58,154 62,172" />
            <polygon points="156,164 142,154 138,172" />
          </g>
        </g>
      );

    case 36: // Cross 十字架
    default:
      return (
        <g>
          {/* Radiant breaking light behind cross */}
          <circle cx="100" cy="128" r="56" fill={p.gold} opacity="0.2" />
          {[0, 45, 90, 135, 180, 225, 270, 315].map((d) => (
            <line key={d} x1="100" y1="78" x2="100" y2="96" stroke={p.gold} strokeWidth="2.2" transform={`rotate(${d} 100 128)`} opacity="0.6" />
          ))}
          {/* Rocky hill base */}
          <path d="M36 226 Q100 180 164 226 Z" fill="#5e574e" stroke={strokeInk} strokeWidth="1.6" />
          {/* Heavy stone/timber Latin cross */}
          <rect x="90" y="88" width="20" height="118" rx="2" fill="#4f3d33" stroke={p.gold} strokeWidth="1.8" />
          <rect x="58" y="114" width="84" height="20" rx="2" fill="#4f3d33" stroke={p.gold} strokeWidth="1.8" />
          <line x1="100" y1="96" x2="100" y2="196" stroke="#856857" strokeWidth="2" />
          <line x1="66" y1="124" x2="134" y2="124" stroke="#856857" strokeWidth="2" />
        </g>
      );
  }
};

export const LenormandCardFace: React.FC<LenormandCardFaceProps> = ({
  cardId,
  styleId,
  compact = false,
  className = '',
}) => {
  const uid = useId().replace(/:/g, '');
  const meta = getLenormandCardMeta(cardId);
  const p = LENORMAND_PALETTES[styleId];
  const padded = String(meta.id).padStart(2, '0');

  return (
    <svg
      viewBox="0 0 200 300"
      className={`w-full h-full block rounded-[inherit] ${className}`}
      role="img"
      aria-label={`雷诺曼第 ${meta.id} 号 ${meta.nameZh} ${meta.playingCard.label}`}
    >
      <defs>
        <linearGradient id={`lbg-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={p.artBgTop} />
          <stop offset="100%" stopColor={p.artBgBottom} />
        </linearGradient>
        <linearGradient id={`lgold-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#f5de98" />
          <stop offset="50%" stopColor="#cfa34e" />
          <stop offset="100%" stopColor="#946a22" />
        </linearGradient>
        <clipPath id={`lart-${uid}`}>
          <rect x="20" y="68" width="160" height="164" rx={styleId === 'gilded-reverie' ? 10 : 4} />
        </clipPath>
      </defs>

      {/* Card paper / velvet base */}
      <rect width="200" height="300" rx="12" fill={p.outer} />

      {/* Outer & inner frames */}
      <rect
        x="8"
        y="8"
        width="184"
        height="284"
        rx="8"
        fill="none"
        stroke={styleId === 'gilded-reverie' ? `url(#lgold-${uid})` : p.frameOuter}
        strokeWidth={styleId === 'gilded-reverie' ? 2.6 : 2.2}
      />
      <rect
        x="13"
        y="13"
        width="174"
        height="274"
        rx="5.5"
        fill="none"
        stroke={p.frameInner}
        strokeWidth="1"
        strokeOpacity="0.82"
      />

      {/* Edition corner ornaments */}
      {(styleId === 'red-owl' || styleId === 'dondorf-1880' || styleId === 'gilded-reverie') && (
        <g stroke={styleId === 'gilded-reverie' ? p.gold : p.frameInner} strokeWidth="1.2" fill="none">
          {[
            [15, 15, 1, 1],
            [185, 15, -1, 1],
            [15, 285, 1, -1],
            [185, 285, -1, -1],
          ].map(([x, y, sx, sy], idx) => (
            <path
              key={idx}
              d={
                styleId === 'gilded-reverie'
                  ? 'M0 22 C0 8 8 0 22 0 M4 14 Q10 10 14 4'
                  : 'M0 16 Q0 0 16 0 M4 10 A6 6 0 0 1 10 4'
              }
              transform={`translate(${x} ${y}) scale(${sx} ${sy})`}
            />
          ))}
        </g>
      )}

      {/* Top left card number */}
      <text
        x="22"
        y="46"
        fontSize="26"
        fontWeight="700"
        fontFamily='Georgia, "Times New Roman", serif'
        fill={p.numColor}
      >
        {padded}
      </text>

      {/* Red Owl classical 4-char motto ribbon */}
      {styleId === 'red-owl' && !compact && (
        <g>
          <rect
            x="60"
            y="24"
            width="80"
            height="22"
            rx="11"
            fill="#8c2228"
            stroke={p.gold}
            strokeWidth="1"
          />
          <text
            x="100"
            y="39"
            textAnchor="middle"
            fontSize="11"
            fontWeight="600"
            letterSpacing="2"
            fontFamily='"Songti SC", Georgia, serif'
            fill="#fdf5e3"
          >
            {meta.motto}
          </text>
        </g>
      )}

      {/* Subtle top divider for Dondorf / Gilded */}
      {(styleId === 'blue-owl' || styleId === 'dondorf-1880' || styleId === 'gilded-reverie') && !compact && (
        <text
          x="100"
          y="42"
          textAnchor="middle"
          fontSize="10"
          letterSpacing="1.6"
          fontFamily="Georgia, serif"
          fill={p.subText}
          opacity="0.85"
        >
          {meta.playingCard.label}
        </text>
      )}

      {/* Authentic top-right miniature playing card inset */}
      <PlayingCardInset suit={meta.playingCard.suit} rank={meta.playingCard.rank} p={p} />

      {/* Central illustration panel */}
      <g clipPath={`url(#lart-${uid})`}>
        <rect x="20" y="68" width="160" height="164" fill={`url(#lbg-${uid})`} />
        <LenormandSubject cardId={meta.id} p={p} />
      </g>
      <rect
        x="20"
        y="68"
        width="160"
        height="164"
        rx={styleId === 'gilded-reverie' ? 10 : 4}
        fill="none"
        stroke={styleId === 'gilded-reverie' ? `url(#lgold-${uid})` : p.frameOuter}
        strokeWidth="1.5"
      />

      {/* Bottom bilingual banner */}
      <rect
        x="20"
        y="241"
        width="160"
        height="39"
        rx="4"
        fill={p.bannerBg}
        stroke={p.frameInner}
        strokeWidth="1.1"
      />
      <text
        x="100"
        y={compact ? 267 : 261}
        textAnchor="middle"
        fontSize={compact ? 19 : 17}
        fontWeight="700"
        letterSpacing="2"
        fontFamily='"Songti SC", "PingFang SC", Georgia, serif'
        fill={p.bannerText}
      >
        {meta.nameZh}
      </text>
      {!compact && (
        <text
          x="100"
          y="274"
          textAnchor="middle"
          fontSize="8.6"
          fontWeight="600"
          letterSpacing="1.6"
          fontFamily="Georgia, serif"
          fill={p.subText}
        >
          {meta.nameEn.toUpperCase()}
        </text>
      )}
    </svg>
  );
};

/** Symmetric miniature owl emblem shared by Blue Owl and Red Owl backs */
const OwlEmblem: React.FC<{ bg: string; fg: string; accent: string }> = ({ bg, fg, accent }) => (
  <g transform="translate(100 150)">
    <ellipse cx="0" cy="0" rx="34" ry="48" fill={bg} stroke={fg} strokeWidth="2.4" />
    <ellipse cx="0" cy="0" rx="28" ry="42" fill="none" stroke={accent} strokeWidth="1" strokeDasharray="3 2.5" />
    {/* Wing silhouette */}
    <ellipse cx="0" cy="10" rx="18" ry="22" fill={fg} />
    <path d="M-14 2 C-24 14 -18 28 -8 30 M14 2 C24 14 18 28 8 30" fill="none" stroke={fg} strokeWidth="3.5" strokeLinecap="round" />
    {/* Owl head & ear tufts */}
    <circle cx="0" cy="-12" r="14" fill={fg} />
    <polygon points="-12,-20 -16,-30 -4,-23" fill={fg} />
    <polygon points="12,-20 16,-30 4,-23" fill={fg} />
    {/* Bright eyes & beak */}
    <circle cx="-5.5" cy="-13" r="4.6" fill={bg} />
    <circle cx="5.5" cy="-13" r="4.6" fill={bg} />
    <circle cx="-5.5" cy="-13" r="2.2" fill={accent} />
    <circle cx="5.5" cy="-13" r="2.2" fill={accent} />
    <polygon points="0,-10 -3,-5 3,-5" fill={accent} />
    {/* Feather chest chevrons */}
    <path d="M-7 8 L0 13 L7 8 M-8 16 L0 21 L8 16" fill="none" stroke={bg} strokeWidth="1.8" strokeLinecap="round" />
  </g>
);

export const LenormandCardBack: React.FC<LenormandCardBackProps> = ({ styleId, className = '' }) => {
  const uid = useId().replace(/:/g, '');

  switch (styleId) {
    case 'blue-owl':
      return (
        <svg viewBox="0 0 200 300" className={`w-full h-full block rounded-[inherit] ${className}`}>
          <defs>
            <pattern id={`boPat-${uid}`} width="20" height="20" patternUnits="userSpaceOnUse">
              <path d="M10 0 L20 10 L10 20 L0 10 Z" fill="none" stroke="#dbeafe" strokeOpacity="0.42" strokeWidth="1" />
              <circle cx="10" cy="10" r="2.6" fill="none" stroke="#ffffff" strokeOpacity="0.52" strokeWidth="0.9" />
              <circle cx="0" cy="0" r="1.4" fill="#bfdbfe" fillOpacity="0.6" />
              <circle cx="20" cy="20" r="1.4" fill="#bfdbfe" fillOpacity="0.6" />
            </pattern>
          </defs>
          <rect width="200" height="300" rx="12" fill="#fbf9f3" />
          <rect x="8" y="8" width="184" height="284" rx="8" fill="#1c3f73" />
          <rect x="13" y="13" width="174" height="274" rx="5.5" fill={`url(#boPat-${uid})`} stroke="#e2ecf7" strokeWidth="1.8" />
          <rect x="19" y="19" width="162" height="262" rx="4" fill="none" stroke="#93b8e3" strokeWidth="0.9" />
          <OwlEmblem bg="#16325c" fg="#f2f6fc" accent="#d9b25f" />
        </svg>
      );

    case 'red-owl':
      return (
        <svg viewBox="0 0 200 300" className={`w-full h-full block rounded-[inherit] ${className}`}>
          <defs>
            <pattern id={`roPat-${uid}`} width="20" height="20" patternUnits="userSpaceOnUse">
              <path d="M10 1 L19 10 L10 19 L1 10 Z" fill="none" stroke="#f9e6d0" strokeOpacity="0.42" strokeWidth="1" />
              <path d="M10 5 L15 10 L10 15 L5 10 Z" fill="#f9e6d0" fillOpacity="0.2" />
              <circle cx="0" cy="0" r="1.3" fill="#fde6c4" fillOpacity="0.55" />
            </pattern>
          </defs>
          <rect width="200" height="300" rx="12" fill="#faf4e8" />
          <rect x="8" y="8" width="184" height="284" rx="8" fill="#7d1c24" />
          <rect x="13" y="13" width="174" height="274" rx="5.5" fill={`url(#roPat-${uid})`} stroke="#f4e0c8" strokeWidth="1.8" />
          <rect x="19" y="19" width="162" height="262" rx="4" fill="none" stroke="#e2b494" strokeWidth="0.9" />
          <OwlEmblem bg="#5c1319" fg="#fbf0e0" accent="#e5b95e" />
        </svg>
      );

    case 'dondorf-1880':
      return (
        <svg viewBox="0 0 200 300" className={`w-full h-full block rounded-[inherit] ${className}`}>
          <defs>
            <pattern id={`ddPat-${uid}`} width="24" height="24" patternUnits="userSpaceOnUse">
              <path d="M12 0 Q18 6 24 12 Q18 18 12 24 Q6 18 0 12 Q6 6 12 0 Z" fill="none" stroke="#cfc2dc" strokeOpacity="0.35" strokeWidth="1" />
              <circle cx="12" cy="12" r="2.8" fill="none" stroke="#d9b76a" strokeOpacity="0.55" strokeWidth="0.9" />
            </pattern>
          </defs>
          <rect width="200" height="300" rx="12" fill="#f0e7d6" />
          <rect x="8" y="8" width="184" height="284" rx="8" fill="#483d5e" />
          <rect x="13" y="13" width="174" height="274" rx="5.5" fill={`url(#ddPat-${uid})`} stroke="#c9a555" strokeWidth="1.8" />
          {/* Central vintage diamond B·D monogram */}
          <g transform="translate(100 150)">
            <polygon points="0,-46 36,0 0,46 -36,0" fill="#352c47" stroke="#d9b76a" strokeWidth="2.4" />
            <polygon points="0,-38 29,0 0,38 -29,0" fill="none" stroke="#efe5d1" strokeWidth="0.9" />
            <text
              x="0"
              y="6"
              textAnchor="middle"
              fontSize="16"
              fontWeight="700"
              letterSpacing="2"
              fontFamily="Georgia, serif"
              fill="#f3dfaa"
            >
              B·D
            </text>
          </g>
        </svg>
      );

    case 'gilded-reverie':
    default:
      return (
        <svg viewBox="0 0 200 300" className={`w-full h-full block rounded-[inherit] ${className}`}>
          <defs>
            <linearGradient id={`grGold-${uid}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#f5de98" />
              <stop offset="50%" stopColor="#cfa34e" />
              <stop offset="100%" stopColor="#946a22" />
            </linearGradient>
            <radialGradient id={`grOrb-${uid}`} cx="50%" cy="50%" r="55%">
              <stop offset="0%" stopColor="#a62436" />
              <stop offset="65%" stopColor="#4f1220" />
              <stop offset="100%" stopColor="#121118" />
            </radialGradient>
          </defs>
          <rect width="200" height="300" rx="12" fill="#121118" />
          <rect x="8" y="8" width="184" height="284" rx="8" fill="none" stroke={`url(#grGold-${uid})`} strokeWidth="2.6" />
          <rect x="15" y="15" width="170" height="270" rx="5" fill="none" stroke="#a87a2a" strokeWidth="1" strokeDasharray="4 3" />
          {/* Sunburst rays from center */}
          <g transform="translate(100 150)">
            {Array.from({ length: 16 }).map((_, i) => (
              <line
                key={i}
                x1="0"
                y1="-32"
                x2="0"
                y2={i % 2 === 0 ? -98 : -74}
                stroke={`url(#grGold-${uid})`}
                strokeWidth={i % 2 === 0 ? 1.8 : 0.9}
                opacity={i % 2 === 0 ? 0.78 : 0.45}
                transform={`rotate(${i * 22.5})`}
              />
            ))}
            <polygon points="0,-54 42,0 0,54 -42,0" fill={`url(#grOrb-${uid})`} stroke={`url(#grGold-${uid})`} strokeWidth="2.4" />
            <circle cx="0" cy="0" r="18" fill="#18141f" stroke={`url(#grGold-${uid})`} strokeWidth="1.8" />
            <polygon points="0,-13 3.5,-3.5 13,0 3.5,3.5 0,13 -3.5,3.5 -13,0 -3.5,-3.5" fill="#f5de98" />
          </g>
        </svg>
      );
  }
};
