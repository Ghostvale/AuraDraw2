import React, { useId, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AlertCircle, Box, Layers, Sparkles, Trash2 } from 'lucide-react';
import {
  formatCoinResult,
  generateSignedIntegers,
  type SignedIntegersResponse,
} from '../../utils/randomSigned';
import { COIN_STYLES, CoinVisual, type CoinStyleId } from './CoinArtwork';
import type { VisualDimension } from './Die3D';
import { SignatureCard } from '../SignatureCard';
import { playClick, playCoinClink, playRevealChord } from '../../utils/sound';

interface CoinRecord {
  id: string;
  seqNumber: number;
  flips: (1 | 0)[];
  styleId: CoinStyleId;
  dimension: VisualDimension;
  resp: SignedIntegersResponse;
}

type TossPhase = 'launching' | 'airborne' | 'landed';

/** 1 枚硬币专属：拟物「拇指弹币」手势矢量 */
const ThumbFlickHand: React.FC<{ flicked: boolean }> = ({ flicked }) => {
  const uid = useId().replace(/:/g, '');
  return (
    <svg
      width="136"
      height="108"
      viewBox="0 0 150 118"
      className="block select-none overflow-visible"
      style={{ filter: 'drop-shadow(0 8px 14px rgba(0,0,0,0.38))' }}
    >
      <defs>
        <linearGradient id={`handSkin-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#f3c5a2" />
          <stop offset="55%" stopColor="#dd9d74" />
          <stop offset="100%" stopColor="#a96a44" />
        </linearGradient>
        <linearGradient id={`thumbSkin-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#f7cfb0" />
          <stop offset="100%" stopColor="#c9855c" />
        </linearGradient>
      </defs>

      {/* 手腕与握拳掌部 */}
      <path
        d="M96 118 L96 84 C96 66 78 58 60 62 C44 65 36 78 40 94 C44 108 58 118 76 118 Z"
        fill={`url(#handSkin-${uid})`}
        stroke="#8c5433"
        strokeWidth="1.2"
      />
      {/* 蜷曲的食指（硬币依托在食指侧与拇指间） */}
      <path
        d="M44 74 C36 62 46 48 64 50 C78 51 86 58 84 68 C74 68 58 70 44 74 Z"
        fill={`url(#handSkin-${uid})`}
        stroke="#8c5433"
        strokeWidth="1.2"
      />
      {/* 其余蜷曲手指轮廓 */}
      <rect x="46" y="75" width="32" height="12" rx="6" fill="#d5946b" stroke="#8c5433" strokeWidth="1" />
      <rect x="50" y="87" width="29" height="11" rx="5.5" fill="#c9875e" stroke="#8c5433" strokeWidth="1" />

      {/* 向上弹起的大拇指（随 flicked 角度迅猛弹出） */}
      <motion.g
        style={{ transformOrigin: '78px 66px' }}
        animate={flicked ? { rotate: -34, y: -10 } : { rotate: 12, y: 0 }}
        transition={{ type: 'spring', stiffness: 520, damping: 22 }}
      >
        <path
          d="M78 68 C68 62 60 50 61 36 C62 28 72 26 77 34 C82 42 86 54 88 66 Z"
          fill={`url(#thumbSkin-${uid})`}
          stroke="#8c5433"
          strokeWidth="1.2"
        />
        {/* 拇指甲盖高光 */}
        <ellipse cx="67" cy="36" rx="4.2" ry="6" transform="rotate(-8 67 36)" fill="#fce3d2" opacity="0.82" />
      </motion.g>

      {/* 弹币瞬间冲击弧光 */}
      {flicked && (
        <motion.g
          initial={{ opacity: 0.9, scale: 0.7 }}
          animate={{ opacity: 0, scale: 1.35 }}
          transition={{ duration: 0.32, ease: 'easeOut' }}
          style={{ transformOrigin: '66px 26px' }}
          stroke="#fde68a"
          strokeWidth="2.2"
          strokeLinecap="round"
          fill="none"
        >
          <path d="M52 24 L46 14" />
          <path d="M66 18 L66 6" />
          <path d="M80 24 L86 14" />
        </motion.g>
      )}
    </svg>
  );
};

// 3 枚硬币扇形弧线轨迹配置（左 / 中 / 右）
const THREE_FAN_TRACKS = [
  { x: -78, peakY: -62, tilt: -14, rotY: 540, rotX: 720, landDelay: 0 },
  { x: 0, peakY: -92, tilt: 0, rotY: 360, rotX: 900, landDelay: 0.11 },
  { x: 78, peakY: -62, tilt: 14, rotY: -540, rotX: 720, landDelay: 0.22 },
];

// 5 枚硬币喷泉抛洒轨迹配置（5 点拱形瀑布落桌）
const FIVE_CASCADE_TRACKS = [
  { x: -102, peakY: -44, tilt: -20, rotY: 540, rotX: 720, landDelay: 0 },
  { x: -52, peakY: -80, tilt: -10, rotY: -360, rotX: 900, landDelay: 0.085 },
  { x: 0, peakY: -102, tilt: 0, rotY: 720, rotX: 1080, landDelay: 0.17 },
  { x: 52, peakY: -80, tilt: 10, rotY: 360, rotX: 900, landDelay: 0.255 },
  { x: 102, peakY: -44, tilt: 20, rotY: -540, rotX: 720, landDelay: 0.34 },
];

export const CoinGame: React.FC = () => {
  const [count, setCount] = useState<1 | 3 | 5>(1);
  const [styleId, setStyleId] = useState<CoinStyleId>('classic');
  const [dimension, setDimension] = useState<VisualDimension>('3d');
  const [stageSides, setStageSides] = useState<(1 | 0 | null)[]>([null]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [records, setRecords] = useState<CoinRecord[]>([]);
  const seqRef = useRef(1);

  // Toss modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [tossPhase, setTossPhase] = useState<TossPhase>('launching');
  const [thumbFlicked, setThumbFlicked] = useState(false);
  const [landedFlips, setLandedFlips] = useState<(1 | 0)[] | null>(null);
  const runIdRef = useRef(0);

  const handleSelectCount = (n: 1 | 3 | 5) => {
    playClick(700);
    setCount(n);
    setStageSides(new Array<1 | 0 | null>(n).fill(null));
  };

  const handleToss = async () => {
    if (loading) return;
    setError(null);

    const runId = ++runIdRef.current;
    const activeStyle = styleId;
    const activeDim = dimension;
    const activeCount = count;

    setLoading(true);
    setLandedFlips(null);
    setThumbFlicked(false);
    setTossPhase('launching');
    setModalOpen(true);

    // Start RANDOM.ORG request immediately in parallel with launch choreography
    const apiPromise = generateSignedIntegers(activeCount, 0, 1, true);

    try {
      if (activeCount === 1) {
        // 1 枚：手准备 -> 180ms 拇指迅猛弹起 -> 升空高抛
        await new Promise((r) => setTimeout(r, 180));
        if (runIdRef.current !== runId) return;
        setThumbFlicked(true);
        playCoinClink();
        await new Promise((r) => setTimeout(r, 200));
      } else if (activeCount === 3) {
        // 3 枚：三枚扇形齐抛，3 次清脆错落银鸣
        [0, 80, 160].forEach((ms) => {
          window.setTimeout(() => {
            if (runIdRef.current === runId) playCoinClink();
          }, ms);
        });
        await new Promise((r) => setTimeout(r, 340));
      } else {
        // 5 枚：五枚喷泉抛洒，5 连清脆金属脆响
        [0, 65, 130, 195, 260].forEach((ms) => {
          window.setTimeout(() => {
            if (runIdRef.current === runId) playCoinClink();
          }, ms);
        });
        await new Promise((r) => setTimeout(r, 360));
      }
      if (runIdRef.current !== runId) return;

      setTossPhase('airborne');
      const airStart = Date.now();
      const resp = await apiPromise;
      if (runIdRef.current !== runId) return;

      const flips = resp.data.map((v) => (v === 1 ? 1 : 0)) as (1 | 0)[];
      const airElapsed = Date.now() - airStart;
      const minAirMs = activeCount === 1 ? 680 : activeCount === 3 ? 740 : 800;
      if (airElapsed < minAirMs) {
        await new Promise((r) => setTimeout(r, minAirMs - airElapsed));
      }
      if (runIdRef.current !== runId) return;

      setLandedFlips(flips);
      setTossPhase('landed');
      setStageSides(flips);

      // Staggered landing clinks matching 1 / 3 / 5 landing cadence
      if (activeCount === 1) {
        playCoinClink();
      } else if (activeCount === 3) {
        [0, 110, 220].forEach((ms) => window.setTimeout(() => playCoinClink(), ms));
      } else {
        [0, 85, 170, 255, 340].forEach((ms) => window.setTimeout(() => playCoinClink(), ms));
      }
      window.setTimeout(() => {
        if (runIdRef.current === runId) playRevealChord();
      }, activeCount === 1 ? 120 : activeCount === 3 ? 280 : 380);

      const seq = seqRef.current++;
      setRecords((prev) => [
        {
          id: `coin-${Date.now()}-${seq}`,
          seqNumber: seq,
          flips,
          styleId: activeStyle,
          dimension: activeDim,
          resp,
        },
        ...prev,
      ]);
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

  const styleMeta = COIN_STYLES.find((s) => s.id === styleId) ?? COIN_STYLES[0];
  const modalActionLabel =
    count === 1
      ? tossPhase === 'launching'
        ? '拇指蓄力弹币…'
        : tossPhase === 'airborne'
          ? '单枚硬币高空翻滚中…'
          : '硬币已落定！'
      : count === 3
        ? tossPhase === 'launching'
          ? '三枚硬币扇形齐抛…'
          : tossPhase === 'airborne'
            ? '三钱空中回旋采样中…'
            : '三枚硬币依次落盘！'
        : tossPhase === 'launching'
          ? '五枚硬币喷泉抛洒…'
          : tossPhase === 'airborne'
            ? '五枚硬币空中散射翻滚中…'
            : '五枚硬币瀑布落桌！';

  return (
    <div className="space-y-4">
      <div className="skin-card p-5 space-y-4">
        {/* Top Row: Count + 2D/3D */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-bold mr-1" style={{ color: 'var(--fg-secondary)' }}>
              硬币枚数：
            </span>
            {([1, 3, 5] as const).map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => handleSelectCount(n)}
                className={`px-3 py-1.5 text-xs font-mono-num font-bold cursor-pointer ${
                  count === n ? 'skin-btn-primary' : 'skin-btn-ghost'
                }`}
              >
                {n} 枚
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
            <span>{dimension === '3d' ? '3D 金属厚度' : '2D 平面币面'}</span>
          </button>
        </div>

        {/* 7 Coin Styles Selector */}
        <div className="flex items-center gap-1.5 flex-nowrap overflow-x-auto overflow-y-hidden no-scrollbar touch-pan-x overscroll-x-contain overscroll-y-none py-1.5 px-1 -mx-1">
          {COIN_STYLES.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => {
                playCoinClink();
                setStyleId(c.id);
              }}
              className={`px-3 py-1.5 text-xs font-semibold shrink-0 cursor-pointer ${
                styleId === c.id ? 'skin-btn-primary' : 'skin-btn-ghost'
              }`}
            >
              {c.name}
            </button>
          ))}
        </div>

        {/* Coin Stage */}
        <div className="skin-well p-6 min-h-[172px] flex flex-wrap items-center justify-center gap-5">
          {stageSides.map((side, idx) => (
            <div key={idx} className="flex flex-col items-center gap-2">
              <CoinVisual styleId={styleId} side={side} dimension={dimension} size="lg" />
              <span className="text-xs font-bold" style={{ color: 'var(--fg-secondary)' }}>
                {side === null ? '待抛投' : side === 1 ? '正面' : '反面'}
              </span>
            </div>
          ))}
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={handleToss}
          className="skin-btn-primary w-full py-3 text-base flex items-center justify-center gap-2"
        >
          <Sparkles className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          <span>
            {loading
              ? '高抛翻转采样中…'
              : count === 1
                ? `拇指弹抛${styleMeta.name}`
                : count === 3
                  ? `扇形齐抛${styleMeta.name}（3 枚）`
                  : `喷泉抛洒${styleMeta.name}（5 枚）`}
          </span>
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
          <span className="text-sm font-bold">抛币记录 ({records.length})</span>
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
          const coinName = COIN_STYLES.find((c) => c.id === rec.styleId)?.name ?? '硬币';
          return (
            <SignatureCard
              key={rec.id}
              seqNumber={rec.seqNumber}
              badge={coinName}
              subtitle={formatCoinResult(rec.flips)}
              meta={rec.resp}
              highlight={idx === 0}
              onDelete={() => setRecords((prev) => prev.filter((x) => x.id !== rec.id))}
            >
              <div className="skin-well p-3 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-3">
                  {rec.flips.map((side, i) => (
                    <div key={i} className="flex flex-col items-center gap-1">
                      <CoinVisual styleId={rec.styleId} side={side} dimension={rec.dimension} size="sm" />
                      <span className="text-[11px] font-bold">{side === 1 ? '正面' : '反面'}</span>
                    </div>
                  ))}
                </div>
                <span className="skin-badge px-2.5 py-1 text-xs font-bold">
                  {formatCoinResult(rec.flips)}
                </span>
              </div>
            </SignatureCard>
          );
        })}
      </div>

      {/* Coin Toss Modal (1 / 3 / 5 distinct choreography) */}
      <AnimatePresence>
        {modalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/70 backdrop-blur-xs"
              onClick={() => {
                if (tossPhase === 'landed') setModalOpen(false);
              }}
            />

            <motion.div
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="relative z-10 w-full max-w-md skin-card p-6 text-center space-y-5"
            >
              <div className="text-sm font-bold">{modalActionLabel}</div>

              <div
                className="skin-well p-5 min-h-[240px] flex flex-col items-center justify-center relative overflow-hidden"
                style={{
                  background:
                    'radial-gradient(ellipse at 50% 45%, rgba(255,255,255,0.06) 0%, rgba(0,0,0,0.22) 100%)',
                }}
              >
                {/* ================= 1 枚：拇指弹币 ================= */}
                {count === 1 && tossPhase !== 'landed' && (
                  <div className="relative w-full h-[210px] flex items-center justify-center">
                    {/* Ground shadow pulsing with coin height */}
                    <motion.div
                      className="pointer-events-none absolute bottom-5 w-20 h-4 rounded-full"
                      style={{
                        background: 'radial-gradient(ellipse at center, rgba(0,0,0,0.45) 0%, rgba(0,0,0,0) 75%)',
                      }}
                      animate={
                        tossPhase === 'airborne'
                          ? { scale: [0.55, 0.35, 0.65], opacity: [0.4, 0.2, 0.5] }
                          : { scale: 0.9, opacity: 0.45 }
                      }
                      transition={{ repeat: Infinity, duration: 0.55, ease: 'easeInOut' }}
                    />

                    {/* Single Coin flicked straight up from thumbnail */}
                    <motion.div
                      key={`single-${tossPhase}`}
                      className="preserve-3d absolute"
                      initial={
                        tossPhase === 'launching'
                          ? { y: 18, x: -4, rotateX: 72, rotateY: 0, scale: 0.88 }
                          : { y: -14, x: 0, rotateX: 0, rotateY: 0, scale: 1 }
                      }
                      animate={
                        tossPhase === 'launching'
                          ? thumbFlicked
                            ? { y: -62, x: 0, rotateX: 420, rotateY: 0, scale: 1.06 }
                            : { y: 18, x: -4, rotateX: 72, rotateY: 0, scale: 0.88 }
                          : {
                              y: [-18, -82, -24],
                              rotateX: [0, 720, 1440],
                              rotateY: [0, 30, 0],
                              scale: [1, 1.12, 1],
                            }
                      }
                      transition={
                        tossPhase === 'airborne'
                          ? { repeat: Infinity, duration: 0.58, ease: 'linear' }
                          : { duration: 0.22, ease: [0.22, 1, 0.36, 1] }
                      }
                    >
                      <CoinVisual styleId={styleId} side={1} dimension="3d" size="lg" flipping={true} />
                    </motion.div>

                    {/* Thumb-Flick Hand anchored at bottom */}
                    <motion.div
                      className="pointer-events-none absolute -bottom-3"
                      animate={
                        tossPhase === 'airborne'
                          ? { y: 26, opacity: 0.45, scale: 0.94 }
                          : { y: 0, opacity: 1, scale: 1 }
                      }
                      transition={{ duration: 0.28 }}
                    >
                      <ThumbFlickHand flicked={thumbFlicked} />
                    </motion.div>
                  </div>
                )}

                {/* ================= 3 枚：扇形齐抛 ================= */}
                {count === 3 && tossPhase !== 'landed' && (
                  <div className="relative w-full h-[210px] flex items-center justify-center">
                    {THREE_FAN_TRACKS.map((track, idx) => (
                      <motion.div
                        key={`fan-${tossPhase}-${idx}`}
                        className="preserve-3d absolute"
                        initial={{ x: 0, y: 58, rotateZ: 0, rotateX: 60, rotateY: 0, scale: 0.78 }}
                        animate={
                          tossPhase === 'launching'
                            ? {
                                x: track.x,
                                y: track.peakY * 0.65,
                                rotateZ: track.tilt,
                                rotateX: 360,
                                rotateY: track.rotY * 0.4,
                                scale: 0.96,
                              }
                            : {
                                x: [track.x, track.x * 1.06, track.x],
                                y: [track.peakY * 0.55, track.peakY, track.peakY * 0.55],
                                rotateZ: [track.tilt, -track.tilt * 0.5, track.tilt],
                                rotateX: [0, track.rotX],
                                rotateY: [0, track.rotY],
                                scale: [0.95, 1.06, 0.95],
                              }
                        }
                        transition={
                          tossPhase === 'airborne'
                            ? { repeat: Infinity, duration: 0.68, delay: idx * 0.06, ease: 'linear' }
                            : { duration: 0.32, delay: idx * 0.05, ease: [0.22, 1, 0.36, 1] }
                        }
                      >
                        <CoinVisual styleId={styleId} side={1} dimension="3d" size="md" flipping={true} />
                      </motion.div>
                    ))}
                  </div>
                )}

                {/* ================= 5 枚：喷泉抛洒 ================= */}
                {count === 5 && tossPhase !== 'landed' && (
                  <div className="relative w-full h-[210px] flex items-center justify-center">
                    {FIVE_CASCADE_TRACKS.map((track, idx) => (
                      <motion.div
                        key={`cascade-${tossPhase}-${idx}`}
                        className="preserve-3d absolute"
                        initial={{ x: 0, y: 66, rotateZ: 0, rotateX: 70, rotateY: 0, scale: 0.7 }}
                        animate={
                          tossPhase === 'launching'
                            ? {
                                x: track.x,
                                y: track.peakY * 0.72,
                                rotateZ: track.tilt,
                                rotateX: 360,
                                rotateY: track.rotY * 0.5,
                                scale: 0.92,
                              }
                            : {
                                x: [track.x * 0.94, track.x * 1.04, track.x * 0.94],
                                y: [track.peakY * 0.48, track.peakY, track.peakY * 0.48],
                                rotateZ: [track.tilt, -track.tilt * 0.6, track.tilt],
                                rotateX: [0, track.rotX],
                                rotateY: [0, track.rotY],
                                scale: [0.88, 1.02, 0.88],
                              }
                        }
                        transition={
                          tossPhase === 'airborne'
                            ? { repeat: Infinity, duration: 0.64, delay: idx * 0.05, ease: 'linear' }
                            : { duration: 0.34, delay: idx * 0.045, ease: [0.22, 1, 0.36, 1] }
                        }
                      >
                        <CoinVisual styleId={styleId} side={1} dimension="3d" size="md" flipping={true} />
                      </motion.div>
                    ))}
                  </div>
                )}

                {/* ================= 落定揭晓（1 / 3 / 5 差异化落桌节奏） ================= */}
                {tossPhase === 'landed' && landedFlips && (
                  <div className="space-y-4 w-full flex flex-col items-center">
                    <div className="flex flex-wrap items-center justify-center gap-3.5 sm:gap-4">
                      {landedFlips.map((side, idx) => {
                        const delay =
                          count === 1
                            ? 0
                            : count === 3
                              ? THREE_FAN_TRACKS[idx]?.landDelay ?? idx * 0.11
                              : FIVE_CASCADE_TRACKS[idx]?.landDelay ?? idx * 0.085;
                        return (
                          <motion.div
                            key={`landed-${idx}-${side}`}
                            initial={{
                              scale: count === 1 ? 1.24 : 1.15,
                              opacity: 0,
                              y: count === 1 ? -64 : -42,
                              rotateX: 68,
                              rotateY: 0,
                            }}
                            animate={{
                              scale: 1,
                              opacity: 1,
                              y: [count === 1 ? -64 : -42, 0, -9, 0],
                              rotateX: [68, 0, 10, 0],
                              rotateY: 0,
                            }}
                            transition={{
                              duration: 0.42,
                              delay,
                              times: [0, 0.58, 0.8, 1],
                              ease: [0.22, 1, 0.36, 1],
                            }}
                            className="flex flex-col items-center gap-1.5"
                          >
                            <CoinVisual
                              styleId={styleId}
                              side={side}
                              dimension={dimension}
                              size={count === 5 ? 'md' : 'lg'}
                              flipping={false}
                            />
                            <span className="text-xs font-bold px-2.5 py-0.5 skin-badge">
                              {side === 1 ? '正面' : '反面'}
                            </span>
                          </motion.div>
                        );
                      })}
                    </div>

                    {count > 1 && (
                      <motion.div
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: count === 3 ? 0.3 : 0.42 }}
                        className="text-xs font-bold px-3.5 py-1 skin-badge"
                      >
                        统计：{formatCoinResult(landedFlips)}
                      </motion.div>
                    )}
                  </div>
                )}
              </div>

              {tossPhase === 'landed' && (
                <button
                  type="button"
                  onClick={() => {
                    playClick(720);
                    setModalOpen(false);
                  }}
                  className="skin-btn-primary px-6 py-2.5 text-sm"
                >
                  完成
                </button>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
