//! 随机数采样动画弹窗：极光大气熵源解码仪。
//!
//! 采样与解码动画全程由纯 CSS 确定性关键帧驱动，不使用任何本地伪随机；
//! 最终揭晓的数字 100% 来自 RANDOM.ORG Signed API 真实返回。

use leptos::prelude::*;

/// 随机数采样动画所处阶段。
#[derive(Clone, Copy, PartialEq, Eq)]
pub enum RandomDrawPhase {
    Idle,
    Sampling,
    Revealing,
    Done,
}

/// 随机数采样弹窗状态（由 `RandomPage` 驱动）。
#[derive(Clone)]
pub struct RandomStageState {
    pub open: bool,
    pub phase: RandomDrawPhase,
    pub min: i64,
    pub max: i64,
    /// 已逐位揭晓的真实结果字符（来自 RANDOM.ORG 接口）。
    pub revealed_chars: Vec<char>,
    /// 真实结果总字符数（用于渲染未揭晓占位槽）。
    pub total_chars: usize,
    pub serial_number: Option<u64>,
}

impl Default for RandomStageState {
    fn default() -> Self {
        Self {
            open: false,
            phase: RandomDrawPhase::Idle,
            min: 1,
            max: 100,
            revealed_chars: Vec::new(),
            total_chars: 0,
            serial_number: None,
        }
    }
}

/// 渲染随机数极光熵源采样弹窗（仅在 `stage.open == true` 时挂载）。
pub fn random_stage_modal(
    stage: ReadSignal<RandomStageState>,
    set_stage: WriteSignal<RandomStageState>,
    skip_anim: RwSignal<bool>,
) -> impl IntoView {
    let close_if_done = move |_| {
        if stage.get_untracked().phase == RandomDrawPhase::Done {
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
                    aria-label="大气真随机数采样"
                    on:click=close_if_done
                >
                    <div
                        class="card modal-dialog random-stage"
                        class:is-sampling=move || stage.get().phase == RandomDrawPhase::Sampling
                        class:is-revealing=move || stage.get().phase == RandomDrawPhase::Revealing
                        class:is-done=move || stage.get().phase == RandomDrawPhase::Done
                        on:click=|ev| ev.stop_propagation()
                    >
                        <div class="stage-head">
                            <div class="stage-title-wrap">
                                <h2 class="stage-title">"大气熵源 · 真随机采样"</h2>
                                <span class="stage-status">
                                    <span class="status-dot"></span>
                                    {move || {
                                        let s = stage.get();
                                        match s.phase {
                                            RandomDrawPhase::Idle => "准备就绪".to_string(),
                                            RandomDrawPhase::Sampling => "采集大气噪声中…".to_string(),
                                            RandomDrawPhase::Revealing => "数字签名解码中…".to_string(),
                                            RandomDrawPhase::Done => match s.serial_number {
                                                Some(sn) => format!("采样完成 · 序列号 #{sn}"),
                                                None => "采样完成".to_string(),
                                            },
                                        }
                                    }}
                                </span>
                            </div>

                            {move || {
                                let phase = stage.get().phase;
                                if phase == RandomDrawPhase::Sampling || phase == RandomDrawPhase::Revealing {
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

                        <div class="random-range-pill">
                            {move || {
                                let s = stage.get();
                                format!("目标区间  [ {} , {} ]", s.min, s.max)
                            }}
                        </div>

                        <div class="reactor">
                            <div class="reactor-ring reactor-ring-outer" aria-hidden="true"></div>
                            <div class="reactor-ring reactor-ring-inner" aria-hidden="true"></div>
                            <div class="reactor-core">
                                {move || {
                                    let s = stage.get();
                                    match s.phase {
                                        RandomDrawPhase::Idle | RandomDrawPhase::Sampling => {
                                            view! {
                                                <div class="spectrum" aria-hidden="true">
                                                    <span class="spec-bar b1"></span>
                                                    <span class="spec-bar b2"></span>
                                                    <span class="spec-bar b3"></span>
                                                    <span class="spec-bar b4"></span>
                                                    <span class="spec-bar b5"></span>
                                                    <span class="spec-bar b6"></span>
                                                    <span class="spec-bar b7"></span>
                                                    <span class="spec-bar b8"></span>
                                                    <span class="spec-bar b9"></span>
                                                </div>
                                                <div class="reel-window" aria-hidden="true">
                                                    <div class="reel-col r1">"0 1 2 3 4 5 6 7 8 9 0 1 2 3 4"</div>
                                                    <div class="reel-col r2">"9 8 7 6 5 4 3 2 1 0 9 8 7 6 5"</div>
                                                    <div class="reel-col r3">"3 7 1 5 9 2 6 0 4 8 3 7 1 5 9"</div>
                                                </div>
                                            }
                                            .into_any()
                                        }
                                        RandomDrawPhase::Revealing | RandomDrawPhase::Done => {
                                            let total = s.total_chars.max(s.revealed_chars.len());
                                            let revealed = s.revealed_chars;
                                            let compact = total >= 8;
                                            view! {
                                                <div class="reveal-digits" class:is-compact=compact>
                                                    {(0..total)
                                                        .map(|idx| {
                                                            if let Some(&ch) = revealed.get(idx) {
                                                                view! {
                                                                    <span class="reveal-digit">{ch.to_string()}</span>
                                                                }
                                                                .into_any()
                                                            } else {
                                                                view! {
                                                                    <span class="reveal-digit is-pending">"·"</span>
                                                                }
                                                                .into_any()
                                                            }
                                                        })
                                                        .collect_view()}
                                                </div>
                                            }
                                            .into_any()
                                        }
                                    }
                                }}
                            </div>
                        </div>

                        <div class="modal-foot">
                            {move || {
                                if stage.get().phase == RandomDrawPhase::Done {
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
                                        <span class="modal-hint">"随机性 100% 实时来自 RANDOM.ORG 大气噪声接口"</span>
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
