# AuraDraw2 项目概览（v2.9.0）

## 1. 核心目标与功能边界
AuraDraw2 是一个移动端优先（Mobile-First）的纯前端 + Cloudflare Pages Functions 同源代理 Web 应用，核心目标是提供**来源可验证的大气噪声真随机数**（RANDOM.ORG Signed API Release 4），每个真随机结果均附带官方 RSA-SHA512 数字签名供公开核验；同时明确区分无签名「自选」记录（体彩手选及 3D 物理体感手动摇骰 / 手动转盘 / 手动掷筊）。

### 核心能力
- **双轴主题系统（`Skin × Mode`）**：实时切换 3 套视觉风格（`tactile` 精密拟物、`brutal` 新粗野街机、`editorial` 纸本票据）× `light`/`dark` 明暗模式与 Web Audio 合成音效开关。
- **首页（`#/`）**：Bento 模块化工作台入口与真随机签名状态概览。
- **真随机数（`#/random`）**：闭区间 `[min, max]`（`[-1e9, 1e9]`）整数生成、快捷区间预设、熵源采样滚轮弹窗与置顶验签卡片。
- **体彩中心（`#/lottery`）**：超级大乐透 / 七星彩单注真随机、独立自选球盘（`ManualLotteryModal`）、热敏/大字双风格打票展示（`TicketPrinterModal` / `FullscreenTicketView`）与 3x 高分屏 PNG 导出。
- **趣味游戏厅（`#/games`）**：5 款游戏——骰子（1–6 颗 2D/3D + 全屏 `three`+`cannon-es` 四态门控手动摇骰）、硬币（1/3/5 枚 7 款浮雕币面）、幸运转盘（2–12 项权重 + 全屏 3D 物理手动转盘）、抽卡（6 款卡背物理洗发翻）、手指决胜（全屏多指触控）。
- **占卜问签（`#/divination`）**：4 套体系——
  1. **灵签抽签（`#/divination/lots`）**：7 大体系共 904 签（`public/data/oracles/*.json` 按需 `fetch`）、4 风格拟物签筒、陀螺仪摇签与独立解签浮层；
  2. **掷筊（`#/divination/jiaobei`）**：全 3D 拟物朱砂漆/原木圣杯 + 全屏 `three`+`cannon-es` 体感手动掷筊；
  3. **塔罗牌（`#/divination/tarot`）**：1909 原始韦特 78 张高清 WebP 原图、4 套牌阵、正逆位、弧形扇面手动选牌与独立解牌浮层；
  4. **雷诺曼卡（`#/divination/lenormand`）**：1799《希望之戏》36 张高清 WebP 原图、4 套牌阵（含 3×3 九宫格连读）与单次签名抽牌。

---

## 2. 目录结构

```text
AuraDraw2/
├── AGENTS.md                        # 项目级 Agent 红线与速查规则
├── .agents/
│   ├── hooks.json                   # SessionStart 记忆注入 + PreToolUse 安全守卫
│   ├── hooks/                       # session-start.mjs & pre-tool-guard.mjs
│   └── skills/
│       ├── auradraw-swarm/SKILL.md  # 显式 /swarm 角色与模型配置
│       └── release-check/SKILL.md   # 发版与提交前合规门禁清单
├── .memory/
│   ├── active.md                    # 本地会话状态（已 gitignore，启动自动注入）
│   ├── decisions.md                 # 架构与踩坑决策记录 ADR-001 ~ ADR-009（入库）
│   └── project.md                   # 项目概览与目录快照（入库）
├── functions/
│   ├── AGENTS.md                    # 代理目录专属规则（同源/UA/同步 dev/proxy.mjs）
│   └── api/random.js                # Cloudflare Pages Function（POST /api/random）
├── dev/proxy.mjs                    # 本地 Node 开发代理（127.0.0.1:8787）
├── scripts/
│   ├── validate-oracles.mjs         # 7 套 904 灵签数据校验脚本
│   └── validate-divination-cards.mjs# 塔罗/雷诺曼 JSON 与 116 张 WebP 原图校验脚本
├── public/                          # _headers、404.html、manifest、data/{oracles,divination}、images/divination
└── src/
    ├── App.tsx                      # Hash 路由、主题上下文与页面静态挂载（零 React.lazy）
    ├── theme/                       # skins.ts & ThemeContext.tsx
    ├── styles/                      # index.css & skins.css
    ├── data/                        # 轻量元数据（oracleSystems / tarotDeckMeta / lenormandDeckMeta）
    ├── utils/                       # randomSigned、物理引擎（dice/wheel/jiaobei/cardDrum）、加载器、音效、导图
    │   └── __tests__/               # 9 份 Vitest 单测文件
    ├── components/                  # 通用组件、games/*、divination/*
    └── pages/                       # HomePage / RandomPage / LotteryPage / GamesPage / DivinationPage
```
