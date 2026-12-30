import { describe, expect, it } from 'vitest';
import { ISLANDS, ISLANDS_BY_ID, LEGACY_HASH_ROUTES } from '../islands';

describe('V3 Sky Islands MPA registry & coordinate invariants', () => {
  it('defines 5 unique islands with valid routes, sprite paths, and viewport coordinates', () => {
    expect(ISLANDS).toHaveLength(5);
    const ids = new Set(ISLANDS.map((i) => i.id));
    expect(ids.size).toBe(5);

    for (const island of ISLANDS) {
      expect(ISLANDS_BY_ID[island.id]).toBe(island);
      expect(island.path).toBe(`/${island.id}/`);
      expect(island.spriteUrl).toBe(`/images/hub/island-${island.id}.webp`);
      expect(island.desktopPos.x).toBeGreaterThan(0);
      expect(island.desktopPos.x).toBeLessThan(100);
      expect(island.desktopPos.y).toBeGreaterThan(0);
      expect(island.desktopPos.y).toBeLessThan(100);
      expect(island.mobilePos.x).toBeGreaterThan(0);
      expect(island.mobilePos.x).toBeLessThan(100);
      expect(island.mobilePos.y).toBeGreaterThan(0);
      expect(island.mobilePos.y).toBeLessThan(100);
    }
  });

  it('maps every legacy v2 hash route to a registered V3 island path', () => {
    const validPaths = new Set<string>(ISLANDS.map((i) => i.path));
    for (const target of Object.values(LEGACY_HASH_ROUTES)) {
      expect(validPaths.has(target)).toBe(true);
    }
  });
});
