//! 主题：暗夜 / 晴空 / 水墨三套主题。样式本身在 `styles/main.css`（CSS 变量），
//! 这里只负责状态切换、写入 DOM、同步 `<meta name="theme-color">` 与 localStorage 持久化。

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum ThemeMode {
    Dark,
    Light,
    Ink,
}

impl ThemeMode {
    /// 循环切换至下一个主题（暗夜 -> 浅色 -> 水墨 -> 暗夜）。
    pub fn next(self) -> ThemeMode {
        match self {
            ThemeMode::Dark => ThemeMode::Light,
            ThemeMode::Light => ThemeMode::Ink,
            ThemeMode::Ink => ThemeMode::Dark,
        }
    }

    /// 主题中文名称。
    pub fn name(self) -> &'static str {
        match self {
            ThemeMode::Dark => "暗夜",
            ThemeMode::Light => "浅色",
            ThemeMode::Ink => "水墨",
        }
    }

    /// 写入 `<html data-theme="...">` 的属性值。
    pub fn data_theme(self) -> &'static str {
        match self {
            ThemeMode::Dark => "dark",
            ThemeMode::Light => "light",
            ThemeMode::Ink => "ink",
        }
    }

    /// 对应浏览器状态栏 `<meta name="theme-color">` 颜色。
    pub fn theme_color(self) -> &'static str {
        match self {
            ThemeMode::Dark => "#05060d",
            ThemeMode::Light => "#f1f4fc",
            ThemeMode::Ink => "#f4efe6",
        }
    }
}

use leptos::prelude::*;

/// 初始主题：localStorage 优先，默认暗夜。
pub fn initial_theme() -> ThemeMode {
    let stored = window()
        .local_storage()
        .ok()
        .flatten()
        .and_then(|ls| ls.get_item("auradraw-theme").ok().flatten());
    match stored.as_deref() {
        Some("light") => ThemeMode::Light,
        Some("ink") => ThemeMode::Ink,
        Some("dark") => ThemeMode::Dark,
        _ => ThemeMode::Dark,
    }
}

/// 应用主题：更新 `<html data-theme>`、`<meta name="theme-color">` 并持久化。
pub fn apply_theme(mode: ThemeMode) {
    let doc = document();
    if let Some(el) = doc.document_element() {
        let _ = el.set_attribute("data-theme", mode.data_theme());
    }
    if let Ok(Some(meta)) = doc.query_selector("meta[name=\"theme-color\"]") {
        let _ = meta.set_attribute("content", mode.theme_color());
    }
    if let Some(ls) = window().local_storage().ok().flatten() {
        let _ = ls.set_item("auradraw-theme", mode.data_theme());
    }
}
