import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  FastForward,
  ScrollText,
  Smartphone,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  DEFAULT_FORTUNE_TUBE_STYLE,
  FORTUNE_TIER_META,
  FORTUNE_TUBE_STYLES,
  TOTAL_FORTUNE_LOTS,
  buildDivinationLotHash,
  getFortuneStick,
  type FortuneStick,
  type FortuneTubeStyleId,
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
  type SignedIntegersResponse,
} from '../../utils/randomSigned';
import { SignatureCard } from '../SignatureCard';
import { LotTubeArtwork, type LotTubePhase } from './LotTubeArtwork';
import {
  playBambooDrop,
  playBambooShake,
  playClick,
  playRevealChord,
} from '../../utils/sound';

export const LOT_STYLE_STORAGE_KEY = 'auradraw_lot_style';
export const LOT_RECORDS_STORAGE_KEY = 'auradraw_lot_records';
const MAX_STORED_RECORDS = 30;
const MIN_SHAKE_MS = 950;
const EJECT_DURATION_MS = 650;

export interface StoredLotRecord {
  id: string;
  seqNumber: number;
  lotNo: number;
  styleId: FortuneTubeStyleId;
  localTime: string;
  resp: SignedIntegersResponse;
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

export function readStoredLotRecords(): StoredLotRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.sessionStorage.getItem(LOT_RECORDS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is StoredLotRecord =>
        item &&
        typeof item === 'object' &&
        typeof item.id === 'string' &&
        typeof item.lotNo === 'number' &&
        typeof item.seqNumber === 'number' &&
        item.resp &&
        typeof item.resp.signature === 'string'
    );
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

interface PendingDraw {
  stick: FortuneStick;
  resp: SignedIntegersResponse;
  styleId: FortuneTubeStyleId;
}

interface FortuneLotsViewProps {
  isActive: boolean;
}

export const FortuneLotsView: React.FC<FortuneLotsViewProps> = ({ isActive }) => {
  const [tubeStyle, setTubeStyle] = useState<FortuneTubeStyleId>(readStoredStyle);
  const [records, setRecords] = useState<StoredLotRecord[]>(readStoredLotRecords);
  const [phase, setPhase] = useState<LotTubePhase>('idle');
  const [revealedStick, setRevealedStick] = useState<FortuneStick | null>(null);
  const [pendingReady, setPendingReady] = useState(false);
  const [cooldown, setCooldown] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // 体感摇签状态（方案 A：传感器仅驱动动效与触发阈值，签号 100% 来自 RANDOM.ORG）
  const [motionEnabled, setMotionEnabled] = useState(false);
  const [motionHint, setMotionHint] = useState<string | null>(null);
  const [tiltX, setTiltX] = useState(0);
  const [tiltY, setTiltY] = useState(0);
  const [energy, setEnergy] = useState(0);

  const seqRef = useRef<number>(
    records.reduce((max, r) => Math.max(max, r.seqNumber), 0) + 1
  );
  const runIdRef = useRef(0);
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
      clearAnimTimers();
      if (cooldownTimerRef.current !== null) {
        window.clearTimeout(cooldownTimerRef.current);
      }
    };
  }, [clearAnimTimers]);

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
      setRevealedStick(pending.stick);
      setPhase('revealed');
      drawingRef.current = false;
      playRevealChord();

      const seq = seqRef.current++;
      const newRecord: StoredLotRecord = {
        id: `${Date.now()}-${seq}`,
        seqNumber: seq,
        lotNo: pending.stick.id,
        styleId: pending.styleId,
        localTime: pending.resp.localTime || formatLocalTime(),
        resp: pending.resp,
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
      setRevealedStick(null);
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

      const styleSnapshot = tubeStyle;
      const startedAt = Date.now();

      try {
        const resp = await generateSignedInteger(1, TOTAL_FORTUNE_LOTS);
        if (runId !== runIdRef.current) return;

        const lotNo = resp.data[0];
        const stick = getFortuneStick(lotNo);
        if (!stick) {
          throw new Error(`返回的签号越界（${String(lotNo)}），预期范围为 1–${TOTAL_FORTUNE_LOTS}。`);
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

        pendingRef.current = { stick, resp, styleId: styleSnapshot };
        setRevealedStick(stick);
        setPendingReady(true);
        setPhase('ejecting');
        playBambooDrop();

        ejectTimerRef.current = window.setTimeout(() => {
          finalizeDraw(runId);
        }, EJECT_DURATION_MS);
      } catch (err) {
        if (runId !== runIdRef.current) return;
        clearAnimTimers();
        pendingRef.current = null;
        setPendingReady(false);
        setRevealedStick(null);
        setPhase('idle');
        drawingRef.current = false;
        detectorRef.current = createShakeDetectorState();
        setError(err instanceof Error ? err.message : String(err));
      }
    },
    [clearAnimTimers, cooldown, finalizeDraw, tubeStyle]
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
    if (!motionEnabled || !isActive) {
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
  }, [motionEnabled, isActive]);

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
    setRevealedStick(null);
    if (!drawingRef.current) {
      setPhase('idle');
    }
  };

  const handleOpenInterpret = (lotNo: number, recordId: string) => {
    playClick(760);
    window.location.hash = buildDivinationLotHash(lotNo, recordId);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const isBusy = phase === 'shaking' || phase === 'ejecting';
  const energyPct = Math.round(Math.min(1, Math.max(0, energy)) * 100);

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* 配置与签筒材质选择区 */}
      <section className="skin-card p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ScrollText className="w-4 h-4" style={{ color: 'var(--accent)' }} />
            <h2 className="font-display font-bold text-base sm:text-lg">签筒材质</h2>
          </div>
          <span className="text-xs font-mono-num px-2.5 py-0.5 skin-well" style={{ color: 'var(--fg-muted)' }}>
            共 {TOTAL_FORTUNE_LOTS} 签 · 大气噪声签发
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
      </section>

      {/* 摇签舞台区 */}
      <section className="skin-card p-5 sm:p-6 space-y-4">
        <LotTubeArtwork
          styleId={tubeStyle}
          phase={phase}
          tiltX={tiltX}
          tiltY={tiltY}
          energy={energy}
          revealedStick={revealedStick}
        />

        {/* 状态提示 */}
        <div className="text-center space-y-1 min-h-[2.4rem]">
          {phase === 'shaking' && (
            <p className="text-sm font-semibold" style={{ color: 'var(--accent)' }}>
              正在摇动签筒并向 RANDOM.ORG 请求真随机签号…
            </p>
          )}
          {phase === 'ejecting' && (
            <p className="text-sm font-semibold" style={{ color: 'var(--accent)' }}>
              签落已定，正在呈签…
            </p>
          )}
          {phase === 'revealed' && revealedStick && (
            <p className="text-sm font-semibold inline-flex flex-wrap items-center justify-center gap-1.5">
              <span>
                求得 <strong>第 {String(revealedStick.id).padStart(2, '0')} 签</strong>
              </span>
              <span
                className="lot-tier-seal px-2 py-0.5 text-xs font-bold"
                style={
                  {
                    '--lot-tier-color': FORTUNE_TIER_META[revealedStick.tier].accentColor,
                  } as React.CSSProperties
                }
              >
                {FORTUNE_TIER_META[revealedStick.tier].label}
              </span>
              <span>《{revealedStick.title}》</span>
            </p>
          )}
          {phase === 'idle' && (
            <p className="text-xs sm:text-sm" style={{ color: 'var(--fg-secondary)' }}>
              {motionEnabled && energyPct > 0
                ? `体感摇晃蓄力中：${energyPct}%`
                : '静心默念所问之事，点击「诚心摇签」或开启体感轻甩手机出签。'}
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

      {/* 结果与签历记录区 */}
      <section className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-2">
            <h3 className="font-display font-bold text-base">抽签记录</h3>
            <span className="text-xs font-mono-num px-2 py-0.5 skin-well" style={{ color: 'var(--fg-muted)' }}>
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
            尚未求签。摇出第一支签后，将在此展示签诗与 RANDOM.ORG RSA-SHA512 验签记录。
          </div>
        ) : (
          <div className="space-y-3">
            {records.map((record, idx) => {
              const stick = getFortuneStick(record.lotNo);
              if (!stick) return null;
              const tierMeta = FORTUNE_TIER_META[stick.tier];
              const lotLabel = `第 ${String(stick.id).padStart(2, '0')} 签`;

              return (
                <SignatureCard
                  key={record.id}
                  seqNumber={record.seqNumber}
                  badge={`${tierMeta.label} · ${stick.element}`}
                  title={`${lotLabel} · 《${stick.title}》`}
                  meta={record.resp}
                  highlight={idx === 0}
                  onDelete={() => handleDeleteRecord(record.id)}
                >
                  <div
                    className="lot-slip-paper p-3.5 sm:p-4 space-y-3"
                    style={{ ['--lot-tier-color' as string]: tierMeta.accentColor }}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          className="text-xs font-bold px-2 py-0.5 lot-tier-seal"
                          style={{ ['--lot-tier-color' as string]: tierMeta.accentColor }}
                        >
                          {tierMeta.label}
                        </span>
                        <span className="font-mono-num text-xs font-bold" style={{ color: 'var(--fg-muted)' }}>
                          {lotLabel}
                        </span>
                        <span className="font-display font-bold text-base sm:text-lg">
                          《{stick.title}》
                        </span>
                      </div>

                      <span className="text-[11px] font-semibold px-2 py-0.5 skin-well" style={{ color: 'var(--fg-secondary)' }}>
                        五行 · {stick.element}
                      </span>
                    </div>

                    {/* 四句签诗 */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 font-display text-sm sm:text-base tracking-wide leading-relaxed">
                      {stick.poem.map((line, lineIdx) => (
                        <p key={lineIdx} className="m-0">
                          {line}
                        </p>
                      ))}
                    </div>

                    {/* 关键词与解签入口 */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {stick.keywords.map((kw) => (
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
                        onClick={() => handleOpenInterpret(stick.id, record.id)}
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
    </div>
  );
};
