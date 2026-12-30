# 问签云寺（`/oracle/`）局部规范
- **路由与入口**：`/oracle/`（`oracle/index.html` → `src/islands/oracle/main.tsx`）。
- **视觉气质**：云端山巅古寺 × 宣纸纹理、朱砂印章、黑漆木案与竹签铜炉。
- **核心边界**：承载 7 大灵签（904 签按需 `fetch` `public/data/oracles/*.json`，ADR-007）与 3D 拟物掷筊；陀螺仪权限须在点击同步栈触发，严禁 `React.lazy`。
- **自治铁律**：严禁 import 其他 `src/islands/*` 的样式或组件；仅依赖 `src/core/` 与 `src/data/oracleSystems.ts`，提供清晰返回 `/` 云海主页传送口。
