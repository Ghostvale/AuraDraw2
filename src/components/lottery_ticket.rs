//! 彩票单页票面弹窗：将当前生成的彩票结果按彩种分页归类展示，并支持在票面内添加自选号码。

use leptos::prelude::*;
use leptos::task::spawn_local;

use crate::util::clipboard::copy_to_clipboard;
use crate::util::random_signed::{
    LotteryKind, TicketEntry, format_ticket_page_text, group_ticket_pages, validate_custom_lotto,
    validate_custom_qixing,
};

/// 渲染分页彩票票面与自选号码添加弹窗。
pub fn lottery_ticket_modal(
    open: ReadSignal<bool>,
    set_open: WriteSignal<bool>,
    entries: ReadSignal<Vec<TicketEntry>>,
    set_entries: WriteSignal<Vec<TicketEntry>>,
    next_entry_id: RwSignal<usize>,
) -> impl IntoView {
    let active_page = RwSignal::new(0usize);
    let copied_page = RwSignal::new(false);
    let picker_open = RwSignal::new(false);
    let pick_kind = RwSignal::new(LotteryKind::Lotto);
    let lotto_front = RwSignal::new(Vec::<i64>::new());
    let lotto_back = RwSignal::new(Vec::<i64>::new());
    let qx_front = RwSignal::new([None::<i64>; 6]);
    let qx_slot = RwSignal::new(0usize);
    let qx_back = RwSignal::new(None::<i64>);
    let pick_error = RwSignal::new(None::<String>);

    let clear_picker = move || {
        lotto_front.set(Vec::new());
        lotto_back.set(Vec::new());
        qx_front.set([None; 6]);
        qx_slot.set(0);
        qx_back.set(None);
        pick_error.set(None);
    };

    let close = move |_| {
        picker_open.set(false);
        copied_page.set(false);
        pick_error.set(None);
        set_open.set(false);
    };

    move || {
        if !open.get() {
            return ().into_any();
        }

        let pages = Memo::new(move |_| group_ticket_pages(&entries.get()));
        let current_idx = move || {
            let len = pages.get().len();
            if len == 0 {
                0
            } else {
                active_page.get().min(len - 1)
            }
        };

        let on_copy_page = move |_| {
            let list = pages.get();
            let idx = current_idx();
            let Some(page) = list.get(idx) else {
                return;
            };
            let text = format_ticket_page_text(page);
            spawn_local(async move {
                copy_to_clipboard(&text).await;
                copied_page.set(true);
            });
        };

        let on_toggle_picker = move |_| {
            if !picker_open.get() {
                let list = pages.get();
                if let Some(page) = list.get(current_idx()) {
                    pick_kind.set(page.kind);
                }
                pick_error.set(None);
            }
            picker_open.update(|v| *v = !*v);
        };

        let on_confirm_custom = move |_| {
            let kind = pick_kind.get();
            let validated = match kind {
                LotteryKind::Lotto => validate_custom_lotto(&lotto_front.get(), &lotto_back.get()),
                LotteryKind::Qixing => {
                    let front: Vec<i64> = qx_front.get().into_iter().flatten().collect();
                    let back: Vec<i64> = qx_back.get().into_iter().collect();
                    validate_custom_qixing(&front, &back)
                }
            };

            match validated {
                Ok((front, back)) => {
                    let id = next_entry_id.get_untracked();
                    next_entry_id.set(id + 1);
                    set_entries.update(|list| {
                        list.push(TicketEntry {
                            id,
                            kind,
                            front,
                            back,
                            manual: true,
                            source_index: None,
                        });
                    });
                    // 跳转到刚添加彩种所在的页
                    let updated_pages = group_ticket_pages(&entries.get_untracked());
                    if let Some(pos) = updated_pages.iter().position(|p| p.kind == kind) {
                        active_page.set(pos);
                    }
                    copied_page.set(false);
                    clear_picker();
                    picker_open.set(false);
                }
                Err(e) => {
                    pick_error.set(Some(e.to_string()));
                }
            }
        };

        view! {
            <div
                class="modal-backdrop"
                role="dialog"
                aria-modal="true"
                aria-label="生成彩票"
                on:click=close
            >
                <div
                    class="card modal-dialog ticket-modal"
                    on:click=move |ev| ev.stop_propagation()
                >
                    <div class="ticket-modal-head">
                        <div>
                            <h2 class="ticket-modal-title">"单页彩票"</h2>
                            <p class="ticket-modal-sub">
                                {move || {
                                    let list = pages.get();
                                    let total_bets: usize = list.iter().map(|p| p.entries.len()).sum();
                                    format!("按彩种自动分页 · 共 {} 页 / {} 注", list.len(), total_bets)
                                }}
                            </p>
                        </div>
                        <button
                            class="btn btn-ghost btn-sm"
                            type="button"
                            on:click=close
                        >
                            "关闭"
                        </button>
                    </div>

                    // 彩种分页切换栏
                    {move || {
                        let list = pages.get();
                        if list.is_empty() {
                            return ().into_any();
                        }
                        let cur = current_idx();
                        let total = list.len();
                        view! {
                            <div class="ticket-pager">
                                <div class="ticket-tabs">
                                    {list
                                        .iter()
                                        .enumerate()
                                        .map(|(idx, p)| {
                                            let is_active = idx == cur;
                                            let is_qixing = p.kind == LotteryKind::Qixing;
                                            let label = format!("{} ({})", p.kind.label(), p.entries.len());
                                            view! {
                                                <button
                                                    type="button"
                                                    class="ticket-tab"
                                                    class:active=is_active
                                                    class:qixing=is_qixing
                                                    on:click=move |_| {
                                                        active_page.set(idx);
                                                        copied_page.set(false);
                                                    }
                                                >
                                                    {label}
                                                </button>
                                            }
                                        })
                                        .collect_view()}
                                </div>
                                <div class="ticket-page-nav">
                                    <button
                                        type="button"
                                        class="btn btn-ghost btn-sm"
                                        disabled=move || { current_idx() == 0 }
                                        on:click=move |_| {
                                            let c = current_idx();
                                            if c > 0 {
                                                active_page.set(c - 1);
                                                copied_page.set(false);
                                            }
                                        }
                                    >
                                        "上一页"
                                    </button>
                                    <span class="ticket-page-indicator">
                                        {format!("第 {} / {} 页", cur + 1, total)}
                                    </span>
                                    <button
                                        type="button"
                                        class="btn btn-ghost btn-sm"
                                        disabled=move || { current_idx() + 1 >= pages.get().len() }
                                        on:click=move |_| {
                                            let c = current_idx();
                                            if c + 1 < pages.get().len() {
                                                active_page.set(c + 1);
                                                copied_page.set(false);
                                            }
                                        }
                                    >
                                        "下一页"
                                    </button>
                                </div>
                            </div>
                        }
                        .into_any()
                    }}

                    // 当前页彩票票面
                    {move || {
                        let list = pages.get();
                        let cur = current_idx();
                        let Some(page) = list.get(cur).cloned() else {
                            return view! {
                                <div class="ticket-empty">
                                    "当前票面暂无注单，可点击下方「+ 添加自选号码」添加。"
                                </div>
                            }
                            .into_any();
                        };
                        let is_qixing = page.kind == LotteryKind::Qixing;
                        let count = page.entries.len();
                        let title = page.kind.title();

                        view! {
                            <div class="ticket-sheet" class:is-qixing=is_qixing>
                                <div class="ticket-sheet-bar" aria-hidden="true"></div>
                                <div class="ticket-sheet-head">
                                    <div>
                                        <div class="ticket-sheet-brand">"中国体育彩票 · 模拟单页票面"</div>
                                        <h3 class="ticket-sheet-title">{title}</h3>
                                    </div>
                                    <span class="ticket-sheet-count">{format!("{count} 注")}</span>
                                </div>

                                <div class="ticket-divider" aria-hidden="true"></div>

                                <div class="ticket-rows">
                                    {page
                                        .entries
                                        .into_iter()
                                        .enumerate()
                                        .map(|(row_idx, entry)| {
                                            let entry_id = entry.id;
                                            let source_tag = if entry.manual {
                                                "自选".to_string()
                                            } else if let Some(n) = entry.source_index {
                                                format!("#{n}")
                                            } else {
                                                "随机".to_string()
                                            };
                                            let is_manual = entry.manual;
                                            view! {
                                                <div class="ticket-row">
                                                    <span class="ticket-row-no">{format!("{:02}", row_idx + 1)}</span>
                                                    <div class="ticket-row-balls">
                                                        {entry
                                                            .front
                                                            .iter()
                                                            .map(|n| view! { <span class="ticket-ball ball-front">{format!("{n}")}</span> })
                                                            .collect_view()}
                                                        <span class="ticket-ball-sep" aria-hidden="true">"+"</span>
                                                        {entry
                                                            .back
                                                            .iter()
                                                            .map(|n| view! { <span class="ticket-ball ball-back">{format!("{n}")}</span> })
                                                            .collect_view()}
                                                    </div>
                                                    <span class="ticket-source" class:is-manual=is_manual>
                                                        {source_tag}
                                                    </span>
                                                    <button
                                                        type="button"
                                                        class="ticket-row-del"
                                                        title="从票面移除此注"
                                                        aria-label="从票面移除此注"
                                                        on:click=move |_| {
                                                            set_entries.update(|es| es.retain(|e| e.id != entry_id));
                                                            copied_page.set(false);
                                                        }
                                                    >
                                                        "×"
                                                    </button>
                                                </div>
                                            }
                                        })
                                        .collect_view()}
                                </div>

                                <div class="ticket-divider" aria-hidden="true"></div>

                                <div class="ticket-sheet-foot">
                                    <span class="ticket-sheet-note">
                                        {if is_qixing {
                                            "前区 6 位按位排列 · 后区 1 位"
                                        } else {
                                            "前区 5 码升序 · 后区 2 码升序"
                                        }}
                                    </span>
                                    <button
                                        type="button"
                                        class="btn btn-ghost btn-sm"
                                        on:click=on_copy_page
                                    >
                                        {move || if copied_page.get() { "已复制本页 ✓" } else { "复制本页号码" }}
                                    </button>
                                </div>
                            </div>
                        }
                        .into_any()
                    }}

                    // 自选号码添加区域
                    <div class="ticket-custom-bar">
                        <button
                            type="button"
                            class="btn btn-primary btn-sm"
                            on:click=on_toggle_picker
                        >
                            {move || if picker_open.get() { "收起自选面板" } else { "+ 添加自选号码" }}
                        </button>
                        <span class="modal-hint">"自选号码会自动归入对应彩种分页"</span>
                    </div>

                    {move || {
                        if !picker_open.get() {
                            return ().into_any();
                        }
                        view! {
                            <div class="ticket-picker">
                                <div class="ticket-picker-head">
                                    <span class="ticket-picker-label">"选择彩种"</span>
                                    <div class="ticket-picker-kinds">
                                        {LotteryKind::ALL
                                            .into_iter()
                                            .map(|k| {
                                                let active = move || pick_kind.get() == k;
                                                view! {
                                                    <button
                                                        type="button"
                                                        class="ticket-tab"
                                                        class:active=active
                                                        class:qixing={k == LotteryKind::Qixing}
                                                        on:click=move |_| {
                                                            pick_kind.set(k);
                                                            pick_error.set(None);
                                                        }
                                                    >
                                                        {k.label()}
                                                    </button>
                                                }
                                            })
                                            .collect_view()}
                                    </div>
                                </div>

                                {move || match pick_kind.get() {
                                    LotteryKind::Lotto => view! {
                                        <div class="picker-section">
                                            <div class="picker-sec-head">
                                                <span>"前区（1–35，选 5 个）"</span>
                                                <b>{move || format!("{}/5", lotto_front.get().len())}</b>
                                            </div>
                                            <div class="picker-grid">
                                                {(1..=35i64)
                                                    .map(|n| {
                                                        let selected = move || lotto_front.get().contains(&n);
                                                        let disabled = move || {
                                                            let cur = lotto_front.get();
                                                            !cur.contains(&n) && cur.len() >= 5
                                                        };
                                                        view! {
                                                            <button
                                                                type="button"
                                                                class="pick-ball pick-front"
                                                                class:is-selected=selected
                                                                disabled=disabled
                                                                on:click=move |_| {
                                                                    pick_error.set(None);
                                                                    lotto_front.update(|v| {
                                                                        if let Some(pos) = v.iter().position(|&x| x == n) {
                                                                            v.remove(pos);
                                                                        } else if v.len() < 5 {
                                                                            v.push(n);
                                                                            v.sort_unstable();
                                                                        }
                                                                    });
                                                                }
                                                            >
                                                                {format!("{n}")}
                                                            </button>
                                                        }
                                                    })
                                                    .collect_view()}
                                            </div>
                                        </div>
                                        <div class="picker-section">
                                            <div class="picker-sec-head">
                                                <span>"后区（1–12，选 2 个）"</span>
                                                <b>{move || format!("{}/2", lotto_back.get().len())}</b>
                                            </div>
                                            <div class="picker-grid picker-grid-back">
                                                {(1..=12i64)
                                                    .map(|n| {
                                                        let selected = move || lotto_back.get().contains(&n);
                                                        let disabled = move || {
                                                            let cur = lotto_back.get();
                                                            !cur.contains(&n) && cur.len() >= 2
                                                        };
                                                        view! {
                                                            <button
                                                                type="button"
                                                                class="pick-ball pick-back"
                                                                class:is-selected=selected
                                                                disabled=disabled
                                                                on:click=move |_| {
                                                                    pick_error.set(None);
                                                                    lotto_back.update(|v| {
                                                                        if let Some(pos) = v.iter().position(|&x| x == n) {
                                                                            v.remove(pos);
                                                                        } else if v.len() < 2 {
                                                                            v.push(n);
                                                                            v.sort_unstable();
                                                                        }
                                                                    });
                                                                }
                                                            >
                                                                {format!("{n}")}
                                                            </button>
                                                        }
                                                    })
                                                    .collect_view()}
                                            </div>
                                        </div>
                                    }
                                    .into_any(),
                                    LotteryKind::Qixing => view! {
                                        <div class="picker-section">
                                            <div class="picker-sec-head">
                                                <span>"前区（6 位 0–9，可重复、按位填写）"</span>
                                                <b>{move || format!("{}/6", qx_front.get().iter().filter(|x| x.is_some()).count())}</b>
                                            </div>
                                            <div class="qx-slots">
                                                {(0..6usize)
                                                    .map(|pos| {
                                                        let active = move || qx_slot.get() == pos;
                                                        let val = move || {
                                                            qx_front.get()[pos]
                                                                .map(|v| v.to_string())
                                                                .unwrap_or_else(|| "-".to_string())
                                                        };
                                                        let filled = move || qx_front.get()[pos].is_some();
                                                        view! {
                                                            <button
                                                                type="button"
                                                                class="qx-slot"
                                                                class:is-active=active
                                                                class:is-filled=filled
                                                                on:click=move |_| qx_slot.set(pos)
                                                            >
                                                                <span class="qx-slot-idx">{format!("第{}位", pos + 1)}</span>
                                                                <span class="qx-slot-val">{val}</span>
                                                            </button>
                                                        }
                                                    })
                                                    .collect_view()}
                                            </div>
                                            <div class="picker-grid picker-grid-digits">
                                                {(0..=9i64)
                                                    .map(|d| {
                                                        view! {
                                                            <button
                                                                type="button"
                                                                class="pick-ball pick-front"
                                                                on:click=move |_| {
                                                                    pick_error.set(None);
                                                                    let cur = qx_slot.get();
                                                                    qx_front.update(|arr| arr[cur] = Some(d));
                                                                    let arr = qx_front.get_untracked();
                                                                    if let Some(next_empty) = arr.iter().position(|x| x.is_none()) {
                                                                        qx_slot.set(next_empty);
                                                                    } else {
                                                                        qx_slot.set((cur + 1).min(5));
                                                                    }
                                                                }
                                                            >
                                                                {format!("{d}")}
                                                            </button>
                                                        }
                                                    })
                                                    .collect_view()}
                                            </div>
                                        </div>
                                        <div class="picker-section">
                                            <div class="picker-sec-head">
                                                <span>"后区（0–14，选 1 个）"</span>
                                                <b>{move || if qx_back.get().is_some() { "1/1" } else { "0/1" }}</b>
                                            </div>
                                            <div class="picker-grid picker-grid-back">
                                                {(0..=14i64)
                                                    .map(|n| {
                                                        let selected = move || qx_back.get() == Some(n);
                                                        view! {
                                                            <button
                                                                type="button"
                                                                class="pick-ball pick-back"
                                                                class:is-selected=selected
                                                                on:click=move |_| {
                                                                    pick_error.set(None);
                                                                    qx_back.set(Some(n));
                                                                }
                                                            >
                                                                {format!("{n}")}
                                                            </button>
                                                        }
                                                    })
                                                    .collect_view()}
                                            </div>
                                        </div>
                                    }
                                    .into_any(),
                                }}

                                {move || pick_error.get().map(|e| view! { <p class="form-error">{e}</p> })}

                                <div class="ticket-picker-foot">
                                    <button
                                        type="button"
                                        class="btn btn-ghost btn-sm"
                                        on:click=move |_| clear_picker()
                                    >
                                        "清空选择"
                                    </button>
                                    <button
                                        type="button"
                                        class="btn btn-primary btn-sm"
                                        disabled=move || match pick_kind.get() {
                                            LotteryKind::Lotto => {
                                                lotto_front.get().len() != 5 || lotto_back.get().len() != 2
                                            }
                                            LotteryKind::Qixing => {
                                                qx_front.get().iter().any(|x| x.is_none()) || qx_back.get().is_none()
                                            }
                                        }
                                        on:click=on_confirm_custom
                                    >
                                        "确认添加到彩票"
                                    </button>
                                </div>
                            </div>
                        }
                        .into_any()
                    }}
                </div>
            </div>
        }
        .into_any()
    }
}
