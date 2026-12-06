//! 导航栏：悬浮玻璃胶囊（PC 顶部 / 移动端底部，位置由 CSS 媒体查询控制），
//! 含品牌 Logo 与三主题切换器（暗夜 / 浅色 / 水墨）。

use leptos::prelude::*;

use crate::app::{Route, navigate};
use crate::theme::ThemeMode;

/// 太阳图标（浅色主题）。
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

/// 月亮图标（暗夜主题）。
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

/// 墨滴/画笔图标（水墨主题）。
fn ink_icon() -> impl IntoView {
    view! {
        <svg
            class="icon"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.9"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
        >
            <path d="M12 3C9.6 6.8 6 10.6 6 14.5a6 6 0 0 0 12 0C18 10.6 14.4 6.8 12 3z"></path>
            <path d="M9.6 15.2a2.6 2.6 0 0 0 2.4 2.3"></path>
        </svg>
    }
}

fn theme_icon(theme: ThemeMode) -> AnyView {
    match theme {
        ThemeMode::Dark => moon_icon().into_any(),
        ThemeMode::Light => sun_icon().into_any(),
        ThemeMode::Ink => ink_icon().into_any(),
    }
}

/// 网站品牌 Logo（大气随机数：极光轨道环 + 抽象 A 棱柱 + 大气噪声波形 + 熵粒子）。
/// 配色由 CSS 变量（`.logo-*`）驱动，自动随明/暗/水墨主题切换。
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
                    <stop offset="0%" class="logo-bg-1"></stop>
                    <stop offset="48%" class="logo-bg-2"></stop>
                    <stop offset="100%" class="logo-bg-3"></stop>
                </linearGradient>
                <linearGradient id=ring_id x1="12" y1="12" x2="54" y2="52" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" class="logo-ring-1" stop-opacity="0.95"></stop>
                    <stop offset="50%" class="logo-ring-2" stop-opacity="0.7"></stop>
                    <stop offset="100%" class="logo-ring-3" stop-opacity="0.95"></stop>
                </linearGradient>
                <linearGradient id=wave_id x1="12" y1="36" x2="52" y2="36" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" class="logo-wave-1"></stop>
                    <stop offset="50%" class="logo-wave-2"></stop>
                    <stop offset="100%" class="logo-wave-3"></stop>
                </linearGradient>
            </defs>
            <rect x="2" y="2" width="60" height="60" rx="16" fill=bg_fill></rect>
            <rect
                class="logo-frame"
                x="2.75"
                y="2.75"
                width="58.5"
                height="58.5"
                rx="15.25"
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
                stroke-opacity="0.58"
            ></ellipse>
            <path
                class="logo-a"
                d="M19 47L32 15L45 47"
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
            <circle class="logo-dot-1" cx="32" cy="14.5" r="3.4"></circle>
            <circle class="logo-dot-2" cx="50" cy="21" r="2.3"></circle>
            <circle class="logo-dot-3" cx="15" cy="24" r="1.8"></circle>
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

                <div class="theme-switcher" role="group" aria-label="切换主题">
                    {ThemeMode::ALL
                        .into_iter()
                        .map(|t| {
                            let label = format!("{}主题", t.name());
                            view! {
                                <button
                                    type="button"
                                    class="theme-opt"
                                    class:active=move || mode.get() == t
                                    title=label.clone()
                                    aria-label=label
                                    aria-pressed=move || if mode.get() == t { "true" } else { "false" }
                                    on:click=move |_| mode.set(t)
                                >
                                    {theme_icon(t)}
                                    <span class="theme-opt-label">{t.name()}</span>
                                </button>
                            }
                        })
                        .collect_view()}
                </div>
            </div>
        </nav>
    }
}
