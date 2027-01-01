import React, { useEffect, useId, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AlertCircle, Box, FastForward, Layers, Smartphone, Sparkles, Trash2, X } from 'lucide-react';
import {
  formatDiceResult,
  formatLocalTime,
  generateSignedIntegers,
  isRequestAbortedError,
  type SignedIntegersResponse,
} from '../../utils/randomSigned';
import {
  requestDeviceMotionPermission,
  type SensorPermissionState,
} from '../../utils/dicePhysics';
import { DieVisual, type VisualDimension } from './Die3D';
import { SignatureCard } from '../SignatureCard';
import { playClick, playDiceTick, playRevealChord } from '../../utils/sound';

import ManualDiceArena from './ManualDiceArena';

class ManualArenaErrorBoundary extends React.Component<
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
        <div className="fixed inset-0 z-50 bg-[#090d0b] text-white flex flex-col items-center justify-center px-6 text-center gap-4">
          <div className="text-base font-bold text-amber-200">3D 物理骰盅加载异常</div>
          <p className="text-xs text-white/70 max-w-xs leading-relaxed">
            当前页面渲染遇到异常，请点击下方按钮返回。
          </p>
          <button
            type="button"
            onClick={this.props.onClose}
            className="px-5 py-2.5 rounded-xl bg-amber-400 text-zinc-950 font-bold text-sm cursor-pointer"
          >
            返回摇骰子
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

interface DiceRecord {
  id: string;
  seqNumber: number;
  rolls: number[];
  dimension: VisualDimension;
  manual: boolean;
  localTime: string;
  resp?: SignedIntegersResponse;
}

type CupPhase = 'placing' | 'covering' | 'shaking' | 'lifting' | 'done';

/**
 * 拟物侧视角「手握皮革镶铜骰盅」（源自归档 v1 精细解剖手型，强化皮革缝线与黄铜光影）：
 * 虎口跨过盅顶、远端三指扣住左壁、前景食指与大拇指环抱盅身，配白衬衫袖口与深色西装袖管。
 */
const SkeuomorphicHandCup: React.FC = () => {
  const uid = useId().replace(/:/g, '');

  return (
    <svg
      className="w-full h-full block select-none overflow-visible"
      viewBox="0 0 240 175"
      fill="none"
      aria-hidden="true"
      style={{ filter: 'drop-shadow(0 14px 20px rgba(0,0,0,0.44))' }}
    >
      <defs>
        {/* 皮革盅身圆柱明暗渐变 */}
        <linearGradient id={`cupBody-${uid}`} x1="52" y1="80" x2="136" y2="152" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#4c3122" />
          <stop offset="34%" stopColor="#2f1d14" />
          <stop offset="68%" stopColor="#5b3b29" />
          <stop offset="100%" stopColor="#1b110c" />
        </linearGradient>
        {/* 盅口拉丝黄铜环 */}
        <linearGradient id={`cupGold-${uid}`} x1="50" y1="140" x2="136" y2="150" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#9c6b1c" />
          <stop offset="35%" stopColor="#fde68a" />
          <stop offset="70%" stopColor="#d99b2e" />
          <stop offset="100%" stopColor="#71470c" />
        </linearGradient>
        {/* 写实暖肤色渐变 */}
        <linearGradient id={`cupSkin-${uid}`} x1="65" y1="58" x2="170" y2="125" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ffc79c" />
          <stop offset="55%" stopColor="#f8b080" />
          <stop offset="100%" stopColor="#e89462" />
        </linearGradient>
      </defs>

      {/* 摇晃时的动感速度弧线（仅在 is-shaking 阶段由 CSS 显现） */}
      <g className="shake-waves" strokeLinecap="round" fill="none">
        <path d="M 80 44 C 46 54, 24 82, 24 122" stroke="#fde68a" strokeWidth="2.4" opacity="0.9" />
        <path d="M 24 78 C 16 94, 16 112, 21 128" stroke="#f59e0b" strokeWidth="2.2" opacity="0.85" />
        <path d="M 145 132 C 150 142, 148 153, 138 160" stroke="#fde68a" strokeWidth="2.2" opacity="0.85" />
      </g>

      {/* 远端扣住骰盅左壁的三根指尖（中指 / 无名指 / 小指依次递减） */}
      <g stroke="#6b341f" strokeWidth="1.2" strokeLinejoin="round">
        <path d="M 98 72 L 132 76 L 132 96 L 106 96 Z" fill="#c26843" stroke="none" />
        <path d="M 55 120 C 46 121, 43 127, 46 132 C 49 135, 55 134, 58 131 Z" fill="#d97f57" />
        <path d="M 56 106 C 44 107, 41 115, 45 121 C 49 124, 56 123, 59 119 Z" fill="#e68d65" />
        <path d="M 58 90 C 45 92, 41 101, 45 108 C 49 112, 57 110, 60 105 Z" fill="#f39d73" />
      </g>

      {/* 拟物皮革镶铜骰盅主体 */}
      <g>
        <ellipse cx="92" cy="81" rx="31" ry="6" fill="#24150e" stroke={`url(#cupGold-${uid})`} strokeWidth="2.4" />
        <path
          d="M 61 81 C 61 77, 123 77, 123 81 L 135 144 C 135 152, 51 152, 51 144 Z"
          fill={`url(#cupBody-${uid})`}
          stroke="#190e09"
          strokeWidth="1.3"
        />
        {/* 左侧圆柱高光与细腻皮质缝线 */}
        <path d="M 67 82 L 59 138 L 69 137 L 75 81 Z" fill="rgba(255,232,204,0.14)" />
        <path d="M 79 84 L 74 134" stroke="#d99b43" strokeOpacity="0.4" strokeWidth="1.1" strokeDasharray="3 3" />
        {/* 盅口厚重黄铜压边 */}
        <path
          d="M 50 142 C 50 132, 136 132, 136 142 L 136 149 C 136 159, 50 159, 50 149 Z"
          fill={`url(#cupGold-${uid})`}
          stroke="#6b420c"
          strokeWidth="1.1"
        />
        <ellipse cx="93" cy="150" rx="37" ry="7.2" fill="#170d08" stroke="#8a5a14" strokeWidth="1" />
        {/* 手指投射在盅身的自然阴影 */}
        <path d="M 88 106 C 85 115, 92 122, 108 120 L 129 113 L 125 96 Z" fill="rgba(10,6,4,0.34)" />
      </g>

      {/* 前景右手（食指横跨盅顶 + 大拇指斜按盅前 + 双色白衬衫与西装袖口） */}
      <g>
        <path
          d="M 179 73
             C 162 71, 142 64, 120 59
             C 108 57, 94 59, 74 62
             C 66 63, 56 71, 42 84
             C 36 89, 38 95, 45 94
             C 53 93, 61 84, 68 78
             C 78 74, 102 72, 118 76
             C 127 79, 131 85, 127 91
             C 120 97, 106 100, 95 104
             C 87 107, 86 116, 94 118
             C 104 120, 116 115, 126 111
             C 140 110, 154 111, 165 108
             L 176 109
             Z"
          fill={`url(#cupSkin-${uid})`}
          stroke="#6b341f"
          strokeWidth="1.3"
          strokeLinejoin="round"
        />
        {/* 手背与食指高光 */}
        <path
          d="M 178 75 C 160 73, 140 66, 118 61 C 106 59, 92 61, 74 64 C 66 65, 56 73, 43 86"
          stroke="#ffe5ce"
          strokeWidth="2.1"
          strokeLinecap="round"
          fill="none"
        />
        {/* 食指下沿与手掌底侧自然阴影 */}
        <path
          d="M 45 93 C 53 92, 61 83, 68 77 C 78 73, 104 71, 120 75 C 129 78, 133 85, 127 91 L 122 89 C 125 83, 120 78, 108 76 C 92 74, 76 76, 67 81 C 59 87, 52 94, 45 93 Z"
          fill="#d97c54"
        />
        <path
          d="M 95 117 C 105 119, 117 114, 127 110 C 141 109, 155 110, 165 106 L 176 107 L 176 109 L 165 108 C 154 111, 140 110, 126 111 C 116 115, 104 120, 95 117 Z"
          fill="#d97c54"
        />
        {/* 拇指甲盖与指节细节 */}
        <path
          d="M 91 110 C 91 106, 96 105, 101 106 C 102 110, 101 114, 96 115 C 92 115, 90 113, 91 110 Z"
          fill="#ffdcc2"
          stroke="#c9744d"
          strokeWidth="0.9"
        />
        <path d="M 111 99 C 113 102, 114 106, 113 109" stroke="#c9744d" strokeWidth="1.1" strokeLinecap="round" />

        {/* 白衬衫袖口 + 深炭灰西装袖管 */}
        <path d="M 179 69 L 191 70 L 188 99 L 175 98 Z" fill="#f8fafc" />
        <path d="M 175 98 L 188 99 L 186 117 L 173 116 Z" fill="#cbd5e1" />
        <path d="M 179 69 L 191 70 L 186 117 L 173 116 Z" stroke="#64748b" strokeWidth="1.2" strokeLinejoin="round" fill="none" />
        <path d="M 191 67 L 238 70 L 238 100 L 188 99 Z" fill="#27272a" />
        <path d="M 188 99 L 238 100 L 238 126 L 185 122 Z" fill="#18181b" />
        <path d="M 238 70 L 191 67 L 185 122 L 238 126" stroke="#09090b" strokeWidth="1.2" strokeLinejoin="round" fill="none" />
      </g>
    </svg>
  );
};

const FELT_TRAY_STYLE: React.CSSProperties = {
  background:
    'radial-gradient(ellipse at 50% 35%, #1f6045 0%, #144431 62%, #0b2a1e 100%)',
  boxShadow:
    'inset 0 4px 18px rgba(0,0,0,0.58), inset 0 0 0 3px rgba(180,132,62,0.35), 0 6px 18px rgba(0,0,0,0.22)',
  border: '1px solid rgba(146, 102, 43, 0.5)',
};

/**
 * 统一骰子排布（待机、动画、结果与 3D/2D 模式完全一致）：
 * - 手机端（< sm）：1/2/3 一排，4 颗 2+2，5 颗 3+2，6 颗 3+3；
 * - 电脑端（sm+）：1–6 颗全部单行排列。
 */
const DiceGrid: React.FC<{
  values: number[];
  dimension: VisualDimension;
  size?: 'sm' | 'md' | 'lg';
  wideGap?: boolean;
}> = ({ values, dimension, size = 'md', wideGap = false }) => {
  const firstRowCount = values.length <= 3 ? values.length : values.length === 4 ? 2 : 3;
  const row1 = values.slice(0, firstRowCount);
  const row2 = values.slice(firstRowCount);
  const gapClass = wideGap
    ? 'gap-x-2 sm:gap-x-3 md:gap-x-5'
    : 'gap-x-2 sm:gap-x-3';

  return (
    <div className={`flex flex-col sm:flex-row items-center justify-center gap-y-3 sm:gap-y-0 ${gapClass}`}>
      <div className={`flex items-center justify-center ${gapClass}`}>
        {row1.map((val, idx) => (
          <DieVisual key={idx} value={val} dimension={dimension} size={size} />
        ))}
      </div>
      {row2.length > 0 && (
        <div className={`flex items-center justify-center ${gapClass}`}>
          {row2.map((val, idx) => (
            <DieVisual key={firstRowCount + idx} value={val} dimension={dimension} size={size} />
          ))}
        </div>
      )}
    </div>
  );
};

export const DiceGame: React.FC = () => {
  const [count, setCount] = useState(2);
  const [dimension, setDimension] = useState<VisualDimension>('3d');
  const [stageValues, setStageValues] = useState<number[]>([1, 2]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [records, setRecords] = useState<DiceRecord[]>([]);
  const seqRef = useRef(1);

  // Manual 3D Physics Cup Arena State (lazy-loaded)
  const [manualArenaOpen, setManualArenaOpen] = useState(false);
  const [sensorPermission, setSensorPermission] = useState<SensorPermissionState>('needs-permission');

  // Dice Cup Modal Stage
  const [modalOpen, setModalOpen] = useState(false);
  const [cupPhase, setCupPhase] = useState<CupPhase>('placing');
  const [modalDiceValues, setModalDiceValues] = useState<number[]>([1, 2]);
  const [pendingRes, setPendingRes] = useState<{ rolls: number[]; resp: SignedIntegersResponse } | null>(null);
  const committedRef = useRef(false);
  const runIdRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);

  // Cancel any in-flight request/timers cleanly on unmount
  useEffect(() => {
    return () => {
      runIdRef.current++;
      abortRef.current?.abort();
      abortRef.current = null;
    };
  }, []);

  const handleAbortAndClose = () => {
    playClick(600);
    runIdRef.current++;
    abortRef.current?.abort();
    abortRef.current = null;
    setLoading(false);
    setPendingRes(null);
    setModalOpen(false);
  };

  useEffect(() => {
    if (!modalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (cupPhase === 'done') {
        playClick(720);
        setModalOpen(false);
      } else {
        handleAbortAndClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modalOpen, cupPhase]);

  const handleSelectCount = (n: number) => {
    playClick(700);
    setCount(n);
    setStageValues(Array.from({ length: n }, (_, i) => i + 1));
  };

  // Rhythmic wooden/ivory dice rattle inside cup during shaking
  useEffect(() => {
    if (!modalOpen || cupPhase !== 'shaking') return;
    playDiceTick();
    const id = window.setInterval(() => {
      playDiceTick();
    }, 125);
    return () => window.clearInterval(id);
  }, [modalOpen, cupPhase]);

  const commitRoll = (payload: { rolls: number[]; resp: SignedIntegersResponse }, dim: VisualDimension) => {
    if (committedRef.current) return;
    committedRef.current = true;
    const seq = seqRef.current++;
    setStageValues(payload.rolls);
    setRecords((prev) => [
      {
        id: `dice-${Date.now()}-${seq}`,
        seqNumber: seq,
        rolls: payload.rolls,
        dimension: dim,
        manual: false,
        localTime: payload.resp.localTime,
        resp: payload.resp,
      },
      ...prev,
    ]);
  };

  const handleOpenManualArena = () => {
    if (loading) return;
    setError(null);
    playClick(780);
    setManualArenaOpen(true);
    // Synchronously request iOS DeviceMotion permission inside user click gesture
    requestDeviceMotionPermission().then((state) => {
      setSensorPermission(state);
    });
  };

  const handleAdoptManualRolls = (rolls: number[]) => {
    const seq = seqRef.current++;
    setStageValues(rolls);
    setRecords((prev) => [
      {
        id: `dice-manual-${Date.now()}-${seq}`,
        seqNumber: seq,
        rolls,
        dimension,
        manual: true,
        localTime: formatLocalTime(),
      },
      ...prev,
    ]);
    setManualArenaOpen(false);
  };

  const handleRoll = async (overrideSnapshot?: number[]) => {
    if (loading) return;
    setError(null);
    playClick(760);

    abortRef.current?.abort();
    const ac = new AbortController();
    abortRef.current = ac;

    const runId = ++runIdRef.current;
    const activeDim = dimension;
    const snapshotDice = [...(overrideSnapshot ?? stageValues)];

    setLoading(true);
    committedRef.current = false;
    setPendingRes(null);
    setModalDiceValues(snapshotDice);
    setCupPhase('placing');
    setModalOpen(true);

    // Start RANDOM.ORG request immediately in parallel with visual cup choreography
    const apiPromise = generateSignedIntegers(count, 1, 6, true, { signal: ac.signal });
    // Prevent unhandled promise rejection if aborted or failed during pre-await animation
    apiPromise.catch(() => {});

    try {
      // Phase 1: Show the exact selected dice resting on the felt tray (360ms)
      await new Promise((r) => setTimeout(r, 360));
      if (runIdRef.current !== runId) return;

      // Phase 2: Hand lowers the leather dice cup from top-right to cover the dice (520ms)
      setCupPhase('covering');
      window.setTimeout(() => {
        if (runIdRef.current === runId) playDiceTick();
      }, 300);
      await new Promise((r) => setTimeout(r, 520));
      if (runIdRef.current !== runId) return;

      // Phase 3: Vigorous shaking while awaiting signed API response (min 920ms)
      setCupPhase('shaking');
      const shakeStartedAt = Date.now();
      const resp = await apiPromise;
      if (runIdRef.current !== runId) return;

      const rolls = resp.data;
      setPendingRes({ rolls, resp });

      const shakeElapsed = Date.now() - shakeStartedAt;
      if (shakeElapsed < 920) {
        await new Promise((r) => setTimeout(r, 920 - shakeElapsed));
      }
      if (runIdRef.current !== runId) return;

      // Swap dice values to true RANDOM.ORG result right before lifting so 3D faces are already settled
      setModalDiceValues(rolls);
      setCupPhase('lifting');
      playDiceTick();
      await new Promise((r) => setTimeout(r, 620));
      if (runIdRef.current !== runId) return;

      // Phase 5: Done
      setCupPhase('done');
      playRevealChord();
      commitRoll({ rolls, resp }, activeDim);
    } catch (err) {
      if (runIdRef.current !== runId || isRequestAbortedError(err)) return;
      setModalOpen(false);
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      if (abortRef.current === ac) {
        abortRef.current = null;
      }
      if (runIdRef.current === runId) {
        setLoading(false);
      }
    }
  };

  const handleSkip = () => {
    if (!pendingRes) return;
    runIdRef.current++;
    playClick(740);
    setModalDiceValues(pendingRes.rolls);
    setCupPhase('done');
    playRevealChord();
    commitRoll(pendingRes, dimension);
    setLoading(false);
  };

  const stageSum = stageValues.reduce((a, b) => a + b, 0);
  const isRevealed = cupPhase === 'lifting' || cupPhase === 'done';

  const phaseTitle =
    cupPhase === 'placing'
      ? `台面已就位（${count} 颗骰子）`
      : cupPhase === 'covering'
        ? '手握骰盅扣下收拢骰子…'
        : cupPhase === 'shaking'
          ? '摇晃骰盅 · 大气随机数摇点中…'
          : cupPhase === 'lifting'
            ? '提盅揭晓中…'
            : '开盅揭晓！';

  return (
    <div className="space-y-4">
      <div className="skin-card p-4 sm:p-5 space-y-4">
        {/* Controls Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-xs font-bold mr-1" style={{ color: 'var(--fg-secondary)' }}>
              骰子数量：
            </span>
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => handleSelectCount(n)}
                className={`w-8 h-8 text-xs font-mono-num font-bold cursor-pointer ${
                  count === n ? 'skin-btn-primary' : 'skin-btn-ghost'
                }`}
              >
                {n}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              playClick(680);
              setDimension((d) => (d === '3d' ? '2d' : '3d'));
            }}
            className="skin-btn-ghost px-3 py-1.5 text-xs inline-flex items-center gap-1.5"
          >
            {dimension === '3d' ? <Box className="w-3.5 h-3.5" /> : <Layers className="w-3.5 h-3.5" />}
            <span>{dimension === '3d' ? '3D 立体骰子' : '2D 平面骰子'}</span>
          </button>
        </div>

        {/* Realistic Casino Felt Dice Tray Stage */}
        <div
          className="rounded-2xl p-4 sm:p-6 flex flex-col items-center justify-center gap-4 min-h-[172px]"
          style={FELT_TRAY_STYLE}
        >
          <DiceGrid values={stageValues} dimension={dimension} size="md" wideGap={true} />
          <span
            className="text-xs font-mono-num px-3 py-1 rounded-full font-semibold"
            style={{
              background: 'rgba(0, 0, 0, 0.36)',
              color: '#fef3c7',
              border: '1px solid rgba(251, 191, 36, 0.28)',
            }}
          >
            当前台面合计 {stageSum} 点
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
          <button
            type="button"
            disabled={loading}
            onClick={() => void handleRoll()}
            className="sm:col-span-7 skin-btn-primary py-3 px-4 text-base flex items-center justify-center gap-2"
          >
            <Sparkles className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            <span>{loading ? '骰盅摇晃采样中…' : `扣盅摇骰（${count} 颗）`}</span>
          </button>

          <button
            type="button"
            disabled={loading}
            onClick={handleOpenManualArena}
            className="sm:col-span-5 skin-btn-ghost py-3 px-4 text-sm sm:text-base font-bold flex items-center justify-center gap-2"
          >
            <Smartphone className="w-4 h-4" style={{ color: 'var(--accent)' }} />
            <span>手动摇骰 · 3D 物理</span>
          </button>
        </div>

        {error && (
          <div className="w-full min-w-0 max-w-full overflow-hidden text-xs sm:text-sm flex items-start gap-2" style={{ color: 'var(--danger)' }}>
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span className="min-w-0 flex-1 break-words [overflow-wrap:anywhere]">{error}</span>
          </div>
        )}
      </div>

      {/* History List */}
      <div className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <span className="text-sm font-bold">投掷记录 ({records.length})</span>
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

        {records.map((rec, idx) => {
          const sum = rec.rolls.reduce((a, b) => a + b, 0);
          return (
            <SignatureCard
              key={rec.id}
              seqNumber={rec.seqNumber}
              badge={`${rec.rolls.length} 颗骰子`}
              subtitle={formatDiceResult(rec.rolls)}
              meta={rec.resp}
              timeLabel={rec.localTime}
              manualBadge="自选"
              manualNote="3D 物理手动摇骰 · 无需签名验签"
              highlight={idx === 0}
              onDelete={() => setRecords((prev) => prev.filter((x) => x.id !== rec.id))}
            >
              <div className="skin-well p-3 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  {rec.rolls.map((v, i) => (
                    <DieVisual key={i} value={v} dimension={rec.dimension} size="sm" />
                  ))}
                </div>
                <span className="skin-badge px-2.5 py-1 text-xs font-mono-num font-bold">
                  合计 {sum} 点
                </span>
              </div>
            </SignatureCard>
          );
        })}
      </div>

      {/* Realistic Skeuomorphic Dice Cup Modal (Single-Rig CSS Keyframe Choreography) */}
      <AnimatePresence>
        {modalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/70 backdrop-blur-xs"
              onClick={() => {
                if (cupPhase === 'done') setModalOpen(false);
              }}
            />

            <motion.div
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="relative z-10 w-full max-w-md sm:max-w-[580px] skin-card p-4 sm:p-6 text-center space-y-5"
            >
              <button
                type="button"
                onClick={() => {
                  if (cupPhase === 'done') {
                    playClick(720);
                    setModalOpen(false);
                  } else {
                    handleAbortAndClose();
                  }
                }}
                className="skin-btn-ghost absolute top-3.5 right-3.5 w-8 h-8 flex items-center justify-center"
                aria-label={cupPhase === 'done' ? '关闭弹窗' : '中止请求并关闭'}
              >
                <X className="w-4 h-4" />
              </button>

              <div className="text-sm font-bold px-8">{phaseTitle}</div>

              {/* Green Baize Felt Stage */}
              <div
                className={`dice-stage is-${cupPhase} rounded-2xl h-[276px] sm:h-[256px] px-3 sm:px-5 pb-9 pt-5 flex flex-col items-center justify-end relative overflow-hidden`}
                style={FELT_TRAY_STYLE}
              >
                {/* Felt Tray Elliptical Pad (visible during covering/shaking, removed after reveal so it never overlaps results) */}
                {cupPhase !== 'done' && (
                  <div
                    className="dice-stage-tray-ring pointer-events-none absolute bottom-4 w-[264px] h-[62px] rounded-full transition-opacity duration-200"
                    style={{
                      opacity: cupPhase === 'covering' || cupPhase === 'shaking' ? 1 : 0,
                      background:
                        'radial-gradient(ellipse at center, rgba(16, 46, 33, 0.72) 0%, rgba(7, 25, 17, 0.9) 100%)',
                      border: '1.5px solid rgba(251, 191, 36, 0.34)',
                      boxShadow: '0 10px 24px rgba(0,0,0,0.42), inset 0 2px 10px rgba(255,255,255,0.08)',
                    }}
                  />
                )}

                {/* Dice Layer on the Felt Tray (key flips once when revealing so 3D faces never lag-spin) */}
                <div className="dice-stage-dice relative z-10 flex flex-col items-center gap-3 mb-1">
                  <div key={isRevealed ? 'revealed-dice' : 'initial-dice'}>
                    <DiceGrid values={modalDiceValues} dimension={dimension} size="md" />
                  </div>

                  <div
                    aria-hidden={!(cupPhase === 'done' && pendingRes)}
                    className={`text-xs sm:text-sm font-mono-num font-bold px-3.5 py-1 rounded-full transition-opacity duration-200 ${
                      cupPhase === 'done' && pendingRes ? 'opacity-100' : 'opacity-0 invisible pointer-events-none'
                    }`}
                    style={{
                      background: 'rgba(0,0,0,0.46)',
                      color: '#fde68a',
                      border: '1px solid rgba(251,191,36,0.44)',
                    }}
                  >
                    合计 {pendingRes ? pendingRes.rolls.reduce((a, b) => a + b, 0) : 0} 点
                  </div>
                </div>

                {/* Single Persistent Hand + Leather Dice Cup Rig */}
                <div className="dice-stage-rig">
                  <SkeuomorphicHandCup />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2.5">
                {cupPhase !== 'done' ? (
                  pendingRes ? (
                    <button
                      type="button"
                      onClick={handleSkip}
                      className="skin-btn-ghost px-4 py-2 text-xs inline-flex items-center gap-1.5"
                    >
                      <FastForward className="w-3.5 h-3.5" />
                      <span>立即开盅</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleAbortAndClose}
                      className="skin-btn-ghost px-4 py-2 text-xs inline-flex items-center gap-1.5"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>中止请求</span>
                    </button>
                  )
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        if (pendingRes) commitRoll(pendingRes, dimension);
                        playClick(720);
                        setModalOpen(false);
                      }}
                      className="skin-btn-ghost px-5 py-2.5 text-sm"
                    >
                      保存关闭
                    </button>
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => {
                        const prevRolls = pendingRes?.rolls;
                        if (pendingRes) commitRoll(pendingRes, dimension);
                        void handleRoll(prevRolls);
                      }}
                      className="skin-btn-primary px-5 py-2.5 text-sm"
                    >
                      保存并再来一次
                    </button>
                  </>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
      {/* Fullscreen 3D Physics Manual Dice Cup (Direct static mount for iOS standalone PWA reliability) */}
      {manualArenaOpen && (
        <ManualArenaErrorBoundary onClose={() => setManualArenaOpen(false)}>
          <ManualDiceArena
            count={count}
            initialSensorState={sensorPermission}
            onAdopt={handleAdoptManualRolls}
            onClose={() => setManualArenaOpen(false)}
          />
        </ManualArenaErrorBoundary>
      )}
    </div>
  );
};
