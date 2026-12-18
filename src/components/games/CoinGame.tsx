import React, { useRef, useState } from 'react';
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
  const [tossPhase, setTossPhase] = useState<'airborne' | 'landed'>('airborne');
  const [landedFlips, setLandedFlips] = useState<(1 | 0)[] | null>(null);

  const handleSelectCount = (n: 1 | 3 | 5) => {
    playClick(700);
    setCount(n);
    setStageSides(new Array<1 | 0 | null>(n).fill(null));
  };

  const handleToss = async () => {
    if (loading) return;
    setError(null);
    playCoinClink();

    const activeStyle = styleId;
    const activeDim = dimension;
    setLoading(true);
    setLandedFlips(null);
    setTossPhase('airborne');
    setModalOpen(true);

    const startedAt = Date.now();
    try {
      const resp = await generateSignedIntegers(count, 0, 1, true);
      const flips = resp.data.map((v) => (v === 1 ? 1 : 0)) as (1 | 0)[];
      const elapsed = Date.now() - startedAt;
      if (elapsed < 900) {
        await new Promise((r) => setTimeout(r, 900 - elapsed));
      }

      setLandedFlips(flips);
      setTossPhase('landed');
      setStageSides(flips);
      playCoinClink();
      playRevealChord();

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
      setModalOpen(false);
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  const styleMeta = COIN_STYLES.find((s) => s.id === styleId) ?? COIN_STYLES[0];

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
        <div className="skin-well p-6 min-h-[168px] flex flex-wrap items-center justify-center gap-5">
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
          <span>{loading ? '高抛翻转采样中…' : `弹抛${styleMeta.name}（${count} 枚）`}</span>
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

      {/* Coin Toss Modal */}
      <AnimatePresence>
        {modalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/65 backdrop-blur-xs"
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
              <div className="text-sm font-bold">
                {tossPhase === 'airborne' ? '硬币高空翻转中…' : '硬币已落定！'}
              </div>

              <div className="skin-well p-6 min-h-[180px] flex flex-wrap items-center justify-center gap-4">
                {tossPhase === 'airborne'
                  ? Array.from({ length: count }).map((_, idx) => (
                      <motion.div
                        key={`airborne-${idx}`}
                        className="preserve-3d"
                        animate={{
                          y: [0, -52, 0],
                          rotateY: [0, 360, 720],
                          rotateX: [0, 180, 360],
                        }}
                        transition={{
                          repeat: Infinity,
                          duration: 0.68,
                          delay: idx * 0.07,
                          ease: 'linear',
                        }}
                      >
                        <CoinVisual styleId={styleId} side={1} dimension="3d" size="lg" flipping={true} />
                      </motion.div>
                    ))
                  : landedFlips?.map((side, idx) => (
                      <motion.div
                        key={`landed-${idx}-${side}`}
                        initial={{ scale: 1.18, opacity: 0, y: -20, rotateX: 75, rotateY: 0 }}
                        animate={{ scale: 1, opacity: 1, y: 0, rotateX: 0, rotateY: 0 }}
                        transition={{
                          duration: 0.28,
                          delay: idx * 0.06,
                          ease: [0.22, 1, 0.36, 1],
                        }}
                        className="flex flex-col items-center gap-2"
                      >
                        <CoinVisual styleId={styleId} side={side} dimension={dimension} size="lg" flipping={false} />
                        <span className="text-xs font-bold px-2.5 py-0.5 skin-badge">
                          {side === 1 ? '正面' : '反面'}
                        </span>
                      </motion.div>
                    ))}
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
