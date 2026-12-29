// Definição dos 11 corpos celestes de SOLAR MERGE (do Asteroide ao SOL)

export interface PlanetTier {
  tier: number;
  name: string;
  radius: number;
  points: number;
  coreColor: string;
  rimColor: string;
  glowColor: string;
  hasRing?: boolean;
}

export const PLANETS: readonly PlanetTier[] = [
  { tier: 0, name: 'Asteroide', radius: 16, points: 2, coreColor: '#94a3b8', rimColor: '#cbd5e1', glowColor: 'rgba(148,163,184,0.35)' },
  { tier: 1, name: 'Lua', radius: 22, points: 6, coreColor: '#38bdf8', rimColor: '#bae6fd', glowColor: 'rgba(56,189,248,0.4)' },
  { tier: 2, name: 'Mercúrio', radius: 28, points: 14, coreColor: '#818cf8', rimColor: '#c7d2fe', glowColor: 'rgba(129,140,248,0.42)' },
  { tier: 3, name: 'Marte', radius: 35, points: 28, coreColor: '#fb7185', rimColor: '#fecdd3', glowColor: 'rgba(251,113,133,0.45)' },
  { tier: 4, name: 'Vênus', radius: 43, points: 55, coreColor: '#fb923c', rimColor: '#fed7aa', glowColor: 'rgba(251,146,60,0.45)' },
  { tier: 5, name: 'Terra', radius: 52, points: 110, coreColor: '#22d3ee', rimColor: '#4ade80', glowColor: 'rgba(34,211,238,0.5)' },
  { tier: 6, name: 'Netuno', radius: 62, points: 210, coreColor: '#3b82f6', rimColor: '#93c5fd', glowColor: 'rgba(59,130,246,0.5)' },
  { tier: 7, name: 'Urano', radius: 73, points: 420, coreColor: '#2dd4bf', rimColor: '#99f6e4', glowColor: 'rgba(45,212,191,0.5)' },
  { tier: 8, name: 'Saturno', radius: 85, points: 850, coreColor: '#f59e0b', rimColor: '#fde68a', glowColor: 'rgba(245,158,11,0.55)', hasRing: true },
  { tier: 9, name: 'Júpiter', radius: 98, points: 1700, coreColor: '#f97316', rimColor: '#fdba74', glowColor: 'rgba(249,115,22,0.6)' },
  { tier: 10, name: 'SOL', radius: 114, points: 5000, coreColor: '#facc15', rimColor: '#fef9c3', glowColor: 'rgba(250,204,21,0.8)' },
];

export const BOARD = {
  width: 400,
  height: 580,
  wallPad: 12,
  dangerLineY: 96,
  dropY: 46,
  gravity: 1380,
  damping: 0.992,
  restitution: 0.24,
  substeps: 4,
  overflowGraceSec: 2.2,
  maxSpawnTier: 4, // Solta de Asteroide até Vênus
} as const;
