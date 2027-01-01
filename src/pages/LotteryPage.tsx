import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  CheckCircle2,
  FastForward,
  Hand,
  Minus,
  Package,
  Plus,
  Printer,
  RefreshCw,
  Sparkles,
  Square,
  Ticket,
  Trash2,
  X,
} from 'lucide-react';
import {
  LOTTO_APPEND_PRICE_YUAN,
  LOTTO_BASE_PRICE_YUAN,
  LOTTO_MAX_BACK,
  LOTTO_MAX_FRONT,
  LOTTO_MIN_BACK,
  LOTTO_MIN_FRONT,
  LOTTO_PACKAGE_PRESETS,
  calculateLottoBetCount,
  clampAdvisoryDelayMs,
  countTicketPageBets,
  formatLocalTime,
  formatTicketNumber,
  generateSignedLottoSpecs,
  generateSignedQixingBatch,
  isLottoCompound,
  isRequestAbortedError,
  isSystemEntropyMeta,
  lotteryKindLabel,
  type LotteryKind,
  type LottoDrawSpec,
  type SignedSequencesResponse,
  type TicketEntry,
} from '../utils/randomSigned';
import { SignatureCard } from '../components/SignatureCard';
import { ManualLotteryModal, type ManualLotteryPayload } from '../components/ManualLotteryModal';
import { TicketPrinterModal } from '../components/TicketPrinterModal';
import { playBallPop, playClick, playRevealChord } from '../utils/sound';

type LottoPlayMode = 'single' | 'compound' | 'package';

interface PackageDraftItem {
  id: string;
  type: 'random' | 'manual';
  frontCount: number;
  backCount: number;
  count: number;
  front?: number[];
  back?: number[];
  append?: boolean;
}

interface PendingBatchItem {
  front: number[];
  back: number[];
  betCount: number;
  append?: boolean;
  packageTag?: string;
  manual?: boolean;
}

interface PendingBatch {
  kind: LotteryKind;
  title: string;
  items: PendingBatchItem[];
  resp?: SignedSequencesResponse;
  receivedAt?: number;
}

interface LotteryRecord {
  id: string;
  seqNumber: number;
  kind: LotteryKind;
  front: number[];
  back: number[];
  betCount: number;
  append?: boolean;
  packageTag?: string;
  manual: boolean;
  localTime: string;
  resp?: SignedSequencesResponse;
}

const BATCH_PRESETS = [1, 2, 3, 5, 10] as const;
const MAX_SINGLE_BATCH = 20;
const MAX_COMPOUND_BATCH = 5;
const MAX_PACKAGE_SETS = 3;
const MAX_RANDOM_SPECS_PER_REQUEST = 30;

function clampInt(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.min(max, Math.max(min, Math.round(val)));
}

function sleepWithAbort(ms: number, signal: AbortSignal): Promise<'ok' | 'aborted'> {
  if (signal.aborted) return Promise.resolve('aborted');
  return new Promise((resolve) => {
    const onAbort = () => {
      window.clearTimeout(timer);
      resolve('aborted');
    };
    const timer = window.setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve('ok');
    }, ms);
    signal.addEventListener('abort', onAbort, { once: true });
  });
}

let draftUidCounter = 1;
function nextDraftId(prefix: string): string {
  return `${prefix}-${draftUidCounter++}`;
}

function buildPackageDraftFromPreset(presetId: string): PackageDraftItem[] {
  const preset =
    LOTTO_PACKAGE_PRESETS.find((p) => p.id === presetId) ?? LOTTO_PACKAGE_PRESETS[0];
  return preset.items.map((item) => ({
    id: nextDraftId('pkg-r'),
    type: 'random',
    frontCount: item.frontCount,
    backCount: item.backCount,
    count: item.count,
  }));
}

interface CountStepperProps {
  value: number;
  min: number;
  max: number;
  onChange: (next: number) => void;
  ariaLabel: string;
  compact?: boolean;
}

const CountStepper: React.FC<CountStepperProps> = ({
  value,
  min,
  max,
  onChange,
  ariaLabel,
  compact = false,
}) => (
  <div className="inline-flex items-center gap-1 skin-well p-0.5 shrink-0">
    <button
      type="button"
      disabled={value <= min}
      onClick={() => {
        playClick(640);
        onChange(clampInt(value - 1, min, max));
      }}
      className={`${compact ? 'w-6 h-6' : 'w-7 h-7'} flex items-center justify-center skin-btn-ghost disabled:opacity-35 cursor-pointer`}
      aria-label={`减少${ariaLabel}`}
    >
      <Minus className="w-3 h-3" />
    </button>
    <input
      type="number"
      inputMode="numeric"
      min={min}
      max={max}
      value={value}
      onChange={(e) => {
        const parsed = parseInt(e.target.value, 10);
        if (Number.isFinite(parsed)) onChange(clampInt(parsed, min, max));
      }}
      className={`${compact ? 'w-8 text-xs' : 'w-10 text-xs sm:text-sm'} text-center font-mono-num font-bold bg-transparent outline-none`}
      aria-label={ariaLabel}
    />
    <button
      type="button"
      disabled={value >= max}
      onClick={() => {
        playClick(720);
        onChange(clampInt(value + 1, min, max));
      }}
      className={`${compact ? 'w-6 h-6' : 'w-7 h-7'} flex items-center justify-center skin-btn-ghost disabled:opacity-35 cursor-pointer`}
      aria-label={`增加${ariaLabel}`}
    >
      <Plus className="w-3 h-3" />
    </button>
  </div>
);

export const LotteryPage: React.FC = () => {
  const [kind, setKind] = useState<LotteryKind>('lotto');
  const [lottoMode, setLottoMode] = useState<LottoPlayMode>('single');

  // Single / Multi-bet batch counts
  const [lottoSingleCount, setLottoSingleCount] = useState(1);
  const [qixingBatchCount, setQixingBatchCount] = useState(1);

  // DLT Compound config
  const [compoundFront, setCompoundFront] = useState(6);
  const [compoundBack, setCompoundBack] = useState(3);
  const [compoundBatchCount, setCompoundBatchCount] = useState(1);
  const [appendBet, setAppendBet] = useState(false);

  // DLT Package config
  const [selectedPresetId, setSelectedPresetId] = useState<string>(LOTTO_PACKAGE_PRESETS[0].id);
  const [packageModified, setPackageModified] = useState(false);
  const [packageSets, setPackageSets] = useState(1);
  const [packageDraft, setPackageDraft] = useState<PackageDraftItem[]>(() =>
    buildPackageDraftFromPreset(LOTTO_PACKAGE_PRESETS[0].id)
  );
  const [addSpecFront, setAddSpecFront] = useState(5);
  const [addSpecBack, setAddSpecBack] = useState(2);
  const [addSpecCount, setAddSpecCount] = useState(1);

  const [loading, setLoading] = useState(false);
  const [cooldown, setCooldown] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [records, setRecords] = useState<LotteryRecord[]>([]);
  const seqRef = useRef(1);

  // Draw Stage Modal State
  const [stageOpen, setStageOpen] = useState(false);
  const [stageKind, setStageKind] = useState<LotteryKind>('lotto');
  const [stageTitle, setStageTitle] = useState('超级大乐透');
  const [stagePhase, setStagePhase] = useState<'mixing' | 'dropping' | 'done'>('mixing');
  const [pendingBatch, setPendingBatch] = useState<PendingBatch | null>(null);
  const [revealedCount, setRevealedCount] = useState(0);
  const [mixTick, setMixTick] = useState(0);

  const committedRef = useRef(false);
  const abortRef = useRef<AbortController | null>(null);
  const runIdRef = useRef(0);
  const cooldownTimerRef = useRef<number | null>(null);

  // Manual Self-Pick Modal & Ticket Printer Modal
  const [manualOpen, setManualOpen] = useState(false);
  const [manualModalMode, setManualModalMode] = useState<'record' | 'package'>('record');
  const [printerOpen, setPrinterOpen] = useState(false);

  // Cleanup requests & timers on unmount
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

  // Mixing chamber animation tick
  useEffect(() => {
    if (!stageOpen || stagePhase === 'done') return;
    const id = window.setInterval(() => setMixTick((t) => (t + 1) % 1000), 65);
    return () => window.clearInterval(id);
  }, [stageOpen, stagePhase]);

  const handleAbortAndClose = () => {
    playClick(580);
    runIdRef.current += 1;
    abortRef.current?.abort();
    abortRef.current = null;
    setLoading(false);
    setPendingBatch(null);
    setRevealedCount(0);
    setStageOpen(false);
  };

  // Escape closes stage modal (respecting nested modals)
  useEffect(() => {
    if (!stageOpen || manualOpen || printerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (stagePhase === 'done') {
          setStageOpen(false);
        } else {
          handleAbortAndClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [stageOpen, stagePhase, manualOpen, printerOpen]);

  const unitPrice = appendBet ? LOTTO_APPEND_PRICE_YUAN : LOTTO_BASE_PRICE_YUAN;
  const activePreset =
    LOTTO_PACKAGE_PRESETS.find((p) => p.id === selectedPresetId) ?? LOTTO_PACKAGE_PRESETS[0];
  const activePackageTag = packageModified ? '自定义套票' : `${activePreset.priceYuan}元套票`;

  // Derived package statistics
  const packageStats = useMemo(() => {
    let randomLinesPerSet = 0;
    let manualLinesPerSet = 0;
    let betsPerSet = 0;
    let pricePerSet = 0;
    for (const item of packageDraft) {
      const unitBets = calculateLottoBetCount(item.frontCount, item.backCount);
      const count = item.type === 'random' ? item.count : 1;
      if (item.type === 'random') {
        randomLinesPerSet += count;
        betsPerSet += unitBets * count;
        pricePerSet += unitBets * count * unitPrice;
      } else {
        manualLinesPerSet += 1;
        betsPerSet += unitBets;
        const itemUnitPrice = (item.append ?? appendBet)
          ? LOTTO_APPEND_PRICE_YUAN
          : LOTTO_BASE_PRICE_YUAN;
        pricePerSet += unitBets * itemUnitPrice;
      }
    }
    const totalRandomSpecs = randomLinesPerSet * packageSets;
    const totalManualLines = manualLinesPerSet * packageSets;
    return {
      randomLinesPerSet,
      manualLinesPerSet,
      totalRandomSpecs,
      totalManualLines,
      totalLines: totalRandomSpecs + totalManualLines,
      totalBets: betsPerSet * packageSets,
      totalPrice: pricePerSet * packageSets,
      exceedsLimit: totalRandomSpecs > MAX_RANDOM_SPECS_PER_REQUEST,
    };
  }, [packageDraft, packageSets, unitPrice, appendBet]);

  const commitBatch = (batch: PendingBatch) => {
    if (committedRef.current) return;
    committedRef.current = true;
    const now = Date.now();
    const fallbackTime = batch.resp?.localTime ?? formatLocalTime();

    const created: LotteryRecord[] = batch.items.map((item) => {
      const seq = seqRef.current++;
      const isManual = Boolean(item.manual);
      return {
        id: `${isManual ? 'manual' : 'draw'}-${now}-${seq}`,
        seqNumber: seq,
        kind: batch.kind,
        front: item.front,
        back: item.back,
        betCount: item.betCount,
        ...(item.append ? { append: true } : {}),
        ...(item.packageTag ? { packageTag: item.packageTag } : {}),
        manual: isManual,
        localTime: isManual ? formatLocalTime() : fallbackTime,
        ...(isManual || !batch.resp ? {} : { resp: batch.resp }),
      };
    });

    // Store newest-first so ticketEntries (reversed) preserves generation order
    setRecords((prev) => [...created.reverse(), ...prev]);

    const elapsedSinceResp = batch.receivedAt ? Date.now() - batch.receivedAt : 0;
    const delay = Math.max(0, clampAdvisoryDelayMs(batch.resp?.advisoryDelay ?? 0) - elapsedSinceResp);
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

  // Reveal timer for Draw Stage Modal
  const isSingleEntryStage = pendingBatch !== null && pendingBatch.items.length === 1;
  const stageRevealTarget = useMemo(() => {
    if (!pendingBatch) return 0;
    if (pendingBatch.items.length === 1) {
      return pendingBatch.items[0].front.length + pendingBatch.items[0].back.length;
    }
    return pendingBatch.items.length;
  }, [pendingBatch]);

  useEffect(() => {
    if (!stageOpen || stagePhase !== 'dropping' || !pendingBatch) return;
    if (revealedCount < stageRevealTarget) {
      const stepDelay = isSingleEntryStage
        ? stageRevealTarget > 12
          ? 120
          : 220
        : stageRevealTarget > 10
          ? 110
          : 210;
      const timer = window.setTimeout(() => {
        playBallPop(revealedCount);
        setRevealedCount((c) => c + 1);
      }, stepDelay);
      return () => window.clearTimeout(timer);
    } else {
      playRevealChord();
      setStagePhase('done');
      commitBatch(pendingBatch);
    }
  }, [stageOpen, stagePhase, pendingBatch, revealedCount, stageRevealTarget, isSingleEntryStage]);

  const handleAddManualPayload = (payload: ManualLotteryPayload) => {
    if (manualModalMode === 'package' && payload.kind === 'lotto') {
      const betCount =
        payload.betCount ?? calculateLottoBetCount(payload.front.length, payload.back.length);
      setPackageDraft((prev) => [
        ...prev,
        {
          id: nextDraftId('pkg-m'),
          type: 'manual',
          frontCount: payload.front.length,
          backCount: payload.back.length,
          count: 1,
          front: payload.front,
          back: payload.back,
          append: Boolean(payload.append),
        },
      ]);
      setPackageModified(true);
      setError(null);
      setNotice(
        `已加入自选号码到套票草稿：${payload.front.map((n) => formatTicketNumber(n, 'lotto')).join(' ')} + ${payload.back.map((n) => formatTicketNumber(n, 'lotto')).join(' ')}（${betCount} 注）`
      );
      return;
    }

    const seq = seqRef.current++;
    const betCount =
      payload.betCount ??
      (payload.kind === 'lotto'
        ? calculateLottoBetCount(payload.front.length, payload.back.length)
        : 1);
    setRecords((prev) => [
      {
        id: `manual-${Date.now()}-${seq}`,
        seqNumber: seq,
        kind: payload.kind,
        front: payload.front,
        back: payload.back,
        betCount,
        ...(payload.append ? { append: true } : {}),
        ...(payload.packageTag ? { packageTag: payload.packageTag } : {}),
        manual: true,
        localTime: formatLocalTime(),
      },
      ...prev,
    ]);
  };

  const handleSelectPreset = (presetId: string) => {
    playClick(700);
    setSelectedPresetId(presetId);
    setPackageDraft(buildPackageDraftFromPreset(presetId));
    setPackageModified(false);
    setError(null);
    setNotice(null);
  };

  const handleUpdateDraftCount = (id: string, nextCount: number) => {
    setPackageDraft((prev) =>
      prev.map((item) => (item.id === id ? { ...item, count: clampInt(nextCount, 1, 20) } : item))
    );
    setPackageModified(true);
    setNotice(null);
  };

  const handleRemoveDraftItem = (id: string) => {
    playClick(560);
    setPackageDraft((prev) => prev.filter((item) => item.id !== id));
    setPackageModified(true);
    setNotice(null);
  };

  const handleAddRandomSpecToDraft = () => {
    playClick(740);
    const f = clampInt(addSpecFront, LOTTO_MIN_FRONT, LOTTO_MAX_FRONT);
    const b = clampInt(addSpecBack, LOTTO_MIN_BACK, LOTTO_MAX_BACK);
    const c = clampInt(addSpecCount, 1, 10);
    setPackageDraft((prev) => {
      const existing = prev.find(
        (item) => item.type === 'random' && item.frontCount === f && item.backCount === b
      );
      if (existing) {
        return prev.map((item) =>
          item.id === existing.id ? { ...item, count: Math.min(20, item.count + c) } : item
        );
      }
      return [
        ...prev,
        {
          id: nextDraftId('pkg-r'),
          type: 'random',
          frontCount: f,
          backCount: b,
          count: c,
        },
      ];
    });
    setPackageModified(true);
    setError(null);
    setNotice(null);
  };

  const handleStartDraw = async () => {
    if (loading || cooldown) return;
    setError(null);
    setNotice(null);

    const activeKind = kind;
    const activeMode = lottoMode;

    // Validate package mode before opening stage modal
    if (activeKind === 'lotto' && activeMode === 'package') {
      if (packageDraft.length === 0) {
        setError('请先选择套票预设，或添加至少一项随机规格 / 自选号码。');
        return;
      }
      if (packageStats.exceedsLimit) {
        setError(
          `单次请求最多生成 ${MAX_RANDOM_SPECS_PER_REQUEST} 组大乐透随机号码（当前 ${packageStats.totalRandomSpecs} 组），请减少套数或条目数量。`
        );
        return;
      }

      // Manual-only package: commit directly without an API call
      if (packageStats.totalRandomSpecs === 0) {
        playRevealChord();
        const manualItems: PendingBatchItem[] = [];
        for (let s = 0; s < packageSets; s++) {
          for (const item of packageDraft) {
            if (item.type === 'manual' && item.front && item.back) {
              manualItems.push({
                front: [...item.front],
                back: [...item.back],
                betCount: calculateLottoBetCount(item.front.length, item.back.length),
                append: item.append ?? appendBet,
                packageTag: activePackageTag,
                manual: true,
              });
            }
          }
        }
        committedRef.current = false;
        commitBatch({
          kind: 'lotto',
          title: activePackageTag,
          items: manualItems,
        });
        setNotice(
          `已将 ${manualItems.length} 条（${packageStats.totalBets} 注）「${activePackageTag}」手动自选号码加入记录，无需发起随机请求。`
        );
        return;
      }
    }

    playClick(760);

    // Cancel any previous in-flight draw and start a new run
    runIdRef.current += 1;
    const runId = runIdRef.current;
    abortRef.current?.abort();
    const ac = new AbortController();
    abortRef.current = ac;

    let title = lotteryKindLabel(activeKind);
    if (activeKind === 'lotto') {
      if (activeMode === 'single') {
        title =
          lottoSingleCount > 1
            ? `超级大乐透 · 单式 ${lottoSingleCount} 注`
            : '超级大乐透 · 单式 1 注';
      } else if (activeMode === 'compound') {
        const perBet = calculateLottoBetCount(compoundFront, compoundBack);
        title = `超级大乐透 · 复式 ${compoundFront}+${compoundBack}（${perBet * compoundBatchCount} 注）`;
      } else {
        title = `${activePackageTag}${packageSets > 1 ? ` × ${packageSets}套` : ''}`;
      }
    } else if (qixingBatchCount > 1) {
      title = `七星彩 · ${qixingBatchCount} 注`;
    }

    setLoading(true);
    committedRef.current = false;
    setStageKind(activeKind);
    setStageTitle(title);
    setPendingBatch(null);
    setRevealedCount(0);
    setStagePhase('mixing');
    setStageOpen(true);

    const startedAt = Date.now();
    try {
      let nextBatch: PendingBatch;

      if (activeKind === 'lotto' && activeMode === 'single') {
        const specs: LottoDrawSpec[] = Array.from({ length: lottoSingleCount }, () => ({
          frontCount: 5,
          backCount: 2,
        }));
        const { resp, draws } = await generateSignedLottoSpecs(specs, { signal: ac.signal });
        nextBatch = {
          kind: 'lotto',
          title,
          resp,
          items: draws.map((d) => ({
            front: d.front,
            back: d.back,
            betCount: d.betCount,
            ...(appendBet ? { append: true } : {}),
          })),
        };
      } else if (activeKind === 'lotto' && activeMode === 'compound') {
        const specs: LottoDrawSpec[] = Array.from({ length: compoundBatchCount }, () => ({
          frontCount: compoundFront,
          backCount: compoundBack,
        }));
        const { resp, draws } = await generateSignedLottoSpecs(specs, { signal: ac.signal });
        nextBatch = {
          kind: 'lotto',
          title,
          resp,
          items: draws.map((d) => ({
            front: d.front,
            back: d.back,
            betCount: d.betCount,
            ...(appendBet ? { append: true } : {}),
          })),
        };
      } else if (activeKind === 'lotto' && activeMode === 'package') {
        const randomSpecs: LottoDrawSpec[] = [];
        for (let s = 0; s < packageSets; s++) {
          for (const item of packageDraft) {
            if (item.type === 'random') {
              for (let c = 0; c < item.count; c++) {
                randomSpecs.push({
                  frontCount: item.frontCount,
                  backCount: item.backCount,
                  label: activePackageTag,
                });
              }
            }
          }
        }
        const { resp, draws } = await generateSignedLottoSpecs(randomSpecs, { signal: ac.signal });
        let cursor = 0;
        const combined: PendingBatchItem[] = [];
        for (let s = 0; s < packageSets; s++) {
          for (const item of packageDraft) {
            if (item.type === 'random') {
              for (let c = 0; c < item.count; c++) {
                const d = draws[cursor++];
                if (d) {
                  combined.push({
                    front: d.front,
                    back: d.back,
                    betCount: d.betCount,
                    packageTag: activePackageTag,
                    ...(appendBet ? { append: true } : {}),
                  });
                }
              }
            } else if (item.front && item.back) {
              combined.push({
                front: [...item.front],
                back: [...item.back],
                betCount: calculateLottoBetCount(item.front.length, item.back.length),
                packageTag: activePackageTag,
                append: item.append ?? appendBet,
                manual: true,
              });
            }
          }
        }
        nextBatch = {
          kind: 'lotto',
          title,
          resp,
          items: combined,
        };
      } else {
        const { resp, draws } = await generateSignedQixingBatch(qixingBatchCount, {
          signal: ac.signal,
        });
        nextBatch = {
          kind: 'qixing',
          title,
          resp,
          items: draws.map((d) => ({
            front: d.front,
            back: d.back,
            betCount: 1,
          })),
        };
      }

      if (runId !== runIdRef.current || ac.signal.aborted) return;

      const receivedAt = Date.now();
      nextBatch.receivedAt = receivedAt;

      const elapsed = receivedAt - startedAt;
      if (elapsed < 650) {
        const waited = await sleepWithAbort(650 - elapsed, ac.signal);
        if (waited === 'aborted' || runId !== runIdRef.current) return;
      }

      setPendingBatch(nextBatch);
      setStagePhase('dropping');
    } catch (err) {
      if (runId !== runIdRef.current || isRequestAbortedError(err) || ac.signal.aborted) {
        return;
      }
      setStageOpen(false);
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      if (runId === runIdRef.current) {
        abortRef.current = null;
        setLoading(false);
      }
    }
  };

  const handleSkipStage = () => {
    playClick(740);
    if (!pendingBatch) return;
    setRevealedCount(stageRevealTarget);
    setStagePhase('done');
    commitBatch(pendingBatch);
  };

  const handleSaveAndRedraw = () => {
    if (loading || cooldown) return;
    if (pendingBatch) commitBatch(pendingBatch);
    void handleStartDraw();
  };

  const ticketEntries: TicketEntry[] = useMemo(
    () =>
      records
        .slice()
        .reverse()
        .map((r) => ({
          id: r.id,
          kind: r.kind,
          front: r.front,
          back: r.back,
          betCount: r.betCount,
          ...(r.append ? { append: true } : {}),
          ...(r.packageTag ? { packageTag: r.packageTag } : {}),
          manual: r.manual,
          fallback: isSystemEntropyMeta(r.resp),
          seqNumber: r.seqNumber,
          serialNumber: r.resp?.serialNumber,
          completionTime: r.resp?.localTime ?? r.localTime,
          signature: r.resp?.signature,
        })),
    [records]
  );

  const totalRecordBets = useMemo(() => countTicketPageBets(ticketEntries), [ticketEntries]);

  // Live summary text for primary CTA & preview
  const compoundPerBet = calculateLottoBetCount(compoundFront, compoundBack);
  const compoundTotalBets = compoundPerBet * compoundBatchCount;

  const drawButtonLabel = (() => {
    if (loading) return '正在摇奖…';
    if (cooldown) return '摇奖舱复位中…';
    if (kind === 'qixing') {
      return `开始摇奖 · 七星彩${qixingBatchCount > 1 ? ` ${qixingBatchCount} 注` : ''}`;
    }
    if (lottoMode === 'single') {
      return `开始摇奖 · 大乐透 ${lottoSingleCount} 注`;
    }
    if (lottoMode === 'compound') {
      return `开始摇奖 · 复式 ${compoundFront}+${compoundBack}（${compoundTotalBets} 注）`;
    }
    if (packageStats.totalRandomSpecs === 0 && packageStats.totalManualLines > 0) {
      return `直接加入自选套票（${packageStats.totalBets} 注）`;
    }
    return `生成${activePackageTag}${packageSets > 1 ? ` ×${packageSets}` : ''}（${packageStats.totalBets} 注）`;
  })();

  const packageBlocked =
    kind === 'lotto' &&
    lottoMode === 'package' &&
    (packageDraft.length === 0 || packageStats.exceedsLimit);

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
                  setNotice(null);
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

        {/* Lotto Play Mode Switcher */}
        {kind === 'lotto' && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1 p-1 skin-well">
              {([
                { id: 'single', label: '单式多注' },
                { id: 'compound', label: '复式选号' },
                { id: 'package', label: '套票（套餐票）' },
              ] as const).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    playClick(710);
                    setLottoMode(m.id);
                    setError(null);
                    setNotice(null);
                  }}
                  className={`px-3 py-1.5 text-xs font-bold cursor-pointer transition ${
                    lottoMode === m.id ? 'skin-btn-primary' : ''
                  }`}
                  style={lottoMode === m.id ? undefined : { color: 'var(--fg-secondary)' }}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                playClick(700);
                setAppendBet((v) => !v);
              }}
              className={`px-3 py-1.5 text-xs font-bold cursor-pointer transition ${
                appendBet ? 'skin-btn-primary' : 'skin-btn-ghost'
              }`}
              aria-pressed={appendBet}
            >
              {appendBet ? '✓ 追加投注 (+1元/注)' : '追加投注 (+1元/注)'}
            </button>
          </div>
        )}

        {/* Mode Config Well */}
        {kind === 'qixing' ? (
          <div className="skin-well p-3.5 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-xs sm:text-sm space-y-1">
                <div className="font-bold">七星彩 · 大气随机数选号</div>
                <p className="text-xs" style={{ color: 'var(--fg-muted)' }}>
                  前区 6 位（每位 0–9 可重复，按位保序）+ 后区 1 个特别号（0–14），单次请求同时出票
                </p>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                {[1, 2, 3, 4, 5, 6].map((v, i) => (
                  <span
                    key={`f-${i}`}
                    className="lotto-ball-front w-6 h-6 sm:w-7 sm:h-7 flex items-center justify-center text-[11px] font-mono-num font-bold"
                  >
                    {v}
                  </span>
                ))}
                <span className="mx-0.5 opacity-40 text-xs">+</span>
                <span className="lotto-ball-back w-6 h-6 sm:w-7 sm:h-7 flex items-center justify-center text-[11px] font-mono-num font-bold">
                  8
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs font-semibold mr-1" style={{ color: 'var(--fg-secondary)' }}>
                  出注数量
                </span>
                {BATCH_PRESETS.map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => {
                      playClick(700);
                      setQixingBatchCount(n);
                    }}
                    className={`px-2.5 py-1 text-xs font-mono-num font-bold cursor-pointer ${
                      qixingBatchCount === n ? 'skin-btn-primary' : 'skin-btn-ghost'
                    }`}
                  >
                    {n} 注
                  </button>
                ))}
                <CountStepper
                  value={qixingBatchCount}
                  min={1}
                  max={MAX_SINGLE_BATCH}
                  onChange={setQixingBatchCount}
                  ariaLabel="七星彩注数"
                />
              </div>
              <span className="text-xs font-mono-num font-semibold" style={{ color: 'var(--fg-muted)' }}>
                参考金额 <strong style={{ color: 'var(--accent)' }}>¥{qixingBatchCount * 2}</strong>
              </span>
            </div>
          </div>
        ) : lottoMode === 'single' ? (
          <div className="skin-well p-3.5 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-xs sm:text-sm space-y-1">
                <div className="font-bold">超级大乐透 · 单式多注</div>
                <p className="text-xs" style={{ color: 'var(--fg-muted)' }}>
                  前区 5 个（1–35 不重复升序）+ 后区 2 个（1–12 不重复升序），单次请求一次打包出号
                </p>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                {[6, 12, 18, 24, 30].map((v) => (
                  <span
                    key={`f-${v}`}
                    className="lotto-ball-front w-6 h-6 sm:w-7 sm:h-7 flex items-center justify-center text-[11px] font-mono-num font-bold"
                  >
                    {v}
                  </span>
                ))}
                <span className="mx-0.5 opacity-40 text-xs">+</span>
                {[5, 10].map((v) => (
                  <span
                    key={`b-${v}`}
                    className="lotto-ball-back w-6 h-6 sm:w-7 sm:h-7 flex items-center justify-center text-[11px] font-mono-num font-bold"
                  >
                    {v}
                  </span>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs font-semibold mr-1" style={{ color: 'var(--fg-secondary)' }}>
                  出注数量
                </span>
                {BATCH_PRESETS.map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => {
                      playClick(700);
                      setLottoSingleCount(n);
                    }}
                    className={`px-2.5 py-1 text-xs font-mono-num font-bold cursor-pointer ${
                      lottoSingleCount === n ? 'skin-btn-primary' : 'skin-btn-ghost'
                    }`}
                  >
                    {n} 注
                  </button>
                ))}
                <CountStepper
                  value={lottoSingleCount}
                  min={1}
                  max={MAX_SINGLE_BATCH}
                  onChange={setLottoSingleCount}
                  ariaLabel="大乐透单式注数"
                />
              </div>
              <span className="text-xs font-mono-num font-semibold" style={{ color: 'var(--fg-muted)' }}>
                {lottoSingleCount} 注{appendBet ? '（追加）' : ''} · 参考{' '}
                <strong style={{ color: 'var(--accent)' }}>¥{lottoSingleCount * unitPrice}</strong>
              </span>
            </div>
          </div>
        ) : lottoMode === 'compound' ? (
          <div className="skin-well p-3.5 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="flex items-center justify-between sm:justify-start gap-2">
                <span className="text-xs font-semibold">前区 (5–18)</span>
                <CountStepper
                  value={compoundFront}
                  min={LOTTO_MIN_FRONT}
                  max={LOTTO_MAX_FRONT}
                  onChange={setCompoundFront}
                  ariaLabel="复式前区个数"
                />
              </div>
              <div className="flex items-center justify-between sm:justify-start gap-2">
                <span className="text-xs font-semibold">后区 (2–12)</span>
                <CountStepper
                  value={compoundBack}
                  min={LOTTO_MIN_BACK}
                  max={LOTTO_MAX_BACK}
                  onChange={setCompoundBack}
                  ariaLabel="复式后区个数"
                />
              </div>
              <div className="flex items-center justify-between sm:justify-start gap-2">
                <span className="text-xs font-semibold">组数 (1–5)</span>
                <CountStepper
                  value={compoundBatchCount}
                  min={1}
                  max={MAX_COMPOUND_BATCH}
                  onChange={setCompoundBatchCount}
                  ariaLabel="复式组数"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t text-xs" style={{ borderColor: 'var(--border-subtle)' }}>
              <div className="font-mono-num">
                <span className="font-bold">
                  {isLottoCompound(compoundFront, compoundBack) ? '复式' : '单式'} {compoundFront}+{compoundBack}
                </span>
                <span className="mx-1.5 opacity-50">·</span>
                <span>
                  每组 <strong>{compoundPerBet}</strong> 注
                  {compoundBatchCount > 1 ? ` × ${compoundBatchCount} 组 = ${compoundTotalBets} 注` : ''}
                </span>
              </div>
              <div className="font-mono-num font-semibold" style={{ color: 'var(--fg-muted)' }}>
                {appendBet ? '追加 3元/注' : '基本 2元/注'} · 参考{' '}
                <strong style={{ color: 'var(--accent)' }}>¥{compoundTotalBets * unitPrice}</strong>
              </div>
            </div>
          </div>
        ) : (
          /* 套票（套餐票）配置与自定义编辑器 */
          <div className="skin-well p-3.5 space-y-3.5">
            {/* 6 Official Presets */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-bold flex items-center gap-1.5">
                  <Package className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                  <span>官方推荐套餐</span>
                </div>
                <div className="flex items-center gap-2 text-xs">
                  <span style={{ color: 'var(--fg-secondary)' }}>套数</span>
                  <CountStepper
                    value={packageSets}
                    min={1}
                    max={MAX_PACKAGE_SETS}
                    onChange={setPackageSets}
                    ariaLabel="套票套数"
                    compact
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {LOTTO_PACKAGE_PRESETS.map((preset) => {
                  const active = !packageModified && selectedPresetId === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handleSelectPreset(preset.id)}
                      className={`p-2.5 text-left cursor-pointer transition border rounded-xl ${
                        active ? 'skin-btn-primary' : 'skin-card'
                      }`}
                    >
                      <div className="flex items-baseline justify-between gap-1">
                        <span className="font-mono-num font-black text-sm">{preset.priceYuan}元</span>
                        <span className={`text-[10.5px] font-mono-num ${active ? 'opacity-90' : 'opacity-60'}`}>
                          {preset.totalBets}注
                        </span>
                      </div>
                      <div className={`text-[11px] mt-0.5 leading-snug ${active ? 'opacity-90' : 'opacity-70'}`}>
                        {preset.description}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Editable Package Draft List */}
            <div className="space-y-2 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-bold">
                  <span>套票明细</span>
                  <span className="skin-badge text-[10.5px] px-2 py-0.5">{activePackageTag}</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    playClick(740);
                    setManualModalMode('package');
                    setManualOpen(true);
                  }}
                  className="skin-btn-ghost px-2.5 py-1 text-xs font-bold inline-flex items-center gap-1"
                >
                  <Hand className="w-3.5 h-3.5" style={{ color: 'var(--warning)' }} />
                  <span>手动自选加进套票</span>
                </button>
              </div>

              {packageDraft.length === 0 ? (
                <div className="text-xs text-center py-3 rounded-xl border border-dashed" style={{ borderColor: 'var(--border-strong)', color: 'var(--fg-muted)' }}>
                  套票草稿为空，请点击上方预设、下方「加入随机规格」或「手动自选加进套票」
                </div>
              ) : (
                <div className="space-y-1.5">
                  {packageDraft.map((item) => {
                    const perBet = calculateLottoBetCount(item.frontCount, item.backCount);
                    const compound = isLottoCompound(item.frontCount, item.backCount);
                    return (
                      <div
                        key={item.id}
                        className="rounded-xl px-2.5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
                        style={{
                          background: 'var(--bg-card)',
                          border: '1px solid var(--border-subtle)',
                        }}
                      >
                        <div className="flex flex-wrap items-center gap-1.5 min-w-0 flex-1">
                          {item.type === 'random' ? (
                            <span className="skin-badge text-[10px] font-bold px-1.5 py-0.5 shrink-0">
                              随机
                            </span>
                          ) : (
                            <span className="skin-badge-manual text-[10px] font-bold px-1.5 py-0.5 shrink-0">
                              自选
                            </span>
                          )}
                          <span className="font-mono-num font-bold">
                            {compound ? `复式 ${item.frontCount}+${item.backCount}` : '单式 5+2'}
                          </span>
                          <span className="font-mono-num text-[11px]" style={{ color: 'var(--fg-muted)' }}>
                            {perBet}注/条
                          </span>
                          {item.type === 'manual' && item.append && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded-sm bg-amber-500/15 text-amber-600 dark:text-amber-400 font-bold">
                              追加
                            </span>
                          )}
                          {item.type === 'manual' && item.front && item.back && (
                            <span className="font-mono-num text-[11px] break-all" style={{ color: 'var(--fg-secondary)' }}>
                              {item.front.map((n) => formatTicketNumber(n, 'lotto')).join(' ')} +{' '}
                              {item.back.map((n) => formatTicketNumber(n, 'lotto')).join(' ')}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {item.type === 'random' && (
                            <CountStepper
                              value={item.count}
                              min={1}
                              max={20}
                              onChange={(val) => handleUpdateDraftCount(item.id, val)}
                              ariaLabel="条目数量"
                              compact
                            />
                          )}
                          <button
                            type="button"
                            onClick={() => handleRemoveDraftItem(item.id)}
                            className="skin-btn-ghost w-6 h-6 flex items-center justify-center"
                            style={{ color: 'var(--danger)' }}
                            aria-label="移除该条目"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Add custom random spec row */}
              <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
                <span className="font-semibold" style={{ color: 'var(--fg-secondary)' }}>
                  加随机规格:
                </span>
                <div className="flex items-center gap-1">
                  <span style={{ color: 'var(--fg-muted)' }}>前</span>
                  <CountStepper
                    value={addSpecFront}
                    min={LOTTO_MIN_FRONT}
                    max={LOTTO_MAX_FRONT}
                    onChange={setAddSpecFront}
                    ariaLabel="新增规格前区个数"
                    compact
                  />
                </div>
                <div className="flex items-center gap-1">
                  <span style={{ color: 'var(--fg-muted)' }}>后</span>
                  <CountStepper
                    value={addSpecBack}
                    min={LOTTO_MIN_BACK}
                    max={LOTTO_MAX_BACK}
                    onChange={setAddSpecBack}
                    ariaLabel="新增规格后区个数"
                    compact
                  />
                </div>
                <div className="flex items-center gap-1">
                  <span style={{ color: 'var(--fg-muted)' }}>×</span>
                  <CountStepper
                    value={addSpecCount}
                    min={1}
                    max={10}
                    onChange={setAddSpecCount}
                    ariaLabel="新增规格条数"
                    compact
                  />
                </div>
                <button
                  type="button"
                  onClick={handleAddRandomSpecToDraft}
                  className="skin-btn-ghost px-2.5 py-1 text-xs font-bold inline-flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>加入规格</span>
                </button>
              </div>
            </div>

            {/* Live Package Summary */}
            <div
              className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t text-xs font-mono-num"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <div>
                共 <strong>{packageStats.totalLines}</strong> 条（随机 {packageStats.totalRandomSpecs} + 自选 {packageStats.totalManualLines}）· 合计{' '}
                <strong>{packageStats.totalBets}</strong> 注
              </div>
              <div className="font-semibold" style={{ color: packageStats.exceedsLimit ? 'var(--danger)' : 'var(--fg-muted)' }}>
                {packageStats.exceedsLimit ? (
                  <span>随机条目超出单次 {MAX_RANDOM_SPECS_PER_REQUEST} 组上限</span>
                ) : (
                  <span>
                    参考 <strong style={{ color: 'var(--accent)' }}>¥{packageStats.totalPrice}</strong>
                  </span>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Primary Action Row: Draw + Manual Pick + Multi-View Ticket Display */}
        <div className="grid grid-cols-2 sm:grid-cols-12 gap-2.5 sm:gap-3">
          <button
            type="button"
            disabled={loading || cooldown || packageBlocked}
            onClick={handleStartDraw}
            className="col-span-2 sm:col-span-6 skin-btn-primary py-3 px-4 text-sm sm:text-base flex items-center justify-center gap-2"
          >
            <Sparkles className={`w-4 h-4 shrink-0 ${loading ? 'animate-spin' : ''}`} />
            <span className="truncate">{drawButtonLabel}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              playClick(740);
              setManualModalMode('record');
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
            <span>
              打票展示{totalRecordBets > 0 ? ` (${totalRecordBets})` : ''}
            </span>
          </button>
        </div>

        {notice && (
          <div
            className="p-3 w-full min-w-0 max-w-full flex items-start gap-2 text-xs sm:text-sm"
            style={{
              background: 'color-mix(in srgb, var(--success) 12%, var(--bg-card))',
              color: 'var(--success)',
              borderRadius: 'var(--radius-control)',
              border: '1px solid var(--success)',
            }}
          >
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            <span className="min-w-0 flex-1 break-words [overflow-wrap:anywhere]">{notice}</span>
          </div>
        )}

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
              {totalRecordBets} 注{totalRecordBets !== records.length ? ` · ${records.length} 条` : ''}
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
              支持大乐透单式多注、复式选号（5–18 / 2–12）、6 档官方套票混搭自选，以及七星彩多注连摇；生成后可在「打票展示」查看热敏票、大字打票单或导出 3x 高清图。
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {records.map((rec, idx) => {
              const isCompound =
                rec.kind === 'lotto' && isLottoCompound(rec.front.length, rec.back.length);
              const hasPills = isCompound || Boolean(rec.packageTag) || Boolean(rec.append);
              return (
                <SignatureCard
                  key={rec.id}
                  seqNumber={rec.seqNumber}
                  badge={lotteryKindLabel(rec.kind)}
                  meta={rec.resp}
                  timeLabel={rec.localTime}
                  manualBadge="自选"
                  manualNote={
                    rec.packageTag
                      ? `${rec.packageTag}内手动自选 · 无需签名验签`
                      : '手动自选号码 · 无需签名验签'
                  }
                  highlight={idx === 0}
                  onDelete={() => setRecords((prev) => prev.filter((item) => item.id !== rec.id))}
                >
                  <div className="space-y-2">
                    {hasPills && (
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
                        {rec.packageTag && (
                          <span className="skin-badge px-2 py-0.5">{rec.packageTag}</span>
                        )}
                        {isCompound && (
                          <span className="skin-badge px-2 py-0.5 font-mono-num">
                            复式 {rec.front.length}+{rec.back.length} · {rec.betCount}注
                          </span>
                        )}
                        {rec.append && (
                          <span className="skin-badge-manual px-2 py-0.5">追加</span>
                        )}
                      </div>
                    )}

                    <div className="skin-well p-3 flex flex-wrap items-center gap-1.5 sm:gap-2">
                      {rec.front.map((n, i) => (
                        <span
                          key={`f-${i}`}
                          className="lotto-ball-front w-8 h-8 sm:w-10 sm:h-10 flex items-center justify-center font-mono-num font-bold text-xs sm:text-base"
                        >
                          {rec.kind === 'lotto' ? formatTicketNumber(n, 'lotto') : n}
                        </span>
                      ))}
                      <span className="mx-0.5 font-bold opacity-40">+</span>
                      {rec.back.map((n, i) => (
                        <span
                          key={`b-${i}`}
                          className="lotto-ball-back w-8 h-8 sm:w-10 sm:h-10 flex items-center justify-center font-mono-num font-bold text-xs sm:text-base"
                        >
                          {rec.kind === 'lotto' ? formatTicketNumber(n, 'lotto') : n}
                        </span>
                      ))}
                    </div>
                  </div>
                </SignatureCard>
              );
            })}
          </div>
        )}
      </section>

      {/* Draw Stage Modal (Single 7-ball/compound drop OR Multi-bet/package reveal) */}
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
              className="relative z-10 w-full max-w-lg skin-card p-5 sm:p-6 text-center space-y-4 max-h-[90dvh] flex flex-col"
            >
              {/* Top-Right Close / Abort X */}
              <button
                type="button"
                onClick={() => {
                  if (stagePhase === 'done') {
                    playClick(580);
                    setStageOpen(false);
                  } else {
                    handleAbortAndClose();
                  }
                }}
                className="skin-btn-ghost w-8 h-8 flex items-center justify-center absolute top-3.5 right-3.5"
                aria-label={stagePhase === 'done' ? '关闭摇奖结果' : '中止并关闭摇奖'}
              >
                <X className="w-4 h-4" />
              </button>

              <div className="px-8">
                <div className="inline-flex items-center gap-2 px-3 py-1 skin-badge text-xs font-semibold">
                  <Sparkles className={`w-3.5 h-3.5 shrink-0 ${stagePhase !== 'done' ? 'animate-spin' : ''}`} />
                  <span>
                    {stageTitle} ·{' '}
                    {stagePhase === 'mixing'
                      ? '气动摇奖舱高速搅动中…'
                      : stagePhase === 'dropping'
                        ? isSingleEntryStage
                          ? '号码已就绪 · 彩球依次落槽'
                          : `号码已就绪 · 已揭晓 ${revealedCount}/${stageRevealTarget} 条`
                        : '摇奖完成 · 已自动保存'}
                  </span>
                </div>
              </div>

              {/* Dual Mixing Chambers while mixing or single-entry draw */}
              {(stagePhase === 'mixing' || isSingleEntryStage) &&
                (stageKind === 'lotto' ? (
                  <div className="grid grid-cols-2 gap-3 max-w-sm mx-auto w-full shrink-0">
                    <div className="skin-well p-3 rounded-2xl relative h-24 overflow-hidden flex flex-col justify-between">
                      <span className="text-[11px] font-bold opacity-60">前区摇奖舱 (1–35)</span>
                      <div className="relative flex-1">
                        {[0, 1, 2, 3, 4].map((b) => {
                          const x = 14 + ((mixTick * (b + 3) * 11 + b * 27) % 72);
                          const y = 6 + ((mixTick * (b + 2) * 13 + b * 19) % 40);
                          return (
                            <span
                              key={b}
                              className="lotto-ball-front w-6 h-6 text-[10px] font-mono-num font-bold flex items-center justify-center absolute transition-all duration-75"
                              style={{
                                left: `${stagePhase === 'done' ? 12 + b * 17 : x}%`,
                                top: `${stagePhase === 'done' ? 30 : y}%`,
                              }}
                            >
                              {((mixTick + b * 7) % 35) + 1}
                            </span>
                          );
                        })}
                      </div>
                    </div>

                    <div className="skin-well p-3 rounded-2xl relative h-24 overflow-hidden flex flex-col justify-between">
                      <span className="text-[11px] font-bold opacity-60">后区摇奖舱 (1–12)</span>
                      <div className="relative flex-1">
                        {[0, 1, 2].map((b) => {
                          const x = 18 + ((mixTick * (b + 4) * 9 + b * 31) % 62);
                          const y = 8 + ((mixTick * (b + 3) * 15 + b * 23) % 38);
                          return (
                            <span
                              key={b}
                              className="lotto-ball-back w-6 h-6 text-[10px] font-mono-num font-bold flex items-center justify-center absolute transition-all duration-75"
                              style={{
                                left: `${stagePhase === 'done' ? 22 + b * 24 : x}%`,
                                top: `${stagePhase === 'done' ? 30 : y}%`,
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
                  <div className="text-xs font-mono-num py-1" style={{ color: 'var(--fg-muted)' }}>
                    七星彩 7 位独立滚轮同步采样中
                  </div>
                ))}

              {/* Body: Single Ball Drop OR Multi-bet Row Reveal */}
              {stagePhase === 'mixing' ? (
                <div className="skin-well p-3.5 flex flex-wrap items-center justify-center gap-2">
                  {Array.from({ length: stageKind === 'lotto' ? 5 : 6 }).map((_, idx) => (
                    <div
                      key={`mix-f-${idx}`}
                      className="w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center font-mono-num font-bold text-sm opacity-45 border border-dashed"
                      style={{
                        borderRadius: 'var(--ball-radius)',
                        borderColor: 'var(--border-strong)',
                      }}
                    >
                      ?
                    </div>
                  ))}
                  <span className="mx-0.5 font-bold opacity-45">+</span>
                  {Array.from({ length: stageKind === 'lotto' ? 2 : 1 }).map((_, idx) => (
                    <div
                      key={`mix-b-${idx}`}
                      className="w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center font-mono-num font-bold text-sm opacity-45 border border-dashed"
                      style={{
                        borderRadius: 'var(--ball-radius)',
                        borderColor: 'var(--border-strong)',
                      }}
                    >
                      ?
                    </div>
                  ))}
                </div>
              ) : pendingBatch && isSingleEntryStage ? (
                (() => {
                  const single = pendingBatch.items[0];
                  const fLen = single.front.length;
                  const isCompoundSingle =
                    stageKind === 'lotto' && isLottoCompound(fLen, single.back.length);
                  return (
                    <div className="space-y-2 overflow-y-auto">
                      {isCompoundSingle && (
                        <div className="text-xs font-mono-num font-bold" style={{ color: 'var(--accent)' }}>
                          复式 {fLen}+{single.back.length} · {single.betCount} 注
                        </div>
                      )}
                      <div className="skin-well p-3.5 flex flex-wrap items-center justify-center gap-1.5 sm:gap-2">
                        {single.front.map((val, idx) => {
                          const locked = idx < revealedCount;
                          return (
                            <motion.div
                              key={`slot-f-${idx}`}
                              animate={locked ? { scale: [1.2, 1] } : { scale: 1 }}
                              transition={{ duration: 0.2 }}
                              className={`w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center font-mono-num font-bold text-xs sm:text-sm ${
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
                              {locked
                                ? stageKind === 'lotto'
                                  ? formatTicketNumber(val, 'lotto')
                                  : val
                                : stageKind === 'lotto'
                                  ? ((mixTick + idx * 6) % 35) + 1
                                  : (mixTick + idx * 3) % 10}
                            </motion.div>
                          );
                        })}

                        <span className="mx-0.5 font-bold opacity-45">+</span>

                        {single.back.map((val, bIdx) => {
                          const slotIdx = fLen + bIdx;
                          const locked = slotIdx < revealedCount;
                          return (
                            <motion.div
                              key={`slot-b-${bIdx}`}
                              animate={locked ? { scale: [1.2, 1] } : { scale: 1 }}
                              transition={{ duration: 0.2 }}
                              className={`w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center font-mono-num font-bold text-xs sm:text-sm ${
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
                              {locked
                                ? stageKind === 'lotto'
                                  ? formatTicketNumber(val, 'lotto')
                                  : val
                                : stageKind === 'lotto'
                                  ? ((mixTick + bIdx * 5) % 12) + 1
                                  : (mixTick + 4) % 15}
                            </motion.div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()
              ) : (
                pendingBatch && (
                  <div className="flex-1 min-h-0 overflow-y-auto space-y-1.5 pr-1 text-left">
                    {pendingBatch.items.map((item, idx) => {
                      const shown = idx < revealedCount;
                      const isCompoundRow =
                        stageKind === 'lotto' && isLottoCompound(item.front.length, item.back.length);
                      return (
                        <motion.div
                          key={`batch-row-${idx}`}
                          initial={{ opacity: 0.3, y: 6 }}
                          animate={{ opacity: shown ? 1 : 0.32, y: 0 }}
                          transition={{ duration: 0.18 }}
                          className="skin-well px-2.5 py-2 flex flex-wrap items-center gap-1.5 text-xs"
                        >
                          <span
                            className="font-mono-num font-bold w-6 shrink-0"
                            style={{ color: 'var(--fg-muted)' }}
                          >
                            {String(idx + 1).padStart(2, '0')}
                          </span>
                          {shown ? (
                            <>
                              <span className="font-mono-num font-bold flex flex-wrap gap-1">
                                {item.front.map((n, i) => (
                                  <span key={`bf-${i}`}>
                                    {stageKind === 'lotto' ? formatTicketNumber(n, 'lotto') : n}
                                  </span>
                                ))}
                              </span>
                              <span className="opacity-45 font-bold">+</span>
                              <span
                                className="font-mono-num font-bold flex flex-wrap gap-1"
                                style={{ color: 'var(--accent)' }}
                              >
                                {item.back.map((n, i) => (
                                  <span key={`bb-${i}`}>
                                    {stageKind === 'lotto' ? formatTicketNumber(n, 'lotto') : n}
                                  </span>
                                ))}
                              </span>
                              <span className="ml-auto flex items-center gap-1 shrink-0">
                                {isCompoundRow && (
                                  <span className="skin-badge text-[10px] px-1.5 py-0.5 font-mono-num">
                                    复式·{item.betCount}注
                                  </span>
                                )}
                                {item.append && (
                                  <span className="skin-badge-manual text-[10px] px-1.5 py-0.5">
                                    追加
                                  </span>
                                )}
                                {item.manual && (
                                  <span className="skin-badge-manual text-[10px] px-1.5 py-0.5">
                                    自选
                                  </span>
                                )}
                              </span>
                            </>
                          ) : (
                            <span className="font-mono-num opacity-60">摇号揭晓中…</span>
                          )}
                        </motion.div>
                      );
                    })}
                  </div>
                )
              )}

              {/* Footer Buttons */}
              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1 shrink-0">
                {stagePhase !== 'done' ? (
                  <>
                    <button
                      type="button"
                      onClick={handleAbortAndClose}
                      className="skin-btn-ghost px-4 py-2 text-xs font-bold inline-flex items-center gap-1.5"
                      style={{ color: 'var(--danger)' }}
                    >
                      {stagePhase === 'mixing' ? (
                        <>
                          <Square className="w-3.5 h-3.5" />
                          <span>中止请求</span>
                        </>
                      ) : (
                        <>
                          <X className="w-3.5 h-3.5" />
                          <span>取消并关闭</span>
                        </>
                      )}
                    </button>
                    {pendingBatch && stagePhase === 'dropping' && (
                      <button
                        type="button"
                        onClick={handleSkipStage}
                        className="skin-btn-ghost px-4 py-2 text-xs inline-flex items-center gap-1.5"
                      >
                        <FastForward className="w-3.5 h-3.5" />
                        <span>跳过动画</span>
                      </button>
                    )}
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        playClick(720);
                        if (pendingBatch) commitBatch(pendingBatch);
                        setStageOpen(false);
                      }}
                      className="skin-btn-ghost px-5 py-2.5 text-sm font-bold"
                    >
                      保存关闭
                    </button>
                    <button
                      type="button"
                      disabled={loading || cooldown}
                      onClick={handleSaveAndRedraw}
                      className="skin-btn-primary px-5 py-2.5 text-sm inline-flex items-center gap-1.5"
                    >
                      <RefreshCw className={`w-4 h-4 ${cooldown ? 'animate-spin' : ''}`} />
                      <span>{cooldown ? '冷却中…' : '保存并再摇一次'}</span>
                    </button>
                  </>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Manual Self-Pick Ball Picker Modal (Record or Package Add Mode) */}
      <ManualLotteryModal
        open={manualOpen}
        defaultKind={kind}
        lockedKind={manualModalMode === 'package' ? 'lotto' : undefined}
        title={manualModalMode === 'package' ? '手动自选加进套票' : undefined}
        submitLabel={manualModalMode === 'package' ? '加入套票草稿' : undefined}
        defaultAppend={appendBet}
        packageTag={manualModalMode === 'package' ? activePackageTag : undefined}
        onAdd={handleAddManualPayload}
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
