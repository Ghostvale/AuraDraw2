// 掷筊（杯珓）写实 3D 几何体与程序化 PBR 纹理（零 Math.random / 零外部贴图依赖）
// 供 Mode A（签名舞台）与 Mode B（手动 3D 物理舞台）共同复用。

import * as THREE from 'three';
import { clampNumber, JIAOBEI_HALF_LENGTH, JIAOBEI_Z_FLAT, JIAOBEI_Z_MIN } from './jiaobeiPhysics';

function hash2D(x: number, y: number): number {
  const s = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453123;
  return s - Math.floor(s);
}

function smoothNoise(x: number, y: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const a = hash2D(xi, yi);
  const b = hash2D(xi + 1, yi);
  const c = hash2D(xi, yi + 1);
  const d = hash2D(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

function fbm(x: number, y: number): number {
  return (
    smoothNoise(x, y) * 0.52 +
    smoothNoise(x * 2.1 + 7.3, y * 2.1 + 3.1) * 0.28 +
    smoothNoise(x * 4.3 + 13.7, y * 4.3 + 9.2) * 0.14 +
    smoothNoise(x * 8.7 + 2.5, y * 8.7 + 19.4) * 0.06
  );
}

/**
 * 参数化构建真实月牙形筊杯 BufferGeometry：
 * - X 轴为月牙长轴（±0.88，全长 1.76）；
 * - Y 轴为月牙弧宽（内凹 -0.15..-0.32，外拱 +0.48..-0.32）；
 * - +Z = 原木劈平面（z = +0.15）；-Z = 朱砂漆弧形凸背（apex z = -0.25）；
 * - Group 0：凸背曲面 + 周边雕刻倒角唇缘；Group 1：平整劈开面。
 */
export function createJiaobeiGeometry(segU = 36, segV = 18): THREE.BufferGeometry {
  const halfL = JIAOBEI_HALF_LENGTH;
  const zFlat = JIAOBEI_Z_FLAT;
  const maxThick = JIAOBEI_Z_FLAT - JIAOBEI_Z_MIN; // 0.40
  const lip = 0.035;
  const domeAmp = maxThick - lip; // 0.365

  const rows = segV + 1;
  const cols = segU + 1;

  const evalPoint = (iu: number, iv: number) => {
    // 余弦聚点采样，使两端月牙尖角与边缘倒角更细腻圆润
    const u = -Math.cos((iu / segU) * Math.PI);
    const v = -Math.cos((iv / segV) * Math.PI);
    const x = u * halfL;
    const u2 = u * u;
    const oneMinusU2 = Math.max(0, 1 - u2);
    const yInner = -0.32 + 0.17 * oneMinusU2;
    const yOuter = -0.32 + 0.80 * Math.pow(oneMinusU2, 0.68);
    // 月牙尖端保留极小圆钝宽度，避免渲染成锋利纸片
    const halfMinTip = 0.012 * (1 - Math.pow(Math.abs(u), 6) * 0.5);
    const centerY = (yInner + yOuter) * 0.5;
    const halfSpan = Math.max(halfMinTip, (yOuter - yInner) * 0.5);
    const y = centerY + v * halfSpan;

    const envU = Math.pow(oneMinusU2, 0.52);
    const envV = Math.pow(Math.max(0, 1 - v * v), 0.48);
    const zDome = zFlat - (lip + domeAmp * envU * envV);

    return { x, y, zDome, uu: (u + 1) * 0.5, vv: (v + 1) * 0.5 };
  };

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const pushVert = (x: number, y: number, z: number, u: number, v: number): number => {
    const idx = positions.length / 3;
    positions.push(x, y, z);
    uvs.push(u, v);
    return idx;
  };

  // --- Group 0: 凸背曲面 ---
  const domeGrid: number[][] = [];
  for (let iu = 0; iu < cols; iu++) {
    const col: number[] = [];
    for (let iv = 0; iv < rows; iv++) {
      const p = evalPoint(iu, iv);
      col.push(pushVert(p.x, p.y, p.zDome, p.uu, p.vv));
    }
    domeGrid.push(col);
  }

  for (let iu = 0; iu < segU; iu++) {
    for (let iv = 0; iv < segV; iv++) {
      const a = domeGrid[iu][iv];
      const b = domeGrid[iu + 1][iv];
      const c = domeGrid[iu + 1][iv + 1];
      const d = domeGrid[iu][iv + 1];
      // 法向指向 -Z（凸背朝外）
      indices.push(a, c, b);
      indices.push(a, d, c);
    }
  }

  // --- Group 0: 周边木质倒角唇缘（衔接 zDome 边缘到 zFlat） ---
  const addRimStrip = (edgePoints: Array<{ x: number; y: number; zDome: number; uu: number; vv: number }>, outwardRight: boolean) => {
    const domeIds: number[] = [];
    const flatIds: number[] = [];
    for (let i = 0; i < edgePoints.length; i++) {
      const p = edgePoints[i];
      const t = i / Math.max(1, edgePoints.length - 1);
      domeIds.push(pushVert(p.x, p.y, p.zDome, t, 0.05));
      flatIds.push(pushVert(p.x, p.y, zFlat, t, 0.95));
    }
    for (let i = 0; i < edgePoints.length - 1; i++) {
      const ad = domeIds[i];
      const bd = domeIds[i + 1];
      const af = flatIds[i];
      const bf = flatIds[i + 1];
      if (outwardRight) {
        indices.push(ad, bd, bf);
        indices.push(ad, bf, af);
      } else {
        indices.push(ad, bf, bd);
        indices.push(ad, af, bf);
      }
    }
  };

  const innerEdge = Array.from({ length: cols }, (_, iu) => evalPoint(iu, 0));
  const outerEdge = Array.from({ length: cols }, (_, iu) => evalPoint(iu, segV));
  const leftTip = Array.from({ length: rows }, (_, iv) => evalPoint(0, iv));
  const rightTip = Array.from({ length: rows }, (_, iv) => evalPoint(segU, iv));

  addRimStrip(innerEdge, true);
  addRimStrip(outerEdge, false);
  addRimStrip(leftTip, false);
  addRimStrip(rightTip, true);

  const group0Count = indices.length;

  // --- Group 1: 原木劈平面（独立顶点避免法线被曲面插值糊掉） ---
  const flatGrid: number[][] = [];
  for (let iu = 0; iu < cols; iu++) {
    const col: number[] = [];
    for (let iv = 0; iv < rows; iv++) {
      const p = evalPoint(iu, iv);
      col.push(pushVert(p.x, p.y, zFlat, p.uu, p.vv));
    }
    flatGrid.push(col);
  }

  for (let iu = 0; iu < segU; iu++) {
    for (let iv = 0; iv < segV; iv++) {
      const a = flatGrid[iu][iv];
      const b = flatGrid[iu + 1][iv];
      const c = flatGrid[iu + 1][iv + 1];
      const d = flatGrid[iu][iv + 1];
      // 法向指向 +Z（劈平面朝外）
      indices.push(a, b, c);
      indices.push(a, c, d);
    }
  }

  const group1Count = indices.length - group0Count;

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.addGroup(0, group0Count, 0);
  geo.addGroup(group0Count, group1Count, 1);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  geo.computeBoundingBox();
  return geo;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function createLacquerTextures(): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const w = 512;
  const h = 256;
  const [albedoC, albedoCtx] = makeCanvas(w, h);
  const [bumpC, bumpCtx] = makeCanvas(w, h);
  const [roughC, roughCtx] = makeCanvas(w, h);

  const aImg = albedoCtx.createImageData(w, h);
  const bImg = bumpCtx.createImageData(w, h);
  const rImg = roughCtx.createImageData(w, h);

  for (let y = 0; y < h; y++) {
    const ny = y / (h - 1);
    const dy = (ny - 0.5) * 2;
    for (let x = 0; x < w; x++) {
      const nx = x / (w - 1);
      const dx = (nx - 0.5) * 2;
      const radial = Math.min(1, Math.hypot(dx * 0.92, dy * 1.08));

      // 沿月牙长轴流动的天然木质纤维与大漆包浆纹理
      const warp = fbm(nx * 6, ny * 3) * 0.9;
      const grain = Math.sin((ny * 26 + warp * 4.5) * Math.PI) * 0.5 + 0.5;
      const fine = fbm(nx * 24, ny * 8);
      const micro = hash2D(x * 0.9, y * 0.9);
      const wearEdge = Math.pow(radial, 2.2);

      // 朱砂红大漆：中心润泽朱红 #a81d14 -> 边缘深枣红 #7c110b -> 包浆边 #4c0a07
      const centerR = 168;
      const centerG = 29;
      const centerB = 20;
      const edgeR = 76;
      const edgeG = 10;
      const edgeB = 7;

      let r = centerR * (1 - wearEdge) + edgeR * wearEdge;
      let g = centerG * (1 - wearEdge) + edgeG * wearEdge;
      let b = centerB * (1 - wearEdge) + edgeB * wearEdge;

      // 透出淡淡木纹起伏
      const woodTint = (grain - 0.5) * 22 + (fine - 0.5) * 18;
      r += woodTint * 0.95;
      g += woodTint * 0.36;
      b += woodTint * 0.24;

      // 边缘轻微磨旧露暖底漆
      if (radial > 0.88 && fine > 0.62) {
        const patina = (radial - 0.88) / 0.12;
        r += patina * 24;
        g += patina * 14;
        b += patina * 6;
      }

      const idx = (y * w + x) * 4;
      aImg.data[idx] = clampNumber(Math.round(r), 0, 255);
      aImg.data[idx + 1] = clampNumber(Math.round(g), 0, 255);
      aImg.data[idx + 2] = clampNumber(Math.round(b), 0, 255);
      aImg.data[idx + 3] = 255;

      const bump = clampNumber(Math.round(128 + (grain - 0.5) * 58 + (fine - 0.5) * 44 + (micro - 0.5) * 12), 0, 255);
      bImg.data[idx] = bump;
      bImg.data[idx + 1] = bump;
      bImg.data[idx + 2] = bump;
      bImg.data[idx + 3] = 255;

      // 粗糙度 0.26–0.42（高光温润而非刺眼塑料感）
      const roughVal = 0.26 + grain * 0.08 + fine * 0.05 + wearEdge * 0.04;
      const rByte = clampNumber(Math.round(roughVal * 255), 0, 255);
      rImg.data[idx] = rByte;
      rImg.data[idx + 1] = rByte;
      rImg.data[idx + 2] = rByte;
      rImg.data[idx + 3] = 255;
    }
  }

  albedoCtx.putImageData(aImg, 0, 0);
  bumpCtx.putImageData(bImg, 0, 0);
  roughCtx.putImageData(rImg, 0, 0);

  const map = new THREE.CanvasTexture(albedoC);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;

  const bumpMap = new THREE.CanvasTexture(bumpC);
  bumpMap.anisotropy = 4;

  const roughnessMap = new THREE.CanvasTexture(roughC);
  roughnessMap.anisotropy = 4;

  return { map, bumpMap, roughnessMap };
}

function createRawWoodFlatTextures(): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const w = 512;
  const h = 256;
  const [albedoC, albedoCtx] = makeCanvas(w, h);
  const [bumpC, bumpCtx] = makeCanvas(w, h);
  const [roughC, roughCtx] = makeCanvas(w, h);

  const aImg = albedoCtx.createImageData(w, h);
  const bImg = bumpCtx.createImageData(w, h);
  const rImg = roughCtx.createImageData(w, h);

  for (let y = 0; y < h; y++) {
    const ny = y / (h - 1);
    const dy = (ny - 0.5) * 2;
    for (let x = 0; x < w; x++) {
      const nx = x / (w - 1);
      const dx = (nx - 0.5) * 2;
      const radial = Math.min(1, Math.hypot(dx * 0.96, dy * 1.04));

      // 原木劈平面年轮与竹根直纹
      const ringWarp = fbm(nx * 5.2 + 2.1, ny * 3.8 + 4.4);
      const rings = Math.sin((Math.hypot((nx - 0.42) * 1.6, (ny - 0.5) * 3.6) * 14 + ringWarp * 3.2)) * 0.5 + 0.5;
      const streak = fbm(nx * 28, ny * 5);
      const micro = hash2D(x * 1.3, y * 1.1);

      // 温润原木色 #ecd3a6 -> #d7b47c
      let r = 236 - rings * 20 - radial * 14 + (streak - 0.5) * 16;
      let g = 211 - rings * 26 - radial * 16 + (streak - 0.5) * 14;
      let b = 166 - rings * 34 - radial * 18 + (streak - 0.5) * 10;

      // 边缘约 6% 细微朱砂漆渗边，强化真实手工上漆劈面质感
      if (radial > 0.87) {
        const bleed = clampNumber((radial - 0.87) / 0.13, 0, 1);
        const bleedMask = bleed * bleed * (0.45 + streak * 0.55) * 0.72;
        r = r * (1 - bleedMask) + 132 * bleedMask;
        g = g * (1 - bleedMask) + 26 * bleedMask;
        b = b * (1 - bleedMask) + 18 * bleedMask;
      }

      const idx = (y * w + x) * 4;
      aImg.data[idx] = clampNumber(Math.round(r), 0, 255);
      aImg.data[idx + 1] = clampNumber(Math.round(g), 0, 255);
      aImg.data[idx + 2] = clampNumber(Math.round(b), 0, 255);
      aImg.data[idx + 3] = 255;

      const bump = clampNumber(Math.round(128 + (rings - 0.5) * 62 + (streak - 0.5) * 48 + (micro - 0.5) * 18), 0, 255);
      bImg.data[idx] = bump;
      bImg.data[idx + 1] = bump;
      bImg.data[idx + 2] = bump;
      bImg.data[idx + 3] = 255;

      // 亚光原木粗糙度 0.62–0.78
      const roughVal = 0.62 + rings * 0.1 + streak * 0.06;
      const rByte = clampNumber(Math.round(roughVal * 255), 0, 255);
      rImg.data[idx] = rByte;
      rImg.data[idx + 1] = rByte;
      rImg.data[idx + 2] = rByte;
      rImg.data[idx + 3] = 255;
    }
  }

  albedoCtx.putImageData(aImg, 0, 0);
  bumpCtx.putImageData(bImg, 0, 0);
  roughCtx.putImageData(rImg, 0, 0);

  const map = new THREE.CanvasTexture(albedoC);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;

  const bumpMap = new THREE.CanvasTexture(bumpC);
  bumpMap.anisotropy = 4;

  const roughnessMap = new THREE.CanvasTexture(roughC);
  roughnessMap.anisotropy = 4;

  return { map, bumpMap, roughnessMap };
}

export interface JiaobeiAssetBundle {
  geometry: THREE.BufferGeometry;
  materials: [THREE.MeshPhysicalMaterial, THREE.MeshStandardMaterial];
  dispose: () => void;
}

export function createJiaobeiAssetBundle(): JiaobeiAssetBundle {
  const geometry = createJiaobeiGeometry();
  const lacquer = createLacquerTextures();
  const rawWood = createRawWoodFlatTextures();

  const lacquerMat = new THREE.MeshPhysicalMaterial({
    map: lacquer.map,
    bumpMap: lacquer.bumpMap,
    bumpScale: 0.012,
    roughnessMap: lacquer.roughnessMap,
    roughness: 1,
    metalness: 0.04,
    clearcoat: 0.55,
    clearcoatRoughness: 0.28,
    reflectivity: 0.62,
  });

  const flatWoodMat = new THREE.MeshStandardMaterial({
    map: rawWood.map,
    bumpMap: rawWood.bumpMap,
    bumpScale: 0.018,
    roughnessMap: rawWood.roughnessMap,
    roughness: 1,
    metalness: 0.01,
  });

  return {
    geometry,
    materials: [lacquerMat, flatWoodMat],
    dispose: () => {
      geometry.dispose();
      lacquerMat.dispose();
      flatWoodMat.dispose();
      lacquer.map.dispose();
      lacquer.bumpMap.dispose();
      lacquer.roughnessMap.dispose();
      rawWood.map.dispose();
      rawWood.bumpMap.dispose();
      rawWood.roughnessMap.dispose();
    },
  };
}

export function createAltarTabletopTexture(variant: 'light' | 'dark'): THREE.CanvasTexture {
  const size = 512;
  const [canvas, ctx] = makeCanvas(size, size);
  const img = ctx.createImageData(size, size);

  const isDark = variant === 'dark';
  // 花梨木 / 檀木供案桌面
  const baseR = isDark ? 59 : 87;
  const baseG = isDark ? 31 : 51;
  const baseB = isDark ? 22 : 34;

  const deepR = isDark ? 36 : 55;
  const deepG = isDark ? 17 : 29;
  const deepB = isDark ? 12 : 19;

  for (let y = 0; y < size; y++) {
    const ny = y / (size - 1);
    const plank = Math.floor(ny * 4);
    const plankLocal = (ny * 4) % 1;
    const seam = plankLocal < 0.016 || plankLocal > 0.984 ? 0.58 : 1;
    const plankShift = (hash2D(plank, 3.7) - 0.5) * 14;

    for (let x = 0; x < size; x++) {
      const nx = x / (size - 1);
      const dx = (nx - 0.5) * 2;
      const dy = (ny - 0.5) * 2;
      const vignette = Math.min(1, Math.hypot(dx * 0.85, dy * 0.85));

      const warp = fbm(nx * 4.5 + plank * 3.1, ny * 2.6 + 1.4);
      const fiber = Math.sin((ny * 54 + warp * 5.2 + plank * 1.7) * Math.PI) * 0.5 + 0.5;
      const fine = fbm(nx * 18, ny * 28);

      const mix = vignette * 0.72;
      let r = baseR * (1 - mix) + deepR * mix + plankShift + (fiber - 0.5) * 18 + (fine - 0.5) * 10;
      let g = baseG * (1 - mix) + deepG * mix + plankShift * 0.65 + (fiber - 0.5) * 12 + (fine - 0.5) * 7;
      let b = baseB * (1 - mix) + deepB * mix + plankShift * 0.45 + (fiber - 0.5) * 9 + (fine - 0.5) * 5;

      r *= seam;
      g *= seam;
      b *= seam;

      const idx = (y * size + x) * 4;
      img.data[idx] = clampNumber(Math.round(r), 0, 255);
      img.data[idx + 1] = clampNumber(Math.round(g), 0, 255);
      img.data[idx + 2] = clampNumber(Math.round(b), 0, 255);
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  // 镶嵌复古金线供案边框与四角云纹折角
  const pad = 28;
  ctx.strokeStyle = isDark ? 'rgba(217, 169, 78, 0.24)' : 'rgba(232, 186, 94, 0.30)';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(pad, pad, size - pad * 2, size - pad * 2);

  ctx.strokeStyle = isDark ? 'rgba(217, 169, 78, 0.14)' : 'rgba(232, 186, 94, 0.18)';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(pad + 9, pad + 9, size - (pad + 9) * 2, size - (pad + 9) * 2);

  // 中心柔和太极晕圈暗纹
  const glow = ctx.createRadialGradient(size * 0.5, size * 0.5, 16, size * 0.5, size * 0.5, size * 0.36);
  glow.addColorStop(0, isDark ? 'rgba(245, 198, 120, 0.08)' : 'rgba(255, 224, 166, 0.11)');
  glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** 柔和椭圆接触阴影贴图，强化木质筊杯落案贴地感 */
export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const [canvas, ctx] = makeCanvas(size, size);
  const grad = ctx.createRadialGradient(size * 0.5, size * 0.5, size * 0.08, size * 0.5, size * 0.5, size * 0.5);
  grad.addColorStop(0, 'rgba(10, 4, 2, 0.62)');
  grad.addColorStop(0.55, 'rgba(10, 4, 2, 0.28)');
  grad.addColorStop(1, 'rgba(10, 4, 2, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  return tex;
}
