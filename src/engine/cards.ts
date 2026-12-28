import type { CardDef, CardId } from './types';

export const CARD_IDS: readonly CardId[] = [
  'soborno',
  'falsa_alarma',
  'niebla_de_guerra',
  'carga_furiosa',
  'muralla_express',
  'ladron_de_reliquias',
  'traicion',
  'pacto_roto',
  'tributo_secreto',
  'saqueo_relampago',
  'senuelo',
  'espia_real',
] as const;

/** Single source of truth for the 12 Scheming Cards (2 copies each = 24). */
export const CARD_REGISTRY: Record<CardId, CardDef> = {
  soborno: {
    id: 'soborno',
    nameEs: 'Soborno',
    descriptionEs:
      'Cancela cualquier Fortificar sobre un hex enemigo este round.',
    targetType: 'enemyHex',
    phase: 1,
    priority: 'CANCEL',
    copies: 2,
  },
  falsa_alarma: {
    id: 'falsa_alarma',
    nameEs: 'Falsa Alarma',
    descriptionEs: 'Cancela el primer Saqueo del rival elegido este round.',
    targetType: 'rivalPlayer',
    phase: 1,
    priority: 'CANCEL',
    copies: 2,
  },
  niebla_de_guerra: {
    id: 'niebla_de_guerra',
    nameEs: 'Niebla de Guerra',
    descriptionEs:
      'Tus Avances ignoran el bono de defensa de las Torres de Vigía este round.',
    targetType: 'self',
    phase: 1,
    priority: 'BUFF',
    copies: 2,
  },
  carga_furiosa: {
    id: 'carga_furiosa',
    nameEs: 'Carga Furiosa',
    descriptionEs:
      'Otorga +1 de fuerza a tu Avance sobre el hex elegido este round.',
    targetType: 'ownMarchHex',
    phase: 1,
    priority: 'BUFF',
    copies: 2,
  },
  muralla_express: {
    id: 'muralla_express',
    nameEs: 'Muralla Express',
    descriptionEs:
      'Otorga un Fortificar gratuito (+2 Defensa y bloqueo de Saqueos) sobre un hex propio.',
    targetType: 'ownedHex',
    phase: 2,
    priority: 'BUFF',
    copies: 2,
  },
  ladron_de_reliquias: {
    id: 'ladron_de_reliquias',
    nameEs: 'Ladrón de Reliquias',
    descriptionEs:
      'Si saqueas con éxito un Santuario de Reliquia este round, ganas +1 Corona extra.',
    targetType: 'self',
    phase: 4,
    priority: 'PASSIVE_TRIGGER',
    copies: 2,
  },
  traicion: {
    id: 'traicion',
    nameEs: 'Traición',
    descriptionEs:
      'Si el rival elegido marchó hacia algún Santuario de Reliquia este round, ganas +2 Coronas.',
    targetType: 'rivalPlayer',
    phase: 5,
    priority: 'PASSIVE_TRIGGER',
    copies: 2,
  },
  pacto_roto: {
    id: 'pacto_roto',
    nameEs: 'Pacto Roto',
    descriptionEs:
      'El rival elegido no puede ganar el bono de Dominio (más hexes) este round.',
    targetType: 'rivalPlayer',
    phase: 5,
    priority: 'DEBUFF',
    copies: 2,
  },
  tributo_secreto: {
    id: 'tributo_secreto',
    nameEs: 'Tributo Secreto',
    descriptionEs:
      'Ganas +1 Corona en la Fase 5 si ninguno de tus hexes fue capturado este round.',
    targetType: 'self',
    phase: 5,
    priority: 'PASSIVE_TRIGGER',
    copies: 2,
  },
  saqueo_relampago: {
    id: 'saqueo_relampago',
    nameEs: 'Saqueo Relámpago',
    descriptionEs:
      'Tu Saqueo ignora la adyacencia una vez: puede atacar cualquier hex enemigo a distancia 2.',
    targetType: 'enemyHexWithin2',
    phase: 4,
    priority: 'BUFF',
    copies: 2,
  },
  senuelo: {
    id: 'senuelo',
    nameEs: 'Señuelo',
    descriptionEs:
      'Actúa como una Emboscada gratuita sobre un hex propio (bloquea un Avance enemigo y roba 1 carta).',
    targetType: 'ownedHex',
    phase: 2,
    priority: 'BUFF',
    copies: 2,
  },
  espia_real: {
    id: 'espia_real',
    nameEs: 'Espía Real',
    descriptionEs:
      'Robas +1 carta extra (ignorando el límite de mano este turno) y ves la mano restante del rival elegido la próxima ronda.',
    targetType: 'rivalPlayer',
    phase: 5,
    priority: 'PASSIVE_TRIGGER',
    copies: 2,
  },
};

export function getCardDef(cardId: CardId): CardDef {
  return CARD_REGISTRY[cardId];
}

export function isCardId(value: unknown): value is CardId {
  return typeof value === 'string' && value in CARD_REGISTRY;
}

/** 24-card starter deck: 2 copies of every card, in registry order. */
export const STARTER_DECK: readonly CardId[] = CARD_IDS.flatMap((id) => {
  const copies = CARD_REGISTRY[id].copies;
  return Array.from({ length: copies }, () => id);
});
