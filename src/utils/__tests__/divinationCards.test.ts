import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  getLenormandCardImageUrl,
  getLenormandCardMeta,
  getLenormandSpread,
  LENORMAND_CARDS_META,
  LENORMAND_CARD_BACK_URL,
  LENORMAND_INTRO,
  LENORMAND_SPREADS,
} from '../../data/lenormandDeckMeta';
import {
  getTarotCardImageUrl,
  getTarotCardMeta,
  getTarotSpread,
  TAROT_CARDS_META,
  TAROT_CARD_BACK_URL,
  TAROT_INTRO,
  TAROT_SPREADS,
} from '../../data/tarotDeckMeta';
import {
  buildDivinationCardHash,
  buildLenormandReadingStructure,
  clearReadingRecords,
  deleteReadingRecord,
  drawLenormandSpread,
  drawTarotSpread,
  listReadingRecords,
  loadReadingRecord,
  parseDivinationCardRoute,
  saveReadingRecord,
  shuffleLenormandDrum,
  shuffleTarotDrum,
  summarizeTarotSpread,
} from '../divinationCards';
import {
  clearDivinationLoaderCache,
  DIVINATION_DATA_VERSION,
  getCachedLenormandDataset,
  getCachedTarotDataset,
  loadLenormandDataset,
  loadTarotDataset,
  prefetchDivinationDataset,
} from '../divinationLoader';
import {
  isRequestAbortedError,
  isSystemEntropyMeta,
  setEntropyFallbackEnabled,
  setLocalDevPreferFallback,
} from '../randomSigned';
import type {
  LenormandCardDetail,
  LenormandDataset,
  LenormandReadingRecord,
  TarotCardDetail,
  TarotDataset,
  TarotReadingRecord,
} from '../divinationTypes';

function makeSignedResponse<D>(method: string, data: D, serialNumber = 1001) {
  return new Response(
    JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      result: {
        random: {
          method,
          hashedApiKey: 'test-key-hash',
          data,
          completionTime: '2026-12-28 14:00:00Z',
          serialNumber,
        },
        signature: 'mock-signature-base64',
        cost: 0,
        bitsUsed: 64,
        bitsLeft: 249936,
        requestsLeft: 999,
        advisoryDelay: 0,
      },
    }),
    { status: 200, headers: { 'content-type': 'application/json' } }
  );
}

function getPostedBody(
  fetchSpy: { mock: { calls: unknown[][] } },
  callIndex = 0
) {
  const init = fetchSpy.mock.calls[callIndex]?.[1] as RequestInit | undefined;
  return JSON.parse(String(init?.body ?? '{}')) as {
    method: string;
    params: Record<string, unknown>;
  };
}

function makeMockTarotDataset(): TarotDataset {
  const cards: TarotCardDetail[] = TAROT_CARDS_META.map((m) => ({
    id: m.id,
    arcana: m.arcana,
    suit: m.suit,
    rank: m.rank,
    roman: m.roman,
    nameZh: m.nameZh,
    nameEn: m.nameEn,
    element: m.element,
    astrology: '象征',
    symbolism: `牌面象征 ${m.id}`,
    upright: {
      keywords: ['正一', '正二', '正三'],
      summary: `正位摘要 ${m.id}`,
      meaning: `正位解析 ${m.id}`,
      love: '感情正',
      career: '事业正',
      wealth: '财运正',
      advice: '建议正',
    },
    reversed: {
      keywords: ['逆一', '逆二', '逆三'],
      summary: `逆位摘要 ${m.id}`,
      meaning: `逆位解析 ${m.id}`,
      love: '感情逆',
      career: '事业逆',
      wealth: '财运逆',
      advice: '建议逆',
    },
    reflectionQuestion: `反思问题 ${m.id}？`,
  }));
  return { deckId: 'tarot', version: DIVINATION_DATA_VERSION, totalCards: 78, cards };
}

function makeMockLenormandDataset(): LenormandDataset {
  const cards: LenormandCardDetail[] = LENORMAND_CARDS_META.map((m) => ({
    id: m.id,
    nameZh: m.nameZh,
    nameEn: m.nameEn,
    playingCard: {
      ...m.playingCard,
      suitHint: '花色提示',
    },
    polarity: m.polarity,
    polarityLabel:
      m.polarity === 'positive' ? '吉象' : m.polarity === 'neutral' ? '中性' : '警示',
    motto: m.motto,
    keywords: ['一', '二', '三'],
    summary: `摘要 ${m.id}`,
    meaning: `解析 ${m.id}`,
    nounPhrase: `名词 ${m.id}`,
    modifierPhrase: `修饰 ${m.id}`,
    combinationTip: `连读 ${m.id}`,
    domains: {
      love: '感情',
      career: '事业',
      wealth: '财务',
      timing: '时间',
    },
    advice: '建议',
  }));
  return { deckId: 'lenormand', version: DIVINATION_DATA_VERSION, totalCards: 36, cards };
}

function installMemorySessionStorage() {
  const store = new Map<string, string>();
  const mockStorage: Storage = {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.get(key) ?? null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, value);
    },
  };
  vi.stubGlobal('window', { sessionStorage: mockStorage });
  return mockStorage;
}

describe('deck metadata integrity', () => {
  it('defines 78 tarot cards 0..77 with RWS order (8=Strength, 11=Justice)', () => {
    expect(TAROT_SPREADS).toHaveLength(4);
    expect(TAROT_INTRO.usageTips.length).toBeGreaterThanOrEqual(3);
    expect(TAROT_CARDS_META).toHaveLength(78);
    expect(TAROT_CARDS_META.map((c) => c.id)).toEqual(
      Array.from({ length: 78 }, (_, i) => i)
    );
    expect(getTarotCardMeta(8).nameZh).toBe('力量');
    expect(getTarotCardMeta(11).nameZh).toBe('正义');
    expect(getTarotCardMeta(22).suit).toBe('wands');
    expect(getTarotCardMeta(36).suit).toBe('cups');
    expect(getTarotCardMeta(50).suit).toBe('swords');
    expect(getTarotCardMeta(64).suit).toBe('pentacles');
    expect(getTarotSpread('four-seasons').requiresFullDeck).toBe(true);
    expect(getTarotSpread('four-seasons').grouped).toBe(true);
    expect(TAROT_CARD_BACK_URL).toBe('/images/divination/tarot/back.webp');
    expect(getTarotCardImageUrl(0)).toBe('/images/divination/tarot/card-00.webp');
    expect(getTarotCardImageUrl(77)).toBe('/images/divination/tarot/card-77.webp');
    expect(() => getTarotCardImageUrl(-1)).toThrow();
    expect(() => getTarotCardImageUrl(78)).toThrow();
  });

  it('defines 36 lenormand cards 1..36 with exact 36-card playing-card bijection', () => {
    expect(LENORMAND_SPREADS).toHaveLength(4);
    expect(LENORMAND_INTRO.note).toContain('没有正逆位');
    expect(LENORMAND_CARDS_META).toHaveLength(36);
    expect(LENORMAND_CARDS_META.map((c) => c.id)).toEqual(
      Array.from({ length: 36 }, (_, i) => i + 1)
    );
    const playingKeys = new Set(
      LENORMAND_CARDS_META.map((c) => `${c.playingCard.suit}:${c.playingCard.rank}`)
    );
    expect(playingKeys.size).toBe(36);
    const mottoes = new Set(LENORMAND_CARDS_META.map((c) => c.motto));
    expect(mottoes.size).toBe(36);
    expect(getLenormandCardMeta(1).playingCard.label).toBe('9♥');
    expect(getLenormandCardMeta(36).playingCard.label).toBe('6♣');
    expect(getLenormandSpread('box-9').cardCount).toBe(9);
    expect(LENORMAND_CARD_BACK_URL).toBe('/images/divination/lenormand/back.webp');
    expect(getLenormandCardImageUrl(1)).toBe('/images/divination/lenormand/card-01.webp');
    expect(getLenormandCardImageUrl(36)).toBe('/images/divination/lenormand/card-36.webp');
    expect(() => getLenormandCardImageUrl(0)).toThrow();
    expect(() => getLenormandCardImageUrl(37)).toThrow();
  });
});

describe('RANDOM.ORG draw & drum shuffle contracts', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('drawTarotSpread normal without reversals makes 1 generateSignedIntegers call', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(makeSignedResponse('generateSignedIntegers', [5, 19, 42]));

    const result = await drawTarotSpread('three-time', {
      deckScope: 'full',
      allowReversed: false,
    });

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const body = getPostedBody(fetchSpy);
    expect(body.method).toBe('generateSignedIntegers');
    expect(body.params).toMatchObject({ n: 3, min: 0, max: 77, replacement: false });
    expect(result.cards).toEqual([
      { slotIndex: 0, cardId: 5, reversed: false },
      { slotIndex: 1, cardId: 19, reversed: false },
      { slotIndex: 2, cardId: 42, reversed: false },
    ]);
    expect(result.meta.serialNumber).toBe(1001);
  });

  it('drawTarotSpread normal major-only with reversals makes 1 sequence call', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        makeSignedResponse('generateSignedIntegerSequences', [
          [0, 8, 11, 16, 21],
          [0, 1, 0, 1, 0],
        ])
      );

    const result = await drawTarotSpread('two-choices', {
      deckScope: 'major',
      allowReversed: true,
    });

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const body = getPostedBody(fetchSpy);
    expect(body.method).toBe('generateSignedIntegerSequences');
    expect(body.params).toMatchObject({
      n: 2,
      length: [5, 5],
      min: [0, 0],
      max: [21, 1],
      replacement: [false, true],
    });
    expect(result.cards.map((c) => c.reversed)).toEqual([false, true, false, true, false]);
  });

  it('drawTarotSpread four-seasons uses 5 pools (with optional 6th reversal row) and rejects major-only', async () => {
    await expect(
      drawTarotSpread('four-seasons', { deckScope: 'major', allowReversed: true })
    ).rejects.toThrow('78');

    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        makeSignedResponse('generateSignedIntegerSequences', [
          [22],
          [38],
          [55],
          [70],
          [17],
          [1, 0, 1, 0, 0],
        ])
      );

    const res = await drawTarotSpread('four-seasons', {
      deckScope: 'full',
      allowReversed: true,
    });

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const body = getPostedBody(fetchSpy);
    expect(body.method).toBe('generateSignedIntegerSequences');
    expect(body.params).toMatchObject({
      n: 6,
      length: [1, 1, 1, 1, 1, 5],
      min: [22, 36, 50, 64, 0, 0],
      max: [35, 49, 63, 77, 21, 1],
      replacement: [false, false, false, false, false, true],
    });
    expect(res.cards).toEqual([
      { slotIndex: 0, cardId: 22, reversed: true },
      { slotIndex: 1, cardId: 38, reversed: false },
      { slotIndex: 2, cardId: 55, reversed: true },
      { slotIndex: 3, cardId: 70, reversed: false },
      { slotIndex: 4, cardId: 17, reversed: false },
    ]);
  });

  it('drawLenormandSpread makes 1 call with range 1..36 without replacement', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(makeSignedResponse('generateSignedIntegers', [1, 9, 31]));

    const res = await drawLenormandSpread('line-3');
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(getPostedBody(fetchSpy).params).toMatchObject({
      n: 3,
      min: 1,
      max: 36,
      replacement: false,
    });
    expect(res.cards).toEqual([
      { slotIndex: 0, cardId: 1 },
      { slotIndex: 1, cardId: 9 },
      { slotIndex: 2, cardId: 31 },
    ]);
  });

  it('shuffleTarotDrum excludes picked cards and maps permutation indices accurately', async () => {
    const perm = Array.from({ length: 20 }, (_, i) => 19 - i);
    const revBits = Array.from({ length: 20 }, (_, i) => i % 2);
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        makeSignedResponse('generateSignedIntegerSequences', [perm, revBits])
      );

    const res = await shuffleTarotDrum('three-time', {
      deckScope: 'major',
      allowReversed: true,
      excludeIds: [0, 21],
    });

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(getPostedBody(fetchSpy).params).toMatchObject({
      n: 2,
      length: [20, 20],
      min: [0, 0],
      max: [19, 1],
      replacement: [false, true],
    });
    expect(res.cards).toHaveLength(20);
    expect(res.cards.some((c) => c.cardId === 0 || c.cardId === 21)).toBe(false);
    expect(res.cards[0]).toEqual({ cardId: 20, reversed: false });
    expect(res.cards[1]).toEqual({ cardId: 19, reversed: true });
  });

  it('shuffleTarotDrum four-seasons supports partial unpickedSlotIndices reshuffle in 1 call', async () => {
    const wandsPerm = Array.from({ length: 14 }, (_, i) => i);
    const majorPerm = Array.from({ length: 22 }, (_, i) => i);
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        makeSignedResponse('generateSignedIntegerSequences', [wandsPerm, majorPerm])
      );

    const res = await shuffleTarotDrum('four-seasons', {
      deckScope: 'full',
      allowReversed: false,
      unpickedSlotIndices: [0, 4],
    });

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(getPostedBody(fetchSpy).params).toMatchObject({
      n: 2,
      length: [14, 22],
      min: [0, 0],
      max: [13, 21],
      replacement: [false, false],
    });
    expect(res.groups).toHaveLength(2);
    expect(res.groups?.[0].groupId).toBe('wands');
    expect(res.groups?.[0].cards[0].cardId).toBe(22);
    expect(res.groups?.[1].groupId).toBe('major');
    expect(res.groups?.[1].cards[0].cardId).toBe(0);
  });

  it('shuffleLenormandDrum excludes picked cards and makes 1 request', async () => {
    const perm = Array.from({ length: 34 }, (_, i) => 33 - i);
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(makeSignedResponse('generateSignedIntegers', perm));

    const res = await shuffleLenormandDrum([1, 36]);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(getPostedBody(fetchSpy).params).toMatchObject({
      n: 34,
      min: 0,
      max: 33,
      replacement: false,
    });
    expect(res.cards).toHaveLength(34);
    expect(res.cards[0]).toEqual({ cardId: 35, reversed: false });
    expect(res.cards[33]).toEqual({ cardId: 2, reversed: false });
  });

  it('forwards RandomRequestOptions abort signal and preserves system-entropy meta', async () => {
    setEntropyFallbackEnabled(true);
    setLocalDevPreferFallback(true);
    const controller = new AbortController();
    controller.abort();

    await expect(
      drawTarotSpread(
        'single',
        { deckScope: 'full', allowReversed: false },
        { signal: controller.signal }
      )
    ).rejects.toSatisfy(isRequestAbortedError);

    await expect(
      drawLenormandSpread('single', { signal: controller.signal })
    ).rejects.toSatisfy(isRequestAbortedError);

    const fallbackRes = await drawLenormandSpread('single');
    expect(isSystemEntropyMeta(fallbackRes.meta)).toBe(true);
    expect(fallbackRes.meta.fallbackReason).toContain('本地测试');

    setEntropyFallbackEnabled(false);
    setLocalDevPreferFallback(false);
  });
});

describe('structure analysis, summary, routing, and storage', () => {
  it('buildLenormandReadingStructure computes box-9 rows, cols, diagonals, corners, and center', () => {
    const cards = [1, 2, 6, 9, 31, 10, 18, 24, 35].map((cardId, slotIndex) => ({
      slotIndex,
      cardId,
    }));
    const s = buildLenormandReadingStructure('box-9', cards);
    expect(s.focusIndex).toBe(4);
    expect(s.focusCard?.cardId).toBe(31);
    expect(s.pairs).toHaveLength(6);
    expect(s.mirrors).toHaveLength(4);
    expect(s.box9?.rows.map((r) => r.cardIds)).toEqual([
      [1, 2, 6],
      [9, 31, 10],
      [18, 24, 35],
    ]);
    expect(s.box9?.cols.map((c) => c.cardIds)).toEqual([
      [1, 9, 18],
      [2, 31, 24],
      [6, 10, 35],
    ]);
    expect(s.box9?.diagonals.map((d) => d.cardIds)).toEqual([
      [1, 31, 35],
      [18, 31, 6],
    ]);
    expect(s.box9?.corners.map((c) => c.cardId)).toEqual([1, 6, 18, 35]);
    expect(s.polarityCounts).toEqual({ positive: 7, neutral: 0, negative: 2 });
  });

  it('summarizeTarotSpread tallies upright/reversed, arcana, elements, and dominant elements', () => {
    const summary = summarizeTarotSpread([
      { slotIndex: 0, cardId: 22, reversed: false }, // wands / 火
      { slotIndex: 1, cardId: 23, reversed: true }, // wands / 火
      { slotIndex: 2, cardId: 17, reversed: false }, // major / 风
    ]);
    expect(summary.totalCards).toBe(3);
    expect(summary.uprightCount).toBe(2);
    expect(summary.reversedCount).toBe(1);
    expect(summary.majorCount).toBe(1);
    expect(summary.minorCount).toBe(2);
    expect(summary.elements).toEqual({ 火: 2, 水: 0, 风: 1, 土: 0 });
    expect(summary.dominantElements).toEqual(['火']);
    expect(summary.suits.wands).toBe(2);
    expect(summary.suits.major).toBe(1);
  });

  it('parses and builds divination card hash routes accurately', () => {
    expect(parseDivinationCardRoute('#/divination/tarot/interpret/rec-1')).toEqual({
      deck: 'tarot',
      view: 'interpret',
      recordId: 'rec-1',
    });
    expect(parseDivinationCardRoute('#/divination/tarot/card/16?rev=1')).toEqual({
      deck: 'tarot',
      view: 'card',
      cardId: 16,
      reversed: true,
    });
    expect(parseDivinationCardRoute('#/divination/tarot/card/0?rev=0')).toEqual({
      deck: 'tarot',
      view: 'card',
      cardId: 0,
      reversed: false,
    });
    expect(parseDivinationCardRoute('#/divination/tarot/card/78')).toBeNull();
    expect(parseDivinationCardRoute('#/divination/lenormand/interpret/ln-9')).toEqual({
      deck: 'lenormand',
      view: 'interpret',
      recordId: 'ln-9',
    });
    expect(parseDivinationCardRoute('#/divination/lenormand/card/36')).toEqual({
      deck: 'lenormand',
      view: 'card',
      cardId: 36,
    });
    expect(parseDivinationCardRoute('#/divination/lenormand/card/0')).toBeNull();
    expect(parseDivinationCardRoute('#/divination/tarot/interpret/%E0%A4%A')).toBeNull();
    expect(parseDivinationCardRoute('#/divination/lenormand/interpret/%ZZ')).toBeNull();

    expect(
      buildDivinationCardHash({ deck: 'tarot', view: 'card', cardId: 16, reversed: true })
    ).toBe('#/divination/tarot/card/16?rev=1');
  });

  it('persists, deletes, filters invalid cardIds, and loads records via sessionStorage', () => {
    const storage = installMemorySessionStorage();
    clearReadingRecords();

    const meta = {
      method: 'generateSignedIntegers',
      completionTime: '2026-12-28 14:00:00Z',
      localTime: '2026-12-28 22:00:00',
      serialNumber: 42,
      hashedApiKey: 'hash',
      signature: 'sig',
      cost: 0,
      bitsUsed: 16,
      bitsLeft: 1000,
      requestsLeft: 100,
      advisoryDelay: 0,
      rawRandom: {},
    };

    const tarotRec: TarotReadingRecord = {
      id: 't-1',
      createdAt: '2026-12-28T14:00:00Z',
      spreadId: 'single',
      styleId: 'celestial-gold',
      mode: 'auto',
      deckScope: 'full',
      allowReversed: true,
      cards: [{ slotIndex: 0, cardId: 19, reversed: false }],
      meta,
    };

    const tarotRec2: TarotReadingRecord = {
      id: 't-2',
      createdAt: '2026-12-28T14:00:00Z',
      spreadId: 'single',
      mode: 'auto',
      cards: [{ slotIndex: 0, cardId: 0, reversed: true }],
      meta,
    };

    const lenormandRec: LenormandReadingRecord = {
      id: 'l-1',
      createdAt: '2026-12-28T14:01:00Z',
      spreadId: 'single',
      styleId: 'blue-owl',
      mode: 'manual',
      cards: [{ slotIndex: 0, cardId: 31 }],
      meta,
      shuffleSerials: [41, 42],
    };

    const lenormandRec2: LenormandReadingRecord = {
      id: 'l-2',
      createdAt: '2026-12-28T14:02:00Z',
      spreadId: 'line-3',
      mode: 'auto',
      cards: [
        { slotIndex: 0, cardId: 1 },
        { slotIndex: 1, cardId: 2 },
        { slotIndex: 2, cardId: 3 },
      ],
      meta,
    };

    // 同时验证含旧 styleId 记录与无 styleId 新记录自动推断 deck
    saveReadingRecord(tarotRec);
    saveReadingRecord(tarotRec2);
    saveReadingRecord(lenormandRec);
    saveReadingRecord(lenormandRec2);

    expect(listReadingRecords('tarot')).toHaveLength(2);
    expect(loadReadingRecord('tarot', 't-1')?.cards[0].cardId).toBe(19);
    expect(listReadingRecords('lenormand')).toHaveLength(2);
    expect(loadReadingRecord('lenormand', 'l-1')?.shuffleSerials).toEqual([41, 42]);
    expect(loadReadingRecord('lenormand', 'l-2')?.spreadId).toBe('line-3');

    deleteReadingRecord('tarot', 't-1');
    expect(listReadingRecords('tarot').map((r) => r.id)).toEqual(['t-2']);
    expect(loadReadingRecord('tarot', 't-1')).toBeNull();

    // 注入含越界 cardId 的脏数据，确认读取时安全过滤不抛出
    storage.setItem(
      'auradraw:tarot:readings:v1',
      JSON.stringify([
        { ...tarotRec, id: 't-bad', cards: [{ slotIndex: 0, cardId: 99, reversed: false }] },
        tarotRec2,
      ])
    );
    expect(listReadingRecords('tarot').map((r) => r.id)).toEqual(['t-2']);
    expect(loadReadingRecord('tarot', 't-bad')).toBeNull();

    storage.setItem(
      'auradraw:lenormand:readings:v1',
      JSON.stringify([
        { ...lenormandRec, id: 'l-bad', cards: [{ slotIndex: 0, cardId: 0 }] },
        lenormandRec,
      ])
    );
    expect(listReadingRecords('lenormand').map((r) => r.id)).toEqual(['l-1']);

    vi.unstubAllGlobals();
  });
});

describe('divinationLoader', () => {
  beforeEach(() => {
    clearDivinationLoaderCache();
    vi.restoreAllMocks();
  });

  it('deduplicates concurrent loads, caches in memory, and retries once on HTML response', async () => {
    const tarotJson = JSON.stringify(makeMockTarotDataset());
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response('<!doctype html><html>stale</html>', {
          status: 200,
          headers: { 'content-type': 'text/html' },
        })
      )
      .mockResolvedValueOnce(
        new Response(tarotJson, {
          status: 200,
          headers: { 'content-type': 'application/json' },
        })
      );

    const [a, b] = await Promise.all([loadTarotDataset(), loadTarotDataset()]);
    expect(a).toBe(b);
    expect(a.totalCards).toBe(78);
    expect(fetchSpy).toHaveBeenCalledTimes(2);
    expect(fetchSpy.mock.calls[1]?.[1]).toMatchObject({ cache: 'reload' });
    expect(getCachedTarotDataset()).toBe(a);

    // 命中内存缓存，不再请求
    await loadTarotDataset();
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });

  it('does not cache failures and loads lenormand via prefetch', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response('not found', { status: 404 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify(makeMockLenormandDataset()), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        })
      );

    await expect(loadLenormandDataset()).rejects.toThrow('404');
    expect(getCachedLenormandDataset()).toBeNull();

    prefetchDivinationDataset('lenormand');
    await vi.waitFor(() => {
      expect(getCachedLenormandDataset()?.totalCards).toBe(36);
    });
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });
});
