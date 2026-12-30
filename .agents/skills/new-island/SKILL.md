---
name: new-island
description: >-
  Checklist for adding a new autonomous floating sky island sub-route to AuraDraw V3
  (MPA HTML entry, Vite rollupOptions.input, public/_headers no-store, src/core/islands.ts
  registry, transparent WebP sprite, and per-island AGENTS.md). Load whenever adding a new island.
---

# AuraDraw V3 新建独立浮空岛清单

新增一座子路由浮空岛 `<id>`（如 `music`）时，必须同步完成以下 6 项：

1. **HTML 入口**：在仓库根目录新建 `<id>/index.html`，配置专属 `<title>`、`theme-color`、ADR-003 `no-store` 与防白屏自愈脚本，指向 `/src/islands/<id>/main.tsx`。
2. **Vite MPA 注册**：在 `vite.config.ts` 的 `build.rollupOptions.input` 中注册 `<id>: resolve(__dirname, '<id>/index.html')`。
3. **Cloudflare Pages 缓存防线（ADR-003）**：在 `public/_headers` 为 `/<id>`、`/<id>/`、`/<id>/index.html` 三条路径补齐 `Cache-Control: no-cache, no-store, must-revalidate`。
4. **岛屿元数据与精灵素材**：在 `src/core/islands.ts` 注册该岛坐标、名称、配色与精灵路径，并将透明抠图 WebP 放入 `public/images/hub/island-<id>.webp`。
5. **岛屿目录与自治边界（ADR-011）**：新建 `src/islands/<id>/` 及 ≤10 行的局部 `AGENTS.md`（写清视觉气质、路由与禁止跨岛 import 样式/UI 组件），入口页提供清晰的返回主页 `/` 传送链接。
6. **回归验证**：运行 `pnpm typecheck && pnpm test && pnpm build`，确认 `dist/<id>/index.html` 正常产出且未引入跨岛依赖或 `Math.random()`。
