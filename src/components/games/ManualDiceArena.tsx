import React, { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import * as CANNON from 'cannon-es';
import {
  Check,
  Eye,
  EyeOff,
  Hand,
  Play,
  RotateCcw,
  Smartphone,
  Sparkles,
  X,
} from 'lucide-react';
import {
  DIE_FACE_NORMALS,
  buildDeterministicDiceSpawn,
  clampNumber,
  computeDieSize,
  detectAppleMobile,
  isDieSettled,
  isManualDiceInputAllowed,
  needsUnstickNudge,
  normalizeSensorMotion,
  readDieTopFace,
  requestDeviceMotionPermission,
  transitionManualDicePhase,
  type DieSizePreset,
  type ManualDicePhase,
  type SensorPermissionState,
} from '../../utils/dicePhysics';
import { playClick, playDiceImpact, playRevealChord } from '../../utils/sound';

export interface ManualDiceArenaProps {
  count: number;
  initialSensorState: SensorPermissionState;
  onAdopt: (rolls: number[]) => void;
  onClose: () => void;
}

interface PhysicsBridge {
  armRound: (mode: 'start' | 'reroll') => boolean;
  triggerShakeImpulse: (strength?: number) => void;
  applyPointerFlick: (vxWorld: number, vyWorld: number) => void;
  setSizePreset: (preset: DieSizePreset) => void;
}

const ManualDiceArena: React.FC<ManualDiceArenaProps> = ({
  count,
  initialSensorState,
  onAdopt,
  onClose,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const bridgeRef = useRef<PhysicsBridge | null>(null);

  const [phase, setPhase] = useState<ManualDicePhase>('idle');
  const [settledRolls, setSettledRolls] = useState<number[]>([]);
  const [blindCovered, setBlindCovered] = useState(false);
  const [lidPulse, setLidPulse] = useState(false);
  const [sizePreset, setSizePreset] = useState<DieSizePreset>('md');
  const [webglError, setWebglError] = useState<string | null>(null);
  const [sensorState, setSensorState] = useState<SensorPermissionState>(initialSensorState);
  const [sensorActive, setSensorActive] = useState(false);

  const phaseRef = useRef<ManualDicePhase>('idle');
  const blindCoveredRef = useRef(false);
  const sizePresetRef = useRef<DieSizePreset>('md');
  const lidPulseTimerRef = useRef<number | null>(null);
  const deviceMotionHandlerRef = useRef<((ev: DeviceMotionEvent) => void) | null>(null);
  const dragRef = useRef<{ x: number; y: number; t: number; active: boolean }>({
    x: 0,
    y: 0,
    t: 0,
    active: false,
  });

const PIP_LAYOUT: Record<number, [number, number][]> = {
  1: [[0.5, 0.5]],
  2: [
    [0.27, 0.27],
    [0.73, 0.73],
  ],
  3: [
    [0.26, 0.26],
    [0.5, 0.5],
    [0.74, 0.74],
  ],
  4: [
    [0.27, 0.27],
    [0.73, 0.27],
    [0.27, 0.73],
    [0.73, 0.73],
  ],
  5: [
    [0.26, 0.26],
    [0.74, 0.26],
    [0.5, 0.5],
    [0.26, 0.74],
    [0.74, 0.74],
  ],
  6: [
    [0.27, 0.24],
    [0.73, 0.24],
    [0.27, 0.5],
    [0.73, 0.5],
    [0.27, 0.76],
    [0.73, 0.76],
  ],
};

function createDieFaceTexture(face: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Warm ivory resin base with subtle edge vignette so rounded corners blend cleanly
  const bg = ctx.createRadialGradient(size * 0.35, size * 0.3, size * 0.08, size * 0.5, size * 0.5, size * 0.78);
  bg.addColorStop(0, '#fffefb');
  bg.addColorStop(0.68, '#f4ede0');
  bg.addColorStop(1, '#dfd3bd');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  const isRed = face === 1 || face === 4;
  const radius = face === 1 ? size * 0.145 : size * 0.086;
  const coords = PIP_LAYOUT[face] ?? PIP_LAYOUT[1];

  for (const [nx, ny] of coords) {
    const cx = nx * size;
    const cy = ny * size;

    // Bright catchlight rim at bottom-right of sunken concave dimple
    ctx.beginPath();
    ctx.arc(cx + radius * 0.1, cy + radius * 0.12, radius * 1.06, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.fill();

    // Recessed pip fill
    const pipGrad = ctx.createRadialGradient(
      cx + radius * 0.26,
      cy + radius * 0.28,
      radius * 0.12,
      cx,
      cy,
      radius
    );
    if (isRed) {
      pipGrad.addColorStop(0, '#ef4444');
      pipGrad.addColorStop(0.58, '#b91c1c');
      pipGrad.addColorStop(1, '#7f1d1d');
    } else {
      pipGrad.addColorStop(0, '#3f3f46');
      pipGrad.addColorStop(0.6, '#18181b');
      pipGrad.addColorStop(1, '#09090b');
    }
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fillStyle = pipGrad;
    ctx.fill();

    // Inner top-left shadow arc for depth
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 0.94, Math.PI * 0.9, Math.PI * 1.85);
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.42)';
    ctx.lineWidth = Math.max(2, radius * 0.16);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createFeltTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(size * 0.5, size * 0.46, size * 0.05, size * 0.5, size * 0.5, size * 0.68);
  grad.addColorStop(0, '#226c4e');
  grad.addColorStop(0.62, '#144632');
  grad.addColorStop(1, '#0a261b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Deterministic fine baize felt weave grain (zero Math.random)
  const img = ctx.getImageData(0, 0, size, size);
  const data = img.data;
  for (let i = 0; i < data.length; i += 4) {
    const px = (i >> 2) % size;
    const py = (i >> 2) / size | 0;
    const hash = Math.sin(px * 12.9898 + py * 78.233) * 43758.5453;
    const delta = ((hash - Math.floor(hash)) - 0.5) * 14;
    data[i] = clampNumber(data[i] + delta, 0, 255);
    data[i + 1] = clampNumber(data[i + 1] + delta, 0, 255);
    data[i + 2] = clampNumber(data[i + 2] + delta, 0, 255);
  }
  ctx.putImageData(img, 0, 0);

  // Subtle stitched gold inner ring mark on felt center
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.16)';
  ctx.lineWidth = 2;
  ctx.setLineDash([7, 7]);
  ctx.beginPath();
  ctx.arc(size * 0.5, size * 0.5, size * 0.31, 0, Math.PI * 2);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

  phaseRef.current = phase;
  blindCoveredRef.current = blindCovered;
  sizePresetRef.current = sizePreset;

  // Sync permission state resolved asynchronously from parent click gesture
  useEffect(() => {
    setSensorState(initialSensorState);
  }, [initialSensorState]);

  // Attach/detach DeviceMotion listener independently so granting permission never rebuilds WebGL
  useEffect(() => {
    if (sensorState !== 'granted') return;
    const listener = (ev: DeviceMotionEvent) => {
      deviceMotionHandlerRef.current?.(ev);
    };
    window.addEventListener('devicemotion', listener);
    return () => window.removeEventListener('devicemotion', listener);
  }, [sensorState]);

  const pulseLidFeedback = useCallback(() => {
    if (!blindCoveredRef.current) return;
    setLidPulse(true);
    if (lidPulseTimerRef.current) window.clearTimeout(lidPulseTimerRef.current);
    lidPulseTimerRef.current = window.setTimeout(() => setLidPulse(false), 110);
  }, []);

  // Screen Wake Lock + Escape key close while fullscreen cup is open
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
      if (lidPulseTimerRef.current) window.clearTimeout(lidPulseTimerRef.current);
    };
  }, [onClose]);

  // Main Three.js + cannon-es 3D rigid body cup simulation
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isAppleMobile = detectAppleMobile();
    const clampedCount = Math.min(6, Math.max(1, Math.round(count)));

    // --- Three.js Renderer, Scene & Camera ---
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
    renderer.toneMappingExposure = 1.08;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#090d0b');

    const CAM_Z = 15.2;
    const FOV_DEG = 36;
    const camera = new THREE.PerspectiveCamera(FOV_DEG, 1, 0.5, 50);
    camera.position.set(0, 0, CAM_Z);
    camera.lookAt(0, 0, 0);

    // Studio overhead lights
    const hemiLight = new THREE.HemisphereLight('#fffdf8', '#173828', 0.95);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight('#fff9eb', 1.85);
    keyLight.position.set(3.2, 4.4, 14.5);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 26;
    keyLight.shadow.camera.left = -8;
    keyLight.shadow.camera.right = 8;
    keyLight.shadow.camera.top = 8;
    keyLight.shadow.camera.bottom = -8;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#fbbf24', 0.38);
    rimLight.position.set(-5, -4, 9);
    scene.add(rimLight);

    // Compute cup geometry from viewport dimensions and active size preset
    const computeCupBounds = (w: number, h: number, preset: DieSizePreset) => {
      const aspect = Math.max(0.35, w / Math.max(1, h));
      const visHalfH = CAM_Z * Math.tan((FOV_DEG * Math.PI) / 360);
      const visHalfW = visHalfH * aspect;
      const halfW = Math.min(visHalfW * 0.87, 4.9);
      const halfH = Math.min(visHalfH * 0.76, 4.3);
      const dieSize = computeDieSize(halfW, halfH, clampedCount, preset);
      const cupHeight = Math.max(3.6, dieSize * 4.4);
      return { halfW, halfH, dieSize, cupHeight };
    };

    const initW = container.clientWidth || window.innerWidth;
    const initH = container.clientHeight || window.innerHeight;
    let activePreset: DieSizePreset = sizePresetRef.current;
    let bounds = computeCupBounds(initW, initH, activePreset);

    // --- Visual Cup Floor & Leather/Brass Rim ---
    const feltTex = createFeltTexture();
    const floorMat = new THREE.MeshStandardMaterial({
      map: feltTex,
      roughness: 0.92,
      metalness: 0.02,
    });
    const floorGeo = new THREE.PlaneGeometry(1, 1);
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.receiveShadow = true;
    scene.add(floorMesh);

    const leatherMat = new THREE.MeshStandardMaterial({
      color: '#2c1a11',
      roughness: 0.72,
      metalness: 0.08,
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: '#d4a13c',
      roughness: 0.34,
      metalness: 0.76,
    });

    const wallGeo = new THREE.BoxGeometry(1, 1, 1);
    const wallMeshes = [
      new THREE.Mesh(wallGeo, leatherMat), // left
      new THREE.Mesh(wallGeo, leatherMat), // right
      new THREE.Mesh(wallGeo, leatherMat), // top
      new THREE.Mesh(wallGeo, leatherMat), // bottom
    ];
    const trimMeshes = [
      new THREE.Mesh(wallGeo, brassMat),
      new THREE.Mesh(wallGeo, brassMat),
      new THREE.Mesh(wallGeo, brassMat),
      new THREE.Mesh(wallGeo, brassMat),
    ];
    wallMeshes.forEach((m) => {
      m.receiveShadow = true;
      m.castShadow = true;
      scene.add(m);
    });
    trimMeshes.forEach((m) => scene.add(m));

    // --- Cannon-es Physics World ---
    const world = new CANNON.World({
      gravity: new CANNON.Vec3(0, 0, -26),
    });
    world.broadphase = new CANNON.SAPBroadphase(world);
    (world.solver as CANNON.GSSolver).iterations = 10;

    const diePhysMat = new CANNON.Material('die');
    const feltPhysMat = new CANNON.Material('felt');
    const wallPhysMat = new CANNON.Material('wall');

    world.addContactMaterial(
      new CANNON.ContactMaterial(diePhysMat, diePhysMat, { friction: 0.26, restitution: 0.48 })
    );
    world.addContactMaterial(
      new CANNON.ContactMaterial(diePhysMat, feltPhysMat, { friction: 0.48, restitution: 0.34 })
    );
    world.addContactMaterial(
      new CANNON.ContactMaterial(diePhysMat, wallPhysMat, { friction: 0.22, restitution: 0.54 })
    );

    const makeStaticPlane = (mat: CANNON.Material, eulerX: number, eulerY: number, eulerZ: number) => {
      const body = new CANNON.Body({ mass: 0, material: mat });
      body.addShape(new CANNON.Plane());
      body.quaternion.setFromEuler(eulerX, eulerY, eulerZ);
      world.addBody(body);
      return body;
    };

    const floorBody = makeStaticPlane(feltPhysMat, 0, 0, 0);
    const ceilingBody = makeStaticPlane(wallPhysMat, Math.PI, 0, 0);
    const leftWallBody = makeStaticPlane(wallPhysMat, 0, Math.PI / 2, 0);
    const rightWallBody = makeStaticPlane(wallPhysMat, 0, -Math.PI / 2, 0);
    const bottomWallBody = makeStaticPlane(wallPhysMat, -Math.PI / 2, 0, 0);
    const topWallBody = makeStaticPlane(wallPhysMat, Math.PI / 2, 0, 0);

    // Sync cup visual walls & physical planes with current viewport & die size
    const syncViewportBounds = (w: number, h: number) => {
      camera.aspect = Math.max(0.35, w / Math.max(1, h));
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      bounds = computeCupBounds(w, h, activePreset);

      const { halfW, halfH, dieSize, cupHeight } = bounds;
      floorBody.position.set(0, 0, 0);
      ceilingBody.position.set(0, 0, cupHeight);
      leftWallBody.position.set(-halfW, 0, 0);
      rightWallBody.position.set(halfW, 0, 0);
      bottomWallBody.position.set(0, -halfH, 0);
      topWallBody.position.set(0, halfH, 0);

      floorMesh.scale.set(halfW * 2 + 0.3, halfH * 2 + 0.3, 1);

      const wallThick = 0.46;
      const wallH = dieSize * 1.5;
      const trimThick = 0.055;
      const trimZ = wallH + 0.01;

      // Left & Right leather walls
      wallMeshes[0].scale.set(wallThick, halfH * 2 + wallThick * 2, wallH);
      wallMeshes[0].position.set(-halfW - wallThick / 2, 0, wallH / 2);
      wallMeshes[1].scale.set(wallThick, halfH * 2 + wallThick * 2, wallH);
      wallMeshes[1].position.set(halfW + wallThick / 2, 0, wallH / 2);

      // Top & Bottom leather walls
      wallMeshes[2].scale.set(halfW * 2 + wallThick * 2, wallThick, wallH);
      wallMeshes[2].position.set(0, halfH + wallThick / 2, wallH / 2);
      wallMeshes[3].scale.set(halfW * 2 + wallThick * 2, wallThick, wallH);
      wallMeshes[3].position.set(0, -halfH - wallThick / 2, wallH / 2);

      // Brushed brass inner top trim
      trimMeshes[0].scale.set(trimThick, halfH * 2 + trimThick * 2, trimThick);
      trimMeshes[0].position.set(-halfW - trimThick / 2, 0, trimZ);
      trimMeshes[1].scale.set(trimThick, halfH * 2 + trimThick * 2, trimThick);
      trimMeshes[1].position.set(halfW + trimThick / 2, 0, trimZ);
      trimMeshes[2].scale.set(halfW * 2 + trimThick * 2, trimThick, trimThick);
      trimMeshes[2].position.set(0, halfH + trimThick / 2, trimZ);
      trimMeshes[3].scale.set(halfW * 2 + trimThick * 2, trimThick, trimThick);
      trimMeshes[3].position.set(0, -halfH - trimThick / 2, trimZ);
    };

    syncViewportBounds(initW, initH);

    // --- 3D Rounded Dice Meshes + Rigid Bodies (Unit geometry scaled dynamically) ---
    let currentDieSize = bounds.dieSize;
    let currentHalfDie = currentDieSize / 2;
    const dieGeo = new RoundedBoxGeometry(1, 1, 1, 4, 0.14);
    const vertsPerSide = dieGeo.attributes.position.count / 6;
    dieGeo.clearGroups();
    for (let s = 0; s < 6; s++) {
      dieGeo.addGroup(s * vertsPerSide, vertsPerSide, s);
    }

    const faceTextures: THREE.CanvasTexture[] = [];
    const faceMaterials: THREE.MeshStandardMaterial[] = DIE_FACE_NORMALS.map((spec) => {
      const tex = createDieFaceTexture(spec.face);
      faceTextures.push(tex);
      return new THREE.MeshStandardMaterial({
        map: tex,
        roughness: 0.24,
        metalness: 0.04,
      });
    });

    interface DieEntity {
      mesh: THREE.Mesh;
      body: CANNON.Body;
    }

    const dice: DieEntity[] = [];
    const dieBodiesSet = new Set<CANNON.Body>();
    const spawns = buildDeterministicDiceSpawn(clampedCount, bounds.halfW, bounds.halfH, currentDieSize);

    for (let i = 0; i < clampedCount; i++) {
      const mesh = new THREE.Mesh(dieGeo, faceMaterials);
      mesh.scale.setScalar(currentDieSize);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      scene.add(mesh);

      const body = new CANNON.Body({
        mass: 1,
        material: diePhysMat,
        shape: new CANNON.Box(new CANNON.Vec3(currentHalfDie, currentHalfDie, currentHalfDie)),
        linearDamping: 0.22,
        angularDamping: 0.24,
      });

      const sp = spawns[i];
      body.position.set(sp.position.x, sp.position.y, sp.position.z);
      body.quaternion.set(sp.quaternion.x, sp.quaternion.y, sp.quaternion.z, sp.quaternion.w);
      body.addEventListener('collide', (ev: { body: CANNON.Body; contact: CANNON.ContactEquation }) => {
        const impactSpeed = Math.abs(ev.contact.getImpactVelocityAlongNormal());
        if (impactSpeed < 0.75) return;
        const isDieHit = dieBodiesSet.has(ev.body);
        playDiceImpact(impactSpeed, isDieHit ? 'die' : 'wall');
        if (impactSpeed > 4.2) {
          pulseLidFeedback();
          if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
            navigator.vibrate(10);
          }
        }
      });

      world.addBody(body);
      dieBodiesSet.add(body);
      dice.push({ mesh, body });
    }

    // --- State Tracking for Manual Start / Rolling / Settling / Post-Result Lock ---
    let hasInteracted = false;
    let settledAccumMs = 0;
    let stuckAccumMs = 0;
    let shakeSeq = 0;
    const lowPassG = { x: 0, y: 0, z: isAppleMobile ? -9.81 : 9.81, initialized: false };

    phaseRef.current = 'idle';
    setPhase('idle');
    setSettledRolls([]);

    const enterRollingState = () => {
      if (!isManualDiceInputAllowed(phaseRef.current)) return false;
      hasInteracted = true;
      settledAccumMs = 0;
      stuckAccumMs = 0;
      const next = transitionManualDicePhase(phaseRef.current, 'impulse');
      if (phaseRef.current !== next) {
        phaseRef.current = next;
        setPhase(next);
      }
      return true;
    };

    const clampDieSpeeds = (body: CANNON.Body) => {
      const maxLin = 23;
      const linLen = body.velocity.length();
      if (linLen > maxLin) body.velocity.scale(maxLin / linLen, body.velocity);

      const maxAng = 28;
      const angLen = body.angularVelocity.length();
      if (angLen > maxAng) body.angularVelocity.scale(maxAng / angLen, body.angularVelocity);
    };

    const armRound = (mode: 'start' | 'reroll'): boolean => {
      const next = transitionManualDicePhase(phaseRef.current, mode);
      if (next === phaseRef.current) return false;
      phaseRef.current = next;
      hasInteracted = false;
      settledAccumMs = 0;
      stuckAccumMs = 0;
      lowPassG.initialized = false;
      dragRef.current.active = false;
      world.gravity.set(0, 0, -26);
      dice.forEach(({ body }) => {
        body.velocity.set(0, 0, 0);
        body.angularVelocity.set(0, 0, 0);
        body.wakeUp();
      });
      setPhase(next);
      if (mode === 'reroll') {
        setSettledRolls([]);
      }
      return true;
    };

    // Deterministic, time-phase-driven physical tumble impulse (zero Math.random!)
    const triggerShakeImpulse = (strength = 1) => {
      if (!enterRollingState()) return;
      shakeSeq += 1;
      const phaseBase = (performance.now() * 0.017 + shakeSeq * 1.91) % (Math.PI * 2);
      pulseLidFeedback();

      dice.forEach(({ body }, idx) => {
        const theta = phaseBase + idx * 1.37;
        const phi = phaseBase * 1.63 + idx * 2.11;
        const speedXY = (6.8 + (idx % 3) * 1.35) * strength;
        const upZ = (8.6 + ((idx + shakeSeq) % 3) * 1.45) * strength;

        body.velocity.set(
          body.velocity.x * 0.3 + Math.cos(theta) * speedXY,
          body.velocity.y * 0.3 + Math.sin(theta) * speedXY,
          Math.max(4.5, upZ)
        );
        body.angularVelocity.set(
          Math.cos(phi) * 15 * strength,
          Math.sin(phi * 1.2) * 16 * strength,
          Math.cos(theta - phi) * 12 * strength
        );
        clampDieSpeeds(body);
      });
    };

    const applyPointerFlick = (vxWorld: number, vyWorld: number) => {
      if (!isManualDiceInputAllowed(phaseRef.current)) return;
      const mag = Math.hypot(vxWorld, vyWorld);
      if (mag < 0.8) return;
      enterRollingState();
      const clampedMag = Math.min(mag, 16);
      const scale = clampedMag / mag;
      const ix = vxWorld * scale;
      const iy = vyWorld * scale;

      dice.forEach(({ body }, idx) => {
        const spread = (idx - (dice.length - 1) / 2) * 0.65;
        body.velocity.x += ix * 0.75 + spread;
        body.velocity.y += iy * 0.75 - spread * 0.4;
        body.velocity.z += clampNumber(clampedMag * 0.42, 2.2, 7.2);
        // Rolling torque orthogonal to flick direction
        body.angularVelocity.x -= iy * 1.35;
        body.angularVelocity.y += ix * 1.35;
        body.angularVelocity.z += (idx % 2 === 0 ? 1 : -1) * clampedMag * 0.45;
        clampDieSpeeds(body);
      });
    };

    const applyCurrentDieSize = () => {
      currentDieSize = bounds.dieSize;
      currentHalfDie = currentDieSize / 2;
      const limitX = Math.max(0.2, bounds.halfW - currentHalfDie);
      const limitY = Math.max(0.2, bounds.halfH - currentHalfDie);

      if (phaseRef.current === 'idle') {
        const freshSpawns = buildDeterministicDiceSpawn(clampedCount, bounds.halfW, bounds.halfH, currentDieSize);
        dice.forEach(({ mesh, body }, i) => {
          mesh.scale.setScalar(currentDieSize);
          body.shapes.length = 0;
          body.shapeOffsets.length = 0;
          body.shapeOrientations.length = 0;
          body.addShape(new CANNON.Box(new CANNON.Vec3(currentHalfDie, currentHalfDie, currentHalfDie)));
          body.updateMassProperties();
          body.updateBoundingRadius();
          const sp = freshSpawns[i];
          body.position.set(sp.position.x, sp.position.y, sp.position.z);
          body.quaternion.set(sp.quaternion.x, sp.quaternion.y, sp.quaternion.z, sp.quaternion.w);
          body.velocity.set(0, 0, 0);
          body.angularVelocity.set(0, 0, 0);
          mesh.position.set(body.position.x, body.position.y, body.position.z);
          mesh.quaternion.set(body.quaternion.x, body.quaternion.y, body.quaternion.z, body.quaternion.w);
        });
        return;
      }

      dice.forEach(({ mesh, body }) => {
        mesh.scale.setScalar(currentDieSize);
        body.shapes.length = 0;
        body.shapeOffsets.length = 0;
        body.shapeOrientations.length = 0;
        body.addShape(new CANNON.Box(new CANNON.Vec3(currentHalfDie, currentHalfDie, currentHalfDie)));
        body.updateMassProperties();
        body.updateBoundingRadius();

        body.position.x = clampNumber(body.position.x, -limitX, limitX);
        body.position.y = clampNumber(body.position.y, -limitY, limitY);
        if (phaseRef.current === 'settled') {
          body.position.z = currentHalfDie;
          body.velocity.set(0, 0, 0);
          body.angularVelocity.set(0, 0, 0);
          mesh.position.set(body.position.x, body.position.y, body.position.z);
          mesh.quaternion.set(body.quaternion.x, body.quaternion.y, body.quaternion.z, body.quaternion.w);
        } else {
          body.position.z = Math.max(currentHalfDie + 0.02, body.position.z);
          body.wakeUp();
        }
      });
    };

    const setSizePresetBridge = (preset: DieSizePreset) => {
      activePreset = preset;
      const w = mountRef.current?.clientWidth || window.innerWidth;
      const h = mountRef.current?.clientHeight || window.innerHeight;
      syncViewportBounds(w, h);
      applyCurrentDieSize();
    };

    bridgeRef.current = {
      armRound,
      triggerShakeImpulse,
      applyPointerFlick,
      setSizePreset: setSizePresetBridge,
    };

    // --- Real Mobile DeviceMotion (Accelerometer + Gyroscope) Listener ---
    let sensorMarkedActive = false;

    const onDeviceMotion = (ev: DeviceMotionEvent) => {
      const ag = ev.accelerationIncludingGravity;
      const lin = ev.acceleration;
      if (!ag && !lin) return;

      if (!sensorMarkedActive && ((ag?.x ?? 0) !== 0 || (ag?.y ?? 0) !== 0 || (ag?.z ?? 0) !== 0)) {
        sensorMarkedActive = true;
        setSensorActive(true);
      }

      // Strictly block tilt & shake forces until user clicks 「开始摇骰」 or 「再摇一次」
      if (!isManualDiceInputAllowed(phaseRef.current)) {
        return;
      }

      // Low-pass filter fallback if device does not report calibrated linear acceleration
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

      // Smoothly transfer phone tilt to cup gravity
      world.gravity.x = world.gravity.x * 0.72 + gravity.x * 0.28;
      world.gravity.y = world.gravity.y * 0.72 + gravity.y * 0.28;
      world.gravity.z = world.gravity.z * 0.72 + gravity.z * 0.28;

      const rotRate = ev.rotationRate;
      const rotMag =
        rotRate && (rotRate.alpha !== null || rotRate.beta !== null || rotRate.gamma !== null)
          ? Math.hypot(rotRate.alpha ?? 0, rotRate.beta ?? 0, rotRate.gamma ?? 0)
          : 0;

      // Apply real shake impulse + gyro spin torque above hand-tremor deadzone
      if (shakeMagnitude > 2.1 || rotMag > 95) {
        enterRollingState();
        const dtScale = 0.16;
        const rx = ((rotRate?.beta ?? 0) * Math.PI) / 180;
        const ry = ((rotRate?.gamma ?? 0) * Math.PI) / 180;
        const rz = ((rotRate?.alpha ?? 0) * Math.PI) / 180;

        dice.forEach(({ body }, idx) => {
          const offset = (idx - (dice.length - 1) / 2) * 0.08;
          body.velocity.x += shakeAccel.x * dtScale * (1 + offset);
          body.velocity.y += shakeAccel.y * dtScale * (1 - offset);
          // Upward toss impulse when shaking vigorously in any axis
          const liftBoost = Math.max(0, shakeAccel.z * dtScale) + (shakeMagnitude > 6.5 ? shakeMagnitude * 0.07 : 0);
          body.velocity.z += liftBoost;

          body.angularVelocity.x += clampNumber(-shakeAccel.y * 0.28 + rx * 0.45, -14, 14);
          body.angularVelocity.y += clampNumber(shakeAccel.x * 0.28 + ry * 0.45, -14, 14);
          body.angularVelocity.z += clampNumber(rz * 0.35, -10, 10);
          clampDieSpeeds(body);
        });
      }
    };

    deviceMotionHandlerRef.current = onDeviceMotion;

    const onResize = () => {
      if (!mountRef.current) return;
      syncViewportBounds(mountRef.current.clientWidth || window.innerWidth, mountRef.current.clientHeight || window.innerHeight);
      applyCurrentDieSize();
    };
    window.addEventListener('resize', onResize);

    // --- 60-120Hz Render & Physics Loop ---
    let rafId = 0;
    let lastTime = performance.now();

    const animate = (now: number) => {
      const dtMs = Math.min(50, Math.max(1, now - lastTime));
      lastTime = now;

      // Freeze physics simulation once settled so residual tilt or resize never disturbs the result
      if (phaseRef.current !== 'settled') {
        world.step(1 / 120, dtMs / 1000, 4);
      }

      // Sync Three.js meshes & safety containment inside cup walls
      const { halfW, halfH, cupHeight } = bounds;
      const limitX = Math.max(0.2, halfW - currentHalfDie);
      const limitY = Math.max(0.2, halfH - currentHalfDie);
      const limitZ = Math.max(currentHalfDie + 0.5, cupHeight - currentHalfDie);

      let allSettled = true;
      let anyStuck = false;

      for (let i = 0; i < dice.length; i++) {
        const { mesh, body } = dice[i];

        // Hard safety containment against extreme sensor spikes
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
        if (body.position.z < currentHalfDie * 0.85) {
          body.position.z = currentHalfDie;
          body.velocity.z = Math.abs(body.velocity.z) * 0.25;
        } else if (body.position.z > limitZ) {
          body.position.z = limitZ;
          body.velocity.z = -Math.abs(body.velocity.z) * 0.4;
        }

        mesh.position.set(body.position.x, body.position.y, body.position.z);
        mesh.quaternion.set(body.quaternion.x, body.quaternion.y, body.quaternion.z, body.quaternion.w);

        if (hasInteracted) {
          const settled = isDieSettled(body.velocity, body.angularVelocity, body.position.z, currentHalfDie, body.quaternion);
          if (!settled) {
            allSettled = false;
            if (needsUnstickNudge(body.velocity, body.angularVelocity, body.position.z, currentHalfDie, body.quaternion)) {
              anyStuck = true;
            }
          }
        }
      }

      if (hasInteracted && phaseRef.current === 'rolling') {
        if (allSettled) {
          settledAccumMs += dtMs;
          stuckAccumMs = 0;
          if (settledAccumMs >= 420) {
            const values = dice.map(({ body }) => readDieTopFace(body.quaternion).face);
            const next = transitionManualDicePhase(phaseRef.current, 'settle');
            phaseRef.current = next;
            hasInteracted = false;
            dragRef.current.active = false;
            world.gravity.set(0, 0, -26);
            dice.forEach(({ body }) => {
              body.velocity.set(0, 0, 0);
              body.angularVelocity.set(0, 0, 0);
            });
            setSettledRolls(values);
            setPhase(next);
            if (!blindCoveredRef.current) {
              playRevealChord();
            } else {
              playClick(860);
            }
          }
        } else {
          settledAccumMs = 0;
          if (anyStuck) {
            stuckAccumMs += dtMs;
            if (stuckAccumMs >= 280) {
              stuckAccumMs = 0;
              // Deterministic tiny nudge to topple cocked/stacked dice cleanly onto felt
              dice.forEach(({ body }, idx) => {
                if (needsUnstickNudge(body.velocity, body.angularVelocity, body.position.z, currentHalfDie, body.quaternion)) {
                  const dir = idx % 2 === 0 ? 1 : -1;
                  body.velocity.x += -Math.sign(body.position.x || dir) * 1.4;
                  body.velocity.y += -Math.sign(body.position.y || -dir) * 1.4;
                  body.velocity.z += 1.2;
                  body.angularVelocity.x += dir * 4.5;
                  body.angularVelocity.y -= dir * 4.5;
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

      dieGeo.dispose();
      floorGeo.dispose();
      wallGeo.dispose();
      feltTex.dispose();
      floorMat.dispose();
      leatherMat.dispose();
      brassMat.dispose();
      faceTextures.forEach((t) => t.dispose());
      faceMaterials.forEach((m) => m.dispose());
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [count, pulseLidFeedback]);

  // Pointer drag / flick interaction on the open transparent dice cup (only active in armed/rolling)
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (blindCovered || !isManualDiceInputAllowed(phaseRef.current)) return;
    dragRef.current = { x: e.clientX, y: e.clientY, t: performance.now(), active: true };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (blindCovered || !isManualDiceInputAllowed(phaseRef.current) || !dragRef.current.active) {
      return;
    }
    const now = performance.now();
    const dt = Math.max(8, now - dragRef.current.t);
    const dx = e.clientX - dragRef.current.x;
    const dy = e.clientY - dragRef.current.y;
    const dist = Math.hypot(dx, dy);

    if (dist > 14) {
      // Convert screen px/ms to world impulse (invert Y because screen Y points down while 3D +Y points up)
      const vx = (dx / dt) * 6.5;
      const vy = (-dy / dt) * 6.5;
      bridgeRef.current?.applyPointerFlick(vx, vy);
      dragRef.current = { x: e.clientX, y: e.clientY, t: now, active: true };
    }
  };

  const handlePointerUp = () => {
    dragRef.current.active = false;
  };

  const handleStartRound = () => {
    playClick(760);
    // Synchronously request iOS DeviceMotion permission inside user click gesture (ADR-005)
    if (sensorState === 'needs-permission') {
      requestDeviceMotionPermission().then((next) => setSensorState(next));
    }
    bridgeRef.current?.armRound('start');
  };

  const handleReroll = () => {
    playClick(740);
    if (sensorState === 'needs-permission') {
      requestDeviceMotionPermission().then((next) => setSensorState(next));
    }
    bridgeRef.current?.armRound('reroll');
  };

  const handleEnableSensorClick = async () => {
    playClick(760);
    const next = await requestDeviceMotionPermission();
    setSensorState(next);
  };

  const handleToggleBlindCover = () => {
    if (blindCovered) {
      playClick(820);
      setBlindCovered(false);
      if (phase === 'settled') {
        playRevealChord();
      }
    } else {
      playClick(640);
      setBlindCovered(true);
    }
  };

  const handleOpenLidReveal = () => {
    playClick(840);
    setBlindCovered(false);
    if (phase === 'settled') {
      playRevealChord();
    }
  };

  const handleAdopt = () => {
    if (settledRolls.length === 0) return;
    playRevealChord();
    onAdopt(settledRolls);
  };

  const handleSelectSizePreset = (preset: DieSizePreset) => {
    playClick(700);
    setSizePreset(preset);
    bridgeRef.current?.setSizePreset(preset);
  };

  const settledSum = settledRolls.reduce((acc, v) => acc + v, 0);
  const inputAllowed = isManualDiceInputAllowed(phase);

  if (webglError) {
    return (
      <div className="fixed inset-0 z-50 bg-[#090d0b] text-white flex flex-col items-center justify-center px-6 text-center gap-4">
        <div className="text-base font-bold text-amber-200">3D 物理引擎初始化失败</div>
        <p className="text-xs text-white/70 w-full max-w-xs min-w-0 break-words [overflow-wrap:anywhere] leading-relaxed">{webglError}</p>
        <button
          type="button"
          onClick={() => {
            playClick(600);
            onClose();
          }}
          className="px-5 py-2.5 rounded-xl bg-amber-400 text-zinc-950 font-bold text-sm cursor-pointer"
        >
          返回摇骰子
        </button>
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 text-white select-none overflow-hidden bg-[#090d0b]"
      style={{ touchAction: 'none' }}
    >
      {/* Fullscreen Three.js 3D Physics Dice Cup Canvas */}
      <div
        ref={mountRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className={`absolute inset-0 w-full h-full ${
          inputAllowed && !blindCovered ? 'cursor-grab active:cursor-grabbing' : 'cursor-default'
        }`}
      />

      {/* Blind-Shake Leather & Brass Cup Lid Overlay (盖盖盲摇) */}
      <div
        onClick={() => {
          if (blindCovered) handleOpenLidReveal();
        }}
        className={`absolute inset-0 z-10 flex flex-col items-center justify-center px-6 transition-all duration-300 ease-out ${
          blindCovered ? 'opacity-100 pointer-events-auto translate-y-0' : 'opacity-0 pointer-events-none -translate-y-full'
        }`}
        style={{
          background:
            'radial-gradient(circle at 50% 42%, #4a2e1f 0%, #2a180f 55%, #120905 100%)',
        }}
      >
        {/* Embossed Leather & Brass Circular Cup Lid */}
        <div
          className={`w-64 h-64 sm:w-72 sm:h-72 rounded-full flex flex-col items-center justify-center text-center p-6 transition-transform duration-75 ${
            lidPulse ? 'scale-[1.03] -rotate-2' : 'scale-100 rotate-0'
          }`}
          style={{
            background:
              'radial-gradient(circle at 36% 28%, #5b3926 0%, #311c12 65%, #1c100a 100%)',
            border: '4px solid rgba(217, 155, 46, 0.72)',
            boxShadow:
              '0 22px 50px rgba(0,0,0,0.72), inset 0 4px 16px rgba(255,228,175,0.22), inset 0 -10px 24px rgba(0,0,0,0.6)',
          }}
        >
          <div
            className="w-52 h-52 sm:w-56 sm:h-56 rounded-full flex flex-col items-center justify-center gap-3 px-4"
            style={{ border: '1.5px dashed rgba(251, 191, 36, 0.36)' }}
          >
            <div
              className="w-12 h-12 rounded-full flex items-center justify-center"
              style={{
                background: 'rgba(251, 191, 36, 0.14)',
                border: '1.5px solid rgba(251, 191, 36, 0.5)',
                color: '#fde68a',
              }}
            >
              <EyeOff className="w-6 h-6" />
            </div>

            <div className="font-display font-bold text-lg tracking-wide text-amber-100">
              {phase === 'rolling'
                ? '骰盅盲摇中…'
                : phase === 'settled'
                  ? '骰子已落定（已锁定）'
                  : phase === 'armed'
                    ? `已开始盲摇（${count} 颗骰子）`
                    : `已盖盅（${count} 颗骰子）`}
            </div>

            <p className="text-xs leading-relaxed text-amber-200/80">
              {phase === 'rolling'
                ? '正在实时计算 3D 物理碰撞，停稳后即可开盖'
                : phase === 'settled'
                  ? '轻点此处或下方「开盖揭晓」查看结果，或点「再摇一次」'
                  : phase === 'armed'
                    ? '晃动手机或点击下方「用力摇盅」，随时轻点开盖'
                    : '点击下方「开始摇骰」后，晃动手机或点击「用力摇盅」'}
            </p>
          </div>
        </div>
      </div>

      {/* Top Floating HUD */}
      <div
        className="absolute top-0 inset-x-0 pt-safe px-3.5 sm:px-5 z-20 flex flex-col gap-2 pointer-events-none"
      >
        <div className="mt-3 flex items-center justify-between gap-2">
          {/* Status Pill */}
          <div className="pointer-events-auto px-3 py-1.5 rounded-full bg-black/55 backdrop-blur-md text-xs font-semibold flex items-center gap-2 border border-white/15 max-w-[66%] sm:max-w-none">
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${
                phase === 'rolling' ? 'animate-ping' : phase === 'armed' ? 'animate-pulse' : ''
              }`}
              style={{
                backgroundColor:
                  phase === 'settled'
                    ? '#34d399'
                    : phase === 'rolling'
                      ? '#fbbf24'
                      : phase === 'armed'
                        ? '#38bdf8'
                        : '#94a3b8',
              }}
            />
            <span className="truncate">
              {blindCovered
                ? phase === 'settled'
                  ? '盲摇已停稳锁定 · 点击开盖揭晓'
                  : phase === 'rolling'
                    ? '盖盅物理碰撞中…'
                    : phase === 'armed'
                      ? '盲摇已开始 · 晃动手机或点击摇盅'
                      : `已锁定 · 点「开始摇骰」开始盲摇（${count} 颗）`
                : phase === 'rolling'
                  ? '3D 物理滚动碰撞中…'
                  : phase === 'settled'
                    ? `已锁定：${settledRolls.join(' · ')}（合计 ${settledSum} 点）`
                    : phase === 'armed'
                      ? sensorActive
                        ? `已开始 · 晃动或倾斜手机摇骰（也可划屏）`
                        : `已开始 · 晃动手机或划屏摇骰（${count} 颗）`
                      : `已锁定 · 请先点击「开始摇骰」（${count} 颗）`}
            </span>
          </div>

          {/* Right Controls: Blind Cover Toggle + Exit */}
          <div className="pointer-events-auto flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleToggleBlindCover}
              className={`px-3 py-1.5 rounded-full text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer border transition ${
                blindCovered
                  ? 'bg-amber-500/90 text-zinc-950 border-amber-300'
                  : 'bg-black/55 hover:bg-black/75 text-white border-white/15 backdrop-blur-md'
              }`}
            >
              {blindCovered ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              <span>{blindCovered ? '开盖' : '盖盖盲摇'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                playClick(600);
                onClose();
              }}
              className="w-8 h-8 rounded-full bg-black/55 hover:bg-black/75 backdrop-blur-md border border-white/15 flex items-center justify-center cursor-pointer"
              aria-label="退出手动摇骰"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Die Size Preset Switcher (小 / 中 / 大) */}
        <div className="pointer-events-auto flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1 px-1.5 py-1 rounded-full bg-black/55 backdrop-blur-md border border-white/15">
            <span className="text-[11px] text-white/70 pl-1.5 pr-1 font-medium">骰子尺寸</span>
            {([
              { id: 'sm', label: '小' },
              { id: 'md', label: '中' },
              { id: 'lg', label: '大' },
            ] as const).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => handleSelectSizePreset(opt.id)}
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold cursor-pointer transition ${
                  sizePreset === opt.id
                    ? 'bg-amber-400 text-zinc-950'
                    : 'text-white/80 hover:text-white hover:bg-white/10'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* iOS Motion Permission Banner (if not yet granted on entry) */}
        {sensorState === 'needs-permission' && (
          <div className="pointer-events-auto flex justify-center">
            <button
              type="button"
              onClick={handleEnableSensorClick}
              className="px-3.5 py-1.5 rounded-full bg-amber-500 text-zinc-950 text-xs font-bold inline-flex items-center gap-1.5 shadow-lg cursor-pointer"
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span>点击开启手机陀螺仪体感摇骰</span>
            </button>
          </div>
        )}

        {sensorState === 'denied' && (
          <div className="pointer-events-auto flex justify-center">
            <div className="px-3 py-1 rounded-full bg-black/60 border border-white/10 text-[11px] text-amber-200/90">
              未获得传感器权限，仍可使用划屏拨动或下方「摇一摇」物理掷骰
            </div>
          </div>
        )}
      </div>

      {/* Bottom Floating Action Dock */}
      <div className="absolute bottom-0 inset-x-0 pb-safe px-4 z-20 pointer-events-none">
        <div className="max-w-md mx-auto mb-3 pointer-events-auto">
          {/* Open View + Settled: Explicit Result Adoption Card */}
          {!blindCovered && phase === 'settled' && settledRolls.length > 0 ? (
            <div className="rounded-2xl bg-black/70 backdrop-blur-md border border-white/15 p-3.5 space-y-3 shadow-2xl">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 flex-wrap">
                  {settledRolls.map((v, i) => (
                    <span
                      key={i}
                      className="w-8 h-8 rounded-lg bg-[#f6f1e6] text-zinc-900 font-mono-num font-black text-sm flex items-center justify-center shadow-sm"
                      style={{ color: v === 1 || v === 4 ? '#b91c1c' : '#18181b' }}
                    >
                      {v}
                    </span>
                  ))}
                </div>
                <span className="px-2.5 py-1 rounded-full bg-amber-400/20 border border-amber-300/40 text-amber-200 text-xs font-mono-num font-bold shrink-0">
                  合计 {settledSum} 点
                </span>
              </div>

              <div className="grid grid-cols-12 gap-2">
                <button
                  type="button"
                  onClick={handleAdopt}
                  className="col-span-7 py-2.5 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 active:scale-[0.98] text-zinc-950 font-bold text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer transition"
                >
                  <Check className="w-4 h-4 stroke-[2.5]" />
                  <span>采纳并加入记录</span>
                </button>
                <button
                  type="button"
                  onClick={handleReroll}
                  className="col-span-5 py-2.5 px-3 rounded-xl bg-white/15 hover:bg-white/25 active:scale-[0.98] text-white font-bold text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer transition"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>再摇一次</span>
                </button>
              </div>
              <div className="text-center text-[11px] text-white/60">
                标记为「自选」无签名记录 · 已锁定，点「再摇一次」后可重新摇骰
              </div>
            </div>
          ) : blindCovered ? (
            /* Blind Cover Bottom Dock */
            phase === 'idle' ? (
              <div className="flex items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={handleStartRound}
                  className="flex-1 py-3 px-4 rounded-2xl bg-amber-400 hover:bg-amber-300 active:scale-[0.98] text-zinc-950 font-bold text-sm inline-flex items-center justify-center gap-2 shadow-lg cursor-pointer transition"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>开始摇骰</span>
                </button>

                <button
                  type="button"
                  onClick={handleOpenLidReveal}
                  className="py-3 px-4 rounded-2xl bg-black/60 hover:bg-black/75 active:scale-[0.98] backdrop-blur-md border border-white/15 text-amber-200 font-bold text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer transition"
                >
                  <Eye className="w-4 h-4" />
                  <span>开盖</span>
                </button>
              </div>
            ) : phase === 'settled' ? (
              <div className="flex items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={handleOpenLidReveal}
                  className="flex-1 py-3 px-4 rounded-2xl bg-amber-400 hover:bg-amber-300 active:scale-[0.98] text-zinc-950 font-bold text-sm inline-flex items-center justify-center gap-2 shadow-lg cursor-pointer transition"
                >
                  <Eye className="w-4 h-4" />
                  <span>开盖揭晓</span>
                </button>

                <button
                  type="button"
                  onClick={handleReroll}
                  className="py-3 px-4 rounded-2xl bg-white/15 hover:bg-white/25 active:scale-[0.98] backdrop-blur-md border border-white/15 text-white font-bold text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer transition"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>再摇一次</span>
                </button>
              </div>
            ) : (
              <div className="flex items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    playClick(740);
                    bridgeRef.current?.triggerShakeImpulse(1.12);
                  }}
                  className="flex-1 py-3 px-4 rounded-2xl bg-white/15 hover:bg-white/25 active:scale-[0.98] backdrop-blur-md border border-white/15 text-white font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer transition"
                >
                  <Sparkles className="w-4 h-4 text-amber-300" />
                  <span>用力摇盅</span>
                </button>

                <button
                  type="button"
                  onClick={handleOpenLidReveal}
                  className="flex-1 py-3 px-4 rounded-2xl bg-black/60 hover:bg-black/75 text-amber-200 border border-amber-300/40 backdrop-blur-md font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] transition"
                >
                  <Eye className="w-4 h-4" />
                  <span>开盖揭晓</span>
                </button>
              </div>
            )
          ) : phase === 'idle' ? (
            /* Open Transparent View Locked Initial Dock */
            <div className="flex items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={handleStartRound}
                className="flex-1 py-3 px-4 rounded-2xl bg-amber-400 hover:bg-amber-300 active:scale-[0.98] text-zinc-950 font-bold text-sm inline-flex items-center justify-center gap-2 shadow-lg cursor-pointer transition"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>开始摇骰</span>
              </button>

              <button
                type="button"
                onClick={handleToggleBlindCover}
                className="py-3 px-4 rounded-2xl bg-black/60 hover:bg-black/75 active:scale-[0.98] backdrop-blur-md border border-white/15 text-white font-bold text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer transition"
              >
                <EyeOff className="w-4 h-4 text-amber-300" />
                <span>盖盖盲摇</span>
              </button>
            </div>
          ) : (
            /* Open Transparent View Armed / Rolling Bottom Dock */
            <div className="flex items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  playClick(760);
                  bridgeRef.current?.triggerShakeImpulse(1.08);
                }}
                className="flex-1 py-3 px-4 rounded-2xl bg-amber-400 hover:bg-amber-300 active:scale-[0.98] text-zinc-950 font-bold text-sm inline-flex items-center justify-center gap-2 shadow-lg cursor-pointer transition"
              >
                <Hand className="w-4 h-4" />
                <span>用力摇一摇</span>
              </button>

              <button
                type="button"
                onClick={handleToggleBlindCover}
                className="py-3 px-4 rounded-2xl bg-black/60 hover:bg-black/75 active:scale-[0.98] backdrop-blur-md border border-white/15 text-white font-bold text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer transition"
              >
                <EyeOff className="w-4 h-4 text-amber-300" />
                <span>盖盖盲摇</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ManualDiceArena;
