// 3D 物理摇骰子纯数学与传感器逻辑（零 Math.random / 零浏览器强耦合，可直接单元测试）

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface Quat {
  x: number;
  y: number;
  z: number;
  w: number;
}

export interface DieFaceSpec {
  face: number;
  normal: Vec3;
}

/**
 * 与 Three.js RoundedBoxGeometry 6 个材质组严格一一对应的局部面法向量：
 * group 0 (+X) -> 2, group 1 (-X) -> 5
 * group 2 (+Y) -> 3, group 3 (-Y) -> 4
 * group 4 (+Z) -> 1, group 5 (-Z) -> 6
 * 对面之和均为 7，且从 (+1,+1,+1) 俯视 1 -> 2 -> 3 为逆时针标准赌场骰子排布。
 */
export const DIE_FACE_NORMALS: readonly DieFaceSpec[] = [
  { face: 2, normal: { x: 1, y: 0, z: 0 } },
  { face: 5, normal: { x: -1, y: 0, z: 0 } },
  { face: 3, normal: { x: 0, y: 1, z: 0 } },
  { face: 4, normal: { x: 0, y: -1, z: 0 } },
  { face: 1, normal: { x: 0, y: 0, z: 1 } },
  { face: 6, normal: { x: 0, y: 0, z: -1 } },
] as const;

const INV_SQRT2 = Math.SQRT1_2;

/** 返回使指定点数朝向 +Z（屏幕正上方）的初始单位四元数 */
export function quaternionForTopFace(face: number): Quat {
  switch (face) {
    case 1:
      return { x: 0, y: 0, z: 0, w: 1 };
    case 2:
      return { x: 0, y: -INV_SQRT2, z: 0, w: INV_SQRT2 };
    case 3:
      return { x: INV_SQRT2, y: 0, z: 0, w: INV_SQRT2 };
    case 4:
      return { x: -INV_SQRT2, y: 0, z: 0, w: INV_SQRT2 };
    case 5:
      return { x: 0, y: INV_SQRT2, z: 0, w: INV_SQRT2 };
    case 6:
      return { x: 1, y: 0, z: 0, w: 0 };
    default:
      return { x: 0, y: 0, z: 0, w: 1 };
  }
}

/** 用单位四元数旋转三维向量 */
export function rotateVecByQuat(v: Vec3, q: Quat): Vec3 {
  const tx = 2 * (q.y * v.z - q.z * v.y);
  const ty = 2 * (q.z * v.x - q.x * v.z);
  const tz = 2 * (q.x * v.y - q.y * v.x);
  return {
    x: v.x + q.w * tx + (q.y * tz - q.z * ty),
    y: v.y + q.w * ty + (q.z * tx - q.x * tz),
    z: v.z + q.w * tz + (q.x * ty - q.y * tx),
  };
}

export interface TopFaceReading {
  face: number;
  /** 朝上面法向量与世界 +Z 的点积，越接近 1 表示越平稳放平 */
  alignment: number;
}

/** 根据骰子刚体当前四元数精确读出朝向屏幕（+Z）的点数 */
export function readDieTopFace(q: Quat): TopFaceReading {
  let bestFace = 1;
  let bestDot = -Infinity;

  for (const spec of DIE_FACE_NORMALS) {
    const rotated = rotateVecByQuat(spec.normal, q);
    if (rotated.z > bestDot) {
      bestDot = rotated.z;
      bestFace = spec.face;
    }
  }

  return { face: bestFace, alignment: bestDot };
}

export function vec3Length(v: Vec3): number {
  return Math.hypot(v.x, v.y, v.z);
}

export const SETTLE_LINEAR_EPS = 0.16;
export const SETTLE_ANGULAR_EPS = 0.32;
export const SETTLE_ALIGNMENT_MIN = 0.96;

/** 判断单颗骰子是否已完全平放且停稳在绒布底面 */
export function isDieSettled(
  vel: Vec3,
  angVel: Vec3,
  zPos: number,
  halfSize: number,
  q: Quat
): boolean {
  if (vec3Length(vel) > SETTLE_LINEAR_EPS) return false;
  if (vec3Length(angVel) > SETTLE_ANGULAR_EPS) return false;
  if (zPos > halfSize * 1.48) return false;
  return readDieTopFace(q).alignment >= SETTLE_ALIGNMENT_MIN;
}

/** 判断单颗骰子是否已几乎静止但呈歪斜/叠罗汉状态，需要轻微物理轻推倒平 */
export function needsUnstickNudge(
  vel: Vec3,
  angVel: Vec3,
  zPos: number,
  halfSize: number,
  q: Quat
): boolean {
  if (vec3Length(vel) > SETTLE_LINEAR_EPS * 0.9) return false;
  if (vec3Length(angVel) > SETTLE_ANGULAR_EPS * 0.9) return false;
  return zPos > halfSize * 1.48 || readDieTopFace(q).alignment < SETTLE_ALIGNMENT_MIN;
}

export type DieSizePreset = 'sm' | 'md' | 'lg';

export const DIE_SIZE_SCALES: Record<DieSizePreset, number> = {
  sm: 0.76,
  md: 1.0,
  lg: 1.24,
};

/**
 * 结合骰盅可视边界、骰子颗数与用户尺寸档位计算单颗骰子边长，
 * 在竖屏小宽下自动给多骰留出翻滚余量，避免横排卡死或叠罗汉。
 */
export function computeDieSize(
  halfW: number,
  halfH: number,
  count: number,
  sizePreset: DieSizePreset = 'md'
): number {
  const clamped = Math.min(6, Math.max(1, Math.round(count)));
  const cols = clamped <= 2 ? clamped : clamped <= 4 ? 2 : 3;
  const minDim = Math.min(halfW * 2, halfH * 2);
  const baseRatio = clamped <= 2 ? 0.23 : clamped <= 4 ? 0.205 : 0.18;
  const baseSize = clampNumber(minDim * baseRatio, 0.54, 1.08);
  const scale = DIE_SIZE_SCALES[sizePreset] ?? 1.0;
  // 留出横向翻滚间隙，防止多颗骰子在窄屏贴墙卡死
  const maxSafeWidth = (halfW * 2) / (cols + 0.55);
  return clampNumber(baseSize * scale, 0.44, Math.min(1.22, maxSafeWidth));
}

export interface DieSpawnTransform {
  position: Vec3;
  quaternion: Quat;
}

/**
 * 确定性骰子入场排布（零 Math.random）：
 * 1–6 颗骰子按居中对称网格排布于骰盅绒布上方，初始点数依次为 1..N。
 */
export function buildDeterministicDiceSpawn(
  count: number,
  halfW: number,
  halfH: number,
  dieSize: number
): DieSpawnTransform[] {
  const clamped = Math.min(6, Math.max(1, Math.round(count)));
  const cols = clamped <= 2 ? clamped : clamped <= 4 ? 2 : 3;
  const rows = Math.ceil(clamped / cols);
  const maxSpanX = Math.max(0, halfW - dieSize * 0.58) * 2;
  const maxSpanY = Math.max(0, halfH - dieSize * 0.58) * 2;
  const gapX = cols > 1 ? Math.min(dieSize * 1.55, maxSpanX / (cols - 1)) : 0;
  const gapY = rows > 1 ? Math.min(dieSize * 1.55, maxSpanY / (rows - 1)) : 0;
  const startZ = dieSize * 0.65;

  const spawns: DieSpawnTransform[] = [];
  for (let i = 0; i < clamped; i++) {
    const row = Math.floor(i / cols);
    const col = i % cols;
    const itemsInRow = row === rows - 1 ? clamped - row * cols : cols;
    const x = (col - (itemsInRow - 1) / 2) * gapX;
    const y = ((rows - 1) / 2 - row) * gapY;
    spawns.push({
      position: { x, y, z: startZ + i * 0.04 },
      quaternion: quaternionForTopFace((i % 6) + 1),
    });
  }
  return spawns;
}

export function clampNumber(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

/** 按屏幕旋转角度将设备传感器的 (x, y) 映射回当前视口坐标系 */
export function rotateScreenXY(x: number, y: number, screenAngleDeg: number): { x: number; y: number } {
  const angle = ((Math.round(screenAngleDeg / 90) * 90) % 360 + 360) % 360;
  switch (angle) {
    case 90:
      return { x: -y, y: x };
    case 180:
      return { x: -x, y: -y };
    case 270:
      return { x: y, y: -x };
    default:
      return { x, y };
  }
}

export interface SensorForceOutput {
  /** 映射到物理世界的重力向量（压向绒布底面 -Z，侧倾带动滚动） */
  gravity: Vec3;
  /** 摇晃产生的高频线性惯性加速度 */
  shakeAccel: Vec3;
  /** 本帧摇晃强度标量，用于判断是否处于主动摇晃状态 */
  shakeMagnitude: number;
}

/**
 * 归一化手机 DeviceMotion 传感器数据：
 * - 依据等效原理，Android (W3C) 读数为 (a_cup - g)，需取反；iOS Safari 符号与 W3C 相反，直接同号；
 * - 结合屏幕旋转角校正 XY 轴；
 * - 保证在自然斜握（45°–75°）看屏幕时仍有足够 -Z 贴底重力，同时忠实响应左右前后倾斜与三维甩动。
 */
export function normalizeSensorMotion(
  accelIncludingGravity: Partial<Vec3> | null | undefined,
  linearAccel: Partial<Vec3> | null | undefined,
  screenAngleDeg: number,
  isAppleMobile: boolean
): SensorForceOutput {
  const sign = isAppleMobile ? 1 : -1;

  const gxRaw = (accelIncludingGravity?.x ?? 0) * sign;
  const gyRaw = (accelIncludingGravity?.y ?? 0) * sign;
  const gzRaw = (accelIncludingGravity?.z ?? -9.81) * sign;
  const gRot = rotateScreenXY(gxRaw, gyRaw, screenAngleDeg);

  // 倾斜分量温和映射：保证 0°–45° 自然握持观看时停稳骰子不滑堆底边，大幅倾斜与甩动时顺畅滚动
  const gravity: Vec3 = {
    x: clampNumber(gRot.x * 1.15, -13, 13),
    y: clampNumber(gRot.y * 1.15, -13, 13),
    z: clampNumber(Math.min(-24, gzRaw * 2.6), -36, -24),
  };

  let shakeAccel: Vec3 = { x: 0, y: 0, z: 0 };
  if (
    linearAccel &&
    (linearAccel.x !== undefined || linearAccel.y !== undefined || linearAccel.z !== undefined)
  ) {
    const axRaw = (linearAccel.x ?? 0) * sign;
    const ayRaw = (linearAccel.y ?? 0) * sign;
    const azRaw = (linearAccel.z ?? 0) * sign;
    const aRot = rotateScreenXY(axRaw, ayRaw, screenAngleDeg);
    shakeAccel = {
      x: clampNumber(aRot.x, -35, 35),
      y: clampNumber(aRot.y, -35, 35),
      z: clampNumber(azRaw, -35, 35),
    };
  }

  return {
    gravity,
    shakeAccel,
    shakeMagnitude: vec3Length(shakeAccel),
  };
}

export type ManualDicePhase = 'idle' | 'armed' | 'rolling' | 'settled';

export type ManualDiceEvent = 'start' | 'impulse' | 'settle' | 'reroll' | 'reset';

/** 仅在手动点击「开始摇骰」或「再摇一次」后的 armed/rolling 阶段允许传感器与划屏驱动骰子 */
export function isManualDiceInputAllowed(phase: ManualDicePhase): boolean {
  return phase === 'armed' || phase === 'rolling';
}

/**
 * 手动摇骰状态机转换（纯函数）：
 * - idle / settled 均锁定输入，任何 impulse 都会被忽略；
 * - 只有显式 start / reroll 才会解锁到 armed；
 * - 只有 rolling 停稳后才会 settle 并重新锁定。
 */
export function transitionManualDicePhase(
  current: ManualDicePhase,
  event: ManualDiceEvent
): ManualDicePhase {
  switch (event) {
    case 'start':
      return current === 'idle' ? 'armed' : current;
    case 'reroll':
      return current === 'settled' ? 'armed' : current;
    case 'impulse':
      return isManualDiceInputAllowed(current) ? 'rolling' : current;
    case 'settle':
      return current === 'rolling' ? 'settled' : current;
    case 'reset':
      return 'idle';
  }
}

export type SensorPermissionState = 'granted' | 'needs-permission' | 'denied' | 'unsupported';

export function detectAppleMobile(): boolean {
  if (typeof navigator === 'undefined') return false;
  return (
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  );
}

/**
 * 须在用户点击手势回调栈内同步调用，以满足 iOS 13+ Safari / PWA 的 DeviceMotion 授权要求。
 */
export async function requestDeviceMotionPermission(): Promise<SensorPermissionState> {
  if (typeof window === 'undefined' || !('DeviceMotionEvent' in window)) {
    return 'unsupported';
  }
  const dme = window.DeviceMotionEvent as unknown as {
    requestPermission?: () => Promise<'granted' | 'denied'>;
  };
  if (typeof dme.requestPermission === 'function') {
    try {
      const res = await dme.requestPermission();
      return res === 'granted' ? 'granted' : 'denied';
    } catch {
      return 'needs-permission';
    }
  }
  return 'granted';
}
