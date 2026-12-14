// 金色时刻 · 垂钓 — all tunable numbers in one place.
// Canvas is a fixed 1280x720 stage; the page scales it to the window.

export const VIEW = { W: 1280, H: 720 };
export const HORIZON_Y = 330; // where the water starts
export const DOCK = { x: 0, y: 300, w: 330, h: 30 }; // wooden dock, left side
export const ANGLER = { x: 268, y: 300 }; // feet position of the angler on the dock

// One game day runs 06:00 -> 20:00. 1 real second = 2 game minutes,
// so a full day lasts 7 real minutes.
export const DAY = {
  START_MIN: 6 * 60,
  END_MIN: 20 * 60,
  MIN_PER_SEC: 2,
};

// Cast spots, by how far the bobber lands from the rod tip (px).
// The spot decides which fish can bite and how deep the water is.
export const SPOTS = [
  { id: 'shallow', name: '浅滩', min: 300, max: 520, depth: 12 },
  { id: 'mid', name: '中层', min: 520, max: 700, depth: 28 },
  { id: 'deep', name: '深水', min: 700, max: 980, depth: 55 },
];

// Casting: hold to charge, release to cast. Power 0..1 maps to distance.
export const CAST = {
  CHARGE_SECONDS: 1.2, // hold this long for full power
  MIN_DIST: 300,
  MAX_DIST: 980,
};

// The bite window: the player has this long after the bobber sinks to hook.
export const BITE_WINDOW_SECONDS = 1.15;

// Fight model. Tension 0..100; the green zone is safe.
// Reeling raises tension and pulls the fish closer; slack lets it run.
export const FIGHT = {
  GREEN_LOW: 30,
  GREEN_HIGH: 70,
  SNAP_TENSION: 90, // at or above this, the line is about to break
  SNAP_HOLD_SECONDS: 0.45, // sustained time at/above snap tension before it breaks
  SLACK_TENSION: 6, // at or below this, the hook is about to slip
  SLACK_HOLD_SECONDS: 1.2,
  BASE_REEL_SPEED: 150, // px/s of line recovered while reeling (before gear)
  FISH_PULL: 55, // px/s the fish gains while the line is slack
  STAMINA_DRAIN: 0.55, // per second while reeling inside the green zone
};

// Fish species. weight/value are ranges; value also scales with weight.
// `hours` lists the game hours (0-23) when the species is active.
export const FISH = [
  {
    id: 'bluegill', name: '蓝鳃太阳鱼', rarity: '常见', stars: 1,
    color: '#e8a13c', belly: '#f7d774', pattern: 'gill',
    weight: [0.1, 0.4], value: [3, 8],
    spots: ['shallow', 'mid'], hours: [8, 9, 10, 11, 12, 13, 14, 15],
    fight: 0.6, weightRarity: 1.0,
  },
  {
    id: 'perch', name: '黄鲈', rarity: '常见', stars: 1,
    color: '#d8c23a', belly: '#f2e58a', pattern: 'bars',
    weight: [0.2, 0.7], value: [5, 12],
    spots: ['mid'], hours: [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18],
    fight: 0.7, weightRarity: 1.0,
  },
  {
    id: 'carp', name: '鲤鱼', rarity: '少见', stars: 2,
    color: '#c98f4e', belly: '#ecd3a0', pattern: 'scales',
    weight: [0.8, 3.5], value: [12, 35],
    spots: ['mid', 'deep'], hours: [6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19],
    fight: 1.0, weightRarity: 1.0,
  },
  {
    id: 'catfish', name: '鲶鱼', rarity: '少见', stars: 2,
    color: '#7a6a72', belly: '#cfc3c8', pattern: 'whiskers',
    weight: [1.5, 6.0], value: [20, 50],
    spots: ['deep'], hours: [16, 17, 18, 19],
    fight: 1.3, weightRarity: 1.0,
  },
  {
    id: 'koi', name: '金锦鲤', rarity: '稀有', stars: 3,
    color: '#f2b01e', belly: '#ffe9a8', pattern: 'spots',
    weight: [0.5, 1.8], value: [60, 150],
    spots: ['deep'], hours: [6, 7, 16, 17, 18],
    fight: 1.5, weightRarity: 1.6,
  },
  {
    id: 'pike', name: '午夜梭子鱼', rarity: '传说', stars: 4,
    color: '#3f5a78', belly: '#b9c8d8', pattern: 'pike',
    weight: [2.0, 9.0], value: [120, 300],
    spots: ['deep'], hours: [19],
    fight: 2.0, weightRarity: 2.0,
  },
];

// Shop: 10 items in 4 groups. Buying equips the item for its group.
export const SHOP = [
  { id: 'rod-fiberglass', group: 'rod', name: '玻璃钢竿', price: 120, desc: '抛得更远，线更结实', effect: { cast: 1.25, snap: 4 } },
  { id: 'rod-carbon', group: 'rod', name: '碳素竿', price: 350, desc: '抛得更远，线更结实', effect: { cast: 1.5, snap: 8 } },
  { id: 'rod-titanium', group: 'rod', name: '钛金竿', price: 600, desc: '抛得最远，几乎不断线', effect: { cast: 1.8, snap: 15 } },
  { id: 'reel-spinning', group: 'reel', name: '纺车轮', price: 150, desc: '收线快 40%', effect: { reel: 1.4 } },
  { id: 'reel-casting', group: 'reel', name: '远投轮', price: 300, desc: '收线快 80%', effect: { reel: 1.8 } },
  { id: 'line-braid', group: 'line', name: '编织线', price: 200, desc: '断线阈值提高到 97', effect: { snap: 97 } },
  { id: 'line-dyneema', group: 'line', name: '大力马线', price: 450, desc: '断线阈值提高到 99', effect: { snap: 99 } },
  { id: 'bait-worm', group: 'bait', name: '蚯蚓', price: 40, desc: '咬钩更快', effect: { bite: 0.65 } },
  { id: 'bait-spinner', group: 'bait', name: '亮片拟饵', price: 90, desc: '稀有鱼更爱咬', effect: { rare: 2.0, bite: 0.85 } },
  { id: 'bait-shrimp', group: 'bait', name: '活虾饵', price: 160, desc: '传说鱼更爱咬', effect: { rare: 1.5, legend: 3.0, bite: 0.8 } },
];

// The starting gear (free, always owned).
export const START_GEAR = {
  rod: { name: '竹竿', effect: { cast: 1.0, snap: 0 } },
  reel: { name: '手线轮', effect: { reel: 1.0 } },
  line: { name: '尼龙线', effect: { snap: 90 } },
  bait: { name: '面包虫', effect: { bite: 1.0, rare: 1.0, legend: 1.0 } },
};

// Four palettes for the day. Each entry: sky, sun, hills, water, and HUD label.
export const PALETTES = {
  dawn: {
    label: '清晨', skyTop: '#5a4a8a', skyBottom: '#f2a56b',
    sun: '#ffd9a0', sunX: 0.72, sunY: 0.30,
    hills: '#4a3560', waterTop: '#c97e56', waterBottom: '#3a2a55',
    glow: 'rgba(255, 190, 120, 0.35)',
  },
  day: {
    label: '白天', skyTop: '#7db8e8', skyBottom: '#d8ecf7',
    sun: '#fff3b0', sunX: 0.78, sunY: 0.18,
    hills: '#5a7a5a', waterTop: '#4a90b8', waterBottom: '#1e4a6e',
    glow: 'rgba(255, 244, 170, 0.25)',
  },
  dusk: {
    label: '黄昏', skyTop: '#3a2a55', skyBottom: '#e86a3c',
    sun: '#ff9a3c', sunX: 0.74, sunY: 0.30,
    hills: '#2e2148', waterTop: '#c65a30', waterBottom: '#2e1f4a',
    glow: 'rgba(255, 150, 60, 0.4)',
  },
  night: {
    label: '夜里', skyTop: '#0d0d2a', skyBottom: '#2a1a4a',
    sun: '#e8e8f0', sunX: 0.74, sunY: 0.22,
    hills: '#17102e', waterTop: '#2a2350', waterBottom: '#100c26',
    glow: 'rgba(200, 200, 255, 0.15)',
  },
};

// Which palette applies at a given game hour.
export function paletteForHour(hour) {
  if (hour < 8) return 'dawn';
  if (hour < 16) return 'day';
  if (hour < 19) return 'dusk';
  return 'night';
}

// How long to wait for a bite (seconds), before bait modifiers.
export const BITE_WAIT = { MIN: 3.0, MAX: 8.0 };
