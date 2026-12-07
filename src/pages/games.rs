//! 功能三：真随机游戏（投掷骰子 / 投掷硬币 / 幸运转盘）。
//!
//! 所有随机结果 100% 通过 `/api/random` 调用 RANDOM.ORG Signed API 获取，
//! 零本地伪随机数，每次结果均附带可验证的数字签名卡片。

use leptos::prelude::*;
use leptos::task::spawn_local;

use crate::components::game_stage::{
    CoinStagePhase, CoinStageState, DiceStagePhase, DiceStageState, coin_stage_modal,
    dice_stage_modal,
};
use crate::components::result_card::{
    CardData, CardVisual, CoinStyle, SignatureItem, VisualStyle, render_coin, render_die,
    result_card_styled,
};
use crate::util::random_signed::{
    extract_i64s, format_coin_result, format_completion_time, format_dice_result,
    generate_signed_integer, generate_signed_integers, parse_wheel_options, wheel_target_angle,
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

/// 骰盅扣下时长（毫秒）。
const DICE_COVER_MS: u32 = 520;

/// 骰盅总摇晃最短时长（含扣下，毫秒）。
const DICE_MIN_TOTAL_MS: u32 = 1550;

/// 骰盅开盅揭晓时长（毫秒）。
const DICE_LIFT_MS: u32 = 620;

/// 拇指弹硬币蓄力与弹射时长（毫秒）。
const COIN_FLICK_MS: u32 = 500;

/// 硬币高抛最短总时长（含弹射，毫秒）。
const COIN_MIN_TOTAL_MS: u32 = 1600;

/// 硬币落地回弹时长（毫秒）。
const COIN_LAND_MS: u32 = 540;

/// 转盘 CSS 减速动画时长（毫秒，需与 `styles/main.css` 中 `.wheel-svg` transition 一致）。
const WHEEL_SPIN_MS: u32 = 3250;

/// 未投掷时按骰子位置生成默认点数（1 号位 = 1 点，2 号位 = 2 点，依此类推）。
fn default_dice_values(count: usize) -> Vec<i64> {
    (0..count).map(|i| (i % 6) as i64 + 1).collect()
}

/// 可随时被「跳过动画」打断的分段等待。
async fn wait_or_skip(ms: u32, skip_anim: RwSignal<bool>) {
    let mut waited = 0u32;
    while waited < ms && !skip_anim.get_untracked() {
        let step = (ms - waited).min(70);
        sleep_ms(step).await;
        waited += step;
    }
}

/// 转盘扇区循环色阶数（具体配色由 `styles/main.css` 的 `--wheel-0..7` 按主题控制）。
const WHEEL_COLOR_SLOTS: usize = 8;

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
                                let slice_class =
                                    format!("wheel-slice wheel-slice-{}", i % WHEEL_COLOR_SLOTS);
                                let text = truncate_label(label, 6);

                                view! {
                                    <g>
                                        <path
                                            class=slice_class
                                            d=path_d
                                            stroke-width="1.5"
                                        ></path>
                                        <text
                                            class="wheel-label"
                                            x=format!("{tx:.1}")
                                            y=format!("{ty:.1}")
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
                        class="wheel-hub"
                        cx="130"
                        cy="130"
                        r="20"
                        stroke-width="2.5"
                    ></circle>
                    <circle class="wheel-hub-dot" cx="130" cy="130" r="6"></circle>
                </svg>
            </div>
        </div>
    }
}

#[allow(non_snake_case)]
pub fn GamesPage() -> impl IntoView {
    let (active_game, set_active_game) = signal(GameKind::Dice);
    let (visual_style, set_visual_style) = signal(VisualStyle::Cube3D);
    let (loading, set_loading) = signal(false);
    let (error, set_error) = signal(None::<String>);
    // 三款游戏各自独立保存结果记录
    let (dice_cards, set_dice_cards) = signal(Vec::<CardData>::new());
    let (coin_cards, set_coin_cards) = signal(Vec::<CardData>::new());
    let (wheel_cards, set_wheel_cards) = signal(Vec::<CardData>::new());

    // 弹窗动画状态
    let (dice_stage, set_dice_stage) = signal(DiceStageState::default());
    let (coin_stage, set_coin_stage) = signal(CoinStageState::default());
    let skip_anim = RwSignal::new(false);

    // 1. 投掷骰子状态
    let (dice_count, set_dice_count) = signal(1usize);
    let (dice_values, set_dice_values) = signal(default_dice_values(1));

    // 2. 投掷硬币状态
    let (coin_count, set_coin_count) = signal(1usize);
    let (coin_style, set_coin_style) = signal(CoinStyle::Classic);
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
        let initial_vals = {
            let mut v = dice_values.get();
            if v.len() != count {
                v = default_dice_values(count);
            }
            v
        };
        set_loading.set(true);
        set_error.set(None);
        skip_anim.set(false);
        set_dice_values.set(initial_vals.clone());
        set_dice_stage.set(DiceStageState {
            open: true,
            phase: DiceStagePhase::Covering,
            count,
            values: initial_vals,
            serial_number: None,
        });

        // 扣盅完成后自动进入摇晃阶段，与 API 请求并发执行，零额外等待延迟
        spawn_local(async move {
            wait_or_skip(DICE_COVER_MS, skip_anim).await;
            set_dice_stage.update(|s| {
                if s.open && s.phase == DiceStagePhase::Covering {
                    s.phase = DiceStagePhase::Shaking;
                }
            });
        });

        spawn_local(async move {
            let started_at = js_sys::Date::now();
            let mut cooldown_ms = 0u32;
            match generate_signed_integers(count, 1, 6, true).await {
                Ok(resp) => {
                    cooldown_ms = resp.advisory_delay.min(1500) as u32;
                    let rolls = extract_i64s(&resp);
                    let elapsed = (js_sys::Date::now() - started_at).max(0.0) as u32;
                    if elapsed < DICE_MIN_TOTAL_MS {
                        wait_or_skip(DICE_MIN_TOTAL_MS - elapsed, skip_anim).await;
                    }

                    if !skip_anim.get_untracked() {
                        set_dice_stage.set(DiceStageState {
                            open: true,
                            phase: DiceStagePhase::Lifting,
                            count,
                            values: rolls.clone(),
                            serial_number: Some(resp.serial_number),
                        });
                        wait_or_skip(DICE_LIFT_MS, skip_anim).await;
                    }

                    let skipped = skip_anim.get_untracked();
                    set_dice_stage.set(DiceStageState {
                        open: !skipped,
                        phase: DiceStagePhase::Done,
                        count,
                        values: rolls.clone(),
                        serial_number: Some(resp.serial_number),
                    });

                    let headline = format_dice_result(&rolls);
                    set_dice_values.set(rolls.clone());
                    set_dice_cards.update(|cs| {
                        cs.insert(
                            0,
                            CardData {
                                index: cs.len() + 1,
                                headline,
                                meta: format!(
                                    "{count} 颗六面骰 · 完成 {} · 序列号 {}",
                                    format_completion_time(&resp.completion_time),
                                    resp.serial_number
                                ),
                                signatures: vec![SignatureItem {
                                    label: None,
                                    value: resp.signature,
                                }],
                                visual: CardVisual::Dice(rolls),
                                badge: String::from("投掷骰子"),
                                expanded: false,
                                copied: false,
                            },
                        );
                    });
                }
                Err(e) => {
                    set_dice_stage.set(DiceStageState::default());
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

    let flip_coin = move || {
        if loading.get() {
            return;
        }
        let count = coin_count.get();
        let chosen_coin_style = coin_style.get();
        set_loading.set(true);
        set_error.set(None);
        skip_anim.set(false);
        set_coin_values.update(|v| v.resize(count, None));
        set_coin_stage.set(CoinStageState {
            open: true,
            phase: CoinStagePhase::Flicking,
            count,
            values: vec![None; count],
            serial_number: None,
        });

        // 拇指弹起后自动进入空中高抛旋转阶段，与 API 请求并发执行
        spawn_local(async move {
            wait_or_skip(COIN_FLICK_MS, skip_anim).await;
            set_coin_stage.update(|s| {
                if s.open && s.phase == CoinStagePhase::Flicking {
                    s.phase = CoinStagePhase::Tossing;
                }
            });
        });

        spawn_local(async move {
            let started_at = js_sys::Date::now();
            let mut cooldown_ms = 0u32;
            match generate_signed_integers(count, 0, 1, true).await {
                Ok(resp) => {
                    cooldown_ms = resp.advisory_delay.min(1500) as u32;
                    let flips = extract_i64s(&resp);
                    let flips_opt: Vec<Option<i64>> = flips.iter().copied().map(Some).collect();
                    let elapsed = (js_sys::Date::now() - started_at).max(0.0) as u32;
                    if elapsed < COIN_MIN_TOTAL_MS {
                        wait_or_skip(COIN_MIN_TOTAL_MS - elapsed, skip_anim).await;
                    }

                    if !skip_anim.get_untracked() {
                        set_coin_stage.set(CoinStageState {
                            open: true,
                            phase: CoinStagePhase::Landing,
                            count,
                            values: flips_opt.clone(),
                            serial_number: Some(resp.serial_number),
                        });
                        wait_or_skip(COIN_LAND_MS, skip_anim).await;
                    }

                    let skipped = skip_anim.get_untracked();
                    set_coin_stage.set(CoinStageState {
                        open: !skipped,
                        phase: CoinStagePhase::Done,
                        count,
                        values: flips_opt.clone(),
                        serial_number: Some(resp.serial_number),
                    });

                    let headline = format_coin_result(&flips);
                    set_coin_values.set(flips_opt);
                    set_coin_cards.update(|cs| {
                        cs.insert(
                            0,
                            CardData {
                                index: cs.len() + 1,
                                headline,
                                meta: format!(
                                    "{count} 枚{} · 完成 {} · 序列号 {}",
                                    chosen_coin_style.label(),
                                    format_completion_time(&resp.completion_time),
                                    resp.serial_number
                                ),
                                signatures: vec![SignatureItem {
                                    label: None,
                                    value: resp.signature,
                                }],
                                visual: CardVisual::Coins {
                                    flips,
                                    coin_style: chosen_coin_style,
                                },
                                badge: String::from("投掷硬币"),
                                expanded: false,
                                copied: false,
                            },
                        );
                    });
                }
                Err(e) => {
                    set_coin_stage.set(CoinStageState::default());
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
                    set_wheel_cards.update(|cs| {
                        cs.insert(
                            0,
                            CardData {
                                index: cs.len() + 1,
                                headline: winner,
                                meta: format!(
                                    "选项 #{}/{} · 完成 {} · 序列号 {}",
                                    idx + 1,
                                    options.len(),
                                    format_completion_time(&resp.completion_time),
                                    resp.serial_number
                                ),
                                signatures: vec![SignatureItem {
                                    label: None,
                                    value: resp.signature,
                                }],
                                visual: CardVisual::Text,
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
                    "骰子"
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
                    "硬币"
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
                    "转盘"
                </button>
            </div>

            <div class="card form">
                {move || match active_game.get() {
                    GameKind::Dice => view! {
                        <div class="game-stage">
                            <div class="dice-grid">
                                {move || {
                                    let style = visual_style.get();
                                    dice_values
                                        .get()
                                        .into_iter()
                                        .map(|v| render_die(v, false, false, style))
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

                        <div class="game-controls-grid">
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
                                                    set_dice_values.set(default_dice_values(n));
                                                }
                                            >
                                                {format!("{n} 颗")}
                                            </button>
                                        }
                                    }).collect_view()}
                                </div>
                            </div>

                            <div class="field">
                                <label>"展示样式"</label>
                                <div class="pill-group">
                                    <button
                                        class="pill-btn"
                                        class:active=move || visual_style.get() == VisualStyle::Flat2D
                                        on:click=move |_| set_visual_style.set(VisualStyle::Flat2D)
                                    >
                                        "2D 平面"
                                    </button>
                                    <button
                                        class="pill-btn"
                                        class:active=move || visual_style.get() == VisualStyle::Cube3D
                                        on:click=move |_| set_visual_style.set(VisualStyle::Cube3D)
                                    >
                                        "3D 立体"
                                    </button>
                                </div>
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
                            {move || if !dice_cards.get().is_empty() {
                                view! {
                                    <button
                                        class="btn btn-ghost"
                                        disabled=move || loading.get()
                                        on:click=move |_| set_dice_cards.set(Vec::new())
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
                                    let style = visual_style.get();
                                    let c_style = coin_style.get();
                                    coin_values
                                        .get()
                                        .into_iter()
                                        .map(|v| render_coin(v, false, false, style, c_style))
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

                        <div class="game-controls-grid">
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

                            <div class="field">
                                <label>"展示样式"</label>
                                <div class="pill-group">
                                    <button
                                        class="pill-btn"
                                        class:active=move || visual_style.get() == VisualStyle::Flat2D
                                        on:click=move |_| set_visual_style.set(VisualStyle::Flat2D)
                                    >
                                        "2D 平面"
                                    </button>
                                    <button
                                        class="pill-btn"
                                        class:active=move || visual_style.get() == VisualStyle::Cube3D
                                        on:click=move |_| set_visual_style.set(VisualStyle::Cube3D)
                                    >
                                        "3D 立体"
                                    </button>
                                </div>
                            </div>
                        </div>

                        <div class="field">
                            <label>"硬币样式"</label>
                            <div class="pill-group">
                                {CoinStyle::ALL.into_iter().map(|cs| {
                                    view! {
                                        <button
                                            class="pill-btn"
                                            class:active=move || coin_style.get() == cs
                                            disabled=move || loading.get()
                                            on:click=move |_| set_coin_style.set(cs)
                                        >
                                            {cs.label()}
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
                            {move || if !coin_cards.get().is_empty() {
                                view! {
                                    <button
                                        class="btn btn-ghost"
                                        disabled=move || loading.get()
                                        on:click=move |_| set_coin_cards.set(Vec::new())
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
                            {move || if !wheel_cards.get().is_empty() {
                                view! {
                                    <button
                                        class="btn btn-ghost"
                                        disabled=move || loading.get()
                                        on:click=move |_| set_wheel_cards.set(Vec::new())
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

            {dice_stage_modal(dice_stage, set_dice_stage, skip_anim, visual_style)}
            {coin_stage_modal(coin_stage, set_coin_stage, skip_anim, visual_style, coin_style)}

            {move || {
                let (cur_cards, cur_set_cards, title, empty_hint) = match active_game.get() {
                    GameKind::Dice => (
                        dice_cards,
                        set_dice_cards,
                        "骰子记录",
                        "投掷骰子试试看！\n每次点数均经 RANDOM.ORG 大气随机数接口签名生成",
                    ),
                    GameKind::Coin => (
                        coin_cards,
                        set_coin_cards,
                        "硬币记录",
                        "投掷硬币试试看！\n每次正反面均经 RANDOM.ORG 大气随机数接口签名生成",
                    ),
                    GameKind::Wheel => (
                        wheel_cards,
                        set_wheel_cards,
                        "转盘记录",
                        "转动转盘试试看！\n每次命中项均经 RANDOM.ORG 大气随机数接口签名生成",
                    ),
                };

                if cur_cards.get().is_empty() {
                    view! {
                        <div class="card empty-hint">{empty_hint}</div>
                    }
                    .into_any()
                } else {
                    view! {
                        <div class="results">
                            <div class="results-head">
                                <p class="results-count">
                                    {title} " · " <b>{move || cur_cards.get().len().to_string()}</b> " 局"
                                </p>
                            </div>
                            {move || {
                                (0..cur_cards.get().len())
                                    .map(move |i| {
                                        result_card_styled(
                                            cur_cards,
                                            cur_set_cards,
                                            i,
                                            Some(visual_style),
                                        )
                                    })
                                    .collect_view()
                            }}
                        </div>
                    }
                    .into_any()
                }
            }}
        </section>
    }
}
