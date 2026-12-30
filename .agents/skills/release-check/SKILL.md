---
name: release-check
description: >-
  AuraDraw pre-commit and release verification checklist: true-random & iOS PWA
  compliance scans, child-node isolation, oracle/divination asset validation,
  typecheck/test/build, and SemVer + CHANGELOG + .memory synchronization (relaxed
  on v3-wip during scratch rebuild). Load before committing runtime/user-facing changes.
---

# AuraDraw 提交与发版门禁清单

在完成运行时或面向用户的改动准备提交或发布前，按以下阶段核查：

## 1. 硬红线合规扫描（全分支强制）
- 确认业务代码中没有 `Math.random()`；确认 `crypto.getRandomValues()` 仅存在于共享随机内核的受控系统熵降级路径且绝不伪造签名（ADR-010）。
- 确认没有在交互路径引入会触发 iOS 独立 `WKWebView` 挂起的动态 `import()` 懒加载（ADR-006）。
- 确认 `public/_headers` 对 `/` 及全部子路由 HTML 入口保持 `no-store`，并保留 `public/404.html`（ADR-003）。
- 确认未泄露 `RANDOM_ORG_API_KEY` 明文、未手动改动 `dist/`。
- 若改动了 `functions/api/random.js` 或前端随机协议，确认已同步核对 `dev/proxy.mjs`（ADR-001）。
- **V3 子节点自治核查**：确认各子路由节点之间无跨节点样式/UI 组件 import（ADR-011），非主页文案未冗长复述大气随机数原理（ADR-010）。

## 2. 资产校验 + 构建与测试
运行当前工程已启用的数据校验、类型检查、单测与构建命令（如保留的灵签与牌库脚本）：

```bash
node scripts/validate-oracles.mjs && node scripts/validate-divination-cards.mjs
```

再执行当前分支的 `typecheck` / `test` / `build` 命令，确保零错误通过。

## 3. 版本号与文档同步
- **在 `v3-wip` 建设分支期间**：
  - **免除**每次提交都递增 `package.json` 版本号与写 `CHANGELOG.md`，避免前期高频探索被发版仪式拖慢；
  - 须更新 `.memory/active.md` 记录阶段状态，关键架构或技术选型决策追加 ADR 到 `.memory/decisions.md`。
- **正式合入 `main` 或发布 `v3.0.0` 及后续版本时（恢复严格 SemVer）**：
  - 纯 `docs` / `chore` / `.agents/` / `.memory/` 调整无需升版；用户可见或运行时变更必须递增 `package.json#version`；
  - 同步更新 `CHANGELOG.md`（顶部按 `## [x.x.x] - YYYY-MM-DD` 分类 `新增` / `优化` / `修复`）、`README.md`、`.memory/active.md` 及相关 ADR。
