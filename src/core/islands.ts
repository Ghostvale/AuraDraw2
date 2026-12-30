// AuraDraw V3 浮空岛元数据注册表（单一真源：供主页地图、索引抽屉与各岛入口共享）

export type IslandId = 'random' | 'lottery' | 'games' | 'oracle' | 'tarot';

export interface IslandDef {
  id: IslandId;
  path: `/${IslandId}/`;
  name: string;
  enName: string;
  altitude: string;
  tagline: string;
  description: string;
  aesthetic: string;
  spriteUrl: string;
  accentDay: string;
  accentNight: string;
  /** 桌面端宽屏空岛相对坐标（百分比） */
  desktopPos: { x: number; y: number; size: number };
  /** 移动端竖屏 S 型风流坐标（百分比） */
  mobilePos: { x: number; y: number; size: number };
  /** 浮动动画相位（秒）与振幅 */
  floatDelaySec: number;
  floatDurationSec: number;
  status: 'building' | 'live';
}

export const ISLANDS: readonly IslandDef[] = [
  {
    id: 'random',
    path: '/random/',
    name: '熵源观象台',
    enName: 'Weather Observatory',
    altitude: '12,400m · 平流层顶',
    tagline: '闭区间大气真随机数与实时验签仪',
    description: '高空铜穹气象观测站，专注高精度区间采样、快捷预设与公开数字签名核验。',
    aesthetic: '航空精密仪表 × 铜穹观象台',
    spriteUrl: '/images/hub/island-random.webp',
    accentDay: '#0ea5e9',
    accentNight: '#38bdf8',
    desktopPos: { x: 13, y: 30, size: 15 },
    mobilePos: { x: 50, y: 11, size: 36 },
    floatDelaySec: 0,
    floatDurationSec: 6.4,
    status: 'building',
  },
  {
    id: 'tarot',
    path: '/tarot/',
    name: '星环秘阁',
    enName: 'Star-Ring Pavilion',
    altitude: '10,800m · 极光云缘',
    tagline: '1909 原始韦特塔罗与 1799 雷诺曼牌室',
    description: '悬于午夜丝绒穹顶之下的古牌室，收录 116 张公版高清历史原图与多套经典牌阵。',
    aesthetic: '午夜丝绒 × 烫金古典衬线',
    spriteUrl: '/images/hub/island-tarot.webp',
    accentDay: '#6366f1',
    accentNight: '#a5b4fc',
    desktopPos: { x: 87, y: 30, size: 15 },
    mobilePos: { x: 70, y: 30, size: 35 },
    floatDelaySec: -2.1,
    floatDurationSec: 7.2,
    status: 'building',
  },
  {
    id: 'games',
    path: '/games/',
    name: '桌游游乐岛',
    enName: 'Tabletop Arcade Isle',
    altitude: '6,500m · 暖阳积云层',
    tagline: '3D 物理骰盅、浮雕硬币、转盘、抽卡与手指决胜',
    description: '充满碰撞声响的云中游乐场，融合大气随机裁定与陀螺仪体感 3D 物理交互。',
    aesthetic: '毛毡桌游 × 暖木街机手感',
    spriteUrl: '/images/hub/island-games.webp',
    accentDay: '#f59e0b',
    accentNight: '#fbbf24',
    desktopPos: { x: 50, y: 35, size: 17 },
    mobilePos: { x: 68, y: 69, size: 36 },
    floatDelaySec: -1.1,
    floatDurationSec: 6.8,
    status: 'building',
  },
  {
    id: 'oracle',
    path: '/oracle/',
    name: '问签云寺',
    enName: 'Cloud Temple Peak',
    altitude: '8,200m · 松雾山巅',
    tagline: '7 大传统灵签（904 签）与 3D 拟物掷筊',
    description: '云雾缭绕的朱檐山巅古寺，摇竹筒问灵签、掷朱砂圣杯，一签一典故。',
    aesthetic: '宣纸朱印 × 漆器古寺',
    spriteUrl: '/images/hub/island-oracle.webp',
    accentDay: '#dc2626',
    accentNight: '#f87171',
    desktopPos: { x: 69, y: 62, size: 16 },
    mobilePos: { x: 30, y: 50, size: 35 },
    floatDelaySec: -3.4,
    floatDurationSec: 7.6,
    status: 'building',
  },
  {
    id: 'lottery',
    path: '/lottery/',
    name: '飞艇票站',
    enName: 'Airship Ticket Pier',
    altitude: '4,200m · 港湾低云层',
    tagline: '大乐透 / 七星彩大气机选、自选与热敏出票',
    description: '挂着红白条纹雨棚的云端浮港票亭，支持真随机摇球、手工自选与高清纸质纪念票导出。',
    aesthetic: '复古票据亭 × 热敏棉纸质感',
    spriteUrl: '/images/hub/island-lottery.webp',
    accentDay: '#e11d48',
    accentNight: '#fb7185',
    desktopPos: { x: 31, y: 62, size: 16 },
    mobilePos: { x: 32, y: 88, size: 35 },
    floatDelaySec: -4.2,
    floatDurationSec: 6.9,
    status: 'building',
  },
] as const;

export const ISLANDS_BY_ID: Record<IslandId, IslandDef> = Object.fromEntries(
  ISLANDS.map((island) => [island.id, island])
) as Record<IslandId, IslandDef>;

/** 旧 v2 Hash 路由（#/random 等）到 V3 子路径的兼容映射 */
export const LEGACY_HASH_ROUTES: Readonly<Record<string, string>> = {
  '#/random': '/random/',
  '#/lottery': '/lottery/',
  '#/games': '/games/',
  '#/divination': '/oracle/',
  '#/divination/lots': '/oracle/',
  '#/divination/jiaobei': '/oracle/',
  '#/divination/tarot': '/tarot/',
  '#/divination/lenormand': '/tarot/',
};
