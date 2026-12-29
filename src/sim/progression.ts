// Progressão de 300 níveis em 10 Eras visuais — cenário, formato das peças e dificuldade justa

export type ShapeStyle =
  | 'sphere'
  | 'hex'
  | 'octagon'
  | 'star'
  | 'cyber'
  | 'plasma'
  | 'rune'
  | 'vortex'
  | 'crown'
  | 'divine';

export type BgPattern =
  | 'orbits'
  | 'grid'
  | 'rings'
  | 'waves'
  | 'hexmesh'
  | 'beams'
  | 'pillars'
  | 'spiral'
  | 'flares'
  | 'prism';

export interface EraDefinition {
  eraIndex: number;
  name: string;
  shape: ShapeStyle;
  bgPattern: BgPattern;
  bgTop: string;
  bgBottom: string;
  nebulaA: string;
  nebulaB: string;
  accent: string;
}

export const ERAS: readonly EraDefinition[] = [
  { eraIndex: 0, name: 'Nebulosa Azul', shape: 'sphere', bgPattern: 'orbits', bgTop: '#0b1535', bgBottom: '#060a17', nebulaA: 'rgba(56,189,248,0.24)', nebulaB: 'rgba(99,102,241,0.18)', accent: '#38bdf8' },
  { eraIndex: 1, name: 'Cinturão Cristal', shape: 'hex', bgPattern: 'hexmesh', bgTop: '#072738', bgBottom: '#04121c', nebulaA: 'rgba(34,211,238,0.26)', nebulaB: 'rgba(14,165,233,0.2)', accent: '#22d3ee' },
  { eraIndex: 2, name: 'Aurora Violeta', shape: 'octagon', bgPattern: 'waves', bgTop: '#241042', bgBottom: '#0d061c', nebulaA: 'rgba(217,70,239,0.26)', nebulaB: 'rgba(139,92,246,0.22)', accent: '#e879f9' },
  { eraIndex: 3, name: 'Forja Estelar', shape: 'star', bgPattern: 'beams', bgTop: '#361326', bgBottom: '#140610', nebulaA: 'rgba(244,63,94,0.26)', nebulaB: 'rgba(236,72,153,0.22)', accent: '#fb7185' },
  { eraIndex: 4, name: 'Ciber Órbita', shape: 'cyber', bgPattern: 'grid', bgTop: '#0b2230', bgBottom: '#050d14', nebulaA: 'rgba(16,185,129,0.25)', nebulaB: 'rgba(56,189,248,0.22)', accent: '#34d399' },
  { eraIndex: 5, name: 'Tempestade Solar', shape: 'plasma', bgPattern: 'flares', bgTop: '#3d150c', bgBottom: '#170705', nebulaA: 'rgba(249,115,22,0.3)', nebulaB: 'rgba(239,68,68,0.24)', accent: '#fb923c' },
  { eraIndex: 6, name: 'Templo Rúnico', shape: 'rune', bgPattern: 'pillars', bgTop: '#2b1b42', bgBottom: '#10091c', nebulaA: 'rgba(168,85,247,0.28)', nebulaB: 'rgba(250,204,21,0.18)', accent: '#c084fc' },
  { eraIndex: 7, name: 'Vórtice Quântico', shape: 'vortex', bgPattern: 'spiral', bgTop: '#072d2b', bgBottom: '#031214', nebulaA: 'rgba(45,212,191,0.28)', nebulaB: 'rgba(34,211,238,0.22)', accent: '#2dd4bf' },
  { eraIndex: 8, name: 'Supernova Real', shape: 'crown', bgPattern: 'rings', bgTop: '#382507', bgBottom: '#140d03', nebulaA: 'rgba(250,204,21,0.32)', nebulaB: 'rgba(245,158,11,0.24)', accent: '#facc15' },
  { eraIndex: 9, name: 'Singularidade', shape: 'divine', bgPattern: 'prism', bgTop: '#1c1038', bgBottom: '#060914', nebulaA: 'rgba(244,114,182,0.28)', nebulaB: 'rgba(56,189,248,0.28)', accent: '#fde047' },
];

export const MAX_LEVEL = 300;

export interface LevelConfig {
  level: number;
  era: EraDefinition;
  targetScore: number;
  rewardGems: number;
  /** Gravidade sobe suavemente de 1.0x (Nv 1) até 1.38x (Nv 300) — mais ágil sem ficar impossível */
  gravityScale: number;
  /** Elasticidade sobe suavemente de 0.26 até 0.42 para exigir mais precisão */
  restitution: number;
  /** Tier máximo solto aumenta de 4 (Nv 1) até 5 (Nv 60+) */
  maxSpawnTier: number;
  /** Tempo de tolerância na linha de perigo reduz suavemente de 2.2s até 1.55s */
  overflowGraceSec: number;
}

export function getLevelConfig(rawLevel: number): LevelConfig {
  const level = Math.max(1, Math.min(MAX_LEVEL, Math.floor(rawLevel)));
  const eraIndex = Math.min(ERAS.length - 1, Math.floor((level - 1) / 30));
  const era = ERAS[eraIndex]!;
  const progress = (level - 1) / (MAX_LEVEL - 1);

  // Meta de pontos cresce de forma suave e alcançável (260 no Nv 1, +90 por nível + leve curva)
  const targetScore = Math.round(260 + (level - 1) * 95 + Math.pow(level - 1, 1.35) * 4);
  const rewardGems = level % 10 === 0 ? 25 : level % 5 === 0 ? 15 : 8;

  return {
    level,
    era,
    targetScore,
    rewardGems,
    gravityScale: Math.round((1 + progress * 0.38) * 100) / 100,
    restitution: Math.round((0.26 + progress * 0.16) * 100) / 100,
    maxSpawnTier: level >= 60 ? 5 : 4,
    overflowGraceSec: Math.round((2.2 - progress * 0.65) * 100) / 100,
  };
}
