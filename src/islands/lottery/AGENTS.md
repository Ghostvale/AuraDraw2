# 飞艇票站（`/lottery/`）局部规范
- **路由与入口**：`/lottery/`（`lottery/index.html` → `src/islands/lottery/main.tsx`）。
- **视觉气质**：复古云端票据亭 × 暖棉热敏纸质感 × 红蓝号码球（轻复古印刷排版）。
- **核心边界**：承载大乐透与七星彩大气随机机选（ADR-002）、纯手动自选、热敏/大字出票与 Canvas 2D 高清 PNG 导出；区分大气随机/系统熵降级/自选三态。
- **自治铁律**：严禁 import 其他 `src/islands/*` 的样式或组件；仅依赖 `src/core/`，提供清晰返回 `/` 云海主页传送口。
