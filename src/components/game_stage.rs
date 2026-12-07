//! 趣味游戏动画弹窗：
//! 1. 投掷骰子：手握骰盅扣下收起所选数量的骰子 -> 摇晃 -> 开盅揭晓真实结果；
//! 2. 投掷硬币：手部拇指弹硬币 -> 高抛翻转 -> 落地揭晓真实正反面。
//!
//! 所有动画由纯 CSS 确定性关键帧驱动，不使用任何本地伪随机；
//! 最终揭晓的点数 / 正反面 100% 来自 RANDOM.ORG Signed API。

use leptos::prelude::*;

use crate::components::result_card::{
    CoinStyle, VisualStyle, render_coin, render_die, render_die_result,
};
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
            values: vec![1],
            serial_number: None,
        }
    }
}

/// 矢量手握骰盅（扁平赛璐璐插画风：虎口跨过盅顶、远端三指扣住左壁、前景食指与大拇指环抱盅身）。
fn dice_cup_hand_svg() -> impl IntoView {
    view! {
        <svg class="cup-hand-svg" viewBox="0 0 240 175" fill="none" aria-hidden="true">
            <defs>
                <linearGradient id="cupBody" x1="52" y1="80" x2="136" y2="152" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" class="cup-body-1"></stop>
                    <stop offset="52%" class="cup-body-2"></stop>
                    <stop offset="82%" class="cup-body-3"></stop>
                    <stop offset="100%" class="cup-body-4"></stop>
                </linearGradient>
                <linearGradient id="cupGold" x1="50" y1="140" x2="136" y2="150" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" class="cup-gold-1"></stop>
                    <stop offset="35%" class="cup-gold-2"></stop>
                    <stop offset="70%" class="cup-gold-3"></stop>
                    <stop offset="100%" class="cup-gold-4"></stop>
                </linearGradient>
                <linearGradient id="cupSkin" x1="65" y1="58" x2="170" y2="125" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stop-color="#ffc396"></stop>
                    <stop offset="55%" stop-color="#ffb27e"></stop>
                    <stop offset="100%" stop-color="#f59f6c"></stop>
                </linearGradient>
            </defs>

            // 摇晃时的动感速度弧线（仅在 is-shaking 阶段由 CSS 显示）
            <g class="shake-waves" stroke-linecap="round" fill="none">
                <path class="wave-primary" d="M 80 44 C 46 54, 24 82, 24 122" stroke-width="2.4" opacity="0.9"></path>
                <path class="wave-accent" d="M 24 78 C 16 94, 16 112, 21 128" stroke-width="2.2" opacity="0.85"></path>
                <path class="wave-primary" d="M 145 132 C 150 142, 148 153, 138 160" stroke-width="2.2" opacity="0.85"></path>
            </g>

            // 远端扣住骰盅左壁的三根指尖（中指 / 无名指 / 小指依次递减）
            <g stroke="#6b341f" stroke-width="1.2" stroke-linejoin="round">
                <path d="M 98 72 L 132 76 L 132 96 L 106 96 Z" fill="#c26843" stroke="none"></path>
                <path d="M 55 120 C 46 121, 43 127, 46 132 C 49 135, 55 134, 58 131 Z" fill="#d97f57"></path>
                <path d="M 56 106 C 44 107, 41 115, 45 121 C 49 124, 56 123, 59 119 Z" fill="#e68d65"></path>
                <path d="M 58 90 C 45 92, 41 101, 45 108 C 49 112, 57 110, 60 105 Z" fill="#f39d73"></path>
            </g>

            // 骰盅主体（随主题自适应：极光紫金 / 水墨漆金）
            <g class="cup-body">
                <ellipse class="cup-rim-top" cx="92" cy="81" rx="31" ry="6" stroke="url(#cupGold)" stroke-width="2.4"></ellipse>
                <path
                    class="cup-shell"
                    d="M 61 81 C 61 77, 123 77, 123 81 L 135 144 C 135 152, 51 152, 51 144 Z"
                    fill="url(#cupBody)"
                    stroke-width="1.3"
                ></path>
                <path class="cup-gloss" d="M 67 82 L 59 138 L 69 137 L 75 81 Z"></path>
                <path
                    class="cup-band"
                    d="M 50 142 C 50 132, 136 132, 136 142 L 136 149 C 136 159, 50 159, 50 149 Z"
                    fill="url(#cupGold)"
                    stroke-width="1.1"
                ></path>
                <ellipse class="cup-bottom" cx="93" cy="150" rx="37" ry="7.2" stroke-width="1"></ellipse>
                <path class="cup-shadow" d="M 88 106 C 85 115, 92 122, 108 120 L 129 113 L 125 96 Z"></path>
            </g>

            // 前景右手（食指横跨盅顶 + 大拇指斜按盅前 + 双色白衬衫与西装袖口）
            <g class="cup-hand">
                <path
                    d="M 179 73
                       C 162 71, 142 64, 120 59
                       C 108 57, 94 59, 74 62
                       C 66 63, 56 71, 42 84
                       C 36 89, 38 95, 45 94
                       C 53 93, 61 84, 68 78
                       C 78 74, 102 72, 118 76
                       C 127 79, 131 85, 127 91
                       C 120 97, 106 100, 95 104
                       C 87 107, 86 116, 94 118
                       C 104 120, 116 115, 126 111
                       C 140 110, 154 111, 165 108
                       L 176 109
                       Z"
                    fill="url(#cupSkin)"
                    stroke="#6b341f"
                    stroke-width="1.3"
                    stroke-linejoin="round"
                ></path>
                <path
                    d="M 178 75 C 160 73, 140 66, 118 61 C 106 59, 92 61, 74 64 C 66 65, 56 73, 43 86"
                    stroke="#ffe2c8"
                    stroke-width="2.2"
                    stroke-linecap="round"
                    fill="none"
                ></path>
                <path
                    d="M 45 93 C 53 92, 61 83, 68 77 C 78 73, 104 71, 120 75 C 129 78, 133 85, 127 91 L 122 89 C 125 83, 120 78, 108 76 C 92 74, 76 76, 67 81 C 59 87, 52 94, 45 93 Z"
                    fill="#d97c54"
                ></path>
                <path
                    d="M 95 117 C 105 119, 117 114, 127 110 C 141 109, 155 110, 165 106 L 176 107 L 176 109 L 165 108 C 154 111, 140 110, 126 111 C 116 115, 104 120, 95 117 Z"
                    fill="#d97c54"
                ></path>
                <path
                    d="M 91 110 C 91 106, 96 105, 101 106 C 102 110, 101 114, 96 115 C 92 115, 90 113, 91 110 Z"
                    fill="#ffd8bc"
                    stroke="#c9744d"
                    stroke-width="0.9"
                ></path>
                <path d="M 111 99 C 113 102, 114 106, 113 109" stroke="#c9744d" stroke-width="1.1" stroke-linecap="round"></path>

                // 双色袖口 + 外衣袖管（由 CSS 变量随主题适配）
                <path class="sleeve-cuff-light" d="M 179 69 L 191 70 L 188 99 L 175 98 Z"></path>
                <path class="sleeve-cuff-shade" d="M 175 98 L 188 99 L 186 117 L 173 116 Z"></path>
                <path class="sleeve-cuff-outline" d="M 179 69 L 191 70 L 186 117 L 173 116 Z" stroke-width="1.2" stroke-linejoin="round" fill="none"></path>
                <path class="sleeve-coat-light" d="M 191 67 L 238 70 L 238 100 L 188 99 Z"></path>
                <path class="sleeve-coat-shade" d="M 188 99 L 238 100 L 238 126 L 185 122 Z"></path>
                <path class="sleeve-coat-outline" d="M 238 70 L 191 67 L 185 122 L 238 126" stroke-width="1.2" stroke-linejoin="round" fill="none"></path>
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

                            // 桌面上的骰子（与用户所选数量一致；开盅揭晓时采用顶视单面避免误解）
                            <div class="arena-dice-layer">
                                {move || {
                                    let s = stage.get();
                                    let style = visual_style.get();
                                    let compact = s.count >= 5;
                                    let revealed = matches!(
                                        s.phase,
                                        DiceStagePhase::Lifting | DiceStagePhase::Done
                                    );
                                    s.values
                                        .into_iter()
                                        .map(|v| {
                                            if revealed {
                                                render_die_result(v, compact, style).into_any()
                                            } else {
                                                render_die(v, false, compact, style).into_any()
                                            }
                                        })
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

/// 矢量弹硬币手势（扁平赛璐璐插画风：三指内收 + 食指回勾托台 + 掌根圆盘关节联动大拇指上弹）。
fn coin_flick_hand_svg() -> impl IntoView {
    view! {
        <svg class="flick-hand-svg" viewBox="0 0 240 150" fill="none" aria-hidden="true">
            <defs>
                <linearGradient id="palmFill" x1="90" y1="20" x2="165" y2="125" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stop-color="#ffc599"></stop>
                    <stop offset="60%" stop-color="#ffb27e"></stop>
                    <stop offset="100%" stop-color="#f39c69"></stop>
                </linearGradient>
            </defs>

            // 弹射瞬间的动感弧线
            <g class="flick-sparks" stroke-linecap="round" fill="none">
                <path class="spark-1" d="M 46 42 C 42 26, 46 10, 54 0" stroke-width="2.4"></path>
                <path class="spark-2" d="M 55 46 C 52 32, 55 18, 62 8" stroke-width="2"></path>
                <path class="spark-1" d="M 30 52 C 24 58, 24 67, 30 73" stroke-width="2"></path>
            </g>

            // 掌根与手腕底板
            <path
                d="M 102 60
                   L 146 69
                   L 166 74
                   L 161 124
                   C 146 123, 134 124, 118 126
                   C 98 128, 80 125, 72 120
                   L 72 72
                   Z"
                fill="url(#palmFill)"
                stroke="#6b341f"
                stroke-width="1.3"
                stroke-linejoin="round"
            ></path>
            <path
                d="M 74 118 C 92 123, 116 122, 136 117 C 144 115, 150 108, 153 102 L 162 114 L 161 124 C 146 123, 134 124, 118 126 C 98 128, 80 125, 74 118 Z"
                fill="#da7e55"
            ></path>
            <path
                d="M 94 72 C 104 74, 108 82, 105 90 C 109 96, 108 104, 103 109 C 106 114, 103 120, 95 122 L 86 120 L 86 72 Z"
                fill="#b85b37"
            ></path>

            // 三根自然内收的手指（小指 / 无名指 / 中指）
            <g stroke="#6b341f" stroke-width="1.25" stroke-linejoin="round">
                <path d="M 69 105 L 93 105 C 100 105, 103 110, 102 115 C 101 120, 95 122, 88 122 L 70 121 C 62 120, 60 110, 69 105 Z" fill="#f39e72"></path>
                <path d="M 91 108 C 96 108, 99 110, 99 114 C 99 117, 96 119, 91 119 Z" fill="#ffd4b5" stroke="#c46d47" stroke-width="0.9"></path>
                <path d="M 60 89 L 95 89 C 103 89, 106 94, 105 99 C 104 104, 98 106, 90 106 L 61 106 C 52 105, 51 92, 60 89 Z" fill="#f8a77b"></path>
                <path d="M 93 92 C 98 92, 101 94, 101 98 C 101 101, 98 103, 93 103 Z" fill="#ffd4b5" stroke="#c46d47" stroke-width="0.9"></path>
                <path d="M 56 73 L 93 73 C 101 73, 104 78, 103 83 C 102 88, 96 90, 88 90 L 57 90 C 48 89, 47 76, 56 73 Z" fill="#ffb183"></path>
                <path d="M 91 76 C 96 76, 99 78, 99 82 C 99 85, 96 87, 91 87 Z" fill="#ffd4b5" stroke="#c46d47" stroke-width="0.9"></path>
            </g>

            // 微曲食指托台（硬币弹起支点）
            <g>
                <path
                    d="M 105 60
                       C 92 60, 78 59, 68 56
                       C 62 52, 50 51, 41 54
                       C 34 57, 33 66, 40 70
                       C 48 74, 68 74, 98 74
                       Z"
                    fill="url(#palmFill)"
                    stroke="#6b341f"
                    stroke-width="1.3"
                    stroke-linejoin="round"
                ></path>
                <path d="M 39 68 C 48 72, 70 72, 99 72 L 99 74 C 68 74, 48 74, 40 70 Z" fill="#d97c54"></path>
                <path d="M 52 53 C 64 52, 71 56, 70 63 C 69 69, 60 70, 50 67" fill="#ffc299" stroke="#9e5031" stroke-width="1.2" stroke-linecap="round"></path>
                <path d="M 57 55 C 63 55, 67 57, 67 61 C 67 65, 63 66, 57 65 Z" fill="#ffd9be" stroke="#c46d47" stroke-width="0.9"></path>
            </g>

            // 可动大拇指（以 (128, 78) 为圆盘关节枢轴，蓄力收指与上弹全程无接缝）
            <g class="flick-thumb">
                <path
                    d="M 146 69
                       C 138 57, 130 47, 119 39
                       C 111 33, 107 23, 103 14
                       C 100 10, 94 11, 91 17
                       C 88 25, 89 36, 95 45
                       C 101 54, 103 63, 103 72
                       A 22 22 0 0 0 146 69 Z"
                    fill="url(#palmFill)"
                ></path>
                <path
                    d="M 146 69
                       C 138 57, 130 47, 119 39
                       C 111 33, 107 23, 103 14
                       C 100 10, 94 11, 91 17
                       C 88 25, 89 36, 95 45
                       C 101 54, 103 63, 103 71"
                    stroke="#6b341f"
                    stroke-width="1.3"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    fill="none"
                ></path>
                <path d="M 143 68 C 135 56, 127 47, 117 39 C 109 33, 105 24, 101 15" stroke="#ffe2c8" stroke-width="2" stroke-linecap="round" fill="none"></path>
                <path d="M 91 20 C 89 28, 91 37, 97 45 C 102 52, 104 60, 104 68 L 101 68 C 101 60, 98 52, 93 45 C 88 37, 88 27, 91 20 Z" fill="#e0865e"></path>
            </g>

            // 虎口鱼际折线（压在圆盘关节上方，进一步遮蔽旋转接缝）
            <path d="M 103 61 C 104 76, 110 89, 122 96" stroke="#b85d3b" stroke-width="1.5" stroke-linecap="round" fill="none"></path>

            // 双色袖口 + 外衣袖管（由 CSS 变量随主题适配）
            <path class="sleeve-cuff-light" d="M 165 70 L 179 72 L 175 106 L 161 104 Z"></path>
            <path class="sleeve-cuff-shade" d="M 161 104 L 175 106 L 172 131 L 158 129 Z"></path>
            <path class="sleeve-cuff-outline" d="M 165 70 L 179 72 L 172 131 L 158 129 Z" stroke-width="1.2" stroke-linejoin="round" fill="none"></path>
            <path class="sleeve-coat-light" d="M 179 69 L 236 73 L 236 109 L 175 106 Z"></path>
            <path class="sleeve-coat-shade" d="M 175 106 L 236 109 L 236 142 L 171 136 Z"></path>
            <path class="sleeve-coat-outline" d="M 236 73 L 179 69 L 171 136 L 236 142" stroke-width="1.2" stroke-linejoin="round" fill="none"></path>
        </svg>
    }
}

/// 渲染投掷硬币弹窗（仅在 `stage.open == true` 时挂载）。
pub fn coin_stage_modal(
    stage: ReadSignal<CoinStageState>,
    set_stage: WriteSignal<CoinStageState>,
    skip_anim: RwSignal<bool>,
    visual_style: ReadSignal<VisualStyle>,
    coin_style: ReadSignal<CoinStyle>,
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
                                    let c_style = coin_style.get();
                                    let compact = s.count >= 5;
                                    let tossing = s.phase == CoinStagePhase::Tossing;
                                    s.values
                                        .into_iter()
                                        .enumerate()
                                        .map(|(idx, val)| {
                                            let delay = format!("--coin-i: {idx};");
                                            // 高抛阶段显示正面以便 3D 翻转清晰可见
                                            let display_side = if tossing && val.is_none() {
                                                Some(1)
                                            } else {
                                                val
                                            };
                                            view! {
                                                <div class="toss-coin-slot" style=delay>
                                                    {render_coin(display_side, tossing, compact, style, c_style)}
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
