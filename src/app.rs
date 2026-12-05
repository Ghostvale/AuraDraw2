//! 应用外壳：hash 路由、主题状态、导航 + 页面切换。
//!
//! 响应式完全交给 CSS（`styles/main.css` 的媒体查询），
//! Rust 侧只关心路由与主题。

use leptos::prelude::*;
use wasm_bindgen::JsCast;
use wasm_bindgen::closure::Closure;

use crate::components::nav_bar::nav_bar;
use crate::pages::games::GamesPage;
use crate::pages::home::HomePage;
use crate::pages::lottery::LotteryPage;
use crate::pages::random::RandomPage;
use crate::theme;

#[derive(Clone, Copy, PartialEq, Eq)]
pub enum Route {
    Home,
    Random,
    Lottery,
    Games,
}

fn route_from_hash() -> Route {
    match window().location().hash().unwrap_or_default().as_str() {
        "#/random" => Route::Random,
        "#/lottery" => Route::Lottery,
        "#/games" | "#/game" => Route::Games,
        _ => Route::Home,
    }
}

/// 通过修改 location.hash 导航（同时触发 hashchange）。
pub fn navigate(route: Route) {
    let hash = match route {
        Route::Home => "#/",
        Route::Random => "#/random",
        Route::Lottery => "#/lottery",
        Route::Games => "#/games",
    };
    let _ = window().location().set_hash(hash);
}

#[allow(non_snake_case)]
pub fn App() -> impl IntoView {
    let mode = RwSignal::new(theme::initial_theme());
    let route = RwSignal::new(route_from_hash());

    // 主题：写回 DOM（data-theme）+ localStorage
    Effect::new(move |_| {
        let m = mode.get();
        theme::apply_theme(m);
    });

    // hash 路由监听（浏览器前进/后退、手动改 hash）
    {
        let route = route;
        let cb = Closure::wrap(Box::new(move || {
            route.set(route_from_hash());
        }) as Box<dyn FnMut()>);
        let _ =
            window().add_event_listener_with_callback("hashchange", cb.as_ref().unchecked_ref());
        cb.forget();
    }

    view! {
        <div class="app">
            <div class="ambient" aria-hidden="true">
                <div class="ambient-orb orb-1"></div>
                <div class="ambient-orb orb-2"></div>
                <div class="ambient-orb orb-3"></div>
                <div class="ambient-grid"></div>
            </div>
            {nav_bar(route, mode)}
            <main class="page">
                {move || match route.get() {
                    Route::Home => HomePage().into_any(),
                    Route::Random => RandomPage().into_any(),
                    Route::Lottery => LotteryPage().into_any(),
                    Route::Games => GamesPage().into_any(),
                }}
            </main>
        </div>
    }
}
