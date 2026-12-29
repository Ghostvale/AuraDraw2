---
name: auradraw-swarm
description: >-
  AuraDraw2 project-level swarm role roster with customizable models and thinking depth.
  ONLY load and use this skill when the user explicitly invokes /swarm or explicitly asks
  to launch a multi-agent swarm. NEVER activate or call the swarm tool on normal tasks.
---

# AuraDraw2 项目级 Swarm 角色配置

> **触发守卫（严格遵守）**：本技能**仅**在用户显式输入 `/swarm` 或明确要求使用 swarm 多智能体协作时触发。日常开发、单模块修改或普通研究严禁自动加载或调用 `swarm` 工具。

## 角色与模型/思考深度配置表（可直接编辑自定义）

默认采用「角色 → 模型 + 思考深度」映射，格式为 `<模型名> (<思考深度>)`，其中思考深度可选 `Low` / `Medium` / `High` / `XHigh`（若留空或写 `inherit`，则继承 Coordinator 当前模型）：

| 角色名 (`name`) | 职责与代码边界 | Workspace | 默认模型 | 默认思考深度 | 最终传参 (`model`) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `architect` | 需求拆解、核对 `.memory/decisions.md` 约束、设计接口与改动范围 | `inherit` | `Gemini Neon` | `High` | `Gemini Neon (High)` |
| `frontend` | `src/` 前端组件、双轴主题（`skins.css`/`skins.ts`）、Motion/3D 物理交互 | `share` | `Gemini Helium` | `High` | `Gemini Helium (High)` |
| `backend` | `functions/api/random.js`、`dev/proxy.mjs`、`src/utils/randomSigned.ts` 代理与纯逻辑 | `share` | `Gemini Helium` | `High` | `Gemini Helium (High)` |
| `qa` | 运行 `validate-oracles.mjs` / `validate-divination-cards.mjs` / `pnpm typecheck` / `pnpm test` / `pnpm build`、真随机合规扫描与单测补充 | `inherit` | `Gemini Helium` | `High` | `Gemini Helium (High)` |
| `reviewer` | 按 `ponytail` 原则、iOS PWA 禁区、安全边界及版本/文档同步审查 diff | `inherit` | `Gemini Neon` | `High` | `Gemini Neon (High)` |

### 自定义方式

1. **永久调整默认配置**：直接修改上表中的「默认模型」「默认思考深度」及「最终传参 (`model`)」列。
2. **单次 `/swarm` 临时覆盖**：在调用 `/swarm` 时直接指定即可，优先级高于上表。示例：
   - `/swarm 用 architect + frontend，frontend 改用 Gemini Neon (High)`
   - `/swarm 全员用 Gemini Carbon (Medium) 做一轮快速重构与回归`
   - `/swarm 只启动 reviewer（Gemini Neon (XHigh)）和 qa（Gemini Helium (Low)）`

## Coordinator 启动与编排流程

1. **校验可用模型**：启动 swarm 后先调用 `swarm(action="models", all=true)`，确认上表或用户指定的 `model` 字符串在当前环境有效；若某模型名不可用，优先向用户说明或匹配同系列最接近的思考深度档位。
2. **按需最小化拉起**：遵循 `ponytail` 原则，只拉起当前任务真正需要的角色（通常 2–3 个即可，不必全员启动）。
3. **Worker Brief 必含上下文**（Swarm worker 不会自动挂载全局插件规则与 MCP）：
   - 明确该角色拥有的文件边界与「完成定义（Definition of Done）」；
   - 注明遵循 `ponytail`（默认 `full`）最小完整改动原则，多文件读取优先并行 `read_file`；
   - 注明项目硬红线：严禁 `Math.random()` 决定随机结果、`crypto.getRandomValues()` 仅限 `randomSigned.ts` 受控系统熵降级（ADR-010）、无签名「自选」仅限体彩手选与 3D 物理手动摇骰/转盘/掷筊、严禁泄露 `RANDOM_ORG_API_KEY`、修改 `/api/random` 须同步 `dev/proxy.mjs`、严禁在主交互路径引入 `React.lazy`（iOS PWA 卡死，见 ADR-006）。
4. **合并与收尾**：
   - 使用 `workspace: "share"` 的写入角色（`frontend` / `backend`）完工后，Coordinator 须先合入其改动、运行 `pnpm typecheck && pnpm test && pnpm build` 验证通过，再执行 `swarm(action="kill", ...)`（`kill` 会永久删除独立工作区）。
   - 收尾前按需同步 `package.json`、`CHANGELOG.md` 与 `.memory/active.md`。
