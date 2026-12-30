import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { ArrowLeft, ScrollText } from 'lucide-react';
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

const island = ISLANDS_BY_ID.oracle;

function OracleIslandShell() {
  return (
    <div className="flex min-h-[100svh] flex-col items-center justify-center px-5 py-10">
      <div className="w-full max-w-lg rounded-3xl border border-red-900/20 bg-[#fcf8f0] p-6 shadow-xl sm:p-8">
        <a
          href="/"
          className="inline-flex items-center gap-1.5 rounded-full border border-red-900/20 bg-red-900/5 px-3.5 py-1.5 font-sans text-xs font-medium text-red-900 transition hover:bg-red-900/10"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          返回云海群岛
        </a>

        <div className="mt-6 flex flex-col items-center text-center">
          <img
            src={island.spriteUrl}
            alt={island.name}
            className="h-44 w-44 object-contain drop-shadow-[0_18px_24px_rgba(127,29,29,0.2)]"
          />
          <span className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-red-800/25 bg-red-800/10 px-3 py-1 font-sans text-[11px] font-medium text-red-900">
            <ScrollText className="h-3.5 w-3.5" aria-hidden="true" />
            {island.altitude} · V3 独立岛屿建设中
          </span>
          <h1 className="mt-3 text-2xl font-bold tracking-widest text-stone-900">{island.name}</h1>
          <p className="mt-2 font-sans text-sm leading-relaxed text-stone-700">
            {island.tagline}。本岛将以宣纸朱印与古寺漆案风格重建 7 大灵签与 3D 掷筊，抽签由大气随机数驱动。
          </p>
        </div>
      </div>
    </div>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <OracleIslandShell />
  </StrictMode>
);
