import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, Fingerprint, RotateCcw, Trash2, X } from 'lucide-react';
import {
  buildFingerJumpSteps,
  generateSignedInteger,
  type SignedIntegersResponse,
} from '../../utils/randomSigned';
import { SignatureCard } from '../SignatureCard';
import { playClick, playRevealChord } from '../../utils/sound';

interface FingerPoint {
  id: number;
  x: number;
  y: number;
  color: string;
  slotLabel: number;
}

const FINGER_COLORS = [
  '#f43f5e',
  '#3b82f6',
  '#10b981',
  '#f59e0b',
  '#a855f7',
  '#06b6d4',
  '#ec4899',
  '#84cc16',
  '#f97316',
  '#6366f1',
];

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
  const [countdownMs, setCountdownMs] = useState(3000);
  const [highlightIdx, setHighlightIdx] = useState<number | null>(null);
  const [winnerIdx, setWinnerIdx] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [records, setRecords] = useState<FingerRecord[]>([]);
  const seqRef = useRef(1);
  const colorMapRef = useRef<Map<number, { color: string; label: number }>>(new Map());
  const nextLabelRef = useRef(1);
  const lockedFingersRef = useRef<FingerPoint[]>([]);
  const arenaRef = useRef<HTMLDivElement | null>(null);

  const resetArena = () => {
    setFingers([]);
    setArenaPhase('waiting');
    setCountdownMs(3000);
    setHighlightIdx(null);
    setWinnerIdx(null);
    setError(null);
    colorMapRef.current.clear();
    nextLabelRef.current = 1;
  };

  // Authoritative TouchList synchronization (eliminates ghost touch points on iOS/Android)
  const syncTouches = (e: React.TouchEvent<HTMLDivElement>) => {
    if (arenaPhase === 'jumping' || arenaPhase === 'winner') return;
    const rect = arenaRef.current?.getBoundingClientRect();
    if (!rect) return;

    const activeIds = new Set<number>();
    const nextPoints: FingerPoint[] = [];

    for (let i = 0; i < e.touches.length; i++) {
      const t = e.touches[i];
      activeIds.add(t.identifier);
      let assigned = colorMapRef.current.get(t.identifier);
      if (!assigned) {
        const label = nextLabelRef.current++;
        assigned = {
          color: FINGER_COLORS[(label - 1) % FINGER_COLORS.length],
          label,
        };
        colorMapRef.current.set(t.identifier, assigned);
        playClick(640 + (label % 5) * 60);
      }
      nextPoints.push({
        id: t.identifier,
        x: t.clientX - rect.left,
        y: t.clientY - rect.top,
        color: assigned.color,
        slotLabel: assigned.label,
      });
    }

    // Prune lifted touches from map
    Array.from(colorMapRef.current.keys()).forEach((id) => {
      if (!activeIds.has(id)) {
        colorMapRef.current.delete(id);
      }
    });

    setFingers(nextPoints);

    if (nextPoints.length >= 2) {
      // If count changed, restart 3s countdown cleanly
      if (nextPoints.length !== fingers.length || arenaPhase !== 'countdown') {
        setArenaPhase('countdown');
        setCountdownMs(3000);
      }
    } else {
      setArenaPhase('waiting');
      setCountdownMs(3000);
    }
  };

  // Desktop Click Simulation Support (so desktop mouse users can also add virtual finger points to play!)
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
      color: FINGER_COLORS[(label - 1) % FINGER_COLORS.length],
      slotLabel: label,
    };
    playClick(720);
    const updated = [...fingers, pt];
    setFingers(updated);
    if (updated.length >= 2) {
      setArenaPhase('countdown');
      setCountdownMs(3000);
    }
  };

  // 3.0s Countdown Timer
  useEffect(() => {
    if (!arenaOpen || arenaPhase !== 'countdown') return;
    if (fingers.length < 2) {
      setArenaPhase('waiting');
      return;
    }

    const started = Date.now();
    const duration = 3000;
    const timer = window.setInterval(() => {
      const rem = Math.max(0, duration - (Date.now() - started));
      setCountdownMs(rem);
      if (rem <= 0) {
        window.clearInterval(timer);
        lockedFingersRef.current = [...fingers];
        setArenaPhase('jumping');
      }
    }, 40);

    return () => window.clearInterval(timer);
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
    let spinIdx = 0;
    const waitingInterval = window.setInterval(() => {
      spinIdx = (spinIdx + 1) % snapshot.length;
      setHighlightIdx(spinIdx);
      playClick(700 + (spinIdx % 4) * 50);
    }, 105);

    (async () => {
      try {
        const resp = await generateSignedInteger(0, snapshot.length - 1);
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
            winnerColor: winFinger.color,
            resp,
          },
          ...prev,
        ]);
      } catch (err) {
        window.clearInterval(waitingInterval);
        if (!cancelled) {
          setError(err instanceof Error ? err.message : String(err));
          setArenaPhase('waiting');
        }
      }
    })();

    return () => {
      cancelled = true;
      window.clearInterval(waitingInterval);
    };
  }, [arenaOpen, arenaPhase]);

  const displayedFingers = arenaPhase === 'jumping' || arenaPhase === 'winner' ? lockedFingersRef.current : fingers;
  const countdownRatio = countdownMs / 3000;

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
            <h3 className="font-display font-bold text-lg">多指触控真随机决胜</h3>
            <p className="text-xs sm:text-sm max-w-md mx-auto leading-relaxed" style={{ color: 'var(--fg-muted)' }}>
              聚会谁买单？进入全屏触控台，每人按下一根手指，<strong>满 2 指及以上自动开启 3 秒倒计时</strong>，由 RANDOM.ORG 选出唯一天选之指！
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

      {/* Immersive Full-Screen Multi-Touch Arena */}
      {arenaOpen && (
        <div
          ref={arenaRef}
          onTouchStart={syncTouches}
          onTouchMove={syncTouches}
          onTouchEnd={syncTouches}
          onTouchCancel={syncTouches}
          onClick={handleDesktopClick}
          className="fixed inset-0 z-50 bg-zinc-950 text-white select-none overflow-hidden"
          style={{ touchAction: 'none' }}
        >
          {/* Top Floating HUD (stop propagation so exit/reset buttons work cleanly) */}
          <div
            className="absolute top-0 inset-x-0 pt-safe px-4 z-20 flex items-center justify-between pointer-events-auto"
            onTouchStart={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mt-3 px-3.5 py-1.5 rounded-full bg-white/10 backdrop-blur-md text-xs font-semibold flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>
                {arenaPhase === 'waiting'
                  ? `请将至少 2 根手指按住屏幕（当前 ${displayedFingers.length} 指，桌面端可点击添加触点）`
                  : arenaPhase === 'countdown'
                    ? `保持不动！${(countdownMs / 1000).toFixed(1)}s 后锁定采样`
                    : arenaPhase === 'jumping'
                      ? '正在请求 RANDOM.ORG 决胜…'
                      : `🎉 ${displayedFingers[winnerIdx ?? 0]?.slotLabel ?? 1} 号触点获胜！`}
              </span>
            </div>

            <div className="mt-3 flex items-center gap-2">
              {(arenaPhase === 'winner' || displayedFingers.length > 0) && (
                <button
                  type="button"
                  onClick={() => {
                    playClick(680);
                    resetArena();
                  }}
                  className="px-3 py-1.5 rounded-full bg-white/15 hover:bg-white/25 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>再来一局</span>
                </button>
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

          {/* Center Countdown Ring Watermark */}
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            {arenaPhase === 'countdown' && (
              <div className="relative w-36 h-36 flex items-center justify-center">
                <svg viewBox="0 0 120 120" className="w-full h-full -rotate-90">
                  <circle cx="60" cy="60" r="52" fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="6" />
                  <circle
                    cx="60"
                    cy="60"
                    r="52"
                    fill="none"
                    stroke="#34d399"
                    strokeWidth="6"
                    strokeLinecap="round"
                    strokeDasharray={2 * Math.PI * 52}
                    strokeDashoffset={2 * Math.PI * 52 * (1 - countdownRatio)}
                  />
                </svg>
                <span className="absolute font-mono-num text-3xl font-bold">
                  {Math.ceil(countdownMs / 1000)}
                </span>
              </div>
            )}

            {error && (
              <div className="px-4 py-3 rounded-xl bg-red-950/90 border border-red-500 text-red-200 text-xs flex items-center gap-2 max-w-sm">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}
          </div>

          {/* Finger Touch Halos */}
          {displayedFingers.map((pt, idx) => {
            const isHighlighted = highlightIdx === idx;
            const isWinner = arenaPhase === 'winner' && winnerIdx === idx;
            const isEliminated = arenaPhase === 'winner' && winnerIdx !== idx;

            return (
              <div
                key={pt.id}
                className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none transition-opacity duration-300"
                style={{
                  left: `${pt.x}px`,
                  top: `${pt.y}px`,
                  opacity: isEliminated ? 0.26 : 1,
                }}
              >
                {/* Outer Pulse Ring */}
                <div
                  className={`rounded-full flex items-center justify-center transition-all duration-150 ${
                    isWinner ? 'w-34 h-34 animate-pulse' : isHighlighted ? 'w-28 h-28' : 'w-24 h-24'
                  }`}
                  style={{
                    border: `4px solid ${isEliminated ? '#52525b' : pt.color}`,
                    boxShadow:
                      isWinner || isHighlighted
                        ? `0 0 32px ${pt.color}, inset 0 0 18px ${pt.color}`
                        : `0 0 14px ${pt.color}66`,
                    background: isWinner ? `${pt.color}33` : 'rgba(255,255,255,0.04)',
                  }}
                >
                  <div
                    className="w-12 h-12 rounded-full flex items-center justify-center font-mono-num font-black text-base shadow-lg"
                    style={{
                      backgroundColor: isEliminated ? '#3f3f46' : pt.color,
                      color: '#ffffff',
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
