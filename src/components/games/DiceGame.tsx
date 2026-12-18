import React, { useEffect, useId, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AlertCircle, Box, FastForward, Layers, Sparkles, Trash2 } from 'lucide-react';
import {
  formatDiceResult,
  generateSignedIntegers,
  type SignedIntegersResponse,
} from '../../utils/randomSigned';
import { DieVisual, type VisualDimension } from './Die3D';
import { SignatureCard } from '../SignatureCard';
import { playClick, playDiceTick, playRevealChord } from '../../utils/sound';

interface DiceRecord {
  id: string;
  seqNumber: number;
  rolls: number[];
  dimension: VisualDimension;
  resp: SignedIntegersResponse;
}

type CupPhase = 'placing' | 'covering' | 'shaking' | 'lifting' | 'opened';

/** 真实拟物「手握皮革镶铜骰盅」矢量组件 */
const SkeuomorphicHandCup: React.FC<{ shaking?: boolean }> = ({ shaking = false }) => {
  const uid = useId().replace(/:/g, '');

  return (
    <svg
      width="172"
      height="182"
      viewBox="0 0 180 190"
      className="block select-none overflow-visible"
      style={{ filter: 'drop-shadow(0 12px 18px rgba(0,0,0,0.48))' }}
    >
      <defs>
        {/* 皮革盅身圆柱漫反射与高光 */}
        <linearGradient id={`leather-${uid}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#1b120e" />
          <stop offset="22%" stopColor="#3c261b" />
          <stop offset="40%" stopColor="#563827" />
          <stop offset="68%" stopColor="#2c1b13" />
          <stop offset="100%" stopColor="#140d0a" />
        </linearGradient>
        {/* 黄铜金属环 */}
        <linearGradient id={`brass-${uid}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#784f14" />
          <stop offset="28%" stopColor="#f3cf7a" />
          <stop offset="48%" stopColor="#fff1bf" />
          <stop offset="72%" stopColor="#c68b2c" />
          <stop offset="100%" stopColor="#633e0d" />
        </linearGradient>
        {/* 手掌/手指肤色立体光影 */}
        <linearGradient id={`skin-${uid}`} x1="0" y1="0" x2="1" y2="0.4">
          <stop offset="0%" stopColor="#c98d66" />
          <stop offset="35%" stopColor="#ebb691" />
          <stop offset="65%" stopColor="#dfa27b" />
          <stop offset="100%" stopColor="#a86d49" />
        </linearGradient>
        <linearGradient id={`skinFinger-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#f3c5a3" />
          <stop offset="55%" stopColor="#dfa178" />
          <stop offset="100%" stopColor="#b0714b" />
        </linearGradient>
        <linearGradient id={`cuff-${uid}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#18181b" />
          <stop offset="50%" stopColor="#3f3f46" />
          <stop offset="100%" stopColor="#09090b" />
        </linearGradient>
      </defs>

      {/* 手腕与袖口（从上方伸入握住骰盅顶部） */}
      <path
        d="M68 -6 L114 -6 L116 26 C116 32 66 32 66 26 Z"
        fill={`url(#cuff-${uid})`}
        stroke="#27272a"
        strokeWidth="1.2"
      />
      <path
        d="M72 24 L110 24 L112 46 C112 52 70 52 70 46 Z"
        fill={`url(#skin-${uid})`}
      />

      {/* 骰盅主体（倒扣皮革盅） */}
      <g>
        {/* 顶部圆盖（被手掌覆盖大半） */}
        <ellipse cx="90" cy="64" rx="39" ry="11" fill="#2a1911" stroke={`url(#brass-${uid})`} strokeWidth="2.5" />
        {/* 盅身锥形皮革 */}
        <path
          d="M51 64 L35 162 C35 174 145 174 145 162 L129 64 C129 73 51 73 51 64 Z"
          fill={`url(#leather-${uid})`}
          stroke="#1a100c"
          strokeWidth="1.4"
        />
        {/* 皮革细腻竖向缝线 */}
        <path
          d="M68 74 L58 158"
          stroke="#c89455"
          strokeOpacity="0.45"
          strokeWidth="1.3"
          strokeDasharray="3.5 3.5"
        />
        <path
          d="M112 74 L122 158"
          stroke="#c89455"
          strokeOpacity="0.35"
          strokeWidth="1.3"
          strokeDasharray="3.5 3.5"
        />
        {/* 盅身上部装饰黄铜环 */}
        <path
          d="M47 88 C62 96 118 96 133 88 L134 95 C118 103 62 103 46 95 Z"
          fill={`url(#brass-${uid})`}
        />
        {/* 中部微凸菱形黄铜铭牌 */}
        <polygon
          points="90,108 101,123 90,138 79,123"
          fill={`url(#brass-${uid})`}
          stroke="#5c3a0d"
          strokeWidth="1.2"
        />
        <polygon points="90,113 96,123 90,133 84,123" fill="#2b1a12" />
        <circle cx="90" cy="123" r="2.2" fill="#f6d586" />

        {/* 盅口厚重黄铜压边与深绒内口 */}
        <path
          d="M35 156 C55 168 125 168 145 156 L146 164 C126 177 54 177 34 164 Z"
          fill={`url(#brass-${uid})`}
        />
        <ellipse
          cx="90"
          cy="165"
          rx="54"
          ry="11"
          fill="#0c0806"
          stroke={`url(#brass-${uid})`}
          strokeWidth="2.4"
        />
        {/* 盅内深红绒布微弱反光 */}
        <ellipse cx="90" cy="165" rx="46" ry="7.5" fill="#2b0b10" opacity="0.9" />
      </g>

      {/* 手背与五指自然扣握在骰盅顶部两侧 */}
      <g>
        {/* 掌背拱起 */}
        <path
          d="M64 38 C72 28 110 28 118 39 C128 50 134 62 130 74 C118 82 62 82 50 74 C46 62 53 48 64 38 Z"
          fill={`url(#skin-${uid})`}
          stroke="#8d5736"
          strokeWidth="1.1"
        />
        {/* 左侧食指、中指、无名指扣住盅身 */}
        <rect
          x="44"
          y="56"
          width="17"
          height="32"
          rx="8"
          transform="rotate(-10 52 72)"
          fill={`url(#skinFinger-${uid})`}
          stroke="#8d5736"
          strokeWidth="1"
        />
        <rect
          x="59"
          y="62"
          width="17"
          height="36"
          rx="8"
          transform="rotate(-3 67 80)"
          fill={`url(#skinFinger-${uid})`}
          stroke="#8d5736"
          strokeWidth="1"
        />
        <rect
          x="76"
          y="64"
          width="17"
          height="35"
          rx="8"
          transform="rotate(2 84 81)"
          fill={`url(#skinFinger-${uid})`}
          stroke="#8d5736"
          strokeWidth="1"
        />
        <rect
          x="93"
          y="61"
          width="16"
          height="31"
          rx="7.5"
          transform="rotate(8 101 76)"
          fill={`url(#skinFinger-${uid})`}
          stroke="#8d5736"
          strokeWidth="1"
        />
        {/* 右侧大拇指扣紧盅壁 */}
        <path
          d="M116 54 C128 56 138 68 135 84 C133 93 123 94 118 86 C114 78 111 66 116 54 Z"
          fill={`url(#skinFinger-${uid})`}
          stroke="#8d5736"
          strokeWidth="1"
        />
        {/* 指节微弱高光 */}
        <ellipse cx="67" cy="70" rx="4.5" ry="2.2" fill="rgba(255,244,235,0.45)" />
        <ellipse cx="84" cy="72" rx="4.5" ry="2.2" fill="rgba(255,244,235,0.45)" />
        <ellipse cx="100" cy="70" rx="4" ry="2" fill="rgba(255,244,235,0.4)" />
      </g>

      {/* 摇晃时的微妙动态震动弧线 */}
      {shaking && (
        <g stroke="#fde68a" strokeWidth="2" strokeLinecap="round" fill="none" opacity="0.65">
          <path d="M22 104 Q14 122 22 140" />
          <path d="M14 112 Q8 122 14 132" opacity="0.5" />
          <path d="M158 104 Q166 122 158 140" />
          <path d="M166 112 Q172 122 166 132" opacity="0.5" />
        </g>
      )}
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

export const DiceGame: React.FC = () => {
  const [count, setCount] = useState(2);
  const [dimension, setDimension] = useState<VisualDimension>('3d');
  const [stageValues, setStageValues] = useState<number[]>([1, 2]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [records, setRecords] = useState<DiceRecord[]>([]);
  const seqRef = useRef(1);

  // Dice Cup Modal Stage
  const [modalOpen, setModalOpen] = useState(false);
  const [cupPhase, setCupPhase] = useState<CupPhase>('placing');
  const [modalInitialDice, setModalInitialDice] = useState<number[]>([1, 2]);
  const [pendingRes, setPendingRes] = useState<{ rolls: number[]; resp: SignedIntegersResponse } | null>(null);
  const committedRef = useRef(false);
  const runIdRef = useRef(0);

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
        resp: payload.resp,
      },
      ...prev,
    ]);
  };

  const handleRoll = async () => {
    if (loading) return;
    setError(null);
    playClick(760);

    const runId = ++runIdRef.current;
    const activeDim = dimension;
    const snapshotDice = [...stageValues];

    setLoading(true);
    committedRef.current = false;
    setPendingRes(null);
    setModalInitialDice(snapshotDice);
    setCupPhase('placing');
    setModalOpen(true);

    // Start RANDOM.ORG request immediately in parallel with visual cup choreography
    const apiPromise = generateSignedIntegers(count, 1, 6, true);

    try {
      // Phase 1: Show the selected dice resting on the felt tray (360ms)
      await new Promise((r) => setTimeout(r, 360));
      if (runIdRef.current !== runId) return;

      // Phase 2: Hand lowers the leather dice cup to cover the dice (440ms)
      setCupPhase('covering');
      window.setTimeout(() => {
        if (runIdRef.current === runId) playDiceTick();
      }, 260);
      await new Promise((r) => setTimeout(r, 440));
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

      // Phase 4: Hand lifts the dice cup up to uncover the settled result dice (460ms)
      setCupPhase('lifting');
      playDiceTick();
      await new Promise((r) => setTimeout(r, 460));
      if (runIdRef.current !== runId) return;

      // Phase 5: Opened & settled
      setCupPhase('opened');
      playRevealChord();
      commitRoll({ rolls, resp }, activeDim);
    } catch (err) {
      if (runIdRef.current === runId) {
        setModalOpen(false);
        setError(err instanceof Error ? err.message : String(err));
      }
    } finally {
      if (runIdRef.current === runId) {
        setLoading(false);
      }
    }
  };

  const handleSkip = () => {
    if (!pendingRes) return;
    runIdRef.current++;
    playClick(740);
    setCupPhase('opened');
    commitRoll(pendingRes, dimension);
    setLoading(false);
  };

  const stageSum = stageValues.reduce((a, b) => a + b, 0);

  const phaseTitle =
    cupPhase === 'placing'
      ? `台面已就位（${count} 颗骰子）`
      : cupPhase === 'covering'
        ? '手拿骰盅扣下…'
        : cupPhase === 'shaking'
          ? '正在摇晃骰盅并请求真随机点数…'
          : cupPhase === 'lifting'
            ? '提盅揭晓中…'
            : '开盅揭晓！';

  // Dice visible underneath: during placing/covering show initial dice; during lifting/opened show real result
  const showDiceUnderCup = cupPhase === 'placing' || cupPhase === 'covering' || cupPhase === 'lifting' || cupPhase === 'opened';
  const visibleDiceValues =
    cupPhase === 'lifting' || cupPhase === 'opened'
      ? pendingRes?.rolls ?? modalInitialDice
      : modalInitialDice;

  return (
    <div className="space-y-4">
      <div className="skin-card p-5 space-y-4">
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
          className="rounded-2xl p-6 flex flex-col items-center justify-center gap-4 min-h-[172px]"
          style={FELT_TRAY_STYLE}
        >
          <div className="flex flex-wrap items-center justify-center gap-3.5 sm:gap-5">
            {stageValues.map((val, idx) => (
              <DieVisual key={idx} value={val} dimension={dimension} size="md" />
            ))}
          </div>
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

        <button
          type="button"
          disabled={loading}
          onClick={handleRoll}
          className="skin-btn-primary w-full py-3 text-base flex items-center justify-center gap-2"
        >
          <Sparkles className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          <span>{loading ? '骰盅摇晃采样中…' : `扣盅摇骰（${count} 颗）`}</span>
        </button>

        {error && (
          <div className="text-xs sm:text-sm flex items-start gap-2" style={{ color: 'var(--danger)' }}>
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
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

      {/* Realistic Skeuomorphic Dice Cup Modal */}
      <AnimatePresence>
        {modalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/70 backdrop-blur-xs"
              onClick={() => {
                if (cupPhase === 'opened') setModalOpen(false);
              }}
            />

            <motion.div
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="relative z-10 w-full max-w-md skin-card p-6 text-center space-y-5"
            >
              <div className="text-sm font-bold">{phaseTitle}</div>

              {/* Green Baize Felt Stage */}
              <div
                className="rounded-2xl p-6 min-h-[240px] flex flex-col items-center justify-center relative overflow-hidden"
                style={FELT_TRAY_STYLE}
              >
                {/* Felt Tray Circular Target Ring */}
                <div
                  className="pointer-events-none absolute w-48 h-48 rounded-full"
                  style={{
                    border: '1.5px dashed rgba(251, 191, 36, 0.22)',
                    boxShadow: 'inset 0 0 36px rgba(0,0,0,0.22)',
                  }}
                />

                {/* Dice Layer on the Felt Tray */}
                <motion.div
                  key={cupPhase === 'lifting' || cupPhase === 'opened' ? 'dice-result' : 'dice-initial'}
                  initial={
                    cupPhase === 'lifting'
                      ? { scale: 0.88, opacity: 0.4 }
                      : { scale: 1, opacity: 1 }
                  }
                  animate={{
                    scale: cupPhase === 'shaking' ? 0.72 : 1,
                    opacity: showDiceUnderCup ? 1 : 0,
                  }}
                  transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                  className="relative z-10 flex flex-col items-center gap-3"
                >
                  <div className="flex flex-wrap items-center justify-center gap-2.5 sm:gap-3.5 max-w-[260px]">
                    {visibleDiceValues.map((v, idx) => (
                      <motion.div
                        key={idx}
                        initial={
                          cupPhase === 'lifting'
                            ? { y: -8, rotate: (idx % 2 === 0 ? -1 : 1) * 10 }
                            : false
                        }
                        animate={{ y: 0, rotate: 0 }}
                        transition={{
                          type: 'spring',
                          stiffness: 340,
                          damping: 20,
                          delay: cupPhase === 'lifting' ? idx * 0.035 : 0,
                        }}
                      >
                        <DieVisual value={v} dimension={dimension} size="md" />
                      </motion.div>
                    ))}
                  </div>

                  {cupPhase === 'opened' && pendingRes && (
                    <motion.div
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="text-sm font-mono-num font-bold px-3.5 py-1 rounded-full"
                      style={{
                        background: 'rgba(0,0,0,0.45)',
                        color: '#fde68a',
                        border: '1px solid rgba(251,191,36,0.42)',
                      }}
                    >
                      合计 {pendingRes.rolls.reduce((a, b) => a + b, 0)} 点
                    </motion.div>
                  )}
                </motion.div>

                {/* Dynamic Cup Contact Shadow on Felt */}
                <AnimatePresence>
                  {(cupPhase === 'covering' || cupPhase === 'shaking' || cupPhase === 'lifting') && (
                    <motion.div
                      key="cup-shadow"
                      initial={{ opacity: 0, scale: 0.6 }}
                      animate={
                        cupPhase === 'covering'
                          ? { opacity: 0.72, scale: 1.04, x: 0, y: 36 }
                          : cupPhase === 'shaking'
                            ? {
                                opacity: [0.5, 0.62, 0.46, 0.6, 0.5],
                                scale: [0.92, 1.02, 0.88, 1.0, 0.92],
                                x: [-18, 20, -16, 18, -18],
                                y: [40, 32, 42, 34, 40],
                              }
                            : { opacity: 0, scale: 0.55, x: 0, y: 18 }
                      }
                      exit={{ opacity: 0 }}
                      transition={
                        cupPhase === 'shaking'
                          ? { repeat: Infinity, duration: 0.36, ease: 'easeInOut' }
                          : { duration: 0.38, ease: [0.22, 1, 0.36, 1] }
                      }
                      className="pointer-events-none absolute z-20 rounded-full"
                      style={{
                        width: '132px',
                        height: '38px',
                        background: 'radial-gradient(ellipse at center, rgba(0,0,0,0.72) 0%, rgba(0,0,0,0) 74%)',
                        filter: 'blur(4px)',
                      }}
                    />
                  )}
                </AnimatePresence>

                {/* Hand + Leather Dice Cup Layer */}
                <AnimatePresence>
                  {(cupPhase === 'covering' || cupPhase === 'shaking' || cupPhase === 'lifting') && (
                    <motion.div
                      key={cupPhase === 'shaking' ? 'hand-cup-shake' : 'hand-cup-move'}
                      className="pointer-events-none absolute z-30 flex items-center justify-center"
                      style={{ transformOrigin: '50% 15%' }}
                      initial={
                        cupPhase === 'covering'
                          ? { y: -195, x: 10, rotate: 8, scale: 1.06, opacity: 0.9 }
                          : { y: -14, x: 0, rotate: 0, scale: 1, opacity: 1 }
                      }
                      animate={
                        cupPhase === 'covering'
                          ? { y: -12, x: 0, rotate: 0, scale: 1, opacity: 1 }
                          : cupPhase === 'shaking'
                            ? {
                                x: [-20, 22, -18, 20, -20],
                                y: [-24, -10, -28, -12, -24],
                                rotate: [-11, 12, -9, 10, -11],
                                scale: [1, 1.02, 0.99, 1.02, 1],
                              }
                            : { y: -210, x: -16, rotate: -14, scale: 1.04, opacity: 0 }
                      }
                      exit={{ opacity: 0 }}
                      transition={
                        cupPhase === 'shaking'
                          ? { repeat: Infinity, duration: 0.36, ease: 'easeInOut' }
                          : cupPhase === 'covering'
                            ? { duration: 0.4, ease: [0.2, 0.92, 0.3, 1] }
                            : { duration: 0.44, ease: [0.32, 0, 0.67, 0] }
                      }
                    >
                      <SkeuomorphicHandCup shaking={cupPhase === 'shaking'} />
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              <div className="flex justify-center">
                {cupPhase !== 'opened' ? (
                  <button
                    type="button"
                    disabled={!pendingRes}
                    onClick={handleSkip}
                    className="skin-btn-ghost px-4 py-2 text-xs inline-flex items-center gap-1.5"
                  >
                    <FastForward className="w-3.5 h-3.5" />
                    <span>{pendingRes ? '立即开盅' : '等待签名返回…'}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      playClick(720);
                      setModalOpen(false);
                    }}
                    className="skin-btn-primary px-6 py-2.5 text-sm"
                  >
                    收下结果
                  </button>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
