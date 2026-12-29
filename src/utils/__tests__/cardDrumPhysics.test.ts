import { describe, expect, it } from 'vitest';
import {
  computeCarouselCardLayout,
  computeReleaseVelocity,
  countCenterCrossings,
  createInitialCarouselState,
  DEFAULT_CAROUSEL_PHYSICS_CONFIG,
  getCenteredCardIndex,
  getVisibleCarouselCards,
  isCarouselSettled,
  normalizePosition,
  shortestCyclicDelta,
  stepCarouselPhysics,
} from '../cardDrumPhysics';

describe('cardDrumPhysics (arched carousel)', () => {
  it('normalizes cyclic positions and computes shortest cyclic delta', () => {
    expect(normalizePosition(0, 36)).toBe(0);
    expect(normalizePosition(36, 36)).toBe(0);
    expect(normalizePosition(-1, 36)).toBe(35);
    expect(normalizePosition(73.5, 36)).toBeCloseTo(1.5, 4);

    expect(shortestCyclicDelta(1, 35, 36)).toBe(2);
    expect(shortestCyclicDelta(35, 1, 36)).toBe(-2);
    expect(shortestCyclicDelta(5, 5, 36)).toBe(0);
  });

  it('applies viscous + coulomb damping and magnetically snaps to an integer slot', () => {
    let state = {
      ...createInitialCarouselState(3.2, 78),
      velocity: 14,
    };

    for (let i = 0; i < 420; i++) {
      state = stepCarouselPhysics(state, 1 / 60, 78);
      expect(state.position).toBeGreaterThanOrEqual(0);
      expect(state.position).toBeLessThan(78);
      if (isCarouselSettled(state)) break;
    }

    expect(isCarouselSettled(state)).toBe(true);
    expect(state.velocity).toBe(0);
    expect(state.snapTarget).toBeNull();
    expect(Math.abs(state.position - Math.round(state.position))).toBeCloseTo(0, 3);
  });

  it('computes release velocity from recent 110ms window and clamps to max velocity', () => {
    const samples = [
      { position: 0, timeMs: 0 },
      { position: 0.4, timeMs: 100 },
      { position: 1.0, timeMs: 150 },
      { position: 1.4, timeMs: 200 },
    ];
    const vel = computeReleaseVelocity(samples, 36, 200);
    expect(vel).toBeCloseTo(10, 1);

    const crazySamples = [
      { position: 35.5, timeMs: 100 },
      { position: 2.0, timeMs: 120 },
    ];
    expect(computeReleaseVelocity(crazySamples, 36, 120)).toBe(
      DEFAULT_CAROUSEL_PHYSICS_CONFIG.maxVelocity
    );

    // 停顿超过 160ms 后松手速度归零
    expect(computeReleaseVelocity(samples, 36, 420)).toBe(0);
  });

  it('keeps centered card clear and neighbors well separated to prevent overlap', () => {
    const cardW = 148;
    const center = computeCarouselCardLayout(0, cardW);
    const left1 = computeCarouselCardLayout(-1, cardW);
    const right1 = computeCarouselCardLayout(1, cardW);
    const right2 = computeCarouselCardLayout(2, cardW);

    expect(center.xPx).toBe(0);
    expect(center.yPx).toBe(0);
    expect(center.scale).toBe(1);
    expect(center.opacity).toBe(1);
    expect(center.zIndex).toBe(200);

    // 定量防重叠回归：相邻卡中心距 >= 0.90 * cardWidth
    expect(Math.abs(left1.xPx)).toBeGreaterThanOrEqual(cardW * 0.9);
    expect(Math.abs(right1.xPx)).toBeGreaterThanOrEqual(cardW * 0.9);
    expect(left1.xPx).toBeCloseTo(-right1.xPx, 2);
    expect(right1.zIndex).toBeLessThan(center.zIndex);
    expect(right2.xPx).toBeGreaterThan(right1.xPx);
    expect(right2.yPx).toBeGreaterThan(right1.yPx);
  });

  it('returns virtualized window capped at 2*halfWindow+1 without duplicates', () => {
    const vis78 = getVisibleCarouselCards(78, 0, 5);
    expect(vis78).toHaveLength(11);
    expect(new Set(vis78.map((c) => c.index)).size).toBe(11);
    const center = vis78.find((c) => c.isCentered);
    expect(center?.index).toBe(0);
    expect(center?.relSlot).toBe(0);
    expect(center?.zIndex).toBe(200);

    const vis6 = getVisibleCarouselCards(6, 0, 5);
    expect(vis6).toHaveLength(6);
    expect(new Set(vis6.map((c) => c.index)).size).toBe(6);
  });

  it('identifies centered index and counts center crossings symmetrically across wrap-around', () => {
    expect(getCenteredCardIndex(36, 0)).toBe(0);
    expect(getCenteredCardIndex(36, 1.4)).toBe(1);
    expect(getCenteredCardIndex(36, 35.7)).toBe(0);

    expect(countCenterCrossings(0, 2.2, 36)).toBe(2);
    expect(countCenterCrossings(2.2, 0, 36)).toBe(2);
    expect(countCenterCrossings(0, 1.6, 36)).toBe(2);
    expect(countCenterCrossings(1.6, 0, 36)).toBe(2);

    // 跨首尾边界：35.3 (卡35) -> 0.7 (卡1) 经过卡0与卡1共 2 次；35.7 (卡0) -> 0.3 (卡0) 为 0 次；35.3 (卡35) -> 0.3 (卡0) 为 1 次
    expect(countCenterCrossings(35.3, 0.7, 36)).toBe(2);
    expect(countCenterCrossings(0.7, 35.3, 36)).toBe(2);
    expect(countCenterCrossings(35.3, 0.3, 36)).toBe(1);
    expect(countCenterCrossings(0.3, 35.3, 36)).toBe(1);
  });
});
