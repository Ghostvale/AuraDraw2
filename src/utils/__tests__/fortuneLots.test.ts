import { describe, expect, it } from 'vitest';
import { FORTUNE_STICKS } from '../../data/fortuneLots';
import {
  ASPECT_LABELS,
  buildDivinationLotHash,
  DEFAULT_FORTUNE_TUBE_STYLE,
  FORTUNE_TIER_META,
  FORTUNE_TUBE_STYLES,
  getFortuneStick,
  parseDivinationLotHash,
  TOTAL_FORTUNE_LOTS,
  type AspectLevel,
  type FortuneElement,
  type FortuneTier,
} from '../fortuneLots';

const VALID_ASPECT_LEVELS = new Set<AspectLevel>(['旺', '顺', '平', '缓', '慎']);
const VALID_ELEMENTS = new Set<FortuneElement>(['木', '火', '土', '金', '水']);

describe('fortuneLots dataset and helpers', () => {
  it('contains exactly 60 strictly ordered sticks', () => {
    expect(TOTAL_FORTUNE_LOTS).toBe(60);
    expect(FORTUNE_STICKS).toHaveLength(60);
    FORTUNE_STICKS.forEach((stick, idx) => {
      expect(stick.id).toBe(idx + 1);
    });
  });

  it('matches exact tier counts and disperses tiers evenly without adjacent duplicates', () => {
    const counts: Record<FortuneTier, number> = {
      shangshang: 0,
      shangji: 0,
      zhongji: 0,
      zhongping: 0,
      zhongxia: 0,
      xiaxia: 0,
    };

    for (let i = 0; i < FORTUNE_STICKS.length; i++) {
      const stick = FORTUNE_STICKS[i];
      counts[stick.tier] += 1;
      if (i > 0) {
        expect(stick.tier).not.toBe(FORTUNE_STICKS[i - 1].tier);
      }
    }

    (Object.keys(FORTUNE_TIER_META) as FortuneTier[]).forEach((tier) => {
      expect(counts[tier]).toBe(FORTUNE_TIER_META[tier].count);
    });

    // Every block of 10 should have a diverse mix of tiers (>= 4 distinct)
    for (let start = 0; start < 60; start += 10) {
      const blockTiers = new Set(FORTUNE_STICKS.slice(start, start + 10).map((s) => s.tier));
      expect(blockTiers.size).toBeGreaterThanOrEqual(4);
    }
  });

  it('has 60 unique 4-char titles, unique 4x7 poems, balanced elements, and complete fields', () => {
    const titles = new Set<string>();
    const poems = new Set<string>();
    const elementCounts: Record<FortuneElement, number> = {
      木: 0,
      火: 0,
      土: 0,
      金: 0,
      水: 0,
    };

    const aspectKeys = Object.keys(ASPECT_LABELS) as Array<keyof typeof ASPECT_LABELS>;

    for (const stick of FORTUNE_STICKS) {
      expect([...stick.title]).toHaveLength(4);
      expect(titles.has(stick.title)).toBe(false);
      titles.add(stick.title);

      expect(stick.poem).toHaveLength(4);
      for (const line of stick.poem) {
        expect([...line]).toHaveLength(7);
      }
      const poemKey = stick.poem.join('/');
      expect(poems.has(poemKey)).toBe(false);
      poems.add(poemKey);

      expect(VALID_ELEMENTS.has(stick.element)).toBe(true);
      elementCounts[stick.element] += 1;

      expect(stick.keywords).toHaveLength(3);
      stick.keywords.forEach((k) => expect(k.trim().length).toBeGreaterThan(0));
      expect(stick.dos).toHaveLength(2);
      stick.dos.forEach((d) => expect(d.trim().length).toBeGreaterThan(0));
      expect(stick.donts).toHaveLength(2);
      stick.donts.forEach((d) => expect(d.trim().length).toBeGreaterThan(0));

      expect(stick.summary.trim().length).toBeGreaterThan(0);
      expect(stick.plainMeaning.trim().length).toBeGreaterThan(0);
      expect(stick.advice.trim().length).toBeGreaterThan(0);
      expect(stick.closingNote.trim().length).toBeGreaterThan(0);

      for (const key of aspectKeys) {
        const aspect = stick.aspects[key];
        expect(VALID_ASPECT_LEVELS.has(aspect.level)).toBe(true);
        expect(aspect.text.trim().length).toBeGreaterThan(0);
      }
    }

    (Object.keys(elementCounts) as FortuneElement[]).forEach((el) => {
      expect(elementCounts[el]).toBe(12);
    });
  });

  it('exposes tube style presets and aspect labels per contract', () => {
    expect(DEFAULT_FORTUNE_TUBE_STYLE).toBe('wood');
    expect(FORTUNE_TUBE_STYLES.map((s) => s.id)).toEqual([
      'wood',
      'vermilion',
      'jade',
      'ink',
    ]);
    expect(ASPECT_LABELS).toEqual({
      career: '事业',
      wealth: '财运',
      love: '感情',
      study: '学业',
      health: '健康',
      travel: '出行',
    });
  });

  it('looks up sticks deterministically and rejects invalid lot numbers', () => {
    expect(getFortuneStick(1)?.id).toBe(1);
    expect(getFortuneStick(7)?.title).toBe('晓云开径');
    expect(getFortuneStick(42)?.title).toBe('寒江泊舟');
    expect(getFortuneStick(60)?.id).toBe(60);

    expect(getFortuneStick(0)).toBeNull();
    expect(getFortuneStick(-3)).toBeNull();
    expect(getFortuneStick(61)).toBeNull();
    expect(getFortuneStick(1.5)).toBeNull();
    expect(getFortuneStick(Number.NaN)).toBeNull();
    expect(getFortuneStick(Number.POSITIVE_INFINITY)).toBeNull();
  });

  it('builds and parses divination lot hashes cleanly', () => {
    expect(buildDivinationLotHash(7)).toBe('#/divination/lots/7');
    expect(buildDivinationLotHash(42, 'rec 1/a')).toBe('#/divination/lots/42?rec=rec%201%2Fa');

    expect(parseDivinationLotHash('#/divination/lots/7')).toEqual({ lotNo: 7 });
    expect(parseDivinationLotHash('#/divination/lots/07?rec=abc-123')).toEqual({
      lotNo: 7,
      recordId: 'abc-123',
    });
    expect(parseDivinationLotHash(buildDivinationLotHash(42, 'rec 1/a'))).toEqual({
      lotNo: 42,
      recordId: 'rec 1/a',
    });
    expect(parseDivinationLotHash('#/divination/lots/60/')).toEqual({ lotNo: 60 });

    expect(parseDivinationLotHash('#/divination')).toBeNull();
    expect(parseDivinationLotHash('#/divination/lots/0')).toBeNull();
    expect(parseDivinationLotHash('#/divination/lots/61')).toBeNull();
    expect(parseDivinationLotHash('#/divination/lots/abc')).toBeNull();
    expect(parseDivinationLotHash('#/divination/lots/7/extra')).toBeNull();
  });
});
