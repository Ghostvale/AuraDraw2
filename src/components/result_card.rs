//! 结果卡片：主内容 + 副信息 + 右下角 signature（截断 / 展开 / 复制）。
//!
//! 随机数页展示大号数字；游戏页展示号码球（前区 / 后区，大乐透 / 七星彩），
//! 卡片头部带游戏标识徽章。
//! 所有信号读取均用 `.get(i)` 安全访问：若视图短暂落后于数据变化，
//! 渲染空内容而不是 panic。

use leptos::prelude::*;
use leptos::task::spawn_local;

use crate::util::clipboard::copy_to_clipboard;

/// 一条签名记录。
///
/// 大乐透若退化为两次 API 调用，一注会携带两条签名，用 `label`
/// （如「前区」「后区」）区分；单签名场景 `label` 为 `None`。
#[derive(Clone)]
pub struct SignatureItem {
    pub label: Option<String>,
    pub value: String,
}

/// 大乐透号码球数据（前区 / 后区）。
#[derive(Clone)]
pub struct LottoBalls {
    pub front: Vec<i64>,
    pub back: Vec<i64>,
}

/// 结果卡片主内容的视觉形态。
#[derive(Clone)]
pub enum CardVisual {
    /// 纯文本（随机数、幸运转盘等）。
    Text,
    /// 彩票号码球（前区 / 后区）。
    Lotto(LottoBalls),
    /// 投掷骰子（直接展示每颗骰子点数图形与合计）。
    Dice(Vec<i64>),
    /// 投掷硬币（直接展示每枚硬币正反面图形、所选样式与正反标记，1 = 正面，0 = 反面）。
    Coins {
        flips: Vec<i64>,
        coin_style: CoinStyle,
    },
}

/// 单张结果卡片的数据（存于页面信号，展开/复制状态也在这里）。
#[derive(Clone)]
pub struct CardData {
    /// 卡片序号（第几张）。
    pub index: usize,
    /// 主内容文本（`CardVisual::Text` 时直接展示；其它形态作为兜底文案）。
    pub headline: String,
    /// 副信息（完成时间 / 序列号）。
    pub meta: String,
    /// 签名列表（右下角展示第一条，展开后展示全部）。
    pub signatures: Vec<SignatureItem>,
    /// 主内容视觉形态（纯文本 / 号码球 / 骰子 / 硬币）。
    pub visual: CardVisual,
    /// 卡片对应的游戏标识（如「超级大乐透」「七星彩」）；随机数卡片为空字符串。
    pub badge: String,
    /// 是否已展开完整签名。
    pub expanded: bool,
    /// 是否已复制签名。
    pub copied: bool,
}

/// 骰子与硬币的展示维度（2D 平面 / 3D 立体）。
#[derive(Clone, Copy, PartialEq, Eq, Default)]
pub enum VisualStyle {
    Flat2D,
    #[default]
    Cube3D,
}

/// 硬币外观样式（经典 / 各国流通货币 / 银元 / 中国古铜币 / 筹码）。
#[derive(Clone, Copy, PartialEq, Eq, Default)]
pub enum CoinStyle {
    #[default]
    Classic,
    Cny,
    Usd,
    Eur,
    SilverDollar,
    BronzeCash,
    CasinoChip,
}

impl CoinStyle {
    pub const ALL: [CoinStyle; 7] = [
        CoinStyle::Classic,
        CoinStyle::Cny,
        CoinStyle::Usd,
        CoinStyle::Eur,
        CoinStyle::SilverDollar,
        CoinStyle::BronzeCash,
        CoinStyle::CasinoChip,
    ];

    pub fn label(self) -> &'static str {
        match self {
            CoinStyle::Classic => "经典",
            CoinStyle::Cny => "人民币",
            CoinStyle::Usd => "美元",
            CoinStyle::Eur => "欧元",
            CoinStyle::SilverDollar => "银元",
            CoinStyle::BronzeCash => "古铜币",
            CoinStyle::CasinoChip => "筹码",
        }
    }

    pub fn css_class(self) -> &'static str {
        match self {
            CoinStyle::Classic => "coin-style-classic",
            CoinStyle::Cny => "coin-style-cny",
            CoinStyle::Usd => "coin-style-usd",
            CoinStyle::Eur => "coin-style-eur",
            CoinStyle::SilverDollar => "coin-style-silver",
            CoinStyle::BronzeCash => "coin-style-bronze",
            CoinStyle::CasinoChip => "coin-style-chip",
        }
    }
}

/// 渲染单颗六面骰的点数 SVG（标准点数排布，1 点红心高亮）。
fn die_face_svg(value: i64) -> impl IntoView {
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
    }
}

/// 渲染单颗六面骰（支持 2D 平面与真 6 面 CSS 3D 立方体；`compact` 用于卡片/多颗缩略展示）。
pub fn render_die(value: i64, rolling: bool, compact: bool, style: VisualStyle) -> impl IntoView {
    let clamped = value.clamp(1, 6);
    match style {
        VisualStyle::Flat2D => view! {
            <div
                class="die"
                class:die-sm=compact
                class:is-rolling=rolling
                aria-label=format!("{clamped} 点")
                title=format!("{clamped} 点")
            >
                {die_face_svg(clamped)}
            </div>
        }
        .into_any(),
        VisualStyle::Cube3D => {
            let show_class = format!("die-3d-cube show-{clamped}");
            view! {
                <div
                    class="die-3d"
                    class:die-3d-sm=compact
                    class:is-rolling=rolling
                    aria-label=format!("{clamped} 点")
                    title=format!("{clamped} 点")
                >
                    <div class=show_class>
                        <div class="die-3d-face face-1">{die_face_svg(1)}</div>
                        <div class="die-3d-face face-6">{die_face_svg(6)}</div>
                        <div class="die-3d-face face-2">{die_face_svg(2)}</div>
                        <div class="die-3d-face face-5">{die_face_svg(5)}</div>
                        <div class="die-3d-face face-3">{die_face_svg(3)}</div>
                        <div class="die-3d-face face-4">{die_face_svg(4)}</div>
                    </div>
                </div>
            }
            .into_any()
        }
    }
}

/// 渲染单面结果骰子（顶部正视单面，避免侧面点数误解；3D 模式附加浮雕厚度与光影效果）。
pub fn render_die_result(value: i64, compact: bool, style: VisualStyle) -> impl IntoView {
    let clamped = value.clamp(1, 6);
    let is_3d = style == VisualStyle::Cube3D;
    view! {
        <div
            class="die"
            class:die-sm=compact
            class:die-face-3d=is_3d
            aria-label=format!("{clamped} 点")
            title=format!("{clamped} 点")
        >
            {die_face_svg(clamped)}
        </div>
    }
}

/// 渲染硬币反面（或特色）矢量纹章。
fn coin_motif_svg(coin_style: CoinStyle) -> impl IntoView {
    match coin_style {
        // 人民币 1 元：菊花花瓣纹
        CoinStyle::Cny => view! {
            <svg viewBox="0 0 48 48" class="coin-motif" aria-hidden="true">
                <g fill="currentColor" opacity="0.92">
                    <ellipse cx="24" cy="11" rx="3" ry="7"></ellipse>
                    <ellipse cx="24" cy="37" rx="3" ry="7"></ellipse>
                    <ellipse cx="11" cy="24" rx="7" ry="3"></ellipse>
                    <ellipse cx="37" cy="24" rx="7" ry="3"></ellipse>
                    <ellipse cx="14.8" cy="14.8" rx="3" ry="7" transform="rotate(-45 14.8 14.8)"></ellipse>
                    <ellipse cx="33.2" cy="33.2" rx="3" ry="7" transform="rotate(-45 33.2 33.2)"></ellipse>
                    <ellipse cx="33.2" cy="14.8" rx="3" ry="7" transform="rotate(45 33.2 14.8)"></ellipse>
                    <ellipse cx="14.8" cy="33.2" rx="3" ry="7" transform="rotate(45 14.8 33.2)"></ellipse>
                </g>
                <circle cx="24" cy="24" r="5" fill="currentColor"></circle>
            </svg>
        }
        .into_any(),
        // 美元 Quarter：展翅白头鹰纹
        CoinStyle::Usd => view! {
            <svg viewBox="0 0 48 48" class="coin-motif" aria-hidden="true">
                <path
                    fill="currentColor"
                    d="M24 11c2 0 3.5 1.4 3.5 3.2 0 1-.4 1.9-1.1 2.5L39 14c-1.5 4.2-4.6 7.4-9.5 8.8l3.5 2.4-4.2 1.2 1.6 7.6-6.4-4-6.4 4 1.6-7.6-4.2-1.2 3.5-2.4C13.6 21.4 10.5 18.2 9 14l12.6 2.7c-.7-.6-1.1-1.5-1.1-2.5 0-1.8 1.5-3.2 3.5-3.2z"
                ></path>
            </svg>
        }
        .into_any(),
        // 欧元：十二星环与经纬球纹
        CoinStyle::Eur => view! {
            <svg viewBox="0 0 48 48" class="coin-motif" aria-hidden="true">
                <circle cx="24" cy="24" r="12" fill="none" stroke="currentColor" stroke-width="2"></circle>
                <ellipse cx="24" cy="24" rx="5.5" ry="12" fill="none" stroke="currentColor" stroke-width="1.6"></ellipse>
                <line x1="12" y1="24" x2="36" y2="24" stroke="currentColor" stroke-width="1.6"></line>
                <line x1="14" y1="18" x2="34" y2="18" stroke="currentColor" stroke-width="1.3"></line>
                <line x1="14" y1="30" x2="34" y2="30" stroke="currentColor" stroke-width="1.3"></line>
                <circle cx="24" cy="7" r="1.6" fill="currentColor"></circle>
                <circle cx="24" cy="41" r="1.6" fill="currentColor"></circle>
                <circle cx="7" cy="24" r="1.6" fill="currentColor"></circle>
                <circle cx="41" cy="24" r="1.6" fill="currentColor"></circle>
                <circle cx="12" cy="12" r="1.5" fill="currentColor"></circle>
                <circle cx="36" cy="12" r="1.5" fill="currentColor"></circle>
                <circle cx="12" cy="36" r="1.5" fill="currentColor"></circle>
                <circle cx="36" cy="36" r="1.5" fill="currentColor"></circle>
            </svg>
        }
        .into_any(),
        // 银元：嘉禾双穗纹
        CoinStyle::SilverDollar => view! {
            <svg viewBox="0 0 48 48" class="coin-motif" aria-hidden="true">
                <path
                    d="M24 38 C14 35, 10 26, 13 14 C16 20, 18 27, 24 34 C30 27, 32 20, 35 14 C38 26, 34 35, 24 38 Z"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2.2"
                    stroke-linejoin="round"
                ></path>
                <path d="M18 39 L30 39" stroke="currentColor" stroke-width="2" stroke-linecap="round"></path>
                <circle cx="24" cy="19" r="3.5" fill="currentColor"></circle>
            </svg>
        }
        .into_any(),
        // 古铜币反面：仰月纹
        CoinStyle::BronzeCash => view! {
            <svg viewBox="0 0 48 48" class="coin-motif coin-motif-cash" aria-hidden="true">
                <path
                    d="M17 11 C20 15.5, 28 15.5, 31 11"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2.6"
                    stroke-linecap="round"
                ></path>
                <circle cx="24" cy="37" r="2.2" fill="currentColor"></circle>
            </svg>
        }
        .into_any(),
        // 筹码反面：棱钻皇冠纹
        CoinStyle::CasinoChip => view! {
            <svg viewBox="0 0 48 48" class="coin-motif" aria-hidden="true">
                <polygon points="24,10 35,24 24,38 13,24" fill="currentColor" opacity="0.92"></polygon>
                <polygon points="24,16 30,24 24,32 18,24" fill="none" stroke="rgba(255,255,255,0.65)" stroke-width="1.6"></polygon>
            </svg>
        }
        .into_any(),
        CoinStyle::Classic => ().into_any(),
    }
}

/// 渲染单枚硬币某一面的内部图案（`side`: `Some(1)` 正面 / `Some(0)` 反面 / `None` 待投掷）。
fn coin_face_inner(side: Option<i64>, compact: bool, coin_style: CoinStyle) -> impl IntoView {
    match coin_style {
        CoinStyle::Classic => {
            let (glyph, sub) = match side {
                Some(1) => ("正", "正面"),
                Some(0) => ("反", "反面"),
                _ => ("?", "待投掷"),
            };
            view! {
                <span class="coin-ring"></span>
                <span class="coin-glyph">{glyph}</span>
                {(!compact).then(|| view! { <span class="coin-sub">{sub}</span> })}
            }
            .into_any()
        }
        CoinStyle::BronzeCash => {
            let is_heads = side == Some(1);
            let is_tails = side == Some(0);
            view! {
                <span class="coin-ring"></span>
                <span class="coin-hole" aria-hidden="true"></span>
                {if is_heads {
                    view! {
                        <span class="coin-cash-char cash-top">"开"</span>
                        <span class="coin-cash-char cash-bottom">"元"</span>
                        <span class="coin-cash-char cash-right">"通"</span>
                        <span class="coin-cash-char cash-left">"宝"</span>
                    }
                    .into_any()
                } else if is_tails {
                    coin_motif_svg(CoinStyle::BronzeCash).into_any()
                } else {
                    view! {
                        <span class="coin-cash-char cash-top">"铜"</span>
                        {(!compact).then(|| view! { <span class="coin-cash-char cash-bottom">"钱"</span> })}
                    }
                    .into_any()
                }}
            }
            .into_any()
        }
        _ => match side {
            Some(1) => {
                let (glyph, sub, glyph_cls) = match coin_style {
                    CoinStyle::Cny => ("1元", "RMB", "coin-glyph coin-glyph-num"),
                    CoinStyle::Usd => ("25¢", "LIBERTY", "coin-glyph coin-glyph-num"),
                    CoinStyle::Eur => ("1€", "EURO", "coin-glyph coin-glyph-num"),
                    CoinStyle::SilverDollar => ("壹圓", "银元", "coin-glyph coin-glyph-serif"),
                    CoinStyle::CasinoChip => ("100", "♠", "coin-glyph coin-glyph-num"),
                    _ => ("正", "正面", "coin-glyph"),
                };
                view! {
                    <span class="coin-ring"></span>
                    <span class=glyph_cls>{glyph}</span>
                    {(!compact).then(|| view! { <span class="coin-sub">{sub}</span> })}
                }
                .into_any()
            }
            Some(0) => view! {
                <span class="coin-ring"></span>
                {coin_motif_svg(coin_style)}
            }
            .into_any(),
            _ => {
                let (glyph, glyph_cls) = match coin_style {
                    CoinStyle::Cny => ("¥", "coin-glyph"),
                    CoinStyle::Usd => ("$", "coin-glyph"),
                    CoinStyle::Eur => ("€", "coin-glyph"),
                    CoinStyle::SilverDollar => ("銀", "coin-glyph coin-glyph-serif"),
                    CoinStyle::CasinoChip => ("♠", "coin-glyph"),
                    _ => ("?", "coin-glyph"),
                };
                view! {
                    <span class="coin-ring"></span>
                    <span class=glyph_cls>{glyph}</span>
                    {(!compact).then(|| view! { <span class="coin-sub">"待投掷"</span> })}
                }
                .into_any()
            }
        },
    }
}

/// 渲染单枚硬币（1 = 正面，0 = 反面，None = 待投掷；支持 2D / 3D 与多种硬币外观样式）。
pub fn render_coin(
    side: Option<i64>,
    flipping: bool,
    compact: bool,
    style: VisualStyle,
    coin_style: CoinStyle,
) -> impl IntoView {
    let style_cls = coin_style.css_class();
    let (face_cls, label) = match side {
        Some(1) => ("coin-heads", "正面"),
        Some(0) => ("coin-tails", "反面"),
        _ => ("coin-idle", "待投掷"),
    };
    let title = format!("{} · {label}", coin_style.label());

    match style {
        VisualStyle::Flat2D => {
            let cls = format!("coin {face_cls} {style_cls}");
            view! {
                <div
                    class=cls
                    class:coin-sm=compact
                    class:is-flipping=flipping
                    aria-label=title.clone()
                    title=title
                >
                    {coin_face_inner(side, compact, coin_style)}
                </div>
            }
            .into_any()
        }
        VisualStyle::Cube3D => {
            let state_class = match side {
                Some(1) => "coin-3d-body show-heads",
                Some(0) => "coin-3d-body show-tails",
                _ => "coin-3d-body show-idle",
            };
            let is_idle = side.is_none();
            let wrap_cls = format!("coin-3d {style_cls}");
            let front_side = if is_idle { None } else { Some(1) };
            view! {
                <div
                    class=wrap_cls
                    class:coin-3d-sm=compact
                    class:is-flipping=flipping
                    aria-label=title.clone()
                    title=title
                >
                    <div class=state_class>
                        <div class=if is_idle { "coin-3d-face coin-3d-front coin-idle" } else { "coin-3d-face coin-3d-front coin-heads" }>
                            {coin_face_inner(front_side, compact, coin_style)}
                        </div>
                        <span class="coin-3d-edge e1" aria-hidden="true"></span>
                        <span class="coin-3d-edge e2" aria-hidden="true"></span>
                        <span class="coin-3d-edge e3" aria-hidden="true"></span>
                        <span class="coin-3d-edge e4" aria-hidden="true"></span>
                        <div class="coin-3d-face coin-3d-back coin-tails">
                            {coin_face_inner(Some(0), compact, coin_style)}
                        </div>
                    </div>
                </div>
            }
            .into_any()
        }
    }
}

/// 截断签名：保留头 16 字符 + 尾 6 字符（base64，纯 ASCII，按字节切安全）。
fn truncate_signature(sig: &str) -> String {
    let bytes = sig.as_bytes();
    if bytes.len() <= 30 {
        sig.to_string()
    } else {
        let head = &sig[..16];
        let tail = &sig[bytes.len() - 6..];
        format!("{head}…{tail}")
    }
}

/// 渲染第 `i` 张结果卡片（默认 2D 样式；随机数/彩票页使用）。
pub fn result_card(
    cards: ReadSignal<Vec<CardData>>,
    set_cards: WriteSignal<Vec<CardData>>,
    i: usize,
) -> impl IntoView {
    result_card_styled(cards, set_cards, i, None)
}

/// 渲染第 `i` 张结果卡片，支持按 `visual_style` 响应式切换骰子 / 硬币的 2D / 3D 展示，
/// 且每张卡片均支持单条删除。
pub fn result_card_styled(
    cards: ReadSignal<Vec<CardData>>,
    set_cards: WriteSignal<Vec<CardData>>,
    i: usize,
    visual_style: Option<ReadSignal<VisualStyle>>,
) -> impl IntoView {
    let toggle = move |_| {
        set_cards.update(|cs| {
            if let Some(c) = cs.get_mut(i) {
                c.expanded = !c.expanded;
            }
        });
    };
    let copy = move |_| {
        let text = cards
            .get()
            .get(i)
            .and_then(|c| c.signatures.first().map(|s| s.value.clone()))
            .unwrap_or_default();
        spawn_local(async move {
            copy_to_clipboard(&text).await;
            set_cards.update(|cs| {
                if let Some(c) = cs.get_mut(i) {
                    c.copied = true;
                }
            });
        });
    };
    let remove = move |_| {
        set_cards.update(|cs| {
            if i < cs.len() {
                cs.remove(i);
            }
        });
    };

    view! {
        <div class="card result" class:is-latest=move || i == 0>
            <div class="card-head">
                <span class="card-tags">
                    {move || cards.get().get(i).map(|c| {
                        let is_qixing = c.badge == "七星彩";
                        if c.badge.is_empty() {
                            return ().into_any();
                        }
                        view! {
                            <span class="card-tag" class:qixing=is_qixing>
                                {c.badge.clone()}
                            </span>
                        }
                        .into_any()
                    })}
                    <span class="card-index">
                        {move || cards.get().get(i).map(|c| format!("#{}", c.index)).unwrap_or_default()}
                    </span>
                </span>
                <span>
                    {move || cards.get().get(i).map(|c| c.meta.clone()).unwrap_or_default()}
                </span>
            </div>

            // 主内容：号码球 / 骰子 / 硬币 / 普通大号文本
            {move || {
                let Some(card) = cards.get().get(i).cloned() else {
                    return ().into_any();
                };
                let CardData { headline, visual, .. } = card;
                match visual {
                    CardVisual::Lotto(b) => view! {
                        <div class="balls">
                            <div class="ball-group">
                                <span class="ball-label">"前区"</span>
                                {b.front
                                    .iter()
                                    .map(|n| view! { <span class="ball ball-front">{format!("{n}")}</span> })
                                    .collect_view()}
                            </div>
                            <div class="ball-group">
                                <span class="ball-label">"后区"</span>
                                {b.back
                                    .iter()
                                    .map(|n| view! { <span class="ball ball-back">{format!("{n}")}</span> })
                                    .collect_view()}
                            </div>
                        </div>
                    }
                    .into_any(),
                    CardVisual::Dice(rolls) => {
                        let style = visual_style.map(|s| s.get()).unwrap_or(VisualStyle::Flat2D);
                        let total: i64 = rolls.iter().sum();
                        view! {
                            <div class="card-visual card-dice">
                                <div class="card-dice-list">
                                    {rolls
                                        .into_iter()
                                        .map(|v| render_die_result(v, true, style))
                                        .collect_view()}
                                </div>
                                <span class="card-dice-sum">
                                    <span class="card-dice-sum-label">"合计"</span>
                                    <strong class="card-dice-sum-val">{format!("{total} 点")}</strong>
                                </span>
                            </div>
                        }
                        .into_any()
                    }
                    CardVisual::Coins { flips, coin_style } => {
                        let style = visual_style.map(|s| s.get()).unwrap_or(VisualStyle::Flat2D);
                        view! {
                            <div class="card-visual card-coins">
                                {flips
                                    .into_iter()
                                    .map(|v| {
                                        let is_heads = v == 1;
                                        view! {
                                            <div class="card-coin-item">
                                                {render_coin(Some(v), false, true, style, coin_style)}
                                                <span
                                                    class="coin-side-badge"
                                                    class:is-heads=is_heads
                                                    class:is-tails=!is_heads
                                                >
                                                    {if is_heads { "正面" } else { "反面" }}
                                                </span>
                                            </div>
                                        }
                                    })
                                    .collect_view()}
                            </div>
                        }
                        .into_any()
                    }
                    CardVisual::Text => view! {
                        <div class="card-num">{headline}</div>
                    }
                    .into_any(),
                }
            }}

            {move || {
                let expanded = cards.get().get(i).map(|c| c.expanded).unwrap_or(false);
                if expanded {
                    view! {
                        <div class="sig-full">
                            {move || cards.get().get(i).map(|c| {
                                c.signatures
                                    .iter()
                                    .map(|s| {
                                        let label = s.label.clone().unwrap_or_default();
                                        format!("{label}{}", s.value)
                                    })
                                    .collect::<Vec<_>>()
                                    .join("\n")
                            }).unwrap_or_default()}
                        </div>
                    }
                    .into_any()
                } else {
                    ().into_any()
                }
            }}

            <div class="card-foot">
                <span class="sig">
                    {move || cards.get().get(i).map(|c| {
                        c.signatures
                            .first()
                            .map(|s| format!("签名 {}", truncate_signature(&s.value)))
                            .unwrap_or_default()
                    }).unwrap_or_default()}
                </span>
                <button class="btn btn-ghost btn-sm" on:click=toggle>
                    {move || if cards.get().get(i).map(|c| c.expanded).unwrap_or(false) { "收起" } else { "展开" }}
                </button>
                <button class="btn btn-ghost btn-sm" on:click=copy>
                    {move || if cards.get().get(i).map(|c| c.copied).unwrap_or(false) { "已复制 ✓" } else { "复制" }}
                </button>
                <button
                    class="btn btn-ghost btn-sm btn-danger-ghost"
                    type="button"
                    title="删除该条结果"
                    on:click=remove
                >
                    "删除"
                </button>
            </div>
        </div>
    }
}
