//! 趣味游戏动画弹窗：
//! 1. 投掷骰子：手握骰盅扣下收起所选数量的骰子 -> 摇晃 -> 开盅揭晓真实结果；
//! 2. 投掷硬币：手部拇指弹硬币 -> 高抛翻转 -> 落地揭晓真实正反面。
//!
//! 所有动画由纯 CSS 确定性关键帧驱动，不使用任何本地伪随机；
//! 最终揭晓的点数 / 正反面 100% 来自 RANDOM.ORG Signed API。

use leptos::prelude::*;

use crate::components::result_card::{VisualStyle, render_coin, render_die};
use crate::util::random_signed::{format_coin_result, format_dice_result};

// ==========================================
// 1. 投掷骰子弹窗（手握骰盅：收盅 -> 摇盅 -> 开盅）
// ==========================================

/// 骰盅动画阶段。
#[derive(Clone, Copy, PartialEq, Eq)]
pub enum DiceStagePhase {
    Idle,
    /// 手持骰盅从上方扣下，将桌面骰子收入盅内。
    Covering,
    /// 手握骰盅摇晃（同时等待 RANDOM.ORG Signed API 返回）。
    Shaking,
    /// 手提起骰盅开盅，露出真实签名结果。
    Lifting,
    /// 揭晓完成，等待用户关闭查看签名卡片。
    Done,
}

/// 骰子弹窗状态（由 `GamesPage` 驱动）。
#[derive(Clone)]
pub struct DiceStageState {
    pub open: bool,
    pub phase: DiceStagePhase,
    pub count: usize,
    pub values: Vec<i64>,
    pub serial_number: Option<u64>,
}

impl Default for DiceStageState {
    fn default() -> Self {
        Self {
            open: false,
            phase: DiceStagePhase::Idle,
            count: 1,
            values: vec![6],
            serial_number: None,
        }
    }
}

/// 矢量手握骰盅图形（手部与骰盅作为一个整体做扣下 / 摇晃 / 开盅动作）。
fn dice_cup_hand_svg() -> impl IntoView {
    view! {
        <svg class="cup-hand-svg" viewBox="0 0 220 190" fill="none" aria-hidden="true">
            <defs>
                <linearGradient id="cupBodyGrad" x1="48" y1="54" x2="152" y2="168" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stop-color="#3b2667"></stop>
                    <stop offset="45%" stop-color="#1e1b4b"></stop>
                    <stop offset="100%" stop-color="#0f172a"></stop>
                </linearGradient>
                <linearGradient id="cupRimGrad" x1="44" y1="0" x2="156" y2="0" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stop-color="#f59e0b"></stop>
                    <stop offset="50%" stop-color="#fde68a"></stop>
                    <stop offset="100%" stop-color="#d97706"></stop>
                </linearGradient>
                <linearGradient id="handSkinGrad" x1="110" y1="12" x2="210" y2="118" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stop-color="#fcd3b6"></stop>
                    <stop offset="65%" stop-color="#f2b28c"></stop>
                    <stop offset="100%" stop-color="#dc8f68"></stop>
                </linearGradient>
                <linearGradient id="handShadeGrad" x1="88" y1="42" x2="165" y2="110" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stop-color="#eab08a"></stop>
                    <stop offset="100%" stop-color="#c97b54"></stop>
                </linearGradient>
            </defs>

            // 摇晃时的动能声波弧线（仅在 is-shaking 阶段由 CSS 显示）
            <g class="shake-waves">
                <path d="M24 88 C14 102 14 122 24 136" stroke="#22d3ee" stroke-width="3" stroke-linecap="round"></path>
                <path d="M12 96 C4 107 4 119 12 130" stroke="#a855f7" stroke-width="2.4" stroke-linecap="round" opacity="0.75"></path>
                <path d="M174 88 C184 102 184 122 174 136" stroke="#22d3ee" stroke-width="3" stroke-linecap="round"></path>
                <path d="M186 96 C194 107 194 119 186 130" stroke="#a855f7" stroke-width="2.4" stroke-linecap="round" opacity="0.75"></path>
            </g>

            // 骰盅主体（倒扣梯形杯体 + 底部金色滚边 + 顶部弧盖）
            <g class="cup-body">
                // 盅内暗底
                <ellipse cx="100" cy="164" rx="58" ry="13" fill="#090d1a" stroke="url(#cupRimGrad)" stroke-width="3"></ellipse>
                // 盅身
                <path
                    d="M58 60 C58 51 142 51 142 60 L158 162 C158 171 42 171 42 162 Z"
                    fill="url(#cupBodyGrad)"
                    stroke="rgba(196, 181, 253, 0.35)"
                    stroke-width="1.5"
                ></path>
                // 盅身左侧高光
                <path
                    d="M66 66 L54 156"
                    stroke="rgba(255,255,255,0.22)"
                    stroke-width="5"
                    stroke-linecap="round"
                ></path>
                // 盅身腰线金饰
                <path
                    d="M52 106 Q100 116 148 106"
                    stroke="url(#cupRimGrad)"
                    stroke-width="2.6"
                    fill="none"
                    opacity="0.85"
                ></path>
                // 盅顶（倒扣后的底面）
                <ellipse cx="100" cy="60" rx="42" ry="11" fill="#2e215c" stroke="url(#cupRimGrad)" stroke-width="2.2"></ellipse>
            </g>

            // 握住骰盅的手（从右上方伸出，手掌盖住盅顶，手指自然扣住盅壁）
            <g class="cup-hand">
                // 手腕与前臂
                <path
                    d="M156 16 L216 42 L202 88 L142 64 Z"
                    fill="url(#handSkinGrad)"
                ></path>
                // 袖口装饰（极光深蓝袖口）
                <path
                    d="M188 28 L220 42 L206 90 L174 76 Z"
                    fill="#1e293b"
                    stroke="#38bdf8"
                    stroke-width="2"
                ></path>
                // 手背与掌心覆盖盅顶
                <path
                    d="M90 42 C108 30 144 30 162 46 C172 56 170 76 156 84 L112 82 C96 80 82 56 90 42 Z"
                    fill="url(#handSkinGrad)"
                ></path>
                // 四指扣在骰盅前侧
                <rect x="74" y="54" width="38" height="13" rx="6.5" transform="rotate(-10 74 54)" fill="url(#handSkinGrad)" stroke="#c97b54" stroke-width="1.2"></rect>
                <rect x="72" y="69" width="42" height="13.5" rx="6.7" transform="rotate(-6 72 69)" fill="url(#handSkinGrad)" stroke="#c97b54" stroke-width="1.2"></rect>
                <rect x="76" y="84" width="38" height="13" rx="6.5" transform="rotate(-2 76 84)" fill="url(#handShadeGrad)" stroke="#b86b46" stroke-width="1.2"></rect>
                // 拇指扣住右侧盅壁
                <path
                    d="M138 66 C152 68 158 84 146 96 C138 103 126 98 124 88 C123 78 130 65 138 66 Z"
                    fill="url(#handSkinGrad)"
                    stroke="#c97b54"
                    stroke-width="1.2"
                ></path>
            </g>
        </svg>
    }
}

/// 渲染投掷骰子弹窗（仅在 `stage.open == true` 时挂载）。
pub fn dice_stage_modal(
    stage: ReadSignal<DiceStageState>,
    set_stage: WriteSignal<DiceStageState>,
    skip_anim: RwSignal<bool>,
    visual_style: ReadSignal<VisualStyle>,
) -> impl IntoView {
    let close_if_done = move |_| {
        if stage.get_untracked().phase == DiceStagePhase::Done {
            set_stage.update(|s| s.open = false);
        }
    };

    view! {
        {move || {
            if !stage.get().open {
                return ().into_any();
            }

            view! {
                <div
                    class="modal-backdrop"
                    role="dialog"
                    aria-modal="true"
                    aria-label="骰盅摇骰动画"
                    on:click=close_if_done
                >
                    <div
                        class="card modal-dialog game-modal dice-modal"
                        class:is-covering=move || stage.get().phase == DiceStagePhase::Covering
                        class:is-shaking=move || stage.get().phase == DiceStagePhase::Shaking
                        class:is-lifting=move || stage.get().phase == DiceStagePhase::Lifting
                        class:is-done=move || stage.get().phase == DiceStagePhase::Done
                        on:click=|ev| ev.stop_propagation()
                    >
                        <div class="stage-head">
                            <div class="stage-title-wrap">
                                <h2 class="stage-title">
                                    {move || format!("真随机骰盅 · {} 颗六面骰", stage.get().count)}
                                </h2>
                                <span class="stage-status">
                                    <span class="status-dot"></span>
                                    {move || {
                                        let s = stage.get();
                                        match s.phase {
                                            DiceStagePhase::Idle => "准备就绪".to_string(),
                                            DiceStagePhase::Covering => "扣盅收拢骰子…".to_string(),
                                            DiceStagePhase::Shaking => "摇晃骰盅 · 采集大气噪声中…".to_string(),
                                            DiceStagePhase::Lifting => "开盅揭晓点数…".to_string(),
                                            DiceStagePhase::Done => match s.serial_number {
                                                Some(sn) => format!("开盅完成 · 序列号 #{sn}"),
                                                None => "开盅完成".to_string(),
                                            },
                                        }
                                    }}
                                </span>
                            </div>

                            {move || {
                                let phase = stage.get().phase;
                                if phase != DiceStagePhase::Done && phase != DiceStagePhase::Idle {
                                    view! {
                                        <button
                                            class="btn btn-ghost btn-sm"
                                            on:click=move |_| skip_anim.set(true)
                                        >
                                            "跳过动画"
                                        </button>
                                    }
                                    .into_any()
                                } else {
                                    view! {
                                        <button
                                            class="btn btn-ghost btn-sm"
                                            on:click=move |_| set_stage.update(|s| s.open = false)
                                        >
                                            "关闭"
                                        </button>
                                    }
                                    .into_any()
                                }
                            }}
                        </div>

                        <div class="dice-arena">
                            // 桌面托盘
                            <div class="arena-tray" aria-hidden="true"></div>

                            // 桌面上的骰子（与用户所选数量一致）
                            <div class="arena-dice-layer">
                                {move || {
                                    let s = stage.get();
                                    let style = visual_style.get();
                                    let compact = s.count >= 5;
                                    s.values
                                        .into_iter()
                                        .map(|v| render_die(v, false, compact, style))
                                        .collect_view()
                                }}
                            </div>

                            // 手握骰盅层（扣下 -> 摇晃 -> 开盅抬起）
                            <div class="cup-hand-rig">
                                {dice_cup_hand_svg()}
                            </div>
                        </div>

                        <p class="modal-readout">
                            {move || {
                                let s = stage.get();
                                match s.phase {
                                    DiceStagePhase::Done => {
                                        format!("开盅结果：{}", format_dice_result(&s.values))
                                    }
                                    DiceStagePhase::Lifting => "正在开盅…".to_string(),
                                    DiceStagePhase::Shaking => "骰子在盅内翻滚碰撞中…".to_string(),
                                    _ => format!("已将 {} 颗骰子收入骰盅", s.count),
                                }
                            }}
                        </p>

                        <div class="modal-foot">
                            {move || {
                                if stage.get().phase == DiceStagePhase::Done {
                                    view! {
                                        <span class="modal-hint">"结果已附带 RANDOM.ORG 数字签名并置顶保存"</span>
                                        <button
                                            class="btn btn-primary btn-sm"
                                            on:click=move |_| set_stage.update(|s| s.open = false)
                                        >
                                            "完成 · 查看签名卡片"
                                        </button>
                                    }
                                    .into_any()
                                } else {
                                    view! {
                                        <span class="modal-hint">"点数 100% 实时来自 RANDOM.ORG 大气噪声接口"</span>
                                    }
                                    .into_any()
                                }
                            }}
                        </div>
                    </div>
                </div>
            }
            .into_any()
        }}
    }
}

// ==========================================
// 2. 投掷硬币弹窗（手弹硬币 -> 高抛翻转 -> 落地结果）
// ==========================================

/// 硬币抛掷动画阶段。
#[derive(Clone, Copy, PartialEq, Eq)]
pub enum CoinStagePhase {
    Idle,
    /// 手部大拇指蓄力并弹起硬币。
    Flicking,
    /// 硬币高抛在空中高速旋转（同时等待 RANDOM.ORG Signed API 返回）。
    Tossing,
    /// 硬币从空中回落弹跳并定格到真实正反面。
    Landing,
    /// 落地完成，展示真实签名结果。
    Done,
}

/// 硬币弹窗状态（由 `GamesPage` 驱动）。
#[derive(Clone)]
pub struct CoinStageState {
    pub open: bool,
    pub phase: CoinStagePhase,
    pub count: usize,
    pub values: Vec<Option<i64>>,
    pub serial_number: Option<u64>,
}

impl Default for CoinStageState {
    fn default() -> Self {
        Self {
            open: false,
            phase: CoinStagePhase::Idle,
            count: 1,
            values: vec![None],
            serial_number: None,
        }
    }
}

/// 矢量弹硬币手势（拳心微握 + 可独立弹起的拇指 + 弹射火花）。
fn coin_flick_hand_svg() -> impl IntoView {
    view! {
        <svg class="flick-hand-svg" viewBox="0 0 220 130" fill="none" aria-hidden="true">
            <defs>
                <linearGradient id="flickSkin" x1="40" y1="30" x2="180" y2="120" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stop-color="#fcd3b6"></stop>
                    <stop offset="60%" stop-color="#f2b28c"></stop>
                    <stop offset="100%" stop-color="#d98b63"></stop>
                </linearGradient>
                <linearGradient id="flickShade" x1="60" y1="60" x2="150" y2="115" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stop-color="#e7a67d"></stop>
                    <stop offset="100%" stop-color="#c4754d"></stop>
                </linearGradient>
            </defs>

            // 拇指弹射瞬间的光弧火花
            <g class="flick-sparks">
                <path d="M98 24 L92 10" stroke="#fbbf24" stroke-width="2.8" stroke-linecap="round"></path>
                <path d="M112 20 L114 5" stroke="#22d3ee" stroke-width="2.8" stroke-linecap="round"></path>
                <path d="M126 25 L134 12" stroke="#a855f7" stroke-width="2.8" stroke-linecap="round"></path>
            </g>

            // 拳部与手腕（从右下方伸入）
            <g class="flick-palm">
                // 袖口
                <path
                    d="M168 62 L218 76 L208 126 L156 112 Z"
                    fill="#1e293b"
                    stroke="#38bdf8"
                    stroke-width="2"
                ></path>
                // 手腕
                <path
                    d="M132 58 L174 68 L162 114 L120 104 Z"
                    fill="url(#flickSkin)"
                ></path>
                // 握起的食指托台（硬币弹起前的支撑面）
                <path
                    d="M72 56 C72 44 128 42 142 56 C152 66 150 96 132 104 L82 102 C66 100 62 72 72 56 Z"
                    fill="url(#flickSkin)"
                    stroke="#c97b54"
                    stroke-width="1.3"
                ></path>
                // 卷曲的中指 / 无名指 / 小指轮廓
                <rect x="68" y="64" width="44" height="13" rx="6.5" fill="url(#flickShade)" stroke="#b86b46" stroke-width="1.1"></rect>
                <rect x="70" y="78" width="42" height="12.5" rx="6.2" fill="url(#flickShade)" stroke="#b86b46" stroke-width="1.1"></rect>
                <rect x="76" y="91" width="36" height="11.5" rx="5.7" fill="url(#flickShade)" stroke="#b86b46" stroke-width="1.1"></rect>
            </g>

            // 独立可旋转的大拇指（执行“弹”的动作）
            <g class="flick-thumb">
                <path
                    d="M94 64 C90 48 102 32 114 34 C126 36 128 54 118 68 C110 76 96 74 94 64 Z"
                    fill="url(#flickSkin)"
                    stroke="#c97b54"
                    stroke-width="1.4"
                ></path>
                // 指甲高光
                <ellipse cx="110" cy="43" rx="5" ry="6.5" transform="rotate(14 110 43)" fill="rgba(255,255,255,0.5)"></ellipse>
            </g>
        </svg>
    }
}

/// 渲染投掷硬币弹窗（仅在 `stage.open == true` 时挂载）。
pub fn coin_stage_modal(
    stage: ReadSignal<CoinStageState>,
    set_stage: WriteSignal<CoinStageState>,
    skip_anim: RwSignal<bool>,
    visual_style: ReadSignal<VisualStyle>,
) -> impl IntoView {
    let close_if_done = move |_| {
        if stage.get_untracked().phase == CoinStagePhase::Done {
            set_stage.update(|s| s.open = false);
        }
    };

    view! {
        {move || {
            if !stage.get().open {
                return ().into_any();
            }

            view! {
                <div
                    class="modal-backdrop"
                    role="dialog"
                    aria-modal="true"
                    aria-label="抛硬币动画"
                    on:click=close_if_done
                >
                    <div
                        class="card modal-dialog game-modal coin-modal"
                        class:is-flicking=move || stage.get().phase == CoinStagePhase::Flicking
                        class:is-tossing=move || stage.get().phase == CoinStagePhase::Tossing
                        class:is-landing=move || stage.get().phase == CoinStagePhase::Landing
                        class:is-done=move || stage.get().phase == CoinStagePhase::Done
                        on:click=|ev| ev.stop_propagation()
                    >
                        <div class="stage-head">
                            <div class="stage-title-wrap">
                                <h2 class="stage-title">
                                    {move || format!("真随机抛硬币 · {} 枚", stage.get().count)}
                                </h2>
                                <span class="stage-status">
                                    <span class="status-dot"></span>
                                    {move || {
                                        let s = stage.get();
                                        match s.phase {
                                            CoinStagePhase::Idle => "准备就绪".to_string(),
                                            CoinStagePhase::Flicking => "拇指蓄力弹起硬币…".to_string(),
                                            CoinStagePhase::Tossing => "硬币高抛旋转 · 采集大气噪声中…".to_string(),
                                            CoinStagePhase::Landing => "硬币落地定格中…".to_string(),
                                            CoinStagePhase::Done => match s.serial_number {
                                                Some(sn) => format!("落地完成 · 序列号 #{sn}"),
                                                None => "落地完成".to_string(),
                                            },
                                        }
                                    }}
                                </span>
                            </div>

                            {move || {
                                let phase = stage.get().phase;
                                if phase != CoinStagePhase::Done && phase != CoinStagePhase::Idle {
                                    view! {
                                        <button
                                            class="btn btn-ghost btn-sm"
                                            on:click=move |_| skip_anim.set(true)
                                        >
                                            "跳过动画"
                                        </button>
                                    }
                                    .into_any()
                                } else {
                                    view! {
                                        <button
                                            class="btn btn-ghost btn-sm"
                                            on:click=move |_| set_stage.update(|s| s.open = false)
                                        >
                                            "关闭"
                                        </button>
                                    }
                                    .into_any()
                                }
                            }}
                        </div>

                        <div class="coin-arena">
                            // 落地光环桌面
                            <div class="coin-pad" aria-hidden="true"></div>

                            // 空中 / 落地硬币层（与用户所选数量 1 / 3 / 5 一致）
                            <div class="arena-coins-layer">
                                {move || {
                                    let s = stage.get();
                                    let style = visual_style.get();
                                    let compact = s.count >= 5;
                                    let tossing = s.phase == CoinStagePhase::Tossing;
                                    s.values
                                        .into_iter()
                                        .enumerate()
                                        .map(|(idx, val)| {
                                            let delay = format!("--coin-i: {idx};");
                                            // 高抛阶段显示金色初始面以便 3D 翻转清晰可见
                                            let display_side = if tossing && val.is_none() {
                                                Some(1)
                                            } else {
                                                val
                                            };
                                            view! {
                                                <div class="toss-coin-slot" style=delay>
                                                    {render_coin(display_side, tossing, compact, style)}
                                                </div>
                                            }
                                        })
                                        .collect_view()
                                }}
                            </div>

                            // 底部弹硬币手势
                            <div class="flick-hand-rig">
                                {coin_flick_hand_svg()}
                            </div>
                        </div>

                        <p class="modal-readout">
                            {move || {
                                let s = stage.get();
                                match s.phase {
                                    CoinStagePhase::Done => {
                                        let nums: Vec<i64> = s.values.into_iter().flatten().collect();
                                        format!("落地结果：{}", format_coin_result(&nums))
                                    }
                                    CoinStagePhase::Landing => "硬币落定中…".to_string(),
                                    CoinStagePhase::Tossing => "硬币正在空中高速翻转…".to_string(),
                                    _ => format!("准备弹出 {} 枚硬币", s.count),
                                }
                            }}
                        </p>

                        <div class="modal-foot">
                            {move || {
                                if stage.get().phase == CoinStagePhase::Done {
                                    view! {
                                        <span class="modal-hint">"结果已附带 RANDOM.ORG 数字签名并置顶保存"</span>
                                        <button
                                            class="btn btn-primary btn-sm"
                                            on:click=move |_| set_stage.update(|s| s.open = false)
                                        >
                                            "完成 · 查看签名卡片"
                                        </button>
                                    }
                                    .into_any()
                                } else {
                                    view! {
                                        <span class="modal-hint">"正反面 100% 实时来自 RANDOM.ORG 大气噪声接口"</span>
                                    }
                                    .into_any()
                                }
                            }}
                        </div>
                    </div>
                </div>
            }
            .into_any()
        }}
    }
}
