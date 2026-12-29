---
name: release-check
description: >-
  AuraDraw2 pre-commit and release verification checklist: true-random & iOS PWA
  compliance scans, oracle/divination asset validation, typecheck/test/build, and
  SemVer + CHANGELOG + .memory synchronization. Load before committing or releasing
  runtime/user-facing changes.
---

# AuraDraw2 发版与提交前门禁清单

在完成面向用户或运行时的功能迭代、Bug 修复准备提交或发布前，按顺序执行以下核查：

## 1. 红线合规快速扫描
- 确认 `src/` 中没有使用 `Math.random()` 决定任何抽签、摇奖、游戏或占卜结果；确认 `crypto.getRandomValues()` 仅存在于 `src/utils/randomSigned.ts` 的受控系统熵降级路径（ADR-010）。
- 确认主交互路径没有新增 `React.lazy`（ADR-006，iOS 主屏 PWA 卡死）。
- 确认 `public/_headers` 保持 `/` 与 `/index.html` 的 `no-store` 防白屏策略（ADR-003）。
- 确认未泄露 `RANDOM_ORG_API_KEY` 明文、未手动改动 `dist/`。
- 若改动了 `functions/api/random.js` 或 `src/utils/randomSigned.ts`，确认已同步核对 `dev/proxy.mjs`。

## 2. 资产校验 + 类型 + 单测 + 生产构建
执行全量验证并确保零错误通过：

```bash
node scripts/validate-oracles.mjs && node scripts/validate-divination-cards.mjs && pnpm typecheck && pnpm test && pnpm build
```

## 3. 版本号与文档同步（SemVer）
- **纯 `docs` / `chore` / `.agents/` / `.memory/` 调整**：**无需**递增版本号。
- **用户可见或运行时变更**：必须递增 `package.json` 的 `version`（`MAJOR.MINOR.PATCH`）：
  - `MAJOR`：不兼容架构、路由协议或交互大改版；
  - `MINOR`：向下兼容的新功能、新玩法或新视觉风格；
  - `PATCH`：向下兼容的 Bug 修复、样式微调、性能优化或配置修正。
- 每次升版须同步：
  1. 在 `CHANGELOG.md` 顶部按 `## [x.x.x] - YYYY-MM-DD` 追加条目（分类用 `新增` / `优化` / `修复`）；
  2. 新增核心功能或变更用户使用方式时同步更新 `README.md`；
  3. 更新 `.memory/active.md`（保持精简，仅保留当前状态、最近 1–2 个版本摘要与下一步）；
  4. 若涉及架构取舍、API 协议或浏览器踩坑，按模板追加 ADR 到 `.memory/decisions.md`。
