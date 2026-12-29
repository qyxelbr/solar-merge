// Catálogo compacto de 120 customizações (30 Skins + 30 Formatos + 30 Cenários + 30 Explosões)
// Mais de 810.000 combinações únicas, com compra por Gemas ou Pix direto!

import type { BgPattern, ShapeStyle } from '../sim/progression.ts';

export type CustomCategory = 'skin' | 'shape' | 'scene' | 'fx';

export interface CustomItem {
  id: string;
  category: CustomCategory;
  name: string;
  gemCost: number;
  pixOfferId: string;
  pixDisplay: string;
  primaryColor: string;
  secondaryColor: string;
  shapeStyle?: ShapeStyle;
  bgPattern?: BgPattern;
  fxMode?: 'ring' | 'double' | 'sparks' | 'starburst' | 'prism';
}

const SKIN_PRESETS: Array<[string, string, string, number]> = [
  ['Cósmico Padrão', '#38bdf8', '#bae6fd', 0],
  ['Neon Cyber', '#22d3ee', '#e879f9', 80],
  ['Magma Vivo', '#f97316', '#f43f5e', 80],
  ['Ouro Real', '#facc15', '#fef08a', 120],
  ['Cristal Prisma', '#c084fc', '#2dd4bf', 150],
  ['Esmeralda', '#10b981', '#a7f3d0', 90],
  ['Rubi Sangue', '#e11d48', '#fda4af', 95],
  ['Safira Profunda', '#2563eb', '#93c5fd', 95],
  ['Ametista', '#9333ea', '#e9d5ff', 100],
  ['Solar Fogo', '#ea580c', '#fde047', 110],
  ['Gelo Ártico', '#06b6d4', '#ecfeff', 110],
  ['Plasma Rosa', '#ec4899', '#fbcfe8', 120],
  ['Obsidiana Neon', '#1e293b', '#38bdf8', 130],
  ['Turquesa Real', '#14b8a6', '#99f6e4', 130],
  ['Âmbar Antigo', '#d97706', '#fde68a', 140],
  ['Vórtice Índigo', '#4f46e5', '#a5b4fc', 140],
  ['Coral Tropical', '#fb7185', '#fed7aa', 150],
  ['Lima Elétrica', '#84cc16', '#ecfccb', 150],
  ['Titânio Prata', '#94a3b8', '#f8fafc', 160],
  ['Fúcsia Laser', '#d946ef', '#f5d0fe', 170],
  ['Bronze Imperial', '#b45309', '#fcd34d', 170],
  ['Cobalto Puro', '#1d4ed8', '#60a5fa', 180],
  ['Menta Quântica', '#34d399', '#d1fae5', 180],
  ['Carmesim', '#be123c', '#fb7185', 190],
  ['Aurora Boreal', '#2dd4bf', '#a855f7', 210],
  ['Eclipse Total', '#0f172a', '#facc15', 220],
  ['Nebulosa Nova', '#8b5cf6', '#38bdf8', 240],
  ['Estrela Branca', '#e2e8f0', '#38bdf8', 260],
  ['Diamante Negro', '#18181b', '#e879f9', 290],
  ['Divindade Solar', '#f59e0b', '#ffffff', 350],
];

const SHAPE_MODES: ShapeStyle[] = [
  'sphere', 'hex', 'octagon', 'star', 'cyber', 'plasma', 'rune', 'vortex', 'crown', 'divine',
];
const SHAPE_NAMES = [
  'Esfera', 'Hexágono', 'Octógono', 'Estrela', 'Ciber', 'Plasma', 'Runa', 'Vórtice', 'Coroa', 'Divino',
];
const SHAPE_TIERS = ['Clássico', 'Brilho+', 'Supremo'];

const SCENE_PATTERNS: BgPattern[] = [
  'orbits', 'grid', 'rings', 'waves', 'hexmesh', 'beams', 'pillars', 'spiral', 'flares', 'prism',
];
const SCENE_NAMES = [
  'Órbita', 'Grade Neon', 'Anéis', 'Ondas', 'Colmeia', 'Feixes', 'Templo', 'Espiral', 'Chamas', 'Prisma',
];
const SCENE_PALETTES: Array<[string, string, string]> = [
  ['Azul', '#0b1535', '#38bdf8'],
  ['Violeta', '#241042', '#e879f9'],
  ['Solar', '#382507', '#facc15'],
];

const FX_MODES: Array<CustomItem['fxMode']> = ['ring', 'double', 'sparks', 'starburst', 'prism'];
const FX_NAMES = ['Onda', 'Duplo Choque', 'Faíscas', 'Explosão Estelar', 'Supernova Prisma'];
const FX_COLORS: Array<[string, string, string]> = [
  ['Ciano', '#22d3ee', '#bae6fd'],
  ['Ouro', '#facc15', '#fef08a'],
  ['Neon', '#e879f9', '#f5d0fe'],
  ['Fogo', '#f97316', '#fde047'],
  ['Esmeralda', '#34d399', '#a7f3d0'],
  ['Rubi', '#fb7185', '#ffe4e6'],
];

function pixTierForGems(gems: number): { offerId: string; display: string } {
  if (gems <= 120) return { offerId: 'solar_rescue_290', display: 'R$ 2,90' };
  if (gems <= 240) return { offerId: 'skin_cyber_490', display: 'R$ 4,90' };
  return { offerId: 'skin_gold_790', display: 'R$ 7,90' };
}

export const CUSTOM_CATALOG: readonly CustomItem[] = [
  // 30 Skins
  ...SKIN_PRESETS.map(([name, c1, c2, gems], i): CustomItem => {
    const px = pixTierForGems(gems);
    return {
      id: i === 0 ? 'skin_0' : `skin_${i}`,
      category: 'skin',
      name,
      gemCost: gems,
      pixOfferId: px.offerId,
      pixDisplay: gems === 0 ? 'Grátis' : px.display,
      primaryColor: c1,
      secondaryColor: c2,
    };
  }),
  // 30 Formatos de Peça (10 estilos x 3 variantes = 30)
  ...Array.from({ length: 30 }, (_, i): CustomItem => {
    const styleIdx = i % 10;
    const tierIdx = Math.floor(i / 10);
    const gems = i === 0 ? 0 : 70 + i * 10;
    const px = pixTierForGems(gems);
    const color = SKIN_PRESETS[i % SKIN_PRESETS.length]![1];
    const color2 = SKIN_PRESETS[i % SKIN_PRESETS.length]![2];
    return {
      id: `shape_${i}`,
      category: 'shape',
      name: `${SHAPE_NAMES[styleIdx]} ${SHAPE_TIERS[tierIdx]}`,
      gemCost: gems,
      pixOfferId: px.offerId,
      pixDisplay: gems === 0 ? 'Grátis' : px.display,
      primaryColor: color,
      secondaryColor: color2,
      shapeStyle: SHAPE_MODES[styleIdx],
    };
  }),
  // 30 Cenários / Fundos (10 padrões x 3 paletas = 30)
  ...Array.from({ length: 30 }, (_, i): CustomItem => {
    const patIdx = i % 10;
    const palIdx = Math.floor(i / 10);
    const pal = SCENE_PALETTES[palIdx]!;
    const gems = i === 0 ? 0 : 75 + i * 10;
    const px = pixTierForGems(gems);
    return {
      id: `scene_${i}`,
      category: 'scene',
      name: `${SCENE_NAMES[patIdx]} ${pal[0]}`,
      gemCost: gems,
      pixOfferId: px.offerId,
      pixDisplay: gems === 0 ? 'Grátis' : px.display,
      primaryColor: pal[1],
      secondaryColor: pal[2],
      bgPattern: SCENE_PATTERNS[patIdx],
    };
  }),
  // 30 Efeitos de Explosão (5 modos x 6 cores = 30)
  ...Array.from({ length: 30 }, (_, i): CustomItem => {
    const modeIdx = i % 5;
    const colIdx = Math.floor(i / 5);
    const col = FX_COLORS[colIdx]!;
    const gems = i === 0 ? 0 : 65 + i * 10;
    const px = pixTierForGems(gems);
    return {
      id: `fx_${i}`,
      category: 'fx',
      name: `${FX_NAMES[modeIdx]} ${col[0]}`,
      gemCost: gems,
      pixOfferId: px.offerId,
      pixDisplay: gems === 0 ? 'Grátis' : px.display,
      primaryColor: col[1],
      secondaryColor: col[2],
      fxMode: FX_MODES[modeIdx],
    };
  }),
];

export function getCustomItem(id: string): CustomItem | undefined {
  return CUSTOM_CATALOG.find((item) => item.id === id);
}

export function getCatalogByCategory(cat: CustomCategory): CustomItem[] {
  return CUSTOM_CATALOG.filter((item) => item.category === cat);
}
