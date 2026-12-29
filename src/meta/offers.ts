// Ofertas em R$ (Pix Mercado Pago) para SOLAR MERGE

export interface SolarOffer {
  id: string;
  title: string;
  subtitle: string;
  priceBrl: number;
  priceDisplay: string;
  gems: number;
  hammers: number;
  pulses: number;
  badge?: string;
  isBest?: boolean;
}

export const SOLAR_OFFERS: readonly SolarOffer[] = [
  {
    id: 'solar_rescue_290',
    title: 'Resgate Solar',
    subtitle: 'Revive imediato + 2 Martelos + 1 Pulso',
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
    subtitle: '700 Gemas + 15 Martelos + 10 Pulsos',
    priceBrl: 19.9,
    priceDisplay: 'R$ 19,90',
    gems: 700,
    hammers: 15,
    pulses: 10,
    badge: 'MELHOR VALOR',
  },
];

export function getSolarOffer(id: string): SolarOffer | undefined {
  return SOLAR_OFFERS.find((o) => o.id === id);
}
