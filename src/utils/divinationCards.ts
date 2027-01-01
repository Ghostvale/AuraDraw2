import {
  getLenormandCardMeta,
  getLenormandSpread,
} from '../data/lenormandDeckMeta';
import {
  getTarotCardMeta,
  getTarotSpread,
} from '../data/tarotDeckMeta';
import type {
  DivinationCardRoute,
  DivinationDeckId,
  DrawnLenormandCard,
  DrawnTarotCard,
  DrumCardSlot,
  DrumGroupDeck,
  LenormandLineGroup,
  LenormandMirrorPair,
  LenormandPairLink,
  LenormandPolarity,
  LenormandReadingRecord,
  LenormandReadingStructure,
  LenormandSpreadId,
  TarotDrawOptions,
  TarotDrawResult,
  TarotElement,
  TarotReadingRecord,
  TarotShuffleOptions,
  TarotShuffleResult,
  TarotSpreadId,
  TarotSpreadSummary,
  TarotSuit,
  LenormandDrawResult,
  LenormandShuffleResult,
} from './divinationTypes';
import {
  generateSignedIntegers,
  generateSignedIntegerSequences,
  type RandomRequestOptions,
  type SignedIntegersResponse,
  type SignedMeta,
  type SignedSequencesResponse,
} from './randomSigned';

const READING_STORAGE_KEYS: Record<DivinationDeckId, string> = {
  tarot: 'auradraw:tarot:readings:v1',
  lenormand: 'auradraw:lenormand:readings:v1',
};

const MAX_STORED_READINGS = 30;

function extractSignedMeta(
  res: SignedIntegersResponse | SignedSequencesResponse
): SignedMeta {
  return {
    ...(res.source ? { source: res.source } : {}),
    ...(res.fallbackReason ? { fallbackReason: res.fallbackReason } : {}),
    method: res.method,
    completionTime: res.completionTime,
    localTime: res.localTime,
    serialNumber: res.serialNumber,
    hashedApiKey: res.hashedApiKey,
    signature: res.signature,
    cost: res.cost,
    bitsUsed: res.bitsUsed,
    bitsLeft: res.bitsLeft,
    requestsLeft: res.requestsLeft,
    advisoryDelay: res.advisoryDelay,
    rawRandom: res.rawRandom,
  };
}

function buildRangeIds(minId: number, maxId: number, excludeSet: Set<number>): number[] {
  const ids: number[] = [];
  for (let id = minId; id <= maxId; id++) {
    if (!excludeSet.has(id)) {
      ids.push(id);
    }
  }
  return ids;
}

/**
 * 塔罗自动抽牌：每次调用严格发起 1 次 RANDOM.ORG Signed API 请求。
 */
export async function drawTarotSpread(
  spreadId: TarotSpreadId,
  options: TarotDrawOptions,
  requestOptions?: RandomRequestOptions
): Promise<TarotDrawResult> {
  const spread = getTarotSpread(spreadId);
  const { deckScope, allowReversed } = options;

  if (spread.requiresFullDeck && deckScope !== 'full') {
    throw new Error(`「${spread.name}」须使用 78 张完整牌组，不支持仅 22 张大阿卡那。`);
  }

  if (spread.grouped) {
    const pools = spread.slots.map((slot) => {
      if (!slot.pool) {
        throw new Error(`牌阵「${spread.name}」牌位 ${slot.index} 缺少分组牌池定义。`);
      }
      return slot.pool;
    });

    const lengths = pools.map(() => 1);
    const mins = pools.map((p) => p.minId);
    const maxs = pools.map((p) => p.maxId);
    const replacements = pools.map(() => false);

    if (!allowReversed) {
      const res = await generateSignedIntegerSequences(
        pools.length,
        lengths,
        mins,
        maxs,
        replacements,
        requestOptions
      );
      const cards: DrawnTarotCard[] = spread.slots.map((slot, idx) => ({
        slotIndex: slot.index,
        cardId: res.data[idx][0],
        reversed: false,
      }));
      return { cards, meta: extractSignedMeta(res) };
    }

    const res = await generateSignedIntegerSequences(
      pools.length + 1,
      [...lengths, pools.length],
      [...mins, 0],
      [...maxs, 1],
      [...replacements, true],
      requestOptions
    );
    const revRow = res.data[pools.length] ?? [];
    const cards: DrawnTarotCard[] = spread.slots.map((slot, idx) => ({
      slotIndex: slot.index,
      cardId: res.data[idx][0],
      reversed: revRow[idx] === 1,
    }));
    return { cards, meta: extractSignedMeta(res) };
  }

  const count = spread.cardCount;
  const maxId = deckScope === 'major' ? 21 : 77;

  if (!allowReversed) {
    const res = await generateSignedIntegers(count, 0, maxId, false, requestOptions);
    const cards: DrawnTarotCard[] = spread.slots.map((slot, idx) => ({
      slotIndex: slot.index,
      cardId: res.data[idx],
      reversed: false,
    }));
    return { cards, meta: extractSignedMeta(res) };
  }

  const res = await generateSignedIntegerSequences(
    2,
    [count, count],
    [0, 0],
    [maxId, 1],
    [false, true],
    requestOptions
  );
  const pickedIds = res.data[0] ?? [];
  const revRow = res.data[1] ?? [];
  const cards: DrawnTarotCard[] = spread.slots.map((slot, idx) => ({
    slotIndex: slot.index,
    cardId: pickedIds[idx],
    reversed: revRow[idx] === 1,
  }));
  return { cards, meta: extractSignedMeta(res) };
}

/**
 * 雷诺曼自动抽牌（正统无正逆位）：严格发起 1 次 RANDOM.ORG Signed API 请求。
 */
export async function drawLenormandSpread(
  spreadId: LenormandSpreadId,
  requestOptions?: RandomRequestOptions
): Promise<LenormandDrawResult> {
  const spread = getLenormandSpread(spreadId);
  const res = await generateSignedIntegers(spread.cardCount, 1, 36, false, requestOptions);
  const cards: DrawnLenormandCard[] = spread.slots.map((slot, idx) => ({
    slotIndex: slot.index,
    cardId: res.data[idx],
  }));
  return { cards, meta: extractSignedMeta(res) };
}

/**
 * 塔罗 3D 滚筒洗牌 / 保留已选重洗：每次调用严格发起 1 次 RANDOM.ORG Signed API 请求。
 * - 普通牌阵返回洗好的 `cards`；
 * - 分组牌阵（四季）返回 `groups`（同时附带拍平的 `cards`）。
 */
export async function shuffleTarotDrum(
  spreadId: TarotSpreadId,
  options: TarotShuffleOptions,
  requestOptions?: RandomRequestOptions
): Promise<TarotShuffleResult> {
  const spread = getTarotSpread(spreadId);
  const { deckScope, allowReversed, excludeIds = [], unpickedSlotIndices } = options;

  if (spread.requiresFullDeck && deckScope !== 'full') {
    throw new Error(`「${spread.name}」须使用 78 张完整牌组，不支持仅 22 张大阿卡那。`);
  }

  const excludeSet = new Set(excludeIds);

  if (spread.grouped) {
    const activeSlots = unpickedSlotIndices
      ? spread.slots.filter((s) => unpickedSlotIndices.includes(s.index))
      : [...spread.slots];

    if (activeSlots.length === 0) {
      throw new Error('没有需要洗牌的未选分组。');
    }

    const prepared = activeSlots.map((slot) => {
      if (!slot.pool) {
        throw new Error(`牌阵「${spread.name}」牌位 ${slot.index} 缺少分组牌池定义。`);
      }
      const remainingIds = buildRangeIds(slot.pool.minId, slot.pool.maxId, excludeSet);
      if (remainingIds.length === 0) {
        throw new Error(`「${slot.label}」牌堆已无剩余卡牌可洗。`);
      }
      return { slot, pool: slot.pool, remainingIds };
    });

    // RANDOM.ORG 要求每条序列 min < max，仅将剩余 ≥ 2 张的牌堆提交至远程序列
    const rpcGroups = prepared.filter((item) => item.remainingIds.length >= 2);
    if (rpcGroups.length === 0) {
      throw new Error('剩余未选分组每组均不足 2 张，无法发起真随机洗牌。');
    }

    const sizes = rpcGroups.map((g) => g.remainingIds.length);
    const zeros = rpcGroups.map(() => 0);
    const maxIdx = sizes.map((len) => len - 1);
    const replacements = rpcGroups.map(() => false);
    const totalRpcCards = sizes.reduce((acc, n) => acc + n, 0);

    const res = allowReversed
      ? await generateSignedIntegerSequences(
          rpcGroups.length + 1,
          [...sizes, totalRpcCards],
          [...zeros, 0],
          [...maxIdx, 1],
          [...replacements, true],
          requestOptions
        )
      : await generateSignedIntegerSequences(
          rpcGroups.length,
          sizes,
          zeros,
          maxIdx,
          replacements,
          requestOptions
        );

    const revBits = allowReversed ? (res.data[rpcGroups.length] ?? []) : [];
    const rpcResultMap = new Map<number, DrumCardSlot[]>();
    let revCursor = 0;

    rpcGroups.forEach((group, gIdx) => {
      const perm = res.data[gIdx] ?? [];
      const deck: DrumCardSlot[] = perm.map((permIdx, cardOffset) => ({
        cardId: group.remainingIds[permIdx],
        reversed: allowReversed ? revBits[revCursor + cardOffset] === 1 : false,
      }));
      revCursor += perm.length;
      rpcResultMap.set(group.slot.index, deck);
    });

    const groups: DrumGroupDeck[] = prepared.map((item) => {
      const shuffled = rpcResultMap.get(item.slot.index);
      return {
        slotIndex: item.slot.index,
        groupId: item.pool.id,
        label: item.pool.label,
        cards: shuffled ?? [{ cardId: item.remainingIds[0], reversed: false }],
      };
    });

    return {
      cards: groups.flatMap((g) => g.cards),
      groups,
      meta: extractSignedMeta(res),
    };
  }

  const maxId = deckScope === 'major' ? 21 : 77;
  const remainingIds = buildRangeIds(0, maxId, excludeSet);
  if (remainingIds.length < 2) {
    throw new Error(`剩余卡牌不足 2 张（当前 ${remainingIds.length} 张），无法发起真随机洗牌。`);
  }

  const count = remainingIds.length;
  if (!allowReversed) {
    const res = await generateSignedIntegers(count, 0, count - 1, false, requestOptions);
    const cards: DrumCardSlot[] = res.data.map((permIdx) => ({
      cardId: remainingIds[permIdx],
      reversed: false,
    }));
    return { cards, meta: extractSignedMeta(res) };
  }

  const res = await generateSignedIntegerSequences(
    2,
    [count, count],
    [0, 0],
    [count - 1, 1],
    [false, true],
    requestOptions
  );
  const perm = res.data[0] ?? [];
  const revBits = res.data[1] ?? [];
  const cards: DrumCardSlot[] = perm.map((permIdx, idx) => ({
    cardId: remainingIds[permIdx],
    reversed: revBits[idx] === 1,
  }));
  return { cards, meta: extractSignedMeta(res) };
}

/**
 * 雷诺曼 3D 滚筒洗牌 / 重洗（正统无正逆位）：严格发起 1 次 RANDOM.ORG Signed API 请求。
 */
export async function shuffleLenormandDrum(
  excludeIds: number[] = [],
  requestOptions?: RandomRequestOptions
): Promise<LenormandShuffleResult> {
  const excludeSet = new Set(excludeIds);
  const remainingIds = buildRangeIds(1, 36, excludeSet);
  if (remainingIds.length < 2) {
    throw new Error(`剩余卡牌不足 2 张（当前 ${remainingIds.length} 张），无法发起真随机洗牌。`);
  }

  const count = remainingIds.length;
  const res = await generateSignedIntegers(count, 0, count - 1, false, requestOptions);
  const cards: DrumCardSlot[] = res.data.map((permIdx) => ({
    cardId: remainingIds[permIdx],
    reversed: false,
  }));
  return { cards, meta: extractSignedMeta(res) };
}

function makeLineGroup(
  id: string,
  label: string,
  slotIndices: number[],
  bySlot: Map<number, DrawnLenormandCard>
): LenormandLineGroup {
  return {
    id,
    label,
    slotIndices,
    cardIds: slotIndices
      .map((idx) => bySlot.get(idx)?.cardId)
      .filter((cardId): cardId is number => typeof cardId === 'number'),
  };
}

/**
 * 雷诺曼牌阵结构解析（相邻连读对、枢纽/中心牌、对称镜像、九宫格三行三列双对角线与四角框架）。
 */
export function buildLenormandReadingStructure(
  spreadId: LenormandSpreadId,
  cards: readonly DrawnLenormandCard[]
): LenormandReadingStructure {
  const bySlot = new Map<number, DrawnLenormandCard>();
  const polarityCounts: Record<LenormandPolarity, number> = {
    positive: 0,
    neutral: 0,
    negative: 0,
  };

  for (const card of cards) {
    bySlot.set(card.slotIndex, card);
    const meta = getLenormandCardMeta(card.cardId);
    polarityCounts[meta.polarity] += 1;
  }

  const buildPair = (
    fromSlotIndex: number,
    toSlotIndex: number,
    label: string
  ): LenormandPairLink | null => {
    const a = bySlot.get(fromSlotIndex);
    const b = bySlot.get(toSlotIndex);
    if (!a || !b) return null;
    return {
      fromSlotIndex,
      toSlotIndex,
      fromCardId: a.cardId,
      toCardId: b.cardId,
      label,
    };
  };

  const buildMirror = (
    leftSlotIndex: number,
    rightSlotIndex: number,
    label: string
  ): LenormandMirrorPair | null => {
    const a = bySlot.get(leftSlotIndex);
    const b = bySlot.get(rightSlotIndex);
    if (!a || !b) return null;
    return {
      leftSlotIndex,
      rightSlotIndex,
      leftCardId: a.cardId,
      rightCardId: b.cardId,
      label,
    };
  };

  if (spreadId === 'single') {
    const focusCard = bySlot.get(0) ?? null;
    return {
      spreadId,
      focusIndex: focusCard ? 0 : null,
      focusCard,
      pairs: [],
      mirrors: [],
      polarityCounts,
    };
  }

  if (spreadId === 'line-3') {
    const pairs = [
      buildPair(0, 1, '起势 → 枢纽'),
      buildPair(1, 2, '枢纽 → 落点'),
    ].filter((x): x is LenormandPairLink => x !== null);
    const mirrors = [buildMirror(0, 2, '首尾镜像')].filter(
      (x): x is LenormandMirrorPair => x !== null
    );
    return {
      spreadId,
      focusIndex: 1,
      focusCard: bySlot.get(1) ?? null,
      pairs,
      mirrors,
      polarityCounts,
    };
  }

  if (spreadId === 'line-5') {
    const pairs = [
      buildPair(0, 1, '远因 → 近因'),
      buildPair(1, 2, '近因 → 核心'),
      buildPair(2, 3, '核心 → 演化'),
      buildPair(3, 4, '演化 → 前景'),
    ].filter((x): x is LenormandPairLink => x !== null);
    const mirrors = [
      buildMirror(0, 4, '外缘镜像'),
      buildMirror(1, 3, '近因镜像'),
    ].filter((x): x is LenormandMirrorPair => x !== null);
    return {
      spreadId,
      focusIndex: 2,
      focusCard: bySlot.get(2) ?? null,
      pairs,
      mirrors,
      polarityCounts,
    };
  }

  // box-9（九宫格 3×3）
  const pairs = [
    buildPair(0, 1, '意识前段'),
    buildPair(1, 2, '意识后段'),
    buildPair(3, 4, '现实前段'),
    buildPair(4, 5, '现实后段'),
    buildPair(6, 7, '根基前段'),
    buildPair(7, 8, '根基后段'),
  ].filter((x): x is LenormandPairLink => x !== null);

  const mirrors = [
    buildMirror(0, 8, '主对角镜像'),
    buildMirror(2, 6, '副对角镜像'),
    buildMirror(1, 7, '纵轴镜像'),
    buildMirror(3, 5, '横轴镜像'),
  ].filter((x): x is LenormandMirrorPair => x !== null);

  const rows: LenormandLineGroup[] = [
    makeLineGroup('row-top', '意识层（上行）', [0, 1, 2], bySlot),
    makeLineGroup('row-mid', '现实层（中行）', [3, 4, 5], bySlot),
    makeLineGroup('row-bot', '根基层（下行）', [6, 7, 8], bySlot),
  ];
  const cols: LenormandLineGroup[] = [
    makeLineGroup('col-left', '过去（左列）', [0, 3, 6], bySlot),
    makeLineGroup('col-mid', '现在（中列）', [1, 4, 7], bySlot),
    makeLineGroup('col-right', '未来（右列）', [2, 5, 8], bySlot),
  ];
  const diagonals: LenormandLineGroup[] = [
    makeLineGroup('diag-main', '主对角线', [0, 4, 8], bySlot),
    makeLineGroup('diag-anti', '副对角线', [6, 4, 2], bySlot),
  ];
  const corners = [0, 2, 6, 8]
    .map((idx) => bySlot.get(idx))
    .filter((card): card is DrawnLenormandCard => card !== undefined);

  const center = bySlot.get(4) ?? null;

  return {
    spreadId,
    focusIndex: 4,
    focusCard: center,
    pairs,
    mirrors,
    box9: { center, rows, cols, diagonals, corners },
    polarityCounts,
  };
}

/**
 * 塔罗牌阵元素、花色与正逆位统计。
 */
export function summarizeTarotSpread(
  cards: readonly DrawnTarotCard[]
): TarotSpreadSummary {
  const elements: Record<TarotElement, number> = {
    火: 0,
    水: 0,
    风: 0,
    土: 0,
  };
  const suits: Record<TarotSuit, number> = {
    major: 0,
    wands: 0,
    cups: 0,
    swords: 0,
    pentacles: 0,
  };

  let uprightCount = 0;
  let reversedCount = 0;
  let majorCount = 0;
  let minorCount = 0;

  for (const drawn of cards) {
    const meta = getTarotCardMeta(drawn.cardId);
    if (drawn.reversed) {
      reversedCount += 1;
    } else {
      uprightCount += 1;
    }
    if (meta.arcana === 'major') {
      majorCount += 1;
    } else {
      minorCount += 1;
    }
    elements[meta.element] += 1;
    suits[meta.suit] += 1;
  }

  const maxElCount = Math.max(...Object.values(elements));
  const dominantElements: TarotElement[] =
    maxElCount > 0
      ? (Object.entries(elements) as [TarotElement, number][])
          .filter(([, count]) => count === maxElCount)
          .map(([el]) => el)
      : [];

  return {
    totalCards: cards.length,
    uprightCount,
    reversedCount,
    reversedRatio: cards.length > 0 ? reversedCount / cards.length : 0,
    majorCount,
    minorCount,
    elements,
    dominantElements,
    suits,
  };
}

/**
 * 解析塔罗/雷诺曼独立解牌与单卡直达 Hash 路由。
 * 支持：
 * - `#/divination/tarot/interpret/<recordId>`
 * - `#/divination/tarot/card/<cardId>?rev=0|1`
 * - `#/divination/lenormand/interpret/<recordId>`
 * - `#/divination/lenormand/card/<cardId>`
 */
function safeDecodeURIComponent(value: string): string | null {
  try {
    return decodeURIComponent(value);
  } catch {
    return null;
  }
}

export function parseDivinationCardRoute(hash: string): DivinationCardRoute | null {
  const trimmed = hash.trim().replace(/^#\/?/, '');
  const qIndex = trimmed.indexOf('?');
  const pathPart = (qIndex >= 0 ? trimmed.slice(0, qIndex) : trimmed).replace(/\/+$/, '');
  const queryPart = qIndex >= 0 ? trimmed.slice(qIndex + 1) : '';

  const tarotInterpret = /^divination\/tarot\/interpret\/([^/]+)$/.exec(pathPart);
  if (tarotInterpret) {
    const decoded = safeDecodeURIComponent(tarotInterpret[1]);
    const recordId = decoded ? decoded.trim() : '';
    if (!recordId) return null;
    return { deck: 'tarot', view: 'interpret', recordId };
  }

  const tarotCard = /^divination\/tarot\/card\/(\d+)$/.exec(pathPart);
  if (tarotCard) {
    const cardId = Number(tarotCard[1]);
    if (!Number.isInteger(cardId) || cardId < 0 || cardId > 77) return null;
    const revParam = queryPart ? new URLSearchParams(queryPart).get('rev') : null;
    return {
      deck: 'tarot',
      view: 'card',
      cardId,
      reversed: revParam === '1',
    };
  }

  const lenormandInterpret = /^divination\/lenormand\/interpret\/([^/]+)$/.exec(pathPart);
  if (lenormandInterpret) {
    const decoded = safeDecodeURIComponent(lenormandInterpret[1]);
    const recordId = decoded ? decoded.trim() : '';
    if (!recordId) return null;
    return { deck: 'lenormand', view: 'interpret', recordId };
  }

  const lenormandCard = /^divination\/lenormand\/card\/(\d+)$/.exec(pathPart);
  if (lenormandCard) {
    const cardId = Number(lenormandCard[1]);
    if (!Number.isInteger(cardId) || cardId < 1 || cardId > 36) return null;
    return { deck: 'lenormand', view: 'card', cardId };
  }

  return null;
}

export function buildDivinationCardHash(route: DivinationCardRoute): string {
  if (route.deck === 'tarot') {
    if (route.view === 'interpret') {
      return `#/divination/tarot/interpret/${encodeURIComponent(route.recordId)}`;
    }
    return `#/divination/tarot/card/${route.cardId}${route.reversed ? '?rev=1' : '?rev=0'}`;
  }
  if (route.view === 'interpret') {
    return `#/divination/lenormand/interpret/${encodeURIComponent(route.recordId)}`;
  }
  return `#/divination/lenormand/card/${route.cardId}`;
}

// ==========================================
// sessionStorage 轻量解牌记录存取
// ==========================================

function getSessionStorage(): Storage | null {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) {
      return null;
    }
    return window.sessionStorage;
  } catch {
    return null;
  }
}

function inferDeckFromRecord(
  record: TarotReadingRecord | LenormandReadingRecord
): DivinationDeckId {
  if ('deckScope' in record || 'allowReversed' in record) {
    return 'tarot';
  }
  if (
    record.spreadId === 'line-3' ||
    record.spreadId === 'line-5' ||
    record.spreadId === 'box-9'
  ) {
    return 'lenormand';
  }
  if (
    record.spreadId === 'three-time' ||
    record.spreadId === 'two-choices' ||
    record.spreadId === 'four-seasons'
  ) {
    return 'tarot';
  }
  const firstCard = record.cards[0];
  if (firstCard && 'reversed' in firstCard) {
    return 'tarot';
  }
  return 'lenormand';
}

function isValidStoredRecord(
  deck: DivinationDeckId,
  item: unknown
): boolean {
  if (!item || typeof item !== 'object') return false;
  const record = item as { id?: unknown; cards?: unknown };
  if (typeof record.id !== 'string' || !record.id) return false;
  if (!Array.isArray(record.cards)) return false;
  const minId = deck === 'tarot' ? 0 : 1;
  const maxId = deck === 'tarot' ? 77 : 36;
  return record.cards.every((card) => {
    if (!card || typeof card !== 'object') return false;
    const cardId = (card as { cardId?: unknown }).cardId;
    return typeof cardId === 'number' && Number.isInteger(cardId) && cardId >= minId && cardId <= maxId;
  });
}

function readRawList<T>(deck: DivinationDeckId): T[] {
  const storage = getSessionStorage();
  if (!storage) return [];
  try {
    const raw = storage.getItem(READING_STORAGE_KEYS[deck]);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item) => isValidStoredRecord(deck, item)) as T[];
  } catch {
    return [];
  }
}

function writeRawList<T>(deck: DivinationDeckId, records: T[]): void {
  const storage = getSessionStorage();
  if (!storage) return;
  try {
    storage.setItem(
      READING_STORAGE_KEYS[deck],
      JSON.stringify(records.slice(0, MAX_STORED_READINGS))
    );
  } catch {
    // 隐私模式或配额不足时静默降级
  }
}

export function saveReadingRecord(
  record: TarotReadingRecord | LenormandReadingRecord,
  deck?: DivinationDeckId
): void {
  const resolvedDeck = deck ?? inferDeckFromRecord(record);
  const existing = readRawList<TarotReadingRecord | LenormandReadingRecord>(resolvedDeck);
  const next = [record, ...existing.filter((item) => item.id !== record.id)];
  writeRawList(resolvedDeck, next);
}

export function listReadingRecords(deck: 'tarot'): TarotReadingRecord[];
export function listReadingRecords(deck: 'lenormand'): LenormandReadingRecord[];
export function listReadingRecords(
  deck: DivinationDeckId
): TarotReadingRecord[] | LenormandReadingRecord[];
export function listReadingRecords(
  deck: DivinationDeckId
): TarotReadingRecord[] | LenormandReadingRecord[] {
  if (deck === 'tarot') {
    return readRawList<TarotReadingRecord>('tarot');
  }
  return readRawList<LenormandReadingRecord>('lenormand');
}

export function loadReadingRecord(
  deck: 'tarot',
  recordId: string
): TarotReadingRecord | null;
export function loadReadingRecord(
  deck: 'lenormand',
  recordId: string
): LenormandReadingRecord | null;
export function loadReadingRecord(
  deck: DivinationDeckId,
  recordId: string
): TarotReadingRecord | LenormandReadingRecord | null;
export function loadReadingRecord(
  deck: DivinationDeckId,
  recordId: string
): TarotReadingRecord | LenormandReadingRecord | null {
  if (!recordId) return null;
  const list = readRawList<TarotReadingRecord | LenormandReadingRecord>(deck);
  return list.find((item) => item.id === recordId) ?? null;
}

export function deleteReadingRecord(
  deck: DivinationDeckId,
  recordId: string
): void {
  if (!recordId) return;
  const existing = readRawList<TarotReadingRecord | LenormandReadingRecord>(deck);
  const next = existing.filter((item) => item.id !== recordId);
  if (next.length !== existing.length) {
    writeRawList(deck, next);
  }
}

export function clearReadingRecords(deck?: DivinationDeckId): void {
  const storage = getSessionStorage();
  if (!storage) return;
  try {
    if (deck) {
      storage.removeItem(READING_STORAGE_KEYS[deck]);
      return;
    }
    storage.removeItem(READING_STORAGE_KEYS.tarot);
    storage.removeItem(READING_STORAGE_KEYS.lenormand);
  } catch {
    // ignore
  }
}
