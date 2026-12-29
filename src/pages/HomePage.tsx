import React from 'react';
import { ArrowRight, Dices, ExternalLink, Hash, Palette, Printer, Radio, ScrollText, ShieldCheck, Sparkles, Ticket } from 'lucide-react';
import type { RouteKey } from '../components/NavBar';
import { useTheme } from '../theme/ThemeContext';
import { SKIN_LIST } from '../theme/skins';
import { isLocalDevFallbackDefault } from '../utils/randomSigned';
import { playClick } from '../utils/sound';

interface HomePageProps {
  onNavigate: (route: RouteKey) => void;
  onOpenSettings: () => void;
}

export const HomePage: React.FC<HomePageProps> = ({ onNavigate, onOpenSettings }) => {
  const { skin, setSkin, allowEntropyFallback } = useTheme();
  const isLocalDev = isLocalDevFallbackDefault();

  const go = (target: RouteKey) => {
    playClick(740);
    onNavigate(target);
  };

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Hero Bento Card */}
      <section className="skin-card p-5 sm:p-7 relative overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 skin-badge text-xs font-semibold">
            <Radio className="w-3.5 h-3.5 animate-pulse" />
            <span>RANDOM.ORG 大气无线电噪声 · 零伪随机</span>
          </div>

          <button
            type="button"
            onClick={() => {
              playClick(700);
              onOpenSettings();
            }}
            className="skin-btn-ghost px-2.5 py-1 text-xs inline-flex items-center gap-1.5"
          >
            <Palette className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
            <span>切换主题风格</span>
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-8 space-y-3">
            <h1 className="font-display font-bold text-2xl sm:text-4xl tracking-tight leading-tight">
              每一次摇奖、抛币与洗牌，
              <br className="hidden sm:inline" />
              皆由真实大气熵与数字签名背书。
            </h1>
            <p className="text-sm sm:text-base leading-relaxed max-w-2xl" style={{ color: 'var(--fg-secondary)' }}>
              AuraDraw 2.0 拒绝本地伪随机算法。所有随机结果 100% 实时调用{' '}
              <strong className="font-mono-num">RANDOM.ORG Signed API v4</strong> 生成，每条记录均携带官方私钥签发的{' '}
              <strong className="font-mono-num">RSA-SHA512</strong> 数字签名，可随时公开核验。
            </p>

            {/* Quick Skin Switcher Pills */}
            <div className="pt-2 flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold" style={{ color: 'var(--fg-muted)' }}>
                即时换肤：
              </span>
              {SKIN_LIST.map((item) => {
                const active = skin === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      playClick(760);
                      setSkin(item.id);
                    }}
                    className={`px-2.5 py-1 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-all ${
                      active ? 'skin-btn-primary' : 'skin-btn-ghost'
                    }`}
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full border border-black/20"
                      style={{ backgroundColor: item.swatches[1] }}
                    />
                    <span>{item.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Mini Hardware Status Readout */}
          <div className="lg:col-span-4 skin-well p-4 space-y-2.5 font-mono-num text-xs">
            <div className="flex items-center justify-between">
              <span style={{ color: 'var(--fg-muted)' }}>ENTROPY SOURCE</span>
              <span className="font-bold" style={{ color: 'var(--success)' }}>
                ● ATMOSPHERIC
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span style={{ color: 'var(--fg-muted)' }}>PROTOCOL</span>
              <span className="font-semibold">JSON-RPC 2.0 / R4</span>
            </div>
            <div className="flex items-center justify-between">
              <span style={{ color: 'var(--fg-muted)' }}>SIGNATURE</span>
              <span className="font-semibold">RSA-SHA512</span>
            </div>
            <div className="flex items-center justify-between">
              <span style={{ color: 'var(--fg-muted)' }}>FALLBACK</span>
              <span
                className="font-bold"
                style={{ color: allowEntropyFallback ? 'var(--warning)' : 'var(--accent)' }}
              >
                {allowEntropyFallback
                  ? isLocalDev
                    ? '系统熵降级（本地默认）'
                    : '允许系统熵降级'
                  : '关闭（仅大气随机）'}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* 4 Primary Feature Bento Entry Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Module 1: True Random Integer */}
        <button
          type="button"
          onClick={() => go('random')}
          className="skin-card p-5 text-left flex flex-col justify-between gap-4 group cursor-pointer transition-transform hover:-translate-y-0.5"
        >
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div
                className="w-11 h-11 flex items-center justify-center"
                style={{
                  background: 'var(--accent-soft)',
                  color: 'var(--accent)',
                  borderRadius: 'var(--radius-control)',
                  border: '1px solid var(--border-subtle)',
                }}
              >
                <Hash className="w-5 h-5" />
              </div>
              <span className="text-xs font-mono-num px-2 py-0.5 skin-well" style={{ color: 'var(--fg-muted)' }}>
                ±10⁹ 闭区间
              </span>
            </div>

            <div>
              <h2 className="font-display font-bold text-lg">大气真随机数</h2>
              <p className="text-xs sm:text-sm mt-1 leading-relaxed" style={{ color: 'var(--fg-secondary)' }}>
                自定义任意整数上下界，配大气噪声频谱与高速数字带采样舞台，逐位锁定带签名的真随机整数。
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between pt-2 text-xs font-bold" style={{ color: 'var(--accent)' }}>
            <span>进入采样终端</span>
            <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
          </div>
        </button>

        {/* Module 2: Sports Lottery & Realistic Thermal Printer */}
        <button
          type="button"
          onClick={() => go('lottery')}
          className="skin-card p-5 text-left flex flex-col justify-between gap-4 group cursor-pointer transition-transform hover:-translate-y-0.5"
        >
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div
                className="w-11 h-11 flex items-center justify-center"
                style={{
                  background: 'var(--accent-secondary-soft)',
                  color: 'var(--accent-secondary)',
                  borderRadius: 'var(--radius-control)',
                  border: '1px solid var(--border-subtle)',
                }}
              >
                <Ticket className="w-5 h-5" />
              </div>
              <span className="text-xs font-semibold px-2 py-0.5 skin-badge inline-flex items-center gap-1">
                <Printer className="w-3 h-3" />
                <span>拟真打票</span>
              </span>
            </div>

            <div>
              <h2 className="font-display font-bold text-lg">体彩摇奖与彩票打印</h2>
              <p className="text-xs sm:text-sm mt-1 leading-relaxed" style={{ color: 'var(--fg-secondary)' }}>
                支持<strong>超级大乐透</strong>与<strong>七星彩</strong>摇奖，可混合添加自选号码，由热敏彩票机动画吐出拟真票面并导出高清图片。
              </p>
            </div>
          </div>

          <div
            className="flex items-center justify-between pt-2 text-xs font-bold"
            style={{ color: 'var(--accent-secondary)' }}
          >
            <span>前往摇奖出票</span>
            <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
          </div>
        </button>

        {/* Module 3: 5 True-Random Tabletop Games */}
        <button
          type="button"
          onClick={() => go('games')}
          className="skin-card p-5 text-left flex flex-col justify-between gap-4 group cursor-pointer transition-transform hover:-translate-y-0.5"
        >
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div
                className="w-11 h-11 flex items-center justify-center"
                style={{
                  background: 'var(--accent-soft)',
                  color: 'var(--accent)',
                  borderRadius: 'var(--radius-control)',
                  border: '1px solid var(--border-subtle)',
                }}
              >
                <Dices className="w-5 h-5" />
              </div>
              <span className="text-xs font-mono-num px-2 py-0.5 skin-well" style={{ color: 'var(--fg-muted)' }}>
                5 款全真随机
              </span>
            </div>

            <div>
              <h2 className="font-display font-bold text-lg">趣味桌游决胜厅</h2>
              <p className="text-xs sm:text-sm mt-1 leading-relaxed" style={{ color: 'var(--fg-secondary)' }}>
                3D 骰盅摇骰、7 款双面浮雕硬币、加权幸运转盘、6 款精修卡背洗牌抽卡、全屏多指触控决胜。
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between pt-2 text-xs font-bold" style={{ color: 'var(--accent)' }}>
            <span>开启趣味游戏</span>
            <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
          </div>
        </button>

        {/* Module 4: Divination & Fortune Lots */}
        <button
          type="button"
          onClick={() => go('divination')}
          className="skin-card p-5 text-left flex flex-col justify-between gap-4 group cursor-pointer transition-transform hover:-translate-y-0.5"
        >
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div
                className="w-11 h-11 flex items-center justify-center"
                style={{
                  background: 'var(--accent-secondary-soft)',
                  color: 'var(--accent-secondary)',
                  borderRadius: 'var(--radius-control)',
                  border: '1px solid var(--border-subtle)',
                }}
              >
                <ScrollText className="w-5 h-5" />
              </div>
              <span className="text-xs font-mono-num px-2 py-0.5 skin-badge">
                4 套占卜体系
              </span>
            </div>

            <div>
              <h2 className="font-display font-bold text-lg">占卜问签</h2>
              <p className="text-xs sm:text-sm mt-1 leading-relaxed" style={{ color: 'var(--fg-secondary)' }}>
                7 大灵签 904 签、3D 拟物掷筊、1909 韦特塔罗与 1799 雷诺曼卡，以大气随机数驱动抽签与洗牌。
              </p>
            </div>
          </div>

          <div
            className="flex items-center justify-between pt-2 text-xs font-bold"
            style={{ color: 'var(--accent-secondary)' }}
          >
            <span>进入求签问卜</span>
            <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
          </div>
        </button>
      </section>

      {/* Cryptographic Verification Explainer Footer Card */}
      <section className="skin-card p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <ShieldCheck className="w-5 h-5 shrink-0 mt-0.5" style={{ color: 'var(--success)' }} />
          <div className="text-xs sm:text-sm space-y-1">
            <div className="font-bold flex items-center gap-1.5">
              <span>端到端不可抵赖验证链路</span>
              <Sparkles className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
            </div>
            <p style={{ color: 'var(--fg-muted)' }}>
              前端不接触任何 API 密钥；同源边缘函数代理向 RANDOM.ORG 请求签发结果后原样透传。展开任意卡片即可复制完整{' '}
              <code className="font-mono-num">random + signature</code> 载荷验证真伪。
            </p>
          </div>
        </div>

        <a
          href="https://api.random.org/signatures/form"
          target="_blank"
          rel="noopener noreferrer"
          className="skin-btn-ghost px-3.5 py-2 text-xs font-semibold inline-flex items-center justify-center gap-1.5 shrink-0"
        >
          <span>RANDOM.ORG 官方验签台</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </section>
    </div>
  );
};
