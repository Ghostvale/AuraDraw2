import React, { createContext, useContext, useEffect, useState } from 'react';
import { getSkinDefinition, isValidSkin, type ColorMode, type SkinId } from './skins';
import { setSoundMuted } from '../utils/sound';
import {
  isLocalDevFallbackDefault,
  setEntropyFallbackEnabled,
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
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

const SKIN_KEY = 'auradraw-skin';
const MODE_KEY = 'auradraw-mode';
const SOUND_KEY = 'auradraw-sound';
const FALLBACK_KEY = 'auradraw-allow-entropy-fallback';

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

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [skin, setSkinState] = useState<SkinId>(readInitialSkin);
  const [mode, setModeState] = useState<ColorMode>(readInitialMode);
  const [soundEnabled, setSoundState] = useState<boolean>(readInitialSound);
  const [allowEntropyFallback, setAllowEntropyFallbackState] = useState<boolean>(
    readInitialEntropyFallback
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
  };

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside ThemeProvider');
  return ctx;
}
