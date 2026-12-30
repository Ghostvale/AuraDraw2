import { useCallback, useEffect, useState, type CSSProperties } from 'react';
import {
  ArrowRight,
  Compass,
  Moon,
  Radio,
  Settings,
  Sun,
} from 'lucide-react';
import { ISLANDS, ISLANDS_BY_ID, type IslandId } from '../core/islands';
import {
  hydrateCoreSettings,
  writeAllowEntropyFallback,
  writeHubSkyMode,
  writeSoundMuted,
  type HubSkyMode,
} from '../core/settings';
import { playClick } from '../core/sound';
import {
  AtmosphericInfoDialog,
  HubSettingsDialog,
  IslandIndexDialog,
} from './HubModals';
import { SkyCanvas } from './SkyCanvas';

function applySkyToDocument(mode: HubSkyMode) {
  document.documentElement.setAttribute('data-sky', mode);
  const bg = mode === 'night' ? '#0b162d' : '#6fa8dc';
  document.documentElement.style.backgroundColor = bg;
  const meta = document.getElementById('meta-theme-color');
  if (meta) meta.setAttribute('content', bg);
}

export function HubApp() {
  const [initial] = useState(() => hydrateCoreSettings());
  const [skyMode, setSkyMode] = useState<HubSkyMode>(initial.hubSkyMode);
  const [allowFallback, setAllowFallback] = useState<boolean>(initial.allowEntropyFallback);
  const [soundMuted, setSoundMuted] = useState<boolean>(initial.soundMuted);
  const [motionPaused, setMotionPaused] = useState<boolean>(false);
  const [selectedId, setSelectedId] = useState<IslandId>('games');
  const [indexOpen, setIndexOpen] = useState<boolean>(false);
  const [infoOpen, setInfoOpen] = useState<boolean>(false);
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);
  const [parallax, setParallax] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isMobile, setIsMobile] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );

  const selectedIsland = ISLANDS_BY_ID[selectedId];

  useEffect(() => {
    applySkyToDocument(skyMode);
  }, [skyMode]);

  useEffect(() => {
    if (motionPaused) {
      document.documentElement.setAttribute('data-motion', 'paused');
    } else {
      document.documentElement.removeAttribute('data-motion');
    }
  }, [motionPaused]);

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px)');
    const sync = () => setIsMobile(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  // 桌面端轻量鼠标视差（暂停动效或移动端自动跳过）
  useEffect(() => {
    if (isMobile || motionPaused) {
      setParallax({ x: 0, y: 0 });
      return;
    }
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      const nx = e.clientX / window.innerWidth - 0.5;
      const ny = e.clientY / window.innerHeight - 0.5;
      setParallax({ x: nx, y: ny });
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, [isMobile, motionPaused]);

  const handleToggleSky = useCallback(() => {
    playClick(740);
    setSkyMode((prev) => {
      const next: HubSkyMode = prev === 'day' ? 'night' : 'day';
      writeHubSkyMode(next);
      return next;
    });
  }, []);

  const handleToggleFallback = useCallback((next: boolean) => {
    playClick(next ? 780 : 540);
    setAllowFallback(next);
    writeAllowEntropyFallback(next);
  }, []);

  const handleToggleSound = useCallback((next: boolean) => {
    setSoundMuted(next);
    writeSoundMuted(next);
    if (!next) playClick(680);
  }, []);

  const handleIslandActivate = useCallback(
    (id: IslandId, viaTouchTap: boolean) => {
      playClick(720);
      if (viaTouchTap && selectedId !== id) {
        setSelectedId(id);
        return;
      }
      window.location.href = ISLANDS_BY_ID[id].path;
    },
    [selectedId]
  );

  return (
    <div className="relative min-h-[100svh] w-full selection:bg-sky-400/30">
      <SkyCanvas skyMode={skyMode} motionPaused={motionPaused} />

      {/* 顶部极简悬浮 HUD */}
      <header className="fixed inset-x-0 top-0 z-30 flex items-center justify-between gap-2 px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-2 sm:px-7">
        <div className="flex items-center gap-2.5">
          <div className="hub-glass flex items-center gap-2.5 rounded-full px-3.5 py-2">
            <span className="relative flex h-2.5 w-2.5">
              <span className="absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75 motion-safe:animate-ping" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500" />
            </span>
            <span className="text-sm font-bold tracking-tight sm:text-base">AuraDraw</span>
            <span className="hidden text-xs opacity-65 sm:inline">云海大气真随机群岛</span>
          </div>

          <button
            type="button"
            onClick={() => {
              playClick(660);
              setInfoOpen(true);
            }}
            aria-label="了解大气随机数与验签原理"
            className="hub-glass inline-flex h-10 items-center gap-1.5 rounded-full px-3 text-xs font-medium transition hover:scale-[1.02]"
          >
            <Radio className="h-3.5 w-3.5 text-sky-500" aria-hidden="true" />
            <span className="hidden sm:inline">大气随机数原理</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleToggleSky}
            aria-label={skyMode === 'day' ? '切换至星夜天空' : '切换至晴昼天空'}
            title={skyMode === 'day' ? '切换星夜天空' : '切换晴昼天空'}
            className="hub-glass flex h-10 w-10 items-center justify-center rounded-full transition hover:scale-105"
          >
            {skyMode === 'day' ? (
              <Moon className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Sun className="h-4 w-4 text-amber-300" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              playClick(700);
              setIndexOpen(true);
            }}
            className="hub-glass flex h-10 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold transition hover:scale-[1.03]"
          >
            <Compass className="h-4 w-4" aria-hidden="true" />
            <span>索引</span>
          </button>

          <button
            type="button"
            onClick={() => {
              playClick(660);
              setSettingsOpen(true);
            }}
            aria-label="打开全局设置"
            title="全局设置"
            className="hub-glass flex h-10 w-10 items-center justify-center rounded-full transition hover:scale-105"
          >
            <Settings className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* 云海浮空岛交互主舞台 */}
      <main
        aria-label="云海浮空岛地图"
        className="relative z-10 mx-auto w-full max-w-[1440px] pt-20 pb-36 md:h-[100svh] md:min-h-[640px] md:pt-0 md:pb-0"
      >
        <div className="relative h-[1160px] w-full md:h-full">
          {/* 风流虚线航路：桌面端 W 型错落流线 */}
          <svg
            aria-hidden="true"
            viewBox="0 0 1000 620"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 hidden h-full w-full md:block"
          >
            <path
              d="M 130 186 Q 220 355 310 384 Q 405 390 500 218 Q 595 390 690 384 Q 780 355 870 186"
              fill="none"
              stroke="var(--route-stroke)"
              strokeWidth="2"
              strokeDasharray="6 9"
              strokeLinecap="round"
            />
          </svg>

          {/* 风流虚线航路：移动端竖屏 S 型 */}
          <svg
            aria-hidden="true"
            viewBox="0 0 400 1160"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 h-full w-full md:hidden"
          >
            <path
              d="M 200 128 C 295 215, 310 275, 280 348 C 245 450, 120 475, 120 580 C 120 685, 275 710, 272 800 C 268 895, 145 935, 128 1020"
              fill="none"
              stroke="var(--route-stroke)"
              strokeWidth="2.2"
              strokeDasharray="6 9"
              strokeLinecap="round"
            />
          </svg>

          {/* 远空电离层装饰提示（置于顶部留白处，远离各岛） */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-[12%] left-[50%] hidden -translate-x-1/2 items-center gap-1.5 rounded-full border border-current/15 bg-current/[0.04] px-3 py-1 text-[11px] opacity-60 backdrop-blur-sm md:inline-flex"
          >
            <span>☁</span>
            <span>高空电离层 · 大气噪声采样带</span>
          </div>

          {/* 5 座独立浮空岛节点 */}
          {ISLANDS.map((island, idx) => {
            const pos = isMobile ? island.mobilePos : island.desktopPos;
            const active = selectedId === island.id;
            const depth = 8 + (idx % 3) * 5;
            const px = isMobile ? 0 : -parallax.x * depth;
            const py = isMobile ? 0 : -parallax.y * depth;
            const glowColor = skyMode === 'night' ? island.accentNight : island.accentDay;

            const nodeStyle = {
              left: `${pos.x}%`,
              top: `${pos.y}%`,
              width: isMobile
                ? `min(${pos.size}vw, 152px)`
                : `clamp(118px, min(${pos.size}vw, 22svh), 205px)`,
              transform: `translate(-50%, -50%) translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0)`,
              '--island-glow': glowColor,
            } as CSSProperties;

            const floatStyle = {
              '--float-delay': `${island.floatDelaySec}s`,
              '--float-duration': `${island.floatDurationSec}s`,
            } as CSSProperties;

            return (
              <button
                key={island.id}
                type="button"
                data-active={active}
                style={nodeStyle}
                aria-label={`${island.name}：${island.tagline}`}
                onMouseEnter={() => {
                  if (!isMobile) setSelectedId(island.id);
                }}
                onFocus={() => setSelectedId(island.id)}
                onClick={(e) => {
                  const isTouch = isMobile || e.detail === 0;
                  handleIslandActivate(island.id, isTouch && isMobile);
                }}
                className={`island-node group absolute flex flex-col items-center rounded-3xl focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 focus-visible:ring-offset-4 focus-visible:ring-offset-transparent ${
                  active ? 'z-20' : 'z-10 hover:z-20'
                }`}
              >
                <div className="island-float-inner relative flex w-full flex-col items-center" style={floatStyle}>
                  <img
                    src={island.spriteUrl}
                    alt={island.name}
                    draggable={false}
                    className="island-sprite max-h-[150px] w-full select-none object-contain md:max-h-[22svh]"
                  />
                  <span
                    className={`mt-1.5 inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold tracking-wide transition ${
                      active
                        ? 'hub-glass-strong scale-105 shadow-lg'
                        : 'hub-glass opacity-95 group-hover:opacity-100'
                    }`}
                  >
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: glowColor }}
                      aria-hidden="true"
                    />
                    <span>{island.name}</span>
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </main>

      {/* 底部拇指区 / 聚焦浮空岛预览名片 */}
      <aside
        aria-label="当前选中浮空岛"
        className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex justify-center px-4 pb-[max(1rem,env(safe-area-inset-bottom))]"
      >
        <div className="hub-glass-strong pointer-events-auto flex w-full max-w-xl items-center justify-between gap-3.5 rounded-3xl px-4 py-3.5 sm:px-5 sm:py-4">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{
                  backgroundColor:
                    skyMode === 'night' ? selectedIsland.accentNight : selectedIsland.accentDay,
                }}
                aria-hidden="true"
              />
              <h2 className="truncate text-sm font-bold sm:text-base">{selectedIsland.name}</h2>
              <span className="hidden text-xs opacity-60 sm:inline">{selectedIsland.enName}</span>
              <span className="rounded-full border border-current/15 px-2 py-0.5 text-[10px] font-medium opacity-75">
                {selectedIsland.altitude}
              </span>
            </div>
            <p className="mt-1 line-clamp-2 text-xs leading-relaxed opacity-80">
              {selectedIsland.tagline}
            </p>
          </div>

          <a
            href={selectedIsland.path}
            onClick={() => playClick(820)}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-2xl bg-sky-600 px-4 py-2.5 text-xs font-semibold text-white shadow-md shadow-sky-600/25 transition hover:bg-sky-500 active:scale-95 sm:px-5 sm:text-sm"
          >
            <span>登岛</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </a>
        </div>
      </aside>

      <IslandIndexDialog open={indexOpen} onClose={() => setIndexOpen(false)} />
      <AtmosphericInfoDialog open={infoOpen} onClose={() => setInfoOpen(false)} />
      <HubSettingsDialog
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        allowEntropyFallback={allowFallback}
        onToggleEntropyFallback={handleToggleFallback}
        soundMuted={soundMuted}
        onToggleSoundMuted={handleToggleSound}
        motionPaused={motionPaused}
        onToggleMotionPaused={(next) => {
          playClick(640);
          setMotionPaused(next);
        }}
      />
    </div>
  );
}
