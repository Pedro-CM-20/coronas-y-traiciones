import type { CardId, OrderType, Terrain } from '../engine';

export type PhaseNumber = 1 | 2 | 3 | 4 | 5;

export interface KingdomPalette {
  seat: number;
  nameEs: string;
  crestEs: string;
  crestEmoji: string;
  fill: string;
  border: string;
  ink: string;
  soft: string;
  shadow: string;
}

export const KINGDOM_PALETTES: readonly KingdomPalette[] = [
  {
    seat: 0,
    nameEs: 'Rosa Melocotón',
    crestEs: 'León',
    crestEmoji: '🦁',
    fill: '#FFD6E0',
    border: '#E88CA5',
    ink: '#8F3D56',
    soft: '#FFF0F4',
    shadow: '#D97593',
  },
  {
    seat: 1,
    nameEs: 'Cielo Celeste',
    crestEs: 'Águila',
    crestEmoji: '🦅',
    fill: '#CDE8FF',
    border: '#7EB8E8',
    ink: '#2D608C',
    soft: '#EEF7FF',
    shadow: '#5E9FD6',
  },
  {
    seat: 2,
    nameEs: 'Menta Bosque',
    crestEs: 'Lobo',
    crestEmoji: '🐺',
    fill: '#CCF0DC',
    border: '#78C79B',
    ink: '#2C6B49',
    soft: '#EEFBF4',
    shadow: '#58B182',
  },
  {
    seat: 3,
    nameEs: 'Lavanda Estelar',
    crestEs: 'Dragón',
    crestEmoji: '🐉',
    fill: '#E5D4FF',
    border: '#B08CE8',
    ink: '#5B3E8F',
    soft: '#F5EFFF',
    shadow: '#9370D4',
  },
];

export function getKingdom(seat: number): KingdomPalette {
  const i = ((seat % 4) + 4) % 4;
  return KINGDOM_PALETTES[i] ?? KINGDOM_PALETTES[0];
}

/** Warm cream canvas, plum-brown ink and soft neutral strokes. */
export const CANVAS = {
  bg: '#FDF8F2',
  ink: '#43394A',
  muted: '#8B7C92',
  card: '#FFFDF9',
  line: '#EADFD3',
  successFill: '#DDF5E6',
  successBorder: '#78C79B',
  successInk: '#2C6B49',
  errorFill: '#FFE6EA',
  errorBorder: '#E88CA5',
  errorInk: '#8F3D56',
  highlight: '#F4B860',
  cardAccent: '#8E6FCB',
} as const;

export interface TerrainStyle {
  fill: string;
  stroke: string;
  labelEs: string;
  shortEs: string;
}

export const TERRAIN_STYLES: Record<Terrain, TerrainStyle> = {
  castle: {
    fill: '#F4EFE6',
    stroke: '#D8CFC2',
    labelEs: 'Castillo',
    shortEs: 'Castillo',
  },
  shrine: {
    fill: '#FBF1E2',
    stroke: '#E2CFB0',
    labelEs: 'Santuario de Reliquia',
    shortEs: 'Santuario',
  },
  watchtower: {
    fill: '#F0EEE8',
    stroke: '#D8CFC2',
    labelEs: 'Torre de Vigía',
    shortEs: 'Torre',
  },
  mine: {
    fill: '#F6EEE0',
    stroke: '#DCCFB8',
    labelEs: 'Mina de Oro',
    shortEs: 'Mina',
  },
  plains: {
    fill: '#F4EFE6',
    stroke: '#D8CFC2',
    labelEs: 'Llanura',
    shortEs: 'Llanura',
  },
  mountain: {
    fill: '#E8E0D5',
    stroke: '#CFC3B4',
    labelEs: 'Montaña',
    shortEs: 'Montaña',
  },
};

export const MOUNTAIN_FILL = '#E8E0D5';
export const PLAINS_FILL = '#F4EFE6';
export const NEUTRAL_STROKE = '#D8CFC2';

export interface OrderStyle {
  type: OrderType;
  labelEs: string;
  emoji: string;
  fill: string;
  border: string;
  ink: string;
  shadow: string;
  descriptionEs: string;
}

export const ORDER_STYLES: Record<OrderType, OrderStyle> = {
  march: {
    type: 'march',
    labelEs: 'Avanzar',
    emoji: '⚔️',
    fill: '#CDE8FF',
    border: '#7EB8E8',
    ink: '#2D608C',
    shadow: '#5E9FD6',
    descriptionEs:
      'Reclama o ataca un hex adyacente a tu territorio. Dos Avances al mismo hex = fuerza 2.',
  },
  fortify: {
    type: 'fortify',
    labelEs: 'Fortificar',
    emoji: '🛡️',
    fill: '#CCF0DC',
    border: '#78C79B',
    ink: '#2C6B49',
    shadow: '#58B182',
    descriptionEs:
      '+2 Defensa y bloquea Saqueos en un hex tuyo. Máximo un Fortificar por hex.',
  },
  raid: {
    type: 'raid',
    labelEs: 'Saquear',
    emoji: '💰',
    fill: '#FFE7B8',
    border: '#E8B45E',
    ink: '#8A5A1E',
    shadow: '#D19A3F',
    descriptionEs:
      'Roba 1 Corona a un rival adyacente o profana su Santuario. No captura el hex.',
  },
  ambush: {
    type: 'ambush',
    labelEs: 'Emboscada',
    emoji: '🌿',
    fill: '#E5D4FF',
    border: '#B08CE8',
    ink: '#5B3E8F',
    shadow: '#9370D4',
    descriptionEs:
      'Trampa en un hex tuyo o neutral adyacente: frena Avances enemigos y roba 1 carta.',
  },
};

export const ORDER_BUTTON_ORDER: readonly OrderType[] = [
  'march',
  'fortify',
  'raid',
  'ambush',
];

export const ORDER_BADGE_EMOJI: Record<OrderType, string> = {
  march: '⚔️',
  fortify: '🛡️',
  raid: '💰',
  ambush: '🌿',
};

export interface PhaseMeta {
  labelEs: string;
  shortEs: string;
  emoji: string;
  fill: string;
  border: string;
  ink: string;
}

export const PHASE_META: Record<PhaseNumber, PhaseMeta> = {
  1: {
    labelEs: 'Fase 1 · Intriga',
    shortEs: 'Intriga',
    emoji: '🃏',
    fill: '#FFE4EC',
    border: '#E88CA5',
    ink: '#8F3D56',
  },
  2: {
    labelEs: 'Fase 2 · Defensas',
    shortEs: 'Defensas',
    emoji: '🛡️',
    fill: '#DFF5E8',
    border: '#78C79B',
    ink: '#2C6B49',
  },
  3: {
    labelEs: 'Fase 3 · Avances',
    shortEs: 'Avances',
    emoji: '⚔️',
    fill: '#E3F1FF',
    border: '#7EB8E8',
    ink: '#2D608C',
  },
  4: {
    labelEs: 'Fase 4 · Saqueos',
    shortEs: 'Saqueos',
    emoji: '💰',
    fill: '#FFF0D2',
    border: '#E8B45E',
    ink: '#8A5A1E',
  },
  5: {
    labelEs: 'Fase 5 · Puntuación',
    shortEs: 'Puntuación',
    emoji: '👑',
    fill: '#EFE4FF',
    border: '#B08CE8',
    ink: '#5B3E8F',
  },
};

export const CARD_EMOJI: Record<CardId, string> = {
  soborno: '💰',
  falsa_alarma: '🚨',
  niebla_de_guerra: '🌫️',
  carga_furiosa: '🐎',
  muralla_express: '🧱',
  ladron_de_reliquias: '💎',
  traicion: '🗡️',
  pacto_roto: '📜',
  tributo_secreto: '🎁',
  saqueo_relampago: '⚡',
  senuelo: '🪤',
  espia_real: '🔍',
};

export const MAX_ORDERS = 2;
