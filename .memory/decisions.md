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

## ADR-007: 7 大灵签体系（904 签）采用「静态元数据 + `public/data/oracles/*.json` 按需 `fetch`」架构
- **日期**：2026-12-24
- **背景**：占卜问签从原创 60 签扩展至 7 套体系共 904 签（原始 JSON 合计约 4.2 MB）。若将全部签文静态打入 JS bundle 会严重拖慢首屏下载与解析；若改用 `React.lazy` + 动态 `import()` 分包，则会触发 iOS 主屏独立 `WKWebView` 挂起卡死顽疾（违反 ADR-006）。
- **结论**：
  1. 静态保留轻量体系元数据 `src/data/oracleSystems.ts`（`ORACLE_SYSTEMS` / `ORACLE_SYSTEM_MAP`，供选择器、选前简介、路由边界校验零延迟同步读取）；
  2. 将 7 套完整签文拆分为 `public/data/oracles/<systemId>.json` 静态资产，通过 `src/utils/oracleLoader.ts` 按需 `fetch` 加载，请求 URL 携带 `?v=${ORACLE_DATA_VERSION}` 版本指纹（当前 `2.5.0`），内置 `AbortController` 8 秒超时、JSON 与 Schema 严格校验、并发请求去重（`inFlightCache`）、内存成功缓存（`datasetCache`，失败绝不缓存以便用户重试）及静默预加载；
  3. 同步更新 `public/_headers`，为 `/data/oracles/*` 配置 `Cache-Control: public, max-age=86400, stale-while-revalidate=604800`，同时严守 ADR-003 对 `/` 与 `/index.html` 的 `no-store` 防白屏策略与 `/assets/*` 的 1 年 `immutable` 缓存边界；
  4. UI 组件（`DivinationPage`、`FortuneLotsView`、`LotInterpretView` 等）保持 100% 静态挂载，严禁引入 `React.lazy`。
- **原因 / 踩坑记录**：
  - 彻底移除旧版 `src/data/fortuneLots.ts`（约 97 KB）与废弃 `getFortuneStick` / `FortuneStick`，主 JS 产物仅保留应用逻辑与元数据；
  - `tsconfig.json` 未安装 `@types/node`，在 Vitest Node 单测中直接读取 `public/data/oracles/*.json` 校验时需用局部 `@ts-expect-error` 声明以避免引入无谓依赖或触发 Vite `public/` 静态导入警告。
- **影响范围**：`src/data/oracleSystems.ts`、`src/utils/oracleLoader.ts`、`src/utils/fortuneLots.ts`、`public/data/oracles/*.json`、`public/_headers`、`scripts/validate-oracles.mjs`、`src/utils/__tests__/fortuneLots.test.ts`、`src/utils/__tests__/oracleLoader.test.ts`。

## ADR-008: 塔罗牌 / 雷诺曼卡采用「静态元数据 + `public/data/divination/*.json` 按需加载 + 单次分组签名调用 + 虚拟化 CSS 3D 垂直滚筒选牌」架构
- **日期**：2026-12-28
- **背景**：占卜问签新增塔罗牌（78 张 × 正逆双态，JSON 216 KB）与雷诺曼卡（36 张，JSON 62 KB），需兼顾首屏体积、iOS 主屏 PWA 防挂起（ADR-006）、单次签名验签完整性（零本地伪随机）以及移动端流畅的多牌阵手动选牌交互。
- **结论**：
  1. **静态元数据 + 按需 `fetch`**：保留轻量 `src/data/tarotDeckMeta.ts` 与 `src/data/lenormandDeckMeta.ts` 供选择器、棋盘与路由边界零延迟读取；完整详析置于 `public/data/divination/{tarot,lenormand}.json`，经 `src/utils/divinationLoader.ts` 按需加载（带 `?v=2.8.0` 指纹、15s 超时、HTML 脏响应 `cache: 'reload'` 自愈与并发去重），`public/_headers` 对 `/data/divination/*` 配置 `max-age=86400, stale-while-revalidate=604800`，组件保持 100% 静态挂载（零 `React.lazy`）。
  2. **单一真源交叉校验**：`scripts/validate-divination-cards.mjs` 强制校验 78 张塔罗与 36 张雷诺曼完整度及扑克牌双射，并与 `lenormandDeckMeta.ts` 交叉核对 `polarity`、`motto`、扑克角标与中英文牌名，杜绝牌面与解牌矛盾。
  3. **单次 RANDOM.ORG 分组签名调用**：普通抽牌/洗牌与四季五池分组（可附带额外正逆位序列）均合并为单次 `generateSignedIntegers` 或 `generateSignedIntegerSequences` 请求；四季牌阵仅将剩余 ≥ 2 张的牌堆提交远程（满足 `min < max`），雷诺曼正统无正逆位且不请求方向序列。
  4. **虚拟化 CSS 3D 垂直滚筒选牌**：`CardDrumArena` 基于纯 CSS 3D 透视与虚拟窗口渲染未选牌堆，支持拖曳、惯性甩动、滚轮与按钮微调以及「保留已选重洗」，不引入额外 3D 引擎依赖。
- **影响范围**：`src/data/{tarot,lenormand}DeckMeta.ts`、`src/utils/divination{Cards,Loader,Types}.ts`、`src/components/divination/*`、`public/data/divination/*.json`、`public/_headers`、`scripts/validate-divination-cards.mjs`。

## ADR-009: 塔罗牌 / 雷诺曼卡改用自托管公版历史高清 WebP 原图、画家算法弧形扇面选牌与紧凑共享弹窗
- **日期**：2026-12-29
- **背景**：v2.8.0 的多风格手绘程序化 SVG 难以还原经典纸牌艺术质感，同时顶部的简介/风格/牌阵展开占用过多首屏空间、78 张牌硬塞进窄圆周 CSS 3D 滚筒导致牌面严重重叠仅露半张、二择一牌阵顶角下方标签压住中行牌面。
- **结论**：
  1. **单一正统历史原图 WebP 自托管**：移除全部手绘 SVG 与多风格切换，将 79 张 1909 Rider-Waite-Smith 原始韦特扫描（`500/864`）与 37 张 1799 纽伦堡《希望之戏》（*Das Spiel der Hoffnung*，去扫描黑边配 1816 古董蓝点花格牌背，`500/672`）作为静态 WebP 托管于 `public/images/divination/`，配合 `public/_headers` 长缓存与 `scripts/validate-divination-cards.mjs` 完整性校验；逆位旋转采用独立 2D `rotate(180deg)` 避开 iOS Safari 3D 翻牌闪烁；历史 `sessionStorage` 旧 `styleId` 向下兼容清洗。
  2. **画家算法弧形扇面选牌**：放弃将全副牌绕窄圆周排布的 `preserve-3d` 圆柱，改用连续循环卡位物理与 `±5` 虚拟窗口 2D/透视混合弧形扇面（居中牌 100% 露出、邻牌间距 `0.95 × cardWidth`），以 `useLayoutEffect` 同步写入 transform 防边卡首帧闪现，轻触刹停自动磁吸归中。
  3. **紧凑设置与共享弹窗**：统一由 `DivinationSpreadSheet` 承载牌阵选择（含几何居中 `MiniSpreadDiagram`）与体系简介双 Tab，收窄顶部摘要条让首屏直达抽牌舞台；`SpreadBoard` 二择一顶角槽位标签置顶避让角标，消除压牌。
- **影响范围**：`public/images/divination/**`、`public/_headers`、`src/data/{tarot,lenormand}DeckMeta.ts`、`src/components/divination/*`、`src/utils/{cardDrumPhysics,divinationCards,divinationTypes}.ts`、`src/styles/skins.css`、`scripts/validate-divination-cards.mjs`、`src/utils/__tests__/{cardDrumPhysics,divinationCards}.test.ts`。

## ADR-010: 可控系统熵降级策略（非主动切换 + 本地测试默认降级）与非主页文案收束
- **日期**：2026-12-29
- **背景**：线上 RANDOM.ORG 上游或边缘网络偶发不可用时，若完全阻断会影响部分场景体验；本地 `pnpm dev` 测试时每次配置 `RANDOM_ORG_API_KEY` 与代理也增加调试门槛。同时，原先非主页过多重复解释大气噪声/RANDOM.ORG 原理，喧宾夺主。
- **结论**：
  1. **受控系统熵降级**：仅允许在 `src/utils/randomSigned.ts` 中使用无偏拒绝采样的 Web Crypto `crypto.getRandomValues()`（`Math.random()` 仍 100% 禁用）作为大气随机数的降级兜底，支持整数与多序列抽样；
  2. **明确的「同意降级」语义**：在全局设置提供「允许在大气随机数不可用时，使用系统熵降级」开关（`localStorage: auradraw-allow-entropy-fallback`）。生产环境默认关闭，开启后仍始终优先请求大气随机数，仅在请求失败时降级，绝非主动切换；本地开发模式（`import.meta.env.DEV` 且非单测、未设 `VITE_USE_LIVE_RANDOM=1`）默认开启并直接走系统熵以便零依赖测试；
  3. **三态透明标识**：降级结果标记 `source: 'system-entropy'`、`signature: ''` 与 `fallbackReason`，在 `SignatureCard`、热敏/大字打票与 PNG 导出中清晰区分「大气随机」「系统熵降级」「手动自选」，绝不伪造签名；
  4. **文案收束**：大气随机数概念与签名原理详述保留在 `HomePage`，其余页面仅以「大气随机数」带过，聚焦各自页面功能描述。
  5. **超时与手动中止边界（v2.11.0 补充）**：新增可配置客户端请求超时（`localStorage: auradraw-request-timeout-ms`，默认 5s、范围 1–60s）；超时在未授权降级时直接报错、授权降级时立即切换系统熵兜底。用户手动取消通过 `AbortController` 抛出 `RequestAbortedError`，该错误**绝不触发**系统熵降级。
- **影响范围**：`src/utils/randomSigned.ts`、`src/theme/ThemeContext.tsx`、`src/components/{SettingsSheet,SignatureCard,NavBar,TicketPrinterModal,FullscreenTicketView}.tsx`、`src/utils/ticketCanvas.ts`、`src/pages/{HomePage,RandomPage,LotteryPage}.tsx`、`src/components/{games,divination}/*`、`AGENTS.md`。
