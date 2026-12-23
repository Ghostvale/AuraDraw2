import { FORTUNE_STICKS } from '../data/fortuneLots';

export const TOTAL_FORTUNE_LOTS = 60;

export type FortuneTier =
  | 'shangshang'
  | 'shangji'
  | 'zhongji'
  | 'zhongping'
  | 'zhongxia'
  | 'xiaxia';

export type FortuneElement = '木' | '火' | '土' | '金' | '水';

export type AspectLevel = '旺' | '顺' | '平' | '缓' | '慎';

export type FortuneTubeStyleId = 'wood' | 'vermilion' | 'jade' | 'ink';

export interface FortuneAspect {
  level: AspectLevel;
  text: string;
}

export interface FortuneStick {
  id: number;
  tier: FortuneTier;
  element: FortuneElement;
  title: string;
  poem: [string, string, string, string];
  keywords: [string, string, string];
  summary: string;
  plainMeaning: string;
  advice: string;
  aspects: {
    career: FortuneAspect;
    wealth: FortuneAspect;
    love: FortuneAspect;
    study: FortuneAspect;
    health: FortuneAspect;
    travel: FortuneAspect;
  };
  dos: [string, string];
  donts: [string, string];
  closingNote: string;
}

export interface FortuneTierMeta {
  id: FortuneTier;
  label: string;
  shortLabel: string;
  count: number;
  accentColor: string;
  toneHint: string;
}

export const FORTUNE_TIER_META: Record<FortuneTier, FortuneTierMeta> = {
  shangshang: {
    id: 'shangshang',
    label: '上上',
    shortLabel: '上上',
    count: 6,
    accentColor: '#b91c1c',
    toneHint: '稀缺顺势 · 宜果断落子',
  },
  shangji: {
    id: 'shangji',
    label: '上吉',
    shortLabel: '上吉',
    count: 12,
    accentColor: '#d97706',
    toneHint: '得助明朗 · 可稳步推进',
  },
  zhongji: {
    id: 'zhongji',
    label: '中吉',
    shortLabel: '中吉',
    count: 15,
    accentColor: '#0f766e',
    toneHint: '稳中有进 · 小成可期',
  },
  zhongping: {
    id: 'zhongping',
    label: '中平',
    shortLabel: '中平',
    count: 15,
    accentColor: '#475569',
    toneHint: '守常蓄势 · 静待时机',
  },
  zhongxia: {
    id: 'zhongxia',
    label: '中下',
    shortLabel: '中下',
    count: 9,
    accentColor: '#9a5b2c',
    toneHint: '略有波折 · 宜复盘缓行',
  },
  xiaxia: {
    id: 'xiaxia',
    label: '下下',
    shortLabel: '下下',
    count: 3,
    accentColor: '#334155',
    toneHint: '暂避风浪 · 止损待转机',
  },
};

export interface FortuneTubeStyleMeta {
  id: FortuneTubeStyleId;
  label: string;
  subtitle: string;
  swatch: string;
  accent: string;
}

export const FORTUNE_TUBE_STYLES: readonly FortuneTubeStyleMeta[] = [
  {
    id: 'wood',
    label: '经典竹木',
    subtitle: '暖檀木纹 · 朱砂签头',
    swatch: '#8b5a2b',
    accent: '#b91c1c',
  },
  {
    id: 'vermilion',
    label: '朱漆庙堂',
    subtitle: '丹漆描金 · 鎏金束腰',
    swatch: '#9f2a22',
    accent: '#d4a24c',
  },
  {
    id: 'jade',
    label: '青玉素雅',
    subtitle: '青瓷玉色 · 墨绿签头',
    swatch: '#3e6e68',
    accent: '#1f4e46',
  },
  {
    id: 'ink',
    label: '玄漆金纹',
    subtitle: '玄墨漆器 · 暗金签条',
    swatch: '#262930',
    accent: '#c9a24b',
  },
] as const;

export const DEFAULT_FORTUNE_TUBE_STYLE: FortuneTubeStyleId = 'wood';

export const ASPECT_LABELS: Record<keyof FortuneStick['aspects'], string> = {
  career: '事业',
  wealth: '财运',
  love: '感情',
  study: '学业',
  health: '健康',
  travel: '出行',
};

/** 校验 1..60 整数并确定性返回对应签文 */
export function getFortuneStick(lotNo: number): FortuneStick | null {
  if (!Number.isInteger(lotNo) || lotNo < 1 || lotNo > TOTAL_FORTUNE_LOTS) {
    return null;
  }
  return FORTUNE_STICKS[lotNo - 1] ?? null;
}

/** 解析 `#/divination/lots/<lotNo>` 及可选 `?rec=<id>` */
export function parseDivinationLotHash(
  hash: string
): { lotNo: number; recordId?: string } | null {
  const trimmed = hash.trim().replace(/^#\/?/, '');
  const qIndex = trimmed.indexOf('?');
  const pathPart = (qIndex >= 0 ? trimmed.slice(0, qIndex) : trimmed).replace(/\/+$/, '');
  const queryPart = qIndex >= 0 ? trimmed.slice(qIndex + 1) : '';

  const match = /^divination\/lots\/(\d+)$/.exec(pathPart);
  if (!match) return null;

  const lotNo = Number(match[1]);
  if (!Number.isInteger(lotNo) || lotNo < 1 || lotNo > TOTAL_FORTUNE_LOTS) {
    return null;
  }

  if (queryPart) {
    const params = new URLSearchParams(queryPart);
    const rec = params.get('rec');
    if (rec && rec.trim().length > 0) {
      return { lotNo, recordId: rec };
    }
  }
  return { lotNo };
}

/** 构造独立解签页面 Hash 路由 */
export function buildDivinationLotHash(lotNo: number, recordId?: string): string {
  const base = `#/divination/lots/${lotNo}`;
  if (recordId && recordId.trim().length > 0) {
    return `${base}?rec=${encodeURIComponent(recordId)}`;
  }
  return base;
}
