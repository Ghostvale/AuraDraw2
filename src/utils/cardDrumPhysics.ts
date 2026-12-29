// 弧形扇面选牌带（Arched Coverflow Carousel）纯函数物理与几何引擎
// 零 Math.random / 零 DOM 强耦合
//
// 坐标约定：
// - 使用连续循环卡位 position ∈ [0, cardCount)，正方向向右滚动（下一张牌滑向正中）。
// - 第 i 张卡相对屏幕正中（0）的有符号循环偏移为：
//   relSlot = shortestCyclicDelta(i, position, cardCount) ∈ (-cardCount/2, cardCount/2]。

export interface CarouselPhysicsConfig {
  /** 粘性阻尼系数（1/s） */
  viscousDamping: number;
  /** 库仑干摩擦恒定减速度（cards/s²） */
  coulombFriction: number;
  /** 最大滚动速度钳位（cards/s） */
  maxVelocity: number;
  /** 低于该速度进入平滑磁吸归中（cards/s） */
  snapVelocityThreshold: number;
  /** 磁吸弹簧刚度（1/s²） */
  snapStiffness: number;
  /** 磁吸临界阻尼系数（1/s） */
  snapDamping: number;
  /** 判定完全静止的位置误差阈值（cards） */
  settlePosEpsilon: number;
  /** 判定完全静止的速度误差阈值（cards/s） */
  settleVelEpsilon: number;
}

export const DEFAULT_CAROUSEL_PHYSICS_CONFIG: CarouselPhysicsConfig = {
  viscousDamping: 3.2,
  coulombFriction: 2.6,
  maxVelocity: 26,
  snapVelocityThreshold: 0.85,
  snapStiffness: 36,
  snapDamping: 11.5,
  settlePosEpsilon: 0.004,
  settleVelEpsilon: 0.02,
};

export interface CarouselPhysicsState {
  /** 当前连续循环卡位，归一化于 [0, cardCount) */
  position: number;
  /** 当前滚动速度（cards/s） */
  velocity: number;
  /** 磁吸目标整数卡位（惯性进入低速或点击侧牌时激活） */
  snapTarget: number | null;
}

export interface CarouselDragSample {
  /** 采样时刻卡位 */
  position: number;
  /** 高精度时间戳（ms） */
  timeMs: number;
}

export interface VisibleCarouselCard {
  index: number;
  relSlot: number;
  isCentered: boolean;
  zIndex: number;
  opacity: number;
}

export interface CarouselCardLayout {
  xPx: number;
  yPx: number;
  rotateZDeg: number;
  rotateYDeg: number;
  scale: number;
  opacity: number;
  zIndex: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** 将卡位归一化至 [0, cardCount) */
export function normalizePosition(pos: number, cardCount: number): number {
  if (cardCount <= 0) return 0;
  const m = pos % cardCount;
  return m < 0 ? m + cardCount : m === 0 ? 0 : m;
}

/**
 * 计算从 fromPos 指向 toPos 的有符号最短循环位移，范围 (-cardCount/2, cardCount/2]。
 */
export function shortestCyclicDelta(
  toPos: number,
  fromPos: number,
  cardCount: number
): number {
  if (cardCount <= 0) return 0;
  let d = normalizePosition(toPos - fromPos, cardCount);
  if (d > cardCount / 2) {
    d -= cardCount;
  }
  return d === 0 ? 0 : d;
}

export function createInitialCarouselState(
  position = 0,
  cardCount = 1
): CarouselPhysicsState {
  return {
    position: normalizePosition(position, Math.max(1, cardCount)),
    velocity: 0,
    snapTarget: null,
  };
}

/**
 * 获取当前最接近屏幕正中（0）的整数卡位索引。
 */
export function getCenteredCardIndex(cardCount: number, position: number): number {
  if (cardCount <= 0) return -1;
  if (cardCount === 1) return 0;
  return Math.round(normalizePosition(position, cardCount)) % cardCount;
}

/**
 * 推进单步连续卡位物理（粘性 + 库仑干摩擦 + 低速平滑磁吸归中）。
 */
export function stepCarouselPhysics(
  state: CarouselPhysicsState,
  dtSec: number,
  cardCount: number,
  config: CarouselPhysicsConfig = DEFAULT_CAROUSEL_PHYSICS_CONFIG
): CarouselPhysicsState {
  if (cardCount <= 0) {
    return { position: 0, velocity: 0, snapTarget: null };
  }
  if (cardCount === 1) {
    return { position: 0, velocity: 0, snapTarget: null };
  }

  const dt = clamp(dtSec, 0, 0.05);
  let position = normalizePosition(state.position, cardCount);
  let velocity = clamp(state.velocity, -config.maxVelocity, config.maxVelocity);
  let snapTarget = state.snapTarget;

  if (dt <= 0) {
    return { position, velocity, snapTarget };
  }

  // 若未指定磁吸目标但速度已低于阈值，则锁定最近整数卡位准备磁吸
  if (snapTarget === null && Math.abs(velocity) < config.snapVelocityThreshold) {
    const nearest = Math.round(position) % cardCount;
    const dist = Math.abs(shortestCyclicDelta(nearest, position, cardCount));
    if (dist <= config.settlePosEpsilon && Math.abs(velocity) <= config.settleVelEpsilon) {
      return { position: normalizePosition(nearest, cardCount), velocity: 0, snapTarget: null };
    }
    snapTarget = nearest;
  }

  if (snapTarget !== null) {
    const target = normalizePosition(Math.round(snapTarget), cardCount);
    const error = shortestCyclicDelta(target, position, cardCount);
    const accel = error * config.snapStiffness - velocity * config.snapDamping;
    velocity = clamp(velocity + accel * dt, -config.maxVelocity, config.maxVelocity);
    position = normalizePosition(position + velocity * dt, cardCount);

    const nextError = shortestCyclicDelta(target, position, cardCount);
    if (
      Math.abs(nextError) <= config.settlePosEpsilon &&
      Math.abs(velocity) <= config.settleVelEpsilon
    ) {
      return { position: target, velocity: 0, snapTarget: null };
    }
    return { position, velocity, snapTarget: target };
  }

  // 高速自由滑行阶段：粘性阻尼 + 库仑干摩擦
  const sign = Math.sign(velocity);
  const dragAccel = -velocity * config.viscousDamping - sign * config.coulombFriction;
  let nextVel = velocity + dragAccel * dt;

  // 防止干摩擦导致速度反向抖动
  if (Math.sign(nextVel) !== sign || Math.abs(nextVel) < config.snapVelocityThreshold) {
    nextVel = Math.sign(nextVel) !== sign ? 0 : nextVel;
    const nextPos = normalizePosition(position + nextVel * dt, cardCount);
    return {
      position: nextPos,
      velocity: nextVel,
      snapTarget: Math.round(nextPos) % cardCount,
    };
  }

  nextVel = clamp(nextVel, -config.maxVelocity, config.maxVelocity);
  const nextPos = normalizePosition(position + nextVel * dt, cardCount);
  return { position: nextPos, velocity: nextVel, snapTarget: null };
}

/**
 * 基于释放前近 110ms 拖拽采样窗口估算滚动速度（cards/s）。
 */
export function computeReleaseVelocity(
  samples: readonly CarouselDragSample[],
  cardCount: number,
  nowMs?: number,
  config: CarouselPhysicsConfig = DEFAULT_CAROUSEL_PHYSICS_CONFIG,
  windowMs = 110,
  pauseCutoffMs = 160
): number {
  if (cardCount <= 1 || samples.length < 2) return 0;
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

  let totalDelta = 0;
  for (let i = startIdx + 1; i < samples.length; i++) {
    totalDelta += shortestCyclicDelta(
      samples[i].position,
      samples[i - 1].position,
      cardCount
    );
  }

  const dtSec = (last.timeMs - samples[startIdx].timeMs) / 1000;
  if (dtSec <= 0.004) return 0;

  const rawVel = totalDelta / dtSec;
  if (Math.abs(rawVel) < 0.2) return 0;
  return clamp(rawVel, -config.maxVelocity, config.maxVelocity);
}

/**
 * 无 3D 穿插弧形扇面选牌带单卡布局公式（纯函数，保证居中卡完整无遮挡、邻牌自然展开）。
 */
export function computeCarouselCardLayout(
  relSlot: number,
  cardWidth: number
): CarouselCardLayout {
  const absD = Math.abs(relSlot);
  const sign = relSlot === 0 ? 0 : Math.sign(relSlot);

  const xPx =
    sign * (Math.min(absD, 1) * 0.95 + Math.max(0, absD - 1) * 0.6) * cardWidth;
  const yPx = Math.pow(Math.min(absD, 4.5), 1.6) * 8.5;
  const rotateZDeg = sign * Math.min(absD * 3.6, 15);
  const rotateYDeg = -sign * Math.min(absD * 6.5, 24);
  const scale = Math.max(0.62, 1 - absD * 0.12 + Math.max(0, absD - 1) * 0.04);
  const opacity =
    absD > 4.6 ? 0 : Math.max(0.24, 1 - Math.max(0, absD - 1) * 0.22);
  const zIndex = Math.round(200 - absD * 25);

  return {
    xPx: Number(xPx.toFixed(2)),
    yPx: Number(yPx.toFixed(2)),
    rotateZDeg: Number(rotateZDeg.toFixed(2)),
    rotateYDeg: Number(rotateYDeg.toFixed(2)),
    scale: Number(scale.toFixed(3)),
    opacity: Number(opacity.toFixed(3)),
    zIndex,
  };
}

/**
 * 返回虚拟化可见窗口内的卡牌列表（默认正中 ±5 张，最多 11 项 DOM）。
 */
export function getVisibleCarouselCards(
  cardCount: number,
  position: number,
  halfWindow = 5
): VisibleCarouselCard[] {
  if (cardCount <= 0) return [];
  const safeHalf = Math.max(0, Math.floor(halfWindow));
  const centerIdx = getCenteredCardIndex(cardCount, position);
  const visited = new Set<number>();
  const result: VisibleCarouselCard[] = [];

  for (let offset = -safeHalf; offset <= safeHalf; offset++) {
    const index = ((centerIdx + offset) % cardCount + cardCount) % cardCount;
    if (visited.has(index)) continue;
    visited.add(index);

    const relSlot = shortestCyclicDelta(index, position, cardCount);
    const layout = computeCarouselCardLayout(relSlot, 120);

    result.push({
      index,
      relSlot,
      isCentered: index === centerIdx,
      zIndex: layout.zIndex,
      opacity: layout.opacity,
    });
  }

  return result;
}

/**
 * 统计滚轮从 prevPos 滑至 nextPos 时，有多少张整数卡位经过了正中。
 * 兼容跨 0 / cardCount 首尾循环边界的归一化位置（单步位移按最短循环方向展开）。
 */
export function countCenterCrossings(
  prevPos: number,
  nextPos: number,
  cardCount: number
): number {
  if (cardCount <= 1) return 0;
  let delta = nextPos - prevPos;
  if (Math.abs(delta) < 1e-6) return 0;

  // 若传入归一化循环位置且跨过边界，按最短循环位移展开
  if (
    prevPos >= 0 &&
    prevPos < cardCount &&
    nextPos >= 0 &&
    nextPos < cardCount &&
    Math.abs(delta) > cardCount / 2
  ) {
    delta = shortestCyclicDelta(nextPos, prevPos, cardCount);
  }

  const endPos = prevPos + delta;
  if (delta > 0) {
    return Math.floor(endPos + 0.5) - Math.floor(prevPos + 0.5);
  }
  return Math.ceil(prevPos - 0.5) - Math.ceil(endPos - 0.5);
}

export function isCarouselSettled(state: CarouselPhysicsState): boolean {
  return state.velocity === 0 && state.snapTarget === null;
}
