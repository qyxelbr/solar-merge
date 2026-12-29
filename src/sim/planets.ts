// 11 corpos celestes vibrantes + 5 níveis/galáxias com cores e efeitos próprios

export interface PlanetTier {
  tier: number;
  name: string;
  radius: number;
  points: number;
  coreColor: string;
  midColor: string;
  rimColor: string;
  glowColor: string;
  stripeColor?: string;
  hasRing?: boolean;
  isStar?: boolean;
}

export const PLANETS: readonly PlanetTier[] = [
  { tier: 0, name: 'Asteroide', radius: 16, points: 4, coreColor: '#a855f7', midColor: '#c084fc', rimColor: '#f3e8ff', glowColor: 'rgba(192,132,252,0.45)' },
  { tier: 1, name: 'Lua', radius: 22, points: 10, coreColor: '#0ea5e9', midColor: '#38bdf8', rimColor: '#e0f2fe', glowColor: 'rgba(56,189,248,0.5)' },
  { tier: 2, name: 'Mercúrio', radius: 28, points: 22, coreColor: '#6366f1', midColor: '#818cf8', rimColor: '#e0e7ff', glowColor: 'rgba(129,140,248,0.5)' },
  { tier: 3, name: 'Marte', radius: 35, points: 45, coreColor: '#f43f5e', midColor: '#fb7185', rimColor: '#ffe4e6', glowColor: 'rgba(251,113,133,0.55)', stripeColor: 'rgba(136,19,55,0.35)' },
  { tier: 4, name: 'Vênus', radius: 43, points: 90, coreColor: '#f97316', midColor: '#fb923c', rimColor: '#ffedd5', glowColor: 'rgba(251,146,60,0.55)', stripeColor: 'rgba(154,52,18,0.3)' },
  { tier: 5, name: 'Terra', radius: 52, points: 180, coreColor: '#06b6d4', midColor: '#22d3ee', rimColor: '#ecfeff', glowColor: 'rgba(34,211,238,0.6)', stripeColor: '#4ade80' },
  { tier: 6, name: 'Netuno', radius: 62, points: 340, coreColor: '#2563eb', midColor: '#60a5fa', rimColor: '#dbeafe', glowColor: 'rgba(96,165,250,0.6)', stripeColor: 'rgba(30,58,138,0.4)' },
  { tier: 7, name: 'Urano', radius: 73, points: 680, coreColor: '#14b8a6', midColor: '#2dd4bf', rimColor: '#ccfbf1', glowColor: 'rgba(45,212,191,0.62)', stripeColor: 'rgba(17,94,89,0.35)' },
  { tier: 8, name: 'Saturno', radius: 84, points: 1350, coreColor: '#eab308', midColor: '#facc15', rimColor: '#fef9c3', glowColor: 'rgba(250,204,21,0.65)', stripeColor: 'rgba(161,98,7,0.32)', hasRing: true },
  { tier: 9, name: 'Júpiter', radius: 96, points: 2700, coreColor: '#ea580c', midColor: '#fb923c', rimColor: '#ffedd5', glowColor: 'rgba(251,146,60,0.72)', stripeColor: 'rgba(124,45,18,0.4)' },
  { tier: 10, name: 'SOL', radius: 110, points: 6000, coreColor: '#f59e0b', midColor: '#fde047', rimColor: '#ffffff', glowColor: 'rgba(253,224,71,0.9)', isStar: true },
];

export interface CosmicLevel {
  level: number;
  name: string;
  minScore: number;
  bgTop: string;
  bgBottom: string;
  nebulaA: string;
  nebulaB: string;
  accent: string;
  starColor: string;
  rewardGems: number;
}

/** 5 escalas de níveis que transformam o cenário, cores, nebulosa e recompensam gemas */
export const COSMIC_LEVELS: readonly CosmicLevel[] = [
  {
    level: 1,
    name: 'NEBULOSA AZUL',
    minScore: 0,
    bgTop: '#0b1430',
    bgBottom: '#070b18',
    nebulaA: 'rgba(56, 189, 248, 0.22)',
    nebulaB: 'rgba(99, 102, 241, 0.18)',
    accent: '#38bdf8',
    starColor: '#bae6fd',
    rewardGems: 0,
  },
  {
    level: 2,
    name: 'AURORA VIOLETA',
    minScore: 350,
    bgTop: '#241042',
    bgBottom: '#0e071c',
    nebulaA: 'rgba(217, 70, 239, 0.26)',
    nebulaB: 'rgba(139, 92, 246, 0.24)',
    accent: '#e879f9',
    starColor: '#f5d0fe',
    rewardGems: 10,
  },
  {
    level: 3,
    name: 'TEMPESTADE SOLAR',
    minScore: 1100,
    bgTop: '#3b1219',
    bgBottom: '#17070b',
    nebulaA: 'rgba(249, 115, 22, 0.28)',
    nebulaB: 'rgba(244, 63, 94, 0.24)',
    accent: '#fb923c',
    starColor: '#fed7aa',
    rewardGems: 15,
  },
  {
    level: 4,
    name: 'SUPERNOVA DOURADA',
    minScore: 2600,
    bgTop: '#382608',
    bgBottom: '#140e04',
    nebulaA: 'rgba(250, 204, 21, 0.3)',
    nebulaB: 'rgba(245, 158, 11, 0.24)',
    accent: '#facc15',
    starColor: '#fef08a',
    rewardGems: 20,
  },
  {
    level: 5,
    name: 'SINGULARIDADE',
    minScore: 5200,
    bgTop: '#06302d',
    bgBottom: '#031214',
    nebulaA: 'rgba(45, 212, 191, 0.3)',
    nebulaB: 'rgba(56, 189, 248, 0.26)',
    accent: '#2dd4bf',
    starColor: '#99f6e4',
    rewardGems: 30,
  },
];

export function getLevelForScore(score: number): CosmicLevel {
  let current = COSMIC_LEVELS[0]!;
  for (const lvl of COSMIC_LEVELS) {
    if (score >= lvl.minScore) current = lvl;
  }
  return current;
}

export function getNextLevel(score: number): CosmicLevel | null {
  for (const lvl of COSMIC_LEVELS) {
    if (score < lvl.minScore) return lvl;
  }
  return null;
}

export const BOARD = {
  width: 400,
  height: 540,
  wallPad: 12,
  dangerLineY: 88,
  dropY: 42,
  gravity: 1420,
  damping: 0.992,
  restitution: 0.28,
  substeps: 4,
  overflowGraceSec: 2.2,
  maxSpawnTier: 4,
} as const;
