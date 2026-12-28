import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence } from 'motion/react';
import { Moon, ScrollText } from 'lucide-react';
import { parseDivinationLotHash } from '../utils/fortuneLots';
import { FortuneLotsView } from '../components/divination/FortuneLotsView';
import { JiaobeiView } from '../components/divination/JiaobeiView';
import { LotInterpretView } from '../components/divination/LotInterpretView';
import { playClick } from '../utils/sound';

type DivinationTabId = 'lots' | 'jiaobei';

const DIVINATION_TABS: {
  id: DivinationTabId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'lots', label: '掷签', icon: ScrollText },
  { id: 'jiaobei', label: '掷筊', icon: Moon },
];

function parseDivinationSubTab(hash: string): DivinationTabId | null {
  const clean = hash.replace(/^#\/?/, '').split('?')[0].toLowerCase();
  if (clean === 'divination/jiaobei' || clean.startsWith('divination/jiaobei/')) {
    return 'jiaobei';
  }
  if (clean === 'divination') {
    return 'lots';
  }
  return null;
}

interface DivinationPageProps {
  hash: string;
  isActive: boolean;
}

export const DivinationPage: React.FC<DivinationPageProps> = ({ hash, isActive }) => {
  const [activeTab, setActiveTab] = useState<DivinationTabId>(
    () => parseDivinationSubTab(hash) ?? 'lots'
  );
  const lotRoute = parseDivinationLotHash(hash);
  const savedScrollYRef = useRef<number | null>(null);
  const wasOverlayOpenRef = useRef(false);
  const prevBodyOverflowRef = useRef<string | null>(null);

  // 同步 URL hash 与子 Tab（仅响应 hash 变更，避免点击切换时被旧 hash 回弹闪烁）
  useEffect(() => {
    const tabFromHash = parseDivinationSubTab(hash);
    if (tabFromHash) {
      setActiveTab(tabFromHash);
    }
  }, [hash]);

  const handleSelectTab = (tabId: DivinationTabId) => {
    playClick(720);
    setActiveTab(tabId);
    const targetHash = tabId === 'jiaobei' ? '#/divination/jiaobei' : '#/divination';
    if (window.location.hash !== targetHash) {
      window.location.hash = targetHash;
    }
  };

  const handleBeforeOpenInterpret = useCallback(() => {
    savedScrollYRef.current = window.scrollY;
  }, []);

  const handleBackToLots = useCallback(() => {
    window.location.hash = '#/divination';
  }, []);

  // 独立浮层打开期锁定背景滚动；关闭时（含浏览器返回/iOS 左滑）先解锁再恢复列表原滚动位置
  useEffect(() => {
    const isOpen = Boolean(lotRoute);
    if (isOpen) {
      if (prevBodyOverflowRef.current === null) {
        prevBodyOverflowRef.current = document.body.style.overflow;
      }
      document.body.style.overflow = 'hidden';
    } else if (wasOverlayOpenRef.current) {
      if (prevBodyOverflowRef.current !== null) {
        document.body.style.overflow = prevBodyOverflowRef.current;
        prevBodyOverflowRef.current = null;
      }
      const targetY = savedScrollYRef.current;
      savedScrollYRef.current = null;
      if (targetY !== null) {
        window.requestAnimationFrame(() => {
          if (Math.abs(window.scrollY - targetY) > 1) {
            window.scrollTo({ top: targetY, behavior: 'auto' });
          }
        });
      }
    }
    wasOverlayOpenRef.current = isOpen;
  }, [lotRoute]);

  useEffect(() => {
    return () => {
      if (prevBodyOverflowRef.current !== null) {
        document.body.style.overflow = prevBodyOverflowRef.current;
        prevBodyOverflowRef.current = null;
      }
    };
  }, []);

  return (
    <div className="space-y-4">
      {/* 掷签主视图始终保持渲染与文档高度，确保打开/关闭解签浮层不丢失浏览位置 */}
      <div className="space-y-4">
        {/* 顶部子 Tab 胶囊条（掷签 / 掷筊） */}
        <div className="skin-card">
          <div className="flex items-center gap-1.5 flex-nowrap overflow-x-auto overflow-y-hidden no-scrollbar touch-pan-x overscroll-x-contain overscroll-y-none p-2.5">
            {DIVINATION_TABS.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleSelectTab(tab.id)}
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
          <FortuneLotsView
            isActive={isActive && !lotRoute && activeTab === 'lots'}
            onBeforeOpenInterpret={handleBeforeOpenInterpret}
          />
        </div>

        <div className={activeTab === 'jiaobei' ? 'block' : 'hidden'}>
          <JiaobeiView isActive={isActive && !lotRoute && activeTab === 'jiaobei'} />
        </div>
      </div>

      {/* 独立解签展开浮层（命中 #/divination/lots/<systemId>/<lotNo> 时展示，兼容直达与返回） */}
      <AnimatePresence>
        {lotRoute && (
          <LotInterpretView
            key="lot-interpret-overlay"
            systemId={lotRoute.systemId}
            lotNo={lotRoute.lotNo}
            onBack={handleBackToLots}
          />
        )}
      </AnimatePresence>
    </div>
  );
};
