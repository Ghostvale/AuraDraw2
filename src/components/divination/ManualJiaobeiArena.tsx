import React, { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { Check, Hand, Lock, RotateCcw, Smartphone, Sparkles, X } from 'lucide-react';
import {
  JIAOBEI_ANGULAR_DAMPING,
  JIAOBEI_FACE_META,
  JIAOBEI_GRAVITY,
  JIAOBEI_LINEAR_DAMPING,
  JIAOBEI_SETTLE_HOLD_MS,
  JIAOBEI_UNSTICK_HOLD_MS,
  buildDeterministicJiaobeiSpawn,
  buildJiaobeiColliderSpecs,
  canAcceptArenaInput,
  clampNumber,
  classifyJiaobeiOutcome,
  computeJiaobeiScale,
  detectAppleMobile,
  isJiaobeiSettled,
  needsJiaobeiUnstickNudge,
  normalizeSensorMotion,
  quatFromAxisAngle,
  readJiaobeiFace,
  requestDeviceMotionPermission,
  transitionJiaobeiArenaPhase,
  type JiaobeiArenaPhase,
  type JiaobeiFace,
  type SensorPermissionState,
} from '../../utils/jiaobeiPhysics';
import {
  createAltarTabletopTexture,
  createContactShadowTexture,
  createJiaobeiAssetBundle,
} from '../../utils/jiaobeiGeometry';
import { playClick, playJiaobeiImpact, playRevealChord } from '../../utils/sound';

export interface ManualJiaobeiArenaProps {
  onAdopt: (faces: [JiaobeiFace, JiaobeiFace]) => void;
  onClose: () => void;
}

export class ManualJiaobeiArenaErrorBoundary extends React.Component<
  { onClose: () => void; children: React.ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="fixed inset-0 z-50 bg-[#180c08] text-amber-50 flex flex-col items-center justify-center px-6 text-center gap-4">
          <div className="text-base font-bold text-amber-200">3D 物理掷筊舞台加载异常</div>
          <p className="text-xs text-amber-100/70 max-w-xs leading-relaxed">
            当前浏览器渲染 3D 物理场景时遇到异常，请返回主界面使用签名掷筊。
          </p>
          <button
            type="button"
            onClick={this.props.onClose}
            className="px-5 py-2.5 rounded-xl bg-amber-400 text-zinc-950 font-bold text-sm cursor-pointer"
          >
            返回掷筊
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

interface ArenaBridge {
  armAndSync: () => void;
  triggerTossImpulse: (strength?: number) => void;
  applyPointerFlick: (vxWorld: number, vyWorld: number) => void;
  resetForRetry: () => void;
}

export const ManualJiaobeiArena: React.FC<ManualJiaobeiArenaProps> = ({ onAdopt, onClose }) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const bridgeRef = useRef<ArenaBridge | null>(null);

  const [phase, setPhase] = useState<JiaobeiArenaPhase>('idle');
  const [settledFaces, setSettledFaces] = useState<[JiaobeiFace, JiaobeiFace]>(['flat', 'curved']);
  const [sensorState, setSensorState] = useState<SensorPermissionState>('needs-permission');
  const [sensorActive, setSensorActive] = useState(false);
  const [webglError, setWebglError] = useState<string | null>(null);

  // ADR-005: phase 必须存 Ref，绝不放入 WebGL/Cannon 初始化 useEffect 依赖
  const phaseRef = useRef<JiaobeiArenaPhase>('idle');
  const deviceMotionHandlerRef = useRef<((ev: DeviceMotionEvent) => void) | null>(null);
  const dragRef = useRef<{ x: number; y: number; t: number; active: boolean }>({
    x: 0,
    y: 0,
    t: 0,
    active: false,
  });

  phaseRef.current = phase;

  const setPhaseSynced = useCallback((next: JiaobeiArenaPhase) => {
    phaseRef.current = next;
    setPhase(next);
  }, []);

  // 独立挂卸 DeviceMotion 监听，授权切换绝不重建 WebGL 场景
  useEffect(() => {
    if (sensorState !== 'granted') return;
    const listener = (ev: DeviceMotionEvent) => {
      deviceMotionHandlerRef.current?.(ev);
    };
    window.addEventListener('devicemotion', listener);
    return () => window.removeEventListener('devicemotion', listener);
  }, [sensorState]);

  // 屏幕常亮与 Esc 退出
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);

    let wakeLock: { release: () => Promise<void> } | null = null;
    const nav = navigator as Navigator & {
      wakeLock?: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> };
    };
    nav.wakeLock?.request('screen').then((lock) => {
      wakeLock = lock;
    }).catch(() => {});

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      wakeLock?.release().catch(() => {});
    };
  }, [onClose]);

  // 主 Three.js + cannon-es 物理模拟
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isAppleMobile = detectAppleMobile();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    } catch (err) {
      setWebglError(err instanceof Error ? err.message : '当前设备暂不支持 WebGL 3D 渲染');
      return;
    }
    setWebglError(null);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#160a06');

    const CAM_Z = 12.6;
    const FOV_DEG = 36;
    const camera = new THREE.PerspectiveCamera(FOV_DEG, 1, 0.5, 50);
    camera.position.set(0, -1.35, CAM_Z);
    camera.lookAt(0, 0.05, 0);

    // 温暖庙堂灯光
    const hemiLight = new THREE.HemisphereLight('#ffeed8', '#2b140d', 0.95);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight('#fff4e0', 2.1);
    keyLight.position.set(2.8, -2.2, 13.5);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 24;
    keyLight.shadow.camera.left = -6.5;
    keyLight.shadow.camera.right = 6.5;
    keyLight.shadow.camera.top = 6.5;
    keyLight.shadow.camera.bottom = -6.5;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#fcd38d', 0.55);
    rimLight.position.set(-5.2, 4.2, 7.5);
    scene.add(rimLight);

    const computeBounds = (w: number, h: number) => {
      const aspect = Math.max(0.35, w / Math.max(1, h));
      const visHalfH = CAM_Z * Math.tan((FOV_DEG * Math.PI) / 360);
      const visHalfW = visHalfH * aspect;
      const halfW = Math.min(visHalfW * 0.86, 4.3);
      const halfH = Math.min(visHalfH * 0.72, 3.85);
      const blockScale = computeJiaobeiScale(halfW, halfH);
      const ceilingZ = Math.max(4.4, blockScale * 4.2);
      return { halfW, halfH, blockScale, ceilingZ };
    };

    const initW = container.clientWidth || window.innerWidth;
    const initH = container.clientHeight || window.innerHeight;
    let bounds = computeBounds(initW, initH);

    // 视觉花梨木供案与镶金围栏
    const altarTex = createAltarTabletopTexture('dark');
    const floorGeo = new THREE.PlaneGeometry(1, 1);
    const floorMat = new THREE.MeshStandardMaterial({
      map: altarTex,
      roughness: 0.78,
      metalness: 0.04,
    });
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.receiveShadow = true;
    scene.add(floorMesh);

    const woodRailMat = new THREE.MeshStandardMaterial({
      color: '#2f160d',
      roughness: 0.65,
      metalness: 0.08,
    });
    const goldTrimMat = new THREE.MeshStandardMaterial({
      color: '#d4a13c',
      roughness: 0.34,
      metalness: 0.74,
    });
    const railGeo = new THREE.BoxGeometry(1, 1, 1);
    const railMeshes = [0, 1, 2, 3].map(() => {
      const m = new THREE.Mesh(railGeo, woodRailMat);
      m.castShadow = true;
      m.receiveShadow = true;
      scene.add(m);
      return m;
    });
    const trimMeshes = [0, 1, 2, 3].map(() => {
      const m = new THREE.Mesh(railGeo, goldTrimMat);
      scene.add(m);
      return m;
    });

    // --- cannon-es 物理世界 ---
    const world = new CANNON.World({
      gravity: new CANNON.Vec3(JIAOBEI_GRAVITY.x, JIAOBEI_GRAVITY.y, JIAOBEI_GRAVITY.z),
    });
    world.broadphase = new CANNON.SAPBroadphase(world);
    (world.solver as CANNON.GSSolver).iterations = 12;

    const blockPhysMat = new CANNON.Material('jiaobeiBlock');
    const altarPhysMat = new CANNON.Material('jiaobeiAltar');
    const wallPhysMat = new CANNON.Material('jiaobeiWall');

    world.addContactMaterial(
      new CANNON.ContactMaterial(blockPhysMat, altarPhysMat, { friction: 0.44, restitution: 0.36 })
    );
    world.addContactMaterial(
      new CANNON.ContactMaterial(blockPhysMat, blockPhysMat, { friction: 0.28, restitution: 0.46 })
    );
    world.addContactMaterial(
      new CANNON.ContactMaterial(blockPhysMat, wallPhysMat, { friction: 0.24, restitution: 0.50 })
    );

    const makeStaticPlane = (mat: CANNON.Material, rx: number, ry: number, rz: number) => {
      const body = new CANNON.Body({ mass: 0, material: mat });
      body.addShape(new CANNON.Plane());
      body.quaternion.setFromEuler(rx, ry, rz);
      world.addBody(body);
      return body;
    };

    const floorBody = makeStaticPlane(altarPhysMat, 0, 0, 0);
    const ceilingBody = makeStaticPlane(wallPhysMat, Math.PI, 0, 0);
    const leftWall = makeStaticPlane(wallPhysMat, 0, Math.PI / 2, 0);
    const rightWall = makeStaticPlane(wallPhysMat, 0, -Math.PI / 2, 0);
    const bottomWall = makeStaticPlane(wallPhysMat, -Math.PI / 2, 0, 0);
    const topWall = makeStaticPlane(wallPhysMat, Math.PI / 2, 0, 0);

    // 共享写实月牙网格与程序化材质
    const bundle = createJiaobeiAssetBundle();
    const shadowTex = createContactShadowTexture();
    const shadowGeo = new THREE.PlaneGeometry(1.9, 1.0);
    const shadowMats = [
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: 0.55, depthWrite: false }),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: 0.55, depthWrite: false }),
    ];

    interface BlockEntity {
      mesh: THREE.Mesh;
      shadowMesh: THREE.Mesh;
      body: CANNON.Body;
    }

    const rebuildCompoundShapes = (body: CANNON.Body, scale: number) => {
      body.shapes.length = 0;
      body.shapeOffsets.length = 0;
      body.shapeOrientations.length = 0;

      const specs = buildJiaobeiColliderSpecs(scale);
      for (const box of specs.boxes) {
        const shape = new CANNON.Box(
          new CANNON.Vec3(box.halfExtents.x, box.halfExtents.y, box.halfExtents.z)
        );
        const offset = new CANNON.Vec3(box.offset.x, box.offset.y, box.offset.z);
        const q = quatFromAxisAngle({ x: 0, y: 0, z: 1 }, box.yaw);
        body.addShape(shape, offset, new CANNON.Quaternion(q.x, q.y, q.z, q.w));
      }
      for (const sphere of specs.spheres) {
        const shape = new CANNON.Sphere(sphere.radius);
        const offset = new CANNON.Vec3(sphere.offset.x, sphere.offset.y, sphere.offset.z);
        body.addShape(shape, offset);
      }
      body.updateMassProperties();
      body.updateBoundingRadius();
    };

    const blocks: BlockEntity[] = [];
    const blockBodiesSet = new Set<CANNON.Body>();

    for (let i = 0; i < 2; i++) {
      const mesh = new THREE.Mesh(bundle.geometry, bundle.materials);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      scene.add(mesh);

      const shadowMesh = new THREE.Mesh(shadowGeo, shadowMats[i]);
      shadowMesh.position.z = 0.004;
      scene.add(shadowMesh);

      const body = new CANNON.Body({
        mass: 1.15,
        material: blockPhysMat,
        linearDamping: JIAOBEI_LINEAR_DAMPING,
        angularDamping: JIAOBEI_ANGULAR_DAMPING,
      });
      rebuildCompoundShapes(body, bounds.blockScale);

      body.addEventListener('collide', (ev: { body: CANNON.Body; contact: CANNON.ContactEquation }) => {
        if (phaseRef.current !== 'rolling') return;
        const speed = Math.abs(ev.contact.getImpactVelocityAlongNormal());
        if (speed < 0.72) return;
        playJiaobeiImpact(speed, blockBodiesSet.has(ev.body) ? 'block' : 'altar');
        if (speed > 4.5 && typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
          navigator.vibrate(10);
        }
      });

      world.addBody(body);
      blockBodiesSet.add(body);
      blocks.push({ mesh, shadowMesh, body });
    }

    const syncViewportBounds = (w: number, h: number) => {
      camera.aspect = Math.max(0.35, w / Math.max(1, h));
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      bounds = computeBounds(w, h);

      const { halfW, halfH, blockScale, ceilingZ } = bounds;
      floorBody.position.set(0, 0, 0);
      ceilingBody.position.set(0, 0, ceilingZ);
      leftWall.position.set(-halfW, 0, 0);
      rightWall.position.set(halfW, 0, 0);
      bottomWall.position.set(0, -halfH, 0);
      topWall.position.set(0, halfH, 0);

      floorMesh.scale.set(halfW * 2 + 0.3, halfH * 2 + 0.3, 1);

      const railThick = 0.42;
      const railH = blockScale * 0.95;
      const trimThick = 0.05;
      const trimZ = railH + 0.01;

      railMeshes[0].scale.set(railThick, halfH * 2 + railThick * 2, railH);
      railMeshes[0].position.set(-halfW - railThick / 2, 0, railH / 2);
      railMeshes[1].scale.set(railThick, halfH * 2 + railThick * 2, railH);
      railMeshes[1].position.set(halfW + railThick / 2, 0, railH / 2);
      railMeshes[2].scale.set(halfW * 2 + railThick * 2, railThick, railH);
      railMeshes[2].position.set(0, halfH + railThick / 2, railH / 2);
      railMeshes[3].scale.set(halfW * 2 + railThick * 2, railThick, railH);
      railMeshes[3].position.set(0, -halfH - railThick / 2, railH / 2);

      trimMeshes[0].scale.set(trimThick, halfH * 2 + trimThick * 2, trimThick);
      trimMeshes[0].position.set(-halfW - trimThick / 2, 0, trimZ);
      trimMeshes[1].scale.set(trimThick, halfH * 2 + trimThick * 2, trimThick);
      trimMeshes[1].position.set(halfW + trimThick / 2, 0, trimZ);
      trimMeshes[2].scale.set(halfW * 2 + trimThick * 2, trimThick, trimThick);
      trimMeshes[2].position.set(0, halfH + trimThick / 2, trimZ);
      trimMeshes[3].scale.set(halfW * 2 + trimThick * 2, trimThick, trimThick);
      trimMeshes[3].position.set(0, -halfH - trimThick / 2, trimZ);

      blocks.forEach(({ mesh, body }) => {
        mesh.scale.setScalar(blockScale);
        rebuildCompoundShapes(body, blockScale);
      });
    };

    const placeCanonicalSheng = () => {
      const sp = buildDeterministicJiaobeiSpawn(bounds.blockScale, ['flat', 'curved']);
      blocks.forEach(({ body }, i) => {
        body.position.set(sp[i].position.x, sp[i].position.y, sp[i].position.z);
        body.quaternion.set(
          sp[i].quaternion.x,
          sp[i].quaternion.y,
          sp[i].quaternion.z,
          sp[i].quaternion.w
        );
        body.velocity.set(0, 0, 0);
        body.angularVelocity.set(0, 0, 0);
      });
      world.gravity.set(JIAOBEI_GRAVITY.x, JIAOBEI_GRAVITY.y, JIAOBEI_GRAVITY.z);
    };

    syncViewportBounds(initW, initH);
    placeCanonicalSheng();

    let settledAccumMs = 0;
    let stuckAccumMs = 0;
    let tossSeq = 0;

    const resetGravityAndZeroVelocities = () => {
      world.gravity.set(JIAOBEI_GRAVITY.x, JIAOBEI_GRAVITY.y, JIAOBEI_GRAVITY.z);
      blocks.forEach(({ body }) => {
        body.velocity.set(0, 0, 0);
        body.angularVelocity.set(0, 0, 0);
      });
    };

    const clampSpeeds = (body: CANNON.Body) => {
      const maxLin = 21;
      const lin = body.velocity.length();
      if (lin > maxLin) body.velocity.scale(maxLin / lin, body.velocity);
      const maxAng = 26;
      const ang = body.angularVelocity.length();
      if (ang > maxAng) body.angularVelocity.scale(maxAng / ang, body.angularVelocity);
    };

    const enterRollingIfAllowed = (): boolean => {
      if (!canAcceptArenaInput(phaseRef.current)) return false;
      const next = transitionJiaobeiArenaPhase(phaseRef.current, 'impulse');
      if (next !== phaseRef.current) {
        settledAccumMs = 0;
        stuckAccumMs = 0;
        setPhaseSynced(next);
      }
      return true;
    };

    const triggerTossImpulse = (strength = 1) => {
      if (!enterRollingIfAllowed()) return;
      tossSeq += 1;
      const phaseBase = (performance.now() * 0.017 + tossSeq * 2.13) % (Math.PI * 2);

      blocks.forEach(({ body }, idx) => {
        const theta = phaseBase + idx * 1.67;
        const phi = phaseBase * 1.49 + idx * 2.31;
        const xySpeed = (4.8 + idx * 0.9) * strength;
        const upZ = (9.6 + ((tossSeq + idx) % 2) * 1.8) * strength;

        body.velocity.set(
          body.velocity.x * 0.25 + Math.cos(theta) * xySpeed,
          body.velocity.y * 0.25 + Math.sin(theta) * xySpeed,
          Math.max(5.5, upZ)
        );
        body.angularVelocity.set(
          Math.cos(phi) * 16 * strength,
          Math.sin(phi * 1.25) * 15 * strength,
          Math.cos(theta - phi) * 9 * strength
        );
        clampSpeeds(body);
      });
    };

    const applyPointerFlick = (vxWorld: number, vyWorld: number) => {
      const mag = Math.hypot(vxWorld, vyWorld);
      if (mag < 0.85) return;
      if (!enterRollingIfAllowed()) return;

      const clampedMag = Math.min(mag, 15);
      const scale = clampedMag / mag;
      const ix = vxWorld * scale;
      const iy = vyWorld * scale;

      blocks.forEach(({ body }, idx) => {
        const sign = idx === 0 ? -1 : 1;
        body.velocity.x += ix * 0.72 + sign * 0.7;
        body.velocity.y += iy * 0.72 - sign * 0.4;
        body.velocity.z += clampNumber(clampedMag * 0.62, 4.2, 10.5);
        body.angularVelocity.x -= iy * 1.55;
        body.angularVelocity.y += ix * 1.55;
        body.angularVelocity.z += sign * clampedMag * 0.55;
        clampSpeeds(body);
      });
    };

    const lowPassG = { x: 0, y: 0, z: isAppleMobile ? -9.81 : 9.81, initialized: false };
    let sensorMarkedActive = false;

    const armAndSync = () => {
      settledAccumMs = 0;
      stuckAccumMs = 0;
      lowPassG.initialized = false;
      resetGravityAndZeroVelocities();
      setPhaseSynced(transitionJiaobeiArenaPhase(phaseRef.current, 'arm'));
    };

    const resetForRetry = () => {
      settledAccumMs = 0;
      stuckAccumMs = 0;
      lowPassG.initialized = false;
      dragRef.current.active = false;
      placeCanonicalSheng();
      setPhaseSynced(transitionJiaobeiArenaPhase(phaseRef.current, 'retry'));
    };

    bridgeRef.current = {
      armAndSync,
      triggerTossImpulse,
      applyPointerFlick,
      resetForRetry,
    };

    // --- 体感传感器（严格受四态锁状态机约束：idle 与 settled 绝不响应） ---

    const onDeviceMotion = (ev: DeviceMotionEvent) => {
      // 四态锁：idle 与 settled 严格忽略所有传感器输入并维持固定重力
      if (!canAcceptArenaInput(phaseRef.current)) return;

      const ag = ev.accelerationIncludingGravity;
      const lin = ev.acceleration;
      if (!ag && !lin) return;

      if (!sensorMarkedActive && ((ag?.x ?? 0) !== 0 || (ag?.y ?? 0) !== 0 || (ag?.z ?? 0) !== 0)) {
        sensorMarkedActive = true;
        setSensorActive(true);
      }

      let effectiveLinear: { x?: number; y?: number; z?: number } | null = null;
      if (lin && (lin.x !== null || lin.y !== null || lin.z !== null)) {
        effectiveLinear = { x: lin.x ?? 0, y: lin.y ?? 0, z: lin.z ?? 0 };
      } else if (ag) {
        const rx = ag.x ?? 0;
        const ry = ag.y ?? 0;
        const rz = ag.z ?? (isAppleMobile ? -9.81 : 9.81);
        if (!lowPassG.initialized) {
          lowPassG.x = rx;
          lowPassG.y = ry;
          lowPassG.z = rz;
          lowPassG.initialized = true;
        } else {
          lowPassG.x = lowPassG.x * 0.84 + rx * 0.16;
          lowPassG.y = lowPassG.y * 0.84 + ry * 0.16;
          lowPassG.z = lowPassG.z * 0.84 + rz * 0.16;
        }
        effectiveLinear = {
          x: rx - lowPassG.x,
          y: ry - lowPassG.y,
          z: rz - lowPassG.z,
        };
      }

      const screenAngle =
        typeof window.screen?.orientation?.angle === 'number' ? window.screen.orientation.angle : 0;
      const { gravity, shakeAccel, shakeMagnitude } = normalizeSensorMotion(
        ag ? { x: ag.x ?? 0, y: ag.y ?? 0, z: ag.z ?? 0 } : null,
        effectiveLinear,
        screenAngle,
        isAppleMobile
      );

      const rotRate = ev.rotationRate;
      const rotMag =
        rotRate && (rotRate.alpha !== null || rotRate.beta !== null || rotRate.gamma !== null)
          ? Math.hypot(rotRate.alpha ?? 0, rotRate.beta ?? 0, rotRate.gamma ?? 0)
          : 0;

      // 仅在 rolling 阶段平滑倾斜重力；armed 阶段需明显甩动才解锁进入 rolling
      if (phaseRef.current === 'rolling') {
        world.gravity.x = world.gravity.x * 0.74 + gravity.x * 0.26;
        world.gravity.y = world.gravity.y * 0.74 + gravity.y * 0.26;
        world.gravity.z = world.gravity.z * 0.74 + gravity.z * 0.26;
      }

      if (shakeMagnitude > 2.3 || rotMag > 105) {
        if (!enterRollingIfAllowed()) return;
        const dtScale = 0.18;
        const rx = ((rotRate?.beta ?? 0) * Math.PI) / 180;
        const ry = ((rotRate?.gamma ?? 0) * Math.PI) / 180;
        const rz = ((rotRate?.alpha ?? 0) * Math.PI) / 180;

        blocks.forEach(({ body }, idx) => {
          const sign = idx === 0 ? -1 : 1;
          body.velocity.x += shakeAccel.x * dtScale * (1 + sign * 0.12);
          body.velocity.y += shakeAccel.y * dtScale * (1 - sign * 0.12);
          body.velocity.z += Math.max(0, shakeAccel.z * dtScale) + (shakeMagnitude > 5.5 ? shakeMagnitude * 0.12 : 0);
          body.angularVelocity.x += clampNumber(-shakeAccel.y * 0.34 + rx * 0.55, -16, 16);
          body.angularVelocity.y += clampNumber(shakeAccel.x * 0.34 + ry * 0.55, -16, 16);
          body.angularVelocity.z += clampNumber(rz * 0.4, -10, 10);
          clampSpeeds(body);
        });
      }
    };

    deviceMotionHandlerRef.current = onDeviceMotion;

    const onResize = () => {
      if (!mountRef.current) return;
      syncViewportBounds(
        mountRef.current.clientWidth || window.innerWidth,
        mountRef.current.clientHeight || window.innerHeight
      );
      if (phaseRef.current === 'idle') {
        placeCanonicalSheng();
      } else {
        const padXY = 0.52 * bounds.blockScale;
        const limitX = Math.max(0.4, bounds.halfW - padXY);
        const limitY = Math.max(0.4, bounds.halfH - padXY);
        blocks.forEach(({ body }) => {
          body.position.x = clampNumber(body.position.x, -limitX, limitX);
          body.position.y = clampNumber(body.position.y, -limitY, limitY);
          body.position.z = Math.max(0.15 * bounds.blockScale, body.position.z);
        });
      }
    };
    window.addEventListener('resize', onResize);

    // --- 物理与渲染主循环 ---
    let rafId = 0;
    let lastTime = performance.now();

    const animate = (now: number) => {
      const dtMs = Math.min(50, Math.max(1, now - lastTime));
      lastTime = now;

      // 仅在 rolling 阶段推进刚体物理；idle/armed/settled 保持静止稳固
      if (phaseRef.current === 'rolling') {
        world.step(1 / 120, dtMs / 1000, 4);
      }

      const { halfW, halfH, blockScale, ceilingZ } = bounds;
      const padXY = 0.52 * blockScale;
      const limitX = Math.max(0.4, halfW - padXY);
      const limitY = Math.max(0.4, halfH - padXY);
      const limitZ = Math.max(1.0, ceilingZ - 0.35 * blockScale);

      let allSettled = true;
      let anyStuck = false;

      for (let i = 0; i < blocks.length; i++) {
        const { mesh, shadowMesh, body } = blocks[i];

        if (phaseRef.current === 'rolling') {
          if (body.position.x < -limitX) {
            body.position.x = -limitX;
            body.velocity.x = Math.abs(body.velocity.x) * 0.45;
          } else if (body.position.x > limitX) {
            body.position.x = limitX;
            body.velocity.x = -Math.abs(body.velocity.x) * 0.45;
          }
          if (body.position.y < -limitY) {
            body.position.y = -limitY;
            body.velocity.y = Math.abs(body.velocity.y) * 0.45;
          } else if (body.position.y > limitY) {
            body.position.y = limitY;
            body.velocity.y = -Math.abs(body.velocity.y) * 0.45;
          }
          if (body.position.z < 0.12 * blockScale) {
            body.position.z = 0.15 * blockScale;
            body.velocity.z = Math.abs(body.velocity.z) * 0.25;
          } else if (body.position.z > limitZ) {
            body.position.z = limitZ;
            body.velocity.z = -Math.abs(body.velocity.z) * 0.4;
          }

          const settled = isJiaobeiSettled(
            body.velocity,
            body.angularVelocity,
            body.position.z,
            blockScale,
            body.quaternion
          );
          if (!settled) {
            allSettled = false;
            if (
              needsJiaobeiUnstickNudge(
                body.velocity,
                body.angularVelocity,
                body.position.z,
                blockScale,
                body.quaternion
              )
            ) {
              anyStuck = true;
            }
          }
        }

        mesh.position.set(body.position.x, body.position.y, body.position.z);
        mesh.quaternion.set(body.quaternion.x, body.quaternion.y, body.quaternion.z, body.quaternion.w);

        const h = Math.max(0, body.position.z - 0.15 * blockScale);
        const s = blockScale * (1 + h * 0.22);
        shadowMesh.position.set(body.position.x - h * 0.12, body.position.y + h * 0.12, 0.004);
        shadowMesh.scale.set(s, s, 1);
        shadowMats[i].opacity = Math.max(0.12, 0.56 - h * 0.2);
      }

      // 停稳检测仅在 rolling 阶段执行（绝不在 armed 阶段误结算）
      if (phaseRef.current === 'rolling') {
        if (allSettled) {
          settledAccumMs += dtMs;
          stuckAccumMs = 0;
          if (settledAccumMs >= JIAOBEI_SETTLE_HOLD_MS) {
            const faces: [JiaobeiFace, JiaobeiFace] = [
              readJiaobeiFace(blocks[0].body.quaternion).face,
              readJiaobeiFace(blocks[1].body.quaternion).face,
            ];
            resetGravityAndZeroVelocities();
            dragRef.current.active = false;
            setSettledFaces(faces);
            setPhaseSynced(transitionJiaobeiArenaPhase(phaseRef.current, 'settle'));
            playRevealChord();
          }
        } else {
          settledAccumMs = 0;
          if (anyStuck) {
            stuckAccumMs += dtMs;
            if (stuckAccumMs >= JIAOBEI_UNSTICK_HOLD_MS) {
              stuckAccumMs = 0;
              // 确定性轻推：防侧立或叠压卡死
              blocks.forEach(({ body }, idx) => {
                if (
                  needsJiaobeiUnstickNudge(
                    body.velocity,
                    body.angularVelocity,
                    body.position.z,
                    blockScale,
                    body.quaternion
                  )
                ) {
                  const dir = idx === 0 ? -1 : 1;
                  body.velocity.x += dir * 1.65;
                  body.velocity.y += -Math.sign(body.position.y || dir) * 1.1;
                  body.velocity.z += 1.6;
                  body.angularVelocity.x += dir * 5.2;
                  body.angularVelocity.y -= dir * 3.8;
                }
              });
            }
          } else {
            stuckAccumMs = 0;
          }
        }
      }

      renderer.render(scene, camera);
      rafId = window.requestAnimationFrame(animate);
    };

    rafId = window.requestAnimationFrame(animate);

    return () => {
      window.cancelAnimationFrame(rafId);
      deviceMotionHandlerRef.current = null;
      window.removeEventListener('resize', onResize);
      bridgeRef.current = null;

      bundle.dispose();
      floorGeo.dispose();
      floorMat.dispose();
      altarTex.dispose();
      railGeo.dispose();
      woodRailMat.dispose();
      goldTrimMat.dispose();
      shadowGeo.dispose();
      shadowTex.dispose();
      shadowMats.forEach((m) => m.dispose());
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [setPhaseSynced]);

  // 触屏划动抛掷（仅 armed / rolling 解锁态有效）
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!canAcceptArenaInput(phaseRef.current)) return;
    dragRef.current = { x: e.clientX, y: e.clientY, t: performance.now(), active: true };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active || !canAcceptArenaInput(phaseRef.current)) return;
    const now = performance.now();
    const dt = Math.max(8, now - dragRef.current.t);
    const dx = e.clientX - dragRef.current.x;
    const dy = e.clientY - dragRef.current.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 16) {
      const vx = (dx / dt) * 7.2;
      const vy = (-dy / dt) * 7.2;
      bridgeRef.current?.applyPointerFlick(vx, vy);
      dragRef.current = { x: e.clientX, y: e.clientY, t: now, active: true };
    }
  };

  const handlePointerUp = () => {
    dragRef.current.active = false;
  };

  // ADR-005：必须在点击回调同步栈内请求 iOS 13+ DeviceMotion 授权
  const handleStartArm = () => {
    playClick(760);
    const permPromise = requestDeviceMotionPermission();
    bridgeRef.current?.armAndSync();
    permPromise.then((state) => {
      setSensorState(state);
    });
  };

  const handleRetry = () => {
    playClick(740);
    bridgeRef.current?.resetForRetry();
  };

  const handleAdopt = () => {
    playRevealChord();
    onAdopt(settledFaces);
  };

  const outcome = classifyJiaobeiOutcome(settledFaces);
  const isLocked = !canAcceptArenaInput(phase);

  if (webglError) {
    return (
      <div className="fixed inset-0 z-50 bg-[#160a06] text-amber-50 flex flex-col items-center justify-center px-6 text-center gap-4">
        <div className="text-base font-bold text-amber-200">3D 物理引擎初始化失败</div>
        <p className="text-xs text-amber-100/70 max-w-xs break-words leading-relaxed">{webglError}</p>
        <button
          type="button"
          onClick={() => {
            playClick(600);
            onClose();
          }}
          className="px-5 py-2.5 rounded-xl bg-amber-400 text-zinc-950 font-bold text-sm cursor-pointer"
        >
          返回掷筊
        </button>
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 text-amber-50 select-none overflow-hidden bg-[#160a06]"
      style={{ touchAction: 'none' }}
    >
      <div
        ref={mountRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className={`absolute inset-0 w-full h-full ${isLocked ? 'cursor-default' : 'cursor-grab active:cursor-grabbing'}`}
      />

      {/* 顶部悬浮 HUD */}
      <div className="absolute top-0 inset-x-0 pt-safe px-3.5 sm:px-5 z-20 flex items-center justify-between gap-2 pointer-events-none">
        <div className="mt-3 pointer-events-auto px-3 py-1.5 rounded-full bg-black/55 backdrop-blur-md border border-amber-200/20 text-xs font-semibold flex items-center gap-2 max-w-[78%]">
          <span
            className={`w-2 h-2 rounded-full shrink-0 ${phase === 'rolling' ? 'animate-ping' : ''}`}
            style={{
              backgroundColor:
                phase === 'settled'
                  ? '#34d399'
                  : phase === 'rolling'
                    ? '#fbbf24'
                    : phase === 'armed'
                      ? '#38bdf8'
                      : '#a8a29e',
            }}
          />
          <span className="truncate">
            {phase === 'idle' && '已锁定 · 点击下方「开始掷筊」解锁抛掷'}
            {phase === 'armed' &&
              (sensorActive
                ? '已解锁 · 轻甩手机、划屏或点击向上抛掷'
                : '已解锁 · 划屏甩掷或点击「向上抛掷」')}
            {phase === 'rolling' && '3D 物理碰撞滚动中…'}
            {phase === 'settled' && `落定已锁定：${outcome.name}（${outcome.shortLabel}）`}
          </span>
        </div>

        <button
          type="button"
          onClick={() => {
            playClick(600);
            onClose();
          }}
          className="mt-3 pointer-events-auto w-9 h-9 rounded-full bg-black/55 hover:bg-black/75 backdrop-blur-md border border-amber-200/20 flex items-center justify-center cursor-pointer shrink-0"
          aria-label="退出手动掷筊"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* 底部操作坞（严格对应四态锁状态机） */}
      <div className="absolute bottom-0 inset-x-0 pb-safe px-4 z-20 pointer-events-none">
        <div className="max-w-md mx-auto mb-4 pointer-events-auto">
          {phase === 'idle' && (
            <div className="rounded-2xl bg-black/68 backdrop-blur-md border border-amber-200/20 p-4 space-y-3 shadow-2xl text-center">
              <div className="flex items-center justify-center gap-1.5 text-xs text-amber-200/85">
                <Lock className="w-3.5 h-3.5" />
                <span>当前台面已锁定，静心默念问题后开启体感与触控抛掷</span>
              </div>
              <button
                type="button"
                onClick={handleStartArm}
                className="w-full py-3 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 active:scale-[0.98] text-zinc-950 font-bold text-sm sm:text-base inline-flex items-center justify-center gap-2 cursor-pointer transition"
              >
                <Smartphone className="w-4 h-4" />
                <span>开始掷筊</span>
              </button>
              <div className="text-[11px] text-amber-100/60">
                物理手动掷筊将记录为「自选」无签名结果，不消耗 RANDOM.ORG 额度
              </div>
            </div>
          )}

          {phase === 'armed' && (
            <div className="rounded-2xl bg-black/65 backdrop-blur-md border border-amber-200/20 p-3.5 space-y-2.5 shadow-2xl">
              <div className="flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    playClick(780);
                    bridgeRef.current?.triggerTossImpulse(1.06);
                  }}
                  className="flex-1 py-3 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 active:scale-[0.98] text-zinc-950 font-bold text-sm sm:text-base inline-flex items-center justify-center gap-2 shadow-lg cursor-pointer transition"
                >
                  <Hand className="w-4 h-4" />
                  <span>向上抛掷</span>
                </button>
              </div>
              <div className="text-center text-[11px] text-amber-100/70">
                {sensorState === 'denied'
                  ? '未授予陀螺仪权限 · 请划屏甩动或点击「向上抛掷」'
                  : '轻晃手机、划屏拨动或点击「向上抛掷」即可起抛'}
              </div>
            </div>
          )}

          {phase === 'rolling' && (
            <div className="rounded-2xl bg-black/58 backdrop-blur-md border border-amber-200/20 px-4 py-3 text-center text-xs sm:text-sm font-semibold text-amber-200 inline-flex w-full items-center justify-center gap-2">
              <Sparkles className="w-4 h-4 animate-spin" />
              <span>木筊翻落碰撞中，请等待双筊完全停稳…</span>
            </div>
          )}

          {phase === 'settled' && (
            <div className="rounded-2xl bg-black/74 backdrop-blur-md border border-amber-200/25 p-4 space-y-3 shadow-2xl">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="px-2.5 py-1 rounded-full text-sm font-display font-bold shrink-0"
                    style={{
                      background: 'rgba(251, 191, 36, 0.2)',
                      color: '#fde68a',
                      border: '1px solid rgba(251, 191, 36, 0.45)',
                    }}
                  >
                    {outcome.name}
                  </span>
                  <span className="text-xs sm:text-sm font-semibold text-amber-50 truncate">
                    {outcome.meaning}
                  </span>
                </div>
                <Lock className="w-4 h-4 text-emerald-300 shrink-0" />
              </div>

              <div className="flex flex-wrap items-center gap-2 text-[11px] text-amber-100/80">
                <span className="px-2 py-0.5 rounded-full bg-white/10">
                  左筊：{JIAOBEI_FACE_META[settledFaces[0]].short}
                </span>
                <span className="px-2 py-0.5 rounded-full bg-white/10">
                  右筊：{JIAOBEI_FACE_META[settledFaces[1]].short}
                </span>
                <span className="text-amber-200/65">{outcome.faceSummary}</span>
              </div>

              <div className="grid grid-cols-12 gap-2">
                <button
                  type="button"
                  onClick={handleAdopt}
                  className="col-span-7 py-2.5 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 active:scale-[0.98] text-zinc-950 font-bold text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer transition"
                >
                  <Check className="w-4 h-4 stroke-[2.5]" />
                  <span>确认并记录</span>
                </button>
                <button
                  type="button"
                  onClick={handleRetry}
                  className="col-span-5 py-2.5 px-3 rounded-xl bg-white/15 hover:bg-white/25 active:scale-[0.98] text-amber-50 font-bold text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer transition"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>再掷一次</span>
                </button>
              </div>

              <div className="text-center text-[11px] text-amber-100/55">
                结果已锁定（忽略晃动）· 确认后标记为「自选」无签名记录
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ManualJiaobeiArena;
