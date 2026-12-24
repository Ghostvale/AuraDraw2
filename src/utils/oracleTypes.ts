export type OracleSystemId =
  | 'auradraw'
  | 'huangdaxian'
  | 'guandi'
  | 'guanyin'
  | 'yuelao'
  | 'mazu'
  | 'zhuge';

export type FortuneTier =
  | 'shangshang'
  | 'shangji'
  | 'zhongji'
  | 'zhongping'
  | 'zhongxia'
  | 'xiaxia';

export type FortuneElement = '木' | '火' | '土' | '金' | '水';

export type AspectLevel = '旺' | '顺' | '平' | '缓' | '慎';

export type SignalTone = 'positive' | 'neutral' | 'caution';

export type FortuneTubeStyleId = 'wood' | 'vermilion' | 'jade' | 'ink';

export interface OracleOriginalBlock {
  label: string;
  content: string;
}

export interface OracleAllusion {
  title: string;
  story: string;
  meaning: string;
}

export interface OracleSignal {
  category: string;
  label: string;
  tone: SignalTone;
  detail: string;
}

export interface OracleAspectItem {
  key: string;
  label: string;
  level: AspectLevel;
  text: string;
}

export interface OracleFaqItem {
  q: string;
  a: string;
}

export interface OracleInterpretation {
  summary: string;
  plainMeaning: string;
  advice: string;
  aspects: OracleAspectItem[];
  dos: [string, string];
  donts: [string, string];
}

export interface OracleLot {
  systemId: OracleSystemId;
  id: number;
  codeLabel: string;
  tier: FortuneTier;
  tierLabel: string;
  title: string;
  subtitle?: string;
  poem: string[];
  keywords: [string, string, string];
  originalText: OracleOriginalBlock[];
  allusion: OracleAllusion;
  signals: OracleSignal[];
  interpretation: OracleInterpretation;
  faqs: OracleFaqItem[];
  closingNote: string;
}

export interface OracleSystemDataset {
  systemId: OracleSystemId;
  version: string;
  totalLots: number;
  lots: OracleLot[];
}

export interface OracleSystemMeta {
  id: OracleSystemId;
  name: string;
  shortName: string;
  totalLots: number;
  tagline: string;
  badgeText: string;
  focusAreas: string[];
  recommendedTubeStyle: FortuneTubeStyleId;
  accentColor: string;
  intro: string;
  origin: string;
  ritualGuide: string;
  tierGuide: string;
  signalDimensions: string[];
  commonFaqs: OracleFaqItem[];
}
