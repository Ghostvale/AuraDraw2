// 3D 物理手动转盘纯数学与刚体角动力学逻辑（零 Math.random / 零浏览器强耦合，可直接单元测试）
//
// 角度约定（与 src/utils/randomSigned.ts 的 buildWheelSlices 严格一致）：
// - wheelAngleDeg / wheelAngleRad：顺时针为正，0° 时切片起点（startDeg = 0）位于 12 点钟指针正下方；
// - Three.js 俯视（+Z 朝向屏幕外）右手系中，绕 Z 轴正转是逆时针，因此渲染层赋值：mesh.rotation.z = -wheelAngleRad；
// - 指针在转盘本地坐标系中指向的扇区角度为：pointerDeg = normalizeAngleDeg(-wheelAngleDeg)。

import type { WheelSlice } from './randomSigned';

export const DEG2RAD = Math.PI / 180;
export const RAD2DEG = 180 / Math.PI;
export const TWO_PI = Math.PI * 2;

/** 归一化角度至 [0, 360) */
export function normalizeAngleDeg(deg: number): number {
  const m = deg % 360;
  return m < 0 ? m + 360 : m === 0 ? 0 : m;
}

/** 归一化弧度至 [0, 2π) */
export function normalizeAngleRad(rad: number): number {
  const m = rad % TWO_PI;
  return m < 0 ? m + TWO_PI : m === 0 ? 0 : m;
}

/** 计算从 fromRad 到 toRad 的最短有符号角位移，范围 (-π, π] */
export function shortestSignedAngleDeltaRad(fromRad: number, toRad: number): number {
  let diff = (toRad - fromRad) % TWO_PI;
  if (diff > Math.PI) diff -= TWO_PI;
  if (diff <= -Math.PI) diff += TWO_PI;
  return diff === 0 ? 0 : diff;
}

/** 根据当前转盘顺时针旋转角度，计算 12 点钟指针正下方对应的扇区局部角度 [0, 360) */
export function pointerAngleDegFromWheel(wheelAngleDeg: number): number {
  return normalizeAngleDeg(-wheelAngleDeg);
}

export interface WheelReading {
  sliceIndex: number;
  slice: WheelSlice;
  pointerDeg: number;
}

/** 精确读出当前指针落入的扇区 */
export function readWheelSliceAtAngle(
  slices: readonly WheelSlice[],
  wheelAngleDeg: number
): WheelReading | null {
  if (slices.length === 0) return null;
  const pointerDeg = pointerAngleDegFromWheel(wheelAngleDeg);

  for (let i = 0; i < slices.length; i++) {
    const slice = slices[i];
    if (pointerDeg >= slice.startDeg && pointerDeg < slice.endDeg) {
      return { sliceIndex: i, slice, pointerDeg };
    }
  }

  // 处理极小浮点边界（如 pointerDeg 恰好落在 360 - 1e-12 或等于最后一个 endDeg）
  const lastIdx = slices.length - 1;
  return { sliceIndex: lastIdx, slice: slices[lastIdx], pointerDeg };
}

/** 从扇区定义提取外圈钉柱角度列表（升序且去重，范围 [0, 360)） */
export function computePegAnglesDeg(slices: readonly WheelSlice[]): number[] {
  if (slices.length === 0) return [];
  const raw = slices.map((s) => normalizeAngleDeg(s.startDeg)).sort((a, b) => a - b);
  const unique: number[] = [];
  for (const deg of raw) {
    if (unique.length === 0 || Math.abs(deg - unique[unique.length - 1]) > 1e-4) {
      unique.push(deg);
    }
  }
  // 防止首尾 0° 与 359.9999° 重复
  if (unique.length > 1 && 360 - unique[unique.length - 1] + unique[0] <= 1e-4) {
    unique.pop();
  }
  return unique;
}

export interface PegCrossingResult {
  count: number;
  direction: 1 | -1 | 0;
}

/**
 * 精确统计转盘从 prevWheelAngleDeg 旋转到 nextWheelAngleDeg 时，
 * 有多少颗外圈钉柱经过了 12 点钟弹性拨片（支持顺/逆时针及高速跨多颗钉柱）。
 *
 * 钉柱 pegDeg 位于 12 点钟的条件是：wheelAngleDeg + pegDeg ≡ 0 (mod 360)，
 * 即 wheelAngleDeg = 360*k - pegDeg（k 为整数）。
 */
export function findCrossedPegCount(
  prevWheelAngleDeg: number,
  nextWheelAngleDeg: number,
  pegAnglesDeg: readonly number[]
): PegCrossingResult {
  const delta = nextWheelAngleDeg - prevWheelAngleDeg;
  if (Math.abs(delta) < 1e-7 || pegAnglesDeg.length === 0) {
    return { count: 0, direction: 0 };
  }

  const direction: 1 | -1 = delta > 0 ? 1 : -1;
  let count = 0;

  for (let i = 0; i < pegAnglesDeg.length; i++) {
    const pegDeg = pegAnglesDeg[i];
    if (direction === 1) {
      // 统计 (prev, next] 内的 k = (wheel + peg) / 360
      const kPrev = Math.floor((prevWheelAngleDeg + pegDeg) / 360);
      const kNext = Math.floor((nextWheelAngleDeg + pegDeg) / 360);
      if (kNext > kPrev) count += kNext - kPrev;
    } else {
      // 统计 [next, prev) 内的 k
      const kPrev = Math.ceil((prevWheelAngleDeg + pegDeg) / 360);
      const kNext = Math.ceil((nextWheelAngleDeg + pegDeg) / 360);
      if (kPrev > kNext) count += kPrev - kNext;
    }
  }

  return { count, direction: count === 0 ? 0 : direction };
}

export interface WheelPhysicsConfig {
  /** 粘性空气/轴承阻尼系数（1/s） */
  viscousDamping: number;
  /** 干摩擦恒定减速度（rad/s²） */
  coulombFriction: number;
  /** 每拨过一颗钉柱造成的角速度损耗（rad/s，低速时帮助干脆落位） */
  pegImpulseLossRad: number;
  /** 最大角速度上限（rad/s） */
  maxAngularVelRad: number;
  /** 轴承静摩擦刹停阈值（rad/s） */
  stopThresholdRad: number;
  /** 拨片弹簧刚度 */
  flapperStiffness: number;
  /** 拨片弹簧阻尼 */
  flapperDamping: number;
  /** 拨片最大偏转角（rad） */
  flapperMaxAngleRad: number;
  /** 低速钉柱防骑线推离半角（deg） */
  pegDetentWindowDeg: number;
  /** 低速钉柱推离角加速度（rad/s²） */
  pegDetentAccelRad: number;
}

export const DEFAULT_WHEEL_PHYSICS_CONFIG: WheelPhysicsConfig = {
  viscousDamping: 0.24,
  coulombFriction: 0.72,
  pegImpulseLossRad: 0.085,
  maxAngularVelRad: 22,
  stopThresholdRad: 0.065,
  flapperStiffness: 290,
  flapperDamping: 17,
  flapperMaxAngleRad: 0.66,
  pegDetentWindowDeg: 2.2,
  pegDetentAccelRad: 3.4,
};

export interface WheelPhysicsState {
  /** 顺时针旋转角（弧度），连续累加 */
  angleRad: number;
  /** 当前角速度（rad/s），正值顺时针，负值逆时针 */
  angularVelRad: number;
  /** 顶部拨片偏转角（rad） */
  flapperAngleRad: number;
  /** 顶部拨片角速度（rad/s） */
  flapperVelRad: number;
  /** 本帧拨过的钉柱数量 */
  crossedPegs: number;
  /** 本帧拨柱方向：1=顺时针，-1=逆时针，0=无 */
  lastPegDir: 1 | -1 | 0;
}

export function createInitialWheelPhysicsState(initialAngleDeg = 0): WheelPhysicsState {
  return {
    angleRad: initialAngleDeg * DEG2RAD,
    angularVelRad: 0,
    flapperAngleRad: 0,
    flapperVelRad: 0,
    crossedPegs: 0,
    lastPegDir: 0,
  };
}

/** 夹紧数值 */
export function clampWheelNumber(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** 确定性初始入场角度（严禁使用随机函数） */
export function resolveWheelInitialAngleDeg(): number {
  return 0;
}

/** 计算某个钉柱相对 12 点钟的最近有符号角距（deg，范围 (-180, 180]） */
function nearestPegOffsetDeg(wheelAngleDeg: number, pegAnglesDeg: readonly number[]): number | null {
  if (pegAnglesDeg.length === 0) return null;
  const pointerDeg = pointerAngleDegFromWheel(wheelAngleDeg);
  let best = Infinity;
  let bestSigned = 0;

  for (let i = 0; i < pegAnglesDeg.length; i++) {
    let diff = pointerDeg - pegAnglesDeg[i];
    if (diff > 180) diff -= 360;
    if (diff <= -180) diff += 360;
    const abs = Math.abs(diff);
    if (abs < best) {
      best = abs;
      bestSigned = diff;
    }
  }
  return bestSigned;
}

/** 推进单步 3D 转盘角动力学与弹性拨片弹簧方程（半隐式欧拉） */
export function stepWheelPhysics(
  state: WheelPhysicsState,
  dtSec: number,
  pegAnglesDeg: readonly number[],
  isDragging: boolean,
  config: WheelPhysicsConfig = DEFAULT_WHEEL_PHYSICS_CONFIG
): WheelPhysicsState {
  const dt = clampWheelNumber(dtSec, 0, 0.05);
  let angleRad = state.angleRad;
  let angularVelRad = clampWheelNumber(state.angularVelRad, -config.maxAngularVelRad, config.maxAngularVelRad);
  let flapperAngleRad = state.flapperAngleRad;
  let flapperVelRad = state.flapperVelRad;
  let crossedPegs = 0;
  let lastPegDir: 1 | -1 | 0 = 0;

  if (!isDragging && dt > 0) {
    const prevDeg = angleRad * RAD2DEG;

    // 1. 若低速停在钉柱正顶附近，由拨片弹力确定性推离骑线点，落入相邻扇区
    const detentOffsetDeg = nearestPegOffsetDeg(prevDeg, pegAnglesDeg);
    let inDetent = false;
    if (
      detentOffsetDeg !== null &&
      Math.abs(detentOffsetDeg) < config.pegDetentWindowDeg &&
      Math.abs(angularVelRad) < 0.85
    ) {
      inDetent = true;
      // pointerDeg = -wheelAngleDeg；若 pointerDeg >= pegDeg，减小 wheelAngleDeg 会增大 pointerDeg 远离钉柱
      const pushDir = detentOffsetDeg >= 0 ? -1 : 1;
      angularVelRad += pushDir * config.pegDetentAccelRad * dt;
    }

    // 2. 粘性阻尼 + 轴承干摩擦
    if (Math.abs(angularVelRad) > 0) {
      const sign = Math.sign(angularVelRad);
      const dragAccel = -angularVelRad * config.viscousDamping - sign * config.coulombFriction;
      const nextVel = angularVelRad + dragAccel * dt;

      // 防止干摩擦导致速度反向抖动
      if (!inDetent && Math.sign(nextVel) !== sign) {
        angularVelRad = 0;
      } else {
        angularVelRad = nextVel;
      }
    }

    angleRad += angularVelRad * dt;
    const nextDeg = angleRad * RAD2DEG;

    // 3. 钉柱经过检测与碰撞阻尼
    const crossing = findCrossedPegCount(prevDeg, nextDeg, pegAnglesDeg);
    crossedPegs = crossing.count;
    lastPegDir = crossing.direction;

    if (crossing.count > 0) {
      const speed = Math.abs(angularVelRad);
      const loss = crossing.count * config.pegImpulseLossRad;
      const reduced = Math.max(0, speed - loss);
      angularVelRad = crossing.direction * reduced;

      // 触发拨片弹性偏转（顺时针旋转把拨片下端扫向右/负角或正角，视觉上随来柱方向让位）
      const kickMag = clampWheelNumber(0.32 + speed * 0.045, 0.3, 0.95);
      flapperAngleRad = clampWheelNumber(
        -crossing.direction * Math.min(config.flapperMaxAngleRad, kickMag * 0.65),
        -config.flapperMaxAngleRad,
        config.flapperMaxAngleRad
      );
      flapperVelRad = -crossing.direction * clampWheelNumber(speed * 0.75, 2.2, 9.5);
    }

    // 4. 轴承静摩擦刹停（确保不处于骑线推离区间时干脆停稳）
    if (!inDetent && Math.abs(angularVelRad) < config.stopThresholdRad) {
      angularVelRad = 0;
    }

    angularVelRad = clampWheelNumber(angularVelRad, -config.maxAngularVelRad, config.maxAngularVelRad);
  }

  // 5. 拨片阻尼弹簧回归方程（无论是否拖拽中都要丝滑回弹）
  if (dt > 0) {
    const springAccel =
      -config.flapperStiffness * flapperAngleRad - config.flapperDamping * flapperVelRad;
    flapperVelRad += springAccel * dt;
    flapperAngleRad += flapperVelRad * dt;
    flapperAngleRad = clampWheelNumber(
      flapperAngleRad,
      -config.flapperMaxAngleRad,
      config.flapperMaxAngleRad
    );

    if (Math.abs(flapperAngleRad) < 0.002 && Math.abs(flapperVelRad) < 0.02) {
      flapperAngleRad = 0;
      flapperVelRad = 0;
    }
  }

  return {
    angleRad,
    angularVelRad,
    flapperAngleRad,
    flapperVelRad,
    crossedPegs,
    lastPegDir,
  };
}

/** 拖拽模式下，将目标顺时针角位移直接同步到物理状态并触发拨片拨动 */
export function applyWheelDragDelta(
  state: WheelPhysicsState,
  deltaRad: number,
  dtSec: number,
  pegAnglesDeg: readonly number[],
  config: WheelPhysicsConfig = DEFAULT_WHEEL_PHYSICS_CONFIG
): WheelPhysicsState {
  const prevDeg = state.angleRad * RAD2DEG;
  const nextAngleRad = state.angleRad + deltaRad;
  const nextDeg = nextAngleRad * RAD2DEG;
  const crossing = findCrossedPegCount(prevDeg, nextDeg, pegAnglesDeg);

  let flapperAngleRad = state.flapperAngleRad;
  let flapperVelRad = state.flapperVelRad;
  const instantVel =
    dtSec > 0.001
      ? clampWheelNumber(deltaRad / dtSec, -config.maxAngularVelRad, config.maxAngularVelRad)
      : state.angularVelRad;

  if (crossing.count > 0) {
    flapperAngleRad = -crossing.direction * Math.min(config.flapperMaxAngleRad, 0.44);
    flapperVelRad = -crossing.direction * 4.8;
  }

  return {
    angleRad: nextAngleRad,
    angularVelRad: instantVel,
    flapperAngleRad,
    flapperVelRad,
    crossedPegs: crossing.count,
    lastPegDir: crossing.direction,
  };
}

export interface PointerAngleSample {
  /** 指针相对于转盘中心的屏幕极角（弧度，atan2(dy, dx)，顺时针为正） */
  angleRad: number;
  /** 高精度时间戳（ms） */
  timeMs: number;
}

/**
 * 基于释放前最近采样窗口估算切向释放角速度（rad/s，顺时针为正）。
 * - 若释放前手指已停顿超过 pauseCutoffMs，返回 0（支持按住刹车停盘）；
 * - 跨越 ±π 分支时自动展开，防止反向爆冲。
 */
export function computeReleaseAngularVelocity(
  samples: readonly PointerAngleSample[],
  nowMs: number,
  maxSpeedRad = DEFAULT_WHEEL_PHYSICS_CONFIG.maxAngularVelRad,
  windowMs = 120,
  pauseCutoffMs = 160
): number {
  if (samples.length < 2) return 0;
  const last = samples[samples.length - 1];
  if (nowMs - last.timeMs > pauseCutoffMs) return 0;

  // 从末尾向前找最早落在 windowMs 内的采样点
  let startIdx = samples.length - 1;
  while (startIdx > 0 && last.timeMs - samples[startIdx - 1].timeMs <= windowMs) {
    startIdx -= 1;
  }
  if (startIdx === samples.length - 1) {
    startIdx = samples.length - 2;
  }

  let totalDeltaRad = 0;
  for (let i = startIdx + 1; i < samples.length; i++) {
    totalDeltaRad += shortestSignedAngleDeltaRad(samples[i - 1].angleRad, samples[i].angleRad);
  }

  const dtSec = (last.timeMs - samples[startIdx].timeMs) / 1000;
  if (dtSec <= 0.004) return 0;

  const rawVel = totalDeltaRad / dtSec;
  // 忽略极微小的手指抖动
  if (Math.abs(rawVel) < 0.25) return 0;
  return clampWheelNumber(rawVel, -maxSpeedRad, maxSpeedRad);
}

/** 判断转盘本体及拨片是否均已完全停稳 */
export function isWheelSettled(state: WheelPhysicsState): boolean {
  return (
    Math.abs(state.angularVelRad) === 0 &&
    Math.abs(state.flapperAngleRad) <= 0.03 &&
    Math.abs(state.flapperVelRad) <= 0.25
  );
}

/**
 * 确定性辅助轻拨/猛甩角速度（仅用于桌面快捷按钮，绝不使用 Math.random / crypto）。
 * 根据当前角度与操作序号产生自然不同的初速度，确保多次点击体验丰富且可预测。
 */
export function buildDeterministicSpinVelocity(
  currentAngleDeg: number,
  spinCount: number,
  level: 'gentle' | 'strong',
  direction: 1 | -1 = 1
): number {
  const phase = normalizeAngleDeg(currentAngleDeg) * DEG2RAD + spinCount * 1.17;
  const wave = (Math.sin(phase) + 1) * 0.5; // [0, 1]
  if (level === 'gentle') {
    return direction * (6.2 + wave * 3.1);
  }
  return direction * (13.8 + wave * 5.6);
}
