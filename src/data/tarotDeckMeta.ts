import type {
  DeckIntroDef,
  DeckStyleDef,
  TarotCardMeta,
  TarotSpreadDef,
  TarotSpreadId,
  TarotStyleId,
} from '../utils/divinationTypes';

export const DEFAULT_TAROT_STYLE_ID: TarotStyleId = 'rws-1909';

export const TAROT_INTRO: DeckIntroDef = {
  title: '塔罗牌',
  subtitle: '78 张原型象征体系 · 镜照潜意识与处境脉络',
  origin:
    '现代塔罗源自 15 世纪意大利宫廷纸牌，18 世纪末经法国神秘学者系统阐释，1909 年伦敦初版 Rider-Waite-Smith（韦特塔罗）由帕梅拉·科尔曼·史密斯为全部 56 张小阿卡那绘制叙事插画，确立了今日通行世界的视觉语言。',
  principle:
    '完整塔罗含 22 张大阿卡那（人生原型与转折课题）与 56 张小阿卡那（权杖·火/行动、圣杯·水/情感、宝剑·风/思维、星币·土/物质四组日常动态）。本站每次抽牌与洗牌均严格通过 RANDOM.ORG Signed API 大气真随机单次签名生成。',
  usageTips: [
    '提问宜聚焦于自身处境与可行动方向（如「我如何推进……」），避免单纯索要宿命式断言。',
    '抽牌前先确定牌阵与牌位含义（如二择一需预先锁定 A/B 选项），完成后不随意替换含义。',
    '正位展现能量的顺畅外显，逆位提示受阻、过度或转向内在觉察，并非简单等于「坏结果」。',
  ],
  note: '同一具体问题建议间隔一段时间再问，避免反复抽牌稀释直觉聚焦。',
};

export const TAROT_STYLES: readonly DeckStyleDef<TarotStyleId>[] = [
  {
    id: 'rws-1909',
    name: '原始韦特版',
    era: '1909',
    origin: '伦敦初版 Rider-Waite-Smith（Pamela Colman Smith）',
    frontDesc: '做旧羊皮纸底、双细黑墨框与复古手工平涂色，底栏铭牌并列英文与中文牌名。',
    backDesc: '初版经典 Roses & Lilies 深钴蓝底交错白玫瑰与百合纹格，180° 对称。',
    swatchColors: ['#f5ebd6', '#1f3b64', '#d9a441'],
  },
  {
    id: 'celestial-gold',
    name: '鎏金星空版',
    era: '经典星象系',
    origin: '靛蓝烫金星象塔罗谱系（Celestial / Golden Foil）',
    frontDesc: '午夜靛蓝渐变配烫金拱门线框、四角新月星芒与细星轨，顶部月相徽章标示罗马数字。',
    backDesc: '深空蓝底双层鎏金花丝框，中央 16 芒日月星盘与对称星轨环。',
    swatchColors: ['#0e162e', '#f5d78e', '#c8963e'],
  },
  {
    id: 'marseille-1760',
    name: '马赛古版',
    era: '1760 / 1930',
    origin: 'Nicolas Conver 木刻版 / B.P. Grimaud 标准版',
    frontDesc: '原白棉纸与粗黑木刻边框，高饱和朱红/钴蓝/铬黄四色平涂，小阿卡那呈现对称植物花色排布。',
    backDesc: 'Grimaud 经典巴黎蓝 tarotée 微菱格点阵配四角叶结与中央对称菱花。',
    swatchColors: ['#faf6ec', '#234b7a', '#c82824'],
  },
  {
    id: 'thoth-rosy',
    name: '托特蔷薇版',
    era: '1944',
    origin: 'Aleister Crowley & Frieda Harris《托特之书》',
    frontDesc: '灰绿羊皮纸外框与 Art Deco 阶梯切角框，棱镜斜射几何光束叠加元素与占星符印。',
    backDesc: '经典 Thelemic Rosy Cross 蔷薇十字，四元素色十字架与中央 22 瓣金红神秘玫瑰。',
    swatchColors: ['#d7d3c2', '#5b3a82', '#a62639'],
  },
] as const;

export const TAROT_SPREADS: readonly TarotSpreadDef[] = [
  {
    id: 'single',
    name: '单卡指引',
    cardCount: 1,
    tagline: '每日能量焦点与即时提醒',
    description: '从牌组中抽取一张核心指引牌，快速捕捉当下状态的主旋律与最值得关注的行动提示。',
    bestFor: ['每日运势与晨间觉察', '单一明确的是非倾向', '快速聚焦当下课题'],
    restrictions: ['信息维度精简，复杂多方关系建议改用三牌或五牌阵。'],
    slots: [
      { index: 0, label: '核心指引', role: '当下主旋律与核心建议', x: 50, y: 50 },
    ],
    boardAspect: '4 / 3',
  },
  {
    id: 'three-time',
    name: '时间之流',
    cardCount: 3,
    tagline: '过去 · 现在 · 未来的脉络演进',
    description: '经典三牌线性牌阵，以因果时间轴呈现事件如何形成、此刻面对什么以及接下来的发展倾向。',
    bestFor: ['梳理事件来龙去脉', '观察近 1–3 个月趋势', '复盘阶段性转折'],
    restrictions: ['「未来」为当前轨迹的延伸倾向，仍可随当下选择改变。'],
    slots: [
      { index: 0, label: '过去', role: '成因与既有积累', x: 18, y: 50 },
      { index: 1, label: '现在', role: '此刻处境与核心矛盾', x: 50, y: 50 },
      { index: 2, label: '未来', role: '照此发展之近期倾向', x: 82, y: 50 },
    ],
    boardAspect: '16 / 9',
  },
  {
    id: 'two-choices',
    name: '二择一牌阵',
    cardCount: 5,
    tagline: 'V 形分叉推演 A / B 两条路径',
    description: '底部锚定当下状态，左右分叉对照选择 A 与选择 B 各自的过程体验与阶段结果。',
    bestFor: ['两份工作或项目取舍', '留守与迁徙等互斥决策', '对比两种行动策略利弊'],
    restrictions: ['抽牌前须先明确锁定 A 与 B 各自含义，翻牌后不可互换解释。'],
    slots: [
      { index: 0, label: '现状', role: '提问者当下的真实立足点', x: 50, y: 80 },
      { index: 1, label: '选 A 过程', role: '走向路径 A 的经历与考验', x: 26, y: 50 },
      { index: 2, label: '选 B 过程', role: '走向路径 B 的经历与考验', x: 74, y: 50 },
      { index: 3, label: '选 A 结果', role: '路径 A 指向的阶段落点', x: 18, y: 20 },
      { index: 4, label: '选 B 结果', role: '路径 B 指向的阶段落点', x: 82, y: 20 },
    ],
    boardAspect: '5 / 4',
  },
  {
    id: 'four-seasons',
    name: '四季牌阵',
    cardCount: 5,
    tagline: '分 5 堆独立抽取 · 十字菱形季运',
    description: '将 78 张塔罗拆分为权杖、圣杯、宝剑、星币与大阿卡那 5 个独立牌堆分别洗抽，从行动、情感、思维、物质与季度核心五维展望未来一季。',
    bestFor: ['春分 / 夏至 / 秋分 / 冬至季度展望', '检视生活四大领域平衡度', '制定未来三个月重心规划'],
    restrictions: [
      '传统上建议在每年春分、夏至、秋分、冬至前后使用，以开启新一季运势观察。',
      '必须使用 78 张完整牌组并分 5 堆独立洗抽，不支持切换「仅 22 大牌」。',
    ],
    requiresFullDeck: true,
    grouped: true,
    slots: [
      {
        index: 0,
        label: '权杖 · 行动',
        role: '行动力、热情与外在推进',
        x: 50,
        y: 16,
        pool: { id: 'wands', label: '权杖堆 (14张)', minId: 22, maxId: 35, suit: 'wands' },
      },
      {
        index: 1,
        label: '圣杯 · 情感',
        role: '情绪流动、亲密与人际',
        x: 82,
        y: 50,
        pool: { id: 'cups', label: '圣杯堆 (14张)', minId: 36, maxId: 49, suit: 'cups' },
      },
      {
        index: 2,
        label: '宝剑 · 思维',
        role: '沟通决断、压力与洞察',
        x: 50,
        y: 84,
        pool: { id: 'swords', label: '宝剑堆 (14张)', minId: 50, maxId: 63, suit: 'swords' },
      },
      {
        index: 3,
        label: '星币 · 物质',
        role: '财务资源、工作与健康',
        x: 18,
        y: 50,
        pool: { id: 'pentacles', label: '星币堆 (14张)', minId: 64, maxId: 77, suit: 'pentacles' },
      },
      {
        index: 4,
        label: '大阿卡那 · 核心',
        role: '贯穿整个季度的主题课题',
        x: 50,
        y: 50,
        pool: { id: 'major', label: '大阿卡那堆 (22张)', minId: 0, maxId: 21, suit: 'major' },
      },
    ],
    boardAspect: '1 / 1',
  },
] as const;

const MAJOR_ARCANA_META: readonly TarotCardMeta[] = [
  { id: 0, arcana: 'major', suit: 'major', rank: 0, roman: '0', nameZh: '愚者', nameEn: 'The Fool', element: '风', shortMeaning: '新起点、自由与无畏探索' },
  { id: 1, arcana: 'major', suit: 'major', rank: 1, roman: 'I', nameZh: '魔术师', nameEn: 'The Magician', element: '风', shortMeaning: '显化意志、资源整合与行动力' },
  { id: 2, arcana: 'major', suit: 'major', rank: 2, roman: 'II', nameZh: '女祭司', nameEn: 'The High Priestess', element: '水', shortMeaning: '静观直觉、内在智慧与沉潜' },
  { id: 3, arcana: 'major', suit: 'major', rank: 3, roman: 'III', nameZh: '皇后', nameEn: 'The Empress', element: '土', shortMeaning: '丰饶滋养、创造力与包容' },
  { id: 4, arcana: 'major', suit: 'major', rank: 4, roman: 'IV', nameZh: '皇帝', nameEn: 'The Emperor', element: '火', shortMeaning: '秩序结构、担当权威与边界' },
  { id: 5, arcana: 'major', suit: 'major', rank: 5, roman: 'V', nameZh: '教皇', nameEn: 'The Hierophant', element: '土', shortMeaning: '传统传承、指引与共同信念' },
  { id: 6, arcana: 'major', suit: 'major', rank: 6, roman: 'VI', nameZh: '恋人', nameEn: 'The Lovers', element: '风', shortMeaning: '价值抉择、契合连结与承诺' },
  { id: 7, arcana: 'major', suit: 'major', rank: 7, roman: 'VII', nameZh: '战车', nameEn: 'The Chariot', element: '水', shortMeaning: '意志驾驭、突破阻滞与胜势' },
  { id: 8, arcana: 'major', suit: 'major', rank: 8, roman: 'VIII', nameZh: '力量', nameEn: 'Strength', element: '火', shortMeaning: '以柔克刚、勇气与情绪自律' },
  { id: 9, arcana: 'major', suit: 'major', rank: 9, roman: 'IX', nameZh: '隐士', nameEn: 'The Hermit', element: '土', shortMeaning: '独处反思、内省求真与明灯' },
  { id: 10, arcana: 'major', suit: 'major', rank: 10, roman: 'X', nameZh: '命运之轮', nameEn: 'Wheel of Fortune', element: '火', shortMeaning: '周期流转、机缘变化与顺势' },
  { id: 11, arcana: 'major', suit: 'major', rank: 11, roman: 'XI', nameZh: '正义', nameEn: 'Justice', element: '风', shortMeaning: '因果衡量、公正裁断与诚实' },
  { id: 12, arcana: 'major', suit: 'major', rank: 12, roman: 'XII', nameZh: '倒吊人', nameEn: 'The Hanged Man', element: '水', shortMeaning: '暂停换位、舍得与新视角' },
  { id: 13, arcana: 'major', suit: 'major', rank: 13, roman: 'XIII', nameZh: '死神', nameEn: 'Death', element: '水', shortMeaning: '终结旧局、蜕变与彻底更新' },
  { id: 14, arcana: 'major', suit: 'major', rank: 14, roman: 'XIV', nameZh: '节制', nameEn: 'Temperance', element: '火', shortMeaning: '调和融合、节度与耐心校准' },
  { id: 15, arcana: 'major', suit: 'major', rank: 15, roman: 'XV', nameZh: '恶魔', nameEn: 'The Devil', element: '土', shortMeaning: '执念束缚、欲望试探与觉察' },
  { id: 16, arcana: 'major', suit: 'major', rank: 16, roman: 'XVI', nameZh: '高塔', nameEn: 'The Tower', element: '火', shortMeaning: '骤变震荡、破除虚妄与重建' },
  { id: 17, arcana: 'major', suit: 'major', rank: 17, roman: 'XVII', nameZh: '星星', nameEn: 'The Star', element: '风', shortMeaning: '希望疗愈、灵感与宁静信心' },
  { id: 18, arcana: 'major', suit: 'major', rank: 18, roman: 'XVIII', nameZh: '月亮', nameEn: 'The Moon', element: '水', shortMeaning: '迷雾暗流、潜意识与直觉辨析' },
  { id: 19, arcana: 'major', suit: 'major', rank: 19, roman: 'XIX', nameZh: '太阳', nameEn: 'The Sun', element: '火', shortMeaning: '明朗喜悦、活力绽放与成功' },
  { id: 20, arcana: 'major', suit: 'major', rank: 20, roman: 'XX', nameZh: '审判', nameEn: 'Judgement', element: '火', shortMeaning: '觉醒召唤、复盘决断与新生' },
  { id: 21, arcana: 'major', suit: 'major', rank: 21, roman: 'XXI', nameZh: '世界', nameEn: 'The World', element: '土', shortMeaning: '圆满达成、整合与新循环' },
] as const;

const MINOR_RANKS = [
  { rank: 1, roman: 'A', zh: '王牌', en: 'Ace' },
  { rank: 2, roman: 'II', zh: '二', en: 'Two' },
  { rank: 3, roman: 'III', zh: '三', en: 'Three' },
  { rank: 4, roman: 'IV', zh: '四', en: 'Four' },
  { rank: 5, roman: 'V', zh: '五', en: 'Five' },
  { rank: 6, roman: 'VI', zh: '六', en: 'Six' },
  { rank: 7, roman: 'VII', zh: '七', en: 'Seven' },
  { rank: 8, roman: 'VIII', zh: '八', en: 'Eight' },
  { rank: 9, roman: 'IX', zh: '九', en: 'Nine' },
  { rank: 10, roman: 'X', zh: '十', en: 'Ten' },
  { rank: 11, roman: 'Page', zh: '侍从', en: 'Page' },
  { rank: 12, roman: 'Knight', zh: '骑士', en: 'Knight' },
  { rank: 13, roman: 'Queen', zh: '王后', en: 'Queen' },
  { rank: 14, roman: 'King', zh: '国王', en: 'King' },
] as const;

const MINOR_MEANINGS: Record<'wands' | 'cups' | 'swords' | 'pentacles', readonly string[]> = {
  wands: [
    '灵感火花与行动新开端',
    '远见规划与跨步抉择',
    '拓展视野与等待回响',
    '阶段庆贺与安稳落脚',
    '理念碰撞与良性竞争',
    '赢得认可与昂扬前行',
    '守住立场与顶住压力',
    '疾速推进与讯息涌来',
    '疲惫坚守与最后防线',
    '负重超载与责任边界',
    '跃跃欲试的探索信使',
    '炽烈奔赴的行动先锋',
    '自信热情的创意主宰',
    '胸有成竹的远见统帅',
  ],
  cups: [
    '情感涌动与新缘滋生',
    '彼此倾心与平等结盟',
    '举杯欢聚与社群共鸣',
    '倦怠抽离与忽略身边',
    '失落悼念与回望留存',
    '温柔往昔与单纯善意',
    '幻象纷呈与选择迷思',
    '悄然转身与另寻真意',
    '心愿舒展与自我满足',
    '彩虹和乐与长久归宿',
    '敏感好奇的情感萌芽',
    '浪漫邀约与真诚追寻',
    '温柔共情与直觉包容',
    '情绪沉稳的宽厚掌舵',
  ],
  swords: [
    '洞察破局与清晰决断',
    '权衡僵持与暂避表态',
    '心碎刺痛与直面真相',
    '静养撤离与思绪复原',
    '争执角力与赢失俱伤',
    '渡海离开与迈向平静',
    '策略迂回与暗自筹谋',
    '自我设限与思维困局',
    '深夜焦虑与过度担忧',
    '触底终结与黎明将近',
    '敏锐观察与直言试探',
    '锋利直冲与急于求证',
    '清醒独立与直击本质',
    '理性公正的逻辑权威',
  ],
  pentacles: [
    '务实机会与丰盛种子',
    '灵活平衡与多线周旋',
    '协作打磨与专业认可',
    '守成节俭与紧抓安全',
    '匮乏寒冬与错失援手',
    '互通有无与慷慨均衡',
    '耐心耕耘与静候收成',
    '匠心精进与专注打磨',
    '独立自足与成果享受',
    '家业传承与长久稳固',
    '脚踏实地的求学实践',
    '稳健执着的踏实推进',
    '温暖务实的照料经营',
    '丰厚稳重的资源掌控',
  ],
};

function buildSuitCards(
  startId: number,
  suit: 'wands' | 'cups' | 'swords' | 'pentacles',
  suitZh: string,
  suitEn: string,
  element: '火' | '水' | '风' | '土'
): TarotCardMeta[] {
  const meanings = MINOR_MEANINGS[suit];
  return MINOR_RANKS.map((r, idx) => ({
    id: startId + idx,
    arcana: 'minor',
    suit,
    rank: r.rank,
    roman: r.roman,
    nameZh: `${suitZh}${r.zh}`,
    nameEn: `${r.en} of ${suitEn}`,
    element,
    shortMeaning: meanings[idx],
  }));
}

export const TAROT_CARDS_META: readonly TarotCardMeta[] = [
  ...MAJOR_ARCANA_META,
  ...buildSuitCards(22, 'wands', '权杖', 'Wands', '火'),
  ...buildSuitCards(36, 'cups', '圣杯', 'Cups', '水'),
  ...buildSuitCards(50, 'swords', '宝剑', 'Swords', '风'),
  ...buildSuitCards(64, 'pentacles', '星币', 'Pentacles', '土'),
];

const TAROT_CARD_MAP = new Map<number, TarotCardMeta>(
  TAROT_CARDS_META.map((card) => [card.id, card])
);

const TAROT_SPREAD_MAP = new Map<TarotSpreadId, TarotSpreadDef>(
  TAROT_SPREADS.map((spread) => [spread.id, spread])
);

export function getTarotCardMeta(id: number): TarotCardMeta {
  const found = TAROT_CARD_MAP.get(id);
  if (!found) {
    throw new Error(`无效塔罗牌编号：${id}（有效范围 0–77）。`);
  }
  return found;
}

export function getTarotSpread(id: TarotSpreadId): TarotSpreadDef {
  const found = TAROT_SPREAD_MAP.get(id);
  if (!found) {
    throw new Error(`未知塔罗牌阵：${String(id)}。`);
  }
  return found;
}

export function isTarotSpreadId(id: string): id is TarotSpreadId {
  return TAROT_SPREAD_MAP.has(id as TarotSpreadId);
}

export function isTarotStyleId(id: string): id is TarotStyleId {
  return TAROT_STYLES.some((s) => s.id === id);
}
