import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AlertCircle, FastForward, Plus, Printer, Sparkles, Ticket, Trash2 } from 'lucide-react';
import {
  clampAdvisoryDelayMs,
  formatLocalTime,
  generateSignedLotto,
  generateSignedQixing,
  isSystemEntropyMeta,
  lotteryKindLabel,
  lottoBalls,
  qixingBalls,
  type LotteryKind,
  type SignedSequencesResponse,
  type TicketEntry,
} from '../utils/randomSigned';
import { SignatureCard } from '../components/SignatureCard';
import { ManualLotteryModal, type ManualLotteryPayload } from '../components/ManualLotteryModal';
import { TicketPrinterModal } from '../components/TicketPrinterModal';
import { playBallPop, playClick, playRevealChord } from '../utils/sound';

interface LotteryRecord {
  id: string;
  seqNumber: number;
  kind: LotteryKind;
  front: number[];
  back: number[];
  manual: boolean;
  localTime: string;
  resp?: SignedSequencesResponse;
}

export const LotteryPage: React.FC = () => {
  const [kind, setKind] = useState<LotteryKind>('lotto');
  const [loading, setLoading] = useState(false);
  const [cooldown, setCooldown] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [records, setRecords] = useState<LotteryRecord[]>([]);
  const seqRef = useRef(1);

  // Draw Stage Modal State
  const [stageOpen, setStageOpen] = useState(false);
  const [stageKind, setStageKind] = useState<LotteryKind>('lotto');
  const [stagePhase, setStagePhase] = useState<'mixing' | 'dropping' | 'done'>('mixing');
  const [pendingDraw, setPendingDraw] = useState<{
    kind: LotteryKind;
    front: number[];
    back: number[];
    resp: SignedSequencesResponse;
  } | null>(null);
  const [revealedBalls, setRevealedBalls] = useState(0);
  const [mixTick, setMixTick] = useState(0);
  const committedRef = useRef(false);

  // Manual Self-Pick Modal & Multi-View Ticket Display Modal State
  const [manualOpen, setManualOpen] = useState(false);
  const [printerOpen, setPrinterOpen] = useState(false);

  useEffect(() => {
    if (!stageOpen || stagePhase === 'done') return;
    const id = window.setInterval(() => setMixTick((t) => (t + 1) % 1000), 65);
    return () => window.clearInterval(id);
  }, [stageOpen, stagePhase]);

  const commitDraw = (payload: {
    kind: LotteryKind;
    front: number[];
    back: number[];
    resp: SignedSequencesResponse;
  }) => {
    if (committedRef.current) return;
    committedRef.current = true;
    const seq = seqRef.current++;
    setRecords((prev) => [
      {
        id: `${Date.now()}-${seq}`,
        seqNumber: seq,
        kind: payload.kind,
        front: payload.front,
        back: payload.back,
        manual: false,
        localTime: payload.resp.localTime,
        resp: payload.resp,
      },
      ...prev,
    ]);
    const delay = clampAdvisoryDelayMs(payload.resp.advisoryDelay);
    if (delay > 0) {
      setCooldown(true);
      setTimeout(() => setCooldown(false), delay);
    }
  };

  const handleAddManualRecord = (payload: ManualLotteryPayload) => {
    const seq = seqRef.current++;
    setRecords((prev) => [
      {
        id: `manual-${Date.now()}-${seq}`,
        seqNumber: seq,
        kind: payload.kind,
        front: payload.front,
        back: payload.back,
        manual: true,
        localTime: formatLocalTime(),
      },
      ...prev,
    ]);
  };

  useEffect(() => {
    if (!stageOpen || stagePhase !== 'dropping' || !pendingDraw) return;
    const totalBalls = pendingDraw.front.length + pendingDraw.back.length; // 7 balls
    if (revealedBalls < totalBalls) {
      const timer = window.setTimeout(() => {
        playBallPop(revealedBalls);
        setRevealedBalls((c) => c + 1);
      }, 240);
      return () => window.clearTimeout(timer);
    } else {
      playRevealChord();
      setStagePhase('done');
      commitDraw(pendingDraw);
    }
  }, [stageOpen, stagePhase, pendingDraw, revealedBalls]);

  const handleStartDraw = async () => {
    if (loading || cooldown) return;
    setError(null);
    playClick(760);

    const activeKind = kind;
    setLoading(true);
    committedRef.current = false;
    setStageKind(activeKind);
    setPendingDraw(null);
    setRevealedBalls(0);
    setStagePhase('mixing');
    setStageOpen(true);

    const startedAt = Date.now();
    try {
      const resp = activeKind === 'lotto' ? await generateSignedLotto() : await generateSignedQixing();
      const { front, back } = activeKind === 'lotto' ? lottoBalls(resp.data) : qixingBalls(resp.data);
      const elapsed = Date.now() - startedAt;
      if (elapsed < 850) {
        await new Promise((r) => setTimeout(r, 850 - elapsed));
      }
      setPendingDraw({ kind: activeKind, front, back, resp });
      setStagePhase('dropping');
    } catch (err) {
      setStageOpen(false);
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  const handleSkipStage = () => {
    playClick(740);
    if (pendingDraw) {
      setRevealedBalls(pendingDraw.front.length + pendingDraw.back.length);
      setStagePhase('done');
      commitDraw(pendingDraw);
      setStageOpen(false);
    }
  };

  const ticketEntries: TicketEntry[] = records
    .slice()
    .reverse()
    .map((r) => ({
      id: r.id,
      kind: r.kind,
      front: r.front,
      back: r.back,
      manual: r.manual,
      fallback: isSystemEntropyMeta(r.resp),
      seqNumber: r.seqNumber,
      serialNumber: r.resp?.serialNumber,
      completionTime: r.resp?.localTime ?? r.localTime,
      signature: r.resp?.signature,
    }));

  const frontCount = stageKind === 'lotto' ? 5 : 6;
  const backCount = stageKind === 'lotto' ? 2 : 1;

  return (
    <div className="space-y-5">
      {/* Top Lottery Control Console */}
      <section className="skin-card p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Ticket className="w-5 h-5" style={{ color: 'var(--accent)' }} />
            <h1 className="font-display font-bold text-xl">体彩选号与打票</h1>
          </div>

          {/* Game Switcher Tabs */}
          <div className="flex items-center gap-1.5 p-1 skin-well">
            {(['lotto', 'qixing'] as LotteryKind[]).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => {
                  playClick(700);
                  setKind(k);
                  setError(null);
                }}
                className={`px-3.5 py-1.5 text-xs sm:text-sm font-bold cursor-pointer transition-all ${
                  kind === k ? 'skin-btn-primary' : ''
                }`}
                style={kind === k ? undefined : { color: 'var(--fg-secondary)' }}
              >
                {lotteryKindLabel(k)}
              </button>
            ))}
          </div>
        </div>

        {/* Rule Spec Well */}
        <div className="skin-well p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs sm:text-sm space-y-1">
            <div className="font-bold">
              {kind === 'lotto'
                ? '超级大乐透 · 大气随机数选号'
                : '七星彩 · 大气随机数选号'}
            </div>
            <p className="text-xs" style={{ color: 'var(--fg-muted)' }}>
              {kind === 'lotto'
                ? '前区 5 个（1–35 不重复，升序排列）+ 后区 2 个（1–12 不重复，升序排列）'
                : '前区 6 位（每位 0–9 可重复，按位保序）+ 后区 1 个特别号（0–14）'}
            </p>
          </div>

          {/* Preview Sample Balls */}
          <div className="flex items-center gap-1.5 shrink-0">
            {Array.from({ length: kind === 'lotto' ? 5 : 6 }).map((_, i) => (
              <span
                key={`f-${i}`}
                className="lotto-ball-front w-7 h-7 flex items-center justify-center text-xs font-mono-num font-bold"
              >
                {kind === 'lotto' ? (i + 1) * 6 : i + 1}
              </span>
            ))}
            <span className="mx-0.5 opacity-40 text-xs">+</span>
            {Array.from({ length: kind === 'lotto' ? 2 : 1 }).map((_, i) => (
              <span
                key={`b-${i}`}
                className="lotto-ball-back w-7 h-7 flex items-center justify-center text-xs font-mono-num font-bold"
              >
                {kind === 'lotto' ? (i + 1) * 5 : 8}
              </span>
            ))}
          </div>
        </div>

        {/* Primary Action Row: Draw + Manual Pick + Multi-View Ticket Display */}
        <div className="grid grid-cols-2 sm:grid-cols-12 gap-2.5 sm:gap-3">
          <button
            type="button"
            disabled={loading || cooldown}
            onClick={handleStartDraw}
            className="col-span-2 sm:col-span-6 skin-btn-primary py-3 px-4 text-base flex items-center justify-center gap-2"
          >
            <Sparkles className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            <span>
              {loading
                ? '正在摇奖…'
                : cooldown
                  ? '摇奖舱复位中…'
                  : `开始摇奖 · ${lotteryKindLabel(kind)}`}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              playClick(740);
              setManualOpen(true);
            }}
            className="col-span-1 sm:col-span-3 skin-btn-ghost py-3 px-3 text-sm font-bold flex items-center justify-center gap-1.5"
          >
            <Plus className="w-4 h-4" style={{ color: 'var(--accent)' }} />
            <span>自选号码</span>
          </button>

          <button
            type="button"
            disabled={records.length === 0}
            onClick={() => {
              playClick(780);
              setPrinterOpen(true);
            }}
            className="col-span-1 sm:col-span-3 skin-btn-ghost py-3 px-3 text-sm font-bold flex items-center justify-center gap-1.5"
            title={records.length === 0 ? '请先摇奖或添加自选号码' : '多样式票面展示与全屏亮号'}
          >
            <Printer className="w-4 h-4" style={{ color: 'var(--accent)' }} />
            <span>打票展示{records.length > 0 ? ` (${records.length})` : ''}</span>
          </button>
        </div>

        {error && (
          <div
            className="p-3.5 w-full min-w-0 max-w-full overflow-hidden flex items-start gap-2.5 text-xs sm:text-sm"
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

      {/* Lottery History Cards */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2 px-1">
          <div className="text-sm font-bold flex items-center gap-2">
            <span>摇奖记录</span>
            <span className="text-xs font-mono-num px-2 py-0.5 skin-well" style={{ color: 'var(--fg-muted)' }}>
              {records.length} 注
            </span>
          </div>

          {records.length > 0 && (
            <button
              type="button"
              onClick={() => {
                playClick(540);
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

        {records.length === 0 ? (
          <div className="skin-card p-8 text-center space-y-2">
            <Ticket className="w-7 h-7 mx-auto opacity-45" style={{ color: 'var(--accent)' }} />
            <p className="text-sm font-semibold">尚无摇奖号码</p>
            <p className="text-xs" style={{ color: 'var(--fg-muted)' }}>
              点击上方「开始摇奖」由大气随机数机选号码，或点击「自选号码」手动录入；随后可点击「打票展示」查看拟真热敏票、大字打票单或全屏亮号。
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {records.map((rec, idx) => (
              <SignatureCard
                key={rec.id}
                seqNumber={rec.seqNumber}
                badge={lotteryKindLabel(rec.kind)}
                meta={rec.resp}
                timeLabel={rec.localTime}
                manualBadge="自选"
                manualNote="手动自选号码 · 无需签名验签"
                highlight={idx === 0}
                onDelete={() => setRecords((prev) => prev.filter((item) => item.id !== rec.id))}
              >
                <div className="skin-well p-3 flex flex-wrap items-center gap-2">
                  {rec.front.map((n, i) => (
                    <span
                      key={`f-${i}`}
                      className="lotto-ball-front w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center font-mono-num font-bold text-sm sm:text-base"
                    >
                      {n}
                    </span>
                  ))}
                  <span className="mx-1 font-bold opacity-40">+</span>
                  {rec.back.map((n, i) => (
                    <span
                      key={`b-${i}`}
                      className="lotto-ball-back w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center font-mono-num font-bold text-sm sm:text-base"
                    >
                      {n}
                    </span>
                  ))}
                </div>
              </SignatureCard>
            ))}
          </div>
        )}
      </section>

      {/* Dual-Chamber Lotto / 7-Reel Qixing Animated Draw Stage Modal */}
      <AnimatePresence>
        {stageOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/65 backdrop-blur-xs"
              onClick={() => {
                if (stagePhase === 'done') setStageOpen(false);
              }}
            />

            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 18 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 12 }}
              transition={{ type: 'spring', stiffness: 400, damping: 30 }}
              className="relative z-10 w-full max-w-lg skin-card p-5 sm:p-6 text-center space-y-5"
            >
              <div className="inline-flex items-center gap-2 px-3 py-1 skin-badge text-xs font-semibold">
                <Sparkles className={`w-3.5 h-3.5 ${stagePhase !== 'done' ? 'animate-spin' : ''}`} />
                <span>
                  {lotteryKindLabel(stageKind)} ·{' '}
                  {stagePhase === 'mixing'
                    ? '气动摇奖舱高速搅动中…'
                    : stagePhase === 'dropping'
                      ? '号码已就绪 · 彩球依次落槽'
                      : '摇奖完成'}
                </span>
              </div>

              {/* Dual Glass Mixing Chambers Visual */}
              {stageKind === 'lotto' ? (
                <div className="grid grid-cols-2 gap-3 max-w-sm mx-auto">
                  {/* Front Chamber */}
                  <div className="skin-well p-3 rounded-2xl relative h-28 overflow-hidden flex flex-col justify-between">
                    <span className="text-[11px] font-bold opacity-60">前区摇奖舱 (1–35)</span>
                    <div className="relative flex-1">
                      {[0, 1, 2, 3, 4].map((b) => {
                        const x = 14 + ((mixTick * (b + 3) * 11 + b * 27) % 72);
                        const y = 8 + ((mixTick * (b + 2) * 13 + b * 19) % 44);
                        return (
                          <span
                            key={b}
                            className="lotto-ball-front w-6 h-6 text-[10px] font-mono-num font-bold flex items-center justify-center absolute transition-all duration-75"
                            style={{
                              left: `${stagePhase === 'done' ? 12 + b * 17 : x}%`,
                              top: `${stagePhase === 'done' ? 35 : y}%`,
                            }}
                          >
                            {((mixTick + b * 7) % 35) + 1}
                          </span>
                        );
                      })}
                    </div>
                  </div>

                  {/* Back Chamber */}
                  <div className="skin-well p-3 rounded-2xl relative h-28 overflow-hidden flex flex-col justify-between">
                    <span className="text-[11px] font-bold opacity-60">后区摇奖舱 (1–12)</span>
                    <div className="relative flex-1">
                      {[0, 1, 2].map((b) => {
                        const x = 18 + ((mixTick * (b + 4) * 9 + b * 31) % 62);
                        const y = 10 + ((mixTick * (b + 3) * 15 + b * 23) % 42);
                        return (
                          <span
                            key={b}
                            className="lotto-ball-back w-6 h-6 text-[10px] font-mono-num font-bold flex items-center justify-center absolute transition-all duration-75"
                            style={{
                              left: `${stagePhase === 'done' ? 22 + b * 24 : x}%`,
                              top: `${stagePhase === 'done' ? 35 : y}%`,
                            }}
                          >
                            {((mixTick + b * 4) % 12) + 1}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="text-xs font-mono-num" style={{ color: 'var(--fg-muted)' }}>
                  七星彩 7 位独立滚轮同步采样中
                </div>
              )}

              {/* 7 Ball Drop / Reel Slots */}
              <div className="skin-well p-3.5 flex flex-wrap items-center justify-center gap-2">
                {Array.from({ length: frontCount }).map((_, idx) => {
                  const locked = pendingDraw !== null && idx < revealedBalls;
                  const val = locked
                    ? pendingDraw.front[idx]
                    : stageKind === 'lotto'
                      ? ((mixTick + idx * 6) % 35) + 1
                      : (mixTick + idx * 3) % 10;
                  return (
                    <motion.div
                      key={`slot-f-${idx}`}
                      animate={locked ? { scale: [1.22, 1] } : { scale: 1 }}
                      transition={{ duration: 0.22 }}
                      className={`w-10 h-10 sm:w-11 sm:h-11 flex items-center justify-center font-mono-num font-bold text-sm sm:text-base ${
                        locked ? 'lotto-ball-front' : 'opacity-45 border border-dashed'
                      }`}
                      style={
                        locked
                          ? undefined
                          : {
                              borderRadius: 'var(--ball-radius)',
                              borderColor: 'var(--border-strong)',
                            }
                      }
                    >
                      {locked ? val : stagePhase === 'mixing' ? '?' : val}
                    </motion.div>
                  );
                })}

                <span className="mx-0.5 font-bold opacity-45">+</span>

                {Array.from({ length: backCount }).map((_, bIdx) => {
                  const slotIdx = frontCount + bIdx;
                  const locked = pendingDraw !== null && slotIdx < revealedBalls;
                  const val = locked
                    ? pendingDraw.back[bIdx]
                    : stageKind === 'lotto'
                      ? ((mixTick + bIdx * 5) % 12) + 1
                      : (mixTick + 4) % 15;
                  return (
                    <motion.div
                      key={`slot-b-${bIdx}`}
                      animate={locked ? { scale: [1.22, 1] } : { scale: 1 }}
                      transition={{ duration: 0.22 }}
                      className={`w-10 h-10 sm:w-11 sm:h-11 flex items-center justify-center font-mono-num font-bold text-sm sm:text-base ${
                        locked ? 'lotto-ball-back' : 'opacity-45 border border-dashed'
                      }`}
                      style={
                        locked
                          ? undefined
                          : {
                              borderRadius: 'var(--ball-radius)',
                              borderColor: 'var(--border-strong)',
                            }
                      }
                    >
                      {locked ? val : stagePhase === 'mixing' ? '?' : val}
                    </motion.div>
                  );
                })}
              </div>

              <div className="flex justify-center pt-1">
                {stagePhase !== 'done' ? (
                  <button
                    type="button"
                    disabled={!pendingDraw}
                    onClick={handleSkipStage}
                    className="skin-btn-ghost px-4 py-2 text-xs inline-flex items-center gap-1.5"
                  >
                    <FastForward className="w-3.5 h-3.5" />
                    <span>{pendingDraw ? '跳过落球动画' : '等待摇奖结果…'}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      playClick(720);
                      setStageOpen(false);
                    }}
                    className="skin-btn-primary px-6 py-2.5 text-sm"
                  >
                    完成 · 查看号码卡片
                  </button>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Manual Self-Pick Ball Picker Modal */}
      <ManualLotteryModal
        open={manualOpen}
        defaultKind={kind}
        onAdd={handleAddManualRecord}
        onClose={() => setManualOpen(false)}
      />

      {/* Multi-View Ticket Display Modal (Thermal / Large Print / Fullscreen / Print Animation) */}
      <TicketPrinterModal
        open={printerOpen}
        entries={ticketEntries}
        onClose={() => setPrinterOpen(false)}
      />
    </div>
  );
};
