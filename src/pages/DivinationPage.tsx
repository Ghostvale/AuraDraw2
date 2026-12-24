import React, { useState } from 'react';
import { ScrollText } from 'lucide-react';
import { parseDivinationLotHash } from '../utils/fortuneLots';
import { FortuneLotsView } from '../components/divination/FortuneLotsView';
import { LotInterpretView } from '../components/divination/LotInterpretView';
import { playClick } from '../utils/sound';

type DivinationTabId = 'lots';

const DIVINATION_TABS: {
  id: DivinationTabId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [{ id: 'lots', label: '掷签', icon: ScrollText }];

interface DivinationPageProps {
  hash: string;
  isActive: boolean;
}

export const DivinationPage: React.FC<DivinationPageProps> = ({ hash, isActive }) => {
  const [activeTab, setActiveTab] = useState<DivinationTabId>('lots');
  const lotRoute = parseDivinationLotHash(hash);

  const handleBackToLots = () => {
    window.location.hash = '#/divination';
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="space-y-4">
      {/* 独立解签视图（命中 #/divination/lots/<lotNo> 时展示，掷签页保持挂载保活） */}
      {lotRoute && (
        <LotInterpretView
          systemId={lotRoute.systemId}
          lotNo={lotRoute.lotNo}
          recordId={lotRoute.recordId}
          onBack={handleBackToLots}
        />
      )}

      <div className={lotRoute ? 'hidden' : 'space-y-4'}>
        {/* 三段式顶部子 Tab 胶囊条（预留多门类扩展位，当前仅掷签） */}
        <div className="skin-card">
          <div className="flex items-center gap-1.5 flex-nowrap overflow-x-auto overflow-y-hidden no-scrollbar touch-pan-x overscroll-x-contain overscroll-y-none p-2.5">
            {DIVINATION_TABS.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    playClick(720);
                    setActiveTab(tab.id);
                  }}
                  className={`min-w-[88px] py-2 px-4 text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer transition-all ${
                    active ? 'skin-btn-primary' : ''
                  }`}
                  style={
                    active
                      ? undefined
                      : {
                          color: 'var(--fg-secondary)',
                          border: 'var(--border-w) solid transparent',
                          borderRadius: 'var(--radius-control)',
                        }
                  }
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className={activeTab === 'lots' ? 'block' : 'hidden'}>
          <FortuneLotsView isActive={isActive && !lotRoute && activeTab === 'lots'} />
        </div>
      </div>
    </div>
  );
};
