//! 功能三：真随机游戏（投掷骰子 / 投掷硬币 / 幸运转盘 / 抽卡 / 手指游戏）。
//!
//! 所有随机结果 100% 通过 `/api/random` 调用 RANDOM.ORG Signed API 获取，
//! 零本地伪随机数，每次结果均附带可验证的数字签名卡片。

use leptos::prelude::*;
use leptos::task::spawn_local;

use crate::components::card_draw::{
    CardBackStyle, CardPhase, card_options_modal, default_card_rows, measure_card_offsets,
    render_draw_card,
};
use crate::components::finger_game::finger_arena_modal;
use crate::components::game_stage::{
    CoinStagePhase, CoinStageState, DiceStagePhase, DiceStageState, coin_stage_modal,
    dice_stage_modal,
};
use crate::components::result_card::{
    CardData, CardVisual, CoinStyle, SignatureItem, VisualStyle, render_coin, render_die,
    result_card_styled,
};
use crate::util::random_signed::{
    WheelOption, apply_card_order, build_wheel_slices, extract_i64s, format_coin_result,
    format_completion_time, format_dice_result, format_weight_percent, generate_signed_integer,
    generate_signed_integers, pick_weighted_option, validate_wheel_options, wheel_repeat_factor,
    wheel_target_angle_for_slice,
};
use crate::util::sleep_ms;

/// 支持的五款小游戏。
#[derive(Clone, Copy, PartialEq, Eq)]
enum GameKind {
    Dice,
    Coin,
    Wheel,
    Card,
    Finger,
}

impl GameKind {
    const ALL: [GameKind; 5] = [
        GameKind::Dice,
        GameKind::Coin,
        GameKind::Wheel,
        GameKind::Card,
        GameKind::Finger,
    ];

    fn label(self) -> &'static str {
        match self {
            GameKind::Dice => "骰子",
            GameKind::Coin => "硬币",
            GameKind::Wheel => "转盘",
            GameKind::Card => "抽卡",
            GameKind::Finger => "手指",
        }
    }
}

/// 当局洗牌的 RANDOM.ORG 签名元数据（待用户翻牌后写入结果记录）。
#[derive(Clone)]
struct CardRoundMeta {
    signature: String,
    completion_time: String,
    serial_number: u64,
    back_style: CardBackStyle,
}

/// 转盘外观样式。
#[derive(Clone, Copy, PartialEq, Eq, Default)]
enum WheelStyle {
    #[default]
    Aurora,
    Carnival,
    Neon,
    Pastel,
    Guofeng,
}

impl WheelStyle {
    const ALL: [WheelStyle; 5] = [
        WheelStyle::Aurora,
        WheelStyle::Carnival,
        WheelStyle::Neon,
        WheelStyle::Pastel,
        WheelStyle::Guofeng,
    ];

    fn label(self) -> &'static str {
        match self {
            WheelStyle::Aurora => "极光",
            WheelStyle::Carnival => "嘉年华",
            WheelStyle::Neon => "霓虹",
            WheelStyle::Pastel => "马卡龙",
            WheelStyle::Guofeng => "国风",
        }
    }

    fn css_class(self) -> &'static str {
        match self {
            WheelStyle::Aurora => "wheel-style-aurora",
            WheelStyle::Carnival => "wheel-style-carnival",
            WheelStyle::Neon => "wheel-style-neon",
            WheelStyle::Pastel => "wheel-style-pastel",
            WheelStyle::Guofeng => "wheel-style-guofeng",
        }
    }
}

/// 弹窗编辑用的稳定行结构（通过 `id` 复用 DOM，避免输入时输入框失焦）。
#[derive(Clone, PartialEq, Eq)]
struct WheelRow {
    id: usize,
    opt: WheelOption,
}

/// 转盘默认选项（每项默认权重为 1）。
fn default_wheel_rows(start_id: usize) -> Vec<WheelRow> {
    ["火锅", "烧烤", "日料", "拉面", "轻食", "家常菜"]
        .into_iter()
        .enumerate()
        .map(|(i, s)| WheelRow {
            id: start_id + i,
            opt: WheelOption {
                label: s.to_string(),
                weight: 1,
            },
        })
        .collect()
}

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

/// 抽卡收牌聚拢时长（毫秒）。
const CARD_GATHER_MS: u32 = 420;

/// 抽卡中央牌堆洗牌最短展示时长（毫秒，对应 2 轮 480ms 交错洗牌周期）。
const CARD_SHUFFLE_MS: u32 = 960;

/// 抽卡单张发牌飞行时长与相邻牌间隔（毫秒）。
const CARD_DEAL_BASE_MS: u32 = 440;
const CARD_DEAL_STEP_MS: u32 = 65;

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

/// 渲染 SVG 幸运转盘（按权重比例分配扇区面积，并自动展开至至少 5 个交替分区）。
/// 保持 `<svg>` 节点常驻挂载，仅响应式更新 `transform` 与扇区内容，确保 CSS 旋转减速过渡流畅生效。
fn render_wheel(
    wheel_rows: ReadSignal<Vec<WheelRow>>,
    wheel_angle: ReadSignal<f64>,
    wheel_waiting: ReadSignal<bool>,
    wheel_style: ReadSignal<WheelStyle>,
) -> impl IntoView {
    let cx = 130.0_f64;
    let cy = 130.0_f64;
    let r = 118.0_f64;
    let label_r = 76.0_f64;

    view! {
        <div class=move || format!("wheel-wrap {}", wheel_style.get().css_class())>
            <div class="wheel-pointer" aria-hidden="true"></div>
            <div class="wheel-ring" class:is-waiting=move || wheel_waiting.get()>
                <svg
                    class="wheel-svg"
                    viewBox="0 0 260 260"
                    style=move || format!("transform: rotate({:.2}deg);", wheel_angle.get())
                    aria-label="幸运转盘"
                >
                    {move || {
                        let raw: Vec<WheelOption> = wheel_rows
                            .get()
                            .into_iter()
                            .map(|r| r.opt)
                            .collect();
                        let valid = validate_wheel_options(&raw).unwrap_or_else(|_| {
                            vec![
                                WheelOption {
                                    label: "选项 1".into(),
                                    weight: 1,
                                },
                                WheelOption {
                                    label: "选项 2".into(),
                                    weight: 1,
                                },
                            ]
                        });
                        let slices = build_wheel_slices(&valid);
                        slices
                            .iter()
                            .map(|slice| {
                                let slice_deg = slice.end_deg - slice.start_deg;
                                let start_rad = (slice.start_deg - 90.0).to_radians();
                                let end_rad = (slice.end_deg - 90.0).to_radians();
                                let x1 = cx + r * start_rad.cos();
                                let y1 = cy + r * start_rad.sin();
                                let x2 = cx + r * end_rad.cos();
                                let y2 = cy + r * end_rad.sin();
                                let large_arc = if slice_deg > 180.0 { 1 } else { 0 };
                                let path_d = format!(
                                    "M {cx:.2} {cy:.2} L {x1:.2} {y1:.2} A {r:.2} {r:.2} 0 {large_arc} 1 {x2:.2} {y2:.2} Z"
                                );

                                let mid_deg = (slice.start_deg + slice.end_deg) * 0.5 - 90.0;
                                let mid_rad = mid_deg.to_radians();
                                let tx = cx + label_r * mid_rad.cos();
                                let ty = cy + label_r * mid_rad.sin();
                                let text_rot =
                                    format!("rotate({:.1} {tx:.1} {ty:.1})", mid_deg + 90.0);
                                let slice_class = format!(
                                    "wheel-slice wheel-slice-{}",
                                    slice.option_index % WHEEL_COLOR_SLOTS
                                );
                                let max_chars = if slice_deg < 24.0 { 3 } else { 6 };
                                let font_size = if slice_deg < 24.0 { "10" } else { "12" };
                                let text = truncate_label(&slice.label, max_chars);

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
                                            font-size=font_size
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

/// 转盘选项与权重编辑弹窗（每项一行，权重 1–10，尾部实时显示概率）。
fn wheel_options_modal(
    open: ReadSignal<bool>,
    set_open: WriteSignal<bool>,
    wheel_rows: ReadSignal<Vec<WheelRow>>,
    set_wheel_rows: WriteSignal<Vec<WheelRow>>,
    next_row_id: RwSignal<usize>,
    wheel_style: ReadSignal<WheelStyle>,
    set_wheel_winner: WriteSignal<Option<String>>,
) -> impl IntoView {
    let row_ids = Memo::new(move |_| {
        wheel_rows
            .get()
            .into_iter()
            .map(|r| r.id)
            .collect::<Vec<_>>()
    });

    view! {
        {move || {
            if !open.get() {
                return ().into_any();
            }

            view! {
                <div
                    class="modal-backdrop"
                    role="dialog"
                    aria-modal="true"
                    aria-label="编辑转盘选项与权重"
                    on:click=move |_| set_open.set(false)
                >
                    <div
                        class=move || format!("card modal-dialog wheel-editor-modal {}", wheel_style.get().css_class())
                        on:click=|ev| ev.stop_propagation()
                    >
                        <div class="stage-head">
                            <div class="stage-title-wrap">
                                <h2 class="stage-title">"编辑转盘选项与权重"</h2>
                                <span class="stage-status">
                                    "支持 2–12 项 · 权重 1–10 · 概率按权重实时计算"
                                </span>
                            </div>
                            <button
                                class="btn btn-ghost btn-sm"
                                on:click=move |_| set_open.set(false)
                            >
                                "关闭"
                            </button>
                        </div>

                        <div class="wheel-opt-head" aria-hidden="true">
                            <span>"选项名称"</span>
                            <span class="wheel-opt-head-w">"权重"</span>
                            <span class="wheel-opt-head-p">"概率"</span>
                        </div>

                        <div class="wheel-opt-list">
                            <For
                                each=move || row_ids.get()
                                key=|id| *id
                                children=move |id| {
                                    let initial_label = wheel_rows
                                        .get_untracked()
                                        .iter()
                                        .find(|r| r.id == id)
                                        .map(|r| r.opt.label.clone())
                                        .unwrap_or_default();

                                    view! {
                                        <div class="wheel-opt-row">
                                            <span
                                                class=move || {
                                                    let pos = wheel_rows
                                                        .get()
                                                        .iter()
                                                        .position(|r| r.id == id)
                                                        .unwrap_or(0);
                                                    format!("wheel-opt-dot wheel-dot-{}", pos % WHEEL_COLOR_SLOTS)
                                                }
                                                aria-hidden="true"
                                            ></span>
                                            <input
                                                type="text"
                                                class="input wheel-opt-input"
                                                placeholder="输入选项名称"
                                                prop:value=initial_label
                                                on:input=move |ev| {
                                                    let val = event_target_value(&ev);
                                                    set_wheel_rows.update(|list| {
                                                        if let Some(item) = list.iter_mut().find(|r| r.id == id) {
                                                            item.opt.label = val;
                                                        }
                                                    });
                                                    set_wheel_winner.set(None);
                                                }
                                            />
                                            <div class="weight-stepper" aria-label="权重">
                                                <button
                                                    type="button"
                                                    class="weight-btn"
                                                    disabled=move || {
                                                        wheel_rows
                                                            .get()
                                                            .iter()
                                                            .find(|r| r.id == id)
                                                            .map(|r| r.opt.weight <= 1)
                                                            .unwrap_or(true)
                                                    }
                                                    on:click=move |_| {
                                                        set_wheel_rows.update(|list| {
                                                            if let Some(item) = list.iter_mut().find(|r| r.id == id) {
                                                                item.opt.weight = item.opt.weight.saturating_sub(1).max(1);
                                                            }
                                                        });
                                                        set_wheel_winner.set(None);
                                                    }
                                                >
                                                    "-"
                                                </button>
                                                <span class="weight-val">
                                                    {move || {
                                                        wheel_rows
                                                            .get()
                                                            .iter()
                                                            .find(|r| r.id == id)
                                                            .map(|r| r.opt.weight.to_string())
                                                            .unwrap_or_else(|| "1".to_string())
                                                    }}
                                                </span>
                                                <button
                                                    type="button"
                                                    class="weight-btn"
                                                    disabled=move || {
                                                        wheel_rows
                                                            .get()
                                                            .iter()
                                                            .find(|r| r.id == id)
                                                            .map(|r| r.opt.weight >= 10)
                                                            .unwrap_or(true)
                                                    }
                                                    on:click=move |_| {
                                                        set_wheel_rows.update(|list| {
                                                            if let Some(item) = list.iter_mut().find(|r| r.id == id) {
                                                                item.opt.weight = (item.opt.weight + 1).min(10);
                                                            }
                                                        });
                                                        set_wheel_winner.set(None);
                                                    }
                                                >
                                                    "+"
                                                </button>
                                            </div>
                                            <span class="wheel-opt-prob">
                                                {move || {
                                                    let rows = wheel_rows.get();
                                                    let total_w: u64 = rows
                                                        .iter()
                                                        .filter(|r| !r.opt.label.trim().is_empty())
                                                        .map(|r| r.opt.weight.clamp(1, 10) as u64)
                                                        .sum();
                                                    match rows.iter().find(|r| r.id == id) {
                                                        Some(r) if !r.opt.label.trim().is_empty() => {
                                                            format_weight_percent(r.opt.weight, total_w)
                                                        }
                                                        _ => "0%".to_string(),
                                                    }
                                                }}
                                            </span>
                                            <button
                                                type="button"
                                                class="wheel-opt-del"
                                                title="删除此项"
                                                aria-label="删除此项"
                                                disabled=move || { wheel_rows.get().len() <= 2 }
                                                on:click=move |_| {
                                                    set_wheel_rows.update(|list| {
                                                        if list.len() > 2 {
                                                            list.retain(|r| r.id != id);
                                                        }
                                                    });
                                                    set_wheel_winner.set(None);
                                                }
                                            >
                                                "×"
                                            </button>
                                        </div>
                                    }
                                }
                            />
                        </div>

                        <div class="modal-foot wheel-editor-foot">
                            <div class="wheel-editor-actions">
                                <button
                                    type="button"
                                    class="btn btn-ghost btn-sm"
                                    disabled=move || { wheel_rows.get().len() >= 12 }
                                    on:click=move |_| {
                                        let id = next_row_id.get_untracked();
                                        next_row_id.set(id + 1);
                                        set_wheel_rows.update(|list| {
                                            if list.len() < 12 {
                                                let n = list.len() + 1;
                                                list.push(WheelRow {
                                                    id,
                                                    opt: WheelOption {
                                                        label: format!("选项 {n}"),
                                                        weight: 1,
                                                    },
                                                });
                                            }
                                        });
                                        set_wheel_winner.set(None);
                                    }
                                >
                                    "+ 添加选项"
                                </button>
                                <button
                                    type="button"
                                    class="btn btn-ghost btn-sm"
                                    on:click=move |_| {
                                        let base = next_row_id.get_untracked();
                                        let defaults = default_wheel_rows(base);
                                        next_row_id.set(base + defaults.len());
                                        set_wheel_rows.set(defaults);
                                        set_wheel_winner.set(None);
                                    }
                                >
                                    "恢复默认"
                                </button>
                            </div>
                            <button
                                type="button"
                                class="btn btn-primary btn-sm"
                                on:click=move |_| set_open.set(false)
                            >
                                "完成"
                            </button>
                        </div>
                    </div>
                </div>
            }
            .into_any()
        }}
    }
}

#[allow(non_snake_case)]
pub fn GamesPage() -> impl IntoView {
    let (active_game, set_active_game) = signal(GameKind::Dice);
    let (visual_style, set_visual_style) = signal(VisualStyle::Cube3D);
    let (loading, set_loading) = signal(false);
    let (error, set_error) = signal(None::<String>);
    // 五款游戏各自独立保存结果记录与单调递增 `#` 序号（仅清空记录时重置为 1）
    let (dice_cards, set_dice_cards) = signal(Vec::<CardData>::new());
    let (coin_cards, set_coin_cards) = signal(Vec::<CardData>::new());
    let (wheel_cards, set_wheel_cards) = signal(Vec::<CardData>::new());
    let (draw_cards, set_draw_cards) = signal(Vec::<CardData>::new());
    let (finger_cards, set_finger_cards) = signal(Vec::<CardData>::new());
    let dice_next_index = RwSignal::new(1usize);
    let coin_next_index = RwSignal::new(1usize);
    let wheel_next_index = RwSignal::new(1usize);
    let draw_next_index = RwSignal::new(1usize);
    let finger_next_index = RwSignal::new(1usize);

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
    let initial_rows = default_wheel_rows(0);
    let next_row_id = RwSignal::new(initial_rows.len());
    let (wheel_rows, set_wheel_rows) = signal(initial_rows);
    let (wheel_editor_open, set_wheel_editor_open) = signal(false);
    let (wheel_style, set_wheel_style) = signal(WheelStyle::Aurora);
    let (wheel_angle, set_wheel_angle) = signal(0.0_f64);
    let (wheel_waiting, set_wheel_waiting) = signal(false);
    let (wheel_winner, set_wheel_winner) = signal(None::<String>);

    // 4. 抽卡游戏状态
    let initial_card_rows = default_card_rows(0);
    let card_next_id = RwSignal::new(initial_card_rows.len());
    let (card_rows, set_card_rows) = signal(initial_card_rows);
    let (card_editor_open, set_card_editor_open) = signal(false);
    let (card_back_style, set_card_back_style) = signal(CardBackStyle::Poker);
    let (card_phase, set_card_phase) = signal(CardPhase::Idle);
    let (card_deck, set_card_deck) = signal(Vec::<String>::new());
    let (card_round_meta, set_card_round_meta) = signal(None::<CardRoundMeta>);
    let card_grid_ref = NodeRef::<leptos::html::Div>::new();
    let (card_offsets, set_card_offsets) = signal(Vec::<(f64, f64)>::new());

    let card_display_labels = Signal::derive(move || match card_phase.get() {
        CardPhase::Idle => card_rows
            .get()
            .into_iter()
            .map(|r| r.label.trim().to_string())
            .filter(|s| !s.is_empty())
            .collect::<Vec<_>>(),
        _ => card_deck.get(),
    });
    let card_slot_indices =
        Memo::new(move |_| (0..card_display_labels.get().len()).collect::<Vec<_>>());

    // 5. 手指游戏状态
    let (finger_arena_open, set_finger_arena_open) = signal(false);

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
                        let idx = dice_next_index.get_untracked();
                        dice_next_index.set(idx + 1);
                        cs.insert(
                            0,
                            CardData {
                                index: idx,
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
                        let idx = coin_next_index.get_untracked();
                        coin_next_index.set(idx + 1);
                        cs.insert(
                            0,
                            CardData {
                                index: idx,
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
        let raw_options: Vec<WheelOption> = wheel_rows.get().into_iter().map(|r| r.opt).collect();
        let options = match validate_wheel_options(&raw_options) {
            Ok(list) => list,
            Err(e) => {
                set_error.set(Some(e.to_string()));
                return;
            }
        };
        let total_weight: u64 = options.iter().map(|o| o.weight as u64).sum();
        let slices = build_wheel_slices(&options);
        let repeat = wheel_repeat_factor(options.len()).max(1);

        set_loading.set(true);
        set_error.set(None);
        set_wheel_winner.set(None);
        set_wheel_waiting.set(true);

        spawn_local(async move {
            let started_at = js_sys::Date::now();
            let mut cooldown_ms = 0u32;
            match generate_signed_integer(0, (total_weight - 1) as i64).await {
                Ok(resp) => {
                    cooldown_ms = resp.advisory_delay.min(1500) as u32;
                    let ticket = extract_i64s(&resp)
                        .first()
                        .copied()
                        .unwrap_or(0)
                        .clamp(0, (total_weight - 1) as i64)
                        as u64;
                    let idx = pick_weighted_option(&options, ticket);
                    let winner_opt = &options[idx];
                    let winner = winner_opt.label.clone();
                    let prob = format_weight_percent(winner_opt.weight, total_weight);

                    // 重复展开时用签发票号确定性选择对应副本扇区，零本地伪随机
                    let copy_idx = (ticket as usize) % repeat;
                    let slice_pos = copy_idx * options.len() + idx;
                    let target_slice = &slices[slice_pos.min(slices.len() - 1)];
                    let next_angle =
                        wheel_target_angle_for_slice(wheel_angle.get_untracked(), target_slice);

                    set_wheel_waiting.set(false);
                    set_wheel_angle.set(next_angle);
                    // 等待 CSS 转盘平滑减速落定后再揭晓中奖项并写入签名卡片
                    sleep_ms(WHEEL_SPIN_MS).await;

                    set_wheel_winner.set(Some(winner.clone()));
                    set_wheel_cards.update(|cs| {
                        let idx = wheel_next_index.get_untracked();
                        wheel_next_index.set(idx + 1);
                        cs.insert(
                            0,
                            CardData {
                                index: idx,
                                headline: winner,
                                meta: format!(
                                    "权重 {}/{} ({prob}) · 完成 {} · 序列号 {}",
                                    winner_opt.weight,
                                    total_weight,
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

    let start_card_draw = move || {
        if loading.get() {
            return;
        }
        let options: Vec<String> = card_rows
            .get()
            .into_iter()
            .map(|r| r.label.trim().to_string())
            .filter(|s| !s.is_empty())
            .collect();
        if options.len() < 2 {
            set_error.set(Some("抽卡至少需要 2 个非空选项。".to_string()));
            return;
        }
        if options.len() > 12 {
            set_error.set(Some(format!(
                "抽卡最多支持 12 个选项，当前有 {} 项。",
                options.len()
            )));
            return;
        }
        let n = options.len();
        let chosen_back = card_back_style.get();
        let offsets = measure_card_offsets(&card_grid_ref);
        set_loading.set(true);
        set_error.set(None);
        set_card_round_meta.set(None);
        set_card_offsets.set(offsets);
        set_card_deck.set(options.clone());
        set_card_phase.set(CardPhase::Gathering);

        // 阶段 1 -> 2：先收拢成中央一摞，再进入分切交错洗牌，与 API 请求并发进行
        spawn_local(async move {
            sleep_ms(CARD_GATHER_MS).await;
            if card_phase.get_untracked() == CardPhase::Gathering {
                set_card_phase.set(CardPhase::Shuffling);
            }
        });

        spawn_local(async move {
            let started_at = js_sys::Date::now();
            match generate_signed_integers(n, 0, (n - 1) as i64, false).await {
                Ok(resp) => {
                    let indices = extract_i64s(&resp);
                    let shuffled = apply_card_order(&options, &indices);
                    let min_before_deal = CARD_GATHER_MS + CARD_SHUFFLE_MS;
                    let elapsed = (js_sys::Date::now() - started_at).max(0.0) as u32;
                    if elapsed < min_before_deal {
                        sleep_ms(min_before_deal - elapsed).await;
                    }
                    // 阶段 3：牌堆在中央背面朝上时写入真随机牌序，随后逐张发牌回桌面各槽位
                    set_card_deck.set(shuffled);
                    set_card_round_meta.set(Some(CardRoundMeta {
                        signature: resp.signature,
                        completion_time: resp.completion_time,
                        serial_number: resp.serial_number,
                        back_style: chosen_back,
                    }));
                    set_card_phase.set(CardPhase::Dealing);
                    let deal_ms =
                        CARD_DEAL_BASE_MS + (n.saturating_sub(1) as u32) * CARD_DEAL_STEP_MS;
                    sleep_ms(deal_ms).await;
                    if card_phase.get_untracked() == CardPhase::Dealing {
                        set_card_phase.set(CardPhase::Picking);
                    }
                }
                Err(e) => {
                    set_card_phase.set(CardPhase::Idle);
                    set_error.set(Some(e.to_string()));
                }
            }
            set_loading.set(false);
        });
    };

    let pick_card = move |idx: usize| {
        if card_phase.get_untracked() != CardPhase::Picking {
            return;
        }
        let deck = card_deck.get_untracked();
        let Some(chosen_label) = deck.get(idx).cloned() else {
            return;
        };
        set_card_phase.set(CardPhase::Revealed {
            picked_idx: idx,
            reveal_all: false,
        });

        if let Some(meta) = card_round_meta.get_untracked() {
            set_draw_cards.update(|cs| {
                let idx = draw_next_index.get_untracked();
                draw_next_index.set(idx + 1);
                cs.insert(
                    0,
                    CardData {
                        index: idx,
                        headline: chosen_label,
                        meta: format!(
                            "第 {}/{} 张 · {} · 完成 {} · 序列号 {}",
                            idx + 1,
                            deck.len(),
                            meta.back_style.label(),
                            format_completion_time(&meta.completion_time),
                            meta.serial_number
                        ),
                        signatures: vec![SignatureItem {
                            label: None,
                            value: meta.signature,
                        }],
                        visual: CardVisual::Text,
                        badge: String::from("抽卡"),
                        expanded: false,
                        copied: false,
                    },
                );
            });
        }
    };

    view! {
        <section class="page-inner">
            <div class="page-head">
                <h1 class="page-title">"游戏"</h1>
                <p class="page-sub">"骰子 · 硬币 · 转盘 · 抽卡 · 手指 · 全部结果均由 RANDOM.ORG 大气随机数接口签名生成"</p>
            </div>

            <div class="game-tabs" role="tablist" aria-label="选择游戏">
                {GameKind::ALL
                    .into_iter()
                    .map(|kind| {
                        view! {
                            <button
                                type="button"
                                role="tab"
                                class="game-tab"
                                class:active=move || active_game.get() == kind
                                aria-selected=move || {
                                    if active_game.get() == kind { "true" } else { "false" }
                                }
                                disabled=move || loading.get()
                                on:click=move |_| {
                                    set_active_game.set(kind);
                                    set_error.set(None);
                                }
                            >
                                {kind.label()}
                            </button>
                        }
                    })
                    .collect_view()}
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
                                        on:click=move |_| {
                                            set_dice_cards.set(Vec::new());
                                            dice_next_index.set(1);
                                        }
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
                                        on:click=move |_| {
                                            set_coin_cards.set(Vec::new());
                                            coin_next_index.set(1);
                                        }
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
                            {render_wheel(wheel_rows, wheel_angle, wheel_waiting, wheel_style)}
                            <p class="game-readout">
                                {move || if wheel_waiting.get() {
                                    "正在从大气噪声采样中奖项…".to_string()
                                } else if loading.get() {
                                    "转盘旋转中…".to_string()
                                } else if let Some(w) = wheel_winner.get() {
                                    format!("命中结果：{w}")
                                } else {
                                    "点击下方「编辑选项」配置内容与权重，再开始转动".to_string()
                                }}
                            </p>
                        </div>

                        <div class="game-controls-grid">
                            <div class="field">
                                <label>"转盘选项"</label>
                                <div class="wheel-opt-trigger">
                                    <button
                                        type="button"
                                        class="pill-btn"
                                        disabled=move || loading.get()
                                        on:click=move |_| set_wheel_editor_open.set(true)
                                    >
                                        "编辑选项与权重"
                                    </button>
                                    <span class="wheel-opt-summary">
                                        {move || {
                                            let rows = wheel_rows.get();
                                            let valid: Vec<_> = rows
                                                .iter()
                                                .filter(|r| !r.opt.label.trim().is_empty())
                                                .collect();
                                            let total_w: u64 =
                                                valid.iter().map(|r| r.opt.weight as u64).sum();
                                            format!("{} 项 · 总权重 {total_w}", valid.len())
                                        }}
                                    </span>
                                </div>
                            </div>

                            <div class="field">
                                <label>"转盘样式"</label>
                                <div class="pill-group">
                                    {WheelStyle::ALL.into_iter().map(|ws| {
                                        view! {
                                            <button
                                                type="button"
                                                class="pill-btn"
                                                class:active=move || wheel_style.get() == ws
                                                disabled=move || loading.get()
                                                on:click=move |_| set_wheel_style.set(ws)
                                            >
                                                {ws.label()}
                                            </button>
                                        }
                                    }).collect_view()}
                                </div>
                            </div>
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
                                        on:click=move |_| {
                                            set_wheel_cards.set(Vec::new());
                                            wheel_next_index.set(1);
                                        }
                                    >
                                        "清空记录"
                                    </button>
                                }.into_any()
                            } else {
                                ().into_any()
                            }}
                        </div>
                    }.into_any(),

                    GameKind::Card => view! {
                        <div class="game-stage">
                            <div class="draw-card-grid" node_ref=card_grid_ref>
                                <For
                                    each=move || card_slot_indices.get()
                                    key=|idx| *idx
                                    children=move |idx| {
                                        render_draw_card(
                                            idx,
                                            card_display_labels,
                                            card_back_style,
                                            card_phase,
                                            card_offsets,
                                            pick_card,
                                        )
                                    }
                                />
                            </div>
                            <p class="game-readout">
                                {move || match card_phase.get() {
                                    CardPhase::Gathering => {
                                        "正在将卡牌收拢成叠…".to_string()
                                    }
                                    CardPhase::Shuffling => {
                                        "正在洗牌并从 RANDOM.ORG 获取真随机牌序…".to_string()
                                    }
                                    CardPhase::Dealing => {
                                        "洗牌完成，正在依次发牌…".to_string()
                                    }
                                    CardPhase::Picking => {
                                        "发牌完成！请点击选择一张卡牌翻开".to_string()
                                    }
                                    CardPhase::Revealed { picked_idx, .. } => {
                                        let deck = card_deck.get();
                                        let label = deck
                                            .get(picked_idx)
                                            .cloned()
                                            .unwrap_or_default();
                                        format!("翻开第 {} 张：{label}", picked_idx + 1)
                                    }
                                    CardPhase::Idle => {
                                        "配置卡牌选项与卡背样式后，点击「开始抽卡」收牌洗牌".to_string()
                                    }
                                }}
                            </p>
                        </div>

                        <div class="game-controls-grid">
                            <div class="field">
                                <label>"抽卡选项"</label>
                                <div class="wheel-opt-trigger">
                                    <button
                                        type="button"
                                        class="pill-btn"
                                        disabled=move || loading.get()
                                        on:click=move |_| set_card_editor_open.set(true)
                                    >
                                        "编辑抽卡选项"
                                    </button>
                                    <span class="wheel-opt-summary">
                                        {move || {
                                            let n = card_rows
                                                .get()
                                                .iter()
                                                .filter(|r| !r.label.trim().is_empty())
                                                .count();
                                            format!("{n} 张卡牌")
                                        }}
                                    </span>
                                </div>
                            </div>

                            <div class="field">
                                <label>"卡牌背面"</label>
                                <div class="pill-group">
                                    {CardBackStyle::ALL.into_iter().map(|bs| {
                                        view! {
                                            <button
                                                type="button"
                                                class="pill-btn"
                                                class:active=move || card_back_style.get() == bs
                                                disabled=move || loading.get()
                                                on:click=move |_| set_card_back_style.set(bs)
                                            >
                                                {bs.label()}
                                            </button>
                                        }
                                    }).collect_view()}
                                </div>
                            </div>
                        </div>

                        <div class="row">
                            <button
                                class="btn btn-primary"
                                disabled=move || loading.get()
                                on:click=move |_| start_card_draw()
                            >
                                {move || if loading.get() {
                                    view! { <span class="spinner"></span> "洗牌中…" }.into_any()
                                } else if matches!(card_phase.get(), CardPhase::Revealed { .. }) {
                                    view! { "重新洗牌抽卡" }.into_any()
                                } else {
                                    view! { "开始抽卡" }.into_any()
                                }}
                            </button>
                            {move || match card_phase.get() {
                                CardPhase::Revealed {
                                    picked_idx,
                                    reveal_all,
                                } => view! {
                                    <button
                                        type="button"
                                        class="btn btn-ghost"
                                        on:click=move |_| {
                                            set_card_phase.set(CardPhase::Revealed {
                                                picked_idx,
                                                reveal_all: !reveal_all,
                                            });
                                        }
                                    >
                                        {if reveal_all { "收起其余卡牌" } else { "翻开全部查看" }}
                                    </button>
                                }
                                .into_any(),
                                _ => ().into_any(),
                            }}
                            {move || if !draw_cards.get().is_empty() {
                                    view! {
                                        <button
                                            class="btn btn-ghost"
                                            disabled=move || loading.get()
                                            on:click=move |_| {
                                                set_draw_cards.set(Vec::new());
                                                draw_next_index.set(1);
                                            }
                                        >
                                            "清空记录"
                                        </button>
                                    }.into_any()
                                } else {
                                    ().into_any()
                                }}
                            </div>
                        }.into_any(),

                    GameKind::Finger => view! {
                        <div class="game-stage finger-preview-stage">
                            <div class="finger-preview-graphic" aria-hidden="true">
                                <span class="fp-ring fp-ring-a"></span>
                                <span class="fp-ring fp-ring-b"></span>
                                <span class="fp-ring fp-ring-c"></span>
                            </div>
                            <p class="game-readout">
                                "点击「开始」打开全屏空白区域 · 2 指及以上同时按压屏幕自动开启 3 秒倒计时"
                            </p>
                        </div>

                        <div class="row">
                            <button
                                type="button"
                                class="btn btn-primary"
                                disabled=move || loading.get()
                                on:click=move |_| {
                                    set_error.set(None);
                                    set_finger_arena_open.set(true);
                                }
                            >
                                "开始"
                            </button>
                            {move || if !finger_cards.get().is_empty() {
                                view! {
                                    <button
                                        type="button"
                                        class="btn btn-ghost"
                                        disabled=move || loading.get()
                                        on:click=move |_| {
                                            set_finger_cards.set(Vec::new());
                                            finger_next_index.set(1);
                                        }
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
            {wheel_options_modal(
                wheel_editor_open,
                set_wheel_editor_open,
                wheel_rows,
                set_wheel_rows,
                next_row_id,
                wheel_style,
                set_wheel_winner,
            )}
            {card_options_modal(
                card_editor_open,
                set_card_editor_open,
                card_rows,
                set_card_rows,
                card_next_id,
                move || set_card_phase.set(CardPhase::Idle),
            )}
            {finger_arena_modal(
                finger_arena_open,
                set_finger_arena_open,
                move |mut card| {
                    set_finger_cards.update(|cs| {
                        let idx = finger_next_index.get_untracked();
                        finger_next_index.set(idx + 1);
                        card.index = idx;
                        cs.insert(0, card);
                    });
                },
            )}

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
                    GameKind::Card => (
                        draw_cards,
                        set_draw_cards,
                        "抽卡记录",
                        "开始抽卡试试看！\n每次洗牌次序均经 RANDOM.ORG 大气随机数接口签名生成",
                    ),
                    GameKind::Finger => (
                        finger_cards,
                        set_finger_cards,
                        "手指记录",
                        "点击「开始」进入全屏触控区试试看！\n每次获胜手指均经 RANDOM.ORG 大气随机数接口签名生成",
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
