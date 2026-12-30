import { useEffect, useRef } from 'react';
import type { HubSkyMode } from '../core/settings';

interface SkyCanvasProps {
  skyMode: HubSkyMode;
  motionPaused: boolean;
}

interface CloudPuff {
  xFrac: number;
  yFrac: number;
  radius: number;
  speed: number;
  layer: 0 | 1 | 2;
  stretch: number;
}

interface StarDot {
  xFrac: number;
  yFrac: number;
  r: number;
  phase: number;
}

// 确定性黄金分割序列（零 Math.random()，满足硬红线）
function halton(index: number, base: number): number {
  let f = 1;
  let r = 0;
  let i = index;
  while (i > 0) {
    f /= base;
    r += f * (i % base);
    i = Math.floor(i / base);
  }
  return r;
}

const CLOUDS: CloudPuff[] = Array.from({ length: 18 }, (_, i) => {
  const layer = (i % 3) as 0 | 1 | 2;
  return {
    xFrac: halton(i + 3, 2),
    yFrac: 0.16 + halton(i + 5, 3) * 0.78,
    radius: (layer === 0 ? 110 : layer === 1 ? 82 : 56) + halton(i + 7, 5) * 44,
    speed: layer === 0 ? 4.5 : layer === 1 ? 8.5 : 13.5,
    layer,
    stretch: 1.85 + halton(i + 2, 7) * 0.7,
  };
});

const STARS: StarDot[] = Array.from({ length: 64 }, (_, i) => ({
  xFrac: halton(i + 11, 2),
  yFrac: halton(i + 17, 3) * 0.68,
  r: 0.7 + halton(i + 19, 5) * 1.4,
  phase: halton(i + 23, 7) * Math.PI * 2,
}));

export function SkyCanvas({ skyMode, motionPaused }: SkyCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reduceMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const animate = !motionPaused && !reduceMotion;

    let width = 0;
    let height = 0;
    let rafId = 0;
    let startTime = performance.now();

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = Math.max(window.innerHeight, document.documentElement.scrollHeight);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const drawAurora = (tSec: number) => {
      ctx.save();
      const ribbonCount = 3;
      for (let r = 0; r < ribbonCount; r++) {
        ctx.beginPath();
        const baseY = 44 + r * 36;
        ctx.moveTo(0, baseY);
        const steps = 14;
        for (let s = 0; s <= steps; s++) {
          const px = (width * s) / steps;
          const wave =
            Math.sin(s * 0.55 + tSec * (0.28 + r * 0.08) + r * 1.9) * (16 + r * 5) +
            Math.cos(s * 0.35 - tSec * 0.19) * 9;
          ctx.lineTo(px, baseY + wave);
        }
        const grad = ctx.createLinearGradient(0, baseY - 24, width, baseY + 24);
        if (skyMode === 'night') {
          grad.addColorStop(0, 'rgba(56, 189, 248, 0)');
          grad.addColorStop(0.28, r === 1 ? 'rgba(129, 140, 248, 0.24)' : 'rgba(56, 189, 248, 0.26)');
          grad.addColorStop(0.7, r === 2 ? 'rgba(52, 211, 153, 0.2)' : 'rgba(99, 102, 241, 0.22)');
          grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
        } else {
          grad.addColorStop(0, 'rgba(255, 255, 255, 0)');
          grad.addColorStop(0.32, r === 1 ? 'rgba(186, 230, 253, 0.34)' : 'rgba(254, 243, 199, 0.3)');
          grad.addColorStop(0.68, 'rgba(224, 242, 254, 0.26)');
          grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
        }
        ctx.strokeStyle = grad;
        ctx.lineWidth = r === 0 ? 18 : 11;
        ctx.lineCap = 'round';
        ctx.filter = 'blur(8px)';
        ctx.stroke();
      }
      ctx.restore();
    };

    const drawStars = (tSec: number) => {
      if (skyMode !== 'night') return;
      ctx.save();
      for (const s of STARS) {
        const alpha = 0.32 + 0.55 * (0.5 + 0.5 * Math.sin(tSec * 1.1 + s.phase));
        ctx.fillStyle = `rgba(226, 239, 255, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(s.xFrac * width, s.yFrac * height, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    };

    const drawClouds = (tSec: number) => {
      ctx.save();
      for (const c of CLOUDS) {
        const span = width + c.radius * c.stretch * 2.4;
        const rawX = (c.xFrac * span + tSec * c.speed) % span;
        const cx = rawX - c.radius * c.stretch * 1.2;
        const cy = c.yFrac * height;
        const rx = c.radius * c.stretch;
        const ry = c.radius * 0.58;

        const grad = ctx.createRadialGradient(cx, cy - ry * 0.25, rx * 0.08, cx, cy, rx);
        if (skyMode === 'night') {
          const baseAlpha = c.layer === 0 ? 0.14 : c.layer === 1 ? 0.19 : 0.24;
          grad.addColorStop(0, `rgba(148, 184, 235, ${baseAlpha})`);
          grad.addColorStop(0.55, `rgba(51, 84, 138, ${baseAlpha * 0.65})`);
          grad.addColorStop(1, 'rgba(15, 29, 56, 0)');
        } else {
          const baseAlpha = c.layer === 0 ? 0.42 : c.layer === 1 ? 0.54 : 0.66;
          grad.addColorStop(0, `rgba(255, 252, 245, ${baseAlpha})`);
          grad.addColorStop(0.6, `rgba(255, 244, 224, ${baseAlpha * 0.58})`);
          grad.addColorStop(1, 'rgba(255, 245, 228, 0)');
        }

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    };

    const drawFrame = (now: number) => {
      const tSec = animate ? (now - startTime) / 1000 : 12;
      ctx.clearRect(0, 0, width, height);
      drawStars(tSec);
      drawAurora(tSec);
      drawClouds(tSec);

      if (animate && !document.hidden) {
        rafId = requestAnimationFrame(drawFrame);
      }
    };

    resize();
    drawFrame(performance.now());

    const onResize = () => {
      resize();
      if (!animate) drawFrame(performance.now());
    };
    const onVisibility = () => {
      if (!document.hidden && animate) {
        startTime = performance.now() - 12_000;
        cancelAnimationFrame(rafId);
        rafId = requestAnimationFrame(drawFrame);
      }
    };

    window.addEventListener('resize', onResize);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [skyMode, motionPaused]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 h-full w-full"
    />
  );
}
