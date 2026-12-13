//! 手指游戏组件：全屏空白多指触控舞台。
//!
//! 玩法流程：
//! 1. 点击「开始」进入全屏空白触控区；
//! 2. 每根手指按在屏幕上，指尖下显示一枚独立配色的发光双层圆环；
//! 3. 按压手指数量 `>= 2` 时自动开启 3 秒倒计时（手指增减会重置或取消倒计时）；
//! 4. 3 秒结束，圆环色彩在各手指之间快速跳跃并平滑减速（并发请求 RANDOM.ORG Signed API）；
//! 5. 最终停在真随机选中的唯一手指上：仅该手指保留彩色圆环与脉冲光晕，其余圆环全部转为灰色。

use leptos::prelude::*;
use leptos::task::spawn_local;

use crate::components::result_card::{CardData, CardVisual, SignatureItem};
use crate::util::random_signed::{
    build_finger_jump_steps, extract_i64s, format_completion_time, generate_signed_integer,
};
use crate::util::sleep_ms;

/// 桌面端鼠标左键按压预览用的保留触点 ID。
const MOUSE_TOUCH_ID: i32 = -1;

/// 倒计时总时长（毫秒）。
const FINGER_COUNTDOWN_MS: u32 = 3000;

/// 倒计时结束后最短快速跳跃时长（毫秒），确保接口极快返回时也有清晰跳跃过程。
const FINGER_FAST_JUMP_MIN_MS: u32 = 680;

/// 10 组高辨识度手指圆环配色 `(CSS 色值, 中文色名)`。
const FINGER_PALETTE: [(&str, &str); 10] = [
    ("#06b6d4", "极光青"),
    ("#f43f5e", "珊瑚红"),
    ("#f59e0b", "琥珀金"),
    ("#10b981", "翡翠绿"),
    ("#8b5cf6", "星云紫"),
    ("#3b82f6", "晴空蓝"),
    ("#ec4899", "霓虹粉"),
    ("#84cc16", "青柠绿"),
    ("#f97316", "落日橙"),
    ("#14b8a6", "碧海青"),
];

/// 单根按压手指的状态。
#[derive(Clone, Debug, PartialEq)]
pub struct FingerPoint {
    pub slot_id: usize,
    pub touch_id: i32,
    pub color_idx: usize,
    pub x: f64,
    pub y: f64,
}

/// 手指游戏阶段。
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum FingerPhase {
    /// 等待至少 2 根手指按压屏幕。
    Waiting,
    /// 手指 `>= 2`，3 秒倒计时进行中。
    Countdown { remaining_ms: u32 },
    /// 3 秒结束，圆环颜色在各手指间跳跃切换。
    Jumping { highlight_idx: usize },
    /// 揭晓结果：仅 `winner_idx` 保留彩色圆环，其余圆环呈灰色。
    Done { winner_idx: usize },
}

/// 为新按下的手指分配当前未被占用的颜色下标。
fn pick_unused_color(existing: &[FingerPoint], fallback_seed: usize) -> usize {
    for idx in 0..FINGER_PALETTE.len() {
        if !existing.iter().any(|f| f.color_idx == idx) {
            return idx;
        }
    }
    fallback_seed % FINGER_PALETTE.len()
}

/// 全屏空白多指触控舞台弹窗。
pub fn finger_arena_modal<F>(
    open: ReadSignal<bool>,
    set_open: WriteSignal<bool>,
    on_record: F,
) -> impl IntoView
where
    F: Fn(CardData) + Copy + Send + Sync + 'static,
{
    let (fingers, set_fingers) = signal(Vec::<FingerPoint>::new());
    let (phase, set_phase) = signal(FingerPhase::Waiting);
    let (arena_error, set_arena_error) = signal(None::<String>);
    let next_slot_id = RwSignal::new(1usize);
    // 单调递增令牌：手指增减、重置或退出时立即令旧倒计时/跳跃协程失效
    let round_token = RwSignal::new(0u64);
    let mouse_down = RwSignal::new(false);

    let slot_ids = Memo::new(move |_| {
        fingers
            .get()
            .into_iter()
            .map(|f| f.slot_id)
            .collect::<Vec<_>>()
    });

    let reset_arena = move || {
        round_token.update(|t| *t = t.wrapping_add(1));
        mouse_down.set(false);
        set_fingers.set(Vec::new());
        set_phase.set(FingerPhase::Waiting);
        set_arena_error.set(None);
    };

    // 手指集合发生增减时，按当前按压数量启动、重置或取消 3 秒倒计时
    let on_finger_count_changed = move || {
        round_token.update(|t| *t = t.wrapping_add(1));
        let token = round_token.get_untracked();
        set_arena_error.set(None);

        let count = fingers.get_untracked().len();
        if count < 2 {
            set_phase.set(FingerPhase::Waiting);
            return;
        }

        set_phase.set(FingerPhase::Countdown {
            remaining_ms: FINGER_COUNTDOWN_MS,
        });

        spawn_local(async move {
            let started_at = js_sys::Date::now();
            loop {
                sleep_ms(50).await;
                if !open.get_untracked() || round_token.get_untracked() != token {
                    return;
                }
                if fingers.get_untracked().len() < 2 {
                    set_phase.set(FingerPhase::Waiting);
                    return;
                }
                let elapsed = (js_sys::Date::now() - started_at).max(0.0) as u32;
                if elapsed >= FINGER_COUNTDOWN_MS {
                    break;
                }
                set_phase.set(FingerPhase::Countdown {
                    remaining_ms: FINGER_COUNTDOWN_MS - elapsed,
                });
            }

            // 3 秒倒计时结束：锁定当前按压的手指列表并开始圆环颜色跳跃
            let locked = fingers.get_untracked();
            let n = locked.len();
            if n < 2 {
                set_phase.set(FingerPhase::Waiting);
                return;
            }

            let cur_highlight = RwSignal::new(0usize);
            let api_settled = RwSignal::new(false);
            set_phase.set(FingerPhase::Jumping { highlight_idx: 0 });

            // 协程 1：等待 RANDOM.ORG 期间圆环色彩在手指间快速循环跳跃
            spawn_local(async move {
                while !api_settled.get_untracked()
                    && open.get_untracked()
                    && round_token.get_untracked() == token
                {
                    sleep_ms(95).await;
                    if api_settled.get_untracked()
                        || !open.get_untracked()
                        || round_token.get_untracked() != token
                    {
                        break;
                    }
                    let next = (cur_highlight.get_untracked() + 1) % n;
                    cur_highlight.set(next);
                    set_phase.set(FingerPhase::Jumping {
                        highlight_idx: next,
                    });
                }
            });

            // 协程 2：向 RANDOM.ORG 请求真随机获胜手指下标 [0, n-1]
            let jump_started = js_sys::Date::now();
            match generate_signed_integer(0, (n - 1) as i64).await {
                Ok(resp) => {
                    let jump_elapsed = (js_sys::Date::now() - jump_started).max(0.0) as u32;
                    if jump_elapsed < FINGER_FAST_JUMP_MIN_MS {
                        sleep_ms(FINGER_FAST_JUMP_MIN_MS - jump_elapsed).await;
                    }
                    if !open.get_untracked() || round_token.get_untracked() != token {
                        api_settled.set(true);
                        return;
                    }
                    api_settled.set(true);

                    let winner_idx = extract_i64s(&resp)
                        .first()
                        .copied()
                        .unwrap_or(0)
                        .clamp(0, (n - 1) as i64) as usize;

                    // 从当前亮起的手指开始平滑减速跳跃，最终落定在 winner_idx
                    let steps =
                        build_finger_jump_steps(n, cur_highlight.get_untracked(), winner_idx);
                    for (idx, delay_ms) in steps {
                        sleep_ms(delay_ms).await;
                        if !open.get_untracked() || round_token.get_untracked() != token {
                            return;
                        }
                        cur_highlight.set(idx);
                        set_phase.set(FingerPhase::Jumping { highlight_idx: idx });
                    }

                    sleep_ms(180).await;
                    if !open.get_untracked() || round_token.get_untracked() != token {
                        return;
                    }

                    set_phase.set(FingerPhase::Done { winner_idx });

                    let snapshot = fingers.get_untracked();
                    let color_idx = snapshot
                        .get(winner_idx)
                        .map(|f| f.color_idx)
                        .unwrap_or(winner_idx % FINGER_PALETTE.len());
                    let (_, color_name) = FINGER_PALETTE[color_idx % FINGER_PALETTE.len()];

                    on_record(CardData {
                        index: 0,
                        headline: format!("选中 #{} 号手指（{color_name}）", winner_idx + 1),
                        meta: format!(
                            "共 {n} 指参与 · 完成 {} · 序列号 {}",
                            format_completion_time(&resp.completion_time),
                            resp.serial_number
                        ),
                        signatures: vec![SignatureItem {
                            label: None,
                            value: resp.signature,
                        }],
                        visual: CardVisual::Text,
                        badge: String::from("手指游戏"),
                        expanded: false,
                        copied: false,
                    });
                }
                Err(e) => {
                    api_settled.set(true);
                    if !open.get_untracked() || round_token.get_untracked() != token {
                        return;
                    }
                    set_fingers.set(Vec::new());
                    set_phase.set(FingerPhase::Waiting);
                    set_arena_error.set(Some(e.to_string()));
                }
            }
        });
    };

    // 将浏览器权威 `TouchList` 同步到本地触点列表，杜绝漏事件导致幽灵手指残留
    let sync_touches = move |touches: web_sys::TouchList, allow_membership_change: bool| {
        let mut live = Vec::with_capacity(touches.length() as usize);
        for i in 0..touches.length() {
            if let Some(t) = touches.item(i) {
                live.push((t.identifier(), t.client_x() as f64, t.client_y() as f64));
            }
        }

        if !allow_membership_change {
            // 跳跃与揭晓阶段锁定参赛圆环，仅允许仍在按压的手指微调坐标
            set_fingers.update(|list| {
                for f in list.iter_mut() {
                    if let Some(&(_, x, y)) = live.iter().find(|&&(id, _, _)| id == f.touch_id) {
                        f.x = x;
                        f.y = y;
                    }
                }
            });
            return;
        }

        let mut membership_changed = false;
        set_fingers.update(|list| {
            let prev_len = list.len();
            list.retain(|f| {
                f.touch_id != MOUSE_TOUCH_ID && live.iter().any(|&(id, _, _)| id == f.touch_id)
            });
            if list.len() != prev_len {
                membership_changed = true;
            }
            for &(id, x, y) in &live {
                if let Some(existing) = list.iter_mut().find(|f| f.touch_id == id) {
                    existing.x = x;
                    existing.y = y;
                } else {
                    let slot_id = next_slot_id.get_untracked();
                    next_slot_id.set(slot_id + 1);
                    let color_idx = pick_unused_color(list, slot_id);
                    list.push(FingerPoint {
                        slot_id,
                        touch_id: id,
                        color_idx,
                        x,
                        y,
                    });
                    membership_changed = true;
                }
            }
        });

        if membership_changed {
            on_finger_count_changed();
        }
    };

    view! {
        {move || {
            if !open.get() {
                return ().into_any();
            }

            view! {
                <div
                    class="finger-arena"
                    role="dialog"
                    aria-modal="true"
                    aria-label="手指游戏触控区"
                >
                    <div
                        class="finger-canvas"
                        on:contextmenu=|ev| ev.prevent_default()
                        on:touchstart=move |ev| {
                            ev.prevent_default();
                            let editable = matches!(
                                phase.get_untracked(),
                                FingerPhase::Waiting | FingerPhase::Countdown { .. }
                            );
                            sync_touches(ev.touches(), editable);
                        }
                        on:touchmove=move |ev| {
                            ev.prevent_default();
                            sync_touches(ev.touches(), false);
                        }
                        on:touchend=move |ev| {
                            ev.prevent_default();
                            let editable = matches!(
                                phase.get_untracked(),
                                FingerPhase::Waiting | FingerPhase::Countdown { .. }
                            );
                            if editable {
                                sync_touches(ev.touches(), true);
                            }
                        }
                        on:touchcancel=move |ev| {
                            ev.prevent_default();
                            let editable = matches!(
                                phase.get_untracked(),
                                FingerPhase::Waiting | FingerPhase::Countdown { .. }
                            );
                            if editable {
                                sync_touches(ev.touches(), true);
                            }
                        }
                        on:mousedown=move |ev| {
                            if ev.button() != 0 {
                                return;
                            }
                            if !matches!(
                                phase.get_untracked(),
                                FingerPhase::Waiting | FingerPhase::Countdown { .. }
                            ) {
                                return;
                            }
                            mouse_down.set(true);
                            let x = ev.client_x() as f64;
                            let y = ev.client_y() as f64;
                            let mut changed = false;
                            set_fingers.update(|list| {
                                if let Some(m) = list.iter_mut().find(|f| f.touch_id == MOUSE_TOUCH_ID) {
                                    m.x = x;
                                    m.y = y;
                                } else {
                                    let slot_id = next_slot_id.get_untracked();
                                    next_slot_id.set(slot_id + 1);
                                    let color_idx = pick_unused_color(list, slot_id);
                                    list.push(FingerPoint {
                                        slot_id,
                                        touch_id: MOUSE_TOUCH_ID,
                                        color_idx,
                                        x,
                                        y,
                                    });
                                    changed = true;
                                }
                            });
                            if changed {
                                on_finger_count_changed();
                            }
                        }
                        on:mousemove=move |ev| {
                            if !mouse_down.get_untracked() {
                                return;
                            }
                            let x = ev.client_x() as f64;
                            let y = ev.client_y() as f64;
                            set_fingers.update(|list| {
                                if let Some(m) = list.iter_mut().find(|f| f.touch_id == MOUSE_TOUCH_ID) {
                                    m.x = x;
                                    m.y = y;
                                }
                            });
                        }
                        on:mouseup=move |_| {
                            if !mouse_down.get_untracked() {
                                return;
                            }
                            mouse_down.set(false);
                            if matches!(
                                phase.get_untracked(),
                                FingerPhase::Waiting | FingerPhase::Countdown { .. }
                            ) {
                                let mut removed = false;
                                set_fingers.update(|list| {
                                    let prev = list.len();
                                    list.retain(|f| f.touch_id != MOUSE_TOUCH_ID);
                                    removed = list.len() != prev;
                                });
                                if removed {
                                    on_finger_count_changed();
                                }
                            }
                        }
                    >
                        <div class="finger-center-overlay" aria-live="polite">
                            {move || match phase.get() {
                                FingerPhase::Waiting => {
                                    let n = fingers.get().len();
                                    let hint = if n == 0 {
                                        "请将 2 个或更多手指同时按在屏幕上"
                                    } else {
                                        "已按压 1 指 · 再加 1 指开始 3 秒倒计时"
                                    };
                                    view! {
                                        <p class="finger-watermark">{hint}</p>
                                    }
                                    .into_any()
                                }
                                FingerPhase::Countdown { remaining_ms } => {
                                    let secs = remaining_ms.div_ceil(1000).clamp(1, 3);
                                    let progress =
                                        (remaining_ms as f64 / FINGER_COUNTDOWN_MS as f64).clamp(0.0, 1.0);
                                    let dash_offset = 289.0 * (1.0 - progress);
                                    view! {
                                        <div class="finger-countdown">
                                            <svg viewBox="0 0 104 104" class="finger-countdown-svg" aria-hidden="true">
                                                <circle
                                                    class="finger-countdown-track"
                                                    cx="52"
                                                    cy="52"
                                                    r="46"
                                                ></circle>
                                                <circle
                                                    class="finger-countdown-bar"
                                                    cx="52"
                                                    cy="52"
                                                    r="46"
                                                    stroke-dasharray="289"
                                                    stroke-dashoffset=format!("{dash_offset:.1}")
                                                ></circle>
                                            </svg>
                                            <span class="finger-countdown-num">{secs.to_string()}</span>
                                        </div>
                                    }
                                    .into_any()
                                }
                                FingerPhase::Jumping { .. } => ().into_any(),
                                FingerPhase::Done { winner_idx } => view! {
                                    <p class="finger-done-badge">
                                        {format!("已选中 #{} 号手指", winner_idx + 1)}
                                    </p>
                                }
                                .into_any(),
                            }}

                            {move || {
                                arena_error.get().map(|err| {
                                    view! { <p class="finger-error">{err}</p> }
                                })
                            }}
                        </div>

                        <For
                            each=move || slot_ids.get()
                            key=|slot_id| *slot_id
                            children=move |slot_id| {
                                view! {
                                    <div
                                        class="finger-ring"
                                        class:is-jumping=move || {
                                            let p = phase.get();
                                            let pos = fingers
                                                .get()
                                                .iter()
                                                .position(|f| f.slot_id == slot_id);
                                            matches!(
                                                (p, pos),
                                                (FingerPhase::Jumping { highlight_idx }, Some(idx))
                                                    if idx == highlight_idx
                                            )
                                        }
                                        class:is-winner=move || {
                                            let p = phase.get();
                                            let pos = fingers
                                                .get()
                                                .iter()
                                                .position(|f| f.slot_id == slot_id);
                                            matches!(
                                                (p, pos),
                                                (FingerPhase::Done { winner_idx }, Some(idx))
                                                    if idx == winner_idx
                                            )
                                        }
                                        class:is-gray=move || {
                                            let p = phase.get();
                                            let pos = fingers
                                                .get()
                                                .iter()
                                                .position(|f| f.slot_id == slot_id);
                                            match (p, pos) {
                                                (FingerPhase::Jumping { highlight_idx }, Some(idx)) => {
                                                    idx != highlight_idx
                                                }
                                                (FingerPhase::Done { winner_idx }, Some(idx)) => {
                                                    idx != winner_idx
                                                }
                                                _ => false,
                                            }
                                        }
                                        style=move || {
                                            let list = fingers.get();
                                            let Some(f) = list.iter().find(|f| f.slot_id == slot_id) else {
                                                return String::new();
                                            };
                                            let (color, _) =
                                                FINGER_PALETTE[f.color_idx % FINGER_PALETTE.len()];
                                            format!(
                                                "--finger-color: {color}; transform: translate3d({:.1}px, {:.1}px, 0);",
                                                f.x, f.y
                                            )
                                        }
                                        aria-hidden="true"
                                    >
                                        <span class="finger-ring-halo"></span>
                                        <span class="finger-ring-outer"></span>
                                        <span class="finger-ring-core"></span>
                                    </div>
                                }
                            }
                        />
                    </div>

                    <div class="finger-hud">
                        {move || {
                            if matches!(phase.get(), FingerPhase::Done { .. }) {
                                view! {
                                    <button
                                        type="button"
                                        class="btn btn-primary btn-sm"
                                        on:click=move |_| reset_arena()
                                    >
                                        "再来一局"
                                    </button>
                                }
                                .into_any()
                            } else {
                                ().into_any()
                            }
                        }}
                        <button
                            type="button"
                            class="btn btn-ghost btn-sm finger-exit-btn"
                            on:click=move |_| {
                                reset_arena();
                                set_open.set(false);
                            }
                        >
                            {move || {
                                if matches!(phase.get(), FingerPhase::Done { .. }) {
                                    "返回查看签名"
                                } else {
                                    "退出"
                                }
                            }}
                        </button>
                    </div>
                </div>
            }
            .into_any()
        }}
    }
}
