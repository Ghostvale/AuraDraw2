import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { ArrowLeft, Sparkles } from 'lucide-react';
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

const island = ISLANDS_BY_ID.tarot;

function TarotIslandShell() {
  return (
    <div className="flex min-h-[100svh] flex-col items-center justify-center px-5 py-10">
      <div className="w-full max-w-lg rounded-3xl border border-amber-300/25 bg-[#151130]/85 p-6 shadow-2xl backdrop-blur-xl sm:p-8">
        <a
          href="/"
          className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/30 bg-amber-300/10 px-3.5 py-1.5 font-sans text-xs font-medium text-amber-200 transition hover:bg-amber-300/20"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          返回云海群岛
        </a>

        <div className="mt-6 flex flex-col items-center text-center">
          <img
            src={island.spriteUrl}
            alt={island.name}
            className="h-44 w-44 object-contain drop-shadow-[0_18px_28px_rgba(129,140,248,0.34)]"
          />
          <span className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-indigo-300/30 bg-indigo-400/15 px-3 py-1 font-sans text-[11px] font-medium text-indigo-200">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            {island.altitude} · V3 独立岛屿建设中
          </span>
          <h1 className="mt-3 text-2xl font-bold tracking-widest text-amber-100">{island.name}</h1>
          <p className="mt-2 font-sans text-sm leading-relaxed text-indigo-100/80">
            {island.tagline}。本岛将以午夜丝绒与烫金古典牌室风格承载 116 张公版高清原图，洗牌抽牌由大气随机数驱动。
          </p>
        </div>
      </div>
    </div>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <TarotIslandShell />
  </StrictMode>
);
