// Golden Hour Angler: every tunable number for the game lives here.
// Nothing in this file draws or updates; it only describes the world.
export const VIEW = { width: 1280, height: 720 };
export const WATER_TOP = 312; // y where the water starts
export const DOCK_X = 296; // where the angler stands on the dock
export const DOCK_Y = 336;

// One game day runs 06:00 -> 20:00. A real second is this many game minutes.
export const MINUTES_PER_SECOND = 2;
export const DAY_START_MINUTES = 6 * 60;
export const DAY_END_MINUTES = 20 * 60;

// Cast zones, by distance in metres from the dock.
export const ZONES = [
  { id: 'shallows', name: '浅滩', min: 0, max: 18 },
  { id: 'mid', name: '中层', min: 18, max: 40 },
  { id: 'deep', name: '深水', min: 40, max: 99 },
];

// Fish species. weightKg is [min, max]; value is the coin range at max weight.
// times: which parts of the day the species will bite. fight: how hard it pulls.
export const SPECIES = [
  {
    id: 'bluegill', name: '蓝鳃太阳鱼', en: 'Bluegill',
    rarity: 1, rarityName: '常见', stars: 1,
    weightKg: [0.1, 0.4], value: [3, 8],
    zones: ['shallows', 'mid'], times: ['dawn', 'day', 'dusk'],
    fight: 0.5, color: '#e8a13a', belly: '#f6d98a', pattern: 'gill',
    body: 0.62, tail: 'round',
  },
  {
    id: 'perch', name: '黄鲈', en: 'Yellow Perch',
    rarity: 1, rarityName: '常见', stars: 1,
    weightKg: [0.2, 0.7], value: [5, 12],
    zones: ['mid', 'shallows'], times: ['day', 'dusk'],
    fight: 0.6, color: '#d8b93a', belly: '#f2e3a0', pattern: 'bars',
    body: 0.55, tail: 'fork',
  },
  {
    id: 'carp', name: '鲤鱼', en: 'Common Carp',
    rarity: 2, rarityName: '少见', stars: 2,
    weightKg: [0.8, 3.5], value: [12, 35],
    zones: ['mid', 'deep'], times: ['dawn', 'day', 'dusk'],
    fight: 1.0, color: '#c98a3a', belly: '#ecd9a8', pattern: 'scales',
    body: 0.5, tail: 'fork',
  },
  {
    id: 'catfish', name: '鲶鱼', en: 'Channel Catfish',
    rarity: 2, rarityName: '少见', stars: 2,
    weightKg: [1.5, 6.0], value: [20, 50],
    zones: ['deep', 'mid'], times: ['dusk', 'night'],
    fight: 1.3, color: '#5a6a72', belly: '#c9d4d6', pattern: 'whiskers',
    body: 0.42, tail: 'fork',
  },
  {
    id: 'koi', name: '金锦鲤', en: 'Golden Koi',
    rarity: 3, rarityName: '稀有', stars: 3,
    weightKg: [0.5, 1.8], value: [60, 150],
    zones: ['deep'], times: ['dawn', 'dusk'],
    fight: 1.1, color: '#f2b01e', belly: '#fff3c4', pattern: 'patches',
    body: 0.58, tail: 'fancy',
  },
  {
    id: 'pike', name: '午夜梭子鱼', en: 'Midnight Pike',
    rarity: 4, rarityName: '传说', stars: 4,
    weightKg: [2.0, 9.0], value: [120, 300],
    zones: ['deep'], times: ['night'],
    fight: 1.8, color: '#2e4a3a', belly: '#b8c9a8', pattern: 'spots',
    body: 0.34, tail: 'fork',
  },
];

// Gear sold in the shop. Each row: one buyable item, its price and what it changes.
export const GEAR = [
  { id: 'rod-bamboo', kind: 'rod', name: '竹竿', price: 0, desc: '轻便的老竹竿，抛投 40 米', range: 40, strength: 1.0 },
  { id: 'rod-glass', kind: 'rod', name: '玻璃钢竿', price: 120, desc: '抛投 55 米，线更结实', range: 55, strength: 1.15 },
  { id: 'rod-carbon', kind: 'rod', name: '碳素竿', price: 350, desc: '抛投 70 米，线极结实', range: 70, strength: 1.3 },
  { id: 'reel-hand', kind: 'reel', name: '手线轮', price: 0, desc: '收线速度一般', reel: 1.0 },
  { id: 'reel-spin', kind: 'reel', name: '纺车轮', price: 150, desc: '收线快 40%，张力上升更慢', reel: 1.4 },
  { id: 'line-nylon', kind: 'line', name: '尼龙线', price: 0, desc: '普通钓线', snap: 92 },
  { id: 'line-braid', kind: 'line', name: '编织线', price: 200, desc: '断线阈值提高到 97', snap: 97 },
  { id: 'bait-bread', kind: 'bait', name: '面包虫', price: 0, desc: '普通饵，什么鱼都吃', bite: 1.0, rare: 1.0 },
  { id: 'bait-worm', kind: 'bait', name: '蚯蚓', price: 40, desc: '咬钩更快', bite: 1.5, rare: 1.0 },
  { id: 'bait-spinner', kind: 'bait', name: '亮片拟饵', price: 90, desc: '稀有鱼更爱咬', bite: 1.0, rare: 2.2 },
];

// How the sky and water look in each part of the day.
export const PHASES = {
  dawn: {
    label: '清晨', skyTop: '#f7b267', skyMid: '#f4845f', skyLow: '#e76f88',
    sun: '#ffd98a', sunY: 150, waterTop: '#c96f6a', waterDeep: '#4a3a5e',
    hills: '#5a3a55', mist: 0.5,
  },
  day: {
    label: '白天', skyTop: '#3f8fd2', skyMid: '#7ec0e8', skyLow: '#cfeef7',
    sun: '#fff3b0', sunY: 90, waterTop: '#4a90c2', waterDeep: '#1e4f78',
    hills: '#3a6a4a', mist: 0.0,
  },
  dusk: {
    label: '黄昏', skyTop: '#7a4a8a', skyMid: '#e2703a', skyLow: '#f7b267',
    sun: '#ff9a3c', sunY: 210, waterTop: '#c96a3a', waterDeep: '#3a2a55',
    hills: '#4a2a4a', mist: 0.35,
  },
  night: {
    label: '夜晚', skyTop: '#0a1230', skyMid: '#16224a', skyLow: '#2a3a66',
    sun: '#e8ecff', sunY: 110, waterTop: '#2a3a66', waterDeep: '#0c142e',
    hills: '#141a30', mist: 0.15,
  },
};

/** Which phase a clock time (minutes after midnight) falls in. */
export function phaseAt(minutes) {
  if (minutes < 7 * 60) return 'dawn';
  if (minutes < 17 * 60) return 'day';
  if (minutes < 19 * 60) return 'dusk';
  return 'night';
}

/** "17:20" from minutes after midnight. */
export function clockText(minutes) {
  const h = Math.floor(minutes / 60);
  const m = Math.floor(minutes % 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export const BITE_WINDOW = 1.15; // seconds to strike after the bobber dips
export const TENSION_GREEN_LOW = 20;
export const TENSION_GREEN_HIGH = 80;
export const TENSION_ESCAPE_LOW = 8;
export const CAST_CHARGE_SECONDS = 1.2;
