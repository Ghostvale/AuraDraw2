import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { useTheme } from '../../theme/ThemeContext';
import {
  buildDeterministicJiaobeiSpawn,
  computeSignedHoverPose,
  computeSignedTossPose,
  type JiaobeiFace,
} from '../../utils/jiaobeiPhysics';
import {
  createAltarTabletopTexture,
  createContactShadowTexture,
  createJiaobeiAssetBundle,
} from '../../utils/jiaobeiGeometry';

export type JiaobeiStageMode = 'idle' | 'hovering' | 'tossing' | 'settled';

export interface JiaobeiStage3DProps {
  mode: JiaobeiStageMode;
  targetFaces: [JiaobeiFace, JiaobeiFace];
  tossSeed: number;
  skipSignal: number;
  isActive: boolean;
  onTossComplete?: () => void;
  onClack?: (intensity: number, pitchOffset: number) => void;
}

const TOSS_DURATION_MS = 1150;

/** WebGL 不可用时的静态降级显示（保障无 WebGL 环境零崩溃） */
const FallbackCrescentPair: React.FC<{ faces: [JiaobeiFace, JiaobeiFace]; mode: JiaobeiStageMode }> = ({
  faces,
  mode,
}) => (
  <div className="w-full h-full flex flex-col items-center justify-center gap-3 px-4">
    <div className="flex items-center justify-center gap-5 sm:gap-8">
      {faces.map((face, idx) => {
        const isFlat = face === 'flat';
        return (
          <div key={idx} className="flex flex-col items-center gap-1.5">
            <svg
              width="98"
              height="52"
              viewBox="0 0 100 54"
              className={mode === 'hovering' ? 'animate-pulse' : ''}
              aria-hidden="true"
            >
              <path
                d="M 8 42 C 26 26, 74 26, 92 42 C 80 8, 20 8, 8 42 Z"
                fill={isFlat ? '#e8caa0' : '#9c1a12'}
                stroke={isFlat ? '#9a6e38' : '#4a0906'}
                strokeWidth="2.5"
              />
            </svg>
            <span className="text-[11px] font-semibold text-amber-100/85">
              {idx === 0 ? '左' : '右'} · {isFlat ? '平面（阳）' : '凸面（阴）'}
            </span>
          </div>
        );
      })}
    </div>
    <span className="text-[11px] text-amber-200/70">当前环境未启用 WebGL，已切换静态木筊展示</span>
  </div>
);

export const JiaobeiStage3D: React.FC<JiaobeiStage3DProps> = ({
  mode,
  targetFaces,
  tossSeed,
  skipSignal,
  isActive,
  onTossComplete,
  onClack,
}) => {
  const { mode: themeMode } = useTheme();
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);

  // 所有可变驱动状态存入 Ref，避免重建 WebGL 上下文
  const stageModeRef = useRef<JiaobeiStageMode>(mode);
  const targetFacesRef = useRef<[JiaobeiFace, JiaobeiFace]>(targetFaces);
  const tossSeedRef = useRef(tossSeed);
  const isActiveRef = useRef(isActive);
  const onTossCompleteRef = useRef(onTossComplete);
  const onClackRef = useRef(onClack);

  const animStartRef = useRef<number>(0);
  const clackFlagsRef = useRef<[boolean, boolean, boolean]>([false, false, false]);
  const completedRef = useRef<boolean>(false);
  const lastSkipRef = useRef<number>(skipSignal);

  const themeSyncRef = useRef<((m: 'light' | 'dark') => void) | null>(null);
  const wakeLoopRef = useRef<(() => void) | null>(null);

  stageModeRef.current = mode;
  targetFacesRef.current = targetFaces;
  tossSeedRef.current = tossSeed;
  isActiveRef.current = isActive;
  onTossCompleteRef.current = onTossComplete;
  onClackRef.current = onClack;

  // 切换模式时重置动画时钟与叩击声标记
  useEffect(() => {
    animStartRef.current = performance.now();
    if (mode === 'tossing') {
      clackFlagsRef.current = [false, false, false];
      completedRef.current = false;
    }
    wakeLoopRef.current?.();
  }, [mode, tossSeed]);

  // 立即落定跳过信号
  useEffect(() => {
    if (skipSignal === lastSkipRef.current) return;
    lastSkipRef.current = skipSignal;
    if (stageModeRef.current === 'tossing' && !completedRef.current) {
      completedRef.current = true;
      clackFlagsRef.current = [true, true, true];
      onClackRef.current?.(0.55, 0.2);
      onTossCompleteRef.current?.();
    }
    wakeLoopRef.current?.();
  }, [skipSignal]);

  // 响应明暗主题切换（仅更新贴图与灯光色温，不重建 WebGLRenderer）
  useEffect(() => {
    themeSyncRef.current?.(themeMode);
  }, [themeMode]);

  // 页面切回可见时唤醒渲染循环
  useEffect(() => {
    if (isActive) {
      wakeLoopRef.current?.();
    }
  }, [isActive]);

  // 主 Three.js 场景（挂载期建立一次）
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    } catch {
      setWebglFailed(true);
      return;
    }
    setWebglFailed(false);

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(themeMode === 'dark' ? '#190c08' : '#2b150e');

    const camera = new THREE.PerspectiveCamera(34, 1, 0.5, 40);
    camera.position.set(0, -1.75, 5.9);
    camera.lookAt(0, 0.08, 0.05);

    // 温暖庙堂三点布光：主光投影 + 暖冷半球光 + 复古金轮廓光
    const hemiLight = new THREE.HemisphereLight('#ffeed8', '#2b140d', themeMode === 'dark' ? 0.85 : 1.02);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight('#fff4e0', themeMode === 'dark' ? 1.95 : 2.18);
    keyLight.position.set(2.4, -2.6, 7.6);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 18;
    keyLight.shadow.camera.left = -4.5;
    keyLight.shadow.camera.right = 4.5;
    keyLight.shadow.camera.top = 4.5;
    keyLight.shadow.camera.bottom = -4.5;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#fcd38d', themeMode === 'dark' ? 0.65 : 0.52);
    rimLight.position.set(-4.2, 3.8, 3.6);
    scene.add(rimLight);

    // 花梨木 / 檀木供案桌面
    let activeTableTex = createAltarTabletopTexture(themeMode);
    const altarMat = new THREE.MeshStandardMaterial({
      map: activeTableTex,
      roughness: 0.78,
      metalness: 0.04,
    });
    const altarGeo = new THREE.PlaneGeometry(8.6, 6.2);
    const altarMesh = new THREE.Mesh(altarGeo, altarMat);
    altarMesh.receiveShadow = true;
    scene.add(altarMesh);

    // 桌面内侧复古铜金压边木框装饰
    const frameGeo = new THREE.BoxGeometry(1, 1, 1);
    const woodTrimMat = new THREE.MeshStandardMaterial({
      color: '#31170e',
      roughness: 0.68,
      metalness: 0.08,
    });
    const goldTrimMat = new THREE.MeshStandardMaterial({
      color: '#d4a13c',
      roughness: 0.36,
      metalness: 0.72,
    });
    const addBorderBar = (w: number, h: number, x: number, y: number, z: number, mat: THREE.Material) => {
      const m = new THREE.Mesh(frameGeo, mat);
      m.scale.set(w, h, z);
      m.position.set(x, y, z * 0.5);
      m.receiveShadow = true;
      scene.add(m);
    };
    addBorderBar(8.6, 0.14, 0, 2.25, 0.09, woodTrimMat);
    addBorderBar(8.6, 0.03, 0, 2.18, 0.10, goldTrimMat);

    // 双月牙木质筊杯（复用共享写实几何与程序化 PBR 材质）
    const bundle = createJiaobeiAssetBundle();
    const shadowTex = createContactShadowTexture();
    const shadowGeo = new THREE.PlaneGeometry(1.9, 1.0);
    const shadowMats = [
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: 0.55, depthWrite: false }),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: 0.55, depthWrite: false }),
    ];

    const blocks = [0, 1].map((idx) => {
      const mesh = new THREE.Mesh(bundle.geometry, bundle.materials);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      scene.add(mesh);

      const shadowMesh = new THREE.Mesh(shadowGeo, shadowMats[idx]);
      shadowMesh.position.z = 0.004;
      scene.add(shadowMesh);

      return { mesh, shadowMesh };
    });

    const syncTheme = (nextMode: 'light' | 'dark') => {
      const nextTex = createAltarTabletopTexture(nextMode);
      altarMat.map = nextTex;
      altarMat.needsUpdate = true;
      activeTableTex.dispose();
      activeTableTex = nextTex;

      if (nextMode === 'dark') {
        scene.background = new THREE.Color('#190c08');
        hemiLight.intensity = 0.85;
        keyLight.intensity = 1.95;
        rimLight.intensity = 0.65;
      } else {
        scene.background = new THREE.Color('#2b150e');
        hemiLight.intensity = 1.02;
        keyLight.intensity = 2.18;
        rimLight.intensity = 0.52;
      }
      renderer.render(scene, camera);
    };
    themeSyncRef.current = syncTheme;

    const resize = () => {
      if (!mountRef.current) return;
      const w = Math.max(120, mountRef.current.clientWidth || 320);
      const h = Math.max(120, mountRef.current.clientHeight || 220);
      camera.aspect = w / h;
      // 窄屏时略拉远镜头，确保成对筊杯始终完整入镜
      const zoomDist = w / h < 1.35 ? 6.8 : 5.75;
      camera.position.set(0, -1.68, zoomDist);
      camera.lookAt(0, 0.06, 0.05);
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    resize();

    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    ro?.observe(container);
    window.addEventListener('resize', resize);

    const applyPose = (idx: 0 | 1, pos: { x: number; y: number; z: number }, quat: { x: number; y: number; z: number; w: number }) => {
      const { mesh, shadowMesh } = blocks[idx];
      mesh.position.set(pos.x, pos.y, pos.z);
      mesh.quaternion.set(quat.x, quat.y, quat.z, quat.w);

      // 投影随离地高度柔和放大并减淡（主光位于 +X/-Y，投影向 -X/+Y 偏移）
      const h = Math.max(0, pos.z - 0.15);
      const s = 1 + h * 0.24;
      shadowMesh.position.set(pos.x - h * 0.12, pos.y + h * 0.14, 0.004);
      shadowMesh.scale.set(s, s, 1);
      shadowMats[idx].opacity = Math.max(0.12, 0.56 - h * 0.22);
    };

    let rafId = 0;
    let disposed = false;

    const renderFrame = (now: number) => {
      if (disposed) return;

      const curMode = stageModeRef.current;
      const faces = targetFacesRef.current;
      const elapsed = Math.max(0, now - animStartRef.current);

      if (curMode === 'idle') {
        const spawn = buildDeterministicJiaobeiSpawn(1, faces);
        applyPose(0, spawn[0].position, spawn[0].quaternion);
        applyPose(1, spawn[1].position, spawn[1].quaternion);
      } else if (curMode === 'hovering') {
        const p0 = computeSignedHoverPose(elapsed, 0, 1);
        const p1 = computeSignedHoverPose(elapsed, 1, 1);
        applyPose(0, p0.position, p0.quaternion);
        applyPose(1, p1.position, p1.quaternion);
      } else if (curMode === 'tossing') {
        const tNorm = Math.min(1, elapsed / TOSS_DURATION_MS);
        const p0 = computeSignedTossPose(tNorm, 0, faces[0], tossSeedRef.current, 1);
        const p1 = computeSignedTossPose(tNorm, 1, faces[1], tossSeedRef.current, 1);
        applyPose(0, p0.position, p0.quaternion);
        applyPose(1, p1.position, p1.quaternion);

        const flags = clackFlagsRef.current;
        if (tNorm >= 0.88 && !flags[2]) {
          flags[0] = true;
          flags[1] = true;
          flags[2] = true;
          onClackRef.current?.(0.32, 0.1);
        } else if (tNorm >= 0.66 && !flags[1]) {
          flags[0] = true;
          flags[1] = true;
          onClackRef.current?.(0.58, 0.35);
        } else if (tNorm >= 0.38 && !flags[0]) {
          flags[0] = true;
          onClackRef.current?.(0.95, -0.4);
        }
        if (tNorm >= 1 && !completedRef.current) {
          completedRef.current = true;
          onTossCompleteRef.current?.();
        }
      } else {
        // settled: 精准呈现最终签署结果姿态
        const p0 = computeSignedTossPose(1, 0, faces[0], tossSeedRef.current, 1);
        const p1 = computeSignedTossPose(1, 1, faces[1], tossSeedRef.current, 1);
        applyPose(0, p0.position, p0.quaternion);
        applyPose(1, p1.position, p1.quaternion);
      }

      // 轻微灯影呼吸使朱砂大漆清漆高光自然流转
      keyLight.position.x = 2.4 + Math.sin(now * 0.0007) * 0.35;

      renderer.render(scene, camera);

      if (isActiveRef.current) {
        rafId = window.requestAnimationFrame(renderFrame);
      } else {
        rafId = 0;
      }
    };

    const wakeLoop = () => {
      if (disposed || rafId !== 0) return;
      rafId = window.requestAnimationFrame(renderFrame);
    };
    wakeLoopRef.current = wakeLoop;

    // 首次渲染
    renderFrame(performance.now());

    return () => {
      disposed = true;
      if (rafId !== 0) window.cancelAnimationFrame(rafId);
      ro?.disconnect();
      window.removeEventListener('resize', resize);
      themeSyncRef.current = null;
      wakeLoopRef.current = null;

      bundle.dispose();
      altarGeo.dispose();
      altarMat.dispose();
      activeTableTex.dispose();
      frameGeo.dispose();
      woodTrimMat.dispose();
      goldTrimMat.dispose();
      shadowGeo.dispose();
      shadowTex.dispose();
      shadowMats.forEach((m) => m.dispose());
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (webglFailed) {
    return (
      <div className="jiaobei-stage-shell relative w-full h-[220px] sm:h-[260px] overflow-hidden">
        <FallbackCrescentPair faces={targetFaces} mode={mode} />
      </div>
    );
  }

  return (
    <div className="jiaobei-stage-shell relative w-full h-[220px] sm:h-[260px] overflow-hidden">
      <div ref={mountRef} className="w-full h-full block" aria-label="3D 拟物掷筊供案舞台" />
    </div>
  );
};
