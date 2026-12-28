import { describe, expect, it } from 'vitest';
import {
  computeDrumRadius,
  computeReleaseVelocity,
  countCenterCrossings,
  createInitialDrumPhysicsState,
  DEFAULT_DRUM_PHYSICS_CONFIG,
  getCenteredCardIndex,
  getVisibleDrumCards,
  isDrumSettled,
  normalizeAngle,
  stepDrumPhysics,
} from '../cardDrumPhysics';

describe('cardDrumPhysics', () => {
  it('computes clamped drum radius across 14 / 22 / 36 / 78 cards', () => {
    const cardW = 120;
    const r14 = computeDrumRadius(14, cardW);
    const r36 = computeDrumRadius(36, cardW);
    const r78 = computeDrumRadius(78, cardW);

    expect(r14).toBeCloseTo(cardW * 2.1, 4);
    expect(r36).toBeGreaterThan(r14);
    expect(r78).toBeGreaterThanOrEqual(r36);
    expect(r78).toBeLessThanOrEqual(cardW * 6.2);
  });

  it('normalizes angles strictly into [0, 360)', () => {
    expect(normalizeAngle(0)).toBe(0);
    expect(normalizeAngle(360)).toBe(0);
    expect(normalizeAngle(-15)).toBe(345);
    expect(normalizeAngle(725)).toBe(5);
  });

  it('applies viscous + coulomb damping and naturally settles to zero velocity', () => {
    let state = {
      ...createInitialDrumPhysicsState(10),
      angularVelDeg: 420,
    };

    for (let i = 0; i < 300; i++) {
      state = stepDrumPhysics(state, 1 / 60);
      expect(state.rotationDeg).toBeGreaterThanOrEqual(0);
      expect(state.rotationDeg).toBeLessThan(360);
      if (isDrumSettled(state)) break;
    }

    expect(state.angularVelDeg).toBe(0);
    expect(isDrumSettled(state)).toBe(true);
  });

  it('computes release velocity from recent 110ms window and clamps to max speed', () => {
    const slowSamples = [
      { rotationDeg: 0, timeMs: 0 },
      { rotationDeg: 5, timeMs: 100 },
      { rotationDeg: 25, timeMs: 150 },
      { rotationDeg: 45, timeMs: 200 },
    ];
    const vel = computeReleaseVelocity(slowSamples, 200);
    expect(vel).toBeCloseTo(400, 1);

    const crazySamples = [
      { rotationDeg: 0, timeMs: 100 },
      { rotationDeg: 100, timeMs: 120 },
    ];
    expect(computeReleaseVelocity(crazySamples, 120)).toBe(
      DEFAULT_DRUM_PHYSICS_CONFIG.maxAngularVelDeg
    );

    // 停顿超过 160ms 后松手速度归零（按住刹停）
    expect(computeReleaseVelocity(slowSamples, 420)).toBe(0);
  });

  it('returns virtualized window capped at 2*halfWindow+1 and never duplicates cards', () => {
    const vis78 = getVisibleDrumCards(78, 0, 10);
    expect(vis78).toHaveLength(21);
    expect(new Set(vis78.map((c) => c.index)).size).toBe(21);
    const center = vis78.find((c) => c.isCentered);
    expect(center?.index).toBe(0);
    expect(center?.relDeg).toBe(0);
    expect(center?.zIndex).toBe(100);

    const vis14 = getVisibleDrumCards(14, 0, 10);
    expect(vis14).toHaveLength(14);
    expect(new Set(vis14.map((c) => c.index)).size).toBe(14);
  });

  it('identifies centered card and counts center crossings in both directions', () => {
    // 36 张牌每张间隔 10°
    expect(getCenteredCardIndex(36, 0)).toBe(0);
    expect(getCenteredCardIndex(36, -10)).toBe(1);
    expect(getCenteredCardIndex(36, 10)).toBe(35);

    expect(countCenterCrossings(0, 25, 36)).toBe(2);
    expect(countCenterCrossings(25, 5, 36)).toBe(2);
    // 落到 0° 牌位本身计入一次过中触发（与 0 -> 20 为 2 次严格对称）
    expect(countCenterCrossings(25, 0, 36)).toBe(3);
    expect(countCenterCrossings(0, 20, 36)).toBe(2);
    expect(countCenterCrossings(10, 0, 36)).toBe(1);
    // 跨零点归一化角 [0, 360)
    expect(countCenterCrossings(355, 5, 36)).toBe(1);
    expect(countCenterCrossings(5, 355, 36)).toBe(1);
  });
});
