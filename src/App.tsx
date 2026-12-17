import React, { useEffect, useState } from 'react';
import { ThemeProvider } from './theme/ThemeContext';
import { NavBar, type RouteKey } from './components/NavBar';
import { SettingsSheet } from './components/SettingsSheet';
import { HomePage } from './pages/HomePage';
import { RandomPage } from './pages/RandomPage';
import { LotteryPage } from './pages/LotteryPage';
import { GamesPage } from './pages/GamesPage';

function parseHashRoute(hash: string): RouteKey {
  const clean = hash.replace(/^#\/?/, '').split('?')[0].toLowerCase();
  if (clean === 'random') return 'random';
  if (clean === 'lottery' || clean === 'game') return 'lottery';
  if (clean === 'games') return 'games';
  return 'home';
}

function routeToHash(route: RouteKey): string {
  switch (route) {
    case 'random':
      return '#/random';
    case 'lottery':
      return '#/lottery';
    case 'games':
      return '#/games';
    case 'home':
    default:
      return '#/';
  }
}

export const App: React.FC = () => {
  const [route, setRoute] = useState<RouteKey>(() => parseHashRoute(window.location.hash));
  const [settingsOpen, setSettingsOpen] = useState(false);

  useEffect(() => {
    const onHashChange = () => {
      setRoute(parseHashRoute(window.location.hash));
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigate = (next: RouteKey) => {
    const targetHash = routeToHash(next);
    if (window.location.hash !== targetHash) {
      window.location.hash = targetHash;
    }
    setRoute(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <ThemeProvider>
      <div className="min-h-dvh flex flex-col">
        <NavBar
          route={route}
          onNavigate={navigate}
          onOpenSettings={() => setSettingsOpen(true)}
        />

        <main className="flex-1 w-full max-w-5xl mx-auto px-3 sm:px-6 pt-4 sm:pt-6 mb-nav-safe md:pb-12">
          <div className={route === 'home' ? 'block' : 'hidden'}>
            <HomePage onNavigate={navigate} onOpenSettings={() => setSettingsOpen(true)} />
          </div>
          <div className={route === 'random' ? 'block' : 'hidden'}>
            <RandomPage />
          </div>
          <div className={route === 'lottery' ? 'block' : 'hidden'}>
            <LotteryPage />
          </div>
          <div className={route === 'games' ? 'block' : 'hidden'}>
            <GamesPage />
          </div>
        </main>

        <SettingsSheet open={settingsOpen} onClose={() => setSettingsOpen(false)} />
      </div>
    </ThemeProvider>
  );
};
