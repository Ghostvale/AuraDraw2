//! 功能三：真随机游戏（投掷骰子 / 投掷硬币 / 幸运转盘）。
//!
//! 所有随机结果 100% 通过 `/api/random` 调用 RANDOM.ORG Signed API 获取，
//! 零本地伪随机数，每次结果均附带可验证的数字签名卡片。

use leptos::prelude::*;
use leptos::task::spawn_local;

use crate::components::result_card::{CardData, SignatureItem, result_card};
use crate::util::random_signed::{
    extract_i64s, format_coin_result, format_dice_result, generate_signed_integer,
    generate_signed_integers, parse_wheel_options, wheel_target_angle,
};
use crate::util::sleep_ms;

/// 支持的三款小游戏。
#[derive(Clone, Copy, PartialEq, Eq)]
enum GameKind {
    Dice,
    Coin,
    Wheel,
}

/// 转盘默认选项。
const DEFAULT_WHEEL_TEXT: &str = "火锅\n烧烤\n日料\n拉面\n轻食\n家常菜";

/// 骰子 / 硬币最短动效时长（毫秒），避免接口极快返回时画面闪烁。
const MIN_ROLL_MS: u32 = 650;

/// 转盘 CSS 减速动画时长（毫秒，需与 `styles/main.css` 中 `.wheel-svg` transition 一致）。
const WHEEL_SPIN_MS: u32 = 3250;

/// 转盘扇区调色板（极光 + 暖色高对比度）。
const WHEEL_COLORS: [&str; 8] = [
    "#7c3aed", "#0891b2", "#f59e0b", "#ec4899", "#10b981", "#4f46e5", "#f97316", "#06b6d4",
];

/// 按字符数截断转盘扇区文字，防止过长撑出扇区。
fn truncate_label(s: &str, max_chars: usize) -> String {
    let count = s.chars().count();
    if count <= max_chars {
        s.to_string()
    } else {
        let head: String = s.chars().take(max_chars.saturating_sub(1)).collect();
        format!("{head}…")
    }
}

/// 渲染单颗六面骰（标准点数排布，1 点高亮）。
fn render_die(value: i64, rolling: bool) -> impl IntoView {
    let pips: &[(f32, f32, bool)] = match value {
        1 => &[(32.0, 32.0, true)],
        2 => &[(18.0, 18.0, false), (46.0, 46.0, false)],
        3 => &[
            (18.0, 18.0, false),
            (32.0, 32.0, false),
            (46.0, 46.0, false),
        ],
        4 => &[
            (18.0, 18.0, false),
            (46.0, 18.0, false),
            (18.0, 46.0, false),
            (46.0, 46.0, false),
        ],
        5 => &[
            (18.0, 18.0, false),
            (46.0, 18.0, false),
            (32.0, 32.0, false),
            (18.0, 46.0, false),
            (46.0, 46.0, false),
        ],
        _ => &[
            (18.0, 18.0, false),
            (46.0, 18.0, false),
            (18.0, 32.0, false),
            (46.0, 32.0, false),
            (18.0, 46.0, false),
            (46.0, 46.0, false),
        ],
    };

    view! {
        <div class="die" class:is-rolling=rolling aria-label=format!("{value} 点")>
            <svg viewBox="0 0 64 64" class="die-svg" aria-hidden="true">
                {pips
                    .iter()
                    .map(|&(cx, cy, accent)| {
                        let r = if accent { 6.2 } else { 4.8 };
                        view! {
                            <circle
                                cx=format!("{cx}")
                                cy=format!("{cy}")
                                r=format!("{r}")
                                class=if accent { "die-pip die-pip-accent" } else { "die-pip" }
                            ></circle>
                        }
                    })
                    .collect_view()}
            </svg>
        </div>
    }
}

/// 渲染单枚硬币（1 = 正面金色，0 = 反面极光紫青，None = 待投掷）。
fn render_coin(side: Option<i64>, flipping: bool) -> impl IntoView {
    let (face_class, glyph, label) = match side {
        Some(1) => ("coin coin-heads", "正", "正面"),
        Some(0) => ("coin coin-tails", "反", "反面"),
        _ => ("coin coin-idle", "?", "待投掷"),
    };

    view! {
        <div class=face_class class:is-flipping=flipping aria-label=label>
            <span class="coin-ring"></span>
            <span class="coin-glyph">{glyph}</span>
            <span class="coin-sub">{label}</span>
        </div>
    }
}

/// 渲染 SVG 幸运转盘（扇区 0 从顶部 12 点顺时针排布）。
/// 保持 `<svg>` 节点常驻挂载，仅响应式更新 `transform` 与扇区内容，确保 CSS 旋转减速过渡流畅生效。
fn render_wheel(
    wheel_text: ReadSignal<String>,
    wheel_angle: ReadSignal<f64>,
    wheel_waiting: ReadSignal<bool>,
) -> impl IntoView {
    let cx = 130.0_f64;
    let cy = 130.0_f64;
    let r = 118.0_f64;
    let label_r = 76.0_f64;

    view! {
        <div class="wheel-wrap">
            <div class="wheel-pointer" aria-hidden="true"></div>
            <div class="wheel-ring" class:is-waiting=move || wheel_waiting.get()>
                <svg
                    class="wheel-svg"
                    viewBox="0 0 260 260"
                    style=move || format!("transform: rotate({:.2}deg);", wheel_angle.get())
                    aria-label="幸运转盘"
                >
                    {move || {
                        let options = parse_wheel_options(&wheel_text.get()).unwrap_or_else(|_| {
                            vec!["选项 1".into(), "选项 2".into()]
                        });
                        let n = options.len().max(2);
                        let slice_deg = 360.0 / n as f64;
                        options
                            .iter()
                            .enumerate()
                            .map(|(i, label)| {
                                let start_rad = (i as f64 * slice_deg - 90.0).to_radians();
                                let end_rad = ((i + 1) as f64 * slice_deg - 90.0).to_radians();
                                let x1 = cx + r * start_rad.cos();
                                let y1 = cy + r * start_rad.sin();
                                let x2 = cx + r * end_rad.cos();
                                let y2 = cy + r * end_rad.sin();
                                let large_arc = if slice_deg > 180.0 { 1 } else { 0 };
                                let path_d = format!(
                                    "M {cx:.2} {cy:.2} L {x1:.2} {y1:.2} A {r:.2} {r:.2} 0 {large_arc} 1 {x2:.2} {y2:.2} Z"
                                );

                                let mid_deg = (i as f64 + 0.5) * slice_deg - 90.0;
                                let mid_rad = mid_deg.to_radians();
                                let tx = cx + label_r * mid_rad.cos();
                                let ty = cy + label_r * mid_rad.sin();
                                let text_rot =
                                    format!("rotate({:.1} {tx:.1} {ty:.1})", mid_deg + 90.0);
                                let color = WHEEL_COLORS[i % WHEEL_COLORS.len()];
                                let text = truncate_label(label, 6);

                                view! {
                                    <g>
                                        <path
                                            d=path_d
                                            fill=color
                                            stroke="rgba(255,255,255,0.28)"
                                            stroke-width="1.5"
                                        ></path>
                                        <text
                                            x=format!("{tx:.1}")
                                            y=format!("{ty:.1}")
                                            fill="#ffffff"
                                            font-size="12"
                                            font-weight="700"
                                            text-anchor="middle"
                                            dominant-baseline="central"
                                            transform=text_rot
                                        >
                                            {text}
                                        </text>
                                    </g>
                                }
                            })
                            .collect_view()
                    }}
                    <circle
                        cx="130"
                        cy="130"
                        r="20"
                        fill="#0f172a"
                        stroke="rgba(255,255,255,0.65)"
                        stroke-width="2.5"
                    ></circle>
                    <circle cx="130" cy="130" r="6" fill="#22d3ee"></circle>
                </svg>
            </div>
        </div>
    }
}

#[allow(non_snake_case)]
pub fn GamesPage() -> impl IntoView {
    let (active_game, set_active_game) = signal(GameKind::Dice);
    let (loading, set_loading) = signal(false);
    let (error, set_error) = signal(None::<String>);
    let (cards, set_cards) = signal(Vec::<CardData>::new());

    // 1. 投掷骰子状态
    let (dice_count, set_dice_count) = signal(1usize);
    let (dice_values, set_dice_values) = signal(vec![6i64]);

    // 2. 投掷硬币状态
    let (coin_count, set_coin_count) = signal(1usize);
    let (coin_values, set_coin_values) = signal(vec![None::<i64>]);

    // 3. 幸运转盘状态
    let (wheel_text, set_wheel_text) = signal(String::from(DEFAULT_WHEEL_TEXT));
    let (wheel_angle, set_wheel_angle) = signal(0.0_f64);
    let (wheel_waiting, set_wheel_waiting) = signal(false);
    let (wheel_winner, set_wheel_winner) = signal(None::<String>);

    let roll_dice = move || {
        if loading.get() {
            return;
        }
        let count = dice_count.get();
        set_loading.set(true);
        set_error.set(None);
        // 保持占位颗数与当前所选一致，立即进入滚动动画
        set_dice_values.update(|v| v.resize(count, 6));

        spawn_local(async move {
            let started_at = js_sys::Date::now();
            let mut cooldown_ms = 0u32;
            match generate_signed_integers(count, 1, 6, true).await {
                Ok(resp) => {
                    cooldown_ms = resp.advisory_delay.min(1500) as u32;
                    let rolls = extract_i64s(&resp);
                    let elapsed = (js_sys::Date::now() - started_at).max(0.0) as u32;
                    if elapsed < MIN_ROLL_MS {
                        sleep_ms(MIN_ROLL_MS - elapsed).await;
                    }
                    let headline = format_dice_result(&rolls);
                    set_dice_values.set(rolls);
                    set_cards.update(|cs| {
                        cs.insert(
                            0,
                            CardData {
                                index: cs.len() + 1,
                                headline,
                                meta: format!(
                                    "{count} 颗六面骰 · 完成 {} · 序列号 {}",
                                    resp.completion_time, resp.serial_number
                                ),
                                signatures: vec![SignatureItem {
                                    label: None,
                                    value: resp.signature,
                                }],
                                balls: None,
                                badge: String::from("投掷骰子"),
                                expanded: false,
                                copied: false,
                            },
                        );
                    });
                }
                Err(e) => set_error.set(Some(e.to_string())),
            }
            let total_elapsed = (js_sys::Date::now() - started_at).max(0.0) as u32;
            if cooldown_ms > total_elapsed {
                sleep_ms(cooldown_ms - total_elapsed).await;
            }
            set_loading.set(false);
        });
    };

    let flip_coin = move || {
        if loading.get() {
            return;
        }
        let count = coin_count.get();
        set_loading.set(true);
        set_error.set(None);
        set_coin_values.update(|v| v.resize(count, None));

        spawn_local(async move {
            let started_at = js_sys::Date::now();
            let mut cooldown_ms = 0u32;
            match generate_signed_integers(count, 0, 1, true).await {
                Ok(resp) => {
                    cooldown_ms = resp.advisory_delay.min(1500) as u32;
                    let flips = extract_i64s(&resp);
                    let elapsed = (js_sys::Date::now() - started_at).max(0.0) as u32;
                    if elapsed < MIN_ROLL_MS {
                        sleep_ms(MIN_ROLL_MS - elapsed).await;
                    }
                    let headline = format_coin_result(&flips);
                    set_coin_values.set(flips.into_iter().map(Some).collect());
                    set_cards.update(|cs| {
                        cs.insert(
                            0,
                            CardData {
                                index: cs.len() + 1,
                                headline,
                                meta: format!(
                                    "{count} 枚硬币 · 完成 {} · 序列号 {}",
                                    resp.completion_time, resp.serial_number
                                ),
                                signatures: vec![SignatureItem {
                                    label: None,
                                    value: resp.signature,
                                }],
                                balls: None,
                                badge: String::from("投掷硬币"),
                                expanded: false,
                                copied: false,
                            },
                        );
                    });
                }
                Err(e) => set_error.set(Some(e.to_string())),
            }
            let total_elapsed = (js_sys::Date::now() - started_at).max(0.0) as u32;
            if cooldown_ms > total_elapsed {
                sleep_ms(cooldown_ms - total_elapsed).await;
            }
            set_loading.set(false);
        });
    };

    let spin_wheel = move || {
        if loading.get() {
            return;
        }
        let options = match parse_wheel_options(&wheel_text.get()) {
            Ok(list) => list,
            Err(e) => {
                set_error.set(Some(e.to_string()));
                return;
            }
        };

        set_loading.set(true);
        set_error.set(None);
        set_wheel_winner.set(None);
        set_wheel_waiting.set(true);

        spawn_local(async move {
            let started_at = js_sys::Date::now();
            let mut cooldown_ms = 0u32;
            match generate_signed_integer(0, (options.len() - 1) as i64).await {
                Ok(resp) => {
                    cooldown_ms = resp.advisory_delay.min(1500) as u32;
                    let idx = extract_i64s(&resp)
                        .first()
                        .copied()
                        .unwrap_or(0)
                        .clamp(0, (options.len() - 1) as i64)
                        as usize;
                    let winner = options[idx].clone();
                    let next_angle =
                        wheel_target_angle(wheel_angle.get_untracked(), idx, options.len());

                    set_wheel_waiting.set(false);
                    set_wheel_angle.set(next_angle);
                    // 等待 CSS 转盘平滑减速落定后再揭晓中奖项并写入签名卡片
                    sleep_ms(WHEEL_SPIN_MS).await;

                    set_wheel_winner.set(Some(winner.clone()));
                    set_cards.update(|cs| {
                        cs.insert(
                            0,
                            CardData {
                                index: cs.len() + 1,
                                headline: winner,
                                meta: format!(
                                    "选项 #{}/{} · 完成 {} · 序列号 {}",
                                    idx + 1,
                                    options.len(),
                                    resp.completion_time,
                                    resp.serial_number
                                ),
                                signatures: vec![SignatureItem {
                                    label: None,
                                    value: resp.signature,
                                }],
                                balls: None,
                                badge: String::from("幸运转盘"),
                                expanded: false,
                                copied: false,
                            },
                        );
                    });
                }
                Err(e) => {
                    set_wheel_waiting.set(false);
                    set_error.set(Some(e.to_string()));
                }
            }
            let total_elapsed = (js_sys::Date::now() - started_at).max(0.0) as u32;
            if cooldown_ms > total_elapsed {
                sleep_ms(cooldown_ms - total_elapsed).await;
            }
            set_loading.set(false);
        });
    };

    view! {
        <section class="page-inner">
            <div class="page-head">
                <h1 class="page-title">"游戏"</h1>
                <p class="page-sub">"投掷骰子 · 投掷硬币 · 幸运转盘 · 全部结果均由 RANDOM.ORG 大气随机数接口签名生成"</p>
            </div>

            <div class="game-tabs" role="tablist" aria-label="选择游戏">
                <button
                    class="game-tab"
                    class:active=move || active_game.get() == GameKind::Dice
                    disabled=move || loading.get()
                    on:click=move |_| {
                        set_active_game.set(GameKind::Dice);
                        set_error.set(None);
                    }
                >
                    "投掷骰子"
                </button>
                <button
                    class="game-tab"
                    class:active=move || active_game.get() == GameKind::Coin
                    disabled=move || loading.get()
                    on:click=move |_| {
                        set_active_game.set(GameKind::Coin);
                        set_error.set(None);
                    }
                >
                    "投掷硬币"
                </button>
                <button
                    class="game-tab"
                    class:active=move || active_game.get() == GameKind::Wheel
                    disabled=move || loading.get()
                    on:click=move |_| {
                        set_active_game.set(GameKind::Wheel);
                        set_error.set(None);
                    }
                >
                    "幸运转盘"
                </button>
            </div>

            <div class="card form">
                {move || match active_game.get() {
                    GameKind::Dice => view! {
                        <div class="game-stage">
                            <div class="dice-grid">
                                {move || {
                                    let rolling = loading.get();
                                    dice_values
                                        .get()
                                        .into_iter()
                                        .map(|v| render_die(v, rolling))
                                        .collect_view()
                                }}
                            </div>
                            <p class="game-readout">
                                {move || if loading.get() {
                                    "正在从大气噪声采样掷骰…".to_string()
                                } else {
                                    format!("当前点数：{}", format_dice_result(&dice_values.get()))
                                }}
                            </p>
                        </div>

                        <div class="field">
                            <label>"骰子数量"</label>
                            <div class="pill-group">
                                {(1usize..=6).map(|n| {
                                    view! {
                                        <button
                                            class="pill-btn"
                                            class:active=move || dice_count.get() == n
                                            disabled=move || loading.get()
                                            on:click=move |_| {
                                                set_dice_count.set(n);
                                                set_dice_values.set(vec![6; n]);
                                            }
                                        >
                                            {format!("{n} 颗")}
                                        </button>
                                    }
                                }).collect_view()}
                            </div>
                        </div>

                        <div class="row">
                            <button
                                class="btn btn-primary"
                                disabled=move || loading.get()
                                on:click=move |_| roll_dice()
                            >
                                {move || if loading.get() {
                                    view! { <span class="spinner"></span> "投掷中…" }.into_any()
                                } else {
                                    view! { "投掷骰子" }.into_any()
                                }}
                            </button>
                            {move || if !cards.get().is_empty() {
                                view! {
                                    <button
                                        class="btn btn-ghost"
                                        disabled=move || loading.get()
                                        on:click=move |_| set_cards.set(Vec::new())
                                    >
                                        "清空记录"
                                    </button>
                                }.into_any()
                            } else {
                                ().into_any()
                            }}
                        </div>
                    }.into_any(),

                    GameKind::Coin => view! {
                        <div class="game-stage">
                            <div class="coin-grid">
                                {move || {
                                    let flipping = loading.get();
                                    coin_values
                                        .get()
                                        .into_iter()
                                        .map(|v| render_coin(v, flipping))
                                        .collect_view()
                                }}
                            </div>
                            <p class="game-readout">
                                {move || if loading.get() {
                                    "硬币翻转中，正在获取真随机结果…".to_string()
                                } else {
                                    let vals = coin_values.get();
                                    if vals.iter().all(Option::is_none) {
                                        "点击下方按钮投掷硬币".to_string()
                                    } else {
                                        let nums: Vec<i64> = vals.into_iter().flatten().collect();
                                        format!("投掷结果：{}", format_coin_result(&nums))
                                    }
                                }}
                            </p>
                        </div>

                        <div class="field">
                            <label>"硬币数量"</label>
                            <div class="pill-group">
                                {[1usize, 3, 5].into_iter().map(|n| {
                                    view! {
                                        <button
                                            class="pill-btn"
                                            class:active=move || coin_count.get() == n
                                            disabled=move || loading.get()
                                            on:click=move |_| {
                                                set_coin_count.set(n);
                                                set_coin_values.set(vec![None; n]);
                                            }
                                        >
                                            {format!("{n} 枚")}
                                        </button>
                                    }
                                }).collect_view()}
                            </div>
                        </div>

                        <div class="row">
                            <button
                                class="btn btn-primary"
                                disabled=move || loading.get()
                                on:click=move |_| flip_coin()
                            >
                                {move || if loading.get() {
                                    view! { <span class="spinner"></span> "投掷中…" }.into_any()
                                } else {
                                    view! { "投掷硬币" }.into_any()
                                }}
                            </button>
                            {move || if !cards.get().is_empty() {
                                view! {
                                    <button
                                        class="btn btn-ghost"
                                        disabled=move || loading.get()
                                        on:click=move |_| set_cards.set(Vec::new())
                                    >
                                        "清空记录"
                                    </button>
                                }.into_any()
                            } else {
                                ().into_any()
                            }}
                        </div>
                    }.into_any(),

                    GameKind::Wheel => view! {
                        <div class="game-stage">
                            {render_wheel(wheel_text, wheel_angle, wheel_waiting)}
                            <p class="game-readout">
                                {move || if wheel_waiting.get() {
                                    "正在从大气噪声采样中奖项…".to_string()
                                } else if loading.get() {
                                    "转盘旋转中…".to_string()
                                } else if let Some(w) = wheel_winner.get() {
                                    format!("命中结果：{w}")
                                } else {
                                    "自定义下方选项后，点击「开始转动」".to_string()
                                }}
                            </p>
                        </div>

                        <div class="field">
                            <label>"转盘选项（每行一项，支持 2–12 项）"</label>
                            <textarea
                                class="input wheel-textarea"
                                rows="4"
                                disabled=move || loading.get()
                                prop:value=move || wheel_text.get()
                                on:input=move |ev| {
                                    set_wheel_text.set(event_target_value(&ev));
                                    set_wheel_winner.set(None);
                                }
                            ></textarea>
                        </div>

                        <div class="row">
                            <button
                                class="btn btn-primary"
                                disabled=move || loading.get()
                                on:click=move |_| spin_wheel()
                            >
                                {move || if loading.get() {
                                    view! { <span class="spinner"></span> "转动中…" }.into_any()
                                } else {
                                    view! { "开始转动" }.into_any()
                                }}
                            </button>
                            {move || if !cards.get().is_empty() {
                                view! {
                                    <button
                                        class="btn btn-ghost"
                                        disabled=move || loading.get()
                                        on:click=move |_| set_cards.set(Vec::new())
                                    >
                                        "清空记录"
                                    </button>
                                }.into_any()
                            } else {
                                ().into_any()
                            }}
                        </div>
                    }.into_any(),
                }}

                {move || error.get().map(|e| view! { <p class="form-error">{e}</p> }.into_any())}
            </div>

            {move || if cards.get().is_empty() {
                view! {
                    <div class="card empty-hint">
                        "玩一局试试看！\n每次骰子、硬币与转盘结果均经 RANDOM.ORG 大气随机数接口签名生成"
                    </div>
                }
                .into_any()
            } else {
                view! {
                    <div class="results">
                        <div class="results-head">
                            <p class="results-count">
                                "游戏记录 · " <b>{move || cards.get().len().to_string()}</b> " 局"
                            </p>
                        </div>
                        {move || (0..cards.get().len()).map(move |i| result_card(cards, set_cards, i)).collect_view()}
                    </div>
                }
                .into_any()
            }}
        </section>
    }
}
