//! 功能二：彩票号码。支持体彩超级大乐透（含双区摇奖开奖动画）/ 七星彩 · 单注。
//!
//! 一次点击 = 一注 = 一张卡片：
//! - 大乐透：前区 5 个 1–35 不重复 + 后区 2 个 1–12 不重复（展示时前后区各升序排序）；
//! - 七星彩：前区 6 位 0–9（可重复、按位排列）+ 后区 1 个 0–14。
//!
//! 只通过按钮触发生成，不做滚动自动加载。

use leptos::prelude::*;
use leptos::task::spawn_local;

use crate::components::lottery_ticket::lottery_ticket_modal;
use crate::components::lotto_stage::{DrawPhase, LottoStageState, lotto_stage_modal};
use crate::components::result_card::{
    CardData, CardVisual, LottoBalls, SignatureItem, result_card,
};
use crate::util::random_signed::{
    LotteryKind, TicketEntry, format_lotto, format_qixing, generate_signed_lotto,
    generate_signed_qixing, lotto_balls, qixing_balls,
};
use crate::util::sleep_ms;

/// 游戏类型选项（值同时作为卡片徽章文本）。
const GAME_LOTTO: &str = "体彩 · 超级大乐透";
const GAME_QIXING: &str = "体彩 · 七星彩";

/// 摇奖最短视觉时长（毫秒），即使 API 极快返回也保留开奖仪式感。
const MIN_SPIN_MS: u32 = 1100;

/// 各游戏的规则说明（表单下方提示）。
fn game_rule_desc(game: &str) -> &'static str {
    match game {
        GAME_LOTTO => "前区 5 个（1–35）不重复 · 后区 2 个（1–12）不重复",
        GAME_QIXING => "前区 6 位（0–9，可重复、按位排列）· 后区 1 个（0–14）",
        _ => "",
    }
}

/// 可随时被「跳过动画」打断的分段等待。
async fn wait_or_skip(ms: u32, skip_anim: RwSignal<bool>) {
    let mut waited = 0u32;
    while waited < ms && !skip_anim.get_untracked() {
        let step = (ms - waited).min(75);
        sleep_ms(step).await;
        waited += step;
    }
}

/// 下拉箭头图标（select 右侧，替代浏览器默认样式）。
fn chevron_icon() -> impl IntoView {
    view! {
        <svg
            class="chevron"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
        >
            <path d="M6 9l6 6 6-6"></path>
        </svg>
    }
}

#[allow(non_snake_case)]
pub fn LotteryPage() -> impl IntoView {
    let (game_type, set_game_type) = signal(String::from(GAME_LOTTO));
    let (_variant, set_variant) = signal(String::from("单注"));
    let (error, set_error) = signal(None::<String>);
    let (loading, set_loading) = signal(false);
    let (cards, set_cards) = signal(Vec::<CardData>::new());
    // 单调递增序号：单条删除后保留其余卡片 `#N`，新生成结果继续顺延；清空时重置为 1。
    let next_index = RwSignal::new(1usize);
    let (ticket_open, set_ticket_open) = signal(false);
    let (ticket_entries, set_ticket_entries) = signal(Vec::<TicketEntry>::new());
    let next_ticket_id = RwSignal::new(1usize);
    let (stage, set_stage) = signal(LottoStageState::default());
    let skip_anim = RwSignal::new(false);

    let open_ticket = move |_| {
        let mut list = cards.get_untracked();
        // 结果列表为新结果置顶，生成票面时按原始 `#` 序号正序排列
        list.sort_by_key(|c| c.index);
        let mut entries = Vec::with_capacity(list.len());
        let mut id = next_ticket_id.get_untracked();
        for c in list {
            let Some(kind) = LotteryKind::from_badge(&c.badge) else {
                continue;
            };
            if let CardVisual::Lotto(b) = c.visual {
                entries.push(TicketEntry {
                    id,
                    kind,
                    front: b.front,
                    back: b.back,
                    manual: false,
                    source_index: Some(c.index),
                });
                id += 1;
            }
        }
        next_ticket_id.set(id);
        set_ticket_entries.set(entries);
        set_ticket_open.set(true);
    };

    let start = move || {
        if loading.get() {
            return;
        }
        let game = game_type.get();
        set_loading.set(true);
        set_error.set(None);

        let (set_loading, set_cards, set_error, set_stage) =
            (set_loading, set_cards, set_error, set_stage);

        if game == GAME_LOTTO {
            skip_anim.set(false);
            set_stage.set(LottoStageState {
                open: true,
                phase: DrawPhase::Spinning,
                front_revealed: Vec::new(),
                back_revealed: Vec::new(),
                serial_number: None,
            });

            spawn_local(async move {
                let started_at = js_sys::Date::now();
                match generate_signed_lotto().await {
                    Ok(resp) => {
                        let (front, back) = lotto_balls(&resp);
                        let (headline, meta) = format_lotto(&resp);

                        // 补足最短摇奖时长，避免高速返回时画面一闪而过
                        let elapsed = (js_sys::Date::now() - started_at).max(0.0) as u32;
                        if elapsed < MIN_SPIN_MS {
                            wait_or_skip(MIN_SPIN_MS - elapsed, skip_anim).await;
                        }

                        if !skip_anim.get_untracked() {
                            set_stage.set(LottoStageState {
                                open: true,
                                phase: DrawPhase::Revealing,
                                front_revealed: Vec::new(),
                                back_revealed: Vec::new(),
                                serial_number: Some(resp.serial_number),
                            });

                            let mut revealed_front = Vec::with_capacity(front.len());
                            for &num in &front {
                                if skip_anim.get_untracked() {
                                    break;
                                }
                                revealed_front.push(num);
                                set_stage.update(|s| s.front_revealed = revealed_front.clone());
                                wait_or_skip(250, skip_anim).await;
                            }

                            if !skip_anim.get_untracked() {
                                wait_or_skip(200, skip_anim).await;
                            }

                            let mut revealed_back = Vec::with_capacity(back.len());
                            for &num in &back {
                                if skip_anim.get_untracked() {
                                    break;
                                }
                                revealed_back.push(num);
                                set_stage.update(|s| s.back_revealed = revealed_back.clone());
                                wait_or_skip(310, skip_anim).await;
                            }
                        }

                        let skipped = skip_anim.get_untracked();
                        set_stage.set(LottoStageState {
                            open: !skipped,
                            phase: DrawPhase::Done,
                            front_revealed: front.clone(),
                            back_revealed: back.clone(),
                            serial_number: Some(resp.serial_number),
                        });

                        set_cards.update(|cs| {
                            let idx = next_index.get_untracked();
                            next_index.set(idx + 1);
                            cs.insert(
                                0,
                                CardData {
                                    index: idx,
                                    headline,
                                    meta,
                                    signatures: vec![SignatureItem {
                                        label: None,
                                        value: resp.signature,
                                    }],
                                    visual: CardVisual::Lotto(LottoBalls { front, back }),
                                    badge: String::from("超级大乐透"),
                                    expanded: false,
                                    copied: false,
                                },
                            );
                        });
                    }
                    Err(e) => {
                        set_stage.set(LottoStageState::default());
                        set_error.set(Some(e.to_string()));
                    }
                }
                set_loading.set(false);
            });
            return;
        }

        // 七星彩：直接生成并遵循 advisoryDelay 做短冷却
        spawn_local(async move {
            let mut cooldown_ms = 0u32;
            match generate_signed_qixing().await {
                Ok(resp) => {
                    cooldown_ms = resp.advisory_delay.min(1500) as u32;
                    let (front, back) = qixing_balls(&resp);
                    let (headline, meta) = format_qixing(&resp);
                    set_cards.update(|cs| {
                        let idx = next_index.get_untracked();
                        next_index.set(idx + 1);
                        cs.insert(
                            0,
                            CardData {
                                index: idx,
                                headline,
                                meta,
                                signatures: vec![SignatureItem {
                                    label: None,
                                    value: resp.signature,
                                }],
                                visual: CardVisual::Lotto(LottoBalls { front, back }),
                                badge: String::from("七星彩"),
                                expanded: false,
                                copied: false,
                            },
                        );
                    });
                }
                Err(e) => set_error.set(Some(e.to_string())),
            }
            if cooldown_ms > 0 {
                sleep_ms(cooldown_ms).await;
            }
            set_loading.set(false);
        });
    };

    view! {
        <section class="page-inner">
            <div class="page-head">
                <h1 class="page-title">"彩票"</h1>
                <p class="page-sub">
                    {move || match game_type.get().as_str() {
                        GAME_LOTTO => "体彩 · 超级大乐透 · 单注 · 真随机摇奖开奖 · 签名可验证",
                        GAME_QIXING => "体彩 · 七星彩 · 单注 · 签名可验证",
                        _ => "",
                    }}
                </p>
            </div>

            <div class="card form">
                <div class="form-grid">
                    <div class="field">
                        <label>"彩种类型"</label>
                        <div class="select-wrap">
                            <select
                                class="input"
                                disabled=move || loading.get()
                                on:change=move |ev| set_game_type.set(event_target_value(&ev))
                            >
                                <option value=GAME_LOTTO selected="true">{GAME_LOTTO}</option>
                                <option value=GAME_QIXING>{GAME_QIXING}</option>
                            </select>
                            {chevron_icon()}
                        </div>
                    </div>
                    <div class="field">
                        <label>"衍生玩法"</label>
                        <div class="select-wrap">
                            <select
                                class="input"
                                disabled=move || loading.get()
                                on:change=move |ev| set_variant.set(event_target_value(&ev))
                            >
                                <option value="单注" selected="true">"单注"</option>
                            </select>
                            {chevron_icon()}
                        </div>
                    </div>
                </div>

                <div class="row">
                    <button
                        class="btn btn-primary"
                        disabled=move || loading.get()
                        on:click=move |_| start()
                    >
                        {move || if loading.get() {
                            let label = if game_type.get() == GAME_LOTTO {
                                "开奖中…"
                            } else {
                                "生成中…"
                            };
                            view! {
                                <span class="spinner"></span>
                                {label}
                            }
                            .into_any()
                        } else if game_type.get() == GAME_LOTTO {
                            view! { "开始摇奖" }.into_any()
                        } else {
                            view! { "生成一注" }.into_any()
                        }}
                    </button>
                    {move || if !cards.get().is_empty() {
                        view! {
                            <button
                                class="btn btn-ghost"
                                disabled=move || loading.get()
                                on:click=move |_| {
                                    set_cards.set(Vec::new());
                                    next_index.set(1);
                                    set_stage.set(LottoStageState::default());
                                }
                            >
                                "清空结果"
                            </button>
                        }
                        .into_any()
                    } else {
                        ().into_any()
                    }}
                </div>
                <p class="page-sub">{move || game_rule_desc(&game_type.get())}</p>
                {move || error.get().map(|e| view! { <p class="form-error">{e}</p> }.into_any())}
            </div>

            {lotto_stage_modal(stage, set_stage, skip_anim)}
            {lottery_ticket_modal(
                ticket_open,
                set_ticket_open,
                ticket_entries,
                set_ticket_entries,
                next_ticket_id,
            )}

            {move || if cards.get().is_empty() {
                view! {
                    <div class="card empty-hint">
                        "点击上方按钮获取真随机号码\n新生成的一注会置顶显示，附带 RANDOM.ORG 数字签名"
                    </div>
                }
                .into_any()
            } else {
                view! {
                    <div class="results">
                        <div class="results-head">
                            <p class="results-count">
                                "生成结果 · " <b>{move || cards.get().len().to_string()}</b> " 注"
                            </p>
                            <button
                                class="btn btn-primary btn-sm"
                                type="button"
                                on:click=open_ticket
                            >
                                "生成彩票"
                            </button>
                        </div>
                        {move || (0..cards.get().len()).map(move |i| result_card(cards, set_cards, i)).collect_view()}
                    </div>
                }
                .into_any()
            }}
        </section>
    }
}
