# AuraDraw2 · 大气真随机数（v1.1.0）

基于 **Rust (Edition 2024) + Leptos 0.8（CSR / WASM）+ Trunk + 原生 CSS** 的大气真随机数 Web 应用。全站零伪随机，所有结果 100% 经由同源代理调用 **RANDOM.ORG Signed API (Release 4)** 生成，并附带可公开验证的数字签名，确保真实性与不可抵赖。

> 版本变更记录见 [CHANGELOG.md](./CHANGELOG.md)。

## v1.1.0 功能一览

- **首页**：极光品牌视觉 + 大气真随机数说明 + 三大模块入口（随机数 / 彩票 / 游戏）
- **随机数**：自定义最小值/最大值生成真随机数，配极光熵源采样动画弹窗（可随时跳过），最新结果置顶展示
- **彩票（体彩单注）**：
  - **超级大乐透**：前区 5 个 `1–35` 不重复 + 后区 2 个 `1–12` 不重复（前后区升序、不补前导零），配双区玻璃摇奖舱逐球揭晓动画
  - **七星彩**：前区 6 位 `0–9`（可重复、按位排列）+ 后区 1 个 `0–14`
  - **结果管理与单页彩票**：支持单条结果删除（保留 `#` 序号），并可将已生成结果按彩种分页生成单页彩票，支持票面内添加自选号码与一键复制本页号码
- **趣味游戏（5 款）**：
  - **骰子**：1–6 颗六面骰，支持 2D / 3D 切换、手握骰盅摇骰动画、单面顶视结果与点数合计
  - **硬币**：1 / 3 / 5 枚，支持 7 种币面（经典 / 人民币 / 美元 / 欧元 / 银元 / 古铜币 / 筹码）、2D / 3D 切换与弹抛动画
  - **幸运转盘**：自定义 2–12 项与 1–10 权重（实时概率展示、不足 5 项自动展开），支持 5 套转盘样式（极光 / 嘉年华 / 霓虹 / 马卡龙 / 国风）
  - **抽卡**：真随机无放回全排列洗牌，「收牌 → 洗牌 → 发牌」三段动画，支持 6 种经典卡背（扑克牌 / UNO / 三国杀 / 游戏王 / 小丑牌 / 库洛牌）与自定义 2–12 项
  - **手指**：全屏多指触控决胜，2 指及以上自动 3 秒倒计时，由真随机结果选出唯一获胜手指
- **三套主题**：暗夜 / 浅色 / 水墨丹青单按钮循环切换（`localStorage` 记忆，首屏无闪烁），响应式适配手机与桌面端
- **数字签名卡片**：每条记录均带本地化完成时间与签名摘要，支持展开完整签名、一键复制与单条删除（保留 `#` 序号），各玩法历史独立管理
- **PWA / iOS 主屏幕支持**：支持 iPhone「添加到主屏幕」独立全屏运行，内置 PNG 桌面图标、零阻塞首屏加载与跨版本缓存自愈

## 技术栈

| 组件 | 选择 |
|---|---|
| 前端 | Rust (Edition 2024) + Leptos 0.8（CSR / WASM，release 体积优化），原生 CSS |
| 构建 | Trunk（`trunk build --release` → `dist/`） |
| 字体 | 首屏零阻塞，挂载完成后异步按需加载 `Space Grotesk` / `Noto Sans SC` / `Noto Serif SC` |
| 随机数 | RANDOM.ORG Signed API（Release 4，`generateSignedIntegers` / `generateSignedIntegerSequences`） |
| 密钥 | **只存在于服务端**：Cloudflare Pages Function（`functions/api/random.js`）从环境变量注入 |
| 部署 | Cloudflare Pages（静态托管 + Pages Function） |

## 架构

```
浏览器(wasm) --POST /api/random(同源, JSON-RPC, 不含 apiKey)--> Pages Function
Pages Function --注入 RANDOM_ORG_API_KEY 后转发--> api.random.org
Pages Function <--原样透传(含 signature)--------------------- RANDOM.ORG
浏览器 <--原样透传------------------------------------------ Pages Function
```

前端不接触 API Key；本地开发时由 Trunk 把 `/api/*` 转发到本地代理（行为与线上一致）。

## 快速开始（本地开发）

需要 Rust（含 `wasm32-unknown-unknown` 目标）、[Trunk](https://trunkrs.dev/)、
Node ≥ 18 或 Python 3。

```sh
# 1. 起本地代理（持有 API Key，转发给 RANDOM.ORG）
RANDOM_ORG_API_KEY=你的key node dev/proxy.mjs
# 或 python 版：RANDOM_ORG_API_KEY=你的key python3 dev/proxy.py

# 2. 起前端（Trunk 会把 /api/* 转发到上面的代理，见 Trunk.toml）
trunk serve --release
```

打开 http://127.0.0.1:8080 。

> 没有 RANDOM.ORG API Key 时页面功能不可用（代理会返回 500「server not configured」）。
> 免费 Key 可在 https://api.random.org/ 注册申请。

### 联调排查（生成卡住 / 无反应）

生成按钮带 20s 请求超时，代理对上游失败会回 502 错误 JSON，因此**不会无限卡在
「生成中…」**，页面上会显示具体错误。若仍有异常，依次检查：

1. 代理是否在跑：`curl http://127.0.0.1:8787/healthz`
   （应返回 `{"ok":true,"apiKey":"set"}`；`apiKey` 为 `missing` 说明没设环境变量）；
2. 代理终端是否打印 `[proxy] upstream error: ...`（网络到 `api.random.org`
   不通/超时，会以 502 提示到页面）；
3. RANDOM.ORG 免费 Key 的每日比特配额 / 每秒约 1 次的限速；
4. 浏览器硬刷新（Cmd+Shift+R）清掉旧 wasm 缓存；控制台 `panicked at` 报错
   说明 wasm 运行异常（wasm 端不能用 `std::time::SystemTime`，已改用 JS `Date.now()`）。

### 单元测试

```sh
cargo test        # 原生：API 模型/校验/大乐透参数与格式化等纯逻辑测试
```

## 部署（Cloudflare Pages）

### 方式 A：Git 集成（推 GitHub 后自动构建）⭐ 推荐

1. 把仓库推送到 GitHub；
2. Cloudflare Dashboard → **Workers & Pages → Create → Pages → Connect to Git**，
   选中本仓库；
3. 框架预设选 **None**，构建配置：
   - 构建命令：
     ```
     curl https://sh.rustup.rs -sSf | sh -s -- -y --profile minimal --default-toolchain stable --target wasm32-unknown-unknown && source $HOME/.cargo/env && cargo install trunk --locked && trunk build --release
     ```
   - 输出目录：`dist`
4. 项目 **Settings → Environment variables**：添加 `RANDOM_ORG_API_KEY`（生产 Key）；
5. 首次构建较慢（需编译 trunk 工具链 + 项目），之后增量构建；
6. 部署完成后，可以给你的 Pages 项目绑定自定义域名
   （**Workers & Pages → 你的项目 → Custom domains**）。

> `functions/api/random.js` 会被 Pages Functions 自动识别为 `/api/random`，
> `public/_headers`、`public/manifest.webmanifest` 与 `public/404.html` 已在 `index.html` 通过 `data-trunk rel="copy-file"` 自动拷入 `dist/`。

### 方式 B：wrangler 直接上传（最快，无需在 CF 上编译 Rust）

```sh
npm i -g wrangler      # 或 npx wrangler
wrangler login

trunk build --release
wrangler pages deploy dist --project-name auradraw
```

上传后到 Dashboard 给 `auradraw` 项目配置环境变量 `RANDOM_ORG_API_KEY`。

> `wrangler.toml` 已写好（`pages_build_output_dir = "dist"`），
> 之后直接 `wrangler pages deploy` 即可。

### 发布前检查清单

- [ ] `RANDOM_ORG_API_KEY` 已配置在 Cloudflare 项目环境变量（**不要**写进代码或前端）；
- [ ] 部署后验证：`curl -X POST https://你的域名/api/random -H 'content-type: application/json' -d '{"jsonrpc":"2.0","method":"generateSignedIntegers","params":{"n":1,"min":1,"max":100,"replacement":true,"base":10},"id":1}'`
      应返回带 `signature` 的 JSON-RPC 响应；
- [ ] 建议配置 **Rate Limiting**，防公网 `/api/random` 被刷；
- [ ] 若绑定了开启 Cloudflare 代理的**自定义域名**，请在该域名的 Cloudflare 控制台关闭 **Bot Fight Mode**（或添加 WAF 自定义跳过规则对路径 `/api/random` 放行），避免 `POST /api/random` 被拦截返回 `403 Just a moment...`。

### ⚠️ License 合规

RANDOM.ORG 免费 Key 是 **developer license**（"licensed strictly for development
and testing only"），**仅限开发/测试**。正式公开上线请购买付费套餐
（https://api.random.org/pricing ），并把付费 Key 配置到 CF 环境变量。

### 安全提示

- API Key 只存在于 CF 环境变量，前端不接触；
- 建议平台侧限流 + 只允许本站域名的引用；
- 代理函数不打印 Key，日志请保持脱敏。

## 目录结构

```
src/
  main.rs            入口（wasm 挂载，含 panic hook 与首屏加载环清理）
  app.rs             hash 路由 + 三主题状态 + 极光背景与导航布局
  theme.rs           暗夜 / 浅色 / 水墨丹青主题状态与持久化
  pages/             首页 / 随机数 / 彩票 / 趣味游戏
  components/        导航栏 / 结果卡片 / 随机数采样 / 摇奖舱 / 骰盅与抛币 / 抽卡 / 手指游戏
  util/
    random_signed.rs RANDOM.ORG Signed API 客户端（serde 模型 + 异步 + 玩法纯逻辑，可原生单测）
    clipboard.rs     wasm 剪贴板封装
styles/main.css     全部样式（三主题 CSS 变量 + 动效 + 响应式媒体查询）
public/             静态资源（favicon.svg / apple-touch-icon.png / icon-*.png / manifest / _headers / 404.html）
functions/api/random.js  Cloudflare Pages Function（/api/random）
dev/proxy.mjs       本地开发代理（node）
dev/proxy.py        本地开发代理（python）
CHANGELOG.md        版本更新日志（语义化版本 x.x.x）
wrangler.toml       Cloudflare Pages 部署配置
```
