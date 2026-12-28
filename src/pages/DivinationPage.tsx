import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence } from 'motion/react';
import { Layers, Moon, ScrollText, Sparkles } from 'lucide-react';
import { parseDivinationLotHash } from '../utils/fortuneLots';
import { parseDivinationCardRoute } from '../utils/divinationCards';
import { FortuneLotsView } from '../components/divination/FortuneLotsView';
import { JiaobeiView } from '../components/divination/JiaobeiView';
import { TarotView } from '../components/divination/TarotView';
import { LenormandView } from '../components/divination/LenormandView';
import { LotInterpretView } from '../components/divination/LotInterpretView';
import { CardInterpretView } from '../components/divination/CardInterpretView';
import { playClick } from '../utils/sound';

type DivinationTabId = 'lots' | 'jiaobei' | 'tarot' | 'lenormand';

const DIVINATION_TABS: {
  id: DivinationTabId;
  label: string;
  hash: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'lots', label: '掷签', hash: '#/divination', icon: ScrollText },
  { id: 'jiaobei', label: '掷筊', hash: '#/divination/jiaobei', icon: Moon },
  { id: 'tarot', label: '塔罗', hash: '#/divination/tarot', icon: Sparkles },
  { id: 'lenormand', label: '雷诺曼', hash: '#/divination/lenormand', icon: Layers },
];

function parseDivinationSubTab(hash: string): DivinationTabId | null {
  const clean = hash.replace(/^#\/?/, '').split('?')[0].toLowerCase();
  if (clean === 'divination/jiaobei' || clean.startsWith('divination/jiaobei/')) {
    return 'jiaobei';
  }
  if (clean === 'divination/tarot' || clean.startsWith('divination/tarot/')) {
    return 'tarot';
  }
  if (clean === 'divination/lenormand' || clean.startsWith('divination/lenormand/')) {
    return 'lenormand';
  }
  if (clean === 'divination' || clean.startsWith('divination/lots/')) {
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
  const cardRoute = parseDivinationCardRoute(hash);
  const isOverlayOpen = Boolean(lotRoute || cardRoute);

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
    const meta = DIVINATION_TABS.find((t) => t.id === tabId);
    const targetHash = meta?.hash ?? '#/divination';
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

  const handleBackToCardDeck = useCallback(() => {
    if (cardRoute?.deck === 'lenormand') {
      window.location.hash = '#/divination/lenormand';
    } else {
      window.location.hash = '#/divination/tarot';
    }
  }, [cardRoute]);

  // 独立浮层打开期锁定背景滚动；关闭时（含浏览器返回/iOS 左滑）先解锁再恢复列表原滚动位置
  useEffect(() => {
    if (isOverlayOpen) {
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
    wasOverlayOpenRef.current = isOverlayOpen;
  }, [isOverlayOpen]);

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
      {/* 主视图始终保持渲染与文档高度，确保打开/关闭解签与解牌浮层不丢失浏览位置 */}
      <div className="space-y-4">
        {/* 顶部子 Tab 胶囊条（掷签 / 掷筊 / 塔罗 / 雷诺曼） */}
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
                  className={`min-w-[82px] py-2 px-3.5 text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer transition-all ${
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
            isActive={isActive && !isOverlayOpen && activeTab === 'lots'}
            onBeforeOpenInterpret={handleBeforeOpenInterpret}
          />
        </div>

        <div className={activeTab === 'jiaobei' ? 'block' : 'hidden'}>
          <JiaobeiView isActive={isActive && !isOverlayOpen && activeTab === 'jiaobei'} />
        </div>

        <div className={activeTab === 'tarot' ? 'block' : 'hidden'}>
          <TarotView
            isActive={isActive && !isOverlayOpen && activeTab === 'tarot'}
            onBeforeOpenInterpret={handleBeforeOpenInterpret}
          />
        </div>

        <div className={activeTab === 'lenormand' ? 'block' : 'hidden'}>
          <LenormandView
            isActive={isActive && !isOverlayOpen && activeTab === 'lenormand'}
            onBeforeOpenInterpret={handleBeforeOpenInterpret}
          />
        </div>
      </div>

      {/* 独立解签与解牌展开浮层 */}
      <AnimatePresence>
        {lotRoute && (
          <LotInterpretView
            key="lot-interpret-overlay"
            systemId={lotRoute.systemId}
            lotNo={lotRoute.lotNo}
            onBack={handleBackToLots}
          />
        )}
        {cardRoute && (
          <CardInterpretView
            key="card-interpret-overlay"
            route={cardRoute}
            onBack={handleBackToCardDeck}
          />
        )}
      </AnimatePresence>
    </div>
  );
};
