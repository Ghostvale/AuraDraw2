# AGENTS.md

## 项目简介
**AuraDraw2 (v2.11.x)** 是基于 **React 19 + TypeScript + Vite + Tailwind CSS v4 + Motion + Three.js + cannon-es** 的大气真随机数 Web 应用，内置「视觉风格 Skin × 明暗模式 Light/Dark」双轴主题系统，经 Cloudflare Pages Functions 同源代理调用 **RANDOM.ORG Signed API (Release 4)**，提供：
- **真随机数**、**体彩中心**（超级大乐透 / 七星彩，含自选、热敏/大字打票与 3x PNG 导出）；
- **5 款趣味游戏**（骰子含 3D 物理骰盅、硬币、幸运转盘含 3D 物理转盘、抽卡、手指决胜）；
- **4 套占卜体系**（7 大灵签 904 签按需 JSON、全 3D 拟物掷筊、1909 原始韦特塔罗 78 张原图、1799 雷诺曼 36 张原图）。

> 旧版 v1.x（Rust + Leptos）已归档于 `archive/v1-rust-leptos` 分支及 `v1.1.0` 标签。

## 常用命令
- **全量校验**：`node scripts/validate-oracles.mjs && node scripts/validate-divination-cards.mjs && pnpm typecheck && pnpm test && pnpm build`
- **单元测试**：`pnpm test`（Vitest，覆盖 `src/utils/__tests__/*.test.ts` 全部纯逻辑、加载器与 3D 物理单测）
- **本地联调**：`RANDOM_ORG_API_KEY=<key> pnpm dev:all`（前端 `http://127.0.0.1:5173`，`/api/*` 代理至 `127.0.0.1:8787`；亦可分终端跑 `dev:proxy` 与 `dev`）
- **生产部署**：推送 `main` 触发 Cloudflare Pages 自动构建（`pnpm build` → `dist`）

## 目录边界与硬红线
- `src/`：前端源码（`theme/`、`utils/`、`data/` 轻量元数据、`components/`、`pages/`、`styles/`）。
- `public/`：`_headers`、`404.html`、`manifest.webmanifest`、图标、`data/{oracles,divination}/*.json` 与 `images/divination/*` 高清原图。
- `functions/api/random.js` & `dev/proxy.mjs`：线上/本地同源代理（改代理规则另见 `functions/AGENTS.md`）。
- **严禁事项**：
  - 严禁将 `RANDOM_ORG_API_KEY` 写入代码、配置、日志或提交到 Git。
  - 严禁使用 `Math.random()` 决定任何抽签、摇奖、骰子、硬币、转盘、洗牌、手指决胜或占卜结果；`crypto.getRandomValues()` **仅限** `src/utils/randomSigned.ts` 中经用户设置同意的系统熵降级路径（`source: 'system-entropy'`，本地 `pnpm dev` 默认开启降级方便测试，生产环境默认关闭且仅在大气随机数不可用时兜底，绝不伪造签名，见 ADR-010）。无签名「自选」仅限体彩手选及 3D 物理手动摇骰/手动转盘/手动掷筊（保持确定性初始姿态，使用 `SignatureCard` 无 `meta` 模式）。
  - 严禁在主交互路径引入 `React.lazy`（iOS 主屏独立 `WKWebView` 挂起卡死，见 ADR-006）；严禁破坏 `public/_headers` 对 `/` 与 `/index.html` 的 `no-store` 防白屏策略（见 ADR-003）。
  - 严禁手动修改 `dist/` 或 `node_modules/`。
  - 修改 `functions/api/random.js` 或 `src/utils/randomSigned.ts` 响应/错误协议时，须同步核对 `dev/proxy.mjs`。

## 开发、记忆与发版规范
- 修改 API 协议、代理逻辑、主题架构、静态资产缓存或部署配置前，**先读 `.memory/decisions.md`**。
- 新增视觉风格遵循 `data-skin` Token 扩展（`src/styles/skins.css` + `src/theme/skins.ts`），业务组件零风格分支硬编码。
- **发版与合规门禁**：涉及面向用户或运行时的改动提交前，按需加载 `.agents/skills/release-check/SKILL.md` 执行合规扫描、构建验证与 SemVer / `CHANGELOG.md` 同步（纯 `docs`/`chore`/`.agents/`/`.memory/` 调整无需升版）。
- **`.memory/` 维护**：`SessionStart` hook 会自动注入 `.memory/active.md` 摘要（未注入时按需读取）；任务完成或 `git commit` 前须更新 `.memory/active.md`；架构取舍与踩坑修复按模板追加到 `.memory/decisions.md`。

## Ponytail 与 Swarm 协作约定
- **Ponytail**：默认启用 `full` 级别（仅当用户显式切换时变更）；委派 subagent 或 swarm worker 时须在 prompt/brief 中显式传递 `ponytail (full)` 与上述项目硬红线。
- **Swarm（严格显式触发）**：日常任务严禁主动启动或探测 `swarm`（单步委派用 `invoke_subagent`）；仅在用户显式输入 `/swarm` 或要求多智能体协作时加载 `.agents/skills/auradraw-swarm/SKILL.md`。
