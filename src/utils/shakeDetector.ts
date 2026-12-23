import { clampNumber, requestDeviceMotionPermission } from './dicePhysics';

export interface ShakeDetectorState {
  energy: number;
  shakeCount: number;
  lastImpulseAt: number;
  lastSampleAt: number;
  lastTiltX: number;
  lastTiltY: number;
  triggered: boolean;
}

export interface ShakeSampleInput {
  ax: number;
  ay: number;
  az: number;
  timestamp: number;
}

export interface ShakeStepResult {
  state: ShakeDetectorState;
  impulse: number;
  didTick: boolean;
  didTrigger: boolean;
}

export type MotionPermissionStatus = 'granted' | 'denied' | 'unsupported';

const SHAKE_DEADZONE = 3.2;
const MIN_IMPULSE_INTERVAL_MS = 140;
const ENERGY_DECAY_PER_SEC = 0.24;
const IMPULSE_TO_ENERGY_DIVISOR = 18;
const MIN_TICK_ENERGY_GAIN = 0.16;
const MAX_TICK_ENERGY_GAIN = 0.4;

function finiteOrZero(value: number): number {
  return Number.isFinite(value) ? value : 0;
}

/** 创建初始摇晃检测状态（纯函数、零随机） */
export function createShakeDetectorState(): ShakeDetectorState {
  return {
    energy: 0,
    shakeCount: 0,
    lastImpulseAt: 0,
    lastSampleAt: 0,
    lastTiltX: 0,
    lastTiltY: 0,
    triggered: false,
  };
}

/**
 * 单步推进签筒摇晃能量检测器（纯函数）：
 * - 纵轴加权：|ay| + 0.65 * |ax| + 0.35 * |az|
 * - 死区 > 3.2 m/s² 过滤手部微抖
 * - 有效脉冲最小间隔 140ms
 * - 静置随时间线性衰减
 * - 累计约 3–4 次有力甩动使 energy >= 1 时触发一次 didTrigger
 */
export function stepShakeDetector(
  state: ShakeDetectorState,
  sample: ShakeSampleInput
): ShakeStepResult {
  const ax = finiteOrZero(sample.ax);
  const ay = finiteOrZero(sample.ay);
  const az = finiteOrZero(sample.az);
  const ts = finiteOrZero(sample.timestamp);

  // 静置随时间衰减（已触发后锁存能量，仅对正向时间步生效）
  const dtSec =
    state.lastSampleAt > 0 && ts > state.lastSampleAt
      ? Math.min(5, (ts - state.lastSampleAt) / 1000)
      : 0;
  let energy = state.triggered
    ? state.energy
    : Math.max(0, state.energy - dtSec * ENERGY_DECAY_PER_SEC);

  const weighted = Math.abs(ay) + 0.65 * Math.abs(ax) + 0.35 * Math.abs(az);
  const impulse = weighted > SHAKE_DEADZONE ? weighted - SHAKE_DEADZONE : 0;

  const canTick =
    impulse > 0 &&
    !state.triggered &&
    (state.shakeCount === 0 || ts - state.lastImpulseAt >= MIN_IMPULSE_INTERVAL_MS);

  let didTick = false;
  let didTrigger = false;
  let shakeCount = state.shakeCount;
  let lastImpulseAt = state.lastImpulseAt;
  let triggered = state.triggered;

  if (canTick) {
    didTick = true;
    shakeCount += 1;
    lastImpulseAt = ts;
    const gain = clampNumber(
      impulse / IMPULSE_TO_ENERGY_DIVISOR,
      MIN_TICK_ENERGY_GAIN,
      MAX_TICK_ENERGY_GAIN
    );
    energy = Math.min(1, energy + gain);
    if (energy >= 1) {
      triggered = true;
      didTrigger = true;
    }
  }

  const targetTiltX = clampNumber(ax / 14, -1, 1);
  const targetTiltY = clampNumber(ay / 14, -1, 1);
  const lastTiltX = clampNumber(state.lastTiltX * 0.55 + targetTiltX * 0.45, -1, 1);
  const lastTiltY = clampNumber(state.lastTiltY * 0.55 + targetTiltY * 0.45, -1, 1);

  return {
    state: {
      energy,
      shakeCount,
      lastImpulseAt,
      lastSampleAt: ts > 0 ? Math.max(state.lastSampleAt, ts) : state.lastSampleAt,
      lastTiltX,
      lastTiltY,
      triggered,
    },
    impulse,
    didTick,
    didTrigger,
  };
}

/** 检测当前环境是否支持 DeviceMotionEvent */
export function supportsDeviceMotion(): boolean {
  return typeof window !== 'undefined' && 'DeviceMotionEvent' in window;
}

/**
 * 请求加速度传感器权限（须在用户手势回调栈内调用）：
 * 兼容 iOS 13+ requestPermission()、Android 免弹窗及其他环境降级。
 */
export async function requestMotionPermission(): Promise<MotionPermissionStatus> {
  if (!supportsDeviceMotion()) return 'unsupported';
  const result = await requestDeviceMotionPermission();
  if (result === 'granted') return 'granted';
  if (result === 'unsupported') return 'unsupported';
  return 'denied';
}
