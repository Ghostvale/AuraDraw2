# 架构与技术决策记录（ADR）

> 注：v1.x（Rust + Leptos）归档于 `archive/v1-rust-leptos` 分支；v2.x（React 19 统一双轴皮肤版）继续在 `main` 分支承载线上维护与功能迭代（当前 `v2.11.0`，`11a4279`）。本文件在 `v3-wip` 分支保留跨框架核心生产防坑经验，折叠归档 v2 视觉实现细节，并记录 V3+ 新架构决策。

## ADR 模板
```markdown
## ADR-NNN: <简短标题>
- **日期**：YYYY-MM-DD
- **背景**：面临的问题或约束
- **结论**：最终采用的方案
- **原因 / 踩坑记录**：选择理由、实测踩坑或权衡
- **影响范围**：涉及的文件、模块或运行环境
```

---

## ADR-001: 同源 `/api/random` 代理安全加固、干净 UA 防上游 403 与自定义域名 WAF 诊断
- **日期**：2026-12-14（沉淀自 v1，v2/v3 原样继承）
- **背景**：前端直连 RANDOM.ORG 会暴露 `RANDOM_ORG_API_KEY` 且受 CORS 限制；绑定开启 Cloudflare 代理的自定义域名后，曾遇到两类 `HTTP 403` 混淆（上游 Cloudflare Error 1010 拒接爬虫特征 UA vs 本站自定义域名 Zone 级 Bot Fight Mode 拦截 `POST /api/random`）及偶发上游抖动。
- **结论**：
  1. `functions/api/random.js`（以及 `dev/proxy.mjs`）仅允许 `POST` 及方法白名单（`generateSignedIntegers` / `generateSignedIntegerSequences`），校验同源 `host`（兼容 `X-Forwarded-Host`）并拦截 `Sec-Fetch-Site: cross-site`；
  2. 代理请求上游使用干净的 `User-Agent: AuraDraw/1.0` + `Accept: application/json`，配 9s 超时与最多 2 次退避重试（350ms / 850ms，仅针对网络错误/429/5xx）；
  3. 上游返回非 JSON-RPC 的 4xx/403 HTML 时，代理统一转为 `502` JSON 错误；前端识别直接返回给浏览器的 Cloudflare 403 HTML 时，明确提示用户在自定义域名 Cloudflare 控制台对 `/api/random` 放行 Bot Fight Mode / WAF。
- **影响范围**：`functions/api/random.js`、`dev/proxy.mjs`、前端共享随机客户端。

## ADR-002: 彩种单注采用 `generateSignedIntegerSequences` (`n=2`) 一次调用，大乐透升序、七星彩保序
- **日期**：2026-08-20（v2/v3 继承）
- **背景**：超级大乐透与七星彩均包含前区与后区两组不同规则号码，且每注须对应完整的 RANDOM.ORG 数字签名。
- **结论**：统一调用 `generateSignedIntegerSequences`，传 `n=2` 及长度为 2 的参数数组：
  - 超级大乐透：`length=[5, 2], min=[1, 1], max=[35, 12], replacement=[false, false]`，前端对前区、后区各自升序排序；
  - 七星彩：`length=[6, 1], min=[0, 0], max=[9, 14], replacement=[true, true]`，前端严格保留按位顺序。
- **原因 / 踩坑记录**：RANDOM.ORG 要求参数数组长度严格等于 `n`，传 `n=1` 配 `length=[5, 2]` 会报 API Error 203。
- **影响范围**：共享随机客户端、彩票子节点。

## ADR-003: iOS 主屏幕独立 Web App（PWA）防白屏缓存策略与不透明 PNG 图标规范
- **日期**：2026-12-16（沉淀自 v1，v2/v3 继承）
- **背景**：iPhone Safari「添加到主屏幕」以 standalone `WKWebView` 运行时，曾出现跨版本发版后入口缓存旧快照导致白屏/重载死循环，以及使用 SVG/透明圆角 PNG 导致桌面图标退化为首字母或黑底。
- **结论**：
  1. `public/_headers` 对 `/` 及全部子路由 HTML 入口强制设置 `Cache-Control: no-cache, no-store, must-revalidate`，对带哈希构建静态资源 `/assets/*` 设置 `public, max-age=31536000, immutable`，并保留 `public/404.html` 阻止失效旧 hash JS/CSS 被回退为 `200 text/html`；
  2. 入口 HTML 零外部字体同步阻塞，并保留资源加载错误自愈强刷（清理 `caches` 后通过 `location.href` 携带时间戳导航，不用 `location.replace`）；
  3. 保持全铺底不透明 `180×180` `public/apple-touch-icon.png` 及 `icon-192.png`、`icon-512.png`。
- **影响范围**：全部 HTML 入口、`public/_headers`、`public/404.html`、`public/manifest.webmanifest`、图标资源。

## ADR-006: iOS 主屏独立 Web App 规避交互态动态 `import()` 挂起卡死
- **日期**：2026-12-20（平台级红线，v3 继承）
- **背景**：iPhone「添加到主屏幕」的独立 `WKWebView` 中，首次加载后再触发异步动态 `import()`（如 `React.lazy`）会出现 Promise 永不 resolve 的永久挂起。
- **结论**：交互路径严禁依赖运行时动态 `import()` 懒加载组件分包；重型模块可通过多页面/独立入口路由自然隔离，或在同一入口内静态直连挂载。
- **影响范围**：前端路由与打包策略。

## ADR-007: 大体积占卜数据与高清原图采用「静态元数据 + `public/` 按需 `fetch`」资产架构
- **日期**：2026-12-24（整合自 ADR-007 / ADR-008 / ADR-009 资产层，v3 继承）
- **背景**：7 大灵签 904 签（约 4.2 MB JSON）、塔罗 78 张与雷诺曼 36 张详析 JSON 及 116 张公版高清 WebP 原图不适合静态打入 JS bundle，也不能用动态 `import()`（见 ADR-006）。
- **结论**：
  1. 完整签文与牌义置于 `public/data/{oracles,divination}/*.json`，1909 原始韦特塔罗（79 张，`500/864`）与 1799 纽伦堡《希望之戏》雷诺曼（37 张，`500/672`）高清 WebP 自托管于 `public/images/divination/`；
  2. 通过带版本指纹 `?v=` 的按需 `fetch` + 超时保护 + 并发去重 + 仅缓存成功结果加载，配合 `public/_headers` 合理缓存与 `scripts/validate-oracles.mjs` / `scripts/validate-divination-cards.mjs` 完整性校验。
- **影响范围**：`public/data/**`、`public/images/divination/**`、`public/_headers`、`scripts/validate-*.mjs`。

## ADR-010: 可控系统熵降级策略（非主动切换 + 本地测试默认降级）与非主页文案收束
- **日期**：2026-12-29（v3 继承）
- **背景**：线上 RANDOM.ORG 上游或网络偶发不可用时完全阻断影响体验；本地调试每次配密钥也有门槛；非主页过多复述大气随机原理喧宾夺主。
- **结论**：
  1. 仅允许在共享随机内核中使用无偏拒绝采样的 `crypto.getRandomValues()` 作为降级兜底（业务代码 100% 禁 `Math.random()`）；
  2. 设置项语义明确为「允许在大气随机数不可用时，使用系统熵降级」：生产默认关闭、开启后仍优先大气随机仅失败时降级（绝非主动切换）；本地开发模式默认开启直接走系统熵；
  3. 结果清晰区分「大气随机」「系统熵降级（无伪造签名）」「手动自选」三态；
  4. 大气随机数与签名原理详述只放主页，其余子页面仅以「大气随机数」带过并聚焦各自内容。
  5. **超时与手动中止边界（`main` `v2.11.0` 补充，V3 待同步）**：新增可配置客户端请求超时（`localStorage: auradraw-request-timeout-ms`，默认 5s、范围 1–60s）；超时在未授权降级时直接报错，授权降级时立即切换系统熵兜底。用户手动取消通过 `AbortController` 抛出 `RequestAbortedError`，该错误**绝不触发**系统熵降级。
- **影响范围**：共享随机内核、全局设置、所有结果展示与文案。

## 历史归档摘要（v2.x `ADR-004 / 005 / 008 / 009` 视觉与旧实现已弃用，仅摘录跨框架通用踩坑）
> 完整原文保留于 `main` 分支 `.memory/decisions.md`。V3 已彻底抛弃 v2 统一 `data-skin` 双轴皮肤与旧 UI 组件，仅提炼以下 3 条跨框架硬件/工具避坑经验：
- **pnpm 12+ 构建兼容**：根目录保留 `pnpm-workspace.yaml` 的 `allowBuilds` 显式放行原生二进制构建脚本，避免 Cloudflare Pages 报 `ERR_PNPM_IGNORED_BUILDS`。
- **iOS 陀螺仪权限与重力符号**：`DeviceMotionEvent.requestPermission()` 必须在用户点击的同步调用栈内触发；iOS 与 Android 的 `accelerationIncludingGravity` 符号相反。
- **iOS Safari 卡片逆位与 2D 导图**：逆位牌旋转优先独立 2D `rotate(180deg)` 避开 3D 翻牌闪烁；票据类 PNG 导出优先原生 Canvas 2D，规避 `html2canvas` 对现代 CSS 颜色函数的兼容问题。

---

## ADR-011: V3 从零重构基线、规范收口与子节点完全自治原则
- **日期**：2026-12-31
- **背景**：v2.x 将所有功能约束在统一的 `data-skin` 视觉体系与导航栏内，难以让随机、彩票、桌游、东方灵签、西方塔罗各自呈现极致且契合气质的体验；同时希望在不阻塞 `main` 线上 v2.x 持续维护与迭代的前提下从零规划 V3。
- **结论**：
  1. 启用独立分支 `v3-wip` 进行 V3 从零重构（从 `main` 的 `v2.10.1` `fb5819e` 切出），`main` 继续承载线上 v2.x 稳定维护与功能迭代（当前 `v2.11.0`，`11a4279`）；
  2. 先剥离 v2 设计框架与技术栈假设，只保留后端代理、真随机/降级红线、iOS PWA 底线与纯数据/原图资产，并在 `pre-tool-guard.mjs` 将业务代码禁 `Math.random()` 升级为硬门禁；
  3. 确立**子节点完全自治原则**：主页作为空间门户衔接各个独立子路由节点，子节点拥有完全独立的设计语言，严禁跨子节点 import 样式或 UI 组件，仅共享无头底层内核，且每个子节点维护 ≤10 行的局部 `AGENTS.md`；
  4. 先通过视觉概念图敲定主页空间方向与体验设计，再拍板前端技术栈、路由形态与目录结构。
- **影响范围**：`AGENTS.md`、`functions/AGENTS.md`、`.agents/**`、`.memory/**` 及后续 V3 全部前端架构。

## ADR-012: V3 选定「云海浮空岛」2.5D 分层主页 + Vite MPA 6 入口架构（React 19 + TS + Tailwind v4）
- **日期**：2026-12-31
- **背景**：经 5 套空间门户概念图比选，确定「方案 A：云海浮空岛」为主页核心视觉，需兼顾跨岛风格彻底隔离、iOS 主屏独立 PWA 流畅防卡死（ADR-006）以及最小化构建迁移成本。
- **结论**：
  1. **Vite MPA 多入口子路径**：根目录建立 6 份 HTML 入口（`/`、`/random/`、`/lottery/`、`/games/`、`/oracle/`、`/tarot/`），并在 `public/_headers` 对全部 HTML 入口设置 `no-store`，根入口保留旧 `#/...` hash 路由兼容重定向，页面切换通过渐进增强 `@view-transition { navigation: auto; }` 平滑衔接；
  2. **技术栈**：沿用 Vite 6 + React 19 + TypeScript + Tailwind CSS v4，按岛按需引入 `motion` / `three` / `cannon-es` 或纯手写 CSS，主页与轻量岛零 3D 包体负担；
  3. **2.5D 分层空岛主页**：5 座独立透明 WebP 浮岛精灵（`public/images/hub/island-*.webp`）叠加 Canvas 流动云海与极光粒子 + CSS 柔和浮动/微视差，桌面端自由排布、移动端竖屏 S 型风流布局，配日夜天空切换、原生 `<dialog>` 快捷索引与大气随机数/系统熵降级设置；
  4. **从零精简 `src/`**：移除旧 v2 UI 代码（完整保留于 `main`），仅提炼纯净无头核心 `src/core/` 与静态元数据 `src/data/`，并新增 `.agents/skills/new-island/SKILL.md` 收口扩岛清单。
- **影响范围**：`vite.config.ts`、`public/_headers`、6 份入口 HTML、`src/core/`、`src/hub/`、`src/islands/*`、`.agents/skills/new-island/SKILL.md`。
