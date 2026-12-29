import type { HexTerrain, ResourceType } from '../engine/types';

export const INK = '#4A3B4C';
export const SEA_BG = '#C7E8F2';
export const STORAGE_KEY = 'isla_conquista_v3';
export const RULES_SEEN_KEY = 'isla_conquista_rules_v3';

export interface KingdomPalette {
  seat: number;
  name: string;
  fill: string;
  border: string;
  ink: string;
  badgeBg: string;
  dot: string;
  ring: string;
}

export const KINGDOM_PALETTES: readonly KingdomPalette[] = [
  {
    seat: 0,
    name: 'Rosa',
    fill: '#FFD6E0',
    border: '#E88CA5',
    ink: '#8F3D56',
    badgeBg: '#FFF0F4',
    dot: '#F29BB2',
    ring: '#E86F92',
  },
  {
    seat: 1,
    name: 'Cielo',
    fill: '#CDE8FF',
    border: '#7EB8E8',
    ink: '#2D608C',
    badgeBg: '#EDF7FF',
    dot: '#86C2F2',
    ring: '#5AA4DE',
  },
  {
    seat: 2,
    name: 'Menta',
    fill: '#CCF0DC',
    border: '#78C79B',
    ink: '#2C6B49',
    badgeBg: '#ECFBF2',
    dot: '#7CD1A2',
    ring: '#52B480',
  },
  {
    seat: 3,
    name: 'Lavanda',
    fill: '#E5D4FF',
    border: '#B08CE8',
    ink: '#5B3E8F',
    badgeBg: '#F4EDFF',
    dot: '#BC9AEF',
    ring: '#9A6FE0',
  },
] as const;

export function getKingdomPalette(seat: number): KingdomPalette {
  return KINGDOM_PALETTES[seat % KINGDOM_PALETTES.length] ?? KINGDOM_PALETTES[0];
}

export interface ResourceMeta {
  type: ResourceType;
  label: string;
  emoji: string;
  bg: string;
  border: string;
  ink: string;
}

export const RESOURCE_META: Record<ResourceType, ResourceMeta> = {
  wood: {
    type: 'wood',
    label: 'Madera',
    emoji: '🪵',
    bg: '#E8F4E5',
    border: '#8AB88A',
    ink: '#355E3B',
  },
  wheat: {
    type: 'wheat',
    label: 'Trigo',
    emoji: '🌾',
    bg: '#FFF4D4',
    border: '#DFB65B',
    ink: '#7A5915',
  },
  ore: {
    type: 'ore',
    label: 'Hierro',
    emoji: '⛏️',
    bg: '#EFEAF6',
    border: '#AD9BC6',
    ink: '#4D3D66',
  },
};

export const RESOURCE_LIST: ResourceType[] = ['wood', 'wheat', 'ore'];

export interface TerrainStyle {
  terrain: HexTerrain;
  label: string;
  fill: string;
  innerFill: string;
  stroke: string;
}

export const TERRAIN_STYLES: Record<HexTerrain, TerrainStyle> = {
  wood: {
    terrain: 'wood',
    label: 'Bosque',
    fill: '#B8E0B4',
    innerFill: '#CBEAC7',
    stroke: '#6BA36C',
  },
  wheat: {
    terrain: 'wheat',
    label: 'Trigales',
    fill: '#F7E29E',
    innerFill: '#FBEBB7',
    stroke: '#CFA84A',
  },
  ore: {
    terrain: 'ore',
    label: 'Montaña',
    fill: '#D5CCE3',
    innerFill: '#E2DBEE',
    stroke: '#9483B0',
  },
  desert: {
    terrain: 'desert',
    label: 'Desierto',
    fill: '#F2DCBE',
    innerFill: '#F7E7CF',
    stroke: '#C8A77E',
  },
};

/** Returns classic Catan probability pips (1..5) for dice sums 2..12. */
export function getNumberPips(n: number): number {
  if (n < 2 || n > 12 || n === 7) return 0;
  return Math.max(1, 6 - Math.abs(7 - n));
}
