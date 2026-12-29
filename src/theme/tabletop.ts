import type { LocationId, TokenId } from '../engine/types';

export interface KingdomPalette {
  seat: number;
  nameEs: string;
  fill: string;
  fillSoft: string;
  border: string;
  rim: string;
  ink: string;
  badgeBg: string;
}

export const KINGDOM_PALETTES: KingdomPalette[] = [
  {
    seat: 0,
    nameEs: 'Rosa Melocotón',
    fill: '#FFD6E0',
    fillSoft: '#FFF0F4',
    border: '#E88CA5',
    rim: '#CC6B86',
    ink: '#8F3D56',
    badgeBg: '#FFC1D1',
  },
  {
    seat: 1,
    nameEs: 'Cielo Celeste',
    fill: '#CDE8FF',
    fillSoft: '#EEF7FF',
    border: '#7EB8E8',
    rim: '#5B98CB',
    ink: '#2D608C',
    badgeBg: '#B5DCFF',
  },
  {
    seat: 2,
    nameEs: 'Menta Bosque',
    fill: '#CCF0DC',
    fillSoft: '#EEFAF3',
    border: '#78C79B',
    rim: '#56A97A',
    ink: '#2C6B49',
    badgeBg: '#B1E6C8',
  },
  {
    seat: 3,
    nameEs: 'Lavanda Estelar',
    fill: '#E5D4FF',
    fillSoft: '#F6EFFF',
    border: '#B08CE8',
    rim: '#8E68CC',
    ink: '#5B3E8F',
    badgeBg: '#D6BCFF',
  },
];

export function getKingdomPalette(seat: number): KingdomPalette {
  return KINGDOM_PALETTES[Math.abs(seat) % KINGDOM_PALETTES.length];
}

export interface LocationTheme {
  id: LocationId;
  nameEs: string;
  shortRuleEs: string;
  tagEs: string;
  cardBg: string;
  cardBorder: string;
  cardRim: string;
  ink: string;
  accent: string;
  pillBg: string;
}

export const LOCATION_THEMES: Record<LocationId, LocationTheme> = {
  boveda: {
    id: 'boveda',
    nameEs: 'La Bóveda',
    shortRuleEs: '5–8 🪙 · Alto riesgo',
    tagEs: 'RIESGO ALTO',
    cardBg: '#FDE8EE',
    cardBorder: '#D999AD',
    cardRim: '#B9788D',
    ink: '#5C3341',
    accent: '#E88CA5',
    pillBg: '#F9CFD9',
  },
  muelle: {
    id: 'muelle',
    nameEs: 'El Muelle',
    shortRuleEs: '3–5 🪙 + 1 💎',
    tagEs: 'GEMA +3 🪙',
    cardBg: '#E1F2FE',
    cardBorder: '#8DB9DA',
    cardRim: '#6B99BC',
    ink: '#2B485F',
    accent: '#7EB8E8',
    pillBg: '#C4E3FC',
  },
  taberna: {
    id: 'taberna',
    nameEs: 'La Taberna',
    shortRuleEs: '4–6 🪙 · Cofre?',
    tagEs: 'BONUS +2 🪙',
    cardBg: '#E2F5EB',
    cardBorder: '#8CC0A4',
    cardRim: '#6BA083',
    ink: '#284C38',
    accent: '#78C79B',
    pillBg: '#C6EBD7',
  },
  faro: {
    id: 'faro',
    nameEs: 'El Faro',
    shortRuleEs: '2–4 🪙 · Seguro',
    tagEs: 'ESCONDITE',
    cardBg: '#EFE7FE',
    cardBorder: '#B39CD8',
    cardRim: '#9178B8',
    ink: '#453263',
    accent: '#B08CE8',
    pillBg: '#DFD1FC',
  },
};

export interface TokenTheme {
  id: TokenId;
  nameEs: string;
  shortNameEs: string;
  emoji: string;
  shortRuleEs: string;
  face: string;
  faceSoft: string;
  border: string;
  rim: string;
  ink: string;
  selectedGlow: string;
}

export const TOKEN_THEMES: Record<TokenId, TokenTheme> = {
  ladron: {
    id: 'ladron',
    nameEs: 'Ladrón',
    shortNameEs: 'Ladrón',
    emoji: '🦊',
    shortRuleEs: 'Solo: TODO. 2 se bloquean',
    face: '#FFE2CC',
    faceSoft: '#FFF3EA',
    border: '#E09A6A',
    rim: '#BA7547',
    ink: '#6B3D1F',
    selectedGlow: '#F59E62',
  },
  guardia: {
    id: 'guardia',
    nameEs: 'Guardia',
    shortNameEs: 'Guardia',
    emoji: '🛡️',
    shortRuleEs: 'Frena Ladrón y Bomba (+2)',
    face: '#D7ECFF',
    faceSoft: '#F0F7FF',
    border: '#7BAED9',
    rim: '#5689B6',
    ink: '#234C70',
    selectedGlow: '#5DA6E3',
  },
  bomba: {
    id: 'bomba',
    nameEs: 'Bomba',
    shortNameEs: 'Bomba',
    emoji: '💣',
    shortRuleEs: '−3 a otros, +2 por víctima',
    face: '#FFE0E3',
    faceSoft: '#FFF2F3',
    border: '#D97C86',
    rim: '#B55762',
    ink: '#6B242D',
    selectedGlow: '#E86977',
  },
  espia: {
    id: 'espia',
    nameEs: 'Espía',
    shortNameEs: 'Espía',
    emoji: '🦉',
    shortRuleEs: 'En lío roba mitad sin pelear',
    face: '#E8DCFF',
    faceSoft: '#F6F1FF',
    border: '#A98CD9',
    rim: '#8466B5',
    ink: '#482F70',
    selectedGlow: '#9D79E0',
  },
  rey: {
    id: 'rey',
    nameEs: 'Rey',
    shortNameEs: 'Rey',
    emoji: '👑',
    shortRuleEs: 'Solo +2. Acompañado −2',
    face: '#FFF0B8',
    faceSoft: '#FFF9E0',
    border: '#DFB14B',
    rim: '#B88B28',
    ink: '#6A4C0E',
    selectedGlow: '#F0BF45',
  },
};

export const TABLETOP_COLORS = {
  ink: '#4A3B4C',
  woodLight: '#C9976B',
  woodMid: '#B98558',
  woodDark: '#AE7B4F',
  woodRim: '#8F6039',
  felt: '#F3ECE0',
  feltDeep: '#EAE0CE',
  stitch: '#D6C7B2',
  brass: '#F2D28B',
  brassEdge: '#C79B46',
  waxRed: '#D96B78',
  waxDark: '#A84754',
};
