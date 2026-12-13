//! 首页：品牌 Logo + 渐变标题 + 大气随机数说明 + 三个功能入口 + 特性条。

use leptos::prelude::*;

use crate::components::nav_bar::brand_logo;

/// 骰子图标（随机数入口）。
fn dice_icon() -> impl IntoView {
    view! {
        <svg
            class="icon"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
        >
            <rect x="3" y="3" width="18" height="18" rx="4"></rect>
            <circle cx="8.5" cy="8.5" r="1.3" fill="currentColor" stroke="none"></circle>
            <circle cx="15.5" cy="8.5" r="1.3" fill="currentColor" stroke="none"></circle>
            <circle cx="12" cy="12" r="1.3" fill="currentColor" stroke="none"></circle>
            <circle cx="8.5" cy="15.5" r="1.3" fill="currentColor" stroke="none"></circle>
            <circle cx="15.5" cy="15.5" r="1.3" fill="currentColor" stroke="none"></circle>
        </svg>
    }
}

/// 票据图标（游戏号码入口）。
fn ticket_icon() -> impl IntoView {
    view! {
        <svg
            class="icon"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
        >
            <path d="M3 9a2 2 0 0 1 0 4v3a1 1 0 0 0 1 1h16a1 1 0 0 0 1-1v-3a2 2 0 0 1 0-4V6a1 1 0 0 0-1-1H4a1 1 0 0 0-1 1Z"></path>
            <path d="M13 5v2M13 17v2M13 11v2"></path>
        </svg>
    }
}

/// 手柄图标（趣味游戏入口）。
fn gamepad_icon() -> impl IntoView {
    view! {
        <svg
            class="icon"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
        >
            <line x1="6" y1="12" x2="10" y2="12"></line>
            <line x1="8" y1="10" x2="8" y2="14"></line>
            <line x1="15" y1="13" x2="15.01" y2="13"></line>
            <line x1="18" y1="11" x2="18.01" y2="11"></line>
            <rect x="2" y="6" width="20" height="12" rx="4"></rect>
        </svg>
    }
}

/// 右箭头图标（入口卡片 hover 动效）。
fn arrow_icon() -> impl IntoView {
    view! {
        <svg
            class="icon"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
        >
            <path d="M9 18l6-6-6-6"></path>
        </svg>
    }
}

/// 波形图标（大气噪声特性）。
fn wave_icon() -> impl IntoView {
    view! {
        <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M2 12h3l2-6 4 12 3-8 2 2h6"></path>
        </svg>
    }
}

/// 盾牌勾选图标（数字签名特性）。
fn shield_icon() -> impl IntoView {
    view! {
        <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path>
            <path d="m9 12 2 2 4-4"></path>
        </svg>
    }
}

/// 钥匙图标（公开可验证特性）。
fn key_icon() -> impl IntoView {
    view! {
        <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <circle cx="7.5" cy="15.5" r="4.5"></circle>
            <path d="m21 2-9.6 9.6"></path>
            <path d="m15.5 7.5 3 3L22 7l-3-3"></path>
        </svg>
    }
}

#[allow(non_snake_case)]
pub fn HomePage() -> impl IntoView {
    view! {
        <section class="home">
            <div class="hero">
                {brand_logo("hero-logo", "hero")}
                <span class="hero-badge">
                    <span class="badge-dot"></span>
                    "TRUE RANDOM · 大气噪声熵源"
                </span>
                <h1 class="title">"AuraDraw"</h1>
                <p class="subtitle">"大气真随机数 · 由 RANDOM.ORG 数字签名保证真实与不可抵赖"</p>
            </div>

            <div class="entries">
                <a class="entry entry-random" href="#/random">
                    <span class="entry-arrow">{arrow_icon()}</span>
                    <div class="entry-head">
                        <span class="entry-icon">{dice_icon()}</span>
                        <span class="entry-pill">"含采样动画"</span>
                    </div>
                    <span class="entry-title">"随机数生成"</span>
                    <span class="entry-desc">"任意整数区间 · 物理真随机 · 每次附带可验证签名"</span>
                </a>
                <a class="entry entry-lottery" href="#/lottery">
                    <span class="entry-arrow">{arrow_icon()}</span>
                    <div class="entry-head">
                        <span class="entry-icon">{ticket_icon()}</span>
                        <span class="entry-pill">"含开奖动画"</span>
                    </div>
                    <span class="entry-title">"彩票"</span>
                    <span class="entry-desc">"体彩超级大乐透（摇奖动画）/ 七星彩 · 单注直出"</span>
                </a>
                <a class="entry entry-games" href="#/games">
                    <span class="entry-arrow">{arrow_icon()}</span>
                    <div class="entry-head">
                        <span class="entry-icon">{gamepad_icon()}</span>
                        <span class="entry-pill">"5 款游戏"</span>
                    </div>
                    <span class="entry-title">"游戏"</span>
                    <span class="entry-desc">"骰子 / 硬币 / 转盘 / 抽卡 / 手指 · 全走大气随机数接口"</span>
                </a>
            </div>

            <div class="card intro">
                <h2>"什么是大气随机数？"</h2>
                <p>
                    "本工具通过 RANDOM.ORG 的 Signed API 获取真随机数：\
                     随机性来源于大气噪声（atmospheric noise），是物理世界的熵，\
                     而非计算机的伪随机算法。"
                </p>
                <p>
                    "每次生成都会附带 RANDOM.ORG 的数字签名（见卡片右下角），\
                     任何人都可用官方公钥验证结果确实来自 RANDOM.ORG，\
                     实现真实性与不可抵赖。"
                </p>
            </div>

            <div class="strip">
                <div class="strip-item">
                    <span class="strip-icon">{wave_icon()}</span>
                    <b>"大气噪声"</b>
                    <span>"随机性来自物理世界的熵，而非伪随机算法"</span>
                </div>
                <div class="strip-item">
                    <span class="strip-icon">{shield_icon()}</span>
                    <b>"服务端签名"</b>
                    <span>"每个结果都附带 RANDOM.ORG 数字签名"</span>
                </div>
                <div class="strip-item">
                    <span class="strip-icon">{key_icon()}</span>
                    <b>"公开可验证"</b>
                    <span>"可用官方公钥验证结果来源，不可抵赖"</span>
                </div>
            </div>

            <footer class="foot">
                "数据来源：RANDOM.ORG Signed API（Release 4）· 真随机性来自大气噪声"
            </footer>
        </section>
    }
}
