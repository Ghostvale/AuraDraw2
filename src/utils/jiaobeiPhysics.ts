// 掷筊（杯珓）纯领域逻辑、3D 复合碰撞体规格、轨迹求解与四态锁状态机
// 严禁使用 Math.random() 或 crypto.getRandomValues()；复用 dicePhysics 传感器与四元数工具。

import {
  clampNumber,
  detectAppleMobile,
  normalizeSensorMotion,
  requestDeviceMotionPermission,
  rotateVecByQuat,
  vec3Length,
  type Quat,
  type SensorPermissionState,
  type Vec3,
} from './dicePhysics';

export {
  clampNumber,
  detectAppleMobile,
  normalizeSensorMotion,
  requestDeviceMotionPermission,
  rotateVecByQuat,
  vec3Length,
};
export type { Quat, SensorPermissionState, Vec3 };

export type JiaobeiFace = 'flat' | 'curved';
export type JiaobeiOutcomeId = 'sheng' | 'xiao' | 'yin';
export type JiaobeiArenaPhase = 'idle' | 'armed' | 'rolling' | 'settled';

export interface JiaobeiOutcomeMeta {
  id: JiaobeiOutcomeId;
  name: string;
  shortLabel: string;
  faceSummary: string;
  meaning: string;
  detail: string;
  probabilityLabel: string;
  /** 语义印章主色（在 CSS 中通过 color-mix 兼容明暗模式） */
  accentColor: string;
}

export const JIAOBEI_OUTCOMES: Record<JiaobeiOutcomeId, JiaobeiOutcomeMeta> = {
  sheng: {
    id: 'sheng',
    name: '圣筊',
    shortLabel: '应允 · 吉',
    faceSummary: '一平一凸（阳阴相合）',
    meaning: '神明应允，可行吉利',
    detail: '阴阳和谐、首尾呼应，表示所问之事得其所宜，可顺势而行。',
    probabilityLabel: '50%',
    accentColor: '#c8281c',
  },
  xiao: {
    id: 'xiao',
    name: '笑筊',
    shortLabel: '笑而不答',
    faceSummary: '两平朝上（双阳）',
    meaning: '问题未明或已有定见，宜厘清再问',
    detail: '多为条件尚未交代清楚、心意未定或事已明了，建议细化问题后再诚心重掷。',
    probabilityLabel: '25%',
    accentColor: '#c98512',
  },
  yin: {
    id: 'yin',
    name: '阴筊',
    shortLabel: '暂不宜行',
    faceSummary: '两凸朝上（双阴）',
    meaning: '暂不宜行，宜守待时机或另谋他策',
    detail: '亦称「怒筊 / 盖筊」，提示此刻机缘未熟或方向待商榷，不妨暂缓再审。',
    probabilityLabel: '25%',
    accentColor: '#5b4b8a',
  },
};

export const JIAOBEI_OUTCOME_ORDER: readonly JiaobeiOutcomeId[] = ['sheng', 'xiao', 'yin'];

export const JIAOBEI_FACE_META: Record<
  JiaobeiFace,
  { label: string; short: string; polarity: string; description: string }
> = {
  flat: {
    label: '平面（阳面）',
    short: '平 · 阳',
    polarity: '阳',
    description: '原木劈平面朝上',
  },
  curved: {
    label: '凸面（阴面）',
    short: '凸 · 阴',
    polarity: '阴',
    description: '朱砂漆凸面朝上',
  },
};

export const JIAOBEI_INTRO = {
  title: '掷筊问卜（杯珓）',
  origin:
    '古称「杯珓」，以一正一反成对的新月形木质筊杯合掌默问后轻掷于案：劈平之面为阳，朱漆凸背为阴，借落定朝向回应是非疑难。',
  etiquette: '清晰发问礼仪：一事一问、是非明确（如“是否适合此时推进……”），忌笼统含糊或一问多事。',
} as const;

// --- 局部几何基准常量（与 jiaobeiGeometry.ts 严格一致） ---
export const JIAOBEI_HALF_LENGTH = 0.88;
export const JIAOBEI_Z_FLAT = 0.15;
export const JIAOBEI_Z_MIN = -0.25;
export const JIAOBEI_TOTAL_THICKNESS = JIAOBEI_Z_FLAT - JIAOBEI_Z_MIN; // 0.40

// --- 物理调优常量 ---
export const JIAOBEI_GRAVITY: Readonly<Vec3> = { x: 0, y: 0, z: -26 };
export const JIAOBEI_LINEAR_DAMPING = 0.24;
export const JIAOBEI_ANGULAR_DAMPING = 0.36;
export const JIAOBEI_SETTLE_LINEAR_EPS = 0.14;
export const JIAOBEI_SETTLE_ANGULAR_EPS = 0.30;
export const JIAOBEI_SETTLE_ALIGNMENT_MIN = 0.85;
export const JIAOBEI_SETTLE_HOLD_MS = 420;
export const JIAOBEI_UNSTICK_HOLD_MS = 280;

// --- 签名随机数映射 ---

/** RANDOM.ORG 整数 0/1 映射为单只筊杯朝上面：0 -> 凸面(阴)，1 -> 平面(阳) */
export function signedIntToJiaobeiFace(value: number): JiaobeiFace {
  if (value === 0) return 'curved';
  if (value === 1) return 'flat';
  throw new Error(`掷筊返回值越界（${String(value)}），预期为 0（凸面）或 1（平面）。`);
}

export function classifyJiaobeiOutcome(
  faces: readonly [JiaobeiFace, JiaobeiFace]
): JiaobeiOutcomeMeta {
  const [f0, f1] = faces;
  if (f0 !== f1) return JIAOBEI_OUTCOMES.sheng;
  if (f0 === 'flat') return JIAOBEI_OUTCOMES.xiao;
  return JIAOBEI_OUTCOMES.yin;
}

export interface JiaobeiResult {
  faces: [JiaobeiFace, JiaobeiFace];
  outcome: JiaobeiOutcomeMeta;
}

export function mapSignedIntegersToJiaobei(ints: readonly number[]): JiaobeiResult {
  if (ints.length < 2) {
    throw new Error(`掷筊返回值数量不足（${ints.length}），预期为 2 个整数。`);
  }
  const faces: [JiaobeiFace, JiaobeiFace] = [
    signedIntToJiaobeiFace(ints[0]),
    signedIntToJiaobeiFace(ints[1]),
  ];
  return {
    faces,
    outcome: classifyJiaobeiOutcome(faces),
  };
}

export function formatJiaobeiRecordSubtitle(
  faces: readonly [JiaobeiFace, JiaobeiFace],
  outcome: JiaobeiOutcomeMeta
): string {
  const left = JIAOBEI_FACE_META[faces[0]].short;
  const right = JIAOBEI_FACE_META[faces[1]].short;
  return `左筊：${left} · 右筊：${right} · ${outcome.meaning}`;
}

// --- 8 子体复合碰撞体规格（3 平底共面 Box + 5 弧背球 Sphere） ---

export interface JiaobeiBoxSpec {
  halfExtents: Vec3;
  offset: Vec3;
  yaw: number;
}

export interface JiaobeiSphereSpec {
  radius: number;
  offset: Vec3;
}

export interface JiaobeiColliderSpecs {
  boxes: JiaobeiBoxSpec[];
  spheres: JiaobeiSphereSpec[];
}

/**
 * 构建与月牙视觉网格严丝合缝的 8 子体 Compound 碰撞体规格：
 * - 3 个共面扁盒顶面均齐平于 local z = +0.15 * S，中心盒覆盖 COM (0,0)，确保凸面朝上时平底稳贴桌面不晃动；
 * - 5 个弧背球体严格内缩于劈平面以下（top <= +0.14 * S < +0.15 * S），
 *   主弧背双球对称包夹质心 (0,0) 并相切于 local z = -0.25 * S，实现自然摇篮晃动且平面/凸面均可稳定落定。
 */
export function buildJiaobeiColliderSpecs(scale = 1): JiaobeiColliderSpecs {
  const s = scale;
  return {
    boxes: [
      {
        halfExtents: { x: 0.36 * s, y: 0.18 * s, z: 0.015 * s },
        offset: { x: 0, y: 0.02 * s, z: 0.135 * s },
        yaw: 0,
      },
      {
        halfExtents: { x: 0.26 * s, y: 0.11 * s, z: 0.015 * s },
        offset: { x: -0.48 * s, y: -0.06 * s, z: 0.135 * s },
        yaw: 0.32,
      },
      {
        halfExtents: { x: 0.26 * s, y: 0.11 * s, z: 0.015 * s },
        offset: { x: 0.48 * s, y: -0.06 * s, z: 0.135 * s },
        yaw: -0.32,
      },
    ],
    spheres: [
      // 三点微拱主弧背支撑球（bottom = -0.25S, top = +0.14S < +0.15S），稳健包夹质心 (0,0) 且防边缘侧立
      { radius: 0.195 * s, offset: { x: -0.14 * s, y: 0.12 * s, z: -0.055 * s } },
      { radius: 0.195 * s, offset: { x: 0.14 * s, y: 0.12 * s, z: -0.055 * s } },
      { radius: 0.195 * s, offset: { x: 0, y: -0.11 * s, z: -0.055 * s } },
      // 两侧月牙翼弧球（bottom = -0.14S, top = +0.14S < +0.15S）
      { radius: 0.14 * s, offset: { x: -0.50 * s, y: -0.04 * s, z: 0 } },
      { radius: 0.14 * s, offset: { x: 0.50 * s, y: -0.04 * s, z: 0 } },
    ],
  };
}

// --- 纯四元数与姿态数学 ---

export function normalizeQuat(q: Quat): Quat {
  const len = Math.hypot(q.x, q.y, q.z, q.w);
  if (len < 1e-8) return { x: 0, y: 0, z: 0, w: 1 };
  return { x: q.x / len, y: q.y / len, z: q.z / len, w: q.w / len };
}

export function multiplyQuat(a: Quat, b: Quat): Quat {
  return {
    x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y,
    y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x,
    z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w,
    w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z,
  };
}

export function quatFromAxisAngle(axis: Vec3, angleRad: number): Quat {
  const len = vec3Length(axis);
  if (len < 1e-8) return { x: 0, y: 0, z: 0, w: 1 };
  const half = angleRad * 0.5;
  const s = Math.sin(half) / len;
  return {
    x: axis.x * s,
    y: axis.y * s,
    z: axis.z * s,
    w: Math.cos(half),
  };
}

export function quatFromEulerXYZ(rx: number, ry: number, rz: number): Quat {
  const qx = quatFromAxisAngle({ x: 1, y: 0, z: 0 }, rx);
  const qy = quatFromAxisAngle({ x: 0, y: 1, z: 0 }, ry);
  const qz = quatFromAxisAngle({ x: 0, y: 0, z: 1 }, rz);
  return normalizeQuat(multiplyQuat(multiplyQuat(qz, qy), qx));
}

export function slerpQuat(a: Quat, b: Quat, t: number): Quat {
  const k = clampNumber(t, 0, 1);
  let bx = b.x;
  let by = b.y;
  let bz = b.z;
  let bw = b.w;
  let dot = a.x * bx + a.y * by + a.z * bz + a.w * bw;
  if (dot < 0) {
    dot = -dot;
    bx = -bx;
    by = -by;
    bz = -bz;
    bw = -bw;
  }
  if (dot > 0.9995) {
    return normalizeQuat({
      x: a.x + (bx - a.x) * k,
      y: a.y + (by - a.y) * k,
      z: a.z + (bz - a.z) * k,
      w: a.w + (bw - a.w) * k,
    });
  }
  const theta0 = Math.acos(clampNumber(dot, -1, 1));
  const theta = theta0 * k;
  const sinTheta0 = Math.sin(theta0);
  const s0 = Math.cos(theta) - (dot * Math.sin(theta)) / sinTheta0;
  const s1 = Math.sin(theta) / sinTheta0;
  return normalizeQuat({
    x: s0 * a.x + s1 * bx,
    y: s0 * a.y + s1 * by,
    z: s0 * a.z + s1 * bz,
    w: s0 * a.w + s1 * bw,
  });
}

/** 返回使指定面朝上（+Z）并绕世界 Z 轴旋转 yawRad 的精确单位四元数 */
export function quaternionForJiaobeiFace(face: JiaobeiFace, yawRad = 0): Quat {
  const half = yawRad * 0.5;
  if (face === 'flat') {
    return { x: 0, y: 0, z: Math.sin(half), w: Math.cos(half) };
  }
  return { x: Math.cos(half), y: Math.sin(half), z: 0, w: 0 };
}

export interface JiaobeiFaceReading {
  face: JiaobeiFace;
  /** |flatUpDot|，1 表示完全水平朝上/下，0 表示侧立 */
  alignment: number;
  flatUpDot: number;
}

/** 根据刚体四元数读取朝向屏幕上方（+Z）的筊面 */
export function readJiaobeiFace(q: Quat): JiaobeiFaceReading {
  const rotated = rotateVecByQuat({ x: 0, y: 0, z: 1 }, q);
  const flatUpDot = rotated.z;
  return {
    face: flatUpDot >= 0 ? 'flat' : 'curved',
    alignment: Math.abs(flatUpDot),
    flatUpDot,
  };
}

/** 计算给定朝上面落定于桌面 z=0 时的刚体原点 Z 高度 */
export function restOriginZForFace(face: JiaobeiFace, scale = 1): number {
  return (face === 'flat' ? -JIAOBEI_Z_MIN : JIAOBEI_Z_FLAT) * scale;
}

// --- 停稳与防卡死判定 ---

export function isJiaobeiSettled(
  vel: Vec3,
  angVel: Vec3,
  zPos: number,
  scale: number,
  q: Quat
): boolean {
  if (vec3Length(vel) > JIAOBEI_SETTLE_LINEAR_EPS) return false;
  if (vec3Length(angVel) > JIAOBEI_SETTLE_ANGULAR_EPS) return false;
  if (zPos > 0.42 * scale) return false;
  return readJiaobeiFace(q).alignment >= JIAOBEI_SETTLE_ALIGNMENT_MIN;
}

export function needsJiaobeiUnstickNudge(
  vel: Vec3,
  angVel: Vec3,
  zPos: number,
  scale: number,
  q: Quat
): boolean {
  if (vec3Length(vel) > JIAOBEI_SETTLE_LINEAR_EPS * 0.9) return false;
  if (vec3Length(angVel) > JIAOBEI_SETTLE_ANGULAR_EPS * 0.9) return false;
  return zPos > 0.42 * scale || readJiaobeiFace(q).alignment < JIAOBEI_SETTLE_ALIGNMENT_MIN;
}

// --- 视口适配缩放与确定性初始排布 ---

export function computeJiaobeiScale(halfW: number, halfH: number): number {
  const minSpan = Math.min(halfW * 2, halfH * 2);
  // 一对筊杯总长约 1.76 * S，确保竖屏手机下横向并排有充足翻滚间距
  const byWidth = (halfW * 2) / 3.9;
  const byHeight = minSpan / 3.6;
  return clampNumber(Math.min(byWidth, byHeight), 0.72, 1.32);
}

export interface JiaobeiPose {
  position: Vec3;
  quaternion: Quat;
}

/** 确定性初始/落定成对姿态（默认标准「圣筊」：左平阳、右凸阴，彼此自然相呼应） */
export function buildDeterministicJiaobeiSpawn(
  scale = 1,
  faces: readonly [JiaobeiFace, JiaobeiFace] = ['flat', 'curved']
): [JiaobeiPose, JiaobeiPose] {
  const dx = 1.02 * scale;
  return [
    {
      position: { x: -dx, y: 0.06 * scale, z: restOriginZForFace(faces[0], scale) },
      quaternion: quaternionForJiaobeiFace(faces[0], 0.24),
    },
    {
      position: { x: dx, y: -0.06 * scale, z: restOriginZForFace(faces[1], scale) },
      quaternion: quaternionForJiaobeiFace(faces[1], -0.22),
    },
  ];
}

// --- 确定性签名抛掷轨迹（零 Math.random） ---

function detHash(seed: number, salt: number): number {
  const raw = Math.sin(seed * 12.9898 + salt * 78.233) * 43758.5453123;
  return raw - Math.floor(raw);
}

function easeOutCubic(t: number): number {
  const inv = 1 - clampNumber(t, 0, 1);
  return 1 - inv * inv * inv;
}

/** 请求签名期间的空中仪式感盘旋姿态 */
export function computeSignedHoverPose(
  elapsedMs: number,
  blockIdx: 0 | 1,
  scale = 1
): JiaobeiPose {
  const t = elapsedMs * 0.001;
  const sign = blockIdx === 0 ? -1 : 1;
  const x = sign * (0.76 + 0.12 * Math.sin(t * 2.4 + blockIdx)) * scale;
  const y = (0.14 * Math.cos(t * 2.1 + blockIdx * 1.6)) * scale;
  const z = (1.42 + 0.18 * Math.sin(t * 3.8 + blockIdx * 1.1)) * scale;
  const rx = t * 4.1 * sign + blockIdx * 0.8;
  const ry = t * 3.2 + blockIdx * 1.4;
  const rz = t * 2.2 * -sign;
  return {
    position: { x, y, z },
    quaternion: quatFromEulerXYZ(rx, ry, rz),
  };
}

/**
 * 确定性签名抛掷动画：
 * - [0.00, 0.38]: 腾空抛弧
 * - [0.38, 0.66]: 第一次触案弹跳（配合 playJiaobeiClack(0.95)）
 * - [0.66, 0.84]: 第二次小弹跳（配合 playJiaobeiClack(0.55)）
 * - [0.84, 1.00]: 阻尼收尾——平面朝上呈现经典凸背摇篮轻晃，凸面朝上则平底脆落
 * tNorm >= 1 时保证精确停在 quaternionForJiaobeiFace(targetFace, finalYaw) 与无重叠桌面位置。
 */
export function computeSignedTossPose(
  tNorm: number,
  blockIdx: 0 | 1,
  targetFace: JiaobeiFace,
  seed: number,
  scale = 1
): JiaobeiPose {
  const t = clampNumber(tNorm, 0, 1);
  const sign = blockIdx === 0 ? -1 : 1;
  const h1 = detHash(seed, blockIdx * 17 + 1);
  const h2 = detHash(seed, blockIdx * 17 + 5);
  const h3 = detHash(seed, blockIdx * 17 + 11);

  const restZ = restOriginZForFace(targetFace, scale);
  const finalX = sign * (0.98 + (h1 - 0.5) * 0.32) * scale;
  const finalY = ((h2 - 0.5) * 0.56 + sign * 0.08) * scale;
  const finalYaw = sign * (0.16 + (h3 - 0.5) * 0.48);
  const targetQuat = quaternionForJiaobeiFace(targetFace, finalYaw);

  if (t >= 1) {
    return {
      position: { x: finalX, y: finalY, z: restZ },
      quaternion: targetQuat,
    };
  }

  const startX = sign * 0.46 * scale;
  const startY = -0.34 * scale;
  const startZ = 1.48 * scale;
  const horizT = easeOutCubic(Math.min(1, t / 0.86));
  const x = startX + (finalX - startX) * horizT;
  const y = startY + (finalY - startY) * horizT;

  let z = restZ;
  if (t < 0.38) {
    const u = t / 0.38;
    const base = startZ * (1 - u) + restZ * u;
    const arc = Math.sin(u * Math.PI) * 1.15 * scale;
    z = Math.max(restZ, base + arc);
  } else if (t < 0.66) {
    const u = (t - 0.38) / 0.28;
    z = restZ + Math.sin(u * Math.PI) * 0.54 * scale;
  } else if (t < 0.84) {
    const u = (t - 0.66) / 0.18;
    z = restZ + Math.sin(u * Math.PI) * 0.18 * scale;
  } else {
    const u = (t - 0.84) / 0.16;
    const damp = Math.exp(-u * 5.2) * (1 - u);
    const bounce = targetFace === 'flat' ? Math.abs(Math.sin(u * Math.PI * 2.5)) * 0.035 * scale * damp : 0;
    z = restZ + bounce;
  }

  // 空中多圈翻滚，随后平滑收敛到目标面与摇篮阻尼晃动
  const spinTurns = 2 + Math.floor(h1 * 2); // 2 或 3 圈确定性整翻
  const rollAxisX = sign * (spinTurns * Math.PI * 2 + (targetFace === 'curved' ? Math.PI : 0));
  const rollAxisY = sign * (h2 - 0.5) * Math.PI * 2.4;

  let quaternion: Quat;
  if (t < 0.84) {
    const spinT = easeOutCubic(t / 0.84);
    const extraYaw = finalYaw + (1 - spinT) * sign * (0.9 + h3 * 1.2);
    const rx = (1 - spinT) * rollAxisX;
    const ry = (1 - spinT) * rollAxisY;
    const tumbleOffset = quatFromEulerXYZ(rx, ry, extraYaw - finalYaw);
    quaternion = slerpQuat(multiplyQuat(tumbleOffset, targetQuat), targetQuat, Math.pow(spinT, 2.2));
  } else {
    const u = (t - 0.84) / 0.16;
    const damp = (1 - u) * Math.exp(-u * 3.8);
    // 平面朝上时保留真实的弧背摇篮左右轻晃；凸面朝上时平底脆落几乎无晃动
    const rockAmp = targetFace === 'flat' ? 0.24 : 0.04;
    const rockRx = Math.sin(u * Math.PI * 4.0) * rockAmp * damp;
    const rockRy = Math.cos(u * Math.PI * 3.0) * rockAmp * 0.45 * damp;
    quaternion = multiplyQuat(quatFromEulerXYZ(rockRx, rockRy, 0), targetQuat);
  }

  return {
    position: { x, y, z },
    quaternion: normalizeQuat(quaternion),
  };
}

// --- Mode B 手动 3D 物理四态锁状态机 ---

export type JiaobeiArenaEvent = 'arm' | 'impulse' | 'settle' | 'retry' | 'reset';

export function canAcceptArenaInput(phase: JiaobeiArenaPhase): boolean {
  return phase === 'armed' || phase === 'rolling';
}

export function transitionJiaobeiArenaPhase(
  current: JiaobeiArenaPhase,
  event: JiaobeiArenaEvent
): JiaobeiArenaPhase {
  switch (event) {
    case 'arm':
      return current === 'idle' ? 'armed' : current;
    case 'impulse':
      if (current === 'armed' || current === 'rolling') return 'rolling';
      return current;
    case 'settle':
      return current === 'rolling' ? 'settled' : current;
    case 'retry':
      return current === 'settled' || current === 'idle' ? 'armed' : current;
    case 'reset':
      return 'idle';
    default:
      return current;
  }
}
