import {
  DEFAULT_ORACLE_SYSTEM_ID,
  getOracleSystemMeta,
  isOracleSystemId,
  ORACLE_SYSTEM_MAP,
  ORACLE_SYSTEMS,
} from '../data/oracleSystems';
import {
  clearOracleLoaderCache,
  getCachedOracleDataset,
  getCachedOracleLot,
  loadOracleDataset,
  loadOracleLot,
  ORACLE_DATA_VERSION,
  preloadOracleSystem,
} from './oracleLoader';
import type {
  AspectLevel,
  FortuneElement,
  FortuneTier,
  FortuneTubeStyleId,
  OracleAllusion,
  OracleAspectItem,
  OracleFaqItem,
  OracleInterpretation,
  OracleLot,
  OracleOriginalBlock,
  OracleSignal,
  OracleSystemDataset,
  OracleSystemId,
  OracleSystemMeta,
  SignalTone,
} from './oracleTypes';

export {
  clearOracleLoaderCache,
  DEFAULT_ORACLE_SYSTEM_ID,
  getCachedOracleDataset,
  getCachedOracleLot,
  getOracleSystemMeta,
  isOracleSystemId,
  loadOracleDataset,
  loadOracleLot,
  ORACLE_DATA_VERSION,
  ORACLE_SYSTEM_MAP,
  ORACLE_SYSTEMS,
  preloadOracleSystem,
};

export type {
  AspectLevel,
  FortuneElement,
  FortuneTier,
  FortuneTubeStyleId,
  OracleAllusion,
  OracleAspectItem,
  OracleFaqItem,
  OracleInterpretation,
  OracleLot,
  OracleOriginalBlock,
  OracleSignal,
  OracleSystemDataset,
  OracleSystemId,
  OracleSystemMeta,
  SignalTone,
};

export const TOTAL_FORTUNE_LOTS = 60;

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
    subtitle: '老竹铜箍 · 朱砂签',
    swatch: '#7c4724',
    accent: '#e0b464',
  },
  {
    id: 'vermilion',
    label: '朱漆庙堂',
    subtitle: '大漆回纹 · 鎏金签',
    swatch: '#9e1f17',
    accent: '#f6cf77',
  },
  {
    id: 'jade',
    label: '青玉素雅',
    subtitle: '冰裂青瓷 · 翠釉签',
    swatch: '#3e7a6b',
    accent: '#bce8da',
  },
  {
    id: 'ink',
    label: '玄漆金纹',
    subtitle: '玄墨错金 · 暗金签',
    swatch: '#1f232b',
    accent: '#e6c373',
  },
] as const;

export const DEFAULT_FORTUNE_TUBE_STYLE: FortuneTubeStyleId = 'wood';

export const ASPECT_LABELS: Record<
  'career' | 'wealth' | 'love' | 'study' | 'health' | 'travel',
  string
> = {
  career: '事业',
  wealth: '财运',
  love: '感情',
  study: '学业',
  health: '健康',
  travel: '出行',
};

/** 解析 `#/divination/lots/<systemId>/<lotNo>`（及旧版 `#/divination/lots/<lotNo>`）和可选 `?rec=<id>` */
export function parseDivinationLotHash(
  hash: string
): { systemId: OracleSystemId; lotNo: number; recordId?: string } | null {
  const trimmed = hash.trim().replace(/^#\/?/, '');
  const qIndex = trimmed.indexOf('?');
  const pathPart = (qIndex >= 0 ? trimmed.slice(0, qIndex) : trimmed).replace(/\/+$/, '');
  const queryPart = qIndex >= 0 ? trimmed.slice(qIndex + 1) : '';

  let systemId: OracleSystemId;
  let lotNoStr: string;

  const newMatch = /^divination\/lots\/([a-z0-9-]+)\/(\d+)$/.exec(pathPart);
  if (newMatch) {
    const candidateSystem = newMatch[1];
    if (!isOracleSystemId(candidateSystem)) return null;
    systemId = candidateSystem;
    lotNoStr = newMatch[2];
  } else {
    const legacyMatch = /^divination\/lots\/(\d+)$/.exec(pathPart);
    if (!legacyMatch) return null;
    systemId = DEFAULT_ORACLE_SYSTEM_ID;
    lotNoStr = legacyMatch[1];
  }

  const lotNo = Number(lotNoStr);
  const maxLots = ORACLE_SYSTEM_MAP[systemId].totalLots;
  if (!Number.isInteger(lotNo) || lotNo < 1 || lotNo > maxLots) {
    return null;
  }

  if (queryPart) {
    const params = new URLSearchParams(queryPart);
    const rec = params.get('rec');
    if (rec && rec.trim().length > 0) {
      return { systemId, lotNo, recordId: rec };
    }
  }
  return { systemId, lotNo };
}

/** 构造独立解签页面 Hash 路由（同时兼容旧版 `(lotNo, recordId?)` 调用） */
export function buildDivinationLotHash(
  systemId: OracleSystemId,
  lotNo: number,
  recordId?: string
): string;
export function buildDivinationLotHash(lotNo: number, recordId?: string): string;
export function buildDivinationLotHash(
  systemIdOrLotNo: OracleSystemId | number,
  lotNoOrRecordId?: number | string,
  recordId?: string
): string {
  if (typeof systemIdOrLotNo === 'number') {
    const base = `#/divination/lots/${systemIdOrLotNo}`;
    if (typeof lotNoOrRecordId === 'string' && lotNoOrRecordId.trim().length > 0) {
      return `${base}?rec=${encodeURIComponent(lotNoOrRecordId)}`;
    }
    return base;
  }

  const base = `#/divination/lots/${systemIdOrLotNo}/${lotNoOrRecordId}`;
  if (recordId && recordId.trim().length > 0) {
    return `${base}?rec=${encodeURIComponent(recordId)}`;
  }
  return base;
}
