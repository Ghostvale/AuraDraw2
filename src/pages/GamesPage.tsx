import React, { useState } from 'react';
import { CircleDot, Coins, Dices, Fingerprint, Layers } from 'lucide-react';
import { DiceGame } from '../components/games/DiceGame';
import { CoinGame } from '../components/games/CoinGame';
import { WheelGame } from '../components/games/WheelGame';
import { CardDrawGame } from '../components/games/CardDrawGame';
import { FingerGame } from '../components/games/FingerGame';
import { playClick } from '../utils/sound';

type GameTabId = 'dice' | 'coin' | 'wheel' | 'cards' | 'finger';

const GAME_TABS: { id: GameTabId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'dice', label: '骰子', icon: Dices },
  { id: 'coin', label: '硬币', icon: Coins },
  { id: 'wheel', label: '转盘', icon: CircleDot },
  { id: 'cards', label: '抽卡', icon: Layers },
  { id: 'finger', label: '手指', icon: Fingerprint },
];

export const GamesPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<GameTabId>('dice');

  return (
    <div className="space-y-4">
      {/* Single-Row Horizontal Scrollable Game Capsule Track (never wraps on mobile) */}
      <div className="skin-card">
        <div className="flex items-center gap-1.5 flex-nowrap overflow-x-auto overflow-y-hidden no-scrollbar touch-pan-x overscroll-x-contain overscroll-y-none p-2.5">
          {GAME_TABS.map((tab) => {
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
                className={`flex-1 min-w-[74px] py-2 px-3 text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer transition-all ${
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

      {/* Keep each game mounted so independent histories & options persist across tab switches */}
      <div className={activeTab === 'dice' ? 'block' : 'hidden'}>
        <DiceGame />
      </div>
      <div className={activeTab === 'coin' ? 'block' : 'hidden'}>
        <CoinGame />
      </div>
      <div className={activeTab === 'wheel' ? 'block' : 'hidden'}>
        <WheelGame />
      </div>
      <div className={activeTab === 'cards' ? 'block' : 'hidden'}>
        <CardDrawGame />
      </div>
      <div className={activeTab === 'finger' ? 'block' : 'hidden'}>
        <FingerGame />
      </div>
    </div>
  );
};
