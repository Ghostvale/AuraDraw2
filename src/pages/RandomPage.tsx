import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AlertCircle, FastForward, Hash, Radio, Sparkles, Trash2, X } from 'lucide-react';
import {
  clampAdvisoryDelayMs,
  generateSignedInteger,
  isRequestAbortedError,
  isSystemEntropyMeta,
  validateIntegers,
  type SignedIntegersResponse,
} from '../utils/randomSigned';
import { SignatureCard } from '../components/SignatureCard';
import { playBallPop, playClick, playRevealChord } from '../utils/sound';

interface RandomRecord {
  id: string;
  seqNumber: number;
  min: number;
  max: number;
  value: number;
  resp: SignedIntegersResponse;
}

const PRESETS: { label: string; min: number; max: number }[] = [
  { label: '1 ~ 100', min: 1, max: 100 },
  { label: '1 ~ 1000', min: 1, max: 1000 },
  { label: '1 ~ 10', min: 1, max: 10 },
  { label: '0 ~ 9', min: 0, max: 9 },
  { label: '-100 ~ 100', min: -100, max: 100 },
];

export const RandomPage: React.FC = () => {
  const [minText, setMinText] = useState('1');
  const [maxText, setMaxText] = useState('100');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [cooldown, setCooldown] = useState(false);

  const [records, setRecords] = useState<RandomRecord[]>([]);
  const seqRef = useRef(1);

  // Stage modal state
  const [stageOpen, setStageOpen] = useState(false);
  const [stagePhase, setStagePhase] = useState<'sampling' | 'revealing' | 'done'>('sampling');
  const [pendingResp, setPendingResp] = useState<{
    min: number;
    max: number;
    resp: SignedIntegersResponse;
    receivedAt: number;
  } | null>(null);
  const [revealedCount, setRevealedCount] = useState(0);
  const [rollingTick, setRollingTick] = useState(0);
  const committedRef = useRef(false);
  const abortRef = useRef<AbortController | null>(null);
  const runIdRef = useRef(0);
  const cooldownTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      runIdRef.current += 1;
      abortRef.current?.abort();
      abortRef.current = null;
      if (cooldownTimerRef.current !== null) {
        window.clearTimeout(cooldownTimerRef.current);
        cooldownTimerRef.current = null;
      }
    };
  }, []);

  // Deterministic rolling visual digits while awaiting API
  useEffect(() => {
    if (!stageOpen || stagePhase === 'done') return;
    const id = window.setInterval(() => {
      setRollingTick((t) => (t + 1) % 1000);
    }, 55);
    return () => window.clearInterval(id);
  }, [stageOpen, stagePhase]);

  const commitResult = (payload: {
    min: number;
    max: number;
    resp: SignedIntegersResponse;
    receivedAt: number;
  }) => {
    if (committedRef.current) return;
    committedRef.current = true;
    const val = payload.resp.data[0] ?? 0;
    const seq = seqRef.current++;
    setRecords((prev) => [
      {
        id: `${Date.now()}-${seq}`,
        seqNumber: seq,
        min: payload.min,
        max: payload.max,
        value: val,
        resp: payload.resp,
      },
      ...prev,
    ]);

    const delay = Math.max(
      0,
      clampAdvisoryDelayMs(payload.resp.advisoryDelay) - (Date.now() - payload.receivedAt)
    );
    if (delay > 0) {
      setCooldown(true);
      if (cooldownTimerRef.current !== null) {
        window.clearTimeout(cooldownTimerRef.current);
      }
      cooldownTimerRef.current = window.setTimeout(() => {
        setCooldown(false);
        cooldownTimerRef.current = null;
      }, delay);
    }
  };

  // Sequential digit lock-in once API response arrives
  useEffect(() => {
    if (!stageOpen || stagePhase !== 'revealing' || !pendingResp) return;
    const chars = String(pendingResp.resp.data[0] ?? 0).split('');
    if (revealedCount < chars.length) {
      const t = window.setTimeout(() => {
        playBallPop(revealedCount);
        setRevealedCount((c) => c + 1);
      }, 170);
      return () => window.clearTimeout(t);
    } else {
      playRevealChord();
      setStagePhase('done');
      commitResult(pendingResp);
    }
  }, [stageOpen, stagePhase, pendingResp, revealedCount]);

  const handleSkipStage = () => {
    playClick(760);
    if (pendingResp) {
      const len = String(pendingResp.resp.data[0] ?? 0).length;
      setRevealedCount(len);
      setStagePhase('done');
      commitResult(pendingResp);
      setStageOpen(false);
    }
  };

  const handleAbortAndClose = () => {
    playClick(600);
    runIdRef.current += 1;
    abortRef.current?.abort();
    abortRef.current = null;
    setLoading(false);
    setPendingResp(null);
    setRevealedCount(0);
    setStagePhase('sampling');
    setStageOpen(false);
  };

  useEffect(() => {
    if (!stageOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (stagePhase === 'done') {
        playClick(720);
        setStageOpen(false);
      } else {
        handleAbortAndClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [stageOpen, stagePhase]);

  const handleGenerate = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (loading || cooldown) return;
    setError(null);

    const min = Number(minText.trim());
    const max = Number(maxText.trim());
    if (minText.trim() === '' || maxText.trim() === '' || Number.isNaN(min) || Number.isNaN(max)) {
      setError('请输入有效的整数最小值与最大值。');
      return;
    }
    try {
      validateIntegers(1, min, max);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      return;
    }

    abortRef.current?.abort();
    const ac = new AbortController();
    abortRef.current = ac;
    const runId = ++runIdRef.current;

    playClick(740);
    setLoading(true);
    committedRef.current = false;
    setPendingResp(null);
    setRevealedCount(0);
    setStagePhase('sampling');
    setStageOpen(true);

    const startedAt = Date.now();
    try {
      const resp = await generateSignedInteger(min, max, { signal: ac.signal });
      const receivedAt = Date.now();
      if (runId !== runIdRef.current) return;
      const elapsed = receivedAt - startedAt;
      if (elapsed < 650) {
        await new Promise((r) => setTimeout(r, 650 - elapsed));
        if (runId !== runIdRef.current) return;
      }
      setPendingResp({ min, max, resp, receivedAt });
      setStagePhase('revealing');
    } catch (err) {
      if (runId !== runIdRef.current || isRequestAbortedError(err)) return;
      setStageOpen(false);
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      if (abortRef.current === ac) {
        abortRef.current = null;
      }
      if (runId === runIdRef.current) {
        setLoading(false);
      }
    }
  };

  const handleClearAll = () => {
    playClick(540);
    setRecords([]);
    seqRef.current = 1;
  };

  const targetChars = pendingResp ? String(pendingResp.resp.data[0] ?? 0).split('') : ['•', '•', '•'];

  return (
    <div className="space-y-5">
      {/* Parameter Control Panel */}
      <section className="skin-card p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2">
            <Hash className="w-5 h-5" style={{ color: 'var(--accent)' }} />
            <h1 className="font-display font-bold text-xl">随机整数生成</h1>
          </div>
          <span className="text-xs font-mono-num" style={{ color: 'var(--fg-muted)' }}>
            闭区间 [min, max] · 大气随机数
          </span>
        </div>

        {/* Quick Presets */}
        <div className="flex items-center gap-1.5 mb-3">
          <span className="text-xs shrink-0" style={{ color: 'var(--fg-muted)' }}>
            快捷区间：
          </span>
          <div className="flex-1 min-w-0 flex items-center gap-1.5 flex-nowrap overflow-x-auto overflow-y-hidden no-scrollbar touch-pan-x overscroll-x-contain overscroll-y-none py-1.5 px-1">
            {PRESETS.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => {
                  playClick(680);
                  setMinText(String(p.min));
                  setMaxText(String(p.max));
                  setError(null);
                }}
                className="skin-btn-ghost px-2.5 py-1 text-xs font-mono-num shrink-0"
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleGenerate} className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
          <label className="sm:col-span-4 block space-y-1.5">
            <span className="text-xs font-semibold" style={{ color: 'var(--fg-secondary)' }}>
              最小值 (Min)
            </span>
            <input
              type="number"
              inputMode="numeric"
              value={minText}
              onChange={(e) => setMinText(e.target.value)}
              className="skin-input w-full px-3.5 py-2.5 font-mono-num text-base font-bold"
              placeholder="1"
            />
          </label>

          <label className="sm:col-span-4 block space-y-1.5">
            <span className="text-xs font-semibold" style={{ color: 'var(--fg-secondary)' }}>
              最大值 (Max)
            </span>
            <input
              type="number"
              inputMode="numeric"
              value={maxText}
              onChange={(e) => setMaxText(e.target.value)}
              className="skin-input w-full px-3.5 py-2.5 font-mono-num text-base font-bold"
              placeholder="100"
            />
          </label>

          <div className="sm:col-span-4">
            <button
              type="submit"
              disabled={loading || cooldown}
              className="skin-btn-primary w-full py-2.5 px-5 text-base flex items-center justify-center gap-2"
            >
              <Radio className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              <span>{loading ? '生成中…' : cooldown ? '请稍候…' : '生成随机数'}</span>
            </button>
          </div>
        </form>

        {error && (
          <div
            className="mt-4 p-3.5 w-full min-w-0 max-w-full overflow-hidden flex items-start gap-2.5 text-xs sm:text-sm"
            style={{
              background: 'color-mix(in srgb, var(--danger) 12%, var(--bg-card))',
              color: 'var(--danger)',
              borderRadius: 'var(--radius-control)',
              border: '1px solid var(--danger)',
            }}
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span className="min-w-0 flex-1 break-words [overflow-wrap:anywhere]">{error}</span>
          </div>
        )}
      </section>

      {/* Result Records Header & List */}
      <section className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <div className="text-sm font-bold flex items-center gap-2">
            <span>采样记录</span>
            <span className="text-xs font-mono-num px-2 py-0.5 skin-well" style={{ color: 'var(--fg-muted)' }}>
              {records.length} 条
            </span>
          </div>
          {records.length > 0 && (
            <button
              type="button"
              onClick={handleClearAll}
              className="skin-btn-ghost px-2.5 py-1 text-xs inline-flex items-center gap-1"
              style={{ color: 'var(--danger)' }}
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>清空记录</span>
            </button>
          )}
        </div>

        {records.length === 0 ? (
          <div className="skin-card p-8 text-center space-y-2">
            <Sparkles className="w-7 h-7 mx-auto opacity-45" style={{ color: 'var(--accent)' }} />
            <p className="text-sm font-semibold">尚无生成记录</p>
            <p className="text-xs" style={{ color: 'var(--fg-muted)' }}>
              设定整数上下界并点击「生成随机数」，将使用大气随机数生成并记录每次结果。
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {records.map((rec, idx) => (
              <SignatureCard
                key={rec.id}
                seqNumber={rec.seqNumber}
                badge={`区间 [${rec.min}, ${rec.max}]`}
                meta={rec.resp}
                highlight={idx === 0}
                onDelete={() => setRecords((prev) => prev.filter((item) => item.id !== rec.id))}
              >
                <div className="skin-well px-4 py-3.5 flex items-baseline justify-between gap-3">
                  <span className="font-mono-num font-bold text-3xl sm:text-4xl tracking-tight break-all">
                    {rec.value}
                  </span>
                  <span className="text-xs font-mono-num shrink-0" style={{ color: 'var(--fg-muted)' }}>
                    {isSystemEntropyMeta(rec.resp) ? 'SYSTEM ENTROPY' : '大气随机数'}
                  </span>
                </div>
              </SignatureCard>
            ))}
          </div>
        )}
      </section>

      {/* Atmospheric Entropy Sampling Stage Modal */}
      <AnimatePresence>
        {stageOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/60 backdrop-blur-xs"
              onClick={() => {
                if (stagePhase === 'done') setStageOpen(false);
              }}
            />

            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 18 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 12 }}
              transition={{ type: 'spring', stiffness: 400, damping: 30 }}
              className="relative z-10 w-full max-w-md skin-card p-6 text-center space-y-5"
            >
              <button
                type="button"
                onClick={() => {
                  if (stagePhase === 'done') {
                    playClick(720);
                    setStageOpen(false);
                  } else {
                    handleAbortAndClose();
                  }
                }}
                className="skin-btn-ghost absolute top-3.5 right-3.5 w-8 h-8 flex items-center justify-center"
                aria-label={stagePhase === 'done' ? '关闭弹窗' : '中止请求并关闭'}
              >
                <X className="w-4 h-4" />
              </button>

              <div className="inline-flex items-center gap-2 px-3 py-1 skin-badge text-xs font-semibold">
                <Radio className={`w-3.5 h-3.5 ${stagePhase !== 'done' ? 'animate-spin' : ''}`} />
                <span>
                  {stagePhase === 'sampling'
                    ? '正在生成大气随机数…'
                    : stagePhase === 'revealing'
                      ? '结果已就绪 · 正在逐位锁定'
                      : '结果已锁定'}
                </span>
              </div>

              {/* Radio Noise Spectrum Bars */}
              <div className="flex items-end justify-center gap-1.5 h-10 px-6">
                {Array.from({ length: 16 }).map((_, i) => {
                  const h =
                    stagePhase === 'done'
                      ? 12 + ((i * 7) % 18)
                      : 10 + Math.abs(Math.sin((rollingTick + i * 3) * 0.45)) * 28;
                  return (
                    <span
                      key={i}
                      className="w-1.5 rounded-full transition-all duration-75"
                      style={{
                        height: `${h}px`,
                        background: stagePhase === 'done' ? 'var(--success)' : 'var(--accent)',
                        opacity: 0.8,
                      }}
                    />
                  );
                })}
              </div>

              {/* Rolling Digit Slots */}
              <div className="skin-well p-4 flex flex-wrap items-center justify-center gap-2 min-h-[84px]">
                {targetChars.map((ch, idx) => {
                  const locked = pendingResp !== null && idx < revealedCount;
                  const fakeDigit = ch === '-' ? '-' : String((rollingTick + idx * 3) % 10);
                  return (
                    <div
                      key={idx}
                      className="w-11 h-14 sm:w-12 sm:h-16 flex items-center justify-center font-mono-num font-bold text-2xl sm:text-3xl transition-all"
                      style={{
                        background: 'var(--bg-card)',
                        border: `var(--border-w) solid ${locked ? 'var(--accent)' : 'var(--border-subtle)'}`,
                        borderRadius: 'var(--radius-control)',
                        boxShadow: 'var(--shadow-card)',
                        color: locked ? 'var(--fg-primary)' : 'var(--fg-muted)',
                      }}
                    >
                      {locked ? ch : fakeDigit}
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                {stagePhase !== 'done' ? (
                  pendingResp ? (
                    <button
                      type="button"
                      onClick={handleSkipStage}
                      className="skin-btn-ghost px-4 py-2 text-xs inline-flex items-center gap-1.5"
                    >
                      <FastForward className="w-3.5 h-3.5" />
                      <span>跳过逐位动画</span>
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
                        if (pendingResp) commitResult(pendingResp);
                        playClick(720);
                        setStageOpen(false);
                      }}
                      className="skin-btn-ghost px-5 py-2.5 text-sm"
                    >
                      保存关闭
                    </button>
                    <button
                      type="button"
                      disabled={loading || cooldown}
                      onClick={() => {
                        if (pendingResp) commitResult(pendingResp);
                        void handleGenerate();
                      }}
                      className="skin-btn-primary px-5 py-2.5 text-sm"
                    >
                      {cooldown ? '冷却中…' : '保存并再来一次'}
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
