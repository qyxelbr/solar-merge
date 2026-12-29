// Ofertas em R$ (Pix Mercado Pago) + Skins colecionáveis para SOLAR MERGE

export type SkinId = 'classic' | 'cyber' | 'magma' | 'gold' | 'prism';

export interface SkinDefinition {
  id: SkinId;
  offerId: string | null;
  name: string;
  description: string;
  priceBrl: number;
  priceDisplay: string;
  gemCost: number;
  previewColor: string;
  accentColor: string;
}

export const SOLAR_SKINS: readonly SkinDefinition[] = [
  {
    id: 'classic',
    offerId: null,
    name: 'Cósmico',
    description: 'Visual original dos 11 planetas',
    priceBrl: 0,
    priceDisplay: 'Grátis',
    gemCost: 0,
    previewColor: '#38bdf8',
    accentColor: '#bae6fd',
  },
  {
    id: 'cyber',
    offerId: 'skin_cyber_490',
    name: 'Neon Cyber',
    description: 'Bordas elétricas + visor cyber + choque neon',
    priceBrl: 4.9,
    priceDisplay: 'R$ 4,90',
    gemCost: 180,
    previewColor: '#22d3ee',
    accentColor: '#e879f9',
  },
  {
    id: 'magma',
    offerId: 'skin_magma_490',
    name: 'Magma Vulcânico',
    description: 'Planetas incandescentes de lava + aura de fogo',
    priceBrl: 4.9,
    priceDisplay: 'R$ 4,90',
    gemCost: 180,
    previewColor: '#f97316',
    accentColor: '#f43f5e',
  },
  {
    id: 'gold',
    offerId: 'skin_gold_790',
    name: 'Ouro Real',
    description: 'Acabamento ouro metálico + coroa nos gigantes',
    priceBrl: 7.9,
    priceDisplay: 'R$ 7,90',
    gemCost: 320,
    previewColor: '#facc15',
    accentColor: '#fef08a',
  },
  {
    id: 'prism',
    offerId: 'skin_prism_990',
    name: 'Cristal Prisma',
    description: 'Planetas lapidados com brilho arco-íris',
    priceBrl: 9.9,
    priceDisplay: 'R$ 9,90',
    gemCost: 450,
    previewColor: '#c084fc',
    accentColor: '#2dd4bf',
  },
];

export interface SolarOffer {
  id: string;
  title: string;
  subtitle: string;
  priceBrl: number;
  priceDisplay: string;
  gems: number;
  hammers: number;
  pulses: number;
  unlocksSkin?: SkinId;
  badge?: string;
  isBest?: boolean;
}

export const SOLAR_OFFERS: readonly SolarOffer[] = [
  {
    id: 'solar_rescue_290',
    title: 'Resgate Solar',
    subtitle: 'Revive imediato + 2 Martelos + 1 Pulso + 60 Gemas',
    priceBrl: 2.9,
    priceDisplay: 'R$ 2,90',
    gems: 60,
    hammers: 2,
    pulses: 1,
    badge: 'OFERTA RELÂMPAGO',
    isBest: true,
  },
  {
    id: 'solar_pack_990',
    title: 'Arsenal Cósmico',
    subtitle: '250 Gemas + 6 Martelos + 4 Pulsos',
    priceBrl: 9.9,
    priceDisplay: 'R$ 9,90',
    gems: 250,
    hammers: 6,
    pulses: 4,
    badge: 'MAIS VENDIDO',
  },
  {
    id: 'solar_vip_1990',
    title: 'Mestre do Sol VIP',
    subtitle: '700 Gemas + 15 Martelos + 10 Pulsos + Skin Ouro',
    priceBrl: 19.9,
    priceDisplay: 'R$ 19,90',
    gems: 700,
    hammers: 15,
    pulses: 10,
    unlocksSkin: 'gold',
    badge: 'MELHOR VALOR',
  },
  {
    id: 'skin_cyber_490',
    title: 'Skin Neon Cyber',
    subtitle: 'Visual elétrico permanente + 30 Gemas',
    priceBrl: 4.9,
    priceDisplay: 'R$ 4,90',
    gems: 30,
    hammers: 0,
    pulses: 0,
    unlocksSkin: 'cyber',
  },
  {
    id: 'skin_magma_490',
    title: 'Skin Magma Vulcânico',
    subtitle: 'Planetas de lava permanente + 30 Gemas',
    priceBrl: 4.9,
    priceDisplay: 'R$ 4,90',
    gems: 30,
    hammers: 0,
    pulses: 0,
    unlocksSkin: 'magma',
  },
  {
    id: 'skin_gold_790',
    title: 'Skin Ouro Real',
    subtitle: 'Planetas dourados + coroa permanente + 50 Gemas',
    priceBrl: 7.9,
    priceDisplay: 'R$ 7,90',
    gems: 50,
    hammers: 0,
    pulses: 0,
    unlocksSkin: 'gold',
  },
  {
    id: 'skin_prism_990',
    title: 'Skin Cristal Prisma',
    subtitle: 'Planetas lapidados arco-íris + 80 Gemas',
    priceBrl: 9.9,
    priceDisplay: 'R$ 9,90',
    gems: 80,
    hammers: 0,
    pulses: 0,
    unlocksSkin: 'prism',
  },
];

export function getSolarOffer(id: string): SolarOffer | undefined {
  return SOLAR_OFFERS.find((o) => o.id === id);
}

export function getSkinDef(id: SkinId): SkinDefinition {
  return SOLAR_SKINS.find((s) => s.id === id) ?? SOLAR_SKINS[0]!;
}
