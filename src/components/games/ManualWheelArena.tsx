import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Check, Hand, RotateCcw, Sparkles, X } from 'lucide-react';
import {
  buildWheelSlices,
  formatWeightPercent,
  type WheelOption,
  type WheelSlice,
} from '../../utils/randomSigned';
import {
  DEG2RAD,
  RAD2DEG,
  applyWheelDragDelta,
  buildDeterministicSpinVelocity,
  computePegAnglesDeg,
  computeReleaseAngularVelocity,
  createInitialWheelPhysicsState,
  isWheelSettled,
  readWheelSliceAtAngle,
  resolveWheelInitialAngleDeg,
  shortestSignedAngleDeltaRad,
  stepWheelPhysics,
  type PointerAngleSample,
  type WheelPhysicsState,
} from '../../utils/wheelPhysics';
import { playClick, playRevealChord, playWheelTick } from '../../utils/sound';

export type ManualWheelThemeId = 'aurora' | 'carnival' | 'neon' | 'macaron' | 'guofeng';

export interface ManualWheelThemePalette {
  id: ManualWheelThemeId;
  name: string;
  colors: readonly string[];
  textColor: string;
  fontFamily?: string;
}

export interface ManualWheelResult {
  option: WheelOption;
  optionIndex: number;
  probability: string;
  finalAngleDeg: number;
}

export interface ManualWheelArenaProps {
  options: readonly WheelOption[];
  theme: ManualWheelThemePalette;
  onAdopt: (result: ManualWheelResult) => void;
  onClose: () => void;
}

type ArenaPhase = 'idle' | 'dragging' | 'rolling' | 'settled';

interface ThemeVisualSpec {
  sceneBg: string;
  stageBackdrop: string;
  bezelColor: string;
  bezelMetalness: number;
  bezelRoughness: number;
  trimColor: string;
  pegColor: string;
  pegCapColor: string;
  hubOuter: string;
  hubInner: string;
  hubJewel: string;
  flapperColor: string;
  flapperTrim: string;
  bulbA: string;
  bulbB: string;
  keyColor: string;
  rimColor: string;
  ambientSky: string;
  ambientGround: string;
  emissiveAccent: string;
  accentHex: string;
}

const THEME_SPECS: Record<ManualWheelThemeId, ThemeVisualSpec> = {
  aurora: {
    sceneBg: '#060c1f',
    stageBackdrop: 'radial-gradient(circle at 50% 42%, #13214b 0%, #070d22 62%, #030611 100%)',
    bezelColor: '#1e3a8a',
    bezelMetalness: 0.72,
    bezelRoughness: 0.28,
    trimColor: '#93c5fd',
    pegColor: '#cbd5e1',
    pegCapColor: '#fef08a',
    hubOuter: '#0f172a',
    hubInner: '#1d4ed8',
    hubJewel: '#38bdf8',
    flapperColor: '#0ea5e9',
    flapperTrim: '#e0f2fe',
    bulbA: '#fef08a',
    bulbB: '#7dd3fc',
    keyColor: '#f8fafc',
    rimColor: '#38bdf8',
    ambientSky: '#dbeafe',
    ambientGround: '#0f172a',
    emissiveAccent: '#1d4ed8',
    accentHex: '#38bdf8',
  },
  carnival: {
    sceneBg: '#1c0609',
    stageBackdrop: 'radial-gradient(circle at 50% 42%, #481018 0%, #22070c 64%, #0f0305 100%)',
    bezelColor: '#6b3410',
    bezelMetalness: 0.35,
    bezelRoughness: 0.42,
    trimColor: '#f59e0b',
    pegColor: '#f59e0b',
    pegCapColor: '#fef08a',
    hubOuter: '#92400e',
    hubInner: '#b91c1c',
    hubJewel: '#fde047',
    flapperColor: '#dc2626',
    flapperTrim: '#fef08a',
    bulbA: '#fef08a',
    bulbB: '#fb923c',
    keyColor: '#fff7e6',
    rimColor: '#f59e0b',
    ambientSky: '#fef3c7',
    ambientGround: '#3b0f14',
    emissiveAccent: '#b45309',
    accentHex: '#fbbf24',
  },
  neon: {
    sceneBg: '#040710',
    stageBackdrop: 'radial-gradient(circle at 50% 42%, #0c1732 0%, #050814 66%, #020308 100%)',
    bezelColor: '#0f172a',
    bezelMetalness: 0.65,
    bezelRoughness: 0.25,
    trimColor: '#22d3ee',
    pegColor: '#38bdf8',
    pegCapColor: '#f472b6',
    hubOuter: '#090d16',
    hubInner: '#0e7490',
    hubJewel: '#ec4899',
    flapperColor: '#ec4899',
    flapperTrim: '#22d3ee',
    bulbA: '#22d3ee',
    bulbB: '#ec4899',
    keyColor: '#e0f2fe',
    rimColor: '#ec4899',
    ambientSky: '#a5f3fc',
    ambientGround: '#1e1b4b',
    emissiveAccent: '#0891b2',
    accentHex: '#22d3ee',
  },
  macaron: {
    sceneBg: '#2c1d28',
    stageBackdrop: 'radial-gradient(circle at 50% 42%, #fdf2f8 0%, #f5dce8 62%, #ebd0df 100%)',
    bezelColor: '#fff7f9',
    bezelMetalness: 0.08,
    bezelRoughness: 0.36,
    trimColor: '#f9a8d4',
    pegColor: '#fda4af',
    pegCapColor: '#fffbeb',
    hubOuter: '#ffffff',
    hubInner: '#fb7185',
    hubJewel: '#fff1f2',
    flapperColor: '#f43f5e',
    flapperTrim: '#ffffff',
    bulbA: '#fda4af',
    bulbB: '#fde68a',
    keyColor: '#ffffff',
    rimColor: '#f9a8d4',
    ambientSky: '#fff7ed',
    ambientGround: '#f5d0fe',
    emissiveAccent: '#f472b6',
    accentHex: '#fb7185',
  },
  guofeng: {
    sceneBg: '#120905',
    stageBackdrop: 'radial-gradient(circle at 50% 42%, #331c11 0%, #1a0e08 66%, #0d0603 100%)',
    bezelColor: '#3b1d12',
    bezelMetalness: 0.3,
    bezelRoughness: 0.45,
    trimColor: '#d99b43',
    pegColor: '#d99b43',
    pegCapColor: '#fef3c7',
    hubOuter: '#3b1d12',
    hubInner: '#14532d',
    hubJewel: '#fde68a',
    flapperColor: '#d99b43',
    flapperTrim: '#fef3c7',
    bulbA: '#d99b43',
    bulbB: '#15803d',
    keyColor: '#fef3c7',
    rimColor: '#d99b43',
    ambientSky: '#fde68a',
    ambientGround: '#271209',
    emissiveAccent: '#92400e',
    accentHex: '#eab308',
  },
};

function createWheelFaceTexture(
  slices: readonly WheelSlice[],
  theme: ManualWheelThemePalette
): THREE.CanvasTexture {
  const size = 1024;
  const cx = size / 2;
  const cy = size / 2;
  const outerR = size * 0.49;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, size, size);
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
  ctx.fillStyle = theme.id === 'neon' ? '#070b14' : '#18181b';
  ctx.fill();
  ctx.clip();

  const fontFamily = theme.fontFamily ?? 'system-ui, -apple-system, "PingFang SC", sans-serif';

  slices.forEach((slice, idx) => {
    const startRad = (slice.startDeg - 90) * DEG2RAD;
    const endRad = (slice.endDeg - 90) * DEG2RAD;
    const spanDeg = slice.endDeg - slice.startDeg;
    const accent = theme.colors[slice.optionIndex % theme.colors.length];

    const fill =
      theme.id === 'neon'
        ? idx % 2 === 0
          ? '#0d1424'
          : '#141f38'
        : accent;
    const stroke =
      theme.id === 'neon'
        ? accent
        : theme.id === 'guofeng'
          ? '#d99b43'
          : theme.id === 'macaron'
            ? '#ffffff'
            : 'rgba(255,255,255,0.48)';

    // Base sector fill
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, outerR, startRad, endRad, false);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();

    // Subtle radial depth shading on each slice for 3D richness
    if (theme.id !== 'neon') {
      const grad = ctx.createRadialGradient(cx, cy, outerR * 0.14, cx, cy, outerR);
      grad.addColorStop(0, 'rgba(0,0,0,0.22)');
      grad.addColorStop(0.55, 'rgba(255,255,255,0.08)');
      grad.addColorStop(1, 'rgba(0,0,0,0.18)');
      ctx.fillStyle = grad;
      ctx.fill();
    }

    // Sector divider line
    ctx.lineWidth = theme.id === 'macaron' ? 7 : 5;
    ctx.strokeStyle = stroke;
    ctx.stroke();

    // Neon outer glowing arc strip
    if (theme.id === 'neon') {
      const inset = 0.025;
      if (endRad - startRad > inset * 2) {
        ctx.beginPath();
        ctx.arc(cx, cy, outerR - 18, startRad + inset, endRad - inset, false);
        ctx.lineWidth = 14;
        ctx.lineCap = 'round';
        ctx.strokeStyle = accent;
        ctx.stroke();
      }
    }

    // Crisp label centered along the slice midline, facing outward just like WheelGame
    const midDeg = (slice.startDeg + slice.endDeg) * 0.5;
    const midRad = (midDeg - 90) * DEG2RAD;
    const labelR = outerR * 0.62;
    const lx = cx + Math.cos(midRad) * labelR;
    const ly = cy + Math.sin(midRad) * labelR;

    const maxChars = spanDeg < 28 ? 4 : spanDeg < 45 ? 5 : 7;
    const displayLabel =
      slice.label.length > maxChars ? `${slice.label.slice(0, maxChars - 1)}…` : slice.label;

    const maxArcPx = (labelR * (spanDeg * DEG2RAD)) * 0.82;
    const baseSize = spanDeg < 28 ? 28 : spanDeg < 42 ? 34 : 42;
    const fontSize = Math.max(22, Math.min(baseSize, maxArcPx / Math.max(2.1, displayLabel.length * 0.62)));

    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(midDeg * DEG2RAD);
    ctx.font = `800 ${fontSize}px ${fontFamily}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const labelColor = theme.id === 'neon' ? accent : theme.textColor;

    // Subtle legibility outline/shadow
    ctx.lineWidth = theme.id === 'macaron' ? 3 : 5;
    ctx.strokeStyle = theme.id === 'macaron' ? 'rgba(255,255,255,0.75)' : 'rgba(0,0,0,0.45)';
    ctx.lineJoin = 'round';
    ctx.strokeText(displayLabel, 0, 0);
    ctx.fillStyle = labelColor;
    ctx.fillText(displayLabel, 0, 0);
    ctx.restore();
  });

  // Theme decorative inner rings
  if (theme.id === 'aurora') {
    ctx.beginPath();
    ctx.arc(cx, cy, outerR * 0.82, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(254,240,138,0.36)';
    ctx.lineWidth = 4;
    ctx.setLineDash([12, 12]);
    ctx.stroke();
    ctx.setLineDash([]);
  } else if (theme.id === 'macaron') {
    ctx.beginPath();
    ctx.arc(cx, cy, outerR * 0.89, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.88)';
    ctx.lineWidth = 6;
    ctx.setLineDash([10, 14]);
    ctx.stroke();
    ctx.setLineDash([]);
  } else if (theme.id === 'guofeng') {
    ctx.beginPath();
    ctx.arc(cx, cy, outerR * 0.9, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(217,155,67,0.7)';
    ctx.lineWidth = 5;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, outerR * 0.42, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(217,155,67,0.58)';
    ctx.lineWidth = 4;
    ctx.setLineDash([14, 10]);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Glossy rim specular vignette
  if (theme.id !== 'neon') {
    const gloss = ctx.createRadialGradient(cx * 0.72, cy * 0.56, outerR * 0.08, cx, cy, outerR);
    gloss.addColorStop(0, 'rgba(255,255,255,0.22)');
    gloss.addColorStop(0.45, 'rgba(255,255,255,0)');
    gloss.addColorStop(1, 'rgba(0,0,0,0.26)');
    ctx.fillStyle = gloss;
    ctx.beginPath();
    ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createHubEmblemTexture(theme: ManualWheelThemePalette): THREE.CanvasTexture | null {
  if (theme.id !== 'guofeng') return null;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#14532d';
  ctx.fillRect(0, 0, size, size);
  ctx.beginPath();
  ctx.arc(128, 128, 112, 0, Math.PI * 2);
  ctx.strokeStyle = '#fde68a';
  ctx.lineWidth = 8;
  ctx.stroke();
  ctx.font = '900 132px Georgia, "Songti SC", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fef3c7';
  ctx.fillText('運', 128, 136);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

interface WheelBridge {
  triggerSpin: (level: 'gentle' | 'strong', direction?: 1 | -1) => void;
  resetToReady: () => void;
  getWheelCenterScreen: () => { x: number; y: number };
  beginDrag: () => void;
  dragDelta: (deltaRad: number, dtSec: number) => void;
  endDrag: (releaseVelRad: number) => void;
}

export const ManualWheelArena: React.FC<ManualWheelArenaProps> = ({
  options,
  theme,
  onAdopt,
  onClose,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const bridgeRef = useRef<WheelBridge | null>(null);
  const dragSamplesRef = useRef<PointerAngleSample[]>([]);
  const draggingRef = useRef(false);
  const activePointerIdRef = useRef<number | null>(null);
  const lastDragAngleRef = useRef<number | null>(null);
  const lastDragTimeRef = useRef(0);
  const spinCountRef = useRef(0);

  const slices = useMemo(() => buildWheelSlices(options), [options]);
  const pegAnglesDeg = useMemo(() => computePegAnglesDeg(slices), [slices]);
  const totalWeight = useMemo(() => options.reduce((acc, o) => acc + o.weight, 0), [options]);
  const spec = THEME_SPECS[theme.id];

  const [phase, setPhase] = useState<ArenaPhase>('idle');
  const [liveSpeedDeg, setLiveSpeedDeg] = useState(0);
  const [winner, setWinner] = useState<ManualWheelResult | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);

  const phaseRef = useRef<ArenaPhase>('idle');
  phaseRef.current = phase;

  // Lock page scroll & prevent accidental pull-to-refresh while fullscreen arena is open
  useEffect(() => {
    const prevBodyOverflow = document.body.style.overflow;
    const prevDocOverflow = document.documentElement.style.overflow;
    const prevOverscroll = document.body.style.overscrollBehavior;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
    document.body.style.overscrollBehavior = 'none';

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
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevDocOverflow;
      document.body.style.overscrollBehavior = prevOverscroll;
      window.removeEventListener('keydown', onKeyDown);
      wakeLock?.release().catch(() => {});
    };
  }, [onClose]);

  // Main Three.js 3D wheel scene + real-time angular rigid-body physics loop
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch (err) {
      setWebglError(err instanceof Error ? err.message : '当前设备暂不支持 WebGL 3D 渲染');
      return;
    }

    setWebglError(null);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = theme.id === 'macaron' ? 1.06 : 1.12;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    const FOV_DEG = 38;
    const camera = new THREE.PerspectiveCamera(FOV_DEG, 1, 0.5, 60);

    // Studio Lighting
    const hemiLight = new THREE.HemisphereLight(spec.ambientSky, spec.ambientGround, theme.id === 'macaron' ? 1.15 : 0.92);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(spec.keyColor, theme.id === 'macaron' ? 1.35 : 1.85);
    keyLight.position.set(3.2, 5.2, 11.5);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 26;
    keyLight.shadow.camera.left = -4.5;
    keyLight.shadow.camera.right = 4.5;
    keyLight.shadow.camera.top = 4.5;
    keyLight.shadow.camera.bottom = -4.5;
    keyLight.shadow.bias = -0.0006;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(spec.rimColor, theme.id === 'neon' ? 1.15 : 0.55);
    rimLight.position.set(-4.8, -3.5, 7.5);
    scene.add(rimLight);

    // --- 3D Wheel Geometry (deterministic initial angle = 0) ---
    const WHEEL_R = 2.55;
    const DISC_THICK = 0.34;
    const stageGroup = new THREE.Group();
    // Slight backward tilt so users perceive genuine 3D thickness, pegs & hub relief
    stageGroup.rotation.x = -0.17;
    scene.add(stageGroup);

    const disposables: { dispose: () => void }[] = [];
    const track = <T extends { dispose: () => void }>(item: T): T => {
      disposables.push(item);
      return item;
    };

    // Static cabinet backplate
    const backplateGeo = track(new THREE.CylinderGeometry(WHEEL_R + 0.36, WHEEL_R + 0.42, 0.24, 72));
    backplateGeo.rotateX(Math.PI / 2);
    const backplateMat = track(
      new THREE.MeshStandardMaterial({
        color: theme.id === 'macaron' ? '#f8dce7' : '#0f1218',
        roughness: 0.68,
        metalness: 0.24,
      })
    );
    const backplateMesh = new THREE.Mesh(backplateGeo, backplateMat);
    backplateMesh.position.z = -0.26;
    backplateMesh.receiveShadow = true;
    stageGroup.add(backplateMesh);

    // Static beveled outer bezel ring
    const bezelGeo = track(new THREE.TorusGeometry(WHEEL_R + 0.17, 0.15, 24, 96));
    const bezelMat = track(
      new THREE.MeshStandardMaterial({
        color: spec.bezelColor,
        roughness: spec.bezelRoughness,
        metalness: spec.bezelMetalness,
      })
    );
    const bezelMesh = new THREE.Mesh(bezelGeo, bezelMat);
    bezelMesh.position.z = 0.09;
    bezelMesh.castShadow = true;
    bezelMesh.receiveShadow = true;
    stageGroup.add(bezelMesh);

    const trimGeo = track(new THREE.TorusGeometry(WHEEL_R + 0.015, 0.036, 16, 96));
    const trimMat = track(
      new THREE.MeshStandardMaterial({
        color: spec.trimColor,
        roughness: 0.24,
        metalness: 0.78,
        emissive: theme.id === 'neon' ? new THREE.Color(spec.trimColor) : new THREE.Color('#000000'),
        emissiveIntensity: theme.id === 'neon' ? 0.65 : 0,
      })
    );
    const trimMesh = new THREE.Mesh(trimGeo, trimMat);
    trimMesh.position.z = 0.17;
    stageGroup.add(trimMesh);

    // Static decorative bulbs / studs around outer bezel
    const bulbCount = theme.id === 'guofeng' ? 8 : theme.id === 'aurora' ? 12 : 16;
    const bulbGeo = track(new THREE.SphereGeometry(theme.id === 'carnival' ? 0.072 : 0.056, 16, 12));
    const bulbMatA = track(
      new THREE.MeshStandardMaterial({
        color: spec.bulbA,
        emissive: new THREE.Color(spec.bulbA),
        emissiveIntensity: theme.id === 'carnival' || theme.id === 'neon' ? 0.75 : 0.22,
        roughness: 0.2,
        metalness: 0.35,
      })
    );
    const bulbMatB = track(
      new THREE.MeshStandardMaterial({
        color: spec.bulbB,
        emissive: new THREE.Color(spec.bulbB),
        emissiveIntensity: theme.id === 'carnival' || theme.id === 'neon' ? 0.6 : 0.18,
        roughness: 0.2,
        metalness: 0.35,
      })
    );
    for (let i = 0; i < bulbCount; i++) {
      const deg = (i * 360) / bulbCount;
      const rad = deg * DEG2RAD;
      const bulb = new THREE.Mesh(bulbGeo, i % 2 === 0 ? bulbMatA : bulbMatB);
      bulb.position.set((WHEEL_R + 0.17) * Math.sin(rad), (WHEEL_R + 0.17) * Math.cos(rad), 0.23);
      stageGroup.add(bulb);
    }

    // Rotating wheel disc group
    const rotatingWheelGroup = new THREE.Group();
    stageGroup.add(rotatingWheelGroup);

    const sideGeo = track(new THREE.CylinderGeometry(WHEEL_R, WHEEL_R * 0.99, DISC_THICK, 96));
    sideGeo.rotateX(Math.PI / 2);
    const sideMat = track(
      new THREE.MeshStandardMaterial({
        color: spec.bezelColor,
        roughness: 0.44,
        metalness: 0.42,
      })
    );
    const sideMesh = new THREE.Mesh(sideGeo, sideMat);
    sideMesh.castShadow = true;
    sideMesh.receiveShadow = true;
    rotatingWheelGroup.add(sideMesh);

    const faceTex = track(createWheelFaceTexture(slices, theme));
    const faceGeo = track(new THREE.CircleGeometry(WHEEL_R - 0.005, 96));
    const faceMat = track(
      new THREE.MeshStandardMaterial({
        map: faceTex,
        roughness: theme.id === 'macaron' ? 0.42 : 0.28,
        metalness: theme.id === 'neon' ? 0.18 : 0.06,
      })
    );
    const faceMesh = new THREE.Mesh(faceGeo, faceMat);
    faceMesh.position.z = DISC_THICK / 2 + 0.004;
    faceMesh.receiveShadow = true;
    rotatingWheelGroup.add(faceMesh);

    // Real 3D outer boundary pegs (synced 1:1 with pegAnglesDeg!)
    const pegStemGeo = track(new THREE.CylinderGeometry(0.048, 0.056, 0.2, 16));
    pegStemGeo.rotateX(Math.PI / 2);
    const pegCapGeo = track(new THREE.SphereGeometry(0.056, 16, 12));
    const pegStemMat = track(
      new THREE.MeshStandardMaterial({
        color: spec.pegColor,
        roughness: 0.22,
        metalness: 0.85,
      })
    );
    const pegCapMat = track(
      new THREE.MeshStandardMaterial({
        color: spec.pegCapColor,
        roughness: 0.18,
        metalness: 0.65,
        emissive: theme.id === 'neon' ? new THREE.Color(spec.pegCapColor) : new THREE.Color('#000000'),
        emissiveIntensity: theme.id === 'neon' ? 0.55 : 0,
      })
    );

    const pegRingR = WHEEL_R - 0.085;
    for (const deg of pegAnglesDeg) {
      const rad = deg * DEG2RAD;
      const px = pegRingR * Math.sin(rad);
      const py = pegRingR * Math.cos(rad);
      const stem = new THREE.Mesh(pegStemGeo, pegStemMat);
      stem.position.set(px, py, DISC_THICK / 2 + 0.1);
      stem.castShadow = true;
      rotatingWheelGroup.add(stem);

      const cap = new THREE.Mesh(pegCapGeo, pegCapMat);
      cap.position.set(px, py, DISC_THICK / 2 + 0.2);
      rotatingWheelGroup.add(cap);
    }

    // Raised 3D Center Hub
    const hubOuterGeo = track(new THREE.CylinderGeometry(0.45, 0.51, 0.16, 48));
    hubOuterGeo.rotateX(Math.PI / 2);
    const hubOuterMat = track(
      new THREE.MeshStandardMaterial({
        color: spec.hubOuter,
        roughness: 0.28,
        metalness: 0.72,
      })
    );
    const hubOuter = new THREE.Mesh(hubOuterGeo, hubOuterMat);
    hubOuter.position.z = DISC_THICK / 2 + 0.08;
    hubOuter.castShadow = true;
    rotatingWheelGroup.add(hubOuter);

    const hubRingGeo = track(new THREE.TorusGeometry(0.44, 0.032, 14, 48));
    const hubRing = new THREE.Mesh(hubRingGeo, trimMat);
    hubRing.position.z = DISC_THICK / 2 + 0.16;
    rotatingWheelGroup.add(hubRing);

    const hubEmblemTex = createHubEmblemTexture(theme);
    if (hubEmblemTex) track(hubEmblemTex);
    const hubCapGeo = track(new THREE.CylinderGeometry(0.36, 0.39, 0.09, 48));
    hubCapGeo.rotateX(Math.PI / 2);
    const hubCapMat = track(
      new THREE.MeshStandardMaterial({
        color: hubEmblemTex ? '#ffffff' : spec.hubInner,
        map: hubEmblemTex ?? undefined,
        roughness: 0.28,
        metalness: 0.35,
      })
    );
    const hubCap = new THREE.Mesh(hubCapGeo, hubCapMat);
    hubCap.position.z = DISC_THICK / 2 + 0.18;
    rotatingWheelGroup.add(hubCap);

    if (!hubEmblemTex) {
      const jewelGeo = track(new THREE.SphereGeometry(0.14, 24, 16));
      jewelGeo.scale(1, 1, 0.62);
      const jewelMat = track(
        new THREE.MeshStandardMaterial({
          color: spec.hubJewel,
          emissive: new THREE.Color(spec.hubJewel),
          emissiveIntensity: theme.id === 'neon' ? 0.55 : 0.15,
          roughness: 0.14,
          metalness: 0.45,
        })
      );
      const jewel = new THREE.Mesh(jewelGeo, jewelMat);
      jewel.position.z = DISC_THICK / 2 + 0.25;
      rotatingWheelGroup.add(jewel);
    }

    // 12 o'clock Static Bracket + Elastic Hinged Flapper Pointer
    const flapperMountGroup = new THREE.Group();
    flapperMountGroup.position.set(0, WHEEL_R + 0.29, DISC_THICK / 2 + 0.17);
    stageGroup.add(flapperMountGroup);

    const bracketGeo = track(new THREE.CylinderGeometry(0.18, 0.21, 0.2, 24));
    bracketGeo.rotateX(Math.PI / 2);
    const bracketMesh = new THREE.Mesh(bracketGeo, trimMat);
    bracketMesh.castShadow = true;
    flapperMountGroup.add(bracketMesh);

    const flapperPivotGroup = new THREE.Group();
    flapperPivotGroup.position.z = 0.06;
    flapperMountGroup.add(flapperPivotGroup);

    const bladeShape = new THREE.Shape();
    bladeShape.moveTo(0, 0.12);
    bladeShape.quadraticCurveTo(0.17, 0.1, 0.14, -0.06);
    bladeShape.lineTo(0, -0.56);
    bladeShape.lineTo(-0.14, -0.06);
    bladeShape.quadraticCurveTo(-0.17, 0.1, 0, 0.12);

    const bladeGeo = track(
      new THREE.ExtrudeGeometry(bladeShape, {
        depth: 0.08,
        bevelEnabled: true,
        bevelSegments: 3,
        steps: 1,
        bevelSize: 0.02,
        bevelThickness: 0.02,
      })
    );
    bladeGeo.translate(0, 0, -0.04);

    const bladeMat = track(
      new THREE.MeshStandardMaterial({
        color: spec.flapperColor,
        roughness: 0.26,
        metalness: 0.42,
        emissive: theme.id === 'neon' ? new THREE.Color(spec.flapperColor) : new THREE.Color('#000000'),
        emissiveIntensity: theme.id === 'neon' ? 0.5 : 0,
      })
    );
    const bladeMesh = new THREE.Mesh(bladeGeo, bladeMat);
    bladeMesh.castShadow = true;
    flapperPivotGroup.add(bladeMesh);

    const pinGeo = track(new THREE.CylinderGeometry(0.068, 0.068, 0.16, 20));
    pinGeo.rotateX(Math.PI / 2);
    const pinMat = track(
      new THREE.MeshStandardMaterial({
        color: spec.flapperTrim,
        roughness: 0.18,
        metalness: 0.88,
      })
    );
    const pinMesh = new THREE.Mesh(pinGeo, pinMat);
    pinMesh.position.z = 0.04;
    flapperPivotGroup.add(pinMesh);

    // Responsive camera framing for portrait mobile & widescreen desktop
    const syncViewport = (w: number, h: number) => {
      const aspect = Math.max(0.35, w / Math.max(1, h));
      camera.aspect = aspect;
      const tanHalf = Math.tan((FOV_DEG * DEG2RAD) / 2);
      const isPortrait = aspect < 0.85;
      const camZForH = 3.25 / (tanHalf * (isPortrait ? 0.72 : 0.76));
      const camZForW = 3.05 / (tanHalf * aspect * 0.9);
      const camZ = Math.min(26, Math.max(8.8, Math.max(camZForH, camZForW)));

      const yOffset = isPortrait ? -0.18 : -0.06;
      camera.position.set(0, yOffset - 0.35, camZ);
      camera.lookAt(0, yOffset + 0.04, 0);
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };

    const initW = container.clientWidth || window.innerWidth;
    const initH = container.clientHeight || window.innerHeight;
    syncViewport(initW, initH);

    // --- Physics State (deterministic initial angle = 0) ---
    let phys: WheelPhysicsState = createInitialWheelPhysicsState(resolveWheelInitialAngleDeg());
    let hasSpun = false;
    let settledAccumMs = 0;
    let lastTickAudioMs = 0;
    let lastVibrateMs = 0;
    let lastHudUpdateMs = 0;

    const emitPegFeedback = (count: number, absVel: number) => {
      if (count <= 0) return;
      const nowMs = performance.now();
      const minGap = absVel > 10 ? 48 : 34;
      if (nowMs - lastTickAudioMs >= minGap) {
        lastTickAudioMs = nowMs;
        playWheelTick();
      }
      if (
        absVel < 12 &&
        nowMs - lastVibrateMs >= 75 &&
        typeof navigator !== 'undefined' &&
        typeof navigator.vibrate === 'function'
      ) {
        lastVibrateMs = nowMs;
        navigator.vibrate(4);
      }
    };

    const setPhaseSafe = (next: ArenaPhase) => {
      if (phaseRef.current !== next) {
        phaseRef.current = next;
        setPhase(next);
      }
    };

    bridgeRef.current = {
      triggerSpin: (level, direction = 1) => {
        spinCountRef.current += 1;
        const vel = buildDeterministicSpinVelocity(
          phys.angleRad * RAD2DEG,
          spinCountRef.current,
          level,
          direction
        );
        phys = { ...phys, angularVelRad: vel };
        hasSpun = true;
        settledAccumMs = 0;
        setWinner(null);
        setPhaseSafe('rolling');
      },
      resetToReady: () => {
        phys = {
          ...phys,
          angularVelRad: 0,
          flapperAngleRad: 0,
          flapperVelRad: 0,
          crossedPegs: 0,
        };
        hasSpun = false;
        settledAccumMs = 0;
        setWinner(null);
        setLiveSpeedDeg(0);
        setPhaseSafe('idle');
      },
      getWheelCenterScreen: () => {
        const rect = renderer.domElement.getBoundingClientRect();
        const center = new THREE.Vector3(0, 0, 0.16).project(camera);
        return {
          x: rect.left + (center.x * 0.5 + 0.5) * rect.width,
          y: rect.top + (-center.y * 0.5 + 0.5) * rect.height,
        };
      },
      beginDrag: () => {
        // Grabbing a spinning wheel catches/brakes it immediately just like a real wheel
        phys = { ...phys, angularVelRad: 0 };
        settledAccumMs = 0;
        setWinner(null);
        setPhaseSafe('dragging');
      },
      dragDelta: (deltaRad, dtSec) => {
        phys = applyWheelDragDelta(phys, deltaRad, dtSec, pegAnglesDeg);
        hasSpun = true;
        settledAccumMs = 0;
        if (phys.crossedPegs > 0) {
          emitPegFeedback(phys.crossedPegs, Math.abs(phys.angularVelRad));
        }
      },
      endDrag: (releaseVelRad) => {
        phys = { ...phys, angularVelRad: releaseVelRad };
        settledAccumMs = 0;
        if (Math.abs(releaseVelRad) > 0.25) {
          hasSpun = true;
          setPhaseSafe('rolling');
        } else if (hasSpun) {
          setPhaseSafe('rolling');
        } else {
          setPhaseSafe('idle');
        }
      },
    };

    const onResize = () => {
      if (!mountRef.current) return;
      syncViewport(
        mountRef.current.clientWidth || window.innerWidth,
        mountRef.current.clientHeight || window.innerHeight
      );
    };
    window.addEventListener('resize', onResize);

    // Fixed-substep render & physics loop
    let rafId = 0;
    let lastFrameMs = performance.now();

    const animate = (nowMs: number) => {
      const dtMs = Math.min(50, Math.max(1, nowMs - lastFrameMs));
      lastFrameMs = nowMs;

      const shouldSimulate =
        hasSpun ||
        draggingRef.current ||
        Math.abs(phys.angularVelRad) > 0 ||
        Math.abs(phys.flapperAngleRad) > 0;
      if (shouldSimulate) {
        const subSteps = 2;
        const subDtSec = dtMs / 1000 / subSteps;
        for (let s = 0; s < subSteps; s++) {
          phys = stepWheelPhysics(phys, subDtSec, pegAnglesDeg, draggingRef.current);
          if (phys.crossedPegs > 0) {
            emitPegFeedback(phys.crossedPegs, Math.abs(phys.angularVelRad));
          }
        }
      }

      // Sync Three.js transforms (clockwise angle -> negative rotation.z)
      rotatingWheelGroup.rotation.z = -phys.angleRad;
      flapperPivotGroup.rotation.z = -phys.flapperAngleRad;

      // Subtle rim shimmer while spinning on carnival theme
      if (theme.id === 'carnival') {
        const spinningFast = Math.abs(phys.angularVelRad) > 0.4;
        const pulse = spinningFast ? 0.55 + Math.sin(nowMs * 0.018) * 0.4 : 0.45;
        bulbMatA.emissiveIntensity = pulse;
        bulbMatB.emissiveIntensity = spinningFast ? 0.95 - pulse * 0.4 : 0.35;
      }

      if (nowMs - lastHudUpdateMs >= 80) {
        lastHudUpdateMs = nowMs;
        setLiveSpeedDeg(Math.round(Math.abs(phys.angularVelRad) * RAD2DEG));
      }

      if (hasSpun && !draggingRef.current && phaseRef.current === 'rolling') {
        if (isWheelSettled(phys)) {
          settledAccumMs += dtMs;
          if (settledAccumMs >= 180) {
            const finalAngleDeg = phys.angleRad * RAD2DEG;
            const reading = readWheelSliceAtAngle(slices, finalAngleDeg);
            if (reading) {
              const winOpt = options[reading.slice.optionIndex] ?? options[0];
              const probability = formatWeightPercent(winOpt.weight, totalWeight);
              setWinner({
                option: winOpt,
                optionIndex: reading.slice.optionIndex,
                probability,
                finalAngleDeg,
              });
              setLiveSpeedDeg(0);
              setPhaseSafe('settled');
              playRevealChord();
            }
          }
        } else {
          settledAccumMs = 0;
        }
      }

      renderer.render(scene, camera);
      rafId = window.requestAnimationFrame(animate);
    };

    rafId = window.requestAnimationFrame(animate);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      bridgeRef.current = null;
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [options, pegAnglesDeg, slices, spec, theme, totalWeight]);

  // Direct finger / mouse circular drag & tangential flick release
  const getPointerAngle = (clientX: number, clientY: number): number | null => {
    const center = bridgeRef.current?.getWheelCenterScreen();
    if (!center) return null;
    const dx = clientX - center.x;
    const dy = clientY - center.y;
    // Too close to the exact axle center -> angle is noisy
    if (Math.hypot(dx, dy) < 16) return null;
    return Math.atan2(dy, dx);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    if (draggingRef.current && activePointerIdRef.current !== e.pointerId) return;
    const angle = getPointerAngle(e.clientX, e.clientY);
    if (angle === null) return;

    e.currentTarget.setPointerCapture?.(e.pointerId);
    const now = performance.now();
    draggingRef.current = true;
    activePointerIdRef.current = e.pointerId;
    lastDragAngleRef.current = angle;
    lastDragTimeRef.current = now;
    dragSamplesRef.current = [{ angleRad: angle, timeMs: now }];
    bridgeRef.current?.beginDrag();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current || activePointerIdRef.current !== e.pointerId) return;
    const angle = getPointerAngle(e.clientX, e.clientY);
    if (angle === null) return;

    const now = performance.now();
    if (lastDragAngleRef.current !== null) {
      const deltaRad = shortestSignedAngleDeltaRad(lastDragAngleRef.current, angle);
      const dtSec = Math.max(0.004, (now - lastDragTimeRef.current) / 1000);
      bridgeRef.current?.dragDelta(deltaRad, dtSec);
    }

    lastDragAngleRef.current = angle;
    lastDragTimeRef.current = now;
    dragSamplesRef.current.push({ angleRad: angle, timeMs: now });
    // Keep only recent samples for velocity estimation
    if (dragSamplesRef.current.length > 16) {
      dragSamplesRef.current.shift();
    }
  };

  const finishDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current || activePointerIdRef.current !== e.pointerId) return;
    draggingRef.current = false;
    activePointerIdRef.current = null;
    e.currentTarget.releasePointerCapture?.(e.pointerId);
    const vel = computeReleaseAngularVelocity(dragSamplesRef.current, performance.now());
    dragSamplesRef.current = [];
    lastDragAngleRef.current = null;
    bridgeRef.current?.endDrag(vel);
  };

  const handleAdopt = () => {
    if (!winner) return;
    playRevealChord();
    onAdopt(winner);
  };

  const isLightBackdrop = theme.id === 'macaron';

  if (webglError) {
    return (
      <div
        className="fixed inset-0 z-50 text-white flex flex-col items-center justify-center px-6 text-center gap-4"
        style={{ background: spec.sceneBg }}
      >
        <div className="text-base font-bold text-amber-200">3D 物理转盘初始化失败</div>
        <p className="text-xs text-white/75 w-full max-w-xs min-w-0 break-words [overflow-wrap:anywhere] leading-relaxed">
          {webglError}
        </p>
        <button
          type="button"
          onClick={() => {
            playClick(600);
            onClose();
          }}
          className="px-5 py-2.5 rounded-xl bg-amber-400 text-zinc-950 font-bold text-sm cursor-pointer"
        >
          返回转盘
        </button>
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 select-none overflow-hidden"
      style={{
        background: spec.stageBackdrop,
        touchAction: 'none',
        overscrollBehavior: 'none',
        color: isLightBackdrop ? '#47303b' : '#f8fafc',
      }}
    >
      {/* Fullscreen Three.js 3D Physics Wheel Canvas */}
      <div
        ref={mountRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishDrag}
        onPointerCancel={finishDrag}
        className="absolute inset-0 w-full h-full cursor-grab active:cursor-grabbing"
        style={{ touchAction: 'none' }}
      />

      {/* Top Floating HUD */}
      <div className="absolute top-0 inset-x-0 pt-safe px-3.5 sm:px-5 z-20 pointer-events-none">
        <div className="mt-3 flex items-center justify-between gap-2">
          <div
            className="pointer-events-auto px-3 py-1.5 rounded-full backdrop-blur-md text-xs font-semibold flex items-center gap-2 border max-w-[78%] sm:max-w-none"
            style={{
              background: isLightBackdrop ? 'rgba(255,255,255,0.78)' : 'rgba(0,0,0,0.52)',
              borderColor: isLightBackdrop ? 'rgba(244,114,182,0.35)' : 'rgba(255,255,255,0.16)',
            }}
          >
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${phase === 'rolling' ? 'animate-ping' : 'animate-pulse'}`}
              style={{
                backgroundColor:
                  phase === 'settled'
                    ? '#10b981'
                    : phase === 'rolling' || phase === 'dragging'
                      ? spec.accentHex
                      : '#38bdf8',
              }}
            />
            <span className="truncate">
              {phase === 'settled' && winner
                ? `已停稳：${winner.option.label}（权重 ${winner.probability}）`
                : phase === 'dragging'
                  ? '松手按切向速度甩出 · 可顺/逆时针拨转'
                  : phase === 'rolling'
                    ? `惯性减速中 · ${liveSpeedDeg}°/s · 按住可刹车重拨`
                    : `3D 物理手动转盘 · ${theme.name}（${options.length} 项）`}
            </span>
          </div>

          <button
            type="button"
            onClick={() => {
              playClick(600);
              onClose();
            }}
            className="pointer-events-auto w-8 h-8 rounded-full backdrop-blur-md border flex items-center justify-center cursor-pointer shrink-0 transition hover:scale-105"
            style={{
              background: isLightBackdrop ? 'rgba(255,255,255,0.82)' : 'rgba(0,0,0,0.55)',
              borderColor: isLightBackdrop ? 'rgba(244,114,182,0.38)' : 'rgba(255,255,255,0.18)',
            }}
            aria-label="退出手动转盘"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Bottom Floating Dock */}
      <div className="absolute bottom-0 inset-x-0 pb-safe px-4 z-20 pointer-events-none">
        <div className="max-w-md mx-auto mb-3 pointer-events-auto">
          {phase === 'settled' && winner ? (
            <div
              className="rounded-2xl backdrop-blur-md border p-4 space-y-3 shadow-2xl"
              style={{
                background: isLightBackdrop ? 'rgba(255,255,255,0.9)' : 'rgba(9,12,20,0.78)',
                borderColor: isLightBackdrop ? 'rgba(244,114,182,0.45)' : 'rgba(255,255,255,0.18)',
              }}
            >
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div
                    className="text-[11px] font-medium"
                    style={{ opacity: 0.72 }}
                  >
                    指针落点结果（无签名自选）
                  </div>
                  <div className="text-xl font-black truncate mt-0.5">{winner.option.label}</div>
                </div>
                <span
                  className="px-2.5 py-1 rounded-full text-xs font-mono-num font-bold shrink-0 border"
                  style={{
                    background: isLightBackdrop ? 'rgba(251,113,133,0.14)' : 'rgba(251,191,36,0.16)',
                    borderColor: isLightBackdrop ? 'rgba(251,113,133,0.38)' : 'rgba(251,191,36,0.4)',
                    color: isLightBackdrop ? '#be123c' : '#fde68a',
                  }}
                >
                  权重 {winner.probability}
                </span>
              </div>

              <div className="grid grid-cols-12 gap-2">
                <button
                  type="button"
                  onClick={handleAdopt}
                  className="col-span-7 py-2.5 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 active:scale-[0.98] text-zinc-950 font-bold text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer transition"
                >
                  <Check className="w-4 h-4 stroke-[2.5]" />
                  <span>确认记录</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playClick(740);
                    bridgeRef.current?.triggerSpin('strong', 1);
                  }}
                  className="col-span-5 py-2.5 px-3 rounded-xl font-bold text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer active:scale-[0.98] transition"
                  style={{
                    background: isLightBackdrop ? 'rgba(71,48,59,0.1)' : 'rgba(255,255,255,0.14)',
                    color: isLightBackdrop ? '#47303b' : '#ffffff',
                  }}
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>再转一次</span>
                </button>
              </div>
              <div className="text-center text-[11px]" style={{ opacity: 0.65 }}>
                标记为「自选」无签名记录 · 也可直接划动转盘继续拨转
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    playClick(720);
                    bridgeRef.current?.triggerSpin('gentle', 1);
                  }}
                  className="py-2.5 px-3 rounded-2xl backdrop-blur-md border font-bold text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer active:scale-[0.98] transition"
                  style={{
                    background: isLightBackdrop ? 'rgba(255,255,255,0.82)' : 'rgba(0,0,0,0.52)',
                    borderColor: isLightBackdrop ? 'rgba(244,114,182,0.38)' : 'rgba(255,255,255,0.18)',
                  }}
                >
                  <Hand className="w-4 h-4" style={{ color: spec.accentHex }} />
                  <span>轻轻一拨</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    playClick(820);
                    bridgeRef.current?.triggerSpin('strong', -1);
                  }}
                  className="py-2.5 px-3 rounded-2xl font-bold text-sm inline-flex items-center justify-center gap-1.5 shadow-lg cursor-pointer active:scale-[0.98] transition text-zinc-950"
                  style={{ background: spec.accentHex }}
                >
                  <Sparkles className="w-4 h-4" />
                  <span>逆时针猛甩</span>
                </button>
              </div>

              <div
                className="text-center text-[11px] font-medium px-2"
                style={{ opacity: isLightBackdrop ? 0.78 : 0.68 }}
              >
                用手指/鼠标直接在转盘上拖拽拨转 · 纯 3D 物理惯性出结果，不调用接口
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ManualWheelArena;
