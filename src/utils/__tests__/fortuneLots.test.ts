// @ts-expect-error -- Vitest runs in node; project tsconfig omits @types/node
import { readFileSync } from 'node:fs';
// @ts-expect-error -- Vitest runs in node; project tsconfig omits @types/node
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  ASPECT_LABELS,
  buildDivinationLotHash,
  DEFAULT_FORTUNE_TUBE_STYLE,
  FORTUNE_TIER_META,
  FORTUNE_TUBE_STYLES,
  ORACLE_SYSTEMS,
  parseDivinationLotHash,
  TOTAL_FORTUNE_LOTS,
  type AspectLevel,
  type FortuneElement,
  type FortuneTier,
  type OracleLot,
  type OracleSystemDataset,
  type OracleSystemId,
  type SignalTone,
} from '../fortuneLots';

// @ts-expect-error -- Vitest runs in node; project tsconfig omits @types/node
const ORACLES_DIR = path.resolve(process.cwd(), 'public', 'data', 'oracles');
const VALID_ASPECT_LEVELS = new Set<AspectLevel>(['旺', '顺', '平', '缓', '慎']);
const VALID_SIGNAL_TONES = new Set<SignalTone>(['positive', 'neutral', 'caution']);
const VALID_TIERS = new Set<FortuneTier>(Object.keys(FORTUNE_TIER_META) as FortuneTier[]);

function loadOracleJson(systemId: OracleSystemId): OracleSystemDataset {
  const raw = readFileSync(path.join(ORACLES_DIR, `${systemId}.json`), 'utf8');
  return JSON.parse(raw) as OracleSystemDataset;
}

function extractAuradrawElement(lot: OracleLot): FortuneElement | null {
  if (lot.subtitle) {
    const m = /五行[^木火土金水]{0,3}([木火土金水])/.exec(lot.subtitle);
    if (m) return m[1] as FortuneElement;
  }
  const block = lot.originalText.find((b) => b.label.includes('五行'));
  if (block) {
    const m = /([木火土金水])/.exec(block.content);
    if (m) return m[1] as FortuneElement;
  }
  return null;
}

describe('ORACLE_SYSTEMS metadata', () => {
  it('defines 7 systems totaling 904 lots with complete non-empty descriptions', () => {
    expect(ORACLE_SYSTEMS).toHaveLength(7);
    const total = ORACLE_SYSTEMS.reduce((sum, sys) => sum + sys.totalLots, 0);
    expect(total).toBe(904);

    const ids = new Set<OracleSystemId>();
    for (const sys of ORACLE_SYSTEMS) {
      expect(ids.has(sys.id)).toBe(false);
      ids.add(sys.id);
      expect(sys.name.trim().length).toBeGreaterThan(0);
      expect(sys.shortName.trim().length).toBeGreaterThan(0);
      expect(sys.tagline.trim().length).toBeGreaterThan(0);
      expect(sys.badgeText.trim().length).toBeGreaterThan(0);
      expect(sys.intro.trim().length).toBeGreaterThan(0);
      expect(sys.origin.trim().length).toBeGreaterThan(0);
      expect(sys.ritualGuide.trim().length).toBeGreaterThan(0);
      expect(sys.tierGuide.trim().length).toBeGreaterThan(0);
      expect(sys.focusAreas.length).toBeGreaterThan(0);
      expect(sys.signalDimensions.length).toBeGreaterThan(0);
      expect(sys.commonFaqs.length).toBeGreaterThanOrEqual(2);
      for (const faq of sys.commonFaqs) {
        expect(faq.q.trim().length).toBeGreaterThan(0);
        expect(faq.a.trim().length).toBeGreaterThan(0);
      }
    }
  });
});

describe('oracle JSON datasets (904 lots)', () => {
  it('validates structure and counts across all 7 systems', () => {
    let totalLoaded = 0;

    for (const sys of ORACLE_SYSTEMS) {
      const dataset = loadOracleJson(sys.id);
      expect(dataset.systemId).toBe(sys.id);
      expect(dataset.version.trim().length).toBeGreaterThan(0);
      expect(dataset.totalLots).toBe(sys.totalLots);
      expect(dataset.lots).toHaveLength(sys.totalLots);
      totalLoaded += dataset.lots.length;

      const poems = new Set<string>();
      const summaries = new Set<string>();

      dataset.lots.forEach((lot, idx) => {
        expect(lot.systemId).toBe(sys.id);
        expect(lot.id).toBe(idx + 1);
        expect(lot.codeLabel.trim().length).toBeGreaterThan(0);
        expect(VALID_TIERS.has(lot.tier)).toBe(true);
        expect(lot.tierLabel.trim().length).toBeGreaterThan(0);
        expect(lot.title.trim().length).toBeGreaterThan(0);
        expect(lot.poem.length).toBeGreaterThanOrEqual(1);
        lot.poem.forEach((line) => expect(line.trim().length).toBeGreaterThan(0));
        poems.add(lot.poem.map((l) => l.trim()).join('/'));

        expect(lot.keywords).toHaveLength(3);
        lot.keywords.forEach((k) => expect(k.trim().length).toBeGreaterThan(0));
        expect(lot.originalText.length).toBeGreaterThanOrEqual(1);
        expect(lot.allusion.title.trim().length).toBeGreaterThan(0);
        expect(lot.allusion.story.trim().length).toBeGreaterThanOrEqual(25);
        expect(lot.allusion.meaning.trim().length).toBeGreaterThanOrEqual(20);

        expect(lot.signals.length).toBeGreaterThanOrEqual(3);
        for (const sig of lot.signals) {
          expect(sig.category.trim().length).toBeGreaterThan(0);
          expect(sig.label.trim().length).toBeGreaterThan(0);
          expect(VALID_SIGNAL_TONES.has(sig.tone)).toBe(true);
          expect(sig.detail.trim().length).toBeGreaterThan(0);
        }

        expect(lot.interpretation.summary.trim().length).toBeGreaterThan(0);
        summaries.add(lot.interpretation.summary.trim());
        expect(lot.interpretation.plainMeaning.trim().length).toBeGreaterThan(0);
        expect(lot.interpretation.advice.trim().length).toBeGreaterThan(0);
        expect(lot.interpretation.aspects.length).toBeGreaterThanOrEqual(5);
        for (const asp of lot.interpretation.aspects) {
          expect(asp.key.trim().length).toBeGreaterThan(0);
          expect(asp.label.trim().length).toBeGreaterThan(0);
          expect(VALID_ASPECT_LEVELS.has(asp.level)).toBe(true);
          expect(asp.text.trim().length).toBeGreaterThan(0);
        }
        expect(lot.interpretation.dos).toHaveLength(2);
        expect(lot.interpretation.donts).toHaveLength(2);
        expect(lot.faqs.length).toBeGreaterThanOrEqual(2);
        expect(lot.closingNote.trim().length).toBeGreaterThan(0);
      });

      expect(poems.size).toBe(sys.totalLots);
      expect(summaries.size).toBe(sys.totalLots);
    }

    expect(totalLoaded).toBe(904);
  });

  it('preserves auradraw regression invariants (6-12-15-15-9-3 tiers, 12 per element, no adjacent dupes)', () => {
    expect(TOTAL_FORTUNE_LOTS).toBe(60);
    const auradraw = loadOracleJson('auradraw');
    const tierCounts: Record<FortuneTier, number> = {
      shangshang: 0,
      shangji: 0,
      zhongji: 0,
      zhongping: 0,
      zhongxia: 0,
      xiaxia: 0,
    };
    const elementCounts: Record<FortuneElement, number> = {
      木: 0,
      火: 0,
      土: 0,
      金: 0,
      水: 0,
    };

    auradraw.lots.forEach((lot, idx) => {
      tierCounts[lot.tier] += 1;
      if (idx > 0) {
        expect(lot.tier).not.toBe(auradraw.lots[idx - 1].tier);
      }
      const el = extractAuradrawElement(lot);
      expect(el).not.toBeNull();
      elementCounts[el as FortuneElement] += 1;
    });

    (Object.keys(FORTUNE_TIER_META) as FortuneTier[]).forEach((tier) => {
      expect(tierCounts[tier]).toBe(FORTUNE_TIER_META[tier].count);
    });
    (Object.keys(elementCounts) as FortuneElement[]).forEach((el) => {
      expect(elementCounts[el]).toBe(12);
    });
  });
});

describe('fortuneLots helpers and routing', () => {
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

  it('builds and parses multi-system and legacy divination lot hashes', () => {
    expect(buildDivinationLotHash('zhuge', 384)).toBe('#/divination/lots/zhuge/384');
    expect(buildDivinationLotHash('guandi', 12, 'rec 1/a')).toBe(
      '#/divination/lots/guandi/12?rec=rec%201%2Fa'
    );
    expect(buildDivinationLotHash(7)).toBe('#/divination/lots/7');
    expect(buildDivinationLotHash(42, 'rec 1/a')).toBe('#/divination/lots/42?rec=rec%201%2Fa');

    // Multi-system routes
    expect(parseDivinationLotHash('#/divination/lots/zhuge/384')).toEqual({
      systemId: 'zhuge',
      lotNo: 384,
    });
    expect(parseDivinationLotHash(buildDivinationLotHash('guandi', 12, 'rec 1/a'))).toEqual({
      systemId: 'guandi',
      lotNo: 12,
      recordId: 'rec 1/a',
    });
    expect(parseDivinationLotHash('#/divination/lots/mazu/60/')).toEqual({
      systemId: 'mazu',
      lotNo: 60,
    });

    // Legacy single-number routes default to auradraw
    expect(parseDivinationLotHash('#/divination/lots/7')).toEqual({
      systemId: 'auradraw',
      lotNo: 7,
    });
    expect(parseDivinationLotHash('#/divination/lots/07?rec=abc-123')).toEqual({
      systemId: 'auradraw',
      lotNo: 7,
      recordId: 'abc-123',
    });
    expect(parseDivinationLotHash('#/divination/lots/60/')).toEqual({
      systemId: 'auradraw',
      lotNo: 60,
    });

    // Invalid routes & out-of-range lot numbers
    expect(parseDivinationLotHash('#/divination')).toBeNull();
    expect(parseDivinationLotHash('#/divination/lots/0')).toBeNull();
    expect(parseDivinationLotHash('#/divination/lots/61')).toBeNull();
    expect(parseDivinationLotHash('#/divination/lots/auradraw/61')).toBeNull();
    expect(parseDivinationLotHash('#/divination/lots/zhuge/385')).toBeNull();
    expect(parseDivinationLotHash('#/divination/lots/guanyin/101')).toBeNull();
    expect(parseDivinationLotHash('#/divination/lots/mazu/0')).toBeNull();
    expect(parseDivinationLotHash('#/divination/lots/unknown/1')).toBeNull();
    expect(parseDivinationLotHash('#/divination/lots/abc')).toBeNull();
    expect(parseDivinationLotHash('#/divination/lots/7/extra')).toBeNull();
    expect(parseDivinationLotHash('#/divination/lots/auradraw/7/extra')).toBeNull();
  });
});
