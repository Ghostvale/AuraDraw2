# AuraDraw2 项目概览（v2.3.x）

## 1. 核心目标与功能边界
AuraDraw2 是一个移动端优先（Mobile-First）、轻量的纯前端 + Serverless 同源代理 Web 应用，核心目标是向用户提供**来源可验证的大气噪声真随机数**（RANDOM.ORG Signed API Release 4），每个真随机结果均附带官方数字签名供公开核验；同时明确区分无签名「自选」记录（体彩手选与 3D 物理体感手动摇骰）。

### 核心能力
- **可扩展双轴主题系统（`Skin × Mode`）**：设置面板实时切换视觉风格（`tactile` 精密拟物、`brutal` 新粗野街机、`editorial` 纸本票据）× 明暗模式（`light` / `dark`），及 Web Audio 合成轻音效开关。
- **首页 (`#/`)**：Bento 模块化工作台入口、真随机数字签名说明与快捷状态概览。
- **真随机数 (`#/random`)**：闭区间 `[min, max]`（`[-1e9, 1e9]`）整数生成、快捷区间预设、熵源采样滚轮弹窗、置顶数字签名卡片与单条删除（保留 `#N` 序号）。
- **体彩中心 (`#/lottery`)**：
  - **超级大乐透**（前区 5 个 `1–35` 不重复升序 + 后区 2 个 `1–12` 不重复升序）与 **七星彩**（前区 6 位 `0–9` 保序 + 后区 1 个 `0–14`）；
  - **独立自选号码（`ManualLotteryModal`）**：主页直达选球盘，录入后以无签名「自选」徽标加入摇奖记录；
  - **多样式打票展示与全屏亮号（`TicketPrinterModal` / `FullscreenTicketView`）**：支持「拟真热敏」与「大字打票」双风格、首次自动步进吐票动画、全屏亮号（双风格兼容、点击打勾标记已打完、Screen Wake Lock 常亮）、复制文本与 3x 高分屏 PNG 导图。
- **趣味游戏厅 (`#/games`)**：5 款独立记录游戏：
  1. **骰子（`DiceGame` / `Die3D` / `ManualDiceArena`）**：1–6 颗，支持 RANDOM.ORG 签名扣盅摇骰（2D/3D）与全屏 3D 物理体感手动摇骰（`three` + `cannon-es` 静态直连挂载、小/中/大尺寸实时调节、盖盖盲摇、停稳确认后按无签名「自选」入账）；
  2. **硬币（`CoinGame` / `CoinArtwork`）**：1 / 3 / 5 枚差异化抛币动画与 7 款双面浮雕矢量硬币；
  3. **幸运转盘（`WheelGame`）**：2–12 项与 `1–10` 权重编辑，5 套独立结构风格盘面；
  4. **抽卡（`CardDrawGame` / `CardBackArtwork`）**：2–12 项无放回洗牌、6 款精修经典卡背与收洗发翻物理弹簧动画；
  5. **手指决胜（`FingerGame`）**：`requestAnimationFrame` + GPU 直驱全屏多指触控决胜舞台。

---

## 2. 目录结构

```text
AuraDraw2/
├── AGENTS.md                   # 项目级 Agent 硬规则、Ponytail 默认配置与 Swarm 守卫
├── .agents/skills/
│   └── auradraw-swarm/SKILL.md # 项目级 Swarm 角色与模型/思考深度配置（仅 /swarm 触发）
├── .memory/
│   ├── active.md               # 本地会话状态（已 gitignore）
│   ├── decisions.md            # 架构与踩坑决策记录 ADR（纳入 Git）
│   └── project.md              # 项目概览与目录快照（纳入 Git）
├── package.json                # 依赖与脚本（React 19, Vite 6, Three, cannon-es, Vitest）
├── vite.config.ts              # Vite + React + Tailwind v4 + /api 本地代理 + Vitest 配置
├── tsconfig.json               # TypeScript 严格类型配置
├── wrangler.toml               # Cloudflare Pages 配置（pages_build_output_dir = "dist"）
├── index.html                  # 首屏零闪烁主题恢复、PWA meta 与 iOS 自愈加载守卫
├── functions/api/random.js     # 线上 Cloudflare Pages Function（POST /api/random）
├── dev/proxy.mjs               # 本地 Node 开发代理（127.0.0.1:8787）
├── public/                     # _headers、404.html、manifest.webmanifest 及 PNG/SVG 图标
└── src/
    ├── main.tsx                # 应用挂载入口
    ├── App.tsx                 # Hash 路由、全局状态（主题/音效）、响应式导航壳层
    ├── styles/
    │   ├── index.css           # Tailwind v4 入口与通用动画/3D 样式
    │   └── skins.css           # 三套视觉风格 × Light/Dark 语义化 CSS Tokens
    ├── theme/
    │   ├── skins.ts            # 视觉风格注册表与持久化辅助（可扩展新风格）
    │   └── ThemeContext.tsx    # Skin + ColorMode + Sound 全局上下文
    ├── utils/
    │   ├── randomSigned.ts     # RANDOM.ORG Signed API 客户端与全部玩法纯逻辑
    │   ├── dicePhysics.ts      # 3D 物理骰子安全尺寸、排布与四元数读点纯逻辑
    │   ├── sound.ts            # Web Audio API 零外部资源合成音效引擎
    │   ├── ticketCanvas.ts     # 高分屏拟真热敏 / 大字打票 PNG 渲染导出器
    │   ├── clipboard.ts        # 剪贴板封装
    │   └── __tests__/          # randomSigned.test.ts & dicePhysics.test.ts
    ├── components/             # BrandLogo, NavBar, SettingsSheet, SignatureCard,
    │                           # ManualLotteryModal, TicketPrinterModal, FullscreenTicketView, games/*
    └── pages/                  # HomePage / RandomPage / LotteryPage / GamesPage
```
