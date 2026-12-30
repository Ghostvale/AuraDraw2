# 星环秘阁（`/tarot/`）局部规范
- **路由与入口**：`/tarot/`（`tarot/index.html` → `src/islands/tarot/main.tsx`）。
- **视觉气质**：午夜丝绒穹顶 × 烫金古典衬线 × 烛光羊皮纸框，烘托 116 张公版古董牌面原图。
- **核心边界**：承载 1909 原始韦特塔罗（78 张，含正逆位）与 1799 雷诺曼卡（36 张，无逆位），按需 `fetch` `public/data/divination/*.json` 与 `/images/divination/**`（ADR-007），逆位用 2D `rotate(180deg)`。
- **自治铁律**：严禁 import 其他 `src/islands/*` 的样式或组件；仅依赖 `src/core/` 与 `src/data/{tarot,lenormand}DeckMeta.ts`，提供清晰返回 `/` 云海主页传送口。
