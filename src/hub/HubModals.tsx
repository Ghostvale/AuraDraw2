import { useEffect, useRef } from 'react';
import {
  ArrowUpRight,
  Compass,
  Pause,
  Play,
  Radio,
  Settings,
  ShieldCheck,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { ISLANDS } from '../core/islands';
import { isLocalDevFallbackDefault } from '../core/randomSigned';

function useNativeModalDialog(open: boolean, onClose: () => void) {
  const ref = useRef<HTMLDialogElement | null>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;

    const handleClose = () => {
      dialog.returnValue = '';
      onClose();
    };
    dialog.addEventListener('close', handleClose);

    // Safari fallback for <dialog closedby="any"> light-dismiss
    let removeOutsideFallback: (() => void) | undefined;
    if (!('closedBy' in HTMLDialogElement.prototype)) {
      const outside = (e: PointerEvent) => {
        const r = dialog.getBoundingClientRect();
        return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      };
      let pressedOutside = false;
      const onDown = (e: PointerEvent) => {
        pressedOutside = outside(e);
      };
      const onUp = (e: PointerEvent) => {
        if (pressedOutside && outside(e) && dialog.open) dialog.close();
      };
      dialog.addEventListener('pointerdown', onDown);
      dialog.addEventListener('pointerup', onUp);
      removeOutsideFallback = () => {
        dialog.removeEventListener('pointerdown', onDown);
        dialog.removeEventListener('pointerup', onUp);
      };
    }

    return () => {
      dialog.removeEventListener('close', handleClose);
      removeOutsideFallback?.();
    };
  }, [onClose]);

  return ref;
}

interface IndexDialogProps {
  open: boolean;
  onClose: () => void;
}

export function IslandIndexDialog({ open, onClose }: IndexDialogProps) {
  const dialogRef = useNativeModalDialog(open, onClose);

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: 'any' } as Record<string, string>)}
      aria-labelledby="hub-index-title"
      className="hub-dialog"
    >
      <div className="hub-glass-strong flex max-h-[82svh] flex-col overflow-hidden rounded-3xl">
        <header className="flex items-center justify-between border-b border-current/10 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <Compass className="h-5 w-5 opacity-80" aria-hidden="true" />
            <div>
              <h1 id="hub-index-title" className="text-base font-semibold tracking-tight">
                群岛快捷索引
              </h1>
              <p className="text-xs opacity-70">每座浮空岛都是独立视觉风格的子世界</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭群岛索引"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-current/15 transition hover:bg-current/10"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </header>

        <nav aria-label="浮空岛列表" className="overflow-y-auto p-3 sm:p-4">
          <ul className="space-y-2.5">
            {ISLANDS.map((island) => (
              <li key={island.id}>
                <a
                  href={island.path}
                  className="group flex items-center gap-3.5 rounded-2xl border border-current/10 bg-current/[0.03] p-3 transition hover:border-current/25 hover:bg-current/[0.07]"
                >
                  <img
                    src={island.spriteUrl}
                    alt=""
                    width={56}
                    height={56}
                    loading="lazy"
                    className="h-14 w-14 shrink-0 object-contain"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold">{island.name}</span>
                      <span className="rounded-full border border-current/15 px-2 py-0.5 text-[11px] opacity-75">
                        {island.status === 'live' ? '已开放' : 'V3 建设中'}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs opacity-75">{island.tagline}</p>
                    <p className="mt-1 text-[11px] opacity-60">
                      {island.altitude} · {island.aesthetic}
                    </p>
                  </div>
                  <ArrowUpRight
                    className="h-4 w-4 shrink-0 opacity-50 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:opacity-100"
                    aria-hidden="true"
                  />
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </dialog>
  );
}

interface AtmosphericInfoDialogProps {
  open: boolean;
  onClose: () => void;
}

/** 独立「大气随机数与验签原理」说明弹窗（ADR-010：原理详述仅在主页呈现，与设置解耦） */
export function AtmosphericInfoDialog({ open, onClose }: AtmosphericInfoDialogProps) {
  const dialogRef = useNativeModalDialog(open, onClose);

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: 'any' } as Record<string, string>)}
      aria-labelledby="hub-atmosphere-info-title"
      className="hub-dialog"
    >
      <div className="hub-glass-strong flex max-h-[84svh] flex-col overflow-hidden rounded-3xl">
        <header className="flex items-center justify-between border-b border-current/10 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <Radio className="h-5 w-5 text-sky-500" aria-hidden="true" />
            <div>
              <h1 id="hub-atmosphere-info-title" className="text-base font-semibold tracking-tight">
                大气真随机数与数字签名
              </h1>
              <p className="text-xs opacity-70">为什么 AuraDraw 不使用普通伪随机算法</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭大气随机数说明"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-current/15 transition hover:bg-current/10"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </header>

        <div className="space-y-3.5 overflow-y-auto p-5 text-xs leading-6">
          <section className="rounded-2xl border border-current/10 bg-current/[0.04] p-4">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <Radio className="h-4 w-4 text-sky-500" aria-hidden="true" />
              <span>来自地球大气层的物理噪声</span>
            </div>
            <p className="mt-2 opacity-85">
              普通网页常依赖本地伪随机公式（PRNG）推算数字；AuraDraw 各座浮空岛的摇号、抽签与牌局，均通过本站同源安全代理实时请求{' '}
              <strong>RANDOM.ORG Signed API (Release 4)</strong>
              ，采集地球大气层雷电与电磁波动的真实物理噪声生成不可预测的真随机数。
            </p>
          </section>

          <section className="rounded-2xl border border-current/10 bg-current/[0.04] p-4">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <ShieldCheck className="h-4 w-4 text-emerald-500" aria-hidden="true" />
              <span>RSA-SHA512 公开可验签与三态透明</span>
            </div>
            <p className="mt-2 opacity-85">
              每次大气随机结果均附带官方签发的 <strong>RSA-SHA512 数字签名</strong>
              、时间戳与序列号，任何人都可前往 RANDOM.ORG 官方验签页面核对结果未经篡改。
            </p>
            <p className="mt-2 opacity-80">
              所有结果严格区分三种来源：<strong>大气随机（含签名）</strong>、用户同意降级后触发的{' '}
              <strong>系统熵降级（无伪造签名）</strong>，以及纯手动选号/3D 物理体感的{' '}
              <strong>自选（无签名）</strong>。
            </p>
          </section>
        </div>
      </div>
    </dialog>
  );
}

interface HubSettingsDialogProps {
  open: boolean;
  onClose: () => void;
  allowEntropyFallback: boolean;
  onToggleEntropyFallback: (next: boolean) => void;
  soundMuted: boolean;
  onToggleSoundMuted: (next: boolean) => void;
  motionPaused: boolean;
  onToggleMotionPaused: (next: boolean) => void;
}

/** 独立「全局设置」弹窗（专注容灾降级同意与全站交互偏好） */
export function HubSettingsDialog({
  open,
  onClose,
  allowEntropyFallback,
  onToggleEntropyFallback,
  soundMuted,
  onToggleSoundMuted,
  motionPaused,
  onToggleMotionPaused,
}: HubSettingsDialogProps) {
  const dialogRef = useNativeModalDialog(open, onClose);
  const localDevDefault = isLocalDevFallbackDefault();

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: 'any' } as Record<string, string>)}
      aria-labelledby="hub-settings-title"
      className="hub-dialog"
    >
      <div className="hub-glass-strong flex max-h-[84svh] flex-col overflow-hidden rounded-3xl">
        <header className="flex items-center justify-between border-b border-current/10 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <Settings className="h-5 w-5 opacity-80" aria-hidden="true" />
            <div>
              <h1 id="hub-settings-title" className="text-base font-semibold tracking-tight">
                全局设置
              </h1>
              <p className="text-xs opacity-70">跨所有浮空岛自动生效</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭全局设置"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-current/15 transition hover:bg-current/10"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </header>

        <div className="space-y-4 overflow-y-auto p-5 text-sm leading-relaxed">
          {/* 系统熵降级同意开关（ADR-010：明确非主动切换） */}
          <section className="rounded-2xl border border-current/10 bg-current/[0.04] p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <label htmlFor="toggle-entropy-fallback" className="block font-semibold">
                  允许在大气随机数不可用时，使用系统熵降级
                </label>
                <p className="mt-1 text-xs leading-5 opacity-75">
                  此项为<strong>容灾降级同意开关</strong>，并非主动切换随机源：线上始终优先请求大气随机数，仅在网络或上游故障时改用浏览器{' '}
                  <code>crypto.getRandomValues()</code> 兜底，且标明「系统熵降级」、绝不伪造签名。
                </p>
                {localDevDefault && (
                  <p className="mt-1.5 text-[11px] font-medium text-amber-600 dark:text-amber-300">
                    当前为本地开发测试模式，默认开启系统熵降级以便零密钥调试。
                  </p>
                )}
              </div>
              <button
                id="toggle-entropy-fallback"
                type="button"
                role="switch"
                aria-checked={allowEntropyFallback}
                onClick={() => onToggleEntropyFallback(!allowEntropyFallback)}
                className={`relative mt-0.5 h-7 w-12 shrink-0 rounded-full border transition ${
                  allowEntropyFallback
                    ? 'border-sky-500 bg-sky-500'
                    : 'border-current/25 bg-current/15'
                }`}
              >
                <span
                  className={`block h-5 w-5 rounded-full bg-white shadow transition-transform ${
                    allowEntropyFallback ? 'translate-x-5.5' : 'translate-x-0.5'
                  }`}
                />
              </button>
            </div>
          </section>

          {/* 音效与云海动效开关 */}
          <section className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => onToggleSoundMuted(!soundMuted)}
              className="flex items-center justify-between rounded-2xl border border-current/10 bg-current/[0.04] px-4 py-3 text-left transition hover:bg-current/[0.08]"
            >
              <span className="flex items-center gap-2 text-xs font-medium">
                {soundMuted ? (
                  <VolumeX className="h-4 w-4 opacity-70" aria-hidden="true" />
                ) : (
                  <Volume2 className="h-4 w-4 text-sky-500" aria-hidden="true" />
                )}
                交互合成音效
              </span>
              <span className="text-xs opacity-75">{soundMuted ? '已静音' : '已开启'}</span>
            </button>

            <button
              type="button"
              onClick={() => onToggleMotionPaused(!motionPaused)}
              className="flex items-center justify-between rounded-2xl border border-current/10 bg-current/[0.04] px-4 py-3 text-left transition hover:bg-current/[0.08]"
            >
              <span className="flex items-center gap-2 text-xs font-medium">
                {motionPaused ? (
                  <Play className="h-4 w-4 opacity-70" aria-hidden="true" />
                ) : (
                  <Pause className="h-4 w-4 text-sky-500" aria-hidden="true" />
                )}
                云海浮岛动效
              </span>
              <span className="text-xs opacity-75">{motionPaused ? '已暂停' : '运行中'}</span>
            </button>
          </section>
        </div>
      </div>
    </dialog>
  );
}
