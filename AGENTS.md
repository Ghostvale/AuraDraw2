# AGENTS.md（V3 云海浮空岛架构规范）

## 项目定位与分支状态
- **AuraDraw V3** 正在 `v3-wip` 分支从零重构（从 `main` 的 `v2.10.1` `fb5819e` 切出），**暂不合并至 `main`**；`main` 继续承载线上 v2.x 稳定维护与功能迭代（当前 `v2.11.0`，`11a4279`，含可配置请求超时/手动中止、保存重来及大乐透复式/多注/套票）；旧版 v1.x 归档于 `archive/v1-rust-leptos`。
- **核心架构（ADR-012）**：**Vite 6 + React 19 + TypeScript + Tailwind CSS v4**，采用 **Vite MPA 多入口子路径**（`/` 云海浮空岛主页 + `/random/`、`/lottery/`、`/games/`、`/oracle/`、`/tarot/` 5 座独立风格浮空岛），主页采用 2.5D 分层透明 WebP 浮岛精灵 + Canvas 流动云海与极光粒子。
- **常用命令**：
  - 全量校验：`node scripts/validate-oracles.mjs && node scripts/validate-divination-cards.mjs && pnpm typecheck && pnpm test && pnpm build`
  - 本地联调：`pnpm dev`（默认系统熵降级零密钥调试）或 `RANDOM_ORG_API_KEY=<key> pnpm dev:all`

## 目录边界
- `index.html`、`{random,lottery,games,oracle,tarot}/index.html`：6 个 MPA 独立入口（与 `vite.config.ts` 及 `public/_headers` 严格对齐）。
- `src/core/`：跨岛共享无头内核（`randomSigned.ts`、`settings.ts`、`islands.ts`、`sound.ts`、纯类型与单测）。
- `src/data/`：静态占卜轻量元数据（`oracleSystems.ts`、`tarotDeckMeta.ts`、`lenormandDeckMeta.ts`）。
- `src/hub/`：云海浮空岛门户主页（承载大气随机数原理说明、全局设置与索引抽屉）。
- `src/islands/<id>/`：各独立风格子世界（各自配 ≤10 行局部 `AGENTS.md`）。
- `functions/api/random.js` & `dev/proxy.mjs`：线上/本地同源代理（另见 `functions/AGENTS.md`）。

## 不可变硬红线
1. **密钥与构建物保护**：严禁将 `RANDOM_ORG_API_KEY` 写入代码、配置、日志或提交 Git；严禁手动修改 `dist/` 或 `node_modules/`（由 `.agents/hooks/pre-tool-guard.mjs` 强制拦截）。
2. **真随机与可控降级边界（ADR-002 / ADR-010）**：
   - 前端业务代码 **100% 严禁使用 `Math.random()`** 决定任何随机/抽签/游戏/占卜结果（已由 PreToolUse 守卫拦截）。
   - `crypto.getRandomValues()` **仅限** `src/core/randomSigned.ts` 中的受控系统熵降级路径（`source: 'system-entropy'`）：生产默认关闭，同意后仍优先请求大气随机数、仅失败时兜底，绝不伪造签名；本地 dev 默认开启。
   - 请求超时与手动中止边界（`main` `v2.11.0` 已落地，V3 内核待同步）：客户端超时默认 5s（范围 1–60s），未开启降级时超时直接报错、已开启时立即触发系统熵降级；用户手动中止（`RequestAbortedError`）**绝不触发**系统熵降级。
   - 无签名「自选」仅限纯手动选号与纯物理体感交互（确定性初始姿态，清晰标识无签名）。
3. **iOS 主屏 PWA 与缓存底线（ADR-003 / ADR-006）**：
   - `public/_headers` 必须对 `/` 及所有子岛 HTML 入口保持 `no-store`，保留 `public/404.html`。
   - 严禁在交互路径依赖运行时动态 `import()` / `React.lazy` 懒加载导致 iOS 独立 `WKWebView` 挂起卡死。
4. **代理双端同步（ADR-001）**：修改 `functions/api/random.js` 或 `src/core/randomSigned.ts` 协议时，必须同步核对 `dev/proxy.mjs`。
5. **文案聚焦（ADR-010）**：大气随机数概念与签名原理详述**仅在主页 `src/hub/` 呈现**；所有子岛提到随机数时仅以「大气随机数」带过，聚焦各自体验。

## V3 子节点完全自治原则（ADR-011）
- **零跨岛耦合**：各子岛拥有完全独立的视觉语言与 CSS，**严禁 `src/islands/<a>` import `src/islands/<b>` 的样式或组件**；跨岛复用仅限 `src/core/` 与 `src/data/`。
- **新增岛屿**：按 `.agents/skills/new-island/SKILL.md` 清单一次性同步入口 HTML、Vite input、`_headers`、注册表、透明 WebP 精灵与局部 `AGENTS.md`。

## 记忆、门禁与协作约定
- 修改 API 协议、代理逻辑、静态资产缓存或部署配置前，**先读 `.memory/decisions.md`**。
- 提交运行时或面向用户改动前按需加载 `.agents/skills/release-check/SKILL.md`（`v3-wip` 建设期免除逐次 SemVer 升版，合入 `main` 发 v3.0.0 时恢复）。
- 阶段完成或 `git commit` 前更新 `.memory/active.md`；新架构取舍追加 ADR 至 `.memory/decisions.md`。
- **Ponytail**：默认启用 `full` 级别；委派 subagent 或 swarm worker 时须传递 `ponytail (full)` 与上述硬红线。
- **Swarm（严格显式触发）**：日常任务严禁主动启动或探测 `swarm`；仅在用户显式输入 `/swarm` 时加载 `.agents/skills/auradraw-swarm/SKILL.md`。
