import { describe, expect, it } from 'vitest';
import { buildWheelSlices, wheelTargetAngleForSlice, type WheelOption } from '../randomSigned';
import {
  DEFAULT_WHEEL_PHYSICS_CONFIG,
  DEG2RAD,
  RAD2DEG,
  applyWheelDragDelta,
  buildDeterministicSpinVelocity,
  computePegAnglesDeg,
  computeReleaseAngularVelocity,
  createInitialWheelPhysicsState,
  findCrossedPegCount,
  isWheelSettled,
  normalizeAngleDeg,
  pointerAngleDegFromWheel,
  readWheelSliceAtAngle,
  resolveWheelInitialAngleDeg,
  shortestSignedAngleDeltaRad,
  stepWheelPhysics,
} from '../wheelPhysics';

const SAMPLE_OPTIONS: WheelOption[] = [
  { id: '1', label: '火锅', weight: 2 },
  { id: '2', label: '烧烤', weight: 2 },
  { id: '3', label: '日料', weight: 1 },
  { id: '4', label: '茶餐厅', weight: 2 },
  { id: '5', label: '沙拉', weight: 1 },
];

describe('3D manual wheel pure physics helpers', () => {
  it('uses deterministic initial angle zero with exact slice/pointer mapping', () => {
    expect(resolveWheelInitialAngleDeg()).toBe(0);

    const slices = buildWheelSlices(SAMPLE_OPTIONS);
    expect(normalizeAngleDeg(-10)).toBe(350);
    expect(normalizeAngleDeg(725)).toBe(5);
    expect(pointerAngleDegFromWheel(90)).toBe(270);
    expect(pointerAngleDegFromWheel(-90)).toBe(90);

    // Must match wheelTargetAngleForSlice from randomSigned.ts for every slice
    for (const slice of slices) {
      const targetAngle = wheelTargetAngleForSlice(0, slice);
      const reading = readWheelSliceAtAngle(slices, targetAngle);
      expect(reading).not.toBeNull();
      expect(reading!.slice.optionIndex).toBe(slice.optionIndex);
      expect(reading!.slice.label).toBe(slice.label);
    }
  });

  it('handles pointer angle wrapping and exact sector boundaries cleanly', () => {
    const equalOptions: WheelOption[] = [
      { id: 'a', label: 'A', weight: 1 },
      { id: 'b', label: 'B', weight: 1 },
      { id: 'c', label: 'C', weight: 1 },
      { id: 'd', label: 'D', weight: 1 },
    ];
    // 4 options repeat 2x -> 8 slices of 45 deg each
    const slices = buildWheelSlices(equalOptions);
    expect(slices).toHaveLength(8);
    expect(readWheelSliceAtAngle(slices, 0)?.sliceIndex).toBe(0);
    // Turning CW by 45 deg moves pointer to local 315 deg (start of last slice)
    expect(readWheelSliceAtAngle(slices, 45)?.sliceIndex).toBe(7);
    // Turning CCW by 45 deg moves pointer to local 45 deg (start of slice 1)
    expect(readWheelSliceAtAngle(slices, -45)?.sliceIndex).toBe(1);
    // Turning CW by 359.999999999999 deg -> pointer ~ 0.000000000001 -> slice 0
    expect(readWheelSliceAtAngle(slices, 359.9999999999)?.sliceIndex).toBe(0);
    // Empty slices returns null safely
    expect(readWheelSliceAtAngle([], 120)).toBeNull();
  });

  it('extracts unique peg angles and counts crossings in both CW and CCW directions', () => {
    const slices = buildWheelSlices(SAMPLE_OPTIONS);
    const pegs = computePegAnglesDeg(slices);
    expect(pegs).toHaveLength(slices.length);
    expect(pegs[0]).toBeCloseTo(0, 5);

    // Simple 4-peg wheel at 0, 90, 180, 270
    const quadPegs = [0, 90, 180, 270];
    // Starting just before 90 CW (wheelAngle 80 -> 100 crosses peg at 270 since 90 + 270 = 360)
    expect(findCrossedPegCount(80, 100, quadPegs)).toEqual({ count: 1, direction: 1 });
    // Multi-peg CW fast jump (0 -> 360 crosses 4 pegs: 270, 180, 90, 0)
    expect(findCrossedPegCount(0, 360, quadPegs)).toEqual({ count: 4, direction: 1 });
    // Multi-peg CCW jump (0 -> -185 crosses 2 pegs: 90, 180)
    expect(findCrossedPegCount(0, -185, quadPegs)).toEqual({ count: 2, direction: -1 });
    // Tiny move inside one slice -> zero crossings
    expect(findCrossedPegCount(10, 40, quadPegs)).toEqual({ count: 0, direction: 0 });
  });

  it('computes shortest angle delta across +/-PI seam and release angular velocity', () => {
    const dCW = shortestSignedAngleDeltaRad(Math.PI - 0.1, -Math.PI + 0.1);
    expect(dCW).toBeCloseTo(0.2, 5);
    const dCCW = shortestSignedAngleDeltaRad(-Math.PI + 0.1, Math.PI - 0.1);
    expect(dCCW).toBeCloseTo(-0.2, 5);

    // Fast CW flick crossing +/-PI branch (0.6 rad over 0.06s = 10 rad/s)
    const cwVel = computeReleaseAngularVelocity(
      [
        { angleRad: Math.PI - 0.3, timeMs: 100 },
        { angleRad: Math.PI - 0.1, timeMs: 120 },
        { angleRad: -Math.PI + 0.1, timeMs: 140 },
        { angleRad: -Math.PI + 0.3, timeMs: 160 },
      ],
      165
    );
    expect(cwVel).toBeCloseTo(10, 1);

    // CCW flick
    const ccwVel = computeReleaseAngularVelocity(
      [
        { angleRad: 0.5, timeMs: 100 },
        { angleRad: 0.2, timeMs: 130 },
        { angleRad: -0.1, timeMs: 160 },
      ],
      165
    );
    expect(ccwVel).toBeCloseTo(-10, 1);

    // Holding finger still before lifting returns 0 (brake)
    expect(
      computeReleaseAngularVelocity(
        [
          { angleRad: 0, timeMs: 100 },
          { angleRad: 0.8, timeMs: 140 },
        ],
        400
      )
    ).toBe(0);

    // Extreme flick clamps to maxAngularVelRad
    const huge = computeReleaseAngularVelocity(
      [
        { angleRad: 0, timeMs: 100 },
        { angleRad: 1.5, timeMs: 110 },
      ],
      112
    );
    expect(huge).toBe(DEFAULT_WHEEL_PHYSICS_CONFIG.maxAngularVelRad);
  });

  it('decelerates smoothly under friction, kicks flapper on pegs, and settles cleanly', () => {
    const slices = buildWheelSlices(SAMPLE_OPTIONS);
    const pegs = computePegAnglesDeg(slices);

    let state = {
      ...createInitialWheelPhysicsState(0),
      angularVelRad: 14,
    };

    let totalPegHits = 0;
    let maxFlapperAbs = 0;
    const dt = 1 / 120;

    // Simulate up to 15 seconds
    for (let step = 0; step < 15 * 120; step++) {
      state = stepWheelPhysics(state, dt, pegs, false);
      totalPegHits += state.crossedPegs;
      maxFlapperAbs = Math.max(maxFlapperAbs, Math.abs(state.flapperAngleRad));
      if (isWheelSettled(state)) break;
    }

    expect(totalPegHits).toBeGreaterThan(8);
    expect(maxFlapperAbs).toBeGreaterThan(0.15);
    expect(isWheelSettled(state)).toBe(true);
    expect(state.angleRad * RAD2DEG).toBeGreaterThan(360);

    // Flapper should return to rest near 0
    expect(Math.abs(state.flapperAngleRad)).toBeLessThan(0.03);
    const winner = readWheelSliceAtAngle(slices, state.angleRad * RAD2DEG);
    expect(winner).not.toBeNull();
  });

  it('nudges wheel deterministically off a peg divider at rest', () => {
    const pegs = [0, 90, 180, 270];
    // Placed almost exactly on peg 0 with zero initial velocity
    let state = createInitialWheelPhysicsState(0.1);
    for (let i = 0; i < 600; i++) {
      state = stepWheelPhysics(state, 1 / 120, pegs, false);
      if (isWheelSettled(state)) break;
    }
    expect(isWheelSettled(state)).toBe(true);
    const finalPointer = pointerAngleDegFromWheel(state.angleRad * RAD2DEG);
    // Must end outside the narrow dead-center detent window around 0°/360°
    const distToPeg0 = Math.min(finalPointer, 360 - finalPointer);
    expect(distToPeg0).toBeGreaterThanOrEqual(DEFAULT_WHEEL_PHYSICS_CONFIG.pegDetentWindowDeg - 0.1);
  });

  it('supports drag scrubbing across pegs and deterministic spin buttons', () => {
    const pegs = [0, 90, 180, 270];
    const start = createInitialWheelPhysicsState(80);
    const afterDrag = applyWheelDragDelta(start, 20 * DEG2RAD, 0.05, pegs);
    expect(afterDrag.crossedPegs).toBe(1);
    expect(afterDrag.lastPegDir).toBe(1);
    expect(afterDrag.flapperAngleRad).toBeLessThan(0);

    const gentleCW = buildDeterministicSpinVelocity(0, 1, 'gentle', 1);
    const strongCW = buildDeterministicSpinVelocity(0, 1, 'strong', 1);
    const strongCCW = buildDeterministicSpinVelocity(0, 1, 'strong', -1);
    expect(gentleCW).toBeGreaterThan(5);
    expect(strongCW).toBeGreaterThan(gentleCW);
    expect(strongCCW).toBeCloseTo(-strongCW, 5);
  });
});
