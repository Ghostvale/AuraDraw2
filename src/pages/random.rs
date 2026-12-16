//! 功能一：随机数。一次点击 = 一个数字 = 一张卡片（含极光熵源采样弹窗动画）。
//!
//! v1 隐藏「生成数量」与「是否允许重复」（方案 Y，见 docs/DESIGN.md §0），
//! 批量生成留待后续版本。只通过按钮触发生成，不做滚动自动加载。

use leptos::prelude::*;
use leptos::task::spawn_local;

use crate::components::random_stage::{RandomDrawPhase, RandomStageState, random_stage_modal};
use crate::components::result_card::{CardData, CardVisual, SignatureItem, result_card};
use crate::util::random_signed::{format_completion_time, generate_signed_integer};
use crate::util::sleep_ms;

/// 采样弹窗最短动画时长（毫秒），避免接口极快返回时画面一闪而过。
const MIN_SAMPLE_MS: u32 = 950;

/// 可随时被「跳过动画」打断的分段等待。
async fn wait_or_skip(ms: u32, skip_anim: RwSignal<bool>) {
    let mut waited = 0u32;
    while waited < ms && !skip_anim.get_untracked() {
        let step = (ms - waited).min(70);
        sleep_ms(step).await;
        waited += step;
    }
}

#[allow(non_snake_case)]
pub fn RandomPage() -> impl IntoView {
    let (min, set_min) = signal(String::from("1"));
    let (max, set_max) = signal(String::from("100"));
    let (form_error, set_form_error) = signal(None::<String>);
    let (loading, set_loading) = signal(false);
    let (cards, set_cards) = signal(Vec::<CardData>::new());
    let next_index = RwSignal::new(1usize);
    let (stage, set_stage) = signal(RandomStageState::default());
    let skip_anim = RwSignal::new(false);

    // 触发生成（「生成」按钮）
    let start = move || {
        if loading.get() {
            return;
        }
        let min_v: i64 = match min.get().trim().parse() {
            Ok(v) => v,
            Err(_) => {
                set_form_error.set(Some("最小值必须是整数".into()));
                return;
            }
        };
        let max_v: i64 = match max.get().trim().parse() {
            Ok(v) => v,
            Err(_) => {
                set_form_error.set(Some("最大值必须是整数".into()));
                return;
            }
        };
        if !(-1_000_000_000..=1_000_000_000).contains(&min_v) {
            set_form_error.set(Some(
                "最小值超出范围 [-1,000,000,000, 1,000,000,000]".into(),
            ));
            return;
        }
        if !(-1_000_000_000..=1_000_000_000).contains(&max_v) {
            set_form_error.set(Some(
                "最大值超出范围 [-1,000,000,000, 1,000,000,000]".into(),
            ));
            return;
        }
        if min_v > max_v {
            set_form_error.set(Some("最小值不能大于最大值".into()));
            return;
        }

        set_loading.set(true);
        set_form_error.set(None);
        skip_anim.set(false);
        set_stage.set(RandomStageState {
            open: true,
            phase: RandomDrawPhase::Sampling,
            min: min_v,
            max: max_v,
            revealed_chars: Vec::new(),
            total_chars: 0,
            serial_number: None,
        });

        let (set_loading, set_cards, set_form_error, set_stage) =
            (set_loading, set_cards, set_form_error, set_stage);
        spawn_local(async move {
            let started_at = js_sys::Date::now();
            let mut cooldown_ms = 0u32;
            match generate_signed_integer(min_v, max_v).await {
                Ok(resp) => {
                    cooldown_ms = resp.advisory_delay.min(1500) as u32;
                    let value = resp
                        .data
                        .first()
                        .map(|v| v.to_string())
                        .unwrap_or_else(|| "?".into());
                    let chars: Vec<char> = value.chars().collect();

                    let elapsed = (js_sys::Date::now() - started_at).max(0.0) as u32;
                    if elapsed < MIN_SAMPLE_MS {
                        wait_or_skip(MIN_SAMPLE_MS - elapsed, skip_anim).await;
                    }

                    if !skip_anim.get_untracked() {
                        set_stage.set(RandomStageState {
                            open: true,
                            phase: RandomDrawPhase::Revealing,
                            min: min_v,
                            max: max_v,
                            revealed_chars: Vec::new(),
                            total_chars: chars.len(),
                            serial_number: Some(resp.serial_number),
                        });

                        let mut revealed = Vec::with_capacity(chars.len());
                        for &ch in &chars {
                            if skip_anim.get_untracked() {
                                break;
                            }
                            revealed.push(ch);
                            set_stage.update(|s| s.revealed_chars = revealed.clone());
                            wait_or_skip(110, skip_anim).await;
                        }
                    }

                    let skipped = skip_anim.get_untracked();
                    set_stage.set(RandomStageState {
                        open: !skipped,
                        phase: RandomDrawPhase::Done,
                        min: min_v,
                        max: max_v,
                        revealed_chars: chars,
                        total_chars: value.chars().count(),
                        serial_number: Some(resp.serial_number),
                    });

                    set_cards.update(|cs| {
                        let idx = next_index.get_untracked();
                        next_index.set(idx + 1);
                        cs.insert(
                            0,
                            CardData {
                                index: idx,
                                headline: value,
                                meta: format!(
                                    "完成 {} · 序列号 {}",
                                    format_completion_time(&resp.completion_time),
                                    resp.serial_number
                                ),
                                signatures: vec![SignatureItem {
                                    label: None,
                                    value: resp.signature,
                                }],
                                visual: CardVisual::Text,
                                badge: String::new(),
                                expanded: false,
                                copied: false,
                            },
                        );
                    });
                }
                Err(e) => {
                    set_stage.set(RandomStageState::default());
                    set_form_error.set(Some(e.to_string()));
                }
            }
            // 仅在跳过动画导致实际耗时短于 advisoryDelay 时补足剩余冷却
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
                <h1 class="page-title">"随机数"</h1>
                <p class="page-sub">"由大气噪声真随机生成 · 每次生成带 RANDOM.ORG 数字签名"</p>
            </div>

            <div class="card form">
                <div class="form-grid">
                    <div class="field">
                        <label>"最小值"</label>
                        <input
                            class="input"
                            type="text"
                            placeholder="如 -1000"
                            value="1"
                            disabled=move || loading.get()
                            on:input=move |ev| set_min.set(event_target_value(&ev))
                        />
                    </div>
                    <div class="field">
                        <label>"最大值"</label>
                        <input
                            class="input"
                            type="text"
                            placeholder="如 1000"
                            value="100"
                            disabled=move || loading.get()
                            on:input=move |ev| set_max.set(event_target_value(&ev))
                        />
                    </div>
                </div>

                <div class="row">
                    <button
                        class="btn btn-primary"
                        disabled=move || loading.get()
                        on:click=move |_| start()
                    >
                        {move || if loading.get() {
                            view! {
                                <span class="spinner"></span>
                                "采样中…"
                            }
                            .into_any()
                        } else {
                            view! { "开始采样" }.into_any()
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
                {move || form_error.get().map(|e| view! { <p class="form-error">{e}</p> }.into_any())}
            </div>

            {random_stage_modal(stage, set_stage, skip_anim)}

            {move || if cards.get().is_empty() {
                view! {
                    <div class="card empty-hint">
                        "点击「开始采样」获取一个大气真随机数\n新生成的数字会置顶显示，附带 RANDOM.ORG 数字签名"
                    </div>
                }
                .into_any()
            } else {
                view! {
                    <div class="results">
                        <div class="results-head">
                            <p class="results-count">
                                "生成结果 · " <b>{move || cards.get().len().to_string()}</b> " 张"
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
