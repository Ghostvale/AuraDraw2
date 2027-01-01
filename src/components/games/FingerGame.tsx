import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, Fingerprint, RotateCcw, Trash2, X } from 'lucide-react';
import {
  buildFingerJumpSteps,
  generateSignedInteger,
  isRequestAbortedError,
  type SignedIntegersResponse,
} from '../../utils/randomSigned';
import { SignatureCard } from '../SignatureCard';
import { playClick, playRevealChord } from '../../utils/sound';

interface FingerPalette {
  primary: string;
  secondary: string;
}

interface FingerPoint {
  id: number;
  x: number;
  y: number;
  palette: FingerPalette;
  slotLabel: number;
}

const FINGER_PALETTES: readonly FingerPalette[] = [
  { primary: '#ff3b7f', secondary: '#fb923c' }, // 珊瑚霓虹
  { primary: '#06b6d4', secondary: '#3b82f6' }, // 极光青蓝
  { primary: '#10b981', secondary: '#84cc16' }, // 翡翠电光
  { primary: '#f59e0b', secondary: '#f43f5e' }, // 琥珀日冕
  { primary: '#a855f7', secondary: '#ec4899' }, // 紫罗兰星云
  { primary: '#38bdf8', secondary: '#818cf8' }, // 冰川天青
  { primary: '#f43f5e', secondary: '#c084fc' }, // 玫红流光
  { primary: '#22d3ee', secondary: '#34d399' }, // 柠青脉冲
  { primary: '#fb923c', secondary: '#facc15' }, // 炽阳流金
  { primary: '#818cf8', secondary: '#2dd4bf' }, // 星海靛青
];

const RING_RADIUS = 52;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

interface FingerRecord {
  id: string;
  seqNumber: number;
  participantCount: number;
  winnerNumber: number;
  winnerColor: string;
  resp: SignedIntegersResponse;
}

export const FingerGame: React.FC = () => {
  const [arenaOpen, setArenaOpen] = useState(false);
  const [fingers, setFingers] = useState<FingerPoint[]>([]);
  const [arenaPhase, setArenaPhase] = useState<'waiting' | 'countdown' | 'jumping' | 'winner'>('waiting');
  const [countdownSec, setCountdownSec] = useState(3);
  const [highlightIdx, setHighlightIdx] = useState<number | null>(null);
  const [winnerIdx, setWinnerIdx] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [records, setRecords] = useState<FingerRecord[]>([]);
  const seqRef = useRef(1);
  const paletteMapRef = useRef<Map<number, { palette: FingerPalette; label: number }>>(new Map());
  const nextLabelRef = useRef(1);
  const fingersRef = useRef<FingerPoint[]>([]);
  const lockedFingersRef = useRef<FingerPoint[]>([]);
  const arenaRef = useRef<HTMLDivElement | null>(null);

  // Direct DOM refs for 60-120Hz zero-re-render touch tracking & smooth rAF countdown ring
  const fingerNodeRefs = useRef<Map<number, HTMLDivElement>>(new Map());
  const countdownCircleRef = useRef<SVGCircleElement | null>(null);
  const countdownHudRef = useRef<HTMLSpanElement | null>(null);
  const arenaPhaseRef = useRef(arenaPhase);
  arenaPhaseRef.current = arenaPhase;

  const resetArena = () => {
    fingersRef.current = [];
    setFingers([]);
    setArenaPhase('waiting');
    setCountdownSec(3);
    setHighlightIdx(null);
    setWinnerIdx(null);
    setError(null);
    paletteMapRef.current.clear();
    nextLabelRef.current = 1;
  };

  // Authoritative TouchList sync: fast GPU translate3d path on touchmove (zero React re-renders during drag!)
  const syncTouches = (e: React.TouchEvent<HTMLDivElement>) => {
    if (arenaPhaseRef.current === 'jumping' || arenaPhaseRef.current === 'winner') return;
    const rect = arenaRef.current?.getBoundingClientRect();
    if (!rect) return;

    const activeIds = new Set<number>();
    const nextPoints: FingerPoint[] = [];
    let topologyChanged = e.touches.length !== fingersRef.current.length;

    for (let i = 0; i < e.touches.length; i++) {
      const t = e.touches[i];
      activeIds.add(t.identifier);
      let assigned = paletteMapRef.current.get(t.identifier);
      if (!assigned) {
        topologyChanged = true;
        const label = nextLabelRef.current++;
        assigned = {
          palette: FINGER_PALETTES[(label - 1) % FINGER_PALETTES.length],
          label,
        };
        paletteMapRef.current.set(t.identifier, assigned);
        playClick(640 + (label % 5) * 60);
      }
      const x = t.clientX - rect.left;
      const y = t.clientY - rect.top;
      nextPoints.push({
        id: t.identifier,
        x,
        y,
        palette: assigned.palette,
        slotLabel: assigned.label,
      });

      // Immediately move DOM node via GPU transform for native 60-120Hz responsiveness
      const node = fingerNodeRefs.current.get(t.identifier);
      if (node) {
        node.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      }
    }

    // Prune lifted touches
    Array.from(paletteMapRef.current.keys()).forEach((id) => {
      if (!activeIds.has(id)) {
        topologyChanged = true;
        paletteMapRef.current.delete(id);
      }
    });

    fingersRef.current = nextPoints;

    // Only trigger React state update when fingers are added/removed
    if (topologyChanged) {
      setFingers(nextPoints);
      if (nextPoints.length >= 2) {
        setArenaPhase('countdown');
        setCountdownSec(3);
      } else {
        setArenaPhase('waiting');
        setCountdownSec(3);
      }
    }
  };

  // Desktop Click Simulation Support
  const handleDesktopClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if ('ontouchstart' in window && navigator.maxTouchPoints > 0) return;
    if (arenaPhase === 'jumping' || arenaPhase === 'winner') return;
    const rect = arenaRef.current?.getBoundingClientRect();
    if (!rect) return;

    const label = nextLabelRef.current++;
    const pt: FingerPoint = {
      id: 1000 + label,
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
      palette: FINGER_PALETTES[(label - 1) % FINGER_PALETTES.length],
      slotLabel: label,
    };
    playClick(720);
    const updated = [...fingersRef.current, pt];
    fingersRef.current = updated;
    setFingers(updated);
    if (updated.length >= 2) {
      setArenaPhase('countdown');
      setCountdownSec(3);
    }
  };

  // Silky 60-120Hz requestAnimationFrame 3.0s Countdown (direct SVG stroke update, zero per-frame React renders)
  useEffect(() => {
    if (!arenaOpen || arenaPhase !== 'countdown') return;
    if (fingers.length < 2) {
      setArenaPhase('waiting');
      return;
    }

    const duration = 3000;
    const started = performance.now();
    let rafId = 0;
    let lastWholeSec = 3;
    setCountdownSec(3);

    const tick = (now: number) => {
      const elapsed = now - started;
      const rem = Math.max(0, duration - elapsed);
      const ratio = rem / duration;

      if (countdownCircleRef.current) {
        countdownCircleRef.current.style.strokeDashoffset = `${RING_CIRCUMFERENCE * (1 - ratio)}`;
      }
      if (countdownHudRef.current) {
        countdownHudRef.current.textContent = `${(rem / 1000).toFixed(1)}s`;
      }

      const wholeSec = Math.max(1, Math.ceil(rem / 1000));
      if (wholeSec !== lastWholeSec) {
        lastWholeSec = wholeSec;
        setCountdownSec(wholeSec);
        playClick(620 + (3 - wholeSec) * 90);
      }

      if (rem <= 0) {
        lockedFingersRef.current = [...fingersRef.current];
        setArenaPhase('jumping');
        return;
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [arenaOpen, arenaPhase, fingers.length]);

  // Execute RANDOM.ORG request & decelerating spotlight jump across locked fingers
  useEffect(() => {
    if (!arenaOpen || arenaPhase !== 'jumping') return;
    const snapshot = lockedFingersRef.current;
    if (snapshot.length < 2) {
      resetArena();
      return;
    }

    let cancelled = false;
    const ac = new AbortController();
    let spinIdx = 0;
    const waitingInterval = window.setInterval(() => {
      spinIdx = (spinIdx + 1) % snapshot.length;
      setHighlightIdx(spinIdx);
      playClick(700 + (spinIdx % 4) * 55);
    }, 95);

    (async () => {
      try {
        const resp = await generateSignedInteger(0, snapshot.length - 1, { signal: ac.signal });
        if (cancelled) return;
        window.clearInterval(waitingInterval);

        const winIdx = resp.data[0] ?? 0;
        const steps = buildFingerJumpSteps(snapshot.length, spinIdx, winIdx);

        for (const step of steps) {
          if (cancelled) return;
          setHighlightIdx(step.fingerIndex);
          playClick(760);
          await new Promise((r) => setTimeout(r, step.delayMs));
        }

        if (cancelled) return;
        setWinnerIdx(winIdx);
        setHighlightIdx(winIdx);
        setArenaPhase('winner');
        playRevealChord();

        const winFinger = snapshot[winIdx];
        const seq = seqRef.current++;
        setRecords((prev) => [
          {
            id: `finger-${Date.now()}-${seq}`,
            seqNumber: seq,
            participantCount: snapshot.length,
            winnerNumber: winFinger.slotLabel,
            winnerColor: winFinger.palette.primary,
            resp,
          },
          ...prev,
        ]);
      } catch (err) {
        window.clearInterval(waitingInterval);
        if (cancelled || isRequestAbortedError(err)) return;
        setError(err instanceof Error ? err.message : String(err));
        setArenaPhase('waiting');
      }
    })();

    return () => {
      cancelled = true;
      ac.abort();
      window.clearInterval(waitingInterval);
    };
  }, [arenaOpen, arenaPhase]);

  useEffect(() => {
    if (!arenaOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      playClick(600);
      setArenaOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [arenaOpen]);

  const displayedFingers = arenaPhase === 'jumping' || arenaPhase === 'winner' ? lockedFingersRef.current : fingers;
  const activeFocusFinger =
    highlightIdx !== null ? displayedFingers[highlightIdx] ?? null : null;

  return (
    <div className="space-y-4">
      <div className="skin-card p-5 space-y-4">
        <div className="skin-well p-5 text-center space-y-3">
          <div
            className="w-14 h-14 rounded-full mx-auto flex items-center justify-center"
            style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}
          >
            <Fingerprint className="w-7 h-7" />
          </div>
          <div className="space-y-1">
            <h3 className="font-display font-bold text-lg">多指触控决胜</h3>
            <p className="text-xs sm:text-sm max-w-md mx-auto leading-relaxed" style={{ color: 'var(--fg-muted)' }}>
              聚会谁买单？进入全屏触控台，每人按下一根手指，<strong>满 2 指及以上自动开启 3 秒倒计时</strong>，由大气随机数选出唯一天选之指！
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            playClick(780);
            resetArena();
            setArenaOpen(true);
          }}
          className="skin-btn-primary w-full py-3 text-base flex items-center justify-center gap-2"
        >
          <Fingerprint className="w-5 h-5" />
          <span>开启全屏多指决胜舞台</span>
        </button>
      </div>

      {/* History List */}
      <div className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <span className="text-sm font-bold">决胜记录 ({records.length})</span>
          {records.length > 0 && (
            <button
              type="button"
              onClick={() => {
                playClick(520);
                setRecords([]);
                seqRef.current = 1;
              }}
              className="skin-btn-ghost px-2.5 py-1 text-xs inline-flex items-center gap-1"
              style={{ color: 'var(--danger)' }}
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>清空</span>
            </button>
          )}
        </div>

        {records.map((rec, idx) => (
          <SignatureCard
            key={rec.id}
            seqNumber={rec.seqNumber}
            badge={`${rec.participantCount} 指决胜`}
            meta={rec.resp}
            highlight={idx === 0}
            onDelete={() => setRecords((prev) => prev.filter((x) => x.id !== rec.id))}
          >
            <div className="skin-well p-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span
                  className="w-7 h-7 rounded-full flex items-center justify-center text-white text-xs font-mono-num font-bold shadow-sm"
                  style={{ backgroundColor: rec.winnerColor }}
                >
                  {rec.winnerNumber}
                </span>
                <span className="font-bold text-base">
                  {rec.winnerNumber} 号触点天选胜出
                </span>
              </div>
              <span className="text-xs font-mono-num" style={{ color: 'var(--fg-muted)' }}>
                1 / {rec.participantCount}
              </span>
            </div>
          </SignatureCard>
        ))}
      </div>

      {/* High-FPS Immersive Full-Screen Multi-Touch Arena */}
      {arenaOpen && (
        <div
          ref={arenaRef}
          onTouchStart={syncTouches}
          onTouchMove={syncTouches}
          onTouchEnd={syncTouches}
          onTouchCancel={syncTouches}
          onClick={handleDesktopClick}
          className="fixed inset-0 z-50 text-white select-none overflow-hidden"
          style={{
            touchAction: 'none',
            background: 'radial-gradient(circle at 50% 45%, #11131f 0%, #07080f 65%, #030408 100%)',
          }}
        >
          {/* Ambient Dynamic Stage Glow (GPU-composited color wash following active spotlight / winner) */}
          {activeFocusFinger && (
            <div
              className="pointer-events-none absolute top-0 left-0 w-[340px] h-[340px] -ml-[170px] -mt-[170px] rounded-full transition-opacity duration-300"
              style={{
                transform: `translate3d(${activeFocusFinger.x}px, ${activeFocusFinger.y}px, 0) scale(${
                  arenaPhase === 'winner' ? 1.85 : 1.05
                })`,
                opacity: arenaPhase === 'winner' ? 0.55 : 0.34,
                background: `radial-gradient(circle, ${activeFocusFinger.palette.primary} 0%, ${activeFocusFinger.palette.secondary}44 42%, transparent 72%)`,
                willChange: 'transform, opacity',
              }}
            />
          )}

          {/* Top Floating HUD */}
          <div
            className="absolute top-0 inset-x-0 pt-safe px-4 z-20 flex items-center justify-between pointer-events-auto"
            onTouchStart={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mt-3 px-3.5 py-1.5 rounded-full bg-white/10 backdrop-blur-md text-xs font-semibold flex items-center gap-2 border border-white/10">
              <span
                className="w-2 h-2 rounded-full animate-pulse"
                style={{
                  backgroundColor:
                    arenaPhase === 'winner' && activeFocusFinger
                      ? activeFocusFinger.palette.primary
                      : '#34d399',
                }}
              />
              <span>
                {arenaPhase === 'waiting'
                  ? `请将至少 2 根手指按住屏幕（当前 ${displayedFingers.length} 指，桌面端可点击添加触点）`
                  : arenaPhase === 'countdown' ? (
                      <>
                        保持不动！<span ref={countdownHudRef} className="font-mono-num font-bold">3.0s</span> 后锁定采样
                      </>
                    )
                  : arenaPhase === 'jumping'
                    ? '正在由大气随机数决胜…'
                    : `🎉 ${displayedFingers[winnerIdx ?? 0]?.slotLabel ?? 1} 号触点获胜！`}
              </span>
            </div>

            <div className="mt-3 flex items-center gap-2">
              {arenaPhase === 'jumping' ? (
                <button
                  type="button"
                  onClick={() => {
                    playClick(600);
                    resetArena();
                  }}
                  className="px-3 py-1.5 rounded-full bg-white/15 hover:bg-white/25 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>中止请求</span>
                </button>
              ) : (
                (arenaPhase === 'winner' || displayedFingers.length > 0) && (
                  <button
                    type="button"
                    onClick={() => {
                      playClick(680);
                      resetArena();
                    }}
                    className="px-3 py-1.5 rounded-full bg-white/15 hover:bg-white/25 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>{arenaPhase === 'winner' ? '已保存 · 再来一局' : '重置重来'}</span>
                  </button>
                )
              )}
              <button
                type="button"
                onClick={() => {
                  playClick(600);
                  setArenaOpen(false);
                }}
                className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"
                aria-label="退出全屏舞台"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Center 60-120Hz Smooth Countdown Ring */}
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            {arenaPhase === 'countdown' && (
              <div className="relative w-40 h-40 flex items-center justify-center">
                <svg viewBox="0 0 120 120" className="w-full h-full -rotate-90">
                  <defs>
                    <linearGradient id="fingerCountdownGrad" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stopColor="#38bdf8" />
                      <stop offset="50%" stopColor="#34d399" />
                      <stop offset="100%" stopColor="#f472b6" />
                    </linearGradient>
                  </defs>
                  <circle cx="60" cy="60" r={RING_RADIUS} fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="6" />
                  <circle
                    ref={countdownCircleRef}
                    cx="60"
                    cy="60"
                    r={RING_RADIUS}
                    fill="none"
                    stroke="url(#fingerCountdownGrad)"
                    strokeWidth="6.5"
                    strokeLinecap="round"
                    strokeDasharray={RING_CIRCUMFERENCE}
                    strokeDashoffset={0}
                  />
                </svg>
                <span className="absolute font-mono-num text-4xl font-black tracking-tight text-white">
                  {countdownSec}
                </span>
              </div>
            )}

            {error && (
              <div className="px-4 py-3 rounded-xl bg-red-950/90 border border-red-500 text-red-200 text-xs flex items-start gap-2 w-full max-w-[calc(100%-2rem)] sm:max-w-sm min-w-0 overflow-hidden">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span className="min-w-0 flex-1 break-words [overflow-wrap:anywhere]">{error}</span>
              </div>
            )}
          </div>

          {/* GPU-Composited Multi-Ring Luminous Finger Auras */}
          {displayedFingers.map((pt, idx) => {
            const isHighlighted = highlightIdx === idx;
            const isWinner = arenaPhase === 'winner' && winnerIdx === idx;
            const isEliminated = arenaPhase === 'winner' && winnerIdx !== idx;
            const { primary, secondary } = pt.palette;
            const ringScale = isWinner ? 1.32 : isHighlighted ? 1.16 : isEliminated ? 0.68 : 1;

            return (
              <div
                key={pt.id}
                ref={(el) => {
                  if (el) fingerNodeRefs.current.set(pt.id, el);
                  else fingerNodeRefs.current.delete(pt.id);
                }}
                className="absolute top-0 left-0 pointer-events-none"
                style={{
                  transform: `translate3d(${pt.x}px, ${pt.y}px, 0)`,
                  willChange: 'transform',
                }}
              >
                {/* Centered 128x128 GPU-scaled aura assembly */}
                <div
                  className="relative w-32 h-32 -ml-16 -mt-16 flex items-center justify-center transition-[transform,opacity] duration-200 ease-out"
                  style={{
                    transform: `scale(${ringScale})`,
                    opacity: isEliminated ? 0.2 : 1,
                    willChange: 'transform, opacity',
                  }}
                >
                  {/* Winner Expanding Shockwave Rings */}
                  {isWinner && (
                    <>
                      <div
                        className="absolute inset-2 rounded-full finger-shockwave"
                        style={{ border: `2.5px solid ${primary}` }}
                      />
                      <div
                        className="absolute inset-2 rounded-full finger-shockwave"
                        style={{
                          border: `2px solid ${secondary}`,
                          animationDelay: '0.45s',
                        }}
                      />
                    </>
                  )}

                  {/* Breathing Pulse Ripple (active during waiting / countdown / highlight) */}
                  {!isEliminated && (
                    <div
                      className="absolute inset-3 rounded-full finger-ripple"
                      style={{
                        border: `2px solid ${isHighlighted || isWinner ? '#ffffff' : primary}`,
                      }}
                    />
                  )}

                  {/* Soft Luminous Glow Core */}
                  <div
                    className="absolute inset-2 rounded-full"
                    style={{
                      background: `radial-gradient(circle, ${primary}66 0%, ${secondary}28 52%, transparent 74%)`,
                    }}
                  />

                  {/* Outer Rotating Segmented Gradient Orbit Ring */}
                  <svg
                    viewBox="0 0 120 120"
                    className="absolute inset-0 w-full h-full finger-orbit-cw"
                  >
                    <circle
                      cx="60"
                      cy="60"
                      r="52"
                      fill="none"
                      stroke={isEliminated ? '#52525b' : primary}
                      strokeWidth={isHighlighted || isWinner ? '4' : '3'}
                      strokeLinecap="round"
                      strokeDasharray="68 24 22 24"
                    />
                  </svg>

                  {/* Inner Counter-Rotating Accent Ring */}
                  <svg
                    viewBox="0 0 120 120"
                    className="absolute inset-0 w-full h-full finger-orbit-ccw"
                  >
                    <circle
                      cx="60"
                      cy="60"
                      r="41"
                      fill="none"
                      stroke={isEliminated ? '#3f3f46' : secondary}
                      strokeWidth="2.4"
                      strokeLinecap="round"
                      strokeDasharray="36 28"
                      opacity="0.9"
                    />
                  </svg>

                  {/* Center Tactile Dual-Tone Orb */}
                  <div
                    className="relative w-14 h-14 rounded-full flex items-center justify-center font-mono-num font-black text-lg text-white"
                    style={{
                      background: isEliminated
                        ? '#3f3f46'
                        : `linear-gradient(135deg, ${primary} 0%, ${secondary} 100%)`,
                      border: isHighlighted || isWinner ? '2.5px solid #ffffff' : '1.5px solid rgba(255,255,255,0.45)',
                    }}
                  >
                    {isWinner ? `👑${pt.slotLabel}` : pt.slotLabel}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
