// 跨岛共享无头设置存储（通过 localStorage 在 MPA 各子路由间无缝同步）
import { isLocalDevFallbackDefault, setEntropyFallbackEnabled } from './randomSigned';
import { setSoundMuted } from './sound';

export type HubSkyMode = 'day' | 'night';

export const STORAGE_KEYS = {
  allowEntropyFallback: 'auradraw-allow-entropy-fallback',
  soundMuted: 'auradraw-muted',
  hubSkyMode: 'auradraw-hub-sky',
} as const;

function readStorage(key: string): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // 隐私模式或配额受限时静默忽略
  }
}

export function readAllowEntropyFallback(): boolean {
  const saved = readStorage(STORAGE_KEYS.allowEntropyFallback);
  if (saved === '1') return true;
  if (saved === '0') return false;
  return isLocalDevFallbackDefault();
}

export function writeAllowEntropyFallback(allowed: boolean): void {
  setEntropyFallbackEnabled(allowed);
  writeStorage(STORAGE_KEYS.allowEntropyFallback, allowed ? '1' : '0');
}

export function readSoundMuted(): boolean {
  return readStorage(STORAGE_KEYS.soundMuted) === '1';
}

export function writeSoundMuted(muted: boolean): void {
  setSoundMuted(muted);
  writeStorage(STORAGE_KEYS.soundMuted, muted ? '1' : '0');
}

export function readHubSkyMode(): HubSkyMode {
  const saved = readStorage(STORAGE_KEYS.hubSkyMode);
  if (saved === 'day' || saved === 'night') return saved;
  if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches) {
    return 'night';
  }
  return 'day';
}

export function writeHubSkyMode(mode: HubSkyMode): void {
  writeStorage(STORAGE_KEYS.hubSkyMode, mode);
}

/** 入口启动时同步持久化设置到无头随机内核与音效引擎 */
export function hydrateCoreSettings(): {
  allowEntropyFallback: boolean;
  soundMuted: boolean;
  hubSkyMode: HubSkyMode;
} {
  const allowEntropyFallback = readAllowEntropyFallback();
  const soundMuted = readSoundMuted();
  const hubSkyMode = readHubSkyMode();
  setEntropyFallbackEnabled(allowEntropyFallback);
  setSoundMuted(soundMuted);
  return { allowEntropyFallback, soundMuted, hubSkyMode };
}
