# 架构与技术决策记录（ADR）

> 注：v1.x（Rust + Leptos + Trunk）历史记录随源码归档于 `archive/v1-rust-leptos` 分支；本文件保留跨框架的核心生产防坑经验，并记录 v2.0+ 架构决策。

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
- **日期**：2026-12-14（沉淀自 v1 线上实战，v2 原样继承）
- **背景**：前端直连 RANDOM.ORG 会暴露 `RANDOM_ORG_API_KEY` 且受 CORS 限制；线上绑定开启 Cloudflare 代理的自定义域名后，曾遇到两类 `HTTP 403` 混淆（上游 Cloudflare Error 1010 拒接爬虫特征 UA vs 本站自定义域名 Zone 级 Bot Fight Mode 拦截 `POST /api/random`）及偶发上游抖动。
- **结论**：
  1. `functions/api/random.js`（以及 `dev/proxy.mjs`）仅允许 `POST` 及方法白名单（`generateSignedIntegers` / `generateSignedIntegerSequences`），校验同源 `host`（兼容 `X-Forwarded-Host`）并拦截 `Sec-Fetch-Site: cross-site`；
  2. 代理请求上游使用干净的 `User-Agent: AuraDraw/1.0` + `Accept: application/json`，配 9s 超时与最多 2 次退避重试（350ms / 850ms，仅针对网络错误/429/5xx）；
  3. 上游返回非 JSON-RPC 的 4xx/403 HTML 时，代理统一转为 `502` JSON 错误；前端识别直接返回给浏览器的 Cloudflare 403 HTML 时，明确提示用户在自定义域名 Cloudflare 控制台对 `/api/random` 放行 Bot Fight Mode / WAF。
- **影响范围**：`functions/api/random.js`、`dev/proxy.mjs`、`src/utils/randomSigned.ts`。

## ADR-002: 彩种单注采用 `generateSignedIntegerSequences` (`n=2`) 一次调用，大乐透升序、七星彩保序
- **日期**：2026-08-20（v2 原样继承）
- **背景**：超级大乐透与七星彩均包含前区与后区两组不同规则号码，且每注须对应完整的 RANDOM.ORG 数字签名。
- **结论**：统一调用 `generateSignedIntegerSequences`，传 `n=2` 及长度为 2 的参数数组：
  - 超级大乐透：`length=[5, 2], min=[1, 1], max=[35, 12], replacement=[false, false]`，前端对前区、后区各自升序排序；
  - 七星彩：`length=[6, 1], min=[0, 0], max=[9, 14], replacement=[true, true]`，前端严格保留按位顺序。
- **原因 / 踩坑记录**：RANDOM.ORG 要求参数数组长度严格等于 `n`，传 `n=1` 配 `length=[5, 2]` 会报 API Error 203。
- **影响范围**：`src/utils/randomSigned.ts`、`src/pages/LotteryPage.tsx`。

## ADR-003: iOS 主屏幕独立 Web App（PWA）防白屏缓存策略与不透明 PNG 图标规范
- **日期**：2026-12-16（沉淀自 v1 线上实战，v2 适配 Vite 继承）
- **背景**：iPhone Safari「添加到主屏幕」以 standalone `WKWebView` 运行时，曾出现跨版本发版后入口缓存旧快照导致白屏/重载死循环，以及使用 SVG/透明圆角 PNG 导致桌面图标退化为首字母或黑底。
- **结论**：
  1. `public/_headers` 与 `index.html` 对 `/` 与 `/index.html` 强制设置 `Cache-Control: no-cache, no-store, must-revalidate`，对 Vite 带哈希静态资源 `/assets/*` 设置 `public, max-age=31536000, immutable`，并保留 `public/404.html` 阻止失效旧 hash JS/CSS 被回退为 `200 text/html`；
  2. `index.html` 内置零外部字体同步阻塞的首屏内联底色与资源加载错误自愈强刷（清理 `caches` 后通过 `location.href` 携带时间戳导航，不用 `location.replace`）；
  3. 保持全铺底不透明 `180×180` `public/apple-touch-icon.png` 及 `icon-192.png`、`icon-512.png`。
- **影响范围**：`index.html`、`public/_headers`、`public/404.html`、`public/manifest.webmanifest`、`public/apple-touch-icon.png`。

## ADR-004: v2.0.0 全面迁移至 React 19 + TypeScript + Vite + Motion 并采用双轴可扩展主题架构
- **日期**：2026-12-17
- **背景**：v1 采用 Rust + Leptos 0.8 (WASM) 实现复杂物理动效、3D 硬币/骰子、精修卡背及拟真彩票机连续吐票的迭代成本高且移动端 WASM 首屏包体偏重；同时用户希望支持多套截然不同的视觉设计风格并在设置中随时切换与后续扩展。
- **结论**：
  1. 归档 v1.1.0 至 `archive/v1-rust-leptos` 分支，主分支以 `2.0.0` 迁移至 `React 19 + TypeScript + Vite + Tailwind CSS v4 + Motion`；
  2. 建立 `data-skin`（`tactile` 精密拟物 / `brutal` 新粗野街机 / `editorial` 纸本票据）× `data-mode`（`light` / `dark`）双轴 CSS Design Token 架构，业务组件零风格分支硬编码；
  3. 采用原生 Canvas 2D 高分屏绘制器实现拟真彩票 PNG 导出（规避 `html2canvas` 在 Tailwind v4 `oklch` 与 iOS Safari 下的渲染兼容问题），采用 Web Audio API 纯合成音效实现零音频体积的交互反馈；
  4. 针对 `pnpm 12+` 默认拦截二进制包 `postinstall` 脚本（`ERR_PNPM_IGNORED_BUILDS`）且废弃 `package.json#pnpm` 字段的变更，在仓库根目录提交 `pnpm-workspace.yaml`（`allowBuilds: { esbuild: true }`），确保本地与 Cloudflare Pages 自动构建均零报错通过。
- **影响范围**：全仓库前端工程结构。

## ADR-005: 全屏 3D 物理体感手动摇骰子采用 `three` + `cannon-es` 与无签名「自选」边界（⚠️ 懒加载分包部分已被 ADR-006 替代）
- **日期**：2026-12-20
- **背景**：用户希望在摇骰子页面增加类似「手指决胜」的全屏手动摇骰子功能，屏幕即骰盅，由手机陀螺仪/加速度计驱动真 3D 物理碰撞与翻滚（支持盖盖盲摇），停稳确认后按「自选」写入结果页，同时不能拖累主站首屏包体，也不能与 RANDOM.ORG 签名抽签产生混淆。
- **结论**：
  1. 选用 `three`（`RoundedBoxGeometry` 重建 6 组非索引顶点材质组，匹配 `DIE_FACE_NORMALS` 单一真源）+ `cannon-es`（纯 ESM 零 WASM 加载坑）；原 `React.lazy` 懒加载方案因 iOS 主屏 PWA 挂起问题**已由 ADR-006 替代为静态直连挂载**，切勿改回 `React.lazy`；
  2. 全程不引入 `Math.random()` / `crypto.getRandomValues()`，入场姿态确定性排布，结果完全由传感器/手势驱动的 3D 刚体动力学计算并经四元数精确读点；
  3. 明确区分两类记录：RANDOM.ORG 抽签卡片展示完整 RSA-SHA512 签名与验签详情；彩票手选与 3D 物理手动摇骰均通过 `SignatureCard` 无 `meta` 模式展示醒目「自选」徽标，不附带数字签名。
- **原因 / 踩坑记录**：
  1. `RoundedBoxGeometry` 调用 `toNonIndexed()` 后不会重算继承自 `BoxGeometry` 的 `groups`，必须按 `attributes.position.count / 6` 显式重建 6 个材质组；
  2. iOS Safari 的 `DeviceMotionEvent.requestPermission()` 必须在入口按钮点击同步栈内触发，且切换权限状态时不能放在 WebGL 初始化 `useEffect` 依赖里以免重建渲染上下文；
  3. iOS 与 Android 的 `accelerationIncludingGravity` 符号相反，同时需温和限制横向倾斜重力（相对 `-26` 贴底重力与 `0.48` 绒布摩擦），避免用户以 30°–45° 自然角度持机观看时停稳骰子滑堆底边。
- **影响范围**：`src/utils/dicePhysics.ts`、`src/components/games/ManualDiceArena.tsx`、`src/components/games/DiceGame.tsx`、`src/components/SignatureCard.tsx`。

## ADR-006: iOS 主屏独立 Web App 规避 `React.lazy` 动态分包挂起，改为静态挂载 `ManualDiceArena`
- **日期**：2026-12-20
- **背景**：v2.3.0 上线后，实测在 iPhone「添加到主屏幕」的独立 Web App（`apple-mobile-web-app-capable` standalone `WKWebView`）中点击「手动摇骰 · 3D 物理」会永久停留在 `<Suspense>` 的「正在加载 3D 物理骰盅…」界面，无法进入。
- **结论**：将 `DiceGame` 中的 `ManualDiceArena` 从 `React.lazy(() => import('./ManualDiceArena'))` 改为静态导入直连挂载，并外包本地 `ManualArenaErrorBoundary` + `WebGLRenderer` 初始化 `try/catch` 兜底。
- **原因 / 踩坑记录**：iOS 主屏独立 `WKWebView` 对首次加载后的异步动态 `import()` 存在进程挂起/缓存快照错配导致 Promise 永不 resolve 的顽疾；静态合包后单文件 gzip 约 330 KB 且享有 Cloudflare `/assets/*` 1 年 `immutable` 强缓存，换取 iOS 主屏 PWA 点击即开、零卡死与离线可用。
- **影响范围**：`src/components/games/DiceGame.tsx`、`src/components/games/ManualDiceArena.tsx`。
