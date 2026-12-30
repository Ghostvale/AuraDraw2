import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { ArrowLeft, Gauge } from 'lucide-react';
import { ISLANDS_BY_ID } from '../../core/islands';
import { hydrateCoreSettings } from '../../core/settings';
import './styles.css';

declare global {
  interface Window {
    __auradrawMounted?: boolean;
  }
}

window.__auradrawMounted = true;
hydrateCoreSettings();

const island = ISLANDS_BY_ID.random;

function RandomIslandShell() {
  return (
    <div className="obs-grid flex min-h-[100svh] flex-col items-center justify-center px-5 py-10">
      <div className="w-full max-w-lg rounded-3xl border border-sky-400/25 bg-slate-950/75 p-6 shadow-2xl backdrop-blur-xl sm:p-8">
        <a
          href="/"
          className="inline-flex items-center gap-1.5 rounded-full border border-sky-300/25 bg-sky-500/10 px-3.5 py-1.5 text-xs font-medium text-sky-200 transition hover:bg-sky-500/20"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          返回云海群岛
        </a>

        <div className="mt-6 flex flex-col items-center text-center">
          <img
            src={island.spriteUrl}
            alt={island.name}
            className="h-44 w-44 object-contain drop-shadow-[0_18px_28px_rgba(56,189,248,0.28)]"
          />
          <span className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-sky-400/30 bg-sky-400/10 px-3 py-1 font-mono text-[11px] text-sky-300">
            <Gauge className="h-3.5 w-3.5" aria-hidden="true" />
            {island.altitude} · V3 独立岛屿建设中
          </span>
          <h1 className="mt-3 text-2xl font-bold tracking-tight text-white">{island.name}</h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-300">
            {island.tagline}。本岛将采用航空气象仪表盘视觉语言，专注大气随机数区间采样与验签核对。
          </p>
        </div>
      </div>
    </div>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RandomIslandShell />
  </StrictMode>
);
