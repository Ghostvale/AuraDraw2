//! 超级大乐透开奖舞台：双区透明玻璃摇奖舱 + 7 槽位逐球揭晓。
//!
//! 动画仅作视觉仪式感，所有落位号码 100% 来自 RANDOM.ORG Signed API 真实返回。

use leptos::prelude::*;

/// 开奖舞台所处阶段。
#[derive(Clone, Copy, PartialEq, Eq)]
pub enum DrawPhase {
    Idle,
    Spinning,
    Revealing,
    Done,
}

/// 开奖舞台状态（由 `GamePage` 驱动）。
#[derive(Clone)]
pub struct LottoStageState {
    pub phase: DrawPhase,
    pub front_revealed: Vec<i64>,
    pub back_revealed: Vec<i64>,
    pub serial_number: Option<u64>,
}

impl Default for LottoStageState {
    fn default() -> Self {
        Self {
            phase: DrawPhase::Idle,
            front_revealed: Vec::new(),
            back_revealed: Vec::new(),
            serial_number: None,
        }
    }
}

const FRONT_DECOR: [(&str, &str); 8] = [
    ("m1", "3"),
    ("m2", "9"),
    ("m3", "14"),
    ("m4", "19"),
    ("m5", "23"),
    ("m6", "28"),
    ("m7", "31"),
    ("m8", "35"),
];

const BACK_DECOR: [(&str, &str); 6] = [
    ("m1", "2"),
    ("m2", "5"),
    ("m3", "7"),
    ("m4", "9"),
    ("m5", "11"),
    ("m6", "12"),
];

/// 渲染超级大乐透双区摇奖舱与逐球揭晓槽位。
pub fn lotto_stage(stage: ReadSignal<LottoStageState>, skip_anim: RwSignal<bool>) -> impl IntoView {
    view! {
        <div
            class="card lotto-stage"
            class:is-spinning=move || stage.get().phase == DrawPhase::Spinning
            class:is-revealing=move || stage.get().phase == DrawPhase::Revealing
            class:is-done=move || stage.get().phase == DrawPhase::Done
        >
            <div class="stage-head">
                <div class="stage-title-wrap">
                    <h2 class="stage-title">"大乐透真随机摇奖舱"</h2>
                    <span class="stage-status">
                        <span class="status-dot"></span>
                        {move || {
                            let s = stage.get();
                            match s.phase {
                                DrawPhase::Idle => "待机就绪 · 等待摇奖".to_string(),
                                DrawPhase::Spinning => "大气噪声采样 · 摇奖中…".to_string(),
                                DrawPhase::Revealing => "正在逐球揭晓…".to_string(),
                                DrawPhase::Done => match s.serial_number {
                                    Some(sn) => format!("开奖完成 · 序列号 #{sn}"),
                                    None => "开奖完成".to_string(),
                                },
                            }
                        }}
                    </span>
                </div>

                {move || {
                    let phase = stage.get().phase;
                    if phase == DrawPhase::Spinning || phase == DrawPhase::Revealing {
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
                        view! {}.into_any()
                    }
                }}
            </div>

            <div class="stage-drums" aria-hidden="true">
                <div class="drum-wrap">
                    <div class="drum drum-front">
                        <div class="drum-ring"></div>
                        <div class="drum-glass">
                            {FRONT_DECOR
                                .into_iter()
                                .map(|(cls, label)| {
                                    view! { <span class=format!("mini-ball {cls}")>{label}</span> }
                                })
                                .collect_view()}
                        </div>
                    </div>
                    <span class="drum-label">"前区摇奖舱 · 1–35"</span>
                </div>

                <div class="drum-wrap">
                    <div class="drum drum-back">
                        <div class="drum-ring"></div>
                        <div class="drum-glass">
                            {BACK_DECOR
                                .into_iter()
                                .map(|(cls, label)| {
                                    view! { <span class=format!("mini-ball {cls}")>{label}</span> }
                                })
                                .collect_view()}
                        </div>
                    </div>
                    <span class="drum-label">"后区摇奖舱 · 1–12"</span>
                </div>
            </div>

            <div class="stage-tray">
                <div class="tray-group">
                    <span class="tray-label">"前区"</span>
                    <div class="tray-slots">
                        {(0..5)
                            .map(|idx| {
                                view! {
                                    {move || {
                                        match stage.get().front_revealed.get(idx).copied() {
                                            Some(num) => view! {
                                                <span class="slot-ball ball-front">{format!("{num}")}</span>
                                            }
                                            .into_any(),
                                            None => view! {
                                                <span class="slot">"·"</span>
                                            }
                                            .into_any(),
                                        }
                                    }}
                                }
                            })
                            .collect_view()}
                    </div>
                </div>

                <div class="tray-group">
                    <span class="tray-label">"后区"</span>
                    <div class="tray-slots">
                        {(0..2)
                            .map(|idx| {
                                view! {
                                    {move || {
                                        match stage.get().back_revealed.get(idx).copied() {
                                            Some(num) => view! {
                                                <span class="slot-ball ball-back">{format!("{num}")}</span>
                                            }
                                            .into_any(),
                                            None => view! {
                                                <span class="slot">"·"</span>
                                            }
                                            .into_any(),
                                        }
                                    }}
                                }
                            })
                            .collect_view()}
                    </div>
                </div>
            </div>
        </div>
    }
}
