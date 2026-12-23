# AGENTS.md

## 项目简介
**AuraDraw2 (v2.x)** 是基于 **React 19 + TypeScript + Vite + Tailwind CSS v4 + Motion** 的大气真随机数 Web 应用，内置可扩展的「视觉风格 Skin × 明暗模式 Light/Dark」双轴主题系统，通过同源代理调用 **RANDOM.ORG Signed API (Release 4)** 生成带数字签名的真随机数、体彩单注号码（超级大乐透 / 七星彩，含拟真彩票机打印与高清导图）及 5 款趣味真随机游戏，部署于 **Cloudflare Pages + Pages Functions**。

> 旧版 v1.x（Rust + Leptos 0.8 + Trunk）源码已完整归档于 `archive/v1-rust-leptos` 分支及 `v1.1.0` 标签。

## 常用命令
- **单元测试**：`pnpm test`（基于 Vitest 测试 `src/utils/randomSigned.ts` 与 `src/utils/dicePhysics.ts` 中的参数校验、反序列化、错误诊断、彩票/游戏纯逻辑及 3D 物理骰子尺寸与读点逻辑）
- **类型与构建检查**：`pnpm typecheck`（`tsc --noEmit`） / `pnpm build`（类型检查并打包生产产物至 `dist/`）
- **本地联调（两种方式）**：
  1. 双终端：终端 1 运行 `RANDOM_ORG_API_KEY=<key> node dev/proxy.mjs`，终端 2 运行 `pnpm dev`（访问 `http://127.0.0.1:5173`，`/api/*` 自动代理至 `127.0.0.1:8787`）
  2. 单命令：`RANDOM_ORG_API_KEY=<key> pnpm dev:all`
- **生产部署**：Git 推送至 `main` 触发 Cloudflare Pages 自动构建（构建命令 `pnpm build`，输出目录 `dist`），或本地执行 `wrangler pages deploy dist --project-name auradraw`

## 目录边界与禁区
- `src/`：React + TypeScript 前端源码（`theme/` 双轴主题引擎、`utils/` 真随机 API 与纯逻辑/音效/Canvas 导图、`components/` 通用组件与拟真舞台、`pages/` 路由页面、`styles/` 全局与多风格 CSS Token）。
- `public/`：静态资源与边缘响应头（`_headers`、`404.html`、`manifest.webmanifest`、`apple-touch-icon.png`、`icon-*.png`、`favicon.svg`）。
- `functions/api/random.js`：Cloudflare Pages Function（线上 `/api/random` 同源代理）。
- `dev/proxy.mjs`：本地开发代理（须与线上代理协议保持一致）。
- **严禁事项**：
  - 严禁将 `RANDOM_ORG_API_KEY` 写入前端代码、配置文件、日志或提交到 Git。
  - 严禁使用 `Math.random()` 或 `crypto.getRandomValues()` 决定任何抽签、摇奖、骰子、硬币、转盘、洗牌或手指决胜结果；签名结果必须 100% 来自 RANDOM.ORG Signed API，而体彩手选与 3D 物理手动摇骰须保持确定性初始姿态且明确走无签名「自选」卡片（`SignatureCard` 无 `meta`）。
  - 严禁在主交互路径引入 `React.lazy` 动态分包（iOS 主屏独立 `WKWebView` 易挂起卡死，见 ADR-006），并严禁破坏 `public/_headers` 对 `/` 与 `/index.html` 的 `no-store` 防白屏缓存策略（见 ADR-003）。
  - 严禁手动修改构建产物目录（`dist/`、`node_modules/`）。
  - 修改 `functions/api/random.js` 或 `src/utils/randomSigned.ts` 的响应/错误协议时，须同步核对 `dev/proxy.mjs`。

## 开发与省 Token 原则
- 后续会话优先按需定位具体文件和行范围，避免无谓通读整仓。
- 保持最小改动，不引入未要求的新依赖、构建工具或过度抽象。
- 新增视觉风格时，统一遵循 `data-skin` CSS Token 扩展规范（`src/styles/skins.css` + `src/theme/skins.ts`），避免在业务组件内硬编码特定风格分支。
- 修改 API 协议、代理逻辑、主题架构或部署配置前，**必须先查阅 `.memory/decisions.md`**。
- 改动 `src/utils/randomSigned.ts` 或 `src/utils/dicePhysics.ts` 须补充并运行 `pnpm test`；改动前端组件须确认 `pnpm build` 零错误通过。

## 版本号与更新日志硬规则
- **三段版本号（SemVer `MAJOR.MINOR.PATCH` / `x.x.x`）**：自 `2.0.0` 起，后续所有面向用户或运行时的功能迭代与问题修复必须递增 `package.json` 中的 `version`（纯文档、`.agents/` 或 `.memory/` 等 `docs`/`chore` 配置调整无需升版）：
  - `MAJOR`（主版本，如 `3.0.0`）：不兼容的架构、协议或交互大改版；
  - `MINOR`（次版本，如 `2.1.0`）：向下兼容的新功能、新玩法或新视觉风格；
  - `PATCH`（修订版，如 `2.0.1`）：向下兼容的 Bug 修复、样式微调、性能优化或配置修正。
- **更新日志同步**：每次递增版本号时，必须在仓库根目录 [CHANGELOG.md](./CHANGELOG.md) 顶部按 `## [x.x.x] - YYYY-MM-DD` 追加对应条目（分类使用 `新增` / `优化` / `修复`）；若新增了面向用户的核心功能，须同步更新 `README.md`。

## `.memory/` 维护硬规则
1. **会话开始**：先读取 `.memory/active.md` 了解当前阶段与待办；涉及整体架构或历史决策时按需读 `.memory/project.md` / `.memory/decisions.md`。
2. **任务完成 / `git commit` 前**：必须同步更新 `.memory/active.md`（记录已完成项、当前状态与下一步）。
3. **决策沉淀**：凡涉及架构取舍、API 协议约束、移动端/浏览器踩坑修复，必须按模板追加到 `.memory/decisions.md`。

## Ponytail 默认启用配置
- 本项目默认启用已安装的 `ponytail` 插件，默认级别为 **`full`**（最小完整改动、拒绝过度设计与无用抽象，并在每次回复末尾用 1–2 行说明跳过项与已知风险）。
- 仅当用户在会话中显式切换时改变行为（`/ponytail lite|full|ultra|off` 或「停止 ponytail / normal mode」）。
- 委派 subagent 或 swarm worker 时（其不自动挂载全局插件规则），须在 prompt/brief 中注明遵循 `ponytail (full)` 精简原则。

## Swarm 多智能体协作（仅显式触发）
- **平时严禁触发**：日常编码与单步委派禁止主动启动或探测 `swarm`（普通子任务请使用 `invoke_subagent`）。
- **显式调用**：仅当用户显式输入 `/swarm` 或明确要求启动 swarm 时，加载项目技能 `.agents/skills/auradraw-swarm/SKILL.md`，按其中的角色分工及自定义模型/思考深度配置编排协作。
