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
    /// 投掷骰子（直接展示每颗骰子点数图形）。
    Dice(Vec<i64>),
    /// 投掷硬币（直接展示每枚硬币正反面图形，1 = 正面，0 = 反面）。
    Coins(Vec<i64>),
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

/// 渲染单颗六面骰（标准点数排布，1 点高亮；`compact` 用于结果卡片内缩略展示）。
pub fn render_die(value: i64, rolling: bool, compact: bool) -> impl IntoView {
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
        <div
            class="die"
            class:die-sm=compact
            class:is-rolling=rolling
            aria-label=format!("{value} 点")
            title=format!("{value} 点")
        >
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

/// 渲染单枚硬币（1 = 正面金色，0 = 反面极光紫青，None = 待投掷；`compact` 用于结果卡片）。
pub fn render_coin(side: Option<i64>, flipping: bool, compact: bool) -> impl IntoView {
    let (face_class, glyph, label) = match side {
        Some(1) => ("coin coin-heads", "正", "正面"),
        Some(0) => ("coin coin-tails", "反", "反面"),
        _ => ("coin coin-idle", "?", "待投掷"),
    };

    view! {
        <div
            class=face_class
            class:coin-sm=compact
            class:is-flipping=flipping
            aria-label=label
            title=label
        >
            <span class="coin-ring"></span>
            <span class="coin-glyph">{glyph}</span>
            {(!compact).then(|| view! { <span class="coin-sub">{label}</span> })}
        </div>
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

/// 渲染第 `i` 张结果卡片。数据从 `cards` 信号实时读取，
/// 展开/复制状态通过 `set_cards` 写回。
pub fn result_card(
    cards: ReadSignal<Vec<CardData>>,
    set_cards: WriteSignal<Vec<CardData>>,
    i: usize,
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
                    CardVisual::Dice(rolls) => view! {
                        <div class="card-visual card-dice">
                            {rolls
                                .into_iter()
                                .map(|v| render_die(v, false, true))
                                .collect_view()}
                        </div>
                    }
                    .into_any(),
                    CardVisual::Coins(flips) => view! {
                        <div class="card-visual card-coins">
                            {flips
                                .into_iter()
                                .map(|v| render_coin(Some(v), false, true))
                                .collect_view()}
                        </div>
                    }
                    .into_any(),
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
            </div>
        </div>
    }
}
