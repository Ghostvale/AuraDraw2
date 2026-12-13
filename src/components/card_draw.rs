//! 抽卡游戏组件：6 种经典卡牌背面样式、收牌/洗牌/发牌动画与 3D 翻牌渲染及弹窗选项编辑器。

use leptos::prelude::*;

/// 抽卡游戏阶段（收牌 -> 洗牌 -> 发牌 -> 选牌 -> 翻开揭晓）。
#[derive(Clone, Copy, PartialEq, Eq)]
pub enum CardPhase {
    Idle,
    Gathering,
    Shuffling,
    Dealing,
    Picking,
    Revealed { picked_idx: usize, reveal_all: bool },
}

/// 可选卡牌背面样式（扑克牌 / UNO / 三国杀 / 游戏王 / 小丑牌 / 库洛牌）。
#[derive(Clone, Copy, PartialEq, Eq, Default)]
pub enum CardBackStyle {
    #[default]
    Poker,
    Uno,
    Sgs,
    Yugioh,
    Balatro,
    Clow,
}

impl CardBackStyle {
    pub const ALL: [CardBackStyle; 6] = [
        CardBackStyle::Poker,
        CardBackStyle::Uno,
        CardBackStyle::Sgs,
        CardBackStyle::Yugioh,
        CardBackStyle::Balatro,
        CardBackStyle::Clow,
    ];

    pub fn label(self) -> &'static str {
        match self {
            CardBackStyle::Poker => "扑克牌",
            CardBackStyle::Uno => "UNO",
            CardBackStyle::Sgs => "三国杀",
            CardBackStyle::Yugioh => "游戏王",
            CardBackStyle::Balatro => "小丑牌",
            CardBackStyle::Clow => "库洛牌",
        }
    }

    pub fn css_class(self) -> &'static str {
        match self {
            CardBackStyle::Poker => "card-back-poker",
            CardBackStyle::Uno => "card-back-uno",
            CardBackStyle::Sgs => "card-back-sgs",
            CardBackStyle::Yugioh => "card-back-yugioh",
            CardBackStyle::Balatro => "card-back-balatro",
            CardBackStyle::Clow => "card-back-clow",
        }
    }
}

/// 抽卡弹窗编辑用的稳定行结构（按 `id` 复用 DOM，避免输入时失焦）。
#[derive(Clone, PartialEq, Eq)]
pub struct CardOptionRow {
    pub id: usize,
    pub label: String,
}

/// 抽卡默认选项。
pub fn default_card_rows(start_id: usize) -> Vec<CardOptionRow> {
    [
        "一等奖",
        "二等奖",
        "三等奖",
        "幸运奖",
        "神秘礼盒",
        "再来一次",
    ]
    .into_iter()
    .enumerate()
    .map(|(i, s)| CardOptionRow {
        id: start_id + i,
        label: s.to_string(),
    })
    .collect()
}

/// 渲染各种风格的卡牌背面 SVG 纹饰。
fn card_back_svg(style: CardBackStyle) -> impl IntoView {
    match style {
        // 扑克牌：古典红蓝菱格双框 + 中央蔷薇徽章
        CardBackStyle::Poker => view! {
            <svg viewBox="0 0 80 116" class="card-back-svg" aria-hidden="true">
                <defs>
                    <pattern id="pokerGrid" width="10" height="10" patternUnits="userSpaceOnUse">
                        <path d="M5 0 L10 5 L5 10 L0 5 Z" fill="none" stroke="rgba(255,255,255,0.22)" stroke-width="0.9"></path>
                    </pattern>
                </defs>
                <rect x="6" y="6" width="68" height="104" rx="6" fill="url(#pokerGrid)" stroke="rgba(255,255,255,0.85)" stroke-width="1.6"></rect>
                <rect x="10" y="10" width="60" height="96" rx="4" fill="none" stroke="rgba(255,255,255,0.45)" stroke-width="1"></rect>
                <polygon points="40,34 55,58 40,82 25,58" fill="rgba(255,255,255,0.14)" stroke="rgba(255,255,255,0.85)" stroke-width="1.4"></polygon>
                <circle cx="40" cy="58" r="9" fill="none" stroke="rgba(255,255,255,0.9)" stroke-width="1.4"></circle>
                <circle cx="40" cy="58" r="3.2" fill="#ffffff"></circle>
                <circle cx="17" cy="18" r="2.2" fill="rgba(255,255,255,0.8)"></circle>
                <circle cx="63" cy="18" r="2.2" fill="rgba(255,255,255,0.8)"></circle>
                <circle cx="17" cy="98" r="2.2" fill="rgba(255,255,255,0.8)"></circle>
                <circle cx="63" cy="98" r="2.2" fill="rgba(255,255,255,0.8)"></circle>
            </svg>
        }
        .into_any(),
        // UNO：黑底白边 + 倾斜赤红椭圆 + 金黄 UNO 标志
        CardBackStyle::Uno => view! {
            <svg viewBox="0 0 80 116" class="card-back-svg" aria-hidden="true">
                <rect x="5" y="5" width="70" height="106" rx="8" fill="#111827" stroke="#ffffff" stroke-width="2.6"></rect>
                <ellipse cx="40" cy="58" rx="28" ry="44" transform="rotate(24 40 58)" fill="#dc2626" stroke="#fde047" stroke-width="2"></ellipse>
                <g transform="rotate(-18 40 58)">
                    <text
                        x="40"
                        y="61"
                        text-anchor="middle"
                        dominant-baseline="central"
                        fill="#fde047"
                        stroke="#111827"
                        stroke-width="2.4"
                        paint-order="stroke"
                        font-size="22"
                        font-weight="900"
                        letter-spacing="1"
                    >
                        "UNO"
                    </text>
                </g>
            </svg>
        }
        .into_any(),
        // 三国杀：古铜朱漆双框 + 回纹角饰 + 篆风「殺」印章
        CardBackStyle::Sgs => view! {
            <svg viewBox="0 0 80 116" class="card-back-svg" aria-hidden="true">
                <rect x="6" y="6" width="68" height="104" rx="5" fill="none" stroke="#d4af6a" stroke-width="1.8"></rect>
                <rect x="11" y="11" width="58" height="94" rx="3" fill="none" stroke="rgba(212,175,106,0.5)" stroke-width="1"></rect>
                <path d="M11 22 H22 V11 M58 11 V22 H69 M11 94 H22 V105 M58 105 V94 H69" fill="none" stroke="#d4af6a" stroke-width="1.5"></path>
                <circle cx="40" cy="58" r="22" fill="rgba(127,29,29,0.72)" stroke="#d4af6a" stroke-width="2"></circle>
                <circle cx="40" cy="58" r="18" fill="none" stroke="rgba(245,222,179,0.55)" stroke-width="1" stroke-dasharray="3 2"></circle>
                <text
                    x="40"
                    y="59"
                    text-anchor="middle"
                    dominant-baseline="central"
                    fill="#f6e3b8"
                    font-size="22"
                    font-weight="700"
                    font-family="'Noto Serif SC', 'Songti SC', serif"
                >
                    "殺"
                </text>
            </svg>
        }
        .into_any(),
        // 游戏王：赤褐石纹边框 + 经典暗黑漩涡椭圆
        CardBackStyle::Yugioh => view! {
            <svg viewBox="0 0 80 116" class="card-back-svg" aria-hidden="true">
                <defs>
                    <radialGradient id="ygoVortex" cx="50%" cy="50%" r="50%">
                        <stop offset="0%" stop-color="#050507"></stop>
                        <stop offset="52%" stop-color="#1c110b"></stop>
                        <stop offset="82%" stop-color="#5c3317"></stop>
                        <stop offset="100%" stop-color="#8b4d24"></stop>
                    </radialGradient>
                </defs>
                <rect x="5" y="5" width="70" height="106" rx="5" fill="none" stroke="#c07b42" stroke-width="2"></rect>
                <rect x="10" y="10" width="60" height="96" rx="3" fill="none" stroke="rgba(30,14,6,0.65)" stroke-width="1.5"></rect>
                <ellipse cx="40" cy="58" rx="23" ry="37" fill="url(#ygoVortex)" stroke="#2b1408" stroke-width="2"></ellipse>
                <ellipse cx="40" cy="58" rx="16" ry="27" fill="none" stroke="rgba(217,148,84,0.42)" stroke-width="1.2" transform="rotate(8 40 58)"></ellipse>
                <ellipse cx="40" cy="58" rx="10" ry="17" fill="none" stroke="rgba(217,148,84,0.3)" stroke-width="1" transform="rotate(-10 40 58)"></ellipse>
                <ellipse cx="40" cy="58" rx="5" ry="9" fill="#050507"></ellipse>
            </svg>
        }
        .into_any(),
        // 小丑牌（Balatro 风格）：复古红蓝棋盘格 + 金色菱形小丑冠星
        CardBackStyle::Balatro => view! {
            <svg viewBox="0 0 80 116" class="card-back-svg" aria-hidden="true">
                <defs>
                    <pattern id="balatroCheck" width="14" height="14" patternUnits="userSpaceOnUse">
                        <rect width="7" height="7" fill="rgba(255,255,255,0.12)"></rect>
                        <rect x="7" y="7" width="7" height="7" fill="rgba(255,255,255,0.12)"></rect>
                    </pattern>
                </defs>
                <rect x="6" y="6" width="68" height="104" rx="7" fill="url(#balatroCheck)" stroke="#fbbf24" stroke-width="2"></rect>
                <polygon points="40,26 60,58 40,90 20,58" fill="#1d4ed8" stroke="#fbbf24" stroke-width="2"></polygon>
                <path d="M29 52 L34 40 L40 48 L46 40 L51 52 Z" fill="#fbbf24"></path>
                <circle cx="34" cy="39" r="2" fill="#fef08a"></circle>
                <circle cx="46" cy="39" r="2" fill="#fef08a"></circle>
                <polygon points="40,56 46,66 40,76 34,66" fill="#f43f5e" stroke="#fef08a" stroke-width="1.2"></polygon>
            </svg>
        }
        .into_any(),
        // 库洛牌：酒红金框 + 日月星魔法阵
        CardBackStyle::Clow => view! {
            <svg viewBox="0 0 80 116" class="card-back-svg" aria-hidden="true">
                <rect x="6" y="6" width="68" height="104" rx="5" fill="none" stroke="#eab308" stroke-width="1.8"></rect>
                <rect x="11" y="11" width="58" height="94" rx="3" fill="none" stroke="rgba(250,204,21,0.55)" stroke-width="1"></rect>
                <circle cx="40" cy="58" r="22" fill="none" stroke="#facc15" stroke-width="1.4"></circle>
                <circle cx="40" cy="58" r="16" fill="none" stroke="rgba(250,204,21,0.55)" stroke-width="1" stroke-dasharray="2 2"></circle>
                <polygon points="40,38 45,53 60,58 45,63 40,78 35,63 20,58 35,53" fill="rgba(250,204,21,0.22)" stroke="#fde047" stroke-width="1.2"></polygon>
                <circle cx="40" cy="23" r="5" fill="#fde047"></circle>
                <path d="M43 90 A6 6 0 1 1 36 96 A4.5 4.5 0 1 0 43 90 Z" fill="#fde047"></path>
            </svg>
        }
        .into_any(),
    }
}

/// 测量每张卡牌相对舞台网格中心的偏移 `(dx, dy)`，供收牌聚拢与发牌展开动画使用。
pub fn measure_card_offsets(grid_ref: &NodeRef<leptos::html::Div>) -> Vec<(f64, f64)> {
    let Some(grid) = grid_ref.get_untracked() else {
        return Vec::new();
    };
    let grid_rect = grid.get_bounding_client_rect();
    let cx = grid_rect.left() + grid_rect.width() * 0.5;
    let cy = grid_rect.top() + grid_rect.height() * 0.5;
    let children = grid.children();
    let len = children.length();
    let mut offsets = Vec::with_capacity(len as usize);
    for i in 0..len {
        if let Some(el) = children.item(i) {
            let r = el.get_bounding_client_rect();
            let dx = cx - (r.left() + r.width() * 0.5);
            let dy = cy - (r.top() + r.height() * 0.5);
            offsets.push((dx, dy));
        }
    }
    offsets
}

/// 渲染常驻挂载的单张抽卡卡牌（DOM 节点跨阶段保持不销毁，保证收牌、洗牌、发牌与 3D 翻牌过渡连贯）。
pub fn render_draw_card<F>(
    idx: usize,
    labels: Signal<Vec<String>>,
    back_style: ReadSignal<CardBackStyle>,
    card_phase: ReadSignal<CardPhase>,
    card_offsets: ReadSignal<Vec<(f64, f64)>>,
    on_pick: F,
) -> impl IntoView
where
    F: Fn(usize) + Copy + 'static,
{
    let is_flipped = move || match card_phase.get() {
        CardPhase::Revealed {
            picked_idx,
            reveal_all,
        } => idx == picked_idx || reveal_all,
        _ => false,
    };
    let is_picked = move || {
        matches!(
            card_phase.get(),
            CardPhase::Revealed { picked_idx, .. } if idx == picked_idx
        )
    };
    let is_dimmed = move || {
        matches!(
            card_phase.get(),
            CardPhase::Revealed {
                picked_idx,
                reveal_all,
            } if reveal_all && idx != picked_idx
        )
    };

    view! {
        <button
            type="button"
            class="draw-card"
            class:is-stacked=move || {
                matches!(card_phase.get(), CardPhase::Gathering | CardPhase::Shuffling)
            }
            class:is-shuffling=move || card_phase.get() == CardPhase::Shuffling
            class:is-dealing=move || card_phase.get() == CardPhase::Dealing
            class:is-pickable=move || card_phase.get() == CardPhase::Picking
            class:is-flipped=is_flipped
            class:is-picked=is_picked
            class:is-dimmed=is_dimmed
            style=move || {
                let (dx, dy) = card_offsets.get().get(idx).copied().unwrap_or((0.0, 0.0));
                let dir = if idx.is_multiple_of(2) { -1 } else { 1 };
                let stack_off = -(idx as f64) * 0.55;
                format!(
                    "--card-i: {idx}; --gather-x: {dx:.1}px; --gather-y: {dy:.1}px; --shuffle-dir: {dir}; --stack-off: {stack_off:.1}px;"
                )
            }
            disabled=move || { card_phase.get() != CardPhase::Picking }
            aria-label=move || {
                let label = labels.get().get(idx).cloned().unwrap_or_default();
                if is_flipped() {
                    format!("第 {} 张卡牌：{label}", idx + 1)
                } else if card_phase.get() == CardPhase::Picking {
                    format!("选择第 {} 张卡牌", idx + 1)
                } else {
                    format!("第 {} 张卡牌（背面）", idx + 1)
                }
            }
            on:click=move |_| {
                if card_phase.get_untracked() == CardPhase::Picking {
                    on_pick(idx);
                }
            }
        >
            <span class="draw-card-motion">
                <span class="draw-card-inner">
                    <span class=move || {
                        format!(
                            "draw-card-face draw-card-back {}",
                            back_style.get().css_class()
                        )
                    }>
                        {move || card_back_svg(back_style.get())}
                        <span class="draw-card-num">{format!("#{}", idx + 1)}</span>
                    </span>
                    <span class="draw-card-face draw-card-front">
                        <span class="draw-card-front-tag">
                            {move || if is_picked() { "已选中" } else { "未选中" }}
                        </span>
                        <span class="draw-card-front-label">
                            {move || labels.get().get(idx).cloned().unwrap_or_default()}
                        </span>
                        <span class="draw-card-front-idx">{format!("#{}", idx + 1)}</span>
                    </span>
                </span>
            </span>
        </button>
    }
}

/// 抽卡选项编辑弹窗（每项单独一行，支持 2–12 项，无权重）。
pub fn card_options_modal<F>(
    open: ReadSignal<bool>,
    set_open: WriteSignal<bool>,
    card_rows: ReadSignal<Vec<CardOptionRow>>,
    set_card_rows: WriteSignal<Vec<CardOptionRow>>,
    next_id: RwSignal<usize>,
    on_change: F,
) -> impl IntoView
where
    F: Fn() + Copy + Send + Sync + 'static,
{
    let row_ids = Memo::new(move |_| {
        card_rows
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
                    aria-label="编辑抽卡选项"
                    on:click=move |_| set_open.set(false)
                >
                    <div
                        class="card modal-dialog wheel-editor-modal"
                        on:click=|ev| ev.stop_propagation()
                    >
                        <div class="stage-head">
                            <div class="stage-title-wrap">
                                <h2 class="stage-title">"编辑抽卡选项"</h2>
                                <span class="stage-status">
                                    "支持 2–12 张卡牌 · 每行一项 · 洗牌顺序 100% 来自 RANDOM.ORG"
                                </span>
                            </div>
                            <button
                                class="btn btn-ghost btn-sm"
                                on:click=move |_| set_open.set(false)
                            >
                                "关闭"
                            </button>
                        </div>

                        <div class="wheel-opt-list">
                            <For
                                each=move || row_ids.get()
                                key=|id| *id
                                children=move |id| {
                                    let initial_label = card_rows
                                        .get_untracked()
                                        .iter()
                                        .find(|r| r.id == id)
                                        .map(|r| r.label.clone())
                                        .unwrap_or_default();

                                    view! {
                                        <div class="card-opt-row">
                                            <span class="card-opt-idx">
                                                {move || {
                                                    let pos = card_rows
                                                        .get()
                                                        .iter()
                                                        .position(|r| r.id == id)
                                                        .unwrap_or(0);
                                                    format!("#{}", pos + 1)
                                                }}
                                            </span>
                                            <input
                                                type="text"
                                                class="input wheel-opt-input"
                                                placeholder="输入卡牌内容"
                                                prop:value=initial_label
                                                on:input=move |ev| {
                                                    let val = event_target_value(&ev);
                                                    set_card_rows.update(|list| {
                                                        if let Some(item) = list.iter_mut().find(|r| r.id == id) {
                                                            item.label = val;
                                                        }
                                                    });
                                                    on_change();
                                                }
                                            />
                                            <button
                                                type="button"
                                                class="wheel-opt-del"
                                                title="删除此项"
                                                aria-label="删除此项"
                                                disabled=move || { card_rows.get().len() <= 2 }
                                                on:click=move |_| {
                                                    set_card_rows.update(|list| {
                                                        if list.len() > 2 {
                                                            list.retain(|r| r.id != id);
                                                        }
                                                    });
                                                    on_change();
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
                                    disabled=move || { card_rows.get().len() >= 12 }
                                    on:click=move |_| {
                                        let id = next_id.get_untracked();
                                        next_id.set(id + 1);
                                        set_card_rows.update(|list| {
                                            if list.len() < 12 {
                                                let n = list.len() + 1;
                                                list.push(CardOptionRow {
                                                    id,
                                                    label: format!("选项 {n}"),
                                                });
                                            }
                                        });
                                        on_change();
                                    }
                                >
                                    "+ 添加选项"
                                </button>
                                <button
                                    type="button"
                                    class="btn btn-ghost btn-sm"
                                    on:click=move |_| {
                                        let base = next_id.get_untracked();
                                        let defaults = default_card_rows(base);
                                        next_id.set(base + defaults.len());
                                        set_card_rows.set(defaults);
                                        on_change();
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
