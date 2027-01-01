import React, { createContext, useContext, useEffect, useState } from 'react';
import { getSkinDefinition, isValidSkin, type ColorMode, type SkinId } from './skins';
import { setSoundMuted } from '../utils/sound';
import {
  clampRequestTimeoutMs,
  DEFAULT_REQUEST_TIMEOUT_MS,
  isLocalDevFallbackDefault,
  setEntropyFallbackEnabled,
  setRequestTimeoutMs as syncRequestTimeoutMs,
} from '../utils/randomSigned';

interface ThemeContextValue {
  skin: SkinId;
  setSkin: (skin: SkinId) => void;
  mode: ColorMode;
  setMode: (mode: ColorMode) => void;
  toggleMode: () => void;
  soundEnabled: boolean;
  setSoundEnabled: (enabled: boolean) => void;
  /** 是否同意在大气随机数不可用时使用系统熵降级 */
  allowEntropyFallback: boolean;
  setAllowEntropyFallback: (allowed: boolean) => void;
  /** 大气随机数请求超时时间（毫秒，1000–60000，默认 5000） */
  requestTimeoutMs: number;
  setRequestTimeoutMs: (ms: number) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

const SKIN_KEY = 'auradraw-skin';
const MODE_KEY = 'auradraw-mode';
const SOUND_KEY = 'auradraw-sound';
const FALLBACK_KEY = 'auradraw-allow-entropy-fallback';
const TIMEOUT_KEY = 'auradraw-request-timeout-ms';

function readInitialSkin(): SkinId {
  try {
    const raw = localStorage.getItem(SKIN_KEY);
    if (isValidSkin(raw)) return raw;
  } catch {
    // ignore
  }
  return 'tactile';
}

function readInitialMode(): ColorMode {
  try {
    const raw = localStorage.getItem(MODE_KEY);
    if (raw === 'dark' || raw === 'light') return raw;
    if (window.matchMedia?.('(prefers-color-scheme: dark)').matches) return 'dark';
  } catch {
    // ignore
  }
  return 'light';
}

function readInitialSound(): boolean {
  try {
    const raw = localStorage.getItem(SOUND_KEY);
    if (raw === 'off') return false;
  } catch {
    // ignore
  }
  return true;
}

function readInitialEntropyFallback(): boolean {
  let allowed = isLocalDevFallbackDefault();
  try {
    const raw = localStorage.getItem(FALLBACK_KEY);
    if (raw === 'on') allowed = true;
    else if (raw === 'off') allowed = false;
  } catch {
    // ignore
  }
  setEntropyFallbackEnabled(allowed);
  return allowed;
}

function readInitialRequestTimeout(): number {
  let ms = DEFAULT_REQUEST_TIMEOUT_MS;
  try {
    const raw = localStorage.getItem(TIMEOUT_KEY);
    if (raw !== null && raw.trim() !== '') {
      const parsed = Number(raw);
      if (Number.isFinite(parsed)) {
        ms = clampRequestTimeoutMs(parsed);
      }
    }
  } catch {
    // ignore
  }
  syncRequestTimeoutMs(ms);
  return ms;
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [skin, setSkinState] = useState<SkinId>(readInitialSkin);
  const [mode, setModeState] = useState<ColorMode>(readInitialMode);
  const [soundEnabled, setSoundState] = useState<boolean>(readInitialSound);
  const [allowEntropyFallback, setAllowEntropyFallbackState] = useState<boolean>(
    readInitialEntropyFallback
  );
  const [requestTimeoutMs, setRequestTimeoutMsState] = useState<number>(
    readInitialRequestTimeout
  );

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-skin', skin);
    root.setAttribute('data-mode', mode);
    const def = getSkinDefinition(skin);
    const bg = def.themeColors[mode];
    root.style.backgroundColor = bg;
    const meta = document.getElementById('meta-theme-color');
    if (meta) {
      meta.setAttribute('content', bg);
    }
    try {
      localStorage.setItem(SKIN_KEY, skin);
      localStorage.setItem(MODE_KEY, mode);
    } catch {
      // ignore
    }
  }, [skin, mode]);

  useEffect(() => {
    setSoundMuted(!soundEnabled);
    try {
      localStorage.setItem(SOUND_KEY, soundEnabled ? 'on' : 'off');
    } catch {
      // ignore
    }
  }, [soundEnabled]);

  useEffect(() => {
    setEntropyFallbackEnabled(allowEntropyFallback);
    try {
      localStorage.setItem(FALLBACK_KEY, allowEntropyFallback ? 'on' : 'off');
    } catch {
      // ignore
    }
  }, [allowEntropyFallback]);

  useEffect(() => {
    syncRequestTimeoutMs(requestTimeoutMs);
    try {
      localStorage.setItem(TIMEOUT_KEY, String(requestTimeoutMs));
    } catch {
      // ignore
    }
  }, [requestTimeoutMs]);

  const setRequestTimeoutMs = (ms: number) => {
    const clamped = clampRequestTimeoutMs(ms);
    syncRequestTimeoutMs(clamped);
    setRequestTimeoutMsState(clamped);
  };

  const value: ThemeContextValue = {
    skin,
    setSkin: setSkinState,
    mode,
    setMode: setModeState,
    toggleMode: () => setModeState((prev) => (prev === 'light' ? 'dark' : 'light')),
    soundEnabled,
    setSoundEnabled: setSoundState,
    allowEntropyFallback,
    setAllowEntropyFallback: setAllowEntropyFallbackState,
    requestTimeoutMs,
    setRequestTimeoutMs,
  };

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside ThemeProvider');
  return ctx;
}
