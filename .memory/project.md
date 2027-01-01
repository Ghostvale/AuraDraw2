# AuraDraw 项目概览（V3 · `v3-wip`）

## 1. 核心架构
- **`main` 分支（线上 v2.x 持续维护）**：AuraDraw2 `v2.11.0`（`11a4279`，继续承载线上稳定维护与功能迭代：含可配置请求超时/手动中止、保存重来及大乐透复式/多注/套票）。
- **`v3-wip` 分支（当前重构）**：基于 **Vite 6 + React 19 + TypeScript + Tailwind CSS v4** 的 **MPA 多入口子路径**架构，主页为 **2.5D 云海浮空岛门户**，下辖 5 座视觉语言完全自治的浮空岛：
  1. `/random/` — 熵源观象台（精密航空仪表 × 铜穹观象台）
  2. `/lottery/` — 飞艇票站（复古票据亭 × 热敏棉纸）
  3. `/games/` — 桌游游乐岛（毛毡桌面 × 暖木街机）
  4. `/oracle/` — 问签云寺（宣纸朱印 × 漆器古寺：7 大灵签 904 签 + 3D 掷筊）
  5. `/tarot/` — 星环秘阁（午夜丝绒 × 烫金衬线：1909 韦特塔罗 + 1799 雷诺曼）

## 2. 目录结构
```text
AuraDraw2/
├── index.html & {random,lottery,games,oracle,tarot}/index.html   # 6 份 MPA 入口
├── functions/api/random.js & dev/proxy.mjs                       # 同源大气随机代理
├── public/                                                       # _headers、404、manifest、data/**、images/{hub,divination}/**
├── scripts/validate-{oracles,divination-cards}.mjs               # 占卜数据与原图校验
├── .agents/                                                      # hooks + skills(release-check, new-island, auradraw-swarm)
├── .memory/                                                      # active.md(本地) / decisions.md / project.md
└── src/
    ├── core/        # 无头内核：randomSigned、settings、islands、sound、types、__tests__
    ├── data/        # 静态元数据：oracleSystems、tarotDeckMeta、lenormandDeckMeta
    ├── hub/         # 云海浮空岛主页（2.5D 透明精灵 + Canvas 云海极光 + 原生 dialog）
    └── islands/     # 5 座完全自治子岛（禁止跨岛 import，各自配局部 AGENTS.md）
```
