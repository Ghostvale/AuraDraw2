---
name: auradraw-swarm
description: >-
  AuraDraw project-level swarm role roster with customizable models and thinking depth.
  ONLY load and use this skill when the user explicitly invokes /swarm or explicitly asks
  to launch a multi-agent swarm. NEVER activate or call the swarm tool on normal tasks.
---

# AuraDraw 项目级 Swarm 角色配置（V3）

> **触发守卫（严格遵守）**：本技能**仅**在用户显式输入 `/swarm` 或明确要求使用 swarm 多智能体协作时触发。日常开发、单模块修改或普通研究严禁自动加载或调用 `swarm` 工具。

## 角色与模型/思考深度配置表（可直接编辑自定义）

默认采用「角色 → 模型 + 思考深度」映射，格式为 `<模型名> (<思考深度>)`，思考深度可选 `Low` / `Medium` / `High` / `XHigh`（留空或 `inherit` 则继承 Coordinator 当前模型）：

| 角色名 (`name`) | 职责与代码边界 | Workspace | 默认模型 | 默认思考深度 | 最终传参 (`model`) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `architect` | 需求拆解、核对 `.memory/decisions.md`、设计子路由边界与无头共享接口 | `inherit` | `Gemini Neon` | `High` | `Gemini Neon (High)` |
| `node-builder` | 独立子路由节点或主页门户开发（支持按节点分片 `node-builder-1..k` 并行，互不越界） | `share` | `Gemini Helium` | `High` | `Gemini Helium (High)` |
| `backend` | `functions/api/random.js`、`dev/proxy.mjs` 与无头随机/签名核心模块 | `share` | `Gemini Helium` | `High` | `Gemini Helium (High)` |
| `qa` | 资产校验脚本、类型/单测/构建、真随机与跨节点隔离合规扫描 | `inherit` | `Gemini Helium` | `High` | `Gemini Helium (High)` |
| `reviewer` | 按 `ponytail` 原则、iOS PWA 禁区、安全边界与子节点自治审查 diff | `inherit` | `Gemini Neon` | `High` | `Gemini Neon (High)` |

### 自定义方式

1. **永久调整默认配置**：直接修改上表中的默认模型、思考深度及最终传参列。
2. **单次 `/swarm` 临时覆盖**：在调用 `/swarm` 时直接指定，优先级高于上表。示例：
   - `/swarm 用 architect + 两个 node-builder 并行开发不同子世界，node-builder 改用 Gemini Neon (High)`
   - `/swarm 只启动 reviewer（Gemini Neon (XHigh)）和 qa（Gemini Helium (Low)）`

## Coordinator 启动与编排流程

1. **校验可用模型**：启动后先调用 `swarm(action="models", all=true)`，确认目标 `model` 在当前环境有效；不可用时向用户说明或匹配同系列最接近档位。
2. **按需最小化拉起**：遵循 `ponytail` 原则，只拉起当前任务真正需要的角色（通常 2–3 个即可）。
3. **Worker Brief 必含上下文**（Swarm worker 不自动挂载全局插件规则与 MCP）：
   - 明确该角色拥有的目录/子节点边界与「完成定义（Definition of Done）」；
   - 注明遵循 `ponytail`（默认 `full`）最小完整改动原则，多文件读取优先并行 `read_file`；
   - 注明项目硬红线：业务代码 100% 禁用 `Math.random()`、`crypto.getRandomValues()` 仅限无头内核受控系统熵降级（ADR-010）、严禁泄露 `RANDOM_ORG_API_KEY`、改 `/api/random` 须同步 `dev/proxy.mjs`、规避 iOS PWA 交互态动态 `import()` 卡死（ADR-006）、**严禁跨子节点 import 样式或 UI 组件**（ADR-011）。
4. **合并与收尾**：
   - 使用 `workspace: "share"` 的写入角色完工后，Coordinator 须先合入改动、跑完校验与构建，再执行 `swarm(action="kill", ...)`（`kill` 会永久删除独立工作区）。
   - 收尾前按需更新 `.memory/active.md`（及正式发版时的 `package.json` / `CHANGELOG.md`）。
