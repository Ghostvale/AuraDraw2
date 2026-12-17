import React, { useEffect, useRef, useState } from 'react';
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
  const [cupPhase, setCupPhase] = useState<'shaking' | 'opened'>('shaking');
  const [pendingRes, setPendingRes] = useState<{ rolls: number[]; resp: SignedIntegersResponse } | null>(null);
  const committedRef = useRef(false);

  // Reset stage idle dice to positional [1, 2, ... count] when count changes
  const handleSelectCount = (n: number) => {
    playClick(700);
    setCount(n);
    setStageValues(Array.from({ length: n }, (_, i) => i + 1));
  };

  useEffect(() => {
    if (!modalOpen || cupPhase !== 'shaking') return;
    const id = window.setInterval(() => {
      playDiceTick();
    }, 135);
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

    const activeDim = dimension;
    setLoading(true);
    committedRef.current = false;
    setPendingRes(null);
    setCupPhase('shaking');
    setModalOpen(true);

    const startedAt = Date.now();
    try {
      const resp = await generateSignedIntegers(count, 1, 6, true);
      const rolls = resp.data;
      const elapsed = Date.now() - startedAt;
      if (elapsed < 950) {
        await new Promise((r) => setTimeout(r, 950 - elapsed));
      }
      setPendingRes({ rolls, resp });
      setCupPhase('opened');
      playRevealChord();
      commitRoll({ rolls, resp }, activeDim);
    } catch (err) {
      setModalOpen(false);
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  const handleSkip = () => {
    if (!pendingRes) return;
    playClick(740);
    setCupPhase('opened');
    commitRoll(pendingRes, dimension);
    setModalOpen(false);
  };

  const stageSum = stageValues.reduce((a, b) => a + b, 0);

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

        {/* Dice Felt Table Stage */}
        <div className="skin-well p-6 flex flex-col items-center justify-center gap-4 min-h-[168px]">
          <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-5">
            {stageValues.map((val, idx) => (
              <DieVisual key={idx} value={val} dimension={dimension} size="md" />
            ))}
          </div>
          <span className="text-xs font-mono-num px-2.5 py-0.5 skin-badge font-semibold">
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

      {/* Dice Cup Shaking & Reveal Stage Modal */}
      <AnimatePresence>
        {modalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/65 backdrop-blur-xs"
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
              <div className="text-sm font-bold">
                {cupPhase === 'shaking' ? '正在摇晃骰盅并请求真随机点数…' : '开盅揭晓！'}
              </div>

              <div className="skin-well p-6 min-h-[190px] flex flex-col items-center justify-center relative overflow-hidden">
                {cupPhase === 'shaking' ? (
                  <motion.div
                    key="cup-shaking"
                    animate={{
                      x: [-14, 16, -12, 14, 0],
                      y: [-6, 4, -8, 3, 0],
                      rotate: [-8, 9, -7, 8, 0],
                    }}
                    transition={{ repeat: Infinity, duration: 0.42, ease: 'easeInOut' }}
                    className="flex flex-col items-center"
                  >
                    {/* Stylized 3D Leather/Metal Dice Cup */}
                    <svg width="118" height="118" viewBox="0 0 120 120">
                      <defs>
                        <linearGradient id="cupBody" x1="0" y1="0" x2="1" y2="0">
                          <stop offset="0%" stopColor="#27272a" />
                          <stop offset="45%" stopColor="#52525b" />
                          <stop offset="100%" stopColor="#18181b" />
                        </linearGradient>
                      </defs>
                      <path
                        d="M28 24 C28 16 92 16 92 24 L102 96 C102 104 18 104 18 96 Z"
                        fill="url(#cupBody)"
                        stroke="#d97706"
                        strokeWidth="3"
                      />
                      <line x1="25" y1="42" x2="95" y2="42" stroke="#f59e0b" strokeWidth="2.5" />
                      <ellipse cx="60" cy="96" rx="42" ry="8" fill="#09090b" stroke="#d97706" strokeWidth="2" />
                    </svg>
                  </motion.div>
                ) : (
                  pendingRes && (
                    <motion.div
                      key="cup-opened"
                      initial={{ opacity: 0, scale: 0.85, x: 0, y: 12, rotate: 0 }}
                      animate={{ opacity: 1, scale: 1, x: 0, y: 0, rotate: 0 }}
                      className="space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-center gap-2.5">
                        {pendingRes.rolls.map((v, idx) => (
                          <DieVisual key={idx} value={v} dimension={dimension} size="md" />
                        ))}
                      </div>
                      <div className="text-sm font-mono-num font-bold" style={{ color: 'var(--accent)' }}>
                        合计 {pendingRes.rolls.reduce((a, b) => a + b, 0)} 点
                      </div>
                    </motion.div>
                  )
                )}
              </div>

              <div className="flex justify-center">
                {cupPhase === 'shaking' ? (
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
