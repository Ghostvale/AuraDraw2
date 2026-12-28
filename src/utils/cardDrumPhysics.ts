// 3D 垂直圆环滚筒纯函数物理引擎（零 Math.random / 零 DOM 强耦合）
//
// 角度约定：
// - 第 i 张卡放在圆环 theta_i = i * (360 / cardCount) 度；
// - 滚筒整体旋转 rotationDeg 时，第 i 张卡相对正前方屏幕中心（0°）的角度为：
//   relDeg = shortestSignedAngleDeg(rotationDeg + theta_i)。

export interface DrumPhysicsConfig {
  /** 粘性阻尼系数（1/s） */
  viscousDamping: number;
  /** 库仑干摩擦恒定减速度（deg/s²） */
  coulombFrictionDeg: number;
  /** 最大角速度钳位（deg/s） */
  maxAngularVelDeg: number;
  /** 静摩擦自然刹停阈值（deg/s） */
  stopThresholdDeg: number;
}

export const DEFAULT_DRUM_PHYSICS_CONFIG: DrumPhysicsConfig = {
  viscousDamping: 1.45,
  coulombFrictionDeg: 42,
  maxAngularVelDeg: 720,
  stopThresholdDeg: 1.6,
};

export interface DrumPhysicsState {
  /** 当前滚筒角度（度），归一化于 [0, 360) */
  rotationDeg: number;
  /** 当前角速度（deg/s），正值向右滑/顺时针增角 */
  angularVelDeg: number;
}

export interface DrumDragSample {
  /** 采样时刻滚筒角度（deg） */
  rotationDeg: number;
  /** 高精度时间戳（ms） */
  timeMs: number;
}

export interface VisibleDrumCard {
  index: number;
  relDeg: number;
  isCentered: boolean;
  zIndex: number;
  opacity: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** 归一化角度至 [0, 360) */
export function normalizeAngle(deg: number): number {
  const m = deg % 360;
  return m < 0 ? m + 360 : m === 0 ? 0 : m;
}

/** 有符号最短角差，范围 (-180, 180] */
export function shortestSignedAngleDeg(deg: number): number {
  let m = normalizeAngle(deg);
  if (m > 180) m -= 360;
  return m === 0 ? 0 : m;
}

/**
 * 自适应 3D 滚筒半径（px），适配 14 / 22 / 36 / 78 张密度。
 */
export function computeDrumRadius(cardCount: number, cardWidth: number): number {
  const safeCount = Math.max(1, cardCount);
  const safeWidth = Math.max(1, cardWidth);
  const raw = (safeCount * safeWidth * 0.48) / (2 * Math.PI);
  return clamp(raw, safeWidth * 2.1, safeWidth * 6.2);
}

export function createInitialDrumPhysicsState(rotationDeg = 0): DrumPhysicsState {
  return {
    rotationDeg: normalizeAngle(rotationDeg),
    angularVelDeg: 0,
  };
}

/**
 * 推进单步 3D 滚筒角动力学（粘性 + 库仑干摩擦 + 自然刹停阈值 + 角度归一化）。
 */
export function stepDrumPhysics(
  state: DrumPhysicsState,
  dtSec: number,
  config: DrumPhysicsConfig = DEFAULT_DRUM_PHYSICS_CONFIG
): DrumPhysicsState {
  const dt = clamp(dtSec, 0, 0.05);
  let angularVelDeg = clamp(
    state.angularVelDeg,
    -config.maxAngularVelDeg,
    config.maxAngularVelDeg
  );

  if (dt <= 0 || angularVelDeg === 0) {
    return {
      rotationDeg: normalizeAngle(state.rotationDeg),
      angularVelDeg: Math.abs(angularVelDeg) < config.stopThresholdDeg ? 0 : angularVelDeg,
    };
  }

  const sign = Math.sign(angularVelDeg);
  const dragAccel =
    -angularVelDeg * config.viscousDamping - sign * config.coulombFrictionDeg;
  let nextVel = angularVelDeg + dragAccel * dt;

  // 防止干摩擦导致速度过零反向抖动
  if (Math.sign(nextVel) !== sign || Math.abs(nextVel) < config.stopThresholdDeg) {
    nextVel = 0;
  } else {
    nextVel = clamp(nextVel, -config.maxAngularVelDeg, config.maxAngularVelDeg);
  }

  const nextRotation = normalizeAngle(state.rotationDeg + nextVel * dt);

  return {
    rotationDeg: nextRotation,
    angularVelDeg: nextVel,
  };
}

/**
 * 基于释放前近 110ms 拖拽采样窗口估算角速度（deg/s），并钳位到最大角速度。
 */
export function computeReleaseVelocity(
  samples: readonly DrumDragSample[],
  nowMs?: number,
  config: DrumPhysicsConfig = DEFAULT_DRUM_PHYSICS_CONFIG,
  windowMs = 110,
  pauseCutoffMs = 160
): number {
  if (samples.length < 2) return 0;
  const last = samples[samples.length - 1];
  const refNow = nowMs ?? last.timeMs;
  if (refNow - last.timeMs > pauseCutoffMs) return 0;

  let startIdx = samples.length - 1;
  while (startIdx > 0 && last.timeMs - samples[startIdx - 1].timeMs <= windowMs) {
    startIdx -= 1;
  }
  if (startIdx === samples.length - 1) {
    startIdx = samples.length - 2;
  }

  let totalDeltaDeg = 0;
  for (let i = startIdx + 1; i < samples.length; i++) {
    totalDeltaDeg += shortestSignedAngleDeg(
      samples[i].rotationDeg - samples[i - 1].rotationDeg
    );
  }

  const dtSec = (last.timeMs - samples[startIdx].timeMs) / 1000;
  if (dtSec <= 0.004) return 0;

  const rawVel = totalDeltaDeg / dtSec;
  if (Math.abs(rawVel) < 8) return 0;
  return clamp(rawVel, -config.maxAngularVelDeg, config.maxAngularVelDeg);
}

/**
 * 获取当前最接近屏幕正中（0°）的卡牌索引。
 */
export function getCenteredCardIndex(cardCount: number, rotationDeg: number): number {
  if (cardCount <= 0) return -1;
  if (cardCount === 1) return 0;
  const stepDeg = 360 / cardCount;
  const targetSlot = normalizeAngle(-rotationDeg) / stepDeg;
  return Math.round(targetSlot) % cardCount;
}

/**
 * 返回虚拟化可见窗口内的卡牌列表（正前方 ±halfWindow 张，最多 2*halfWindow + 1 项）。
 */
export function getVisibleDrumCards(
  cardCount: number,
  rotationDeg: number,
  halfWindow = 10
): VisibleDrumCard[] {
  if (cardCount <= 0) return [];
  const safeHalf = Math.max(0, Math.floor(halfWindow));
  const stepDeg = 360 / cardCount;
  const centerIdx = getCenteredCardIndex(cardCount, rotationDeg);
  const visited = new Set<number>();
  const result: VisibleDrumCard[] = [];

  for (let offset = -safeHalf; offset <= safeHalf; offset++) {
    const index = ((centerIdx + offset) % cardCount + cardCount) % cardCount;
    if (visited.has(index)) continue;
    visited.add(index);

    const relDeg = shortestSignedAngleDeg(rotationDeg + index * stepDeg);
    const absRel = Math.abs(relDeg);
    const normDist = safeHalf > 0 ? Math.min(1, Math.abs(offset) / (safeHalf + 1)) : 0;
    // 越接近 0° 层级越高、越不透明
    const zIndex = Math.round(100 - absRel * 0.5);
    const opacity = absRel > 115 ? 0 : Number((1 - normDist * 0.58).toFixed(3));

    result.push({
      index,
      relDeg,
      isCentered: index === centerIdx,
      zIndex,
      opacity,
    });
  }

  return result;
}

/**
 * 统计滚筒从 prevDeg 转至 nextDeg 时，有多少张卡牌经过了正中 0°。
 * 同时兼容连续未归一化角度与归一化 [0, 360) 角度（单步大于 180° 时按最短方向展开）。
 */
export function countCenterCrossings(
  prevDeg: number,
  nextDeg: number,
  cardCount: number
): number {
  if (cardCount <= 0) return 0;
  let delta = nextDeg - prevDeg;
  if (Math.abs(delta) < 1e-6) return 0;
  // 若传入的是 [0, 360) 归一化跨零点角度，展开至最短有符号位移
  if (prevDeg >= 0 && prevDeg < 360 && nextDeg >= 0 && nextDeg < 360 && Math.abs(delta) > 180) {
    delta = shortestSignedAngleDeg(delta);
  }
  const endDeg = prevDeg + delta;
  const stepDeg = 360 / cardCount;

  if (delta > 0) {
    return Math.floor(endDeg / stepDeg) - Math.floor(prevDeg / stepDeg);
  }
  return Math.ceil(prevDeg / stepDeg) - Math.ceil(endDeg / stepDeg);
}

export function isDrumSettled(state: DrumPhysicsState): boolean {
  return state.angularVelDeg === 0;
}
