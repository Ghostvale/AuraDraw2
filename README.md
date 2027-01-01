# AuraDraw V3 · 云海浮空岛（`v3-wip`）

> - **分支状态**：当前分支 `v3-wip` 正在从零重构为 V3 Vite MPA 云海浮空岛架构（自 `main` 的 `v2.10.1` `fb5819e` 切出，暂不合并至 `main`）。`main` 分支继续承载线上 v2.x 稳定维护与功能迭代（当前 **`v2.11.0`**，`11a4279`，新增可配置请求超时/手动中止、保存重来及大乐透复式/多注/套票）；以下正文保留 v2.x 功能说明供对齐参考。
> - 版本变更记录见 [CHANGELOG.md](./CHANGELOG.md)。
> - 旧版 `v1.1.0`（Rust + Leptos 0.8 + Trunk / WASM）源码已完整归档于 `archive/v1-rust-leptos` 分支及 `v1.1.0` Git 标签。

---

## 核心亮点

- **可扩展双轴主题架构（`3 套视觉风格 × Light/Dark 双模式`）**：
  - 内置 **精密拟物（Tactile Hardware）**、**新粗野街机（Neo-Brutalism）**、**纸本票据（Editorial Craft）** 三套截然不同的视觉风格，均深度适配**浅色 / 暗夜**双模式（首屏内联恢复零闪烁，设置面板随时切换，且支持通过 CSS Token 低成本扩展新风格）。
- **大气真随机整数（`#/random`）**：
  - 支持 `[-10⁹, 10⁹]` 任意闭区间与快捷预设，配大气无线电频谱 + 数字滚轮逐位锁定采样舞台（支持随时跳过）。
- **体彩摇奖、独立自选与多样式打票展示（`#/lottery`）**：
  - **超级大乐透**：前区 5 个 `1–35` 不重复 + 后区 2 个 `1–12` 不重复（升序排列），配双区摇奖舱逐球落槽舞台；
  - **七星彩**：前区 6 位 `0–9` 可重复保序 + 后区 1 个 `0–14` 特别号，配 7 位滚轮开奖舞台；
  - **独立自选号码与多样式打票展示**：摇奖主页支持直接点击「自选号码」录入大乐透/七星彩自选号码并记入摇奖记录（标注「自选」徽标，无需签名与验签）；点击「打票展示」直接呈现多样式票面——支持**「拟真热敏」**、高对比**「大字打票」**、**「全屏亮号」**（纯白大字、点击打勾标记已打完、屏幕常亮）及**「模拟吐票」**热敏步进动画，双彩种自动分张并支持 3x 高分屏 PNG 导出。
- **5 款精修趣味真随机游戏（`#/games`）**：
  - **骰子**：1–6 颗真六面 3D 圆角凹点立体骰子（可切 2D），支持 **RANDOM.ORG 签名扣盅摇骰** 与 **全屏 3D 物理体感手动摇骰**（`three` + `cannon-es` 静态直连挂载，适配 iOS 主屏 PWA 零加载卡死；内置显式「开始摇骰 / 再摇一次」输入门控、手机陀螺仪/加速度计真实刚体碰撞、「小 / 中 / 大」骰子尺寸实时调节、「盖盖盲摇」与划屏/按钮降级，停稳确认后按「自选」无签名记录入账）；
  - **硬币**：1 / 3 / 5 枚，精绘 **7 款正反双面矢量浮雕硬币**（皇家金币 / 人民币 1 元 / 美利坚银币 / 欧元双色币 / 古风银元 / 开元方孔古铜钱 / 皇家筹码），配金属边厚与高抛翻转动画；
  - **幸运转盘**：弹窗/底部抽屉编辑 2–12 项与 `1–10` 权重（实时概率百分比、不足 5 项自动交替展开），5 套盘面主题与棘轮减速落位；同时支持 **全屏 3D 物理手动转盘**（直接拖拽/切向甩转，纯物理钉柱与弹性拨片阻尼停稳出结果，零接口、零伪随机、无 `React.lazy`，确认后按「自选」无签名记录入账）；
  - **抽卡**：真随机无放回全排列洗牌，精绘 **6 款经典矢量卡背**（古典扑克 / UNO / 三国勾玉 / 次元漩涡 / 小丑迷幻 / 星月魔法阵），基于物理弹簧实现「收牌 → 交错洗牌 → 发牌 → 3D 翻牌」；
  - **手指决胜**：移动端全屏多指触控决胜舞台（满 2 指自动 3 秒环形倒计时，光环平滑减速跳跃锁定唯一获胜手指；桌面端亦支持点击模拟多触点）。
- **占卜问签 · 7 大灵签体系（904 签）、塔罗牌、雷诺曼卡与全 3D 拟物掷筊（`#/divination`）**：
  - **掷签（7 大灵签体系 · 904 签）**：集成 **AuraDraw 原创灵签（60 签）**、**黄大仙灵签（100 签）**、**关帝灵签（100 签）**、**观音灵签（100 签）**、**月老灵签（100 签）**、**妈祖灵签（60 签）**、**诸葛神数（384 签）** 共 7 大体系 904 支签文；全部按需加载自 `public/data/oracles/*.json`（零 `React.lazy`，带版本指纹与内存缓存），由 RANDOM.ORG Signed API 按体系签数等概率真随机签发并附带 RSA-SHA512 数字签名；
  - **塔罗牌（`#/divination/tarot`）**：完整 **78 张** **1909 原始韦特塔罗（Rider-Waite-Smith）高清原版扫描**与玫瑰百合原版牌背（支持 78 张全牌组 / 22 张大阿卡那与正逆位开关），紧凑设置条 + 共享「牌阵选择 / 体系简介」弹窗、**4 款牌阵**（含四季牌阵五池分组抽取）、**全屏弧形扇面手动选牌**（支持保留已选真随机重洗）与**独立解牌浮层 / 单卡直达**；牌面详析按需加载自 `public/data/divination/tarot.json`；
  - **雷诺曼卡（`#/divination/lenormand`）**：完整 **36 张** **1799 纽伦堡原版《希望之戏》（*Das Spiel der Hoffnung*）高清古版原图**与 1816 年古董蓝点花格牌背（**正统无正逆位**），紧凑设置条 + 共享弹窗、**4 款牌阵**（单卡 / 三牌线性句 / 五牌对称阵 / 九宫格 3×3），支持相邻连读、对称镜像、行列对角与四角框架解析，配备弧形扇面手动选牌与独立解牌；详析按需加载自 `public/data/divination/lenormand.json`；
  - **掷筊（全 3D 拟物 · `#/divination/jiaobei`）**：内置掷筊礼俗与圣筊 / 笑筊 / 阴筊三象简介，采用 `three` 程序化雕刻朱砂漆凸背与原木劈平面 PBR 半月筊杯、香案光影及 Web Audio 硬木撞击音效；支持 **RANDOM.ORG 签名真随机掷筊**（3D 抛掷精准落定对应卦象）与 **全屏 3D 物理体感手动掷筊**（`three` + `cannon-es` 复合刚体物理 + 陀螺仪/划屏 + 「开始掷筊 / 再掷一次」输入门控，确认后记入无签名「自选」卡片）；
  - 配备 **体系选择器与选前简介弹窗**（呈现各体系渊源、摇签礼仪、签等分布与通用问答）、**经典竹木 / 朱漆庙堂 / 青玉素雅 / 玄漆金纹** 4 套拟物签筒材质、摇晃掉签动画、竹木合成音效及 **体感摇签**（陀螺仪/加速度计蓄力触发真随机出签）；
  - 结果卡支持点击「解签」打开 `#/divination/lots/<systemId>/<lotNo>`（向下兼容旧版 `#/divination/lots/<lotNo>`）独立展开浮层（关闭精准回到原列表位置），呈现 **七模块深度解签**：签诗与原始古注、关键信号、总断与核心建议、典故与现代映射、分项运势、宜忌指南及本签专属问答（RSA 验签摘要统一保留在抽签结果列表卡片中）。
- **零音频体积物理合成音效 & 数字签名核验卡片**：
  - 基于 Web Audio API 实时合成微动按键、落球、硬币银鸣、洗牌及热敏走纸撕纸音效（可一键开关）；
  - 所有记录采用单调递增 `#N` 序号（单条删除保留其余卡片原序号），支持一键复制签名或完整 `{ random, signature }` 验签载荷。
- **移动端优先与 iOS 主屏幕 PWA 加固**：
  - 底部安全区悬浮导航、滑出式 Bottom Sheet、全铺底 `180×180` PNG 桌面图标与 HTML `no-store` 跨版本自愈防白屏。

---

## 技术栈与架构

| 层级 | 技术选型 |
| :--- | :--- |
| 前端框架 | React 19 + TypeScript 5 + Vite 6 |
| 样式与主题 | Tailwind CSS v4 + 双轴语义化 CSS Design Tokens（`src/styles/skins.css`） |
| 动画与音效 | `motion`（弹簧物理引擎）+ CSS `preserve-3d` + Web Audio API 合成器 + Canvas 2D 高清导图 |
| 单元测试 | Vitest（覆盖参数校验、签名反序列化、WAF 403 诊断、彩票分组与全部游戏纯逻辑） |
| 密钥与代理 | **仅存于服务端**：Cloudflare Pages Function（`functions/api/random.js`）从环境变量注入 `RANDOM_ORG_API_KEY` |

```text
浏览器 (React SPA) ──POST /api/random (同源 JSON-RPC, 不含 apiKey)──▶ Cloudflare Pages Function
Pages Function ──注入 env.RANDOM_ORG_API_KEY + 退避重试──▶ api.random.org/json-rpc/4/invoke
浏览器 ◀──原样透传带 RSA-SHA512 signature 的 JSON-RPC 响应── Pages Function
```

---

## 本地开发与测试

环境要求：**Node.js ≥ 20**（推荐 22+）、**pnpm**。

```bash
# 1. 安装依赖
pnpm install

# 2. 启动本地联调（方式一：单命令同时启动 8787 代理与 Vite 前端）
RANDOM_ORG_API_KEY=你的key pnpm dev:all

# 或方式二：双终端分别启动
# 终端 1：RANDOM_ORG_API_KEY=你的key node dev/proxy.mjs
# 终端 2：pnpm dev
```

浏览器访问 `http://127.0.0.1:5173`（Vite 自动将 `/api/*` 代理至 `http://127.0.0.1:8787`）。

### 常用校验命令

```bash
pnpm test        # 运行 Vitest 单元测试
pnpm typecheck   # 运行 TypeScript 严格类型检查
pnpm build       # 类型检查并构建生产包至 dist/
```

---

## 部署（Cloudflare Pages · Git 自动构建）

本项目完整保留 `functions/api/random.js` 与 `wrangler.toml`，从 `v1.x` 升级至 `v2.0.0` 时，**原有的自定义域名、`RANDOM_ORG_API_KEY` 环境变量及 WAF 规则均无需改动**，只需在 Cloudflare 控制台更新一行构建命令：

1. 进入 Cloudflare Dashboard → **Workers & Pages** → 选择你的项目（`auradraw`）→ **Settings → Build & deployments**；
2. 修改 **Build configurations**：
   - **Framework preset**：`None`（或 `Vite`）
   - **Build command**：`pnpm build`
   - **Build output directory**：`dist`
3. （可选）在 **Settings → Environment variables** 中确认 Node 版本（如设置 `NODE_VERSION` = `22`），并确保生产环境变量 `RANDOM_ORG_API_KEY` 已配置；
4. 将代码推送至 GitHub `main` 分支即可自动完成秒级构建与上线（也可在本地执行 `pnpm build && wrangler pages deploy dist --project-name auradraw` 直接发布）。

> **自定义域名提示**：若绑定了开启 Cloudflare 代理的自定义域名，请保持对该域名的 `/api/random` 路径关闭 **Bot Fight Mode** 或配置 WAF 跳过规则，避免 `POST /api/random` 被边缘质询拦截返回 `HTTP 403`。
