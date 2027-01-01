import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CheckCircle2, Hand, Plus, RotateCcw, X } from 'lucide-react';
import {
  LOTTO_APPEND_PRICE_YUAN,
  LOTTO_BASE_PRICE_YUAN,
  LOTTO_MAX_BACK,
  LOTTO_MAX_FRONT,
  LOTTO_MIN_BACK,
  LOTTO_MIN_FRONT,
  calculateLottoBetCount,
  formatTicketNumber,
  isLottoCompound,
  lotteryKindLabel,
  validateCustomLotto,
  validateCustomQixing,
  type LotteryKind,
} from '../utils/randomSigned';
import { playClick, playRevealChord } from '../utils/sound';

export interface ManualLotteryPayload {
  kind: LotteryKind;
  front: number[];
  back: number[];
  betCount?: number;
  append?: boolean;
  packageTag?: string;
}

interface ManualLotteryModalProps {
  open: boolean;
  defaultKind: LotteryKind;
  lockedKind?: LotteryKind;
  title?: string;
  submitLabel?: string;
  defaultAppend?: boolean;
  packageTag?: string;
  onAdd: (entry: ManualLotteryPayload) => void;
  onClose: () => void;
}

export const ManualLotteryModal: React.FC<ManualLotteryModalProps> = ({
  open,
  defaultKind,
  lockedKind,
  title,
  submitLabel,
  defaultAppend = false,
  packageTag,
  onAdd,
  onClose,
}) => {
  const [manualKind, setManualKind] = useState<LotteryKind>(lockedKind ?? defaultKind);
  const [lottoFront, setLottoFront] = useState<number[]>([]);
  const [lottoBack, setLottoBack] = useState<number[]>([]);
  const [append, setAppend] = useState<boolean>(defaultAppend);
  const [qixingDigits, setQixingDigits] = useState<number[]>([0, 0, 0, 0, 0, 0]);
  const [qixingBack, setQixingBack] = useState<number>(0);
  const [formError, setFormError] = useState<string | null>(null);
  const [addedCount, setAddedCount] = useState(0);
  const [addedBets, setAddedBets] = useState(0);
  const [lastAddedText, setLastAddedText] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setManualKind(lockedKind ?? defaultKind);
    setLottoFront([]);
    setLottoBack([]);
    setAppend(defaultAppend);
    setQixingDigits([0, 0, 0, 0, 0, 0]);
    setQixingBack(0);
    setFormError(null);
    setAddedCount(0);
    setAddedBets(0);
    setLastAddedText(null);
  }, [open, defaultKind, lockedKind, defaultAppend]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const handleToggleLottoFront = (n: number) => {
    playClick(720);
    setFormError(null);
    setLottoFront((prev) => {
      if (prev.includes(n)) return prev.filter((x) => x !== n);
      if (prev.length >= LOTTO_MAX_FRONT) return prev;
      return [...prev, n];
    });
  };

  const handleToggleLottoBack = (n: number) => {
    playClick(760);
    setFormError(null);
    setLottoBack((prev) => {
      if (prev.includes(n)) return prev.filter((x) => x !== n);
      if (prev.length >= LOTTO_MAX_BACK) return prev;
      return [...prev, n];
    });
  };

  const handleResetSelection = () => {
    playClick(600);
    setFormError(null);
    if (manualKind === 'lotto') {
      setLottoFront([]);
      setLottoBack([]);
    } else {
      setQixingDigits([0, 0, 0, 0, 0, 0]);
      setQixingBack(0);
    }
  };

  const lottoReady =
    lottoFront.length >= LOTTO_MIN_FRONT && lottoBack.length >= LOTTO_MIN_BACK;
  const liveLottoBetCount = lottoReady
    ? calculateLottoBetCount(lottoFront.length, lottoBack.length)
    : 0;
  const liveLottoCompound = lottoReady && isLottoCompound(lottoFront.length, lottoBack.length);
  const unitPrice = append ? LOTTO_APPEND_PRICE_YUAN : LOTTO_BASE_PRICE_YUAN;

  const handleSubmit = () => {
    setFormError(null);
    try {
      if (manualKind === 'lotto') {
        const valid = validateCustomLotto(lottoFront, lottoBack, true);
        const betCount = calculateLottoBetCount(valid.front.length, valid.back.length);
        const compound = isLottoCompound(valid.front.length, valid.back.length);
        playRevealChord();
        onAdd({
          kind: 'lotto',
          front: valid.front,
          back: valid.back,
          betCount,
          ...(append ? { append: true } : {}),
          ...(packageTag ? { packageTag } : {}),
        });
        setAddedCount((c) => c + 1);
        setAddedBets((b) => b + betCount);
        const specTag = compound
          ? `复式 ${valid.front.length}+${valid.back.length}·${betCount}注`
          : '单式 1注';
        const appendTag = append ? '·追加' : '';
        setLastAddedText(
          `${specTag}${appendTag} · ${valid.front.map((n) => formatTicketNumber(n, 'lotto')).join(' ')} + ${valid.back.map((n) => formatTicketNumber(n, 'lotto')).join(' ')}`
        );
        setLottoFront([]);
        setLottoBack([]);
      } else {
        const valid = validateCustomQixing(qixingDigits, [qixingBack]);
        playRevealChord();
        onAdd({ kind: 'qixing', front: valid.front, back: valid.back, betCount: 1 });
        setAddedCount((c) => c + 1);
        setAddedBets((b) => b + 1);
        setLastAddedText(
          `${lotteryKindLabel('qixing')} ${valid.front.join(' ')} + ${valid.back[0]}`
        );
      }
    } catch (err) {
      setFormError(err instanceof Error ? err.message : String(err));
    }
  };

  const hasLottoSelection = lottoFront.length > 0 || lottoBack.length > 0;
  const resolvedTitle = title ?? '添加自选号码';
  const resolvedSubmitLabel =
    submitLabel ?? (packageTag ? '加入套票草稿' : '加入记录（标记自选）');

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/65 backdrop-blur-xs"
            onClick={onClose}
          />

          <motion.div
            initial={{ opacity: 0, y: 40, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 30, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 400, damping: 32 }}
            className="relative z-10 w-full sm:max-w-xl skin-card p-4 sm:p-6 pb-safe max-h-[92dvh] overflow-y-auto rounded-b-none sm:rounded-b-[var(--radius-card)]"
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-2 mb-4">
              <div className="flex items-center gap-2 min-w-0 flex-wrap">
                <Hand className="w-5 h-5 shrink-0" style={{ color: 'var(--warning)' }} />
                <h2 className="font-display font-bold text-lg">{resolvedTitle}</h2>
                <span className="skin-badge-manual text-[11px] font-bold px-2 py-0.5 shrink-0">
                  无需签名
                </span>
                {packageTag && (
                  <span className="skin-badge text-[11px] font-bold px-2 py-0.5 shrink-0">
                    {packageTag}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  playClick(580);
                  onClose();
                }}
                className="skin-btn-ghost w-8 h-8 flex items-center justify-center shrink-0"
                aria-label="关闭自选选号盘"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-4">
              {/* Kind Switcher + Reset */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                {lockedKind ? (
                  <span className="skin-well px-3 py-1 text-xs font-bold">
                    {lotteryKindLabel(lockedKind)} · 支持单式/复式
                  </span>
                ) : (
                  <div className="flex gap-1.5 p-1 skin-well">
                    {(['lotto', 'qixing'] as LotteryKind[]).map((k) => (
                      <button
                        key={k}
                        type="button"
                        onClick={() => {
                          playClick(680);
                          setManualKind(k);
                          setFormError(null);
                        }}
                        className={`px-3 py-1 text-xs font-bold cursor-pointer ${
                          manualKind === k ? 'skin-btn-primary' : ''
                        }`}
                        style={manualKind === k ? undefined : { color: 'var(--fg-secondary)' }}
                      >
                        {lotteryKindLabel(k)}
                      </button>
                    ))}
                  </div>
                )}

                {(manualKind === 'qixing' || hasLottoSelection) && (
                  <button
                    type="button"
                    onClick={handleResetSelection}
                    className="skin-btn-ghost px-2.5 py-1 text-xs inline-flex items-center gap-1"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>重置已选</span>
                  </button>
                )}
              </div>

              {/* Interactive Ball Picker */}
              {manualKind === 'lotto' ? (
                <div className="space-y-3.5">
                  <div>
                    <div className="text-xs font-semibold mb-1.5 flex items-center justify-between gap-2">
                      <span>
                        前区：点选 {LOTTO_MIN_FRONT}–{LOTTO_MAX_FRONT} 个 (1–35)
                      </span>
                      <span
                        className="font-mono-num shrink-0"
                        style={{
                          color:
                            lottoFront.length >= LOTTO_MIN_FRONT
                              ? 'var(--accent)'
                              : 'var(--fg-muted)',
                        }}
                      >
                        已选 {lottoFront.length}/{LOTTO_MAX_FRONT}
                      </span>
                    </div>
                    <div className="grid grid-cols-7 sm:grid-cols-9 gap-1.5">
                      {Array.from({ length: 35 }, (_, i) => i + 1).map((n) => {
                        const active = lottoFront.includes(n);
                        const capped = !active && lottoFront.length >= LOTTO_MAX_FRONT;
                        return (
                          <button
                            key={n}
                            type="button"
                            disabled={capped}
                            onClick={() => handleToggleLottoFront(n)}
                            className={`h-8 text-xs font-mono-num font-bold cursor-pointer transition-all disabled:opacity-35 disabled:cursor-not-allowed ${
                              active ? 'lotto-ball-front scale-105' : 'skin-well opacity-80 hover:opacity-100'
                            }`}
                          >
                            {n}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <div className="text-xs font-semibold mb-1.5 flex items-center justify-between gap-2">
                      <span>
                        后区：点选 {LOTTO_MIN_BACK}–{LOTTO_MAX_BACK} 个 (1–12)
                      </span>
                      <span
                        className="font-mono-num shrink-0"
                        style={{
                          color:
                            lottoBack.length >= LOTTO_MIN_BACK
                              ? 'var(--accent-secondary)'
                              : 'var(--fg-muted)',
                        }}
                      >
                        已选 {lottoBack.length}/{LOTTO_MAX_BACK}
                      </span>
                    </div>
                    <div className="grid grid-cols-6 sm:grid-cols-12 gap-1.5">
                      {Array.from({ length: 12 }, (_, i) => i + 1).map((n) => {
                        const active = lottoBack.includes(n);
                        const capped = !active && lottoBack.length >= LOTTO_MAX_BACK;
                        return (
                          <button
                            key={n}
                            type="button"
                            disabled={capped}
                            onClick={() => handleToggleLottoBack(n)}
                            className={`h-8 text-xs font-mono-num font-bold cursor-pointer transition-all disabled:opacity-35 disabled:cursor-not-allowed ${
                              active ? 'lotto-ball-back scale-105' : 'skin-well opacity-80 hover:opacity-100'
                            }`}
                          >
                            {n}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Live Bet Summary + Append Toggle */}
                  <div className="skin-well px-3 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="font-mono-num font-semibold" style={{ color: lottoReady ? 'var(--fg-primary)' : 'var(--fg-muted)' }}>
                      {lottoReady ? (
                        <span>
                          {liveLottoCompound
                            ? `复式 ${lottoFront.length}+${lottoBack.length}`
                            : '单式 5+2'}{' '}
                          · <strong>{liveLottoBetCount}</strong> 注 · 参考{' '}
                          <strong style={{ color: 'var(--accent)' }}>
                            ¥{liveLottoBetCount * unitPrice}
                          </strong>
                        </span>
                      ) : (
                        <span>
                          请至少选择 {LOTTO_MIN_FRONT} 个前区 + {LOTTO_MIN_BACK} 个后区（支持复式）
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        playClick(700);
                        setAppend((v) => !v);
                      }}
                      className={`px-2.5 py-1 text-[11px] font-bold cursor-pointer transition ${
                        append ? 'skin-btn-primary' : 'skin-btn-ghost'
                      }`}
                      aria-pressed={append}
                    >
                      {append ? '✓ 追加投注 (+1元/注)' : '追加投注 (+1元/注)'}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="text-xs font-semibold flex items-center justify-between gap-2">
                    <span>前区 6 位（每位 0–9，按位点选）：</span>
                    <span className="font-mono-num" style={{ color: 'var(--accent)' }}>
                      {qixingDigits.join(' ')} + {qixingBack}
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    {qixingDigits.map((val, pos) => (
                      <div key={pos} className="flex items-center gap-1.5">
                        <span className="text-[11px] font-mono-num w-10 shrink-0" style={{ color: 'var(--fg-muted)' }}>
                          第{pos + 1}位
                        </span>
                        <div className="grid grid-cols-10 gap-1 flex-1">
                          {Array.from({ length: 10 }, (_, d) => d).map((d) => (
                            <button
                              key={d}
                              type="button"
                              onClick={() => {
                                playClick(720);
                                setFormError(null);
                                setQixingDigits((prev) => prev.map((v, idx) => (idx === pos ? d : v)));
                              }}
                              className={`h-7 text-xs font-mono-num font-bold cursor-pointer ${
                                val === d ? 'lotto-ball-front' : 'skin-well opacity-80'
                              }`}
                            >
                              {d}
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>

                  <div>
                    <div className="text-xs font-semibold mb-1.5">后区特别号 (0–14)：</div>
                    <div className="grid grid-cols-8 sm:grid-cols-15 gap-1">
                      {Array.from({ length: 15 }, (_, d) => d).map((d) => (
                        <button
                          key={d}
                          type="button"
                          onClick={() => {
                            playClick(760);
                            setFormError(null);
                            setQixingBack(d);
                          }}
                          className={`h-7 text-xs font-mono-num font-bold cursor-pointer ${
                            qixingBack === d ? 'lotto-ball-back' : 'skin-well opacity-80'
                          }`}
                        >
                          {d}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {formError && (
                <div className="w-full min-w-0 max-w-full break-words [overflow-wrap:anywhere] text-xs font-semibold" style={{ color: 'var(--danger)' }}>
                  {formError}
                </div>
              )}

              {addedCount > 0 && lastAddedText && (
                <div
                  className="skin-well px-3 py-2 text-xs flex items-start gap-2"
                  style={{ color: 'var(--success)' }}
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  <span className="min-w-0 break-words [overflow-wrap:anywhere]">
                    已加入{packageTag ? '套票' : '记录'}（本次 +{addedCount} 条
                    {addedBets > addedCount ? ` / ${addedBets} 注` : ''}）：
                    <strong className="font-mono-num">{lastAddedText}</strong>
                  </span>
                </div>
              )}

              {/* Footer Actions */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={handleSubmit}
                  className="sm:col-span-8 skin-btn-primary py-2.5 px-4 text-sm flex items-center justify-center gap-1.5"
                >
                  <Plus className="w-4 h-4" />
                  <span>{resolvedSubmitLabel}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playClick(640);
                    onClose();
                  }}
                  className="sm:col-span-4 skin-btn-ghost py-2.5 px-4 text-sm font-bold"
                >
                  {addedCount > 0 ? '完成返回' : '取消'}
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
