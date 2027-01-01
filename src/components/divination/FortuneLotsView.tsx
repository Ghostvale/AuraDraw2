import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  ChevronRight,
  FastForward,
  ScrollText,
  Smartphone,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  DEFAULT_FORTUNE_TUBE_STYLE,
  DEFAULT_ORACLE_SYSTEM_ID,
  FORTUNE_TIER_META,
  FORTUNE_TUBE_STYLES,
  ORACLE_SYSTEM_MAP,
  buildDivinationLotHash,
  getCachedOracleLot,
  getOracleSystemMeta,
  isOracleSystemId,
  loadOracleDataset,
  preloadOracleSystem,
  type FortuneTier,
  type FortuneTubeStyleId,
  type OracleLot,
  type OracleSystemId,
} from '../../utils/fortuneLots';
import {
  createShakeDetectorState,
  requestMotionPermission,
  stepShakeDetector,
  supportsDeviceMotion,
  type ShakeDetectorState,
} from '../../utils/shakeDetector';
import {
  clampAdvisoryDelayMs,
  formatLocalTime,
  generateSignedInteger,
  isRequestAbortedError,
  type SignedIntegersResponse,
} from '../../utils/randomSigned';
import { SignatureCard } from '../SignatureCard';
import { LotTubeArtwork, type LotTubePhase } from './LotTubeArtwork';
import { OracleSystemSheet } from './OracleSystemSheet';
import {
  playBambooDrop,
  playBambooShake,
  playClick,
  playRevealChord,
} from '../../utils/sound';

export const LOT_SYSTEM_STORAGE_KEY = 'auradraw_oracle_system';
export const LOT_STYLE_STORAGE_KEY = 'auradraw_lot_style';
export const LOT_RECORDS_STORAGE_KEY = 'auradraw_lot_records';
const MAX_STORED_RECORDS = 30;
const MIN_SHAKE_MS = 950;
const EJECT_DURATION_MS = 650;

export interface StoredLotRecord {
  id: string;
  seqNumber: number;
  systemId: OracleSystemId;
  lotNo: number;
  styleId: FortuneTubeStyleId;
  localTime: string;
  resp: SignedIntegersResponse;
  // 轻量签文快照（向下兼容旧 sessionStorage 记录）
  codeLabel?: string;
  tier?: FortuneTier;
  tierLabel?: string;
  title?: string;
  subtitle?: string;
  poemPreview?: string[];
  keywords?: [string, string, string];
}

function isValidTier(value: unknown): value is FortuneTier {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(FORTUNE_TIER_META, value);
}

function readStoredSystem(): OracleSystemId {
  if (typeof window === 'undefined') return DEFAULT_ORACLE_SYSTEM_ID;
  try {
    const raw = window.localStorage.getItem(LOT_SYSTEM_STORAGE_KEY);
    if (isOracleSystemId(raw)) {
      return raw;
    }
  } catch {
    // ignore storage errors
  }
  return DEFAULT_ORACLE_SYSTEM_ID;
}

function readStoredStyle(): FortuneTubeStyleId {
  if (typeof window === 'undefined') return DEFAULT_FORTUNE_TUBE_STYLE;
  try {
    const raw = window.localStorage.getItem(LOT_STYLE_STORAGE_KEY);
    if (raw && FORTUNE_TUBE_STYLES.some((s) => s.id === raw)) {
      return raw as FortuneTubeStyleId;
    }
  } catch {
    // ignore storage errors
  }
  return DEFAULT_FORTUNE_TUBE_STYLE;
}

function normalizeStoredRecord(raw: unknown): StoredLotRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const item = raw as Record<string, unknown>;
  if (
    typeof item.id !== 'string' ||
    typeof item.lotNo !== 'number' ||
    !Number.isInteger(item.lotNo) ||
    typeof item.seqNumber !== 'number' ||
    !item.resp ||
    typeof item.resp !== 'object' ||
    typeof (item.resp as { signature?: unknown }).signature !== 'string'
  ) {
    return null;
  }

  const systemId: OracleSystemId = isOracleSystemId(item.systemId)
    ? item.systemId
    : DEFAULT_ORACLE_SYSTEM_ID;
  const maxLots = ORACLE_SYSTEM_MAP[systemId].totalLots;
  if (item.lotNo < 1 || item.lotNo > maxLots) {
    return null;
  }

  const styleId: FortuneTubeStyleId =
    typeof item.styleId === 'string' && FORTUNE_TUBE_STYLES.some((s) => s.id === item.styleId)
      ? (item.styleId as FortuneTubeStyleId)
      : DEFAULT_FORTUNE_TUBE_STYLE;

  const poemPreview = Array.isArray(item.poemPreview)
    ? item.poemPreview.filter((line): line is string => typeof line === 'string')
    : undefined;

  const keywords =
    Array.isArray(item.keywords) &&
    item.keywords.length === 3 &&
    item.keywords.every((kw) => typeof kw === 'string')
      ? (item.keywords as [string, string, string])
      : undefined;

  return {
    id: item.id,
    seqNumber: item.seqNumber,
    systemId,
    lotNo: item.lotNo,
    styleId,
    localTime: typeof item.localTime === 'string' ? item.localTime : '',
    resp: item.resp as SignedIntegersResponse,
    codeLabel: typeof item.codeLabel === 'string' ? item.codeLabel : undefined,
    tier: isValidTier(item.tier) ? item.tier : undefined,
    tierLabel: typeof item.tierLabel === 'string' ? item.tierLabel : undefined,
    title: typeof item.title === 'string' ? item.title : undefined,
    subtitle: typeof item.subtitle === 'string' ? item.subtitle : undefined,
    poemPreview: poemPreview && poemPreview.length > 0 ? poemPreview : undefined,
    keywords,
  };
}

export function readStoredLotRecords(): StoredLotRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.sessionStorage.getItem(LOT_RECORDS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const result: StoredLotRecord[] = [];
    for (const entry of parsed) {
      const normalized = normalizeStoredRecord(entry);
      if (normalized) result.push(normalized);
    }
    return result;
  } catch {
    return [];
  }
}

function writeStoredLotRecords(records: readonly StoredLotRecord[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(
      LOT_RECORDS_STORAGE_KEY,
      JSON.stringify(records.slice(0, MAX_STORED_RECORDS))
    );
  } catch {
    // ignore storage quota errors
  }
}

function fallbackLotCode(lotNo: number): string {
  return `第 ${String(lotNo).padStart(lotNo >= 100 ? 3 : 2, '0')} 签`;
}

interface PendingDraw {
  lot: OracleLot;
  resp: SignedIntegersResponse;
  styleId: FortuneTubeStyleId;
}

interface FortuneLotsViewProps {
  isActive: boolean;
  onBeforeOpenInterpret?: () => void;
}

export const FortuneLotsView: React.FC<FortuneLotsViewProps> = ({
  isActive,
  onBeforeOpenInterpret,
}) => {
  const [systemId, setSystemId] = useState<OracleSystemId>(readStoredSystem);
  const [systemSheetOpen, setSystemSheetOpen] = useState(false);
  const [tubeStyle, setTubeStyle] = useState<FortuneTubeStyleId>(readStoredStyle);
  const [records, setRecords] = useState<StoredLotRecord[]>(readStoredLotRecords);
  const [phase, setPhase] = useState<LotTubePhase>('idle');
  const [revealedLot, setRevealedLot] = useState<OracleLot | null>(null);
  const [pendingReady, setPendingReady] = useState(false);
  const [cooldown, setCooldown] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // 体感摇签状态（传感器仅驱动动效与触发阈值，签号 100% 来自 RANDOM.ORG）
  const [motionEnabled, setMotionEnabled] = useState(false);
  const [motionHint, setMotionHint] = useState<string | null>(null);
  const [tiltX, setTiltX] = useState(0);
  const [tiltY, setTiltY] = useState(0);
  const [energy, setEnergy] = useState(0);

  const systemMeta = getOracleSystemMeta(systemId);

  const seqRef = useRef<number>(
    records.reduce((max, r) => Math.max(max, r.seqNumber), 0) + 1
  );
  const runIdRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);
  const drawingRef = useRef(false);
  const pendingRef = useRef<PendingDraw | null>(null);
  const rattleIntervalRef = useRef<number | null>(null);
  const ejectTimerRef = useRef<number | null>(null);
  const cooldownTimerRef = useRef<number | null>(null);
  const detectorRef = useRef<ShakeDetectorState>(createShakeDetectorState());
  const gravityRef = useRef<{ x: number; y: number; z: number; ready: boolean }>({
    x: 0,
    y: 0,
    z: 0,
    ready: false,
  });

  const clearAnimTimers = useCallback(() => {
    if (rattleIntervalRef.current !== null) {
      window.clearInterval(rattleIntervalRef.current);
      rattleIntervalRef.current = null;
    }
    if (ejectTimerRef.current !== null) {
      window.clearTimeout(ejectTimerRef.current);
      ejectTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      runIdRef.current += 1;
      abortRef.current?.abort();
      abortRef.current = null;
      clearAnimTimers();
      if (cooldownTimerRef.current !== null) {
        window.clearTimeout(cooldownTimerRef.current);
      }
    };
  }, [clearAnimTimers]);

  const handleAbortDraw = useCallback(() => {
    playClick(600);
    runIdRef.current += 1;
    abortRef.current?.abort();
    abortRef.current = null;
    clearAnimTimers();
    pendingRef.current = null;
    setPendingReady(false);
    setRevealedLot(null);
    setPhase('idle');
    drawingRef.current = false;
    detectorRef.current = createShakeDetectorState();
  }, [clearAnimTimers]);

  useEffect(() => {
    try {
      window.localStorage.setItem(LOT_SYSTEM_STORAGE_KEY, systemId);
    } catch {
      // ignore storage errors
    }
  }, [systemId]);

  useEffect(() => {
    if (!isActive) return;
    preloadOracleSystem(systemId);
  }, [isActive, systemId]);

  useEffect(() => {
    try {
      window.localStorage.setItem(LOT_STYLE_STORAGE_KEY, tubeStyle);
    } catch {
      // ignore storage errors
    }
  }, [tubeStyle]);

  useEffect(() => {
    writeStoredLotRecords(records);
  }, [records]);

  const finalizeDraw = useCallback(
    (runId: number) => {
      if (runId !== runIdRef.current) return;
      const pending = pendingRef.current;
      if (!pending) return;

      clearAnimTimers();
      pendingRef.current = null;
      setPendingReady(false);
      setRevealedLot(pending.lot);
      setPhase('revealed');
      drawingRef.current = false;
      playRevealChord();

      const seq = seqRef.current++;
      const newRecord: StoredLotRecord = {
        id: `${Date.now()}-${seq}`,
        seqNumber: seq,
        systemId: pending.lot.systemId,
        lotNo: pending.lot.id,
        styleId: pending.styleId,
        localTime: pending.resp.localTime || formatLocalTime(),
        resp: pending.resp,
        codeLabel: pending.lot.codeLabel,
        tier: pending.lot.tier,
        tierLabel: pending.lot.tierLabel,
        title: pending.lot.title,
        subtitle: pending.lot.subtitle,
        poemPreview: pending.lot.poem.slice(0, 4),
        keywords: pending.lot.keywords,
      };
      setRecords((prev) => [newRecord, ...prev].slice(0, MAX_STORED_RECORDS));

      // 重置体感蓄力器，防止刚出签立即二次触发
      detectorRef.current = createShakeDetectorState();
      setEnergy(0);
      setTiltX(0);
      setTiltY(0);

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
    },
    [clearAnimTimers]
  );

  const startDraw = useCallback(
    async (fromMotion = false) => {
      if (drawingRef.current || cooldown) return;
      drawingRef.current = true;
      const runId = ++runIdRef.current;

      clearAnimTimers();
      pendingRef.current = null;
      setPendingReady(false);
      setError(null);
      setRevealedLot(null);
      setEnergy(0);
      setTiltX(0);
      setTiltY(0);
      setPhase('shaking');

      if (!fromMotion) {
        playClick(740);
      }
      playBambooShake(0.8);
      rattleIntervalRef.current = window.setInterval(() => {
        playBambooShake(0.68);
      }, 145);

      abortRef.current?.abort();
      const ac = new AbortController();
      abortRef.current = ac;

      const systemSnapshot = systemId;
      const metaSnapshot = getOracleSystemMeta(systemSnapshot);
      const styleSnapshot = tubeStyle;
      const startedAt = Date.now();

      try {
        const [resp, dataset] = await Promise.all([
          generateSignedInteger(1, metaSnapshot.totalLots, { signal: ac.signal }),
          loadOracleDataset(systemSnapshot),
        ]);
        if (runId !== runIdRef.current) return;

        const lotNo = resp.data[0];
        if (!Number.isInteger(lotNo) || lotNo < 1 || lotNo > metaSnapshot.totalLots) {
          throw new Error(
            `返回的签号越界（${String(lotNo)}），预期范围为 1–${metaSnapshot.totalLots}。`
          );
        }
        const lot = dataset.lots[lotNo - 1];
        if (!lot || lot.id !== lotNo) {
          throw new Error(`未找到「${metaSnapshot.name}」第 ${lotNo} 签，请重试。`);
        }

        const elapsed = Date.now() - startedAt;
        if (elapsed < MIN_SHAKE_MS) {
          await new Promise((resolve) => setTimeout(resolve, MIN_SHAKE_MS - elapsed));
          if (runId !== runIdRef.current) return;
        }

        if (rattleIntervalRef.current !== null) {
          window.clearInterval(rattleIntervalRef.current);
          rattleIntervalRef.current = null;
        }

        pendingRef.current = { lot, resp, styleId: styleSnapshot };
        setRevealedLot(lot);
        setPendingReady(true);
        setPhase('ejecting');
        playBambooDrop();

        ejectTimerRef.current = window.setTimeout(() => {
          finalizeDraw(runId);
        }, EJECT_DURATION_MS);
      } catch (err) {
        if (runId !== runIdRef.current || isRequestAbortedError(err)) return;
        clearAnimTimers();
        pendingRef.current = null;
        setPendingReady(false);
        setRevealedLot(null);
        setPhase('idle');
        drawingRef.current = false;
        detectorRef.current = createShakeDetectorState();
        setError(err instanceof Error ? err.message : String(err));
      } finally {
        if (abortRef.current === ac) {
          abortRef.current = null;
        }
      }
    },
    [clearAnimTimers, cooldown, finalizeDraw, systemId, tubeStyle]
  );

  const startDrawRef = useRef(startDraw);
  useEffect(() => {
    startDrawRef.current = startDraw;
  }, [startDraw]);

  const cooldownRef = useRef(cooldown);
  useEffect(() => {
    cooldownRef.current = cooldown;
  }, [cooldown]);

  const handleToggleMotion = () => {
    playClick(700);
    setError(null);

    if (motionEnabled) {
      setMotionEnabled(false);
      setMotionHint(null);
      setEnergy(0);
      setTiltX(0);
      setTiltY(0);
      detectorRef.current = createShakeDetectorState();
      return;
    }

    if (!supportsDeviceMotion()) {
      setMotionHint('当前设备或浏览器不支持体感传感器，请直接点击「诚心摇签」。');
      return;
    }

    // 必须在点击事件的同步调用栈内触发 iOS 13+ requestPermission()
    const permissionPromise = requestMotionPermission();
    permissionPromise
      .then((status) => {
        if (status === 'granted') {
          detectorRef.current = createShakeDetectorState();
          gravityRef.current = { x: 0, y: 0, z: 0, ready: false };
          setMotionEnabled(true);
          setMotionHint('已开启体感摇签：手持手机上下轻甩 3–4 下自动出签。');
        } else if (status === 'denied') {
          setMotionEnabled(false);
          setMotionHint('未授予动作传感器权限，已自动降级为点击「诚心摇签」。');
        } else {
          setMotionEnabled(false);
          setMotionHint('当前环境无法使用体感传感器（需 HTTPS），请点击「诚心摇签」。');
        }
      })
      .catch(() => {
        setMotionEnabled(false);
        setMotionHint('体感授权异常，请直接点击「诚心摇签」。');
      });
  };

  useEffect(() => {
    if (!motionEnabled || !isActive || systemSheetOpen) {
      detectorRef.current = createShakeDetectorState();
      setEnergy(0);
      setTiltX(0);
      setTiltY(0);
      return;
    }

    const onDeviceMotion = (event: DeviceMotionEvent) => {
      if (drawingRef.current || cooldownRef.current) return;

      let ax = 0;
      let ay = 0;
      let az = 0;

      const linear = event.acceleration;
      if (
        linear &&
        typeof linear.x === 'number' &&
        typeof linear.y === 'number' &&
        typeof linear.z === 'number'
      ) {
        ax = linear.x;
        ay = linear.y;
        az = linear.z;
      } else {
        const g = event.accelerationIncludingGravity;
        if (!g || typeof g.x !== 'number' || typeof g.y !== 'number' || typeof g.z !== 'number') {
          return;
        }
        const grav = gravityRef.current;
        if (!grav.ready) {
          grav.x = g.x;
          grav.y = g.y;
          grav.z = g.z;
          grav.ready = true;
          return;
        }
        const alpha = 0.8;
        grav.x = alpha * grav.x + (1 - alpha) * g.x;
        grav.y = alpha * grav.y + (1 - alpha) * g.y;
        grav.z = alpha * grav.z + (1 - alpha) * g.z;
        ax = g.x - grav.x;
        ay = g.y - grav.y;
        az = g.z - grav.z;
      }

      const timestamp =
        typeof event.timeStamp === 'number' && event.timeStamp > 0
          ? event.timeStamp
          : performance.now();

      const step = stepShakeDetector(detectorRef.current, { ax, ay, az, timestamp });
      detectorRef.current = step.state;

      setTiltX(step.state.lastTiltX);
      setTiltY(step.state.lastTiltY);
      setEnergy(step.state.energy);

      if (step.didTick) {
        playBambooShake(Math.min(1, 0.45 + step.impulse / 18));
      }

      if (step.didTrigger) {
        detectorRef.current = createShakeDetectorState();
        void startDrawRef.current(true);
      }
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        detectorRef.current = createShakeDetectorState();
        setEnergy(0);
        setTiltX(0);
        setTiltY(0);
      }
    };

    window.addEventListener('devicemotion', onDeviceMotion);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      window.removeEventListener('devicemotion', onDeviceMotion);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [motionEnabled, isActive, systemSheetOpen]);

  const handleSelectSystem = (
    nextSystemId: OracleSystemId,
    options: { applyRecommendedTube: boolean }
  ) => {
    const nextMeta = getOracleSystemMeta(nextSystemId);
    if (nextSystemId !== systemId) {
      setSystemId(nextSystemId);
      setError(null);
      setRevealedLot(null);
      if (!drawingRef.current) {
        setPhase('idle');
      }
      preloadOracleSystem(nextSystemId);
    }
    if (options.applyRecommendedTube) {
      setTubeStyle(nextMeta.recommendedTubeStyle);
    }
  };

  const handleSkipReveal = () => {
    playClick(780);
    finalizeDraw(runIdRef.current);
  };

  const handleDeleteRecord = (id: string) => {
    setRecords((prev) => prev.filter((item) => item.id !== id));
  };

  const handleClearAll = () => {
    playClick(540);
    setRecords([]);
    seqRef.current = 1;
    setRevealedLot(null);
    if (!drawingRef.current) {
      setPhase('idle');
    }
  };

  const handleOpenInterpret = (
    recordSystemId: OracleSystemId,
    lotNo: number
  ) => {
    playClick(760);
    onBeforeOpenInterpret?.();
    window.location.hash = buildDivinationLotHash(recordSystemId, lotNo);
  };

  const isBusy = phase === 'shaking' || phase === 'ejecting';
  const energyPct = Math.round(Math.min(1, Math.max(0, energy)) * 100);

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* 顶部紧凑「当前灵签体系」摘要卡 + 签筒材质 */}
      <section className="skin-card p-4 sm:p-5 space-y-4">
        <div className="oracle-system-summary flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <ScrollText className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
              <h2 className="font-display font-bold text-base sm:text-lg truncate">
                {systemMeta.name}
              </h2>
              <span
                className="lot-tier-seal text-[11px] font-bold px-2 py-0.5 shrink-0"
                style={{ ['--lot-tier-color' as string]: systemMeta.accentColor }}
              >
                {systemMeta.badgeText}
              </span>
              <span
                className="text-[11px] font-mono-num px-2 py-0.5 skin-well shrink-0"
                style={{ color: 'var(--fg-muted)' }}
              >
                共 {systemMeta.totalLots} 签 · 大气随机数
              </span>
            </div>

            <p className="text-xs sm:text-sm truncate m-0" style={{ color: 'var(--fg-secondary)' }}>
              {systemMeta.tagline}
            </p>

            <div className="flex flex-wrap items-center gap-1.5">
              {systemMeta.focusAreas.map((area) => (
                <span
                  key={area}
                  className="text-[11px] font-semibold px-2 py-0.5"
                  style={{
                    background: 'var(--bg-well)',
                    color: 'var(--fg-muted)',
                    borderRadius: 'var(--radius-pill)',
                  }}
                >
                  {area}
                </span>
              ))}
            </div>
          </div>

          <button
            type="button"
            disabled={isBusy}
            onClick={() => {
              playClick(720);
              setSystemSheetOpen(true);
            }}
            className="skin-btn-primary px-4 py-2.5 text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 shrink-0"
          >
            <span>切换灵签体系 / 体系简介</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <div
          className="pt-3.5 space-y-2.5"
          style={{ borderTop: '1px solid var(--border-subtle)' }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold" style={{ color: 'var(--fg-muted)' }}>
              签筒材质
            </span>
            <span className="text-[11px]" style={{ color: 'var(--fg-muted)' }}>
              可自由搭配任意灵签体系
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {FORTUNE_TUBE_STYLES.map((style) => {
              const active = tubeStyle === style.id;
              return (
                <button
                  key={style.id}
                  type="button"
                  onClick={() => {
                    playClick(720);
                    setTubeStyle(style.id);
                  }}
                  className={`p-2.5 text-left flex items-center gap-2.5 cursor-pointer transition-all ${
                    active ? 'skin-btn-primary' : 'skin-btn-ghost'
                  }`}
                >
                  <span
                    className="w-7 h-7 rounded-full shrink-0 border border-black/20"
                    style={{
                      background: `radial-gradient(circle at 30% 30%, ${style.accent}, ${style.swatch} 72%)`,
                    }}
                  />
                  <div className="min-w-0">
                    <div className="text-xs sm:text-sm font-bold truncate">{style.label}</div>
                    <div
                      className="text-[11px] truncate opacity-80"
                      style={active ? undefined : { color: 'var(--fg-muted)' }}
                    >
                      {style.subtitle}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* 摇签舞台区 */}
      <section className="skin-card p-5 sm:p-6 space-y-4">
        <LotTubeArtwork
          styleId={tubeStyle}
          phase={phase}
          tiltX={tiltX}
          tiltY={tiltY}
          energy={energy}
          revealedLot={revealedLot}
        />

        {/* 状态提示 */}
        <div className="text-center space-y-1 min-h-[2.4rem]">
          {phase === 'shaking' && (
            <p className="text-sm font-semibold oracle-accent-label">
              正在摇动签筒，以大气随机数抽取「{systemMeta.shortName}」灵签…
            </p>
          )}
          {phase === 'ejecting' && (
            <p className="text-sm font-semibold oracle-accent-label">
              签落已定，正在呈签…
            </p>
          )}
          {phase === 'revealed' && revealedLot && (
            <p className="text-sm font-semibold inline-flex flex-wrap items-center justify-center gap-1.5">
              <span>
                求得 <strong>{revealedLot.codeLabel}</strong>
              </span>
              <span
                className="lot-tier-seal px-2 py-0.5 text-xs font-bold"
                style={
                  {
                    '--lot-tier-color': FORTUNE_TIER_META[revealedLot.tier].accentColor,
                  } as React.CSSProperties
                }
              >
                {revealedLot.tierLabel}
              </span>
              <span>《{revealedLot.title}》</span>
            </p>
          )}
          {phase === 'idle' && (
            <p className="text-xs sm:text-sm" style={{ color: 'var(--fg-secondary)' }}>
              {motionEnabled && energyPct > 0
                ? `体感摇晃蓄力中：${energyPct}%`
                : `静心默念所问之事，点击「诚心摇签」或开启体感轻甩手机出签（1–${systemMeta.totalLots}）。`}
            </p>
          )}
        </div>

        {/* 操作按钮组 */}
        <div className="flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            disabled={isBusy || cooldown}
            onClick={() => void startDraw(false)}
            className="skin-btn-primary px-6 py-2.5 text-sm sm:text-base inline-flex items-center gap-2"
          >
            <Sparkles className="w-4 h-4" />
            <span>{cooldown ? '冷却中…' : isBusy ? '摇签中…' : '诚心摇签'}</span>
          </button>

          {phase === 'shaking' && !pendingReady && (
            <button
              type="button"
              onClick={handleAbortDraw}
              className="skin-btn-ghost px-4 py-2.5 text-sm inline-flex items-center gap-1.5"
              style={{ borderColor: 'var(--danger)', color: 'var(--danger)' }}
            >
              <X className="w-4 h-4" />
              <span>中止请求</span>
            </button>
          )}

          {pendingReady && isBusy && (
            <button
              type="button"
              onClick={handleSkipReveal}
              className="skin-btn-ghost px-4 py-2.5 text-sm inline-flex items-center gap-1.5"
            >
              <FastForward className="w-4 h-4" />
              <span>立即揭晓</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleToggleMotion}
            className={`px-4 py-2.5 text-sm inline-flex items-center gap-1.5 ${
              motionEnabled ? 'skin-btn-primary' : 'skin-btn-ghost'
            }`}
            aria-pressed={motionEnabled}
          >
            <Smartphone className="w-4 h-4" />
            <span>{motionEnabled ? '关闭体感' : '体感摇签'}</span>
          </button>
        </div>

        {/* 体感状态或降级提示 */}
        {motionHint && (
          <div
            className="max-w-md mx-auto text-center text-xs px-3 py-2 skin-well"
            style={{ color: 'var(--fg-secondary)' }}
          >
            {motionHint}
          </div>
        )}

        {/* 错误提示 */}
        {error && (
          <div
            className="w-full max-w-lg min-w-0 overflow-hidden mx-auto px-3.5 py-2.5 text-xs sm:text-sm flex items-start gap-2"
            style={{
              background: 'color-mix(in srgb, var(--danger) 10%, var(--bg-card))',
              border: '1px solid color-mix(in srgb, var(--danger) 35%, transparent)',
              borderRadius: 'var(--radius-control)',
              color: 'var(--danger)',
            }}
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span className="min-w-0 flex-1 break-words [overflow-wrap:anywhere]">{error}</span>
          </div>
        )}
      </section>

      {/* 结果与跨体系签历记录区 */}
      <section className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-2">
            <h3 className="font-display font-bold text-base">抽签记录</h3>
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
            尚未求签。摇出第一支签后，将在此展示签诗并可查看完整解签。
          </div>
        ) : (
          <div className="space-y-3">
            {records.map((record, idx) => {
              const recSystem = getOracleSystemMeta(record.systemId);
              const cachedLot = getCachedOracleLot(record.systemId, record.lotNo);

              const codeLabel =
                record.codeLabel ?? cachedLot?.codeLabel ?? fallbackLotCode(record.lotNo);
              const tier = record.tier ?? cachedLot?.tier;
              const tierMeta = tier ? FORTUNE_TIER_META[tier] : null;
              const tierLabel = record.tierLabel ?? cachedLot?.tierLabel ?? tierMeta?.label;
              const title = record.title ?? cachedLot?.title;
              const subtitle = record.subtitle ?? cachedLot?.subtitle;
              const poemPreview = record.poemPreview ?? cachedLot?.poem.slice(0, 4);
              const keywords = record.keywords ?? cachedLot?.keywords;
              const tierColor = tierMeta?.accentColor ?? recSystem.accentColor;

              const badgeText = tierLabel
                ? `${recSystem.shortName} · ${tierLabel}`
                : recSystem.shortName;
              const cardTitle = title ? `${codeLabel} · 《${title}》` : codeLabel;

              return (
                <SignatureCard
                  key={record.id}
                  seqNumber={record.seqNumber}
                  badge={badgeText}
                  title={cardTitle}
                  meta={record.resp}
                  highlight={idx === 0}
                  onDelete={() => handleDeleteRecord(record.id)}
                >
                  <div
                    className="lot-slip-paper p-3.5 sm:p-4 space-y-3"
                    style={{ ['--lot-tier-color' as string]: tierColor }}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2 min-w-0">
                        <span
                          className="text-[11px] font-bold px-2 py-0.5 skin-well shrink-0"
                          style={{ color: 'var(--fg-secondary)' }}
                        >
                          {recSystem.shortName}
                        </span>
                        {tierLabel && (
                          <span
                            className="text-xs font-bold px-2 py-0.5 lot-tier-seal shrink-0"
                            style={{ ['--lot-tier-color' as string]: tierColor }}
                          >
                            {tierLabel}
                          </span>
                        )}
                        <span
                          className="font-mono-num text-xs font-bold shrink-0"
                          style={{ color: 'var(--fg-muted)' }}
                        >
                          {codeLabel}
                        </span>
                        {title && (
                          <span className="font-display font-bold text-base sm:text-lg">
                            《{title}》
                          </span>
                        )}
                      </div>

                      {subtitle && (
                        <span
                          className="text-[11px] font-semibold px-2 py-0.5 skin-well shrink-0"
                          style={{ color: 'var(--fg-secondary)' }}
                        >
                          {subtitle}
                        </span>
                      )}
                    </div>

                    {/* 签诗预览（兼容旧记录缺失快照） */}
                    {poemPreview && poemPreview.length > 0 ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 font-display text-sm sm:text-base tracking-wide leading-relaxed">
                        {poemPreview.map((line, lineIdx) => (
                          <p key={lineIdx} className="m-0">
                            {line}
                          </p>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs sm:text-sm m-0" style={{ color: 'var(--fg-muted)' }}>
                        已保存 {recSystem.name} {codeLabel} 抽签记录，点击右侧「解签」加载完整签诗与七模块详解。
                      </p>
                    )}

                    {/* 关键词与解签入口 */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {keywords?.map((kw) => (
                          <span
                            key={kw}
                            className="text-[11px] font-semibold px-2 py-0.5"
                            style={{
                              background: 'var(--bg-card)',
                              color: 'var(--fg-secondary)',
                              border: '1px solid var(--border-subtle)',
                              borderRadius: 'var(--radius-pill)',
                            }}
                          >
                            {kw}
                          </span>
                        ))}
                      </div>

                      <button
                        type="button"
                        onClick={() => handleOpenInterpret(record.systemId, record.lotNo)}
                        className="skin-btn-primary px-3.5 py-1.5 text-xs sm:text-sm inline-flex items-center gap-1.5 shrink-0"
                      >
                        <span>解签</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </SignatureCard>
              );
            })}
          </div>
        )}
      </section>

      {/* 灵签体系选择与选前简介弹窗 */}
      <OracleSystemSheet
        open={systemSheetOpen}
        selectedSystemId={systemId}
        currentTubeStyle={tubeStyle}
        onClose={() => setSystemSheetOpen(false)}
        onSelectSystem={handleSelectSystem}
      />
    </div>
  );
};
