//! 导航栏：悬浮玻璃胶囊（PC 顶部 / 移动端底部，位置由 CSS 媒体查询控制），
//! 含品牌 Logo 与主题切换按钮（SVG 太阳/月亮图标）。

use leptos::prelude::*;

use crate::app::{Route, navigate};
use crate::theme::ThemeMode;

/// 太阳图标（点击切换主题的当前状态提示）。
fn sun_icon() -> impl IntoView {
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
            <circle cx="12" cy="12" r="4"></circle>
            <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"></path>
        </svg>
    }
}

/// 月亮图标。
fn moon_icon() -> impl IntoView {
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
            <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path>
        </svg>
    }
}

/// 网站品牌 Logo（大气随机数：极光轨道环 + 抽象 A 棱柱 + 大气噪声波形 + 熵粒子）。
/// 通过 `id_suffix` 区分渐变 ID，避免同页多处渲染时 SVG defs 冲突。
pub fn brand_logo(class: &'static str, id_suffix: &'static str) -> impl IntoView {
    let bg_id = format!("aura-bg-{id_suffix}");
    let ring_id = format!("aura-ring-{id_suffix}");
    let wave_id = format!("aura-wave-{id_suffix}");
    let bg_fill = format!("url(#{bg_id})");
    let ring_stroke = format!("url(#{ring_id})");
    let wave_stroke = format!("url(#{wave_id})");

    view! {
        <svg
            class=class
            viewBox="0 0 64 64"
            fill="none"
            aria-hidden="true"
        >
            <defs>
                <linearGradient id=bg_id x1="6" y1="4" x2="58" y2="60" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stop-color="#8b5cf6"></stop>
                    <stop offset="48%" stop-color="#4f46e5"></stop>
                    <stop offset="100%" stop-color="#06b6d4"></stop>
                </linearGradient>
                <linearGradient id=ring_id x1="12" y1="12" x2="54" y2="52" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stop-color="#e9d5ff" stop-opacity="0.95"></stop>
                    <stop offset="50%" stop-color="#ffffff" stop-opacity="0.7"></stop>
                    <stop offset="100%" stop-color="#67e8f9" stop-opacity="0.95"></stop>
                </linearGradient>
                <linearGradient id=wave_id x1="12" y1="36" x2="52" y2="36" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stop-color="#67e8f9"></stop>
                    <stop offset="50%" stop-color="#ffffff"></stop>
                    <stop offset="100%" stop-color="#fde68a"></stop>
                </linearGradient>
            </defs>
            <rect x="2" y="2" width="60" height="60" rx="16" fill=bg_fill></rect>
            <rect
                x="2.75"
                y="2.75"
                width="58.5"
                height="58.5"
                rx="15.25"
                stroke="#ffffff"
                stroke-opacity="0.22"
                stroke-width="1.5"
            ></rect>
            <ellipse
                cx="32"
                cy="34"
                rx="22"
                ry="11.5"
                transform="rotate(-18 32 34)"
                stroke=ring_stroke
                stroke-width="2"
                stroke-opacity="0.55"
            ></ellipse>
            <path
                d="M19 47L32 15L45 47"
                stroke="#ffffff"
                stroke-width="4.2"
                stroke-linecap="round"
                stroke-linejoin="round"
            ></path>
            <path
                d="M13 36.5H20.5L24.5 29.5L29.5 42L34.5 31.5L38.5 38.5L42.5 36.5H51"
                stroke=wave_stroke
                stroke-width="2.8"
                stroke-linecap="round"
                stroke-linejoin="round"
            ></path>
            <circle cx="32" cy="14.5" r="3.4" fill="#ffffff"></circle>
            <circle cx="50" cy="21" r="2.3" fill="#67e8f9"></circle>
            <circle cx="15" cy="24" r="1.8" fill="#e9d5ff"></circle>
        </svg>
    }
}

pub fn nav_bar(route: RwSignal<Route>, mode: RwSignal<ThemeMode>) -> impl IntoView {
    view! {
        <nav class="nav">
            <div class="nav-inner">
                <button
                    class="nav-brand"
                    class:active=move || route.get() == Route::Home
                    title="返回首页"
                    aria-label="AuraDraw 返回首页"
                    on:click=move |_| navigate(Route::Home)
                >
                    {brand_logo("brand-logo", "nav")}
                    <span class="brand-name">"AuraDraw"</span>
                </button>

                <div class="nav-links">
                    <button
                        class:active=move || route.get() == Route::Random
                        on:click=move |_| navigate(Route::Random)
                    >
                        "随机数"
                    </button>
                    <button
                        class:active=move || route.get() == Route::Lottery
                        on:click=move |_| navigate(Route::Lottery)
                    >
                        "彩票"
                    </button>
                    <button
                        class:active=move || route.get() == Route::Games
                        on:click=move |_| navigate(Route::Games)
                    >
                        "游戏"
                    </button>
                </div>

                <button
                    class="nav-theme"
                    title=move || format!("切换到{}", mode.get().label())
                    on:click=move |_| {
                        let next = if mode.get() == ThemeMode::Dark {
                            ThemeMode::Light
                        } else {
                            ThemeMode::Dark
                        };
                        mode.set(next);
                    }
                >
                    {move || if mode.get() == ThemeMode::Dark {
                        sun_icon().into_any()
                    } else {
                        moon_icon().into_any()
                    }}
                </button>
            </div>
        </nav>
    }
}
