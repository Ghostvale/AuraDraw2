export type SkinId = 'tactile' | 'brutal' | 'editorial';
export type ColorMode = 'light' | 'dark';

export interface SkinDefinition {
  id: SkinId;
  name: string;
  englishName: string;
  tagline: string;
  swatches: [string, string, string];
  themeColors: {
    light: string;
    dark: string;
  };
}

/**
 * 视觉风格注册表。
 * 后续若新增第 4 套主题风格，只需在此数组追加一项并在 skins.css 补充对应 data-skin 变量表。
 */
export const SKIN_LIST: readonly SkinDefinition[] = [
  {
    id: 'tactile',
    name: '精密拟物',
    englishName: 'Tactile Hardware',
    tagline: '哑光金属机壳 · 内凹球槽 · 机械微动按键',
    swatches: ['#e5e9ef', '#f0521a', '#2563eb'],
    themeColors: {
      light: '#e5e9ef',
      dark: '#14171b',
    },
  },
  {
    id: 'brutal',
    name: '新粗野街机',
    englishName: 'Neo-Brutalism',
    tagline: '高饱和糖果撞色 · 粗描边 · 硬朗偏移阴影',
    swatches: ['#fff6e5', '#a3e635', '#fb7185'],
    themeColors: {
      light: '#fff6e5',
      dark: '#151221',
    },
  },
  {
    id: 'editorial',
    name: '纸本票据',
    englishName: 'Editorial Craft',
    tagline: '温润棉纸底纹 · 细线秩序网格 · 朱砂红印章',
    swatches: ['#f5f1e8', '#c83e2b', '#1c1a17'],
    themeColors: {
      light: '#f5f1e8',
      dark: '#151412',
    },
  },
] as const;

export function isValidSkin(val: string | null): val is SkinId {
  return SKIN_LIST.some((s) => s.id === val);
}

export function getSkinDefinition(id: SkinId): SkinDefinition {
  return SKIN_LIST.find((s) => s.id === id) ?? SKIN_LIST[0];
}
