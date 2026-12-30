import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { ArrowLeft, Dices } from 'lucide-react';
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

const island = ISLANDS_BY_ID.games;

function GamesIslandShell() {
  return (
    <div className="flex min-h-[100svh] flex-col items-center justify-center px-5 py-10">
      <div className="w-full max-w-lg rounded-3xl border-2 border-amber-400/30 bg-emerald-950/80 p-6 shadow-2xl backdrop-blur-lg sm:p-8">
        <a
          href="/"
          className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/30 bg-amber-400/10 px-3.5 py-1.5 text-xs font-medium text-amber-200 transition hover:bg-amber-400/20"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          返回云海群岛
        </a>

        <div className="mt-6 flex flex-col items-center text-center">
          <img
            src={island.spriteUrl}
            alt={island.name}
            className="h-44 w-44 object-contain drop-shadow-[0_18px_28px_rgba(0,0,0,0.45)]"
          />
          <span className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-amber-400/30 bg-amber-400/15 px-3 py-1 text-[11px] font-semibold text-amber-200">
            <Dices className="h-3.5 w-3.5" aria-hidden="true" />
            {island.altitude} · V3 独立岛屿建设中
          </span>
          <h1 className="mt-3 text-2xl font-bold tracking-tight text-amber-50">{island.name}</h1>
          <p className="mt-2 text-sm leading-relaxed text-emerald-100/80">
            {island.tagline}。本岛将打造暖木毛毡桌游馆氛围，融合大气随机数裁定与 3D 物理手摇玩法。
          </p>
        </div>
      </div>
    </div>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <GamesIslandShell />
  </StrictMode>
);
