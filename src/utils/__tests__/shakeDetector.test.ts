import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  createShakeDetectorState,
  requestMotionPermission,
  stepShakeDetector,
  supportsDeviceMotion,
} from '../shakeDetector';

describe('shakeDetector pure step logic', () => {
  it('initializes a zeroed deterministic state', () => {
    expect(createShakeDetectorState()).toEqual({
      energy: 0,
      shakeCount: 0,
      lastImpulseAt: 0,
      lastSampleAt: 0,
      lastTiltX: 0,
      lastTiltY: 0,
      triggered: false,
    });
  });

  it('ignores sub-deadzone jitter and applies vertical-weighted impulse formula', () => {
    const initial = createShakeDetectorState();
    const quiet = stepShakeDetector(initial, { ax: 1, ay: 2, az: 1, timestamp: 1000 });
    // weighted = 2 + 0.65*1 + 0.35*1 = 3.0 <= 3.2
    expect(quiet.impulse).toBe(0);
    expect(quiet.didTick).toBe(false);
    expect(quiet.didTrigger).toBe(false);
    expect(quiet.state.energy).toBe(0);
    expect(quiet.state.shakeCount).toBe(0);

    // Ensure input state was not mutated
    expect(initial.lastSampleAt).toBe(0);

    const active = stepShakeDetector(quiet.state, { ax: 2, ay: 5, az: 2, timestamp: 1200 });
    // weighted = 5 + 1.3 + 0.7 = 7.0 -> impulse = 3.8
    expect(active.impulse).toBeCloseTo(3.8, 5);
    expect(active.didTick).toBe(true);
    expect(active.state.shakeCount).toBe(1);
    expect(active.state.energy).toBeGreaterThan(0);
  });

  it('enforces 140ms minimum interval between valid shake pulses', () => {
    const s0 = createShakeDetectorState();
    const r1 = stepShakeDetector(s0, { ax: 0, ay: 10, az: 0, timestamp: 1000 });
    expect(r1.didTick).toBe(true);
    expect(r1.state.shakeCount).toBe(1);

    // Too soon (100ms later)
    const r2 = stepShakeDetector(r1.state, { ax: 0, ay: 10, az: 0, timestamp: 1100 });
    expect(r2.didTick).toBe(false);
    expect(r2.state.shakeCount).toBe(1);

    // Exactly 140ms after r1 -> accepted
    const r3 = stepShakeDetector(r2.state, { ax: 0, ay: 10, az: 0, timestamp: 1140 });
    expect(r3.didTick).toBe(true);
    expect(r3.state.shakeCount).toBe(2);
  });

  it('decays accumulated energy while resting', () => {
    let state = createShakeDetectorState();
    const r1 = stepShakeDetector(state, { ax: 0, ay: 12, az: 0, timestamp: 1000 });
    state = r1.state;
    const peak = state.energy;
    expect(peak).toBeGreaterThan(0.3);

    const after1s = stepShakeDetector(state, { ax: 0, ay: 0, az: 0, timestamp: 2000 });
    expect(after1s.state.energy).toBeLessThan(peak);
    expect(after1s.state.energy).toBeGreaterThan(0);

    const after5s = stepShakeDetector(after1s.state, { ax: 0, ay: 0, az: 0, timestamp: 7000 });
    expect(after5s.state.energy).toBe(0);
  });

  it('triggers once after 3 strong shakes or 4 moderate shakes', () => {
    // 3 strong shakes spaced 250ms apart
    let strong = createShakeDetectorState();
    const strongResults = [];
    for (let i = 0; i < 4; i++) {
      const res = stepShakeDetector(strong, { ax: 2, ay: 11, az: 1, timestamp: 1000 + i * 250 });
      strong = res.state;
      strongResults.push(res.didTrigger);
    }
    expect(strongResults).toEqual([false, false, true, false]);
    expect(strong.triggered).toBe(true);
    expect(strong.energy).toBe(1);

    // 4 moderate shakes spaced 250ms apart
    let mod = createShakeDetectorState();
    const modResults = [];
    for (let i = 0; i < 5; i++) {
      const res = stepShakeDetector(mod, { ax: 1, ay: 8, az: 1, timestamp: 2000 + i * 250 });
      mod = res.state;
      modResults.push(res.didTrigger);
    }
    expect(modResults).toEqual([false, false, false, true, false]);
  });
});

describe('shakeDetector motion permission helpers', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('returns unsupported when DeviceMotionEvent is unavailable', async () => {
    vi.stubGlobal('window', undefined);
    expect(supportsDeviceMotion()).toBe(false);
    expect(await requestMotionPermission()).toBe('unsupported');
  });

  it('returns granted without prompt on Android-like environments', async () => {
    vi.stubGlobal('window', { DeviceMotionEvent: function MockDME() {} });
    expect(supportsDeviceMotion()).toBe(true);
    expect(await requestMotionPermission()).toBe('granted');
  });

  it('handles iOS requestPermission granted, denied, and rejected states', async () => {
    const grantFn = vi.fn().mockResolvedValue('granted');
    vi.stubGlobal('window', { DeviceMotionEvent: { requestPermission: grantFn } });
    expect(await requestMotionPermission()).toBe('granted');
    expect(grantFn).toHaveBeenCalledTimes(1);

    const denyFn = vi.fn().mockResolvedValue('denied');
    vi.stubGlobal('window', { DeviceMotionEvent: { requestPermission: denyFn } });
    expect(await requestMotionPermission()).toBe('denied');

    const failFn = vi.fn().mockRejectedValue(new Error('not in gesture'));
    vi.stubGlobal('window', { DeviceMotionEvent: { requestPermission: failFn } });
    expect(await requestMotionPermission()).toBe('denied');
  });
});
