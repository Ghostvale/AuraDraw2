import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { ArrowLeft, Ticket } from 'lucide-react';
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

const island = ISLANDS_BY_ID.lottery;

function LotteryIslandShell() {
  return (
    <div className="flex min-h-[100svh] flex-col items-center justify-center px-5 py-10">
      <div className="w-full max-w-lg rounded-3xl border-2 border-dashed border-rose-800/25 bg-[#fffdf8] p-6 shadow-xl sm:p-8">
        <a
          href="/"
          className="inline-flex items-center gap-1.5 rounded-full border border-rose-900/15 bg-rose-50 px-3.5 py-1.5 text-xs font-medium text-rose-900 transition hover:bg-rose-100"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          返回云海群岛
        </a>

        <div className="mt-6 flex flex-col items-center text-center">
          <img
            src={island.spriteUrl}
            alt={island.name}
            className="h-44 w-44 object-contain drop-shadow-[0_18px_22px_rgba(120,53,15,0.2)]"
          />
          <span className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-rose-100 px-3 py-1 text-[11px] font-semibold text-rose-800">
            <Ticket className="h-3.5 w-3.5" aria-hidden="true" />
            {island.altitude} · V3 独立岛屿建设中
          </span>
          <h1 className="mt-3 text-2xl font-bold tracking-tight text-stone-900">{island.name}</h1>
          <p className="mt-2 text-sm leading-relaxed text-stone-600">
            {island.tagline}。本岛将采用复古棉纸与热敏票据亭风格，呈现大乐透与七星彩的大气随机选号、自选与出票体验。
          </p>
        </div>
      </div>
    </div>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <LotteryIslandShell />
  </StrictMode>
);
