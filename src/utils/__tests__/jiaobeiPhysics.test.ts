import { describe, expect, it } from 'vitest';
import * as CANNON from 'cannon-es';
import {
  JIAOBEI_ANGULAR_DAMPING,
  JIAOBEI_GRAVITY,
  JIAOBEI_INTRO,
  JIAOBEI_LINEAR_DAMPING,
  JIAOBEI_OUTCOMES,
  JIAOBEI_Z_FLAT,
  JIAOBEI_Z_MIN,
  buildDeterministicJiaobeiSpawn,
  buildJiaobeiColliderSpecs,
  canAcceptArenaInput,
  classifyJiaobeiOutcome,
  computeJiaobeiScale,
  computeSignedHoverPose,
  computeSignedTossPose,
  formatJiaobeiRecordSubtitle,
  isJiaobeiSettled,
  mapSignedIntegersToJiaobei,
  needsJiaobeiUnstickNudge,
  quatFromAxisAngle,
  quaternionForJiaobeiFace,
  readJiaobeiFace,
  restOriginZForFace,
  signedIntToJiaobeiFace,
  transitionJiaobeiArenaPhase,
  type JiaobeiArenaPhase,
} from '../jiaobeiPhysics';

describe('jiaobei pure physics & domain logic', () => {
  it('maps signed RANDOM.ORG integers 0/1 to authentic outcomes', () => {
    expect(signedIntToJiaobeiFace(0)).toBe('curved');
    expect(signedIntToJiaobeiFace(1)).toBe('flat');
    expect(() => signedIntToJiaobeiFace(2)).toThrow();
    expect(() => signedIntToJiaobeiFace(-1)).toThrow();

    expect(mapSignedIntegersToJiaobei([1, 0]).outcome.id).toBe('sheng');
    expect(mapSignedIntegersToJiaobei([0, 1]).outcome.id).toBe('sheng');
    expect(mapSignedIntegersToJiaobei([1, 1]).outcome.id).toBe('xiao');
    expect(mapSignedIntegersToJiaobei([0, 0]).outcome.id).toBe('yin');
    expect(() => mapSignedIntegersToJiaobei([1])).toThrow();

    expect(classifyJiaobeiOutcome(['flat', 'curved']).probabilityLabel).toBe('50%');
    expect(classifyJiaobeiOutcome(['flat', 'flat']).probabilityLabel).toBe('25%');
    expect(classifyJiaobeiOutcome(['curved', 'curved']).probabilityLabel).toBe('25%');

    const subtitle = formatJiaobeiRecordSubtitle(['flat', 'curved'], JIAOBEI_OUTCOMES.sheng);
    expect(subtitle).toContain('左筊');
    expect(subtitle).toContain('右筊');
    expect(JIAOBEI_INTRO.origin.length).toBeGreaterThan(10);
    expect(JIAOBEI_INTRO.etiquette.length).toBeGreaterThan(10);
  });

  it('reads flat and curved faces accurately across arbitrary yaw angles', () => {
    const yaws = [0, 0.35, -0.78, Math.PI * 0.5, Math.PI, -2.1];
    for (const yaw of yaws) {
      const qFlat = quaternionForJiaobeiFace('flat', yaw);
      const rFlat = readJiaobeiFace(qFlat);
      expect(rFlat.face).toBe('flat');
      expect(rFlat.alignment).toBeCloseTo(1, 5);
      expect(rFlat.flatUpDot).toBeCloseTo(1, 5);

      const qCurved = quaternionForJiaobeiFace('curved', yaw);
      const rCurved = readJiaobeiFace(qCurved);
      expect(rCurved.face).toBe('curved');
      expect(rCurved.alignment).toBeCloseTo(1, 5);
      expect(rCurved.flatUpDot).toBeCloseTo(-1, 5);
    }
  });

  it('builds an 8-subshape compound collider flush at zFlat and tangent at zMin', () => {
    for (const scale of [0.8, 1.0, 1.25]) {
      const specs = buildJiaobeiColliderSpecs(scale);
      expect(specs.boxes).toHaveLength(3);
      expect(specs.spheres).toHaveLength(5);

      // 所有平底扁盒顶面均与 local z = +0.15 * scale 齐平
      for (const box of specs.boxes) {
        expect(box.offset.z + box.halfExtents.z).toBeCloseTo(JIAOBEI_Z_FLAT * scale, 5);
      }

      // 所有弧背球严格内缩于劈平面以下（top < +0.15 * scale），避免凸背球顶穿平面破坏平底贴合
      const centerSphere = specs.spheres[0];
      expect(centerSphere.offset.z - centerSphere.radius).toBeCloseTo(JIAOBEI_Z_MIN * scale, 5);
      for (const sphere of specs.spheres) {
        expect(sphere.offset.z - sphere.radius).toBeGreaterThanOrEqual(JIAOBEI_Z_MIN * scale - 1e-5);
        expect(sphere.offset.z + sphere.radius).toBeLessThan(JIAOBEI_Z_FLAT * scale - 1e-4);
      }
    }
  });

  it('settles cleanly in cannon-es on BOTH flat and curved faces with zero penetration', () => {
    const scale = 1.0;
    const runDrop = (initialFace: 'flat' | 'curved', tiltX: number, tiltY: number, spinX = 0, spinY = 0) => {
      const world = new CANNON.World({
        gravity: new CANNON.Vec3(JIAOBEI_GRAVITY.x, JIAOBEI_GRAVITY.y, JIAOBEI_GRAVITY.z),
      });
      (world.solver as CANNON.GSSolver).iterations = 12;
      const blockMat = new CANNON.Material('b');
      const floorMat = new CANNON.Material('f');
      world.addContactMaterial(
        new CANNON.ContactMaterial(blockMat, floorMat, { friction: 0.44, restitution: 0.36 })
      );

      const floor = new CANNON.Body({ mass: 0, material: floorMat });
      floor.addShape(new CANNON.Plane());
      world.addBody(floor);

      const body = new CANNON.Body({
        mass: 1.15,
        material: blockMat,
        linearDamping: JIAOBEI_LINEAR_DAMPING,
        angularDamping: JIAOBEI_ANGULAR_DAMPING,
      });
      const specs = buildJiaobeiColliderSpecs(scale);
      for (const box of specs.boxes) {
        const q = quatFromAxisAngle({ x: 0, y: 0, z: 1 }, box.yaw);
        body.addShape(
          new CANNON.Box(new CANNON.Vec3(box.halfExtents.x, box.halfExtents.y, box.halfExtents.z)),
          new CANNON.Vec3(box.offset.x, box.offset.y, box.offset.z),
          new CANNON.Quaternion(q.x, q.y, q.z, q.w)
        );
      }
      for (const sp of specs.spheres) {
        body.addShape(new CANNON.Sphere(sp.radius), new CANNON.Vec3(sp.offset.x, sp.offset.y, sp.offset.z));
      }

      const baseQ = quaternionForJiaobeiFace(initialFace, 0);
      const tiltQ = quatFromAxisAngle({ x: 1, y: 0, z: 0 }, tiltX);
      const tiltYQ = quatFromAxisAngle({ x: 0, y: 1, z: 0 }, tiltY);
      const qCombined = new CANNON.Quaternion(baseQ.x, baseQ.y, baseQ.z, baseQ.w)
        .mult(new CANNON.Quaternion(tiltQ.x, tiltQ.y, tiltQ.z, tiltQ.w))
        .mult(new CANNON.Quaternion(tiltYQ.x, tiltYQ.y, tiltYQ.z, tiltYQ.w));

      body.position.set(0, 0, restOriginZForFace(initialFace, scale) + 0.002);
      if (Math.abs(spinX) + Math.abs(spinY) > 0) {
        body.position.z = 1.6;
        body.velocity.set(0, 0, 1.5);
        body.angularVelocity.set(spinX, spinY, 0);
      }
      body.quaternion.copy(qCombined);
      world.addBody(body);

      for (let i = 0; i < 480; i++) {
        world.step(1 / 120);
      }
      return {
        z: body.position.z,
        reading: readJiaobeiFace(body.quaternion),
        settled: isJiaobeiSettled(body.velocity, body.angularVelocity, body.position.z, scale, body.quaternion),
      };
    };

    // canonical resting drop: curved sits flush at +0.15S, flat sits cleanly upright at +0.25S
    const curvedRest = runDrop('curved', 0, 0);
    expect(curvedRest.reading.face).toBe('curved');
    expect(curvedRest.reading.alignment).toBeGreaterThan(0.995);
    expect(curvedRest.z).toBeCloseTo(JIAOBEI_Z_FLAT * scale, 2);
    expect(curvedRest.settled).toBe(true);

    const flatRest = runDrop('flat', 0, 0);
    expect(flatRest.reading.face).toBe('flat');
    expect(flatRest.reading.alignment).toBeGreaterThan(0.95);
    expect(flatRest.z).toBeCloseTo(-JIAOBEI_Z_MIN * scale, 2);
    expect(flatRest.settled).toBe(true);

    // 20 varied deterministic tosses produce BOTH flat and curved outcomes without getting stuck
    let flatCount = 0;
    let curvedCount = 0;
    for (let i = 0; i < 20; i++) {
      const startFace = i % 2 === 0 ? 'flat' : 'curved';
      const res = runDrop(
        startFace,
        ((i % 5) - 2) * 0.14,
        ((i % 3) - 1) * 0.12,
        Math.sin(i * 1.9) * 14,
        Math.cos(i * 2.3) * 10
      );
      expect(res.settled).toBe(true);
      if (res.reading.face === 'flat') flatCount++;
      else curvedCount++;
    }
    expect(flatCount).toBeGreaterThan(0);
    expect(curvedCount).toBeGreaterThan(0);
  });

  it('generates deterministic non-overlapping canonical Sheng spawns and safe viewport scale', () => {
    const scale = computeJiaobeiScale(2.1, 3.8);
    expect(scale).toBeGreaterThanOrEqual(0.72);
    expect(scale).toBeLessThanOrEqual(1.32);

    const [b0, b1] = buildDeterministicJiaobeiSpawn(scale);
    expect(readJiaobeiFace(b0.quaternion).face).toBe('flat');
    expect(readJiaobeiFace(b1.quaternion).face).toBe('curved');
    expect(b0.position.z).toBeCloseTo(restOriginZForFace('flat', scale), 5);
    expect(b1.position.z).toBeCloseTo(restOriginZForFace('curved', scale), 5);
    expect(Math.hypot(b0.position.x - b1.position.x, b0.position.y - b1.position.y)).toBeGreaterThan(
      1.6 * scale
    );
  });

  it('enforces settle and anti-stuck thresholds for cradle tilt vs cocked/stacked states', () => {
    const zero = { x: 0, y: 0, z: 0 };
    const flatQ = quaternionForJiaobeiFace('flat', 0.2);
    const scale = 1.0;

    // 完全放平且静止 -> settled
    expect(isJiaobeiSettled(zero, zero, 0.25, scale, flatQ)).toBe(true);
    expect(needsJiaobeiUnstickNudge(zero, zero, 0.25, scale, flatQ)).toBe(false);

    // 真实弧背摇篮微倾 15° -> cos(15°) ≈ 0.966 >= 0.85，仍判定停稳
    const cradleQ = quatFromAxisAngle({ x: 1, y: 0, z: 0 }, (15 * Math.PI) / 180);
    expect(isJiaobeiSettled(zero, zero, 0.25, scale, cradleQ)).toBe(true);

    // 45° 歪斜卡立 -> cos(45°) ≈ 0.707 < 0.85，需要防卡轻推
    const cockedQ = quatFromAxisAngle({ x: 1, y: 0, z: 0 }, Math.PI / 4);
    expect(isJiaobeiSettled(zero, zero, 0.25, scale, cockedQ)).toBe(false);
    expect(needsJiaobeiUnstickNudge(zero, zero, 0.25, scale, cockedQ)).toBe(true);

    // 叠在另一只筊杯上（Z 过高）-> 需要轻推
    expect(isJiaobeiSettled(zero, zero, 0.65, scale, flatQ)).toBe(false);
    expect(needsJiaobeiUnstickNudge(zero, zero, 0.65, scale, flatQ)).toBe(true);

    // 仍在快速滚动 -> 既不停稳也不触发防卡
    expect(isJiaobeiSettled({ x: 1.5, y: 0, z: 0 }, zero, 0.25, scale, flatQ)).toBe(false);
    expect(needsJiaobeiUnstickNudge({ x: 1.5, y: 0, z: 0 }, zero, 0.25, scale, cockedQ)).toBe(false);
  });

  it('solves deterministic signed-toss trajectories landing cleanly on exact target faces', () => {
    const hover0 = computeSignedHoverPose(400, 0, 1);
    const hover1 = computeSignedHoverPose(400, 1, 1);
    expect(hover0.position.z).toBeGreaterThan(1.1);
    expect(hover1.position.z).toBeGreaterThan(1.1);

    // 相同 seed 输出 100% 一致（零随机）
    const pA = computeSignedTossPose(0.52, 0, 'flat', 123456, 1);
    const pB = computeSignedTossPose(0.52, 0, 'flat', 123456, 1);
    expect(pA).toEqual(pB);

    // 腾空抛弧高度高于落定高度
    const airborne = computeSignedTossPose(0.19, 0, 'flat', 999, 1);
    expect(airborne.position.z).toBeGreaterThan(1.5);

    // 所有组合在 tNorm = 1 时精确落定目标面且互不重叠
    const combos: Array<[readonly ['flat' | 'curved', 'flat' | 'curved'], number]> = [
      [['flat', 'curved'], 42],
      [['curved', 'flat'], 101],
      [['flat', 'flat'], 202],
      [['curved', 'curved'], 303],
    ];
    for (const [[f0, f1], seed] of combos) {
      const end0 = computeSignedTossPose(1, 0, f0, seed, 1);
      const end1 = computeSignedTossPose(1, 1, f1, seed, 1);
      expect(readJiaobeiFace(end0.quaternion).face).toBe(f0);
      expect(readJiaobeiFace(end0.quaternion).alignment).toBeCloseTo(1, 6);
      expect(readJiaobeiFace(end1.quaternion).face).toBe(f1);
      expect(readJiaobeiFace(end1.quaternion).alignment).toBeCloseTo(1, 6);
      expect(end0.position.z).toBeCloseTo(restOriginZForFace(f0, 1), 6);
      expect(end1.position.z).toBeCloseTo(restOriginZForFace(f1, 1), 6);
      expect(Math.hypot(end0.position.x - end1.position.x, end0.position.y - end1.position.y)).toBeGreaterThan(
        1.4
      );
    }
  });

  it('strictly enforces the 4-state lock machine (idle locked, armed unlocked, settled locked)', () => {
    const lockedPhases: JiaobeiArenaPhase[] = ['idle', 'settled'];
    for (const p of lockedPhases) {
      expect(canAcceptArenaInput(p)).toBe(false);
      // 锁定态下任何脉冲 / 落定事件都被忽略
      expect(transitionJiaobeiArenaPhase(p, 'impulse')).toBe(p);
      expect(transitionJiaobeiArenaPhase(p, 'settle')).toBe(p);
    }

    // 正常闭环：idle -> armed -> rolling -> settled -> armed
    let phase: JiaobeiArenaPhase = 'idle';
    phase = transitionJiaobeiArenaPhase(phase, 'arm');
    expect(phase).toBe('armed');
    expect(canAcceptArenaInput(phase)).toBe(true);
    // armed 态绝不误结算
    expect(transitionJiaobeiArenaPhase(phase, 'settle')).toBe('armed');

    phase = transitionJiaobeiArenaPhase(phase, 'impulse');
    expect(phase).toBe('rolling');
    expect(canAcceptArenaInput(phase)).toBe(true);
    // rolling 态再次受到晃动维持 rolling
    expect(transitionJiaobeiArenaPhase(phase, 'impulse')).toBe('rolling');

    phase = transitionJiaobeiArenaPhase(phase, 'settle');
    expect(phase).toBe('settled');
    expect(canAcceptArenaInput(phase)).toBe(false);

    phase = transitionJiaobeiArenaPhase(phase, 'retry');
    expect(phase).toBe('armed');
    expect(canAcceptArenaInput(phase)).toBe(true);

    phase = transitionJiaobeiArenaPhase(phase, 'reset');
    expect(phase).toBe('idle');
  });
});
