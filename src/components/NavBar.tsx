import React from 'react';
import { Dices, Hash, Home, Moon, ScrollText, Settings2, Sun, Ticket, Volume2, VolumeX } from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { useTheme } from '../theme/ThemeContext';
import { getSkinDefinition } from '../theme/skins';
import { playClick } from '../utils/sound';

export type RouteKey = 'home' | 'random' | 'lottery' | 'games' | 'divination';

interface NavBarProps {
  route: RouteKey;
  onNavigate: (route: RouteKey) => void;
  onOpenSettings: () => void;
}

const NAV_ITEMS: { key: RouteKey; label: string; shortLabel: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { key: 'home', label: '首页', shortLabel: '首页', icon: Home },
  { key: 'random', label: '真随机数', shortLabel: '随机数', icon: Hash },
  { key: 'lottery', label: '体彩中心', shortLabel: '彩票', icon: Ticket },
  { key: 'games', label: '趣味游戏', shortLabel: '游戏', icon: Dices },
  { key: 'divination', label: '占卜问签', shortLabel: '占卜', icon: ScrollText },
];

export const NavBar: React.FC<NavBarProps> = ({ route, onNavigate, onOpenSettings }) => {
  const { skin, mode, toggleMode, soundEnabled, setSoundEnabled } = useTheme();
  const skinDef = getSkinDefinition(skin);

  const handleNav = (target: RouteKey) => {
    playClick(720);
    onNavigate(target);
  };

  return (
    <>
      {/* Top Header Bar (Desktop full nav + Mobile compact status bar) */}
      <header className="sticky top-0 z-30 w-full pt-safe px-3 sm:px-6">
        <div className="max-w-5xl mx-auto mt-2">
          <div
            className="skin-floating px-3.5 py-2.5 flex items-center justify-between gap-3"
            style={{ borderRadius: 'var(--radius-card)' }}
          >
            {/* Brand */}
            <button
              type="button"
              onClick={() => handleNav('home')}
              className="flex items-center gap-2.5 text-left cursor-pointer group min-w-0"
            >
              <BrandLogo size={34} className="shrink-0 transition-transform group-hover:scale-105" />
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="font-display font-bold text-base tracking-tight truncate">
                    AuraDraw
                  </span>
                  <span className="text-[11px] font-mono-num px-1.5 py-0.5 skin-badge font-semibold">
                    2.0
                  </span>
                </div>
                <p className="text-[11px] truncate" style={{ color: 'var(--fg-muted)' }}>
                  大气噪声真随机终端
                </p>
              </div>
            </button>

            {/* Desktop Center Navigation */}
            <nav className="hidden md:flex items-center gap-1.5 p-1 skin-well" aria-label="主导航">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = route === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => handleNav(item.key)}
                    className={`md:px-2.5 lg:px-3.5 py-1.5 text-sm font-semibold flex items-center gap-1.5 whitespace-nowrap transition-all cursor-pointer ${
                      active ? 'skin-btn-primary' : 'hover:opacity-80'
                    }`}
                    style={
                      active
                        ? undefined
                        : {
                            color: 'var(--fg-secondary)',
                            borderRadius: 'var(--radius-control)',
                          }
                    }
                  >
                    <Icon className="w-4 h-4" />
                    <span className="lg:hidden">{item.shortLabel}</span>
                    <span className="hidden lg:inline">{item.label}</span>
                  </button>
                );
              })}
            </nav>

            {/* Right Controls: Quick Sound + Light/Dark + Settings Skin Drawer */}
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  const next = !soundEnabled;
                  setSoundEnabled(next);
                  if (next) setTimeout(() => playClick(840), 10);
                }}
                className="skin-btn-ghost w-9 h-9 flex items-center justify-center"
                title={soundEnabled ? '音效已开启（点击静音）' : '音效已静音（点击开启）'}
                aria-label="切换音效"
              >
                {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4 opacity-60" />}
              </button>

              <button
                type="button"
                onClick={() => {
                  playClick(640);
                  toggleMode();
                }}
                className="skin-btn-ghost w-9 h-9 flex items-center justify-center"
                title={mode === 'light' ? '切换至暗夜模式' : '切换至浅色模式'}
                aria-label="切换明暗模式"
              >
                {mode === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
              </button>

              <button
                type="button"
                onClick={() => {
                  playClick(760);
                  onOpenSettings();
                }}
                className="skin-btn-ghost h-9 px-2.5 sm:px-3 flex items-center gap-1.5 text-xs sm:text-sm"
                title="主题风格与系统设置"
              >
                <Settings2 className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                <span className="hidden sm:inline md:hidden lg:inline font-semibold">{skinDef.name}</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Mobile Floating Bottom Ergonomic Navigation */}
      <nav
        className="md:hidden fixed bottom-0 inset-x-0 z-30 px-3 pb-safe pointer-events-none"
        aria-label="移动端底部导航"
      >
        <div
          className="skin-floating max-w-md mx-auto p-1.5 grid grid-cols-5 gap-1 pointer-events-auto"
          style={{ borderRadius: 'var(--radius-card)' }}
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = route === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => handleNav(item.key)}
                className={`py-2 px-1 flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-all cursor-pointer ${
                  active ? 'skin-btn-primary' : ''
                }`}
                style={
                  active
                    ? undefined
                    : {
                        color: 'var(--fg-muted)',
                        borderRadius: 'var(--radius-control)',
                      }
                }
              >
                <Icon className="w-4 h-4" />
                <span>{item.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
};
