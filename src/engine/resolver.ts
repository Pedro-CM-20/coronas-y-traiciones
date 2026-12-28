import {
  ALL_HEX_IDS,
  CASTLE_HEX_IDS,
  getHexDistance,
  getNeighbors,
  generateMap,
  hexLabel,
  nextRandom,
  normalizeSeed,
  parseHexId,
  shuffleWithRng,
} from './board';
import { CARD_REGISTRY, STARTER_DECK, isCardId } from './cards';
import type {
  BoardOrder,
  CardDef,
  CardId,
  CardPlay,
  GameState,
  HexCell,
  HexId,
  PlayerInit,
  PlayerState,
  RoundEvent,
  RoundEventType,
  Terrain,
  TurnSubmission,
  ValidationResult,
} from './types';

export const KINGDOM_DEFAULTS: ReadonlyArray<{ color: string; crest: string }> = [
  { color: '#B83B3B', crest: 'León' },
  { color: '#2F6FB0', crest: 'Águila' },
  { color: '#3E8E5A', crest: 'Lobo' },
  { color: '#7A4B9E', crest: 'Dragón' },
];

export const TERRAIN_LABEL_ES: Record<Terrain, string> = {
  castle: 'Castillo',
  shrine: 'Santuario de Reliquia',
  watchtower: 'Torre de Vigía',
  mine: 'Mina de Oro',
  plains: 'Llanura',
  mountain: 'Montaña',
};

export function isPassable(cell: HexCell): boolean {
  return cell.terrain !== 'mountain';
}

export function listHexes(state: GameState): HexCell[] {
  return ALL_HEX_IDS.map((id) => state.hexes[id]).filter(Boolean);
}

function cloneHexes(hexes: Record<HexId, HexCell>): Record<HexId, HexCell> {
  const copy: Record<HexId, HexCell> = {};
  for (const id of ALL_HEX_IDS) {
    const cell = hexes[id];
    if (cell) copy[id] = { ...cell };
  }
  return copy;
}

function cloneRevealed(
  revealed: Record<string, Record<string, CardId[]>>,
): Record<string, Record<string, CardId[]>> {
  const copy: Record<string, Record<string, CardId[]>> = {};
  for (const viewerId of Object.keys(revealed)) {
    copy[viewerId] = {};
    for (const targetId of Object.keys(revealed[viewerId])) {
      copy[viewerId][targetId] = [...revealed[viewerId][targetId]];
    }
  }
  return copy;
}

export function cloneGameState(state: GameState): GameState {
  return {
    ...state,
    players: state.players.map((p) => ({ ...p, hand: [...p.hand] })),
    hexes: cloneHexes(state.hexes),
    deck: [...state.deck],
    discard: [...state.discard],
    revealedHands: cloneRevealed(state.revealedHands),
  };
}

export function getPlayer(
  state: GameState,
  playerId: string,
): PlayerState | undefined {
  return state.players.find((p) => p.id === playerId);
}

export function playerName(state: GameState, playerId: string): string {
  return getPlayer(state, playerId)?.name ?? playerId;
}

/** Draw from the top of the deck, reshuffling discard into deck when empty. */
export function drawCard(state: GameState): CardId | null {
  if (state.deck.length === 0) {
    if (state.discard.length === 0) return null;
    const shuffled = shuffleWithRng(state.discard, state.rngState);
    state.deck = shuffled.items;
    state.discard = [];
    state.rngState = shuffled.nextState;
  }
  return state.deck.shift() ?? null;
}

function defaultOwnedHexes(state: GameState, playerId: string): HexCell[] {
  return Object.values(state.hexes).filter((cell) => cell.ownerId === playerId);
}

export function distanceToOwnedHex(
  state: GameState,
  playerId: string,
  targetHex: HexId,
): number {
  let best = Infinity;
  for (const cell of defaultOwnedHexes(state, playerId)) {
    const d = getHexDistance(cell.id, targetHex);
    if (d < best) best = d;
  }
  return best;
}

function isAdjacentToOwned(
  state: GameState,
  playerId: string,
  targetHex: HexId,
): boolean {
  return getNeighbors(targetHex).some(
    (nid) => state.hexes[nid]?.ownerId === playerId,
  );
}

export function createInitialState(
  seed: number,
  playerInits: PlayerInit[],
): GameState {
  if (playerInits.length !== 4) {
    throw new Error('Coronas y Traiciones requiere exactamente 4 jugadores.');
  }
  const normalizedSeed = normalizeSeed(seed);
  const ids = new Set<string>();
  const seats = new Set<number>();
  const prepared = playerInits.map((init, index) => {
    if (!init.id) throw new Error('Cada jugador necesita un id.');
    if (ids.has(init.id)) throw new Error(`Id de jugador duplicado: ${init.id}`);
    ids.add(init.id);
    const seat = init.seat ?? index;
    if (!Number.isInteger(seat) || seat < 0 || seat > 3) {
      throw new Error(`Asiento inválido para ${init.id}: ${seat}`);
    }
    if (seats.has(seat)) throw new Error(`Asiento duplicado: ${seat}`);
    seats.add(seat);
    return { init, seat };
  });
  prepared.sort((a, b) => a.seat - b.seat);

  const cells = generateMap(normalizedSeed);
  const hexes: Record<HexId, HexCell> = {};
  for (const cell of cells) hexes[cell.id] = { ...cell };

  const players: PlayerState[] = prepared.map(({ init, seat }) => {
    const defaults = KINGDOM_DEFAULTS[seat];
    const castleId = CASTLE_HEX_IDS[seat];
    const castle = hexes[castleId];
    if (castle) {
      castle.ownerId = init.id;
      castle.castleOwnerId = init.id;
    }
    return {
      id: init.id,
      name: init.name,
      seat,
      color: init.color ?? defaults.color,
      crest: init.crest ?? defaults.crest,
      vp: 0,
      hand: [],
    };
  });

  const rng = shuffleWithRng(STARTER_DECK, (normalizedSeed ^ 0x9e3779b9) >>> 0);
  const state: GameState = {
    seed: normalizedSeed,
    mapSeed: normalizedSeed,
    round: 1,
    status: 'active',
    suddenDeath: false,
    winnerId: null,
    finishedRound: null,
    players,
    hexes,
    deck: rng.items,
    discard: [],
    rngState: rng.nextState,
    revealedHands: {},
  };

  // Starting hand: 2 random Scheming Cards each, dealt in seat order.
  for (const player of state.players) {
    for (let i = 0; i < 2; i++) {
      const card = drawCard(state);
      if (card) player.hand.push(card);
    }
  }

  return state;
}

/**
 * Sole #1 player by Coronas with vp >= 3, active from Round 2 onward.
 * Returns null when there is a tie for first, vp < 3, or Round 1.
 */
export function getLeaderId(state: GameState): string | null {
  if (state.round < 2) return null;
  if (state.players.length === 0) return null;
  let top = -Infinity;
  for (const player of state.players) top = Math.max(top, player.vp);
  if (top < 3) return null;
  const leaders = state.players.filter((p) => p.vp === top);
  return leaders.length === 1 ? leaders[0].id : null;
}

export function validateSubmission(
  state: GameState,
  playerId: string,
  submission: TurnSubmission,
): ValidationResult {
  const errors: string[] = [];
  const player = getPlayer(state, playerId);
  if (!player) {
    return { valid: false, errors: [`Jugador desconocido: ${playerId}`] };
  }
  if (state.status !== 'active') {
    errors.push('La partida ya ha terminado.');
  }
  const orders: BoardOrder[] = Array.isArray(submission?.orders)
    ? submission.orders
    : [];
  if (!Array.isArray(submission?.orders) && submission != null) {
    errors.push('Las órdenes deben ser una lista.');
  }
  if (orders.length > 2) {
    errors.push('Máximo 2 órdenes de tablero por ronda.');
  }

  const card: CardPlay | null | undefined = submission?.card;
  const cardIsLightning =
    !!card && card.cardId === 'saqueo_relampago' && typeof card.targetHex === 'string';

  const fortifySeen = new Set<HexId>();
  orders.forEach((order, index) => {
    const prefix = `Orden ${index + 1}`;
    if (!order || typeof order !== 'object') {
      errors.push(`${prefix}: orden inválida.`);
      return;
    }
    if (typeof order.targetHex !== 'string' || !parseHexId(order.targetHex)) {
      errors.push(`${prefix}: hex destino inválido (${String(order.targetHex)}).`);
      return;
    }
    const cell = state.hexes[order.targetHex];
    if (!cell) {
      errors.push(`${prefix}: el hex ${order.targetHex} no existe.`);
      return;
    }
    switch (order.type) {
      case 'march': {
        if (!isPassable(cell)) {
          errors.push(`${prefix}: no puedes Avanzar a una Montaña.`);
        }
        if (cell.ownerId === playerId) {
          errors.push(`${prefix}: Avanzar debe apuntar a un hex neutral o enemigo.`);
        }
        const enemyCastle =
          cell.terrain === 'castle' &&
          ((cell.castleOwnerId !== null && cell.castleOwnerId !== playerId) ||
            (cell.ownerId !== null && cell.ownerId !== playerId));
        if (enemyCastle) {
          errors.push(`${prefix}: no puedes atacar un Castillo enemigo.`);
        }
        if (!isAdjacentToOwned(state, playerId, order.targetHex)) {
          errors.push(
            `${prefix}: Avanzar requiere un hex adyacente a tu territorio.`,
          );
        }
        break;
      }
      case 'fortify': {
        if (cell.ownerId !== playerId) {
          errors.push(`${prefix}: Fortificar requiere un hex propio.`);
        } else if (fortifySeen.has(order.targetHex)) {
          errors.push(`${prefix}: solo se permite un Fortificar por hex.`);
        }
        fortifySeen.add(order.targetHex);
        break;
      }
      case 'raid': {
        if (cell.ownerId === null || cell.ownerId === playerId) {
          errors.push(`${prefix}: Saquear requiere un hex enemigo.`);
          break;
        }
        const adjacent = isAdjacentToOwned(state, playerId, order.targetHex);
        const lightningApplies =
          cardIsLightning &&
          card!.targetHex === order.targetHex &&
          distanceToOwnedHex(state, playerId, order.targetHex) <= 2;
        if (!adjacent && !lightningApplies) {
          errors.push(
            `${prefix}: Saquear requiere adyacencia (o Saqueo Relámpago a distancia 2).`,
          );
        }
        break;
      }
      case 'ambush': {
        if (!isPassable(cell)) {
          errors.push(`${prefix}: no puedes tender una Emboscada en una Montaña.`);
        } else if (cell.ownerId === playerId) {
          // Any owned hex is valid.
        } else if (cell.ownerId === null) {
          if (!isAdjacentToOwned(state, playerId, order.targetHex)) {
            errors.push(
              `${prefix}: Emboscada en hex neutral requiere adyacencia a tu territorio.`,
            );
          }
        } else {
          errors.push(
            `${prefix}: Emboscada requiere un hex propio o neutral adyacente.`,
          );
        }
        break;
      }
      default: {
        errors.push(`${prefix}: tipo de orden desconocido.`);
      }
    }
  });

  if (card != null) {
    if (typeof card !== 'object' || !isCardId(card.cardId)) {
      errors.push('Carta de Intriga desconocida.');
    } else {
      const def = CARD_REGISTRY[card.cardId];
      if (!player.hand.includes(card.cardId)) {
        errors.push(`No tienes la carta ${def.nameEs} en la mano.`);
      }
      const requireHex = (): HexCell | null => {
        if (
          typeof card.targetHex !== 'string' ||
          !parseHexId(card.targetHex) ||
          !state.hexes[card.targetHex]
        ) {
          errors.push(`${def.nameEs}: hex destino inválido.`);
          return null;
        }
        return state.hexes[card.targetHex];
      };
      const requireRival = (): PlayerState | null => {
        const target =
          typeof card.targetPlayerId === 'string'
            ? getPlayer(state, card.targetPlayerId)
            : undefined;
        if (!target) {
          errors.push(`${def.nameEs}: elige un jugador rival válido.`);
          return null;
        }
        if (target.id === playerId) {
          errors.push(`${def.nameEs}: no puedes elegirte a ti mismo.`);
          return null;
        }
        return target;
      };
      switch (def.targetType) {
        case 'self':
          break;
        case 'enemyHex': {
          const cell = requireHex();
          if (cell && (cell.ownerId === null || cell.ownerId === playerId)) {
            errors.push(`${def.nameEs}: el hex debe ser enemigo.`);
          }
          break;
        }
        case 'rivalPlayer': {
          requireRival();
          break;
        }
        case 'ownMarchHex': {
          const cell = requireHex();
          if (cell) {
            const targetsMarch = orders.some(
              (o) =>
                o &&
                o.type === 'march' &&
                o.targetHex === card.targetHex,
            );
            if (!targetsMarch) {
              errors.push(
                `${def.nameEs}: debe apuntar a uno de tus hexes de Avanzar.`,
              );
            }
          }
          break;
        }
        case 'ownedHex': {
          const cell = requireHex();
          if (cell && cell.ownerId !== playerId) {
            errors.push(`${def.nameEs}: el hex debe ser propio.`);
          }
          break;
        }
        case 'enemyHexWithin2': {
          const cell = requireHex();
          if (cell) {
            if (cell.ownerId === null || cell.ownerId === playerId) {
              errors.push(`${def.nameEs}: el hex debe ser enemigo.`);
            } else if (
              distanceToOwnedHex(state, playerId, cell.id) > 2
            ) {
              errors.push(
                `${def.nameEs}: el hex enemigo debe estar a distancia 2 o menos.`,
              );
            }
            const targetsRaid = orders.some(
              (o) =>
                o &&
                o.type === 'raid' &&
                o.targetHex === card.targetHex,
            );
            if (!targetsRaid) {
              errors.push(
                `${def.nameEs}: debe apuntar al hex de uno de tus Saqueos.`,
              );
            }
          }
          break;
        }
      }
    }
  }

  return { valid: errors.length === 0, errors };
}

export interface ResolveRoundResult {
  nextState: GameState;
  events: RoundEvent[];
  summaryEs: string;
}

interface AmbushTrap {
  ownerId: string;
  targetHex: HexId;
  cardId?: CardId;
  triggered: boolean;
}

/**
 * Deterministic 5-phase simultaneous resolution. Never mutates `state`.
 * Missing player submissions are auto-filled with empty orders (timer timeout).
 * Invalid submissions throw an Error describing the validation problems.
 */
export function resolveRound(
  state: GameState,
  submissions: Record<string, TurnSubmission>,
): ResolveRoundResult {
  const working = cloneGameState(state);
  const round = state.round;
  const leaderId = getLeaderId(state);
  const events: RoundEvent[] = [];
  // Disruption only lasts for the round in which the shrine was raided.
  for (const c of Object.values(working.hexes)) c.disrupted = false;

  const addEvent = (
    phase: 1 | 2 | 3 | 4 | 5,
    type: RoundEventType,
    actorId: string,
    narrativeEs: string,
    extra: Partial<
      Pick<
        RoundEvent,
        | 'targetHex'
        | 'targetPlayerId'
        | 'cardId'
        | 'deltaVp'
        | 'strength'
        | 'defense'
        | 'amount'
      >
    > = {},
  ): void => {
    const vpSnapshot: Record<string, number> = {};
    for (const p of working.players) vpSnapshot[p.id] = p.vp;
    events.push({
      stepIndex: events.length,
      phase,
      type,
      actorId,
      narrativeEs,
      boardSnapshot: listHexes(working).map((cell) => ({ ...cell })),
      vpSnapshot,
      ...extra,
    });
  };

  // Validate and normalize submissions (missing players auto-submit empty).
  const ordersByPlayer = new Map<string, BoardOrder[]>();
  const cardByPlayer = new Map<
    string,
    { card: CardPlay; def: CardDef }
  >();
  for (const player of working.players) {
    const raw: TurnSubmission = submissions[player.id] ?? { orders: [] };
    const validation = validateSubmission(state, player.id, raw);
    if (!validation.valid) {
      throw new Error(
        `Envío inválido para ${player.name}: ${validation.errors.join(' ')}`,
      );
    }
    const orders = (raw.orders ?? []).map((o) => ({
      type: o.type,
      targetHex: o.targetHex,
    }));
    ordersByPlayer.set(player.id, orders);
    if (raw.card) {
      const def = CARD_REGISTRY[raw.card.cardId];
      cardByPlayer.set(player.id, {
        card: {
          cardId: raw.card.cardId,
          targetHex: raw.card.targetHex,
          targetPlayerId: raw.card.targetPlayerId,
        },
        def,
      });
      const idx = player.hand.indexOf(raw.card.cardId);
      if (idx >= 0) player.hand.splice(idx, 1);
      working.discard.push(raw.card.cardId);
    }
  }

  const cardOf = (playerId: string, cardId: CardId) => {
    const entry = cardByPlayer.get(playerId);
    return entry && entry.card.cardId === cardId ? entry : null;
  };
  const pname = (playerId: string) => playerName(working, playerId);

  // -------------------------------------------------------------------------
  // Phase 1 — Cartas de Intriga (CANCEL -> BUFF/DEBUFF)
  // -------------------------------------------------------------------------
  const cancelledFortifyHexes = new Set<HexId>();
  const raidCancelCounts = new Map<string, number>();
  const nieblaPlayers = new Set<string>();
  const cargaBonuses = new Set<string>();

  const phase1Groups: CardId[][] = [
    ['soborno', 'falsa_alarma'],
    ['niebla_de_guerra', 'carga_furiosa'],
  ];
  for (const group of phase1Groups) {
    for (const player of working.players) {
      for (const cardId of group) {
        const entry = cardOf(player.id, cardId);
        if (!entry) continue;
        if (cardId === 'soborno') {
          const targetHex = entry.card.targetHex!;
          cancelledFortifyHexes.add(targetHex);
          addEvent(
            1,
            'card_resolved',
            player.id,
            `${player.name} juega Soborno sobre ${hexLabel(targetHex)}: cualquier Fortificar en ese hex queda cancelado.`,
            { cardId, targetHex },
          );
        } else if (cardId === 'falsa_alarma') {
          const targetId = entry.card.targetPlayerId!;
          raidCancelCounts.set(
            targetId,
            (raidCancelCounts.get(targetId) ?? 0) + 1,
          );
          addEvent(
            1,
            'card_resolved',
            player.id,
            `${player.name} juega Falsa Alarma contra ${pname(targetId)}: su primer Saqueo será cancelado.`,
            { cardId, targetPlayerId: targetId },
          );
        } else if (cardId === 'niebla_de_guerra') {
          nieblaPlayers.add(player.id);
          addEvent(
            1,
            'card_resolved',
            player.id,
            `${player.name} juega Niebla de Guerra: sus Avances ignoran el bono de las Torres de Vigía este round.`,
            { cardId },
          );
        } else if (cardId === 'carga_furiosa') {
          const targetHex = entry.card.targetHex!;
          cargaBonuses.add(`${player.id}|${targetHex}`);
          addEvent(
            1,
            'card_resolved',
            player.id,
            `${player.name} juega Carga Furiosa sobre ${hexLabel(targetHex)}: +1 de fuerza a su Avance allí.`,
            { cardId, targetHex },
          );
        }
      }
    }
  }

  // -------------------------------------------------------------------------
  // Phase 2 — Fortificaciones y Emboscadas
  // -------------------------------------------------------------------------
  const fortifiedHexes = new Set<HexId>();
  const trapsByHex = new Map<HexId, AmbushTrap[]>();
  const allTraps: AmbushTrap[] = [];

  const armFortify = (
    ownerId: string,
    targetHex: HexId,
    viaCard?: CardId,
  ): void => {
    const ownerName = pname(ownerId);
    if (cancelledFortifyHexes.has(targetHex)) {
      addEvent(
        2,
        'fortify_cancelled',
        ownerId,
        `${ownerName} intenta fortificar ${hexLabel(targetHex)}${viaCard ? ' con Muralla Express' : ''}, pero Soborno lo cancela.`,
        { targetHex, cardId: viaCard },
      );
      return;
    }
    const already = fortifiedHexes.has(targetHex);
    fortifiedHexes.add(targetHex);
    const narrative = viaCard
      ? `${ownerName} juega Muralla Express sobre ${hexLabel(targetHex)}: +2 Defensa y Saqueos bloqueados.`
      : `${ownerName} fortifica ${hexLabel(targetHex)} (+2 Defensa, Saqueos bloqueados).`;
    addEvent(
      2,
      'fortify_armed',
      ownerId,
      already ? `${narrative} (ya estaba fortificado).` : narrative,
      { targetHex, cardId: viaCard },
    );
  };

  const armAmbush = (
    ownerId: string,
    targetHex: HexId,
    viaCard?: CardId,
  ): void => {
    const ownerName = pname(ownerId);
    const trap: AmbushTrap = { ownerId, targetHex, cardId: viaCard, triggered: false };
    allTraps.push(trap);
    const list = trapsByHex.get(targetHex) ?? [];
    list.push(trap);
    trapsByHex.set(targetHex, list);
    const narrative = viaCard
      ? `${ownerName} juega Señuelo sobre ${hexLabel(targetHex)}: Emboscada gratuita armada.`
      : `${ownerName} tiende una Emboscada en ${hexLabel(targetHex)}.`;
    addEvent(2, 'ambush_armed', ownerId, narrative, {
      targetHex,
      cardId: viaCard,
    });
  };

  for (const player of working.players) {
    for (const order of ordersByPlayer.get(player.id) ?? []) {
      if (order.type === 'fortify') armFortify(player.id, order.targetHex);
    }
  }
  for (const player of working.players) {
    const entry = cardOf(player.id, 'muralla_express');
    if (entry) armFortify(player.id, entry.card.targetHex!, 'muralla_express');
  }
  for (const player of working.players) {
    for (const order of ordersByPlayer.get(player.id) ?? []) {
      if (order.type === 'ambush') armAmbush(player.id, order.targetHex);
    }
  }
  for (const player of working.players) {
    const entry = cardOf(player.id, 'senuelo');
    if (entry) armAmbush(player.id, entry.card.targetHex!, 'senuelo');
  }

  // -------------------------------------------------------------------------
  // Phase 3 — Avances y Choques
  // -------------------------------------------------------------------------
  const lostHexThisRound = new Set<string>();
  const marchedShrinePlayers = new Set<string>();
  const marchGroups = new Map<HexId, Map<string, BoardOrder[]>>();
  for (const player of working.players) {
    for (const order of ordersByPlayer.get(player.id) ?? []) {
      if (order.type !== 'march') continue;
      const cell = working.hexes[order.targetHex];
      if (cell && cell.terrain === 'shrine') {
        marchedShrinePlayers.add(player.id);
      }
      let inner = marchGroups.get(order.targetHex);
      if (!inner) {
        inner = new Map();
        marchGroups.set(order.targetHex, inner);
      }
      const list = inner.get(player.id) ?? [];
      list.push(order);
      inner.set(player.id, list);
    }
  }

  const hexDefenseFor = (attackerId: string, cell: HexCell): number => {
    let base: number;
    if (cell.ownerId === null) base = 0;
    else if (cell.terrain === 'castle') base = Infinity;
    else if (cell.terrain === 'watchtower') {
      base = nieblaPlayers.has(attackerId) ? 1 : 2;
    } else base = 1;
    if (base === Infinity) return Infinity;
    return base + (fortifiedHexes.has(cell.id) ? 2 : 0);
  };

  for (const targetHex of ALL_HEX_IDS) {
    const inner = marchGroups.get(targetHex);
    if (!inner) continue;
    const cell = working.hexes[targetHex];
    if (!cell) continue;

    const remaining: Array<{ playerId: string; strength: number }> = [];

    // 1) Check Ambushes first: any enemy March into this hex is negated.
    for (const [playerId, playerOrders] of inner.entries()) {
      const attacker = getPlayer(working, playerId)!;
      const enemyTraps = (trapsByHex.get(targetHex) ?? []).filter(
        (trap) => trap.ownerId !== playerId,
      );
      if (enemyTraps.length > 0) {
        for (const trap of enemyTraps) {
          trap.triggered = true;
          const ambusher = getPlayer(working, trap.ownerId)!;
          addEvent(
            3,
            'march_ambushed',
            playerId,
            `${attacker.name} cae en la Emboscada de ${ambusher.name} en ${hexLabel(targetHex)}: su Avance fracasa.`,
            {
              targetHex,
              targetPlayerId: trap.ownerId,
              cardId: trap.cardId,
            },
          );
          if (attacker.hand.length > 0) {
            const step = nextRandom(working.rngState);
            working.rngState = step.nextState;
            const idx = Math.floor(step.value * attacker.hand.length);
            const stolen = attacker.hand.splice(idx, 1)[0];
            ambusher.hand.push(stolen);
            addEvent(
              3,
              'card_stolen',
              trap.ownerId,
              `${ambusher.name} roba una carta al azar a ${attacker.name} por la Emboscada.`,
              { targetHex, targetPlayerId: playerId },
            );
          } else {
            ambusher.vp += 1;
            addEvent(
              3,
              'ambush_reward',
              trap.ownerId,
              `${attacker.name} no tiene cartas: ${ambusher.name} gana +1 Corona por la Emboscada.`,
              { targetHex, targetPlayerId: playerId, deltaVp: 1 },
            );
          }
        }
        continue; // All marches of this attacker on this hex are negated.
      }
      const cardBonus = cargaBonuses.has(`${playerId}|${targetHex}`) ? 1 : 0;
      remaining.push({
        playerId,
        strength: playerOrders.length + cardBonus,
      });
    }

    if (remaining.length === 0) continue;

    // 2) Compute attack strengths and find the strictly unique top attacker.
    let topStrength = -Infinity;
    for (const attacker of remaining) {
      topStrength = Math.max(topStrength, attacker.strength);
    }
    const topAttackers = remaining.filter((a) => a.strength === topStrength);
    const uniqueTop = topAttackers.length === 1 ? topAttackers[0] : null;

    // 3) Hex defense is computed for the (potential) winning attacker so
    // Niebla de Guerra only benefits that attacker's own Marches.
    const topDefense = uniqueTop
      ? hexDefenseFor(uniqueTop.playerId, cell)
      : 0;

    if (uniqueTop && topStrength > topDefense) {
      // 4) Capture.
      const attacker = getPlayer(working, uniqueTop.playerId)!;
      const prevOwner = cell.ownerId;
      cell.ownerId = attacker.id;
      if (prevOwner && prevOwner !== attacker.id) {
        lostHexThisRound.add(prevOwner);
      }
      const terrainEs = TERRAIN_LABEL_ES[cell.terrain];
      const narrative =
        prevOwner === null
          ? `${attacker.name} reclama ${hexLabel(targetHex)} (${terrainEs}) con fuerza ${topStrength}.`
          : `${attacker.name} captura ${hexLabel(targetHex)} (${terrainEs}) de ${pname(prevOwner)} con fuerza ${topStrength} vs defensa ${topDefense}.`;
      addEvent(3, 'hex_captured', attacker.id, narrative, {
        targetHex,
        targetPlayerId: prevOwner ?? undefined,
        strength: topStrength,
        defense: topDefense,
      });
    } else {
      // Clash / bounce: all attackers bounce back.
      for (const attacker of remaining) {
        const attackerName = pname(attacker.playerId);
        const def = hexDefenseFor(attacker.playerId, cell);
        const defText =
          def === Infinity ? 'defensa infinita' : `defensa ${def}`;
        let narrative: string;
        if (def === Infinity) {
          narrative = `${attackerName} rebota contra el Castillo en ${hexLabel(targetHex)} (${defText}).`;
        } else if (topAttackers.length > 1 && attacker.strength === topStrength) {
          narrative = `Choque en ${hexLabel(targetHex)}: ${attackerName} empata con fuerza ${attacker.strength} y rebota (${defText}).`;
        } else {
          narrative = `${attackerName} rebota en ${hexLabel(targetHex)} (fuerza ${attacker.strength} vs ${defText}).`;
        }
        addEvent(3, 'march_bounced', attacker.playerId, narrative, {
          targetHex,
          targetPlayerId: cell.ownerId ?? undefined,
          strength: attacker.strength,
          defense: def === Infinity ? undefined : def,
        });
      }
    }
  }

  // Unused traps fizzle with a funny replay line.
  for (const trap of allTraps) {
    if (trap.triggered) continue;
    addEvent(
      3,
      'ambush_fizzled',
      trap.ownerId,
      `La Emboscada de ${pname(trap.ownerId)} en ${hexLabel(trap.targetHex)} no vio pasar a nadie... ¡fizzle!`,
      { targetHex: trap.targetHex, cardId: trap.cardId },
    );
  }

  // -------------------------------------------------------------------------
  // Phase 4 — Saqueos
  // -------------------------------------------------------------------------
  for (const player of working.players) {
    const ladron = cardOf(player.id, 'ladron_de_reliquias');
    if (ladron) {
      addEvent(
        4,
        'card_resolved',
        player.id,
        `${player.name} juega Ladrón de Reliquias: si saquea un Santuario, ganará +1 Corona extra.`,
        { cardId: 'ladron_de_reliquias' },
      );
    }
    const relampago = cardOf(player.id, 'saqueo_relampago');
    if (relampago) {
      const targetHex = relampago.card.targetHex!;
      addEvent(
        4,
        'card_resolved',
        player.id,
        `${player.name} juega Saqueo Relámpago sobre ${hexLabel(targetHex)}: su Saqueo ignora la adyacencia.`,
        { cardId: 'saqueo_relampago', targetHex },
      );
    }
  }

  const vpAtP4Start: Record<string, number> = {};
  for (const p of working.players) vpAtP4Start[p.id] = p.vp;

  const cancelledRaidOrders = new Set<string>();
  for (const player of working.players) {
    let remainingCancels = raidCancelCounts.get(player.id) ?? 0;
    const orders = ordersByPlayer.get(player.id) ?? [];
    orders.forEach((order, idx) => {
      if (remainingCancels > 0 && order.type === 'raid') {
        cancelledRaidOrders.add(`${player.id}|${idx}`);
        remainingCancels--;
      }
    });
  }

  const bountyPaid = new Set<string>();
  const ladronPaid = new Set<string>();

  for (const player of working.players) {
    const orders = ordersByPlayer.get(player.id) ?? [];
    for (let idx = 0; idx < orders.length; idx++) {
      const order = orders[idx];
      if (order.type !== 'raid') continue;
      const targetHex = order.targetHex;
      const cell = working.hexes[targetHex];
      if (!cell) continue;

      if (cancelledRaidOrders.has(`${player.id}|${idx}`)) {
        addEvent(
          4,
          'raid_cancelled',
          player.id,
          `El Saqueo de ${player.name} sobre ${hexLabel(targetHex)} queda cancelado por Falsa Alarma.`,
          { targetHex },
        );
        continue;
      }

      // Raids check the current owner after Phase 3.
      if (cell.ownerId === null || cell.ownerId === player.id) {
        const narrative =
          cell.ownerId === player.id
            ? `El Saqueo de ${player.name} sobre ${hexLabel(targetHex)} se desvanece: ahora el hex es suyo.`
            : `El Saqueo de ${player.name} sobre ${hexLabel(targetHex)} se desvanece: ya no tiene dueño enemigo.`;
        addEvent(4, 'raid_fizzled', player.id, narrative, { targetHex });
        continue;
      }

      if (fortifiedHexes.has(targetHex)) {
        addEvent(
          4,
          'raid_blocked',
          player.id,
          `El Saqueo de ${player.name} sobre ${hexLabel(targetHex)} es bloqueado por la Fortificación.`,
          { targetHex, targetPlayerId: cell.ownerId },
        );
        continue;
      }

      const victimId = cell.ownerId;
      const victim = getPlayer(working, victimId)!;

      // Fairness edge case: steal eligibility uses the victim's VP at the
      // start of Phase 4, so two raiders hitting a 1-VP victim both gain 1
      // while the victim only loses 1. Extra Coronas come from the bank.
      const steal = (vpAtP4Start[victimId] ?? 0) >= 1 ? 1 : 0;
      const victimLoss = victim.vp > 0 ? 1 : 0;
      victim.vp -= victimLoss;
      if (steal > 0) player.vp += steal;

      let raidNarrative: string;
      if (steal > 0 && victimLoss > 0) {
        raidNarrative = `${player.name} saquea ${hexLabel(targetHex)} de ${victim.name}: roba 1 Corona.`;
      } else if (steal > 0) {
        raidNarrative = `${player.name} saquea ${hexLabel(targetHex)} de ${victim.name}: gana 1 Corona del banco (la víctima ya no tenía Coronas).`;
      } else {
        raidNarrative = `${player.name} saquea ${hexLabel(targetHex)} de ${victim.name}, pero no había Coronas que robar.`;
      }
      addEvent(4, 'raid_succeeded', player.id, raidNarrative, {
        targetHex,
        targetPlayerId: victimId,
        deltaVp: steal,
      });

      // Leader Bounty: +1 from the bank, max once per raider per round.
      if (
        leaderId !== null &&
        victimId === leaderId &&
        !bountyPaid.has(player.id)
      ) {
        bountyPaid.add(player.id);
        player.vp += 1;
        addEvent(
          4,
          'leader_bounty',
          player.id,
          `¡Recompensa del Líder! ${player.name} gana +1 Corona extra por saquear un hex de ${victim.name}.`,
          {
            targetHex,
            targetPlayerId: victimId,
            deltaVp: 1,
          },
        );
      }

      if (cell.terrain === 'shrine') {
        if (!cell.disrupted) {
          cell.disrupted = true;
          addEvent(
            4,
            'shrine_disrupted',
            player.id,
            `El Santuario en ${hexLabel(targetHex)} queda Profanado: no puntuará en la Fase 5.`,
            { targetHex, targetPlayerId: victimId },
          );
        }
        const ladron = cardOf(player.id, 'ladron_de_reliquias');
        if (ladron && !ladronPaid.has(player.id)) {
          ladronPaid.add(player.id);
          player.vp += 1;
          addEvent(
            4,
            'passive_scored',
            player.id,
            `Ladrón de Reliquias: ${player.name} gana +1 Corona extra por saquear ${hexLabel(targetHex)}.`,
            {
              targetHex,
              targetPlayerId: victimId,
              cardId: 'ladron_de_reliquias',
              deltaVp: 1,
            },
          );
        }
      }
    }
  }

  // -------------------------------------------------------------------------
  // Phase 5 — Puntuación, Robo y Victoria
  // -------------------------------------------------------------------------
  // 1) Relic Scoring
  for (const player of working.players) {
    for (const cell of listHexes(working)) {
      if (
        cell.ownerId === player.id &&
        cell.terrain === 'shrine' &&
        !cell.disrupted
      ) {
        player.vp += 1;
        addEvent(
          5,
          'relic_scored',
          player.id,
          `${player.name} controla el Santuario en ${hexLabel(cell.id)} y gana +1 Corona.`,
          { targetHex: cell.id, deltaVp: 1 },
        );
      }
    }
  }

  // 2) Territorio Bonus (Dominio) — Pacto Roto blocks its target.
  const pactoBlocked = new Set<string>();
  for (const player of working.players) {
    const entry = cardOf(player.id, 'pacto_roto');
    if (!entry) continue;
    const targetId = entry.card.targetPlayerId!;
    pactoBlocked.add(targetId);
    addEvent(
      5,
      'card_resolved',
      player.id,
      `${player.name} juega Pacto Roto contra ${pname(targetId)}: no podrá ganar el bonus de Dominio.`,
      { cardId: 'pacto_roto', targetPlayerId: targetId },
    );
  }
  const hexCounts: Record<string, number> = {};
  for (const p of working.players) hexCounts[p.id] = 0;
  for (const cell of listHexes(working)) {
    if (cell.ownerId && hexCounts[cell.ownerId] !== undefined) {
      hexCounts[cell.ownerId]++;
    }
  }
  let maxHexCount = -1;
  for (const p of working.players) {
    maxHexCount = Math.max(maxHexCount, hexCounts[p.id] ?? 0);
  }
  const topHexPlayers = working.players.filter(
    (p) => (hexCounts[p.id] ?? 0) === maxHexCount,
  );
  if (topHexPlayers.length === 1 && maxHexCount > 0) {
    const top = topHexPlayers[0];
    if (pactoBlocked.has(top.id)) {
      addEvent(
        5,
        'dominio_blocked',
        top.id,
        `${top.name} tendría el Dominio (${maxHexCount} hexes), pero Pacto Roto se lo impide.`,
        { amount: maxHexCount },
      );
    } else {
      top.vp += 1;
      addEvent(
        5,
        'dominio_scored',
        top.id,
        `${top.name} gana el Dominio (+1 Corona) con ${maxHexCount} hexes.`,
        { deltaVp: 1, amount: maxHexCount },
      );
    }
  }

  // 3) Passive Card Triggers (end-of-round bonuses).
  const revealPairs: Array<{ viewerId: string; targetId: string }> = [];
  for (const player of working.players) {
    const entry = cardByPlayer.get(player.id);
    if (!entry) continue;
    const cardId = entry.card.cardId;
    if (cardId === 'traicion') {
      const targetId = entry.card.targetPlayerId!;
      addEvent(
        5,
        'card_resolved',
        player.id,
        `${player.name} juega Traición contra ${pname(targetId)}.`,
        { cardId, targetPlayerId: targetId },
      );
      if (marchedShrinePlayers.has(targetId)) {
        player.vp += 2;
        addEvent(
          5,
          'passive_scored',
          player.id,
          `Traición: ${pname(targetId)} marchó hacia un Santuario; ${player.name} gana +2 Coronas.`,
          { cardId, targetPlayerId: targetId, deltaVp: 2 },
        );
      } else {
        addEvent(
          5,
          'card_resolved',
          player.id,
          `Traición no se activa: ${pname(targetId)} no marchó hacia ningún Santuario.`,
          { cardId, targetPlayerId: targetId },
        );
      }
    } else if (cardId === 'tributo_secreto') {
      addEvent(
        5,
        'card_resolved',
        player.id,
        `${player.name} juega Tributo Secreto.`,
        { cardId },
      );
      if (!lostHexThisRound.has(player.id)) {
        player.vp += 1;
        addEvent(
          5,
          'passive_scored',
          player.id,
          `Tributo Secreto: ${player.name} no perdió ningún hex y gana +1 Corona.`,
          { cardId, deltaVp: 1 },
        );
      } else {
        addEvent(
          5,
          'card_resolved',
          player.id,
          `Tributo Secreto no se activa: ${player.name} perdió territorio este round.`,
          { cardId },
        );
      }
    } else if (cardId === 'espia_real') {
      const targetId = entry.card.targetPlayerId!;
      addEvent(
        5,
        'card_resolved',
        player.id,
        `${player.name} juega Espía Real contra ${pname(targetId)}: roba +1 carta extra y verá su mano la próxima ronda.`,
        { cardId, targetPlayerId: targetId },
      );
      const drawn = drawCard(working);
      if (drawn) {
        player.hand.push(drawn);
        addEvent(
          5,
          'extra_draw',
          player.id,
          `${player.name} roba 1 carta extra gracias a Espía Real.`,
          { cardId, targetPlayerId: targetId, amount: 1 },
        );
      } else {
        addEvent(
          5,
          'card_resolved',
          player.id,
          `Espía Real no puede robar: no quedan cartas en el mazo.`,
          { cardId, targetPlayerId: targetId },
        );
      }
      revealPairs.push({ viewerId: player.id, targetId });
    }
  }

  // 4) Victory Check + tie-breakers.
  const relicsOwned: Record<string, number> = {};
  for (const p of working.players) relicsOwned[p.id] = 0;
  for (const cell of listHexes(working)) {
    if (
      cell.terrain === 'shrine' &&
      cell.ownerId &&
      relicsOwned[cell.ownerId] !== undefined
    ) {
      relicsOwned[cell.ownerId]++;
    }
  }
  const eligible = working.players.filter(
    (p) => p.vp >= 12 || relicsOwned[p.id] >= 3,
  );
  let winnerId: string | null = null;
  let suddenDeathTriggered = false;

  if (eligible.length === 0) {
    addEvent(
      5,
      'victory_check',
      'system',
      `Nadie alcanza aún la victoria (12 Coronas o 3 Reliquias).`,
      {},
    );
  } else if (eligible.length === 1) {
    winnerId = eligible[0].id;
    addEvent(
      5,
      'victory_check',
      winnerId,
      `${eligible[0].name} cumple la condición de victoria (${eligible[0].vp} Coronas, ${relicsOwned[winnerId]} Reliquias).`,
      {},
    );
  } else {
    const keyOf = (p: PlayerState): [number, number, number] => [
      p.vp,
      relicsOwned[p.id],
      hexCounts[p.id] ?? 0,
    ];
    const compare = (
      a: [number, number, number],
      b: [number, number, number],
    ): number => {
      if (a[0] !== b[0]) return a[0] - b[0];
      if (a[1] !== b[1]) return a[1] - b[1];
      return a[2] - b[2];
    };
    let best = keyOf(eligible[0]);
    for (const p of eligible) {
      const key = keyOf(p);
      if (compare(key, best) > 0) best = key;
    }
    const finalists = eligible.filter(
      (p) => compare(keyOf(p), best) === 0,
    );
    const eligibleNames = eligible.map((p) => p.name).join(', ');
    if (finalists.length === 1) {
      winnerId = finalists[0].id;
      addEvent(
        5,
        'victory_check',
        winnerId,
        `${eligibleNames} cumplen la condición de victoria; ${finalists[0].name} gana el desempate (${finalists[0].vp} Coronas, ${relicsOwned[winnerId]} Reliquias, ${hexCounts[winnerId] ?? 0} hexes).`,
        {},
      );
    } else {
      suddenDeathTriggered = true;
      addEvent(
        5,
        'victory_check',
        'system',
        `${eligibleNames} cumplen la condición de victoria y siguen empatados tras los desempates.`,
        {},
      );
    }
  }

  if (winnerId !== null) {
    const champ = getPlayer(working, winnerId)!;
    working.status = 'finished';
    working.winnerId = winnerId;
    working.finishedRound = round;
    working.round = round;
    working.suddenDeath = state.suddenDeath;
    working.revealedHands = {};
    addEvent(
      5,
      'match_finished',
      winnerId,
      `¡${champ.name} gana la partida con ${champ.vp} Coronas y ${relicsOwned[winnerId]} Reliquias!`,
      { targetPlayerId: winnerId },
    );
  } else {
    if (suddenDeathTriggered) {
      addEvent(
        5,
        'sudden_death',
        'system',
        `¡Empate en la cima! Se jugará una ronda extra de Muerte Súbita.`,
        {},
      );
    }
    working.suddenDeath = state.suddenDeath || suddenDeathTriggered;
    working.status = 'active';
    working.winnerId = null;
    working.finishedRound = null;

    // 5) Card Draw: 1 base + 1 if owning a Gold Mine (capped at max hand 4).
    for (const player of working.players) {
      const heldMine = listHexes(working).some(
        (cell) => cell.ownerId === player.id && cell.terrain === 'mine',
      );
      let remainingDraws = 1 + (heldMine ? 1 : 0);
      let drawnCount = 0;
      while (remainingDraws > 0 && player.hand.length < 4) {
        const drawn = drawCard(working);
        if (!drawn) break;
        player.hand.push(drawn);
        drawnCount++;
        remainingDraws--;
      }
      if (drawnCount > 0) {
        const mineNote =
          heldMine && drawnCount > 1 ? ' (+1 por Mina de Oro)' : '';
        addEvent(
          5,
          'card_drawn',
          player.id,
          `${player.name} roba ${drawnCount} carta${drawnCount === 1 ? '' : 's'}${mineNote}.`,
          { amount: drawnCount },
        );
      }
    }

    // Persist Espía Real reveals for the next round (final hands after draws).
    const nextReveals: Record<string, Record<string, CardId[]>> = {};
    for (const pair of revealPairs) {
      const target = getPlayer(working, pair.targetId);
      if (!target) continue;
      if (!nextReveals[pair.viewerId]) nextReveals[pair.viewerId] = {};
      nextReveals[pair.viewerId][pair.targetId] = [...target.hand];
    }
    working.revealedHands = nextReveals;
    working.round = round + 1;
  }

  const summaryEs = buildSummaryEs(
    round,
    events,
    working,
    winnerId,
    suddenDeathTriggered,
  );
  return { nextState: working, events, summaryEs };
}

/** Compact Spanish WhatsApp-ready summary with highlights + Coronas scoreboard. */
function buildSummaryEs(
  round: number,
  events: RoundEvent[],
  finalState: GameState,
  winnerId: string | null,
  suddenDeath: boolean,
): string {
  const lines: string[] = [];
  lines.push(`Ronda ${round} resuelta — Coronas y Traiciones`);

  const highlightTypes: RoundEventType[] = [
    'hex_captured',
    'march_ambushed',
    'ambush_reward',
    'raid_blocked',
    'raid_succeeded',
    'leader_bounty',
    'relic_scored',
    'dominio_scored',
    'dominio_blocked',
    'passive_scored',
  ];
  const highlights = events.filter((ev) =>
    highlightTypes.includes(ev.type),
  );
  const maxLines = 8;
  for (const ev of highlights.slice(0, maxLines)) {
    lines.push(`• ${ev.narrativeEs}`);
  }
  if (highlights.length > maxLines) {
    lines.push(`• … y ${highlights.length - maxLines} incidencia(s) más.`);
  }

  lines.push('');
  lines.push(
    `Coronas: ${finalState.players.map((p) => `${p.name} ${p.vp}`).join(' · ')}`,
  );

  if (winnerId !== null) {
    const champ = finalState.players.find((p) => p.id === winnerId);
    if (champ) {
      lines.push(`🏆 Ganador: ${champ.name} (${champ.vp} Coronas)`);
    }
  } else if (suddenDeath) {
    lines.push('⚔️ Empate total: ¡Muerte Súbita!');
  } else {
    const leaderId = getLeaderId(finalState);
    const leader = leaderId
      ? finalState.players.find((p) => p.id === leaderId)
      : undefined;
    if (leader) {
      lines.push(`👑 Líder: ${leader.name} (${leader.vp} Coronas)`);
    }
  }

  return lines.join('\n');
}
