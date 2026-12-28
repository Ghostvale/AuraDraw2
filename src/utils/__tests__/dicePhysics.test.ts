import { describe, expect, it } from 'vitest';
import {
  buildDeterministicDiceSpawn,
  computeDieSize,
  isDieSettled,
  isManualDiceInputAllowed,
  needsUnstickNudge,
  normalizeSensorMotion,
  quaternionForTopFace,
  readDieTopFace,
  rotateScreenXY,
  transitionManualDicePhase,
} from '../dicePhysics';

describe('3D manual dice pure physics helpers', () => {
  it('reads all 6 canonical top faces accurately from quaternions', () => {
    for (let face = 1; face <= 6; face++) {
      const q = quaternionForTopFace(face);
      const reading = readDieTopFace(q);
      expect(reading.face).toBe(face);
      expect(reading.alignment).toBeCloseTo(1, 5);
    }
  });

  it('detects settled flat dice vs cocked/stacked dice needing a nudge', () => {
    const flatQ = quaternionForTopFace(4);
    const zero = { x: 0, y: 0, z: 0 };
    expect(isDieSettled(zero, zero, 0.5, 0.5, flatQ)).toBe(true);
    expect(needsUnstickNudge(zero, zero, 0.5, 0.5, flatQ)).toBe(false);

    // 45-degree cocked rotation around X axis -> alignment = cos(45°) ≈ 0.707 < 0.96
    const angle = Math.PI / 4;
    const cockedQ = { x: Math.sin(angle / 2), y: 0, z: 0, w: Math.cos(angle / 2) };
    expect(isDieSettled(zero, zero, 0.5, 0.5, cockedQ)).toBe(false);
    expect(needsUnstickNudge(zero, zero, 0.5, 0.5, cockedQ)).toBe(true);

    // Stacked on top of another die (zPos too high)
    expect(isDieSettled(zero, zero, 1.45, 0.5, flatQ)).toBe(false);
    expect(needsUnstickNudge(zero, zero, 1.45, 0.5, flatQ)).toBe(true);

    // Moving quickly -> neither settled nor stuck
    expect(isDieSettled({ x: 2, y: 0, z: 0 }, zero, 0.5, 0.5, flatQ)).toBe(false);
    expect(needsUnstickNudge({ x: 2, y: 0, z: 0 }, zero, 0.5, 0.5, cockedQ)).toBe(false);
  });

  it('generates deterministic non-overlapping spawns inside cup bounds', () => {
    const spawns = buildDeterministicDiceSpawn(6, 3.2, 5.4, 1.0);
    expect(spawns).toHaveLength(6);
    spawns.forEach((s, idx) => {
      expect(Math.abs(s.position.x)).toBeLessThan(3.2);
      expect(Math.abs(s.position.y)).toBeLessThan(5.4);
      expect(readDieTopFace(s.quaternion).face).toBe(idx + 1);
    });
  });

  it('scales die size safely by preset and prevents wall-to-wall jamming on narrow portrait viewports', () => {
    // Portrait iPhone cup bounds (~390x844 -> halfW ≈ 1.98, halfH ≈ 3.75)
    const sm = computeDieSize(1.98, 3.75, 6, 'sm');
    const md = computeDieSize(1.98, 3.75, 6, 'md');
    const lg = computeDieSize(1.98, 3.75, 6, 'lg');
    expect(sm).toBeLessThan(md);
    expect(md).toBeLessThan(lg);
    // 3 dice across in 6-dice mode must leave clear room inside total width (2 * 1.98 = 3.96)
    expect(md * 3).toBeLessThan(1.98 * 2 - 0.8);
    expect(lg * 3).toBeLessThan(1.98 * 2 - 0.4);

    // Narrow viewport spawns with 6 dice should never overlap or clip walls
    const spawns = buildDeterministicDiceSpawn(6, 1.98, 3.75, md);
    for (let i = 0; i < spawns.length; i++) {
      expect(Math.abs(spawns[i].position.x) + md / 2).toBeLessThanOrEqual(1.98);
      for (let j = i + 1; j < spawns.length; j++) {
        const dx = spawns[i].position.x - spawns[j].position.x;
        const dy = spawns[i].position.y - spawns[j].position.y;
        expect(Math.hypot(dx, dy)).toBeGreaterThan(md * 1.02);
      }
    }
  });

  it('normalizes iOS and Android DeviceMotion signs and screen rotation consistently', () => {
    // Phone flat face-up: Android reads +9.81 on Z, iOS reads -9.81 on Z; both must map to negative Z floor gravity
    const androidFlat = normalizeSensorMotion({ x: 0, y: 0, z: 9.81 }, { x: 0, y: 0, z: 0 }, 0, false);
    const iosFlat = normalizeSensorMotion({ x: 0, y: 0, z: -9.81 }, { x: 0, y: 0, z: 0 }, 0, true);
    expect(androidFlat.gravity.z).toBeLessThan(-18);
    expect(iosFlat.gravity.z).toBeLessThan(-18);
    expect(androidFlat.gravity.z).toBeCloseTo(iosFlat.gravity.z, 3);

    // Right tilt: Android reads negative X (-4), iOS reads positive X (+4); both should pull dice to +X
    const androidTilt = normalizeSensorMotion({ x: -4, y: 0, z: 9 }, null, 0, false);
    const iosTilt = normalizeSensorMotion({ x: 4, y: 0, z: -9 }, null, 0, true);
    expect(androidTilt.gravity.x).toBeGreaterThan(0);
    expect(iosTilt.gravity.x).toBeCloseTo(androidTilt.gravity.x, 3);

    // 90° screen rotation swaps axes cleanly
    expect(rotateScreenXY(3, 1, 90)).toEqual({ x: -1, y: 3 });
    expect(rotateScreenXY(3, 1, 270)).toEqual({ x: 1, y: -3 });
  });

  it('enforces explicit start and post-settle re-roll lock state machine', () => {
    // Initial idle state is locked against sensor/swipe impulses and accidental settle
    expect(isManualDiceInputAllowed('idle')).toBe(false);
    expect(transitionManualDicePhase('idle', 'impulse')).toBe('idle');
    expect(transitionManualDicePhase('idle', 'settle')).toBe('idle');
    expect(transitionManualDicePhase('idle', 'reroll')).toBe('idle');

    // Explicit start unlocks into armed
    expect(transitionManualDicePhase('idle', 'start')).toBe('armed');
    expect(isManualDiceInputAllowed('armed')).toBe(true);
    // Settling before any impulse must be ignored
    expect(transitionManualDicePhase('armed', 'settle')).toBe('armed');
    // Repeated start / reroll while armed are no-ops
    expect(transitionManualDicePhase('armed', 'start')).toBe('armed');
    expect(transitionManualDicePhase('armed', 'reroll')).toBe('armed');

    // First impulse while armed enters rolling
    expect(transitionManualDicePhase('armed', 'impulse')).toBe('rolling');
    expect(isManualDiceInputAllowed('rolling')).toBe(true);
    expect(transitionManualDicePhase('rolling', 'impulse')).toBe('rolling');

    // Settling locks input again immediately
    expect(transitionManualDicePhase('rolling', 'settle')).toBe('settled');
    expect(isManualDiceInputAllowed('settled')).toBe(false);
    expect(transitionManualDicePhase('settled', 'impulse')).toBe('settled');
    expect(transitionManualDicePhase('settled', 'start')).toBe('settled');
    expect(transitionManualDicePhase('settled', 'settle')).toBe('settled');

    // Explicit re-roll unlocks back to armed for the next round
    expect(transitionManualDicePhase('settled', 'reroll')).toBe('armed');
    expect(transitionManualDicePhase('rolling', 'reset')).toBe('idle');
  });
});
