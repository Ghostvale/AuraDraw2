import type {
  DeckIntroDef,
  LenormandCardMeta,
  LenormandSpreadDef,
  LenormandSpreadId,
} from '../utils/divinationTypes';

/** 雷诺曼原版卡面宽高比单一真源（1799《希望之戏》实测 500×635–690，中位数 500×672，牌背 500×672） */
export const LENORMAND_CARD_ASPECT = '500 / 672';

export const LENORMAND_CARD_BACK_URL = '/images/divination/lenormand/back.webp';

export const LENORMAND_DECK_EDITION = {
  label: '1799 古版原图',
  title: '1799 纽伦堡《希望之戏》原版（Das Spiel der Hoffnung）',
  description:
    '采用 1799 年纽伦堡 Johann Kaspar Hechtel 初版《希望之戏》（大英博物馆公版馆藏）高清原图，保留手绘铜版画、编号与德法双花色角标；牌背配 1816 年欧洲古董蓝点花格 tarotée 纸牌原版纹样。',
} as const;

export function getLenormandCardImageUrl(id: number): string {
  if (!Number.isInteger(id) || id < 1 || id > 36) {
    throw new Error(`无效雷诺曼牌编号：${id}（有效范围 1–36）。`);
  }
  return `/images/divination/lenormand/card-${String(id).padStart(2, '0')}.webp`;
}

export const LENORMAND_INTRO: DeckIntroDef = {
  title: '雷诺曼卡',
  subtitle: '36 张经典德式扑克对应体系 · 直白连读叙事',
  origin:
    '小雷诺曼卡（Petit Lenormand）渊源可追溯至 1799 年德国纽伦堡发行的《希望之戏》（Das Spiel der Hoffnung，大英博物馆公版馆藏），每张牌印有一枚日常意象与对应的 36 张扑克牌角标（A、6–10、J、Q、K × 四花色），本站直接呈现该套原版手绘铜版画高清扫描图。',
  principle:
    '与塔罗偏重心理原型不同，雷诺曼以现实事件为导向，核心读法是「两两相邻连读成句」：前牌作名词主体、后牌作形容词修饰，通过牌组极性（吉象 / 中性 / 警示）与对称镜像定位具体人物、事件与节奏。',
  usageTips: [
    '提问尽量具体清晰（如「近期这项合作将如何推进？」），便于相邻牌面直接组合成可读结论。',
    '阅读三牌、五牌或九宫格时，先抓枢纽中心牌定调，再依次读取相邻连读与对称镜像。',
    '本站雷诺曼全部抽牌与洗牌严格通过 RANDOM.ORG Signed API 大气真随机单次签名生成。',
  ],
  note: '正统雷诺曼体系没有正逆位之分，所有卡牌均以正向面貌解读，界面不提供正逆位开关。',
};

export const LENORMAND_SPREADS: readonly LenormandSpreadDef[] = [
  {
    id: 'single',
    name: '单卡聚焦',
    cardCount: 1,
    tagline: '直指当下核心事件与极性',
    description: '抽取一张牌快速锁定问题焦点，配合其吉象 / 中性 / 警示极性与四字短箴给出清晰提示。',
    bestFor: ['每日重点提示', '快速确认事情氛围', '定位当前最显眼人物或主题'],
    restrictions: ['正统雷诺曼单卡偏重关键词点题，细节脉络建议改用三牌或五牌阵。'],
    slots: [
      { index: 0, label: '焦点', role: '当下核心人物、事件或氛围', x: 50, y: 50 },
    ],
    boardAspect: '4 / 3',
  },
  {
    id: 'line-3',
    name: '三牌线性句',
    cardCount: 3,
    tagline: '左至右连读成句 · 枢纽定调',
    description: '经典三牌连读阵：从左到右组成完整短句，中间牌为枢纽核心，左右两牌形成首尾呼应镜像。',
    bestFor: ['具体事件走向与回应', '二到四周短期进展', '判断一件事如何展开与落点'],
    restrictions: ['按左→右顺序组合「名词 + 修饰」读取，勿孤立割裂单张解释。'],
    slots: [
      { index: 0, label: '起势', role: '事件起点与主语背景', x: 18, y: 50 },
      { index: 1, label: '枢纽', role: '当下核心动作与转折', x: 50, y: 50 },
      { index: 2, label: '落点', role: '演变结果与修饰方向', x: 82, y: 50 },
    ],
    boardAspect: '16 / 9',
  },
  {
    id: 'line-5',
    name: '五牌对称阵',
    cardCount: 5,
    tagline: '核心枢纽 · 相邻链 · 双层镜像',
    description: '横向等距展开五张牌，正中第 3 张定调全局；相邻两两串成四段叙述链，外缘 [1↔5] 与近因 [2↔4] 互为镜像。',
    bestFor: ['追踪复杂事件多步演变', '兼顾近因与外围干扰因素', '需要更完整细节的阶段占问'],
    restrictions: ['建议先看中心牌，再读相邻链，最后用镜像对校对前后呼应关系。'],
    slots: [
      { index: 0, label: '远因', role: '外缘起点（与第 5 张互为镜像）', x: 10, y: 50 },
      { index: 1, label: '近因', role: '直接推动（与第 4 张互为镜像）', x: 30, y: 50 },
      { index: 2, label: '核心', role: '整个阵面的中心主题', x: 50, y: 50 },
      { index: 3, label: '演化', role: '紧接推进（与第 2 张互为镜像）', x: 70, y: 50 },
      { index: 4, label: '前景', role: '阶段落点（与第 1 张互为镜像）', x: 90, y: 50 },
    ],
    boardAspect: '16 / 7',
  },
  {
    id: 'box-9',
    name: '九宫格 3×3',
    cardCount: 9,
    tagline: '立体全景 · 行列对角与四角框架',
    description: '雷诺曼最具代表性的全景牌阵：中心牌定核心，横三行读心理/现实/根基，竖三列读过去/现在/未来，双对角线与四角总框架勾勒全局。',
    bestFor: ['全景评估一项重要计划', '深入拆解关系与多方局势', '月度或季度综合局势梳理'],
    restrictions: ['信息量丰富，建议按「中心 → 三行 → 三列 → 双对角 → 四角」分层阅读。'],
    slots: [
      { index: 0, label: '意识 · 过去', role: '过往想法与潜在动机', x: 18, y: 18 },
      { index: 1, label: '意识 · 现在', role: '此刻念头与关注焦点', x: 50, y: 18 },
      { index: 2, label: '意识 · 未来', role: '即将浮现的预期走向', x: 82, y: 18 },
      { index: 3, label: '现实 · 过去', role: '已经发生的实际事件', x: 18, y: 50 },
      { index: 4, label: '中心 · 核心', role: '全盘最核心的事件枢纽', x: 50, y: 50 },
      { index: 5, label: '现实 · 未来', role: '即将落地的现实发展', x: 82, y: 50 },
      { index: 6, label: '根基 · 过去', role: '隐藏前提或既定条件', x: 18, y: 82 },
      { index: 7, label: '根基 · 现在', role: '脚下基础与暗中支撑', x: 50, y: 82 },
      { index: 8, label: '根基 · 未来', role: '最终沉淀与长远结果', x: 82, y: 82 },
    ],
    boardAspect: '1 / 1',
  },
] as const;

export const LENORMAND_CARDS_META: readonly LenormandCardMeta[] = [
  { id: 1, nameZh: '骑士', nameEn: 'Rider', playingCard: { suit: 'hearts', rank: '9', label: '9♥' }, polarity: 'positive', motto: '捷报将至' },
  { id: 2, nameZh: '四叶草', nameEn: 'Clover', playingCard: { suit: 'diamonds', rank: '6', label: '6♦' }, polarity: 'positive', motto: '巧遇佳运' },
  { id: 3, nameZh: '帆船', nameEn: 'Ship', playingCard: { suit: 'spades', rank: '10', label: '10♠' }, polarity: 'neutral', motto: '乘风远航' },
  { id: 4, nameZh: '房屋', nameEn: 'House', playingCard: { suit: 'hearts', rank: 'K', label: 'K♥' }, polarity: 'positive', motto: '家宅安稳' },
  { id: 5, nameZh: '大树', nameEn: 'Tree', playingCard: { suit: 'hearts', rank: '7', label: '7♥' }, polarity: 'neutral', motto: '深根缓长' },
  { id: 6, nameZh: '云雾', nameEn: 'Clouds', playingCard: { suit: 'clubs', rank: 'K', label: 'K♣' }, polarity: 'negative', motto: '雾散见晴' },
  { id: 7, nameZh: '毒蛇', nameEn: 'Snake', playingCard: { suit: 'clubs', rank: 'Q', label: 'Q♣' }, polarity: 'negative', motto: '曲径防狡' },
  { id: 8, nameZh: '棺材', nameEn: 'Coffin', playingCard: { suit: 'diamonds', rank: '9', label: '9♦' }, polarity: 'negative', motto: '终局蛰伏' },
  { id: 9, nameZh: '花束', nameEn: 'Bouquet', playingCard: { suit: 'spades', rank: 'Q', label: 'Q♠' }, polarity: 'positive', motto: '惠赠怡然' },
  { id: 10, nameZh: '镰刀', nameEn: 'Scythe', playingCard: { suit: 'diamonds', rank: 'J', label: 'J♦' }, polarity: 'negative', motto: '锋利断舍' },
  { id: 11, nameZh: '鞭子', nameEn: 'Whip', playingCard: { suit: 'clubs', rank: 'J', label: 'J♣' }, polarity: 'negative', motto: '争执反复' },
  { id: 12, nameZh: '鸟儿', nameEn: 'Birds', playingCard: { suit: 'diamonds', rank: '7', label: '7♦' }, polarity: 'neutral', motto: '雀语纷纷' },
  { id: 13, nameZh: '孩童', nameEn: 'Child', playingCard: { suit: 'spades', rank: 'J', label: 'J♠' }, polarity: 'neutral', motto: '初心萌发' },
  { id: 14, nameZh: '狐狸', nameEn: 'Fox', playingCard: { suit: 'clubs', rank: '9', label: '9♣' }, polarity: 'negative', motto: '谨防巧伪' },
  { id: 15, nameZh: '熊', nameEn: 'Bear', playingCard: { suit: 'clubs', rank: '10', label: '10♣' }, polarity: 'neutral', motto: '厚重掌权' },
  { id: 16, nameZh: '星星', nameEn: 'Stars', playingCard: { suit: 'hearts', rank: '6', label: '6♥' }, polarity: 'positive', motto: '星辉引路' },
  { id: 17, nameZh: '鹳鸟', nameEn: 'Stork', playingCard: { suit: 'hearts', rank: 'Q', label: 'Q♥' }, polarity: 'positive', motto: '换羽更新' },
  { id: 18, nameZh: '忠犬', nameEn: 'Dog', playingCard: { suit: 'hearts', rank: '10', label: '10♥' }, polarity: 'positive', motto: '笃信相随' },
  { id: 19, nameZh: '高塔', nameEn: 'Tower', playingCard: { suit: 'spades', rank: '6', label: '6♠' }, polarity: 'neutral', motto: '巍立自持' },
  { id: 20, nameZh: '花园', nameEn: 'Garden', playingCard: { suit: 'spades', rank: '8', label: '8♠' }, polarity: 'neutral', motto: '广结雅集' },
  { id: 21, nameZh: '高山', nameEn: 'Mountain', playingCard: { suit: 'clubs', rank: '8', label: '8♣' }, polarity: 'negative', motto: '险峰阻道' },
  { id: 22, nameZh: '十字路口', nameEn: 'Crossroads', playingCard: { suit: 'diamonds', rank: 'Q', label: 'Q♦' }, polarity: 'neutral', motto: '歧途择向' },
  { id: 23, nameZh: '老鼠', nameEn: 'Mice', playingCard: { suit: 'clubs', rank: '7', label: '7♣' }, polarity: 'negative', motto: '微损渐蚀' },
  { id: 24, nameZh: '爱心', nameEn: 'Heart', playingCard: { suit: 'hearts', rank: 'J', label: 'J♥' }, polarity: 'positive', motto: '诚心相契' },
  { id: 25, nameZh: '戒指', nameEn: 'Ring', playingCard: { suit: 'clubs', rank: 'A', label: 'A♣' }, polarity: 'positive', motto: '信约既定' },
  { id: 26, nameZh: '书本', nameEn: 'Book', playingCard: { suit: 'diamonds', rank: '10', label: '10♦' }, polarity: 'neutral', motto: '藏卷待启' },
  { id: 27, nameZh: '信件', nameEn: 'Letter', playingCard: { suit: 'spades', rank: '7', label: '7♠' }, polarity: 'neutral', motto: '纸短情真' },
  { id: 28, nameZh: '绅士', nameEn: 'Man', playingCard: { suit: 'hearts', rank: 'A', label: 'A♥' }, polarity: 'neutral', motto: '君子当庭' },
  { id: 29, nameZh: '淑女', nameEn: 'Woman', playingCard: { suit: 'spades', rank: 'A', label: 'A♠' }, polarity: 'neutral', motto: '佳人临席' },
  { id: 30, nameZh: '百合', nameEn: 'Lily', playingCard: { suit: 'spades', rank: 'K', label: 'K♠' }, polarity: 'positive', motto: '清雅致远' },
  { id: 31, nameZh: '太阳', nameEn: 'Sun', playingCard: { suit: 'diamonds', rank: 'A', label: 'A♦' }, polarity: 'positive', motto: '旭日大成' },
  { id: 32, nameZh: '月亮', nameEn: 'Moon', playingCard: { suit: 'hearts', rank: '8', label: '8♥' }, polarity: 'positive', motto: '清辉扬名' },
  { id: 33, nameZh: '钥匙', nameEn: 'Key', playingCard: { suit: 'diamonds', rank: '8', label: '8♦' }, polarity: 'positive', motto: '破局启门' },
  { id: 34, nameZh: '鱼群', nameEn: 'Fish', playingCard: { suit: 'diamonds', rank: 'K', label: 'K♦' }, polarity: 'positive', motto: '财源丰沛' },
  { id: 35, nameZh: '船锚', nameEn: 'Anchor', playingCard: { suit: 'spades', rank: '9', label: '9♠' }, polarity: 'positive', motto: '稳如磐石' },
  { id: 36, nameZh: '十字架', nameEn: 'Cross', playingCard: { suit: 'clubs', rank: '6', label: '6♣' }, polarity: 'negative', motto: '负重淬心' },
] as const;

const LENORMAND_CARD_MAP = new Map<number, LenormandCardMeta>(
  LENORMAND_CARDS_META.map((card) => [card.id, card])
);

const LENORMAND_SPREAD_MAP = new Map<LenormandSpreadId, LenormandSpreadDef>(
  LENORMAND_SPREADS.map((spread) => [spread.id, spread])
);

export function getLenormandCardMeta(id: number): LenormandCardMeta {
  const found = LENORMAND_CARD_MAP.get(id);
  if (!found) {
    throw new Error(`无效雷诺曼牌编号：${id}（有效范围 1–36）。`);
  }
  return found;
}

export function getLenormandSpread(id: LenormandSpreadId): LenormandSpreadDef {
  const found = LENORMAND_SPREAD_MAP.get(id);
  if (!found) {
    throw new Error(`未知雷诺曼牌阵：${String(id)}。`);
  }
  return found;
}

export function isLenormandSpreadId(id: string): id is LenormandSpreadId {
  return LENORMAND_SPREAD_MAP.has(id as LenormandSpreadId);
}
