import React, { useEffect, useId, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AlertCircle, Box, Layers, Sparkles, Trash2, X } from 'lucide-react';
import {
  formatCoinResult,
  generateSignedIntegers,
  isRequestAbortedError,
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

/**
 * 拟物侧视角「弹/抛硬币右手」（源自归档 v1 精细解剖手型）：
 * 三指自然内收 + 食指回勾托台 + 掌根无接缝圆盘关节联动大拇指上弹 + 白衬衫与西装袖口。
 */
const CoinFlickHand: React.FC = () => {
  const uid = useId().replace(/:/g, '');

  return (
    <svg
      className="w-full h-full block select-none overflow-visible"
      viewBox="0 0 240 150"
      fill="none"
      aria-hidden="true"
      style={{ filter: 'drop-shadow(0 10px 16px rgba(0,0,0,0.36))' }}
    >
      <defs>
        <linearGradient id={`palmFill-${uid}`} x1="90" y1="20" x2="165" y2="125" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ffc79c" />
          <stop offset="60%" stopColor="#f8b080" />
          <stop offset="100%" stopColor="#e89462" />
        </linearGradient>
      </defs>

      {/* 弹射瞬间的动感金光弧线（由 CSS 在 is-launching 阶段触发） */}
      <g className="flick-sparks" strokeLinecap="round" fill="none">
        <path d="M 46 42 C 42 26, 46 10, 54 0" stroke="#fde68a" strokeWidth="2.4" />
        <path d="M 55 46 C 52 32, 55 18, 62 8" stroke="#f59e0b" strokeWidth="2" />
        <path d="M 30 52 C 24 58, 24 67, 30 73" stroke="#fde68a" strokeWidth="2.2" />
      </g>

      {/* 掌根与手腕底板 */}
      <path
        d="M 102 60
           L 146 69
           L 166 74
           L 161 124
           C 146 123, 134 124, 118 126
           C 98 128, 80 125, 72 120
           L 72 72
           Z"
        fill={`url(#palmFill-${uid})`}
        stroke="#6b341f"
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
      <path
        d="M 74 118 C 92 123, 116 122, 136 117 C 144 115, 150 108, 153 102 L 162 114 L 161 124 C 146 123, 134 124, 118 126 C 98 128, 80 125, 74 118 Z"
        fill="#da7e55"
      />
      <path
        d="M 94 72 C 104 74, 108 82, 105 90 C 109 96, 108 104, 103 109 C 106 114, 103 120, 95 122 L 86 120 L 86 72 Z"
        fill="#b85b37"
      />

      {/* 三根自然内收的手指（小指 / 无名指 / 中指 + 指甲高光） */}
      <g stroke="#6b341f" strokeWidth="1.25" strokeLinejoin="round">
        <path d="M 69 105 L 93 105 C 100 105, 103 110, 102 115 C 101 120, 95 122, 88 122 L 70 121 C 62 120, 60 110, 69 105 Z" fill="#f39e72" />
        <path d="M 91 108 C 96 108, 99 110, 99 114 C 99 117, 96 119, 91 119 Z" fill="#ffd4b5" stroke="#c46d47" strokeWidth="0.9" />
        <path d="M 60 89 L 95 89 C 103 89, 106 94, 105 99 C 104 104, 98 106, 90 106 L 61 106 C 52 105, 51 92, 60 89 Z" fill="#f8a77b" />
        <path d="M 93 92 C 98 92, 101 94, 101 98 C 101 101, 98 103, 93 103 Z" fill="#ffd4b5" stroke="#c46d47" strokeWidth="0.9" />
        <path d="M 56 73 L 93 73 C 101 73, 104 78, 103 83 C 102 88, 96 90, 88 90 L 57 90 C 48 89, 47 76, 56 73 Z" fill="#ffb183" />
        <path d="M 91 76 C 96 76, 99 78, 99 82 C 99 85, 96 87, 91 87 Z" fill="#ffd4b5" stroke="#c46d47" strokeWidth="0.9" />
      </g>

      {/* 微曲食指托台（硬币弹起支点） */}
      <g>
        <path
          d="M 105 60
             C 92 60, 78 59, 68 56
             C 62 52, 50 51, 41 54
             C 34 57, 33 66, 40 70
             C 48 74, 68 74, 98 74
             Z"
          fill={`url(#palmFill-${uid})`}
          stroke="#6b341f"
          strokeWidth="1.3"
          strokeLinejoin="round"
        />
        <path d="M 39 68 C 48 72, 70 72, 99 72 L 99 74 C 68 74, 48 74, 40 70 Z" fill="#d97c54" />
        <path d="M 52 53 C 64 52, 71 56, 70 63 C 69 69, 60 70, 50 67" fill="#ffc299" stroke="#9e5031" strokeWidth="1.2" strokeLinecap="round" />
        <path d="M 57 55 C 63 55, 67 57, 67 61 C 67 65, 63 66, 57 65 Z" fill="#ffd9be" stroke="#c46d47" strokeWidth="0.9" />
      </g>

      {/* 可动大拇指（以 (128, 76) 为圆盘关节枢轴，蓄力收指与上弹全程无接缝） */}
      <g className="flick-thumb">
        <path
          d="M 146 69
             C 138 57, 130 47, 119 39
             C 111 33, 107 23, 103 14
             C 100 10, 94 11, 91 17
             C 88 25, 89 36, 95 45
             C 101 54, 103 63, 103 72
             A 22 22 0 0 0 146 69 Z"
          fill={`url(#palmFill-${uid})`}
        />
        <path
          d="M 146 69
             C 138 57, 130 47, 119 39
             C 111 33, 107 23, 103 14
             C 100 10, 94 11, 91 17
             C 88 25, 89 36, 95 45
             C 101 54, 103 63, 103 71"
          stroke="#6b341f"
          strokeWidth="1.3"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
        <path d="M 143 68 C 135 56, 127 47, 117 39 C 109 33, 105 24, 101 15" stroke="#ffe5ce" strokeWidth="2" strokeLinecap="round" fill="none" />
        <path d="M 91 20 C 89 28, 91 37, 97 45 C 102 52, 104 60, 104 68 L 101 68 C 101 60, 98 52, 93 45 C 88 37, 88 27, 91 20 Z" fill="#e0865e" />
      </g>

      {/* 虎口鱼际折线（压在圆盘关节上方，进一步遮蔽旋转接缝） */}
      <path d="M 103 61 C 104 76, 110 89, 122 96" stroke="#b85d3b" strokeWidth="1.5" strokeLinecap="round" fill="none" />

      {/* 白衬衫袖口 + 深炭灰西装袖管（与骰盅右手视觉完全统一） */}
      <path d="M 165 70 L 179 72 L 175 106 L 161 104 Z" fill="#f8fafc" />
      <path d="M 161 104 L 175 106 L 172 131 L 158 129 Z" fill="#cbd5e1" />
      <path d="M 165 70 L 179 72 L 172 131 L 158 129 Z" stroke="#64748b" strokeWidth="1.2" strokeLinejoin="round" fill="none" />
      <path d="M 179 69 L 236 73 L 236 109 L 175 106 Z" fill="#27272a" />
      <path d="M 175 106 L 236 109 L 236 142 L 171 136 Z" fill="#18181b" />
      <path d="M 236 73 L 179 69 L 171 136 L 236 142" stroke="#09090b" strokeWidth="1.2" strokeLinejoin="round" fill="none" />
    </svg>
  );
};

// 3 枚硬币扇形弧线轨迹配置（左 / 中 / 右）
const THREE_FAN_TRACKS = [
  { x: -78, peakY: -64, tilt: -14, rotY: 540, rotX: 720, landDelay: 0 },
  { x: 0, peakY: -94, tilt: 0, rotY: 360, rotX: 900, landDelay: 0.11 },
  { x: 78, peakY: -64, tilt: 14, rotY: -540, rotX: 720, landDelay: 0.22 },
];

// 5 枚硬币喷泉抛洒轨迹配置（5 点拱形瀑布落桌）
const FIVE_CASCADE_TRACKS = [
  { x: -92, peakY: -46, tilt: -20, rotY: 540, rotX: 720, landDelay: 0 },
  { x: -46, peakY: -82, tilt: -10, rotY: -360, rotX: 900, landDelay: 0.085 },
  { x: 0, peakY: -104, tilt: 0, rotY: 720, rotX: 1080, landDelay: 0.17 },
  { x: 46, peakY: -82, tilt: 10, rotY: 360, rotX: 900, landDelay: 0.255 },
  { x: 92, peakY: -46, tilt: 20, rotY: -540, rotX: 720, landDelay: 0.34 },
];

/**
 * 统一硬币排布：
 * - 手机端（< sm）：1 / 3 枚一排，5 枚上 3 下 2；
 * - 电脑端（sm+）：1–5 枚全部单行展示。
 */
const CoinRowLayout: React.FC<{
  count: number;
  children: React.ReactNode[];
  gapClass: string;
}> = ({ count, children, gapClass }) => {
  const firstRowCount = count <= 3 ? count : 3;
  const row1 = children.slice(0, firstRowCount);
  const row2 = children.slice(firstRowCount);
  return (
    <div className={`flex flex-col sm:flex-row items-center justify-center gap-y-4 sm:gap-y-0 ${gapClass}`}>
      <div className={`flex items-center justify-center ${gapClass}`}>{row1}</div>
      {row2.length > 0 && (
        <div className={`flex items-center justify-center ${gapClass}`}>{row2}</div>
      )}
    </div>
  );
};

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
  const [landedFlips, setLandedFlips] = useState<(1 | 0)[] | null>(null);
  const runIdRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);
  const committedRef = useRef(false);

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
    setLandedFlips(null);
    setModalOpen(false);
  };

  useEffect(() => {
    if (!modalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (tossPhase === 'landed') {
        playClick(720);
        setModalOpen(false);
      } else {
        handleAbortAndClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modalOpen, tossPhase]);

  const handleSelectCount = (n: 1 | 3 | 5) => {
    playClick(700);
    setCount(n);
    setStageSides(new Array<1 | 0 | null>(n).fill(null));
  };

  const handleToss = async () => {
    if (loading) return;
    setError(null);

    abortRef.current?.abort();
    const ac = new AbortController();
    abortRef.current = ac;

    const runId = ++runIdRef.current;
    const activeStyle = styleId;
    const activeDim = dimension;
    const activeCount = count;

    committedRef.current = false;
    setLoading(true);
    setLandedFlips(null);
    setTossPhase('launching');
    setModalOpen(true);

    // Start RANDOM.ORG request immediately in parallel with hand flick / toss choreography
    const apiPromise = generateSignedIntegers(activeCount, 0, 1, true, { signal: ac.signal });
    // Prevent unhandled promise rejection if aborted or failed during pre-await animation
    apiPromise.catch(() => {});

    try {
      if (activeCount === 1) {
        // 1 枚：拇指蓄力回缩 -> 200ms 瞬间弹起硬币 + 金属银鸣 -> 460ms 切入高空翻转
        window.setTimeout(() => {
          if (runIdRef.current === runId) playCoinClink();
        }, 200);
        await new Promise((r) => setTimeout(r, 460));
      } else if (activeCount === 3) {
        // 3 枚：右手上抛 + 三枚扇形齐飞，3 次清脆错落银鸣
        [90, 170, 250].forEach((ms) => {
          window.setTimeout(() => {
            if (runIdRef.current === runId) playCoinClink();
          }, ms);
        });
        await new Promise((r) => setTimeout(r, 420));
      } else {
        // 5 枚：右手上抛 + 五枚喷泉抛洒，5 连清脆金属脆响
        [70, 135, 200, 265, 330].forEach((ms) => {
          window.setTimeout(() => {
            if (runIdRef.current === runId) playCoinClink();
          }, ms);
        });
        await new Promise((r) => setTimeout(r, 440));
      }
      if (runIdRef.current !== runId) return;

      setTossPhase('airborne');
      const airStart = Date.now();
      const resp = await apiPromise;
      if (runIdRef.current !== runId) return;

      const flips = resp.data.map((v) => (v === 1 ? 1 : 0)) as (1 | 0)[];
      const airElapsed = Date.now() - airStart;
      const minAirMs = activeCount === 1 ? 660 : activeCount === 3 ? 720 : 780;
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
        [0, 110, 220].forEach((ms) => {
          window.setTimeout(() => {
            if (runIdRef.current === runId) playCoinClink();
          }, ms);
        });
      } else {
        [0, 85, 170, 255, 340].forEach((ms) => {
          window.setTimeout(() => {
            if (runIdRef.current === runId) playCoinClink();
          }, ms);
        });
      }
      window.setTimeout(() => {
        if (runIdRef.current === runId) playRevealChord();
      }, activeCount === 1 ? 130 : activeCount === 3 ? 280 : 380);

      if (!committedRef.current) {
        committedRef.current = true;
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
      }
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

  const styleMeta = COIN_STYLES.find((s) => s.id === styleId) ?? COIN_STYLES[0];
  const modalActionLabel =
    count === 1
      ? tossPhase === 'launching'
        ? '拇指蓄力弹起硬币…'
        : tossPhase === 'airborne'
          ? '单枚硬币高空翻滚中…'
          : '硬币已落定！'
      : count === 3
        ? tossPhase === 'launching'
          ? '右手扇形齐抛三枚硬币…'
          : tossPhase === 'airborne'
            ? '三钱空中回旋采样中…'
            : '三枚硬币依次落盘！'
        : tossPhase === 'launching'
          ? '右手喷泉抛洒五枚硬币…'
          : tossPhase === 'airborne'
            ? '五枚硬币空中散射翻滚中…'
            : '五枚硬币瀑布落桌！';

  return (
    <div className="space-y-4">
      <div className="skin-card p-4 sm:p-5 space-y-4">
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
        <div className="skin-well p-4 sm:p-6 min-h-[172px] flex items-center justify-center">
          <CoinRowLayout count={stageSides.length} gapClass="gap-x-3 sm:gap-x-5">
            {stageSides.map((side, idx) => (
              <div key={idx} className="flex flex-col items-center gap-2 shrink-0">
                <CoinVisual styleId={styleId} side={side} dimension={dimension} size="lg" />
                <span className="text-xs font-bold" style={{ color: 'var(--fg-secondary)' }}>
                  {side === null ? '待抛投' : side === 1 ? '正面' : '反面'}
                </span>
              </div>
            ))}
          </CoinRowLayout>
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
          <div className="w-full min-w-0 max-w-full overflow-hidden text-xs sm:text-sm flex items-start gap-2" style={{ color: 'var(--danger)' }}>
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span className="min-w-0 flex-1 break-words [overflow-wrap:anywhere]">{error}</span>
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

      {/* Coin Toss Modal (v1 Anatomical Hand Rig + 1 / 3 / 5 distinct coin choreography) */}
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
              className="relative z-10 w-full max-w-md sm:max-w-[540px] skin-card p-4 sm:p-6 text-center space-y-5"
            >
              <button
                type="button"
                onClick={() => {
                  if (tossPhase === 'landed') {
                    playClick(720);
                    setModalOpen(false);
                  } else {
                    handleAbortAndClose();
                  }
                }}
                className="skin-btn-ghost absolute top-3.5 right-3.5 w-8 h-8 flex items-center justify-center"
                aria-label={tossPhase === 'landed' ? '关闭弹窗' : '中止请求并关闭'}
              >
                <X className="w-4 h-4" />
              </button>

              <div className="text-sm font-bold px-8">{modalActionLabel}</div>

              <div
                className={`coin-stage is-${tossPhase} ${count > 1 ? 'is-multi-toss' : ''} skin-well ${
                  tossPhase === 'landed'
                    ? 'min-h-[264px] px-4 py-6 justify-center'
                    : 'h-[264px] px-4 pb-6 justify-end'
                } flex flex-col items-center relative overflow-hidden`}
                style={{
                  background:
                    'radial-gradient(circle at 50% 68%, rgba(245,158,11,0.14) 0%, rgba(15,23,42,0.34) 74%)',
                }}
              >
                {/* ================= 1 枚：单枚拇指弹币 ================= */}
                {count === 1 && tossPhase !== 'landed' && (
                  <div className="relative z-10 w-full h-full flex items-center justify-center">
                    <motion.div
                      key={`single-${tossPhase}`}
                      className="preserve-3d absolute"
                      initial={
                        tossPhase === 'launching'
                          ? { y: 24, x: -6, rotateX: 68, rotateY: 0, scale: 0.88 }
                          : { y: -74, x: 0, rotateX: 0, rotateY: 0, scale: 1.04 }
                      }
                      animate={
                        tossPhase === 'launching'
                          ? {
                              y: [24, 24, -78],
                              x: [-6, -6, 0],
                              rotateX: [68, 72, 460],
                              rotateY: 0,
                              scale: [0.88, 0.88, 1.04],
                            }
                          : {
                              y: [-74, -108, -74],
                              rotateX: [0, 720, 1440],
                              rotateY: [0, 24, 0],
                              scale: [1.04, 1.12, 1.04],
                            }
                      }
                      transition={
                        tossPhase === 'airborne'
                          ? { repeat: Infinity, duration: 0.62, ease: 'linear' }
                          : { duration: 0.44, times: [0, 0.44, 1], ease: [0.22, 1, 0.36, 1] }
                      }
                    >
                      <CoinVisual styleId={styleId} side={1} dimension="3d" size="lg" flipping={true} />
                    </motion.div>
                  </div>
                )}

                {/* ================= 3 枚：扇形齐抛 ================= */}
                {count === 3 && tossPhase !== 'landed' && (
                  <div className="relative z-10 w-full h-full flex items-center justify-center">
                    {THREE_FAN_TRACKS.map((track, idx) => (
                      <motion.div
                        key={`fan-${tossPhase}-${idx}`}
                        className="preserve-3d absolute"
                        initial={{ x: -6, y: 36, rotateZ: 0, rotateX: 62, rotateY: 0, scale: 0.78 }}
                        animate={
                          tossPhase === 'launching'
                            ? {
                                x: [-6, track.x],
                                y: [36, track.peakY * 0.78],
                                rotateZ: [0, track.tilt],
                                rotateX: [62, 420],
                                rotateY: [0, track.rotY * 0.4],
                                scale: [0.78, 0.96],
                              }
                            : {
                                x: [track.x, track.x * 1.05, track.x],
                                y: [track.peakY * 0.68, track.peakY, track.peakY * 0.68],
                                rotateZ: [track.tilt, -track.tilt * 0.45, track.tilt],
                                rotateX: [0, track.rotX],
                                rotateY: [0, track.rotY],
                                scale: [0.95, 1.05, 0.95],
                              }
                        }
                        transition={
                          tossPhase === 'airborne'
                            ? { repeat: Infinity, duration: 0.68, delay: idx * 0.06, ease: 'linear' }
                            : { duration: 0.38, delay: idx * 0.045, ease: [0.22, 1, 0.36, 1] }
                        }
                      >
                        <CoinVisual styleId={styleId} side={1} dimension="3d" size="md" flipping={true} />
                      </motion.div>
                    ))}
                  </div>
                )}

                {/* ================= 5 枚：喷泉抛洒 ================= */}
                {count === 5 && tossPhase !== 'landed' && (
                  <div className="relative z-10 w-full h-full flex items-center justify-center">
                    {FIVE_CASCADE_TRACKS.map((track, idx) => (
                      <motion.div
                        key={`cascade-${tossPhase}-${idx}`}
                        className="preserve-3d absolute"
                        initial={{ x: -6, y: 42, rotateZ: 0, rotateX: 68, rotateY: 0, scale: 0.7 }}
                        animate={
                          tossPhase === 'launching'
                            ? {
                                x: [-6, track.x],
                                y: [42, track.peakY * 0.78],
                                rotateZ: [0, track.tilt],
                                rotateX: [68, 420],
                                rotateY: [0, track.rotY * 0.5],
                                scale: [0.7, 0.92],
                              }
                            : {
                                x: [track.x * 0.94, track.x * 1.04, track.x * 0.94],
                                y: [track.peakY * 0.58, track.peakY, track.peakY * 0.58],
                                rotateZ: [track.tilt, -track.tilt * 0.55, track.tilt],
                                rotateX: [0, track.rotX],
                                rotateY: [0, track.rotY],
                                scale: [0.88, 1.02, 0.88],
                              }
                        }
                        transition={
                          tossPhase === 'airborne'
                            ? { repeat: Infinity, duration: 0.64, delay: idx * 0.05, ease: 'linear' }
                            : { duration: 0.4, delay: idx * 0.04, ease: [0.22, 1, 0.36, 1] }
                        }
                      >
                        <CoinVisual styleId={styleId} side={1} dimension="3d" size="md" flipping={true} />
                      </motion.div>
                    ))}
                  </div>
                )}

                {/* ================= 落定揭晓（1 / 3 / 5 差异化落桌节奏） ================= */}
                {tossPhase === 'landed' && landedFlips && (
                  <div className="relative z-10 space-y-4 w-full flex flex-col items-center">
                    <CoinRowLayout count={landedFlips.length} gapClass="gap-x-3.5 sm:gap-x-5">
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
                              scale: count === 1 ? 1.18 : 1.12,
                              opacity: 0,
                              y: count === 1 ? -96 : -68,
                              rotateX: 64,
                              rotateY: 0,
                            }}
                            animate={{
                              scale: 1,
                              opacity: 1,
                              y: [count === 1 ? -96 : -68, 4, -10, 0],
                              rotateX: [64, 0, 10, 0],
                              rotateY: 0,
                            }}
                            transition={{
                              duration: 0.48,
                              delay,
                              times: [0, 0.62, 0.82, 1],
                              ease: [0.22, 1, 0.36, 1],
                            }}
                            className="flex flex-col items-center gap-1.5 shrink-0"
                          >
                            <CoinVisual
                              styleId={styleId}
                              side={side}
                              dimension={dimension}
                              size={count === 1 ? 'lg' : 'md'}
                              flipping={false}
                            />
                            <span className="text-xs font-bold px-2.5 py-0.5 skin-badge">
                              {side === 1 ? '正面' : '反面'}
                            </span>
                          </motion.div>
                        );
                      })}
                    </CoinRowLayout>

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

                {/* Single Persistent Anatomical Hand Rig */}
                <div className="coin-flick-rig">
                  <CoinFlickHand />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2.5">
                {tossPhase !== 'landed' ? (
                  <button
                    type="button"
                    onClick={handleAbortAndClose}
                    className="skin-btn-ghost px-4 py-2 text-xs inline-flex items-center gap-1.5"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>中止请求</span>
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => {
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
                      onClick={() => void handleToss()}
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
    </div>
  );
};
