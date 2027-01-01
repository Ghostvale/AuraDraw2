import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  FastForward,
  Info,
  Moon,
  Smartphone,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  clampAdvisoryDelayMs,
  formatLocalTime,
  generateSignedIntegers,
  isRequestAbortedError,
  type SignedIntegersResponse,
} from '../../utils/randomSigned';
import {
  JIAOBEI_FACE_META,
  JIAOBEI_INTRO,
  JIAOBEI_OUTCOMES,
  JIAOBEI_OUTCOME_ORDER,
  classifyJiaobeiOutcome,
  formatJiaobeiRecordSubtitle,
  mapSignedIntegersToJiaobei,
  type JiaobeiFace,
  type JiaobeiOutcomeId,
} from '../../utils/jiaobeiPhysics';
import { SignatureCard } from '../SignatureCard';
import { JiaobeiStage3D, type JiaobeiStageMode } from './JiaobeiStage3D';
import ManualJiaobeiArena, { ManualJiaobeiArenaErrorBoundary } from './ManualJiaobeiArena';
import { playClick, playJiaobeiClack, playRevealChord } from '../../utils/sound';

export const JIAOBEI_RECORDS_STORAGE_KEY = 'auradraw_jiaobei_records';
const MAX_STORED_RECORDS = 30;
const MIN_HOVER_MS = 550;

export interface StoredJiaobeiRecord {
  id: string;
  seqNumber: number;
  faces: [JiaobeiFace, JiaobeiFace];
  outcomeId: JiaobeiOutcomeId;
  manual: boolean;
  localTime: string;
  resp?: SignedIntegersResponse;
}

function isValidFace(v: unknown): v is JiaobeiFace {
  return v === 'flat' || v === 'curved';
}

function readStoredRecords(): StoredJiaobeiRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.sessionStorage.getItem(JIAOBEI_RECORDS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const list: StoredJiaobeiRecord[] = [];
    for (const item of parsed) {
      if (!item || typeof item !== 'object') continue;
      const r = item as Record<string, unknown>;
      if (
        typeof r.id !== 'string' ||
        typeof r.seqNumber !== 'number' ||
        !Array.isArray(r.faces) ||
        r.faces.length !== 2 ||
        !isValidFace(r.faces[0]) ||
        !isValidFace(r.faces[1])
      ) {
        continue;
      }
      const faces: [JiaobeiFace, JiaobeiFace] = [r.faces[0], r.faces[1]];
      const derived = classifyJiaobeiOutcome(faces);
      list.push({
        id: r.id,
        seqNumber: r.seqNumber,
        faces,
        outcomeId: derived.id,
        manual: Boolean(r.manual),
        localTime: typeof r.localTime === 'string' ? r.localTime : '',
        resp:
          r.resp && typeof r.resp === 'object' && typeof (r.resp as { signature?: unknown }).signature === 'string'
            ? (r.resp as SignedIntegersResponse)
            : undefined,
      });
    }
    return list.slice(0, MAX_STORED_RECORDS);
  } catch {
    return [];
  }
}

function writeStoredRecords(records: readonly StoredJiaobeiRecord[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(
      JIAOBEI_RECORDS_STORAGE_KEY,
      JSON.stringify(records.slice(0, MAX_STORED_RECORDS))
    );
  } catch {
    // ignore quota errors
  }
}

/** 迷你拟物双月牙示意（用于说明图例与历史记录卡片） */
const MiniCrescentPair: React.FC<{ faces: readonly [JiaobeiFace, JiaobeiFace]; compact?: boolean }> = ({
  faces,
  compact = false,
}) => {
  const w = compact ? 36 : 42;
  const h = compact ? 20 : 22;
  return (
    <span className="inline-flex items-center gap-1.5" aria-hidden="true">
      {faces.map((face, idx) => {
        const isFlat = face === 'flat';
        return (
          <svg key={idx} width={w} height={h} viewBox="0 0 60 32" className="shrink-0">
            <path
              d="M 4 25 C 15 15, 45 15, 56 25 C 48 4, 12 4, 4 25 Z"
              fill={isFlat ? '#e8caa0' : '#a81d14'}
              stroke={isFlat ? '#9b7137' : '#530c08'}
              strokeWidth="2.2"
            />
          </svg>
        );
      })}
    </span>
  );
};

interface PendingToss {
  faces: [JiaobeiFace, JiaobeiFace];
  resp: SignedIntegersResponse;
  seed: number;
}

export interface JiaobeiViewProps {
  isActive: boolean;
}

export const JiaobeiView: React.FC<JiaobeiViewProps> = ({ isActive }) => {
  const [records, setRecords] = useState<StoredJiaobeiRecord[]>(readStoredRecords);
  const [stageMode, setStageMode] = useState<JiaobeiStageMode>('idle');
  const [displayFaces, setDisplayFaces] = useState<[JiaobeiFace, JiaobeiFace]>(['flat', 'curved']);
  const [tossSeed, setTossSeed] = useState(1);
  const [skipSignal, setSkipSignal] = useState(0);
  const [pendingReady, setPendingReady] = useState(false);
  const [cooldown, setCooldown] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [manualArenaOpen, setManualArenaOpen] = useState(false);

  const seqRef = useRef<number>(records.reduce((max, r) => Math.max(max, r.seqNumber), 0) + 1);
  const runIdRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);
  const busyRef = useRef(false);
  const pendingRef = useRef<PendingToss | null>(null);
  const cooldownTimerRef = useRef<number | null>(null);

  useEffect(() => {
    writeStoredRecords(records);
  }, [records]);

  useEffect(() => {
    return () => {
      runIdRef.current += 1;
      abortRef.current?.abort();
      abortRef.current = null;
      if (cooldownTimerRef.current !== null) {
        window.clearTimeout(cooldownTimerRef.current);
      }
    };
  }, []);

  const handleAbortToss = useCallback(() => {
    playClick(600);
    runIdRef.current += 1;
    abortRef.current?.abort();
    abortRef.current = null;
    pendingRef.current = null;
    setPendingReady(false);
    setStageMode('idle');
    busyRef.current = false;
  }, []);

  const commitSignedRecord = useCallback((pending: PendingToss) => {
    const seq = seqRef.current++;
    const outcome = classifyJiaobeiOutcome(pending.faces);
    const nextRecord: StoredJiaobeiRecord = {
      id: `jiaobei-${Date.now()}-${seq}`,
      seqNumber: seq,
      faces: pending.faces,
      outcomeId: outcome.id,
      manual: false,
      localTime: pending.resp.localTime || formatLocalTime(),
      resp: pending.resp,
    };
    setRecords((prev) => [nextRecord, ...prev].slice(0, MAX_STORED_RECORDS));

    const delay = clampAdvisoryDelayMs(pending.resp.advisoryDelay);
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
  }, []);

  const handleTossComplete = useCallback(() => {
    const pending = pendingRef.current;
    if (!pending) return;
    pendingRef.current = null;
    setPendingReady(false);
    setStageMode('settled');
    busyRef.current = false;
    playRevealChord();
    commitSignedRecord(pending);
  }, [commitSignedRecord]);

  const handleSignedToss = useCallback(async () => {
    if (busyRef.current || cooldown) return;
    busyRef.current = true;
    abortRef.current?.abort();
    const ac = new AbortController();
    abortRef.current = ac;
    const runId = ++runIdRef.current;

    playClick(740);
    setError(null);
    pendingRef.current = null;
    setPendingReady(false);
    setStageMode('hovering');

    const startedAt = Date.now();

    try {
      const resp = await generateSignedIntegers(2, 0, 1, true, { signal: ac.signal });
      if (runId !== runIdRef.current) return;

      const { faces } = mapSignedIntegersToJiaobei(resp.data);
      const elapsed = Date.now() - startedAt;
      if (elapsed < MIN_HOVER_MS) {
        await new Promise((resolve) => setTimeout(resolve, MIN_HOVER_MS - elapsed));
        if (runId !== runIdRef.current) return;
      }

      const seed = resp.serialNumber || seqRef.current;
      pendingRef.current = { faces, resp, seed };
      setDisplayFaces(faces);
      setTossSeed(seed);
      setPendingReady(true);
      setStageMode('tossing');
    } catch (err) {
      if (runId !== runIdRef.current || isRequestAbortedError(err)) return;
      pendingRef.current = null;
      setPendingReady(false);
      setStageMode('idle');
      busyRef.current = false;
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      if (abortRef.current === ac) {
        abortRef.current = null;
      }
    }
  }, [cooldown]);

  const handleSkipToss = () => {
    if (!pendingReady) return;
    playClick(780);
    setSkipSignal((s) => s + 1);
  };

  const handleAdoptManual = (faces: [JiaobeiFace, JiaobeiFace]) => {
    const seq = seqRef.current++;
    const outcome = classifyJiaobeiOutcome(faces);
    setDisplayFaces(faces);
    setTossSeed(seq * 31 + 7);
    setStageMode('settled');
    setRecords((prev) =>
      [
        {
          id: `jiaobei-manual-${Date.now()}-${seq}`,
          seqNumber: seq,
          faces,
          outcomeId: outcome.id,
          manual: true,
          localTime: formatLocalTime(),
        },
        ...prev,
      ].slice(0, MAX_STORED_RECORDS)
    );
    setManualArenaOpen(false);
  };

  const handleDeleteRecord = (id: string) => {
    setRecords((prev) => prev.filter((item) => item.id !== id));
  };

  const handleClearAll = () => {
    playClick(520);
    setRecords([]);
    seqRef.current = 1;
    if (!busyRef.current) {
      setDisplayFaces(['flat', 'curved']);
      setStageMode('idle');
    }
  };

  const handleClack = useCallback((intensity: number, pitchOffset: number) => {
    playJiaobeiClack(intensity, pitchOffset);
  }, []);

  const currentOutcome = classifyJiaobeiOutcome(displayFaces);
  const isBusy = stageMode === 'hovering' || stageMode === 'tossing';

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* 简洁权威的掷筊简介卡（起源 / 三象含义与概率 / 提问礼仪） */}
      <section className="skin-card p-4 sm:p-5 space-y-3.5">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <Moon className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
            <h2 className="font-display font-bold text-base sm:text-lg">{JIAOBEI_INTRO.title}</h2>
            <span
              className="text-[11px] font-mono-num px-2 py-0.5 skin-well shrink-0"
              style={{ color: 'var(--fg-muted)' }}
            >
              3D 拟物木筊 · 大气随机数
            </span>
          </div>
          <p className="text-xs sm:text-sm leading-relaxed m-0" style={{ color: 'var(--fg-secondary)' }}>
            {JIAOBEI_INTRO.origin}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {JIAOBEI_OUTCOME_ORDER.map((id) => {
            const item = JIAOBEI_OUTCOMES[id];
            const demoFaces: [JiaobeiFace, JiaobeiFace] =
              id === 'sheng' ? ['flat', 'curved'] : id === 'xiao' ? ['flat', 'flat'] : ['curved', 'curved'];
            return (
              <div
                key={id}
                className="jiaobei-legend-card p-3 space-y-1.5"
                style={{ ['--jiaobei-color' as string]: item.accentColor }}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <MiniCrescentPair faces={demoFaces} compact />
                    <span className="font-display font-bold text-sm">{item.name}</span>
                  </div>
                  <span className="text-[11px] font-mono-num font-bold" style={{ color: 'var(--fg-muted)' }}>
                    {item.probabilityLabel}
                  </span>
                </div>
                <p className="text-[11px] leading-snug m-0" style={{ color: 'var(--fg-secondary)' }}>
                  {item.faceSummary} · {item.meaning}
                </p>
              </div>
            );
          })}
        </div>

        <div
          className="flex items-start gap-2 text-xs px-3 py-2 skin-well"
          style={{ color: 'var(--fg-secondary)' }}
        >
          <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" style={{ color: 'var(--accent)' }} />
          <span>{JIAOBEI_INTRO.etiquette}</span>
        </div>
      </section>

      {/* 3D 拟物供案舞台（仅 3D，无 2D 模式） */}
      <section className="skin-card p-4 sm:p-5 space-y-4">
        <JiaobeiStage3D
          mode={stageMode}
          targetFaces={displayFaces}
          tossSeed={tossSeed}
          skipSignal={skipSignal}
          isActive={isActive && !manualArenaOpen}
          onTossComplete={handleTossComplete}
          onClack={handleClack}
        />

        {/* 当前状态与结果印章 */}
        <div className="text-center min-h-[2.6rem] flex flex-col items-center justify-center gap-1">
          {stageMode === 'hovering' && (
            <p className="text-sm font-semibold oracle-accent-label m-0">
              合掌静候，正在以大气随机数掷筊…
            </p>
          )}
          {stageMode === 'tossing' && (
            <p className="text-sm font-semibold oracle-accent-label m-0">
              木筊落案中…
            </p>
          )}
          {stageMode === 'settled' && (
            <div className="flex flex-wrap items-center justify-center gap-2 text-sm">
              <span
                className="jiaobei-outcome-seal px-2.5 py-0.5 font-display font-bold"
                style={{ ['--jiaobei-color' as string]: currentOutcome.accentColor }}
              >
                {currentOutcome.name}
              </span>
              <span className="font-semibold">{currentOutcome.meaning}</span>
              <span className="text-xs font-mono-num" style={{ color: 'var(--fg-muted)' }}>
                （左 {JIAOBEI_FACE_META[displayFaces[0]].short} / 右 {JIAOBEI_FACE_META[displayFaces[1]].short}）
              </span>
            </div>
          )}
          {stageMode === 'idle' && (
            <p className="text-xs sm:text-sm m-0" style={{ color: 'var(--fg-secondary)' }}>
              台面预设为「圣筊」参考姿态。默念所问之事，选择「诚心掷筊」或进入「手动掷筊 · 3D 物理」。
            </p>
          )}
        </div>

        {/* 双模式操作栏（对齐 DiceGame 7/5 布局） */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
          {stageMode === 'hovering' ? (
            <button
              type="button"
              onClick={handleAbortToss}
              className="sm:col-span-7 skin-btn-ghost py-3 px-4 text-base font-bold flex items-center justify-center gap-2"
              style={{ borderColor: 'var(--danger)', color: 'var(--danger)' }}
            >
              <X className="w-4 h-4" />
              <span>中止请求</span>
            </button>
          ) : pendingReady && stageMode === 'tossing' ? (
            <button
              type="button"
              onClick={handleSkipToss}
              className="sm:col-span-7 skin-btn-primary py-3 px-4 text-base flex items-center justify-center gap-2"
            >
              <FastForward className="w-4 h-4" />
              <span>立即落定</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={isBusy || cooldown}
              onClick={() => void handleSignedToss()}
              className="sm:col-span-7 skin-btn-primary py-3 px-4 text-base flex items-center justify-center gap-2"
            >
              <Sparkles className={`w-4 h-4 ${isBusy ? 'animate-spin' : ''}`} />
              <span>
                {cooldown ? '冷却中…' : isBusy ? '掷筊采样中…' : '诚心掷筊'}
              </span>
            </button>
          )}

          <button
            type="button"
            disabled={isBusy}
            onClick={() => {
              playClick(780);
              setError(null);
              setManualArenaOpen(true);
            }}
            className="sm:col-span-5 skin-btn-ghost py-3 px-4 text-sm sm:text-base font-bold flex items-center justify-center gap-2"
          >
            <Smartphone className="w-4 h-4" style={{ color: 'var(--accent)' }} />
            <span>手动掷筊 · 3D 物理</span>
          </button>
        </div>

        {error && (
          <div
            className="w-full min-w-0 max-w-full overflow-hidden text-xs sm:text-sm flex items-start gap-2"
            style={{ color: 'var(--danger)' }}
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span className="min-w-0 flex-1 break-words [overflow-wrap:anywhere]">{error}</span>
          </div>
        )}
      </section>

      {/* 历史掷筊记录 */}
      <section className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-2">
            <h3 className="font-display font-bold text-base">掷筊记录</h3>
            <span
              className="text-xs font-mono-num px-2 py-0.5 skin-well"
              style={{ color: 'var(--fg-muted)' }}
            >
              {records.length}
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
              <span>清空</span>
            </button>
          )}
        </div>

        {records.length === 0 ? (
          <div
            className="skin-card p-6 text-center text-xs sm:text-sm"
            style={{ color: 'var(--fg-muted)' }}
          >
            尚未掷筊。诚心求问后，将在此保存每次掷筊结果与卦象解读。
          </div>
        ) : (
          <div className="space-y-3">
            {records.map((rec, idx) => {
              const outcome = JIAOBEI_OUTCOMES[rec.outcomeId];
              return (
                <SignatureCard
                  key={rec.id}
                  seqNumber={rec.seqNumber}
                  badge={`掷筊 · ${outcome.name}`}
                  title={outcome.shortLabel}
                  subtitle={formatJiaobeiRecordSubtitle(rec.faces, outcome)}
                  meta={rec.resp}
                  timeLabel={rec.localTime}
                  manualBadge="自选"
                  manualNote="3D 物理手动掷筊 · 无需签名验签"
                  highlight={idx === 0}
                  onDelete={() => handleDeleteRecord(rec.id)}
                >
                  <div className="skin-well p-3 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <MiniCrescentPair faces={rec.faces} />
                      <span
                        className="jiaobei-outcome-seal px-2.5 py-0.5 text-sm font-display font-bold"
                        style={{ ['--jiaobei-color' as string]: outcome.accentColor }}
                      >
                        {outcome.name}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 text-xs" style={{ color: 'var(--fg-secondary)' }}>
                      <span className="px-2 py-0.5 skin-card font-mono-num">
                        左 {JIAOBEI_FACE_META[rec.faces[0]].short}
                      </span>
                      <span className="px-2 py-0.5 skin-card font-mono-num">
                        右 {JIAOBEI_FACE_META[rec.faces[1]].short}
                      </span>
                    </div>
                  </div>
                </SignatureCard>
              );
            })}
          </div>
        )}
      </section>

      {/* 全屏 3D 物理手动掷筊（静态导入，严禁 React.lazy，ADR-006） */}
      {manualArenaOpen && (
        <ManualJiaobeiArenaErrorBoundary onClose={() => setManualArenaOpen(false)}>
          <ManualJiaobeiArena
            onAdopt={handleAdoptManual}
            onClose={() => setManualArenaOpen(false)}
          />
        </ManualJiaobeiArenaErrorBoundary>
      )}
    </div>
  );
};
