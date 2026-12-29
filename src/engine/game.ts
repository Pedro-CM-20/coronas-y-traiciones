import { ALL_HEX_IDS, DESERT_HEX, generateIsland, getNeighbors, nextRng } from './board';
import type {
  BattleVolley,
  BotTurnEvent,
  GameState,
  HexId,
  PlayerState,
  PlayerVP,
  ProductionEvent,
  Resources,
  ResourceType,
} from './types';

export const RECRUIT_COST: Resources = { wood: 1, wheat: 1, ore: 0 };
export const CASTLE_COST: Resources = { wood: 2, wheat: 0, ore: 2 };
export const TARGET_VP = 10;
export const BIGGEST_ARMY_MIN = 8;

const STARTING_HEXES: Record<number, HexId[]> = {
  0: ['0,0', '3,0'],
  1: ['0,2', '1,3'],
  2: ['4,2', '3,3'],
  3: ['4,0', '1,0'],
};

const RESOURCE_TYPES: ResourceType[] = ['wood', 'wheat', 'ore'];

const RESOURCE_LABEL_ES: Record<ResourceType, string> = {
  wood: 'madera',
  wheat: 'trigo',
  ore: 'hierro',
};

function getActivePlayer(state: GameState): PlayerState {
  const player = state.players.find((p) => p.seat === state.currentSeat);
  if (!player) {
    throw new Error(`No player found for seat ${state.currentSeat}`);
  }
  return player;
}

function updatePlayerResources(
  players: PlayerState[],
  playerId: string,
  updater: (res: Resources) => Resources,
): PlayerState[] {
  return players.map((p) => (p.id === playerId ? { ...p, resources: updater(p.resources) } : p));
}

function rollDie(rngState: number): { value: number; nextState: number } {
  const step = nextRng(rngState);
  return { value: Math.floor(step.value * 6) + 1, nextState: step.nextState };
}

function rollDiceList(count: number, rngState: number): { dice: number[]; rngState: number } {
  const dice: number[] = [];
  let state = rngState;
  for (let i = 0; i < count; i++) {
    const r = rollDie(state);
    dice.push(r.value);
    state = r.nextState;
  }
  dice.sort((a, b) => b - a);
  return { dice, rngState: state };
}

function assertActivePhase(state: GameState, phase: GameState['phase']): void {
  if (state.status !== 'active') {
    throw new Error('Game is already finished');
  }
  if (state.phase !== phase) {
    throw new Error(`Invalid phase: expected "${phase}", got "${state.phase}"`);
  }
}

export function canAfford(res: Resources, cost: Resources): boolean {
  return res.wood >= cost.wood && res.wheat >= cost.wheat && res.ore >= cost.ore;
}

export function createInitialState(
  seed: number,
  players: Array<Pick<PlayerState, 'id' | 'name' | 'seat'>>,
): GameState {
  if (players.length !== 4) {
    throw new Error(`Expected 4 players, got ${players.length}`);
  }
  const { hexes, rngState } = generateIsland(seed);
  const playerStates: PlayerState[] = [...players]
    .sort((a, b) => a.seat - b.seat)
    .map((p) => ({
      id: p.id,
      name: p.name,
      seat: p.seat,
      resources: { wood: 1, wheat: 1, ore: 1 },
    }));

  for (const player of playerStates) {
    const startIds = STARTING_HEXES[player.seat];
    if (!startIds) {
      throw new Error(`Invalid player seat: ${player.seat}`);
    }
    for (const hexId of startIds) {
      hexes[hexId] = {
        ...hexes[hexId],
        ownerId: player.id,
        troops: 2,
        hasCastle: false,
      };
    }
  }

  return {
    seed,
    turnNumber: 1,
    currentSeat: 0,
    phase: 'roll',
    status: 'active',
    winnerId: null,
    targetVp: TARGET_VP,
    robberHex: DESERT_HEX,
    lastDice: null,
    players: playerStates,
    hexes,
    rngState,
  };
}

export function getTotalTroops(state: GameState, playerId: string): number {
  let total = 0;
  for (const id of ALL_HEX_IDS) {
    const hex = state.hexes[id];
    if (hex.ownerId === playerId) {
      total += hex.troops;
    }
  }
  return total;
}

export function getBiggestArmyOwner(state: GameState): string | null {
  let bestId: string | null = null;
  let bestCount = BIGGEST_ARMY_MIN - 1;
  let tied = false;

  for (const player of state.players) {
    const count = getTotalTroops(state, player.id);
    if (count > bestCount) {
      bestCount = count;
      bestId = player.id;
      tied = false;
    } else if (count === bestCount && bestCount >= BIGGEST_ARMY_MIN) {
      tied = true;
    }
  }

  return tied ? null : bestId;
}

export function getPlayerVP(state: GameState, playerId: string): PlayerVP {
  let hexes = 0;
  let castles = 0;
  for (const id of ALL_HEX_IDS) {
    const hex = state.hexes[id];
    if (hex.ownerId === playerId) {
      hexes += 1;
      if (hex.hasCastle) {
        castles += 1;
      }
    }
  }
  const biggestArmy = getBiggestArmyOwner(state) === playerId ? 2 : 0;
  return {
    total: hexes + castles + biggestArmy,
    hexes,
    castles,
    biggestArmy,
  };
}

export function checkVictory(state: GameState): GameState {
  if (state.status === 'finished') {
    return state;
  }
  const active = getActivePlayer(state);
  if (getPlayerVP(state, active.id).total >= state.targetVp) {
    return { ...state, status: 'finished', winnerId: active.id };
  }
  for (const player of state.players) {
    if (player.id === active.id) continue;
    if (getPlayerVP(state, player.id).total >= state.targetVp) {
      return { ...state, status: 'finished', winnerId: player.id };
    }
  }
  return state;
}

export function rollDice(state: GameState): {
  nextState: GameState;
  dice: [number, number];
  sum: number;
  produced: ProductionEvent[];
} {
  assertActivePhase(state, 'roll');
  const d1 = rollDie(state.rngState);
  const d2 = rollDie(d1.nextState);
  const dice: [number, number] = [d1.value, d2.value];
  const sum = dice[0] + dice[1];

  if (sum === 7) {
    return {
      nextState: {
        ...state,
        phase: 'robber',
        lastDice: dice,
        rngState: d2.nextState,
      },
      dice,
      sum,
      produced: [],
    };
  }

  let players = state.players;
  const produced: ProductionEvent[] = [];

  for (const id of ALL_HEX_IDS) {
    const hex = state.hexes[id];
    if (
      hex.terrain === 'desert' ||
      hex.number !== sum ||
      !hex.ownerId ||
      hex.id === state.robberHex
    ) {
      continue;
    }
    const amount = hex.hasCastle ? 2 : 1;
    const resource = hex.terrain;
    players = updatePlayerResources(players, hex.ownerId, (res) => ({
      ...res,
      [resource]: res[resource] + amount,
    }));
    produced.push({
      playerId: hex.ownerId,
      hexId: hex.id,
      resource,
      amount,
    });
  }

  return {
    nextState: {
      ...state,
      players,
      phase: 'action',
      lastDice: dice,
      rngState: d2.nextState,
    },
    dice,
    sum,
    produced,
  };
}

export function moveRobber(
  state: GameState,
  targetHex: HexId,
): {
  nextState: GameState;
  stolenResource: ResourceType | null;
  victimId: string | null;
} {
  assertActivePhase(state, 'robber');
  const target = state.hexes[targetHex];
  if (!target) {
    throw new Error(`Invalid hex: ${targetHex}`);
  }
  if (targetHex === state.robberHex) {
    throw new Error('Robber must move to a different hex');
  }

  const active = getActivePlayer(state);
  let rngState = state.rngState;
  let players = state.players;
  let stolenResource: ResourceType | null = null;
  let victimId: string | null = null;

  if (target.ownerId && target.ownerId !== active.id) {
    const victim = state.players.find((p) => p.id === target.ownerId);
    if (victim) {
      const pool: ResourceType[] = [];
      for (const rt of RESOURCE_TYPES) {
        for (let i = 0; i < victim.resources[rt]; i++) {
          pool.push(rt);
        }
      }
      if (pool.length > 0) {
        const pick = nextRng(rngState);
        rngState = pick.nextState;
        const chosen = pool[Math.floor(pick.value * pool.length)];
        stolenResource = chosen;
        victimId = victim.id;
        players = updatePlayerResources(players, victim.id, (res) => ({
          ...res,
          [chosen]: res[chosen] - 1,
        }));
        players = updatePlayerResources(players, active.id, (res) => ({
          ...res,
          [chosen]: res[chosen] + 1,
        }));
      }
    }
  }

  return {
    nextState: {
      ...state,
      robberHex: targetHex,
      phase: 'action',
      players,
      rngState,
    },
    stolenResource,
    victimId,
  };
}

export function recruitTroop(state: GameState, hexId: HexId): GameState {
  assertActivePhase(state, 'action');
  const active = getActivePlayer(state);
  const hex = state.hexes[hexId];
  if (!hex || hex.ownerId !== active.id) {
    throw new Error(`Cannot recruit on hex ${hexId}: not owned by active player`);
  }
  if (!canAfford(active.resources, RECRUIT_COST)) {
    throw new Error('Not enough resources to recruit a troop');
  }
  const players = updatePlayerResources(state.players, active.id, (res) => ({
    wood: res.wood - RECRUIT_COST.wood,
    wheat: res.wheat - RECRUIT_COST.wheat,
    ore: res.ore - RECRUIT_COST.ore,
  }));
  const hexes = {
    ...state.hexes,
    [hexId]: { ...hex, troops: hex.troops + 1 },
  };
  return checkVictory({ ...state, players, hexes });
}

export function upgradeCastle(state: GameState, hexId: HexId): GameState {
  assertActivePhase(state, 'action');
  const active = getActivePlayer(state);
  const hex = state.hexes[hexId];
  if (!hex || hex.ownerId !== active.id) {
    throw new Error(`Cannot upgrade hex ${hexId}: not owned by active player`);
  }
  if (hex.hasCastle) {
    throw new Error(`Hex ${hexId} already has a castle`);
  }
  if (!canAfford(active.resources, CASTLE_COST)) {
    throw new Error('Not enough resources to build a castle');
  }
  const players = updatePlayerResources(state.players, active.id, (res) => ({
    wood: res.wood - CASTLE_COST.wood,
    wheat: res.wheat - CASTLE_COST.wheat,
    ore: res.ore - CASTLE_COST.ore,
  }));
  const hexes = {
    ...state.hexes,
    [hexId]: { ...hex, hasCastle: true },
  };
  return checkVictory({ ...state, players, hexes });
}

export function bankTrade(state: GameState, give: ResourceType, receive: ResourceType): GameState {
  assertActivePhase(state, 'action');
  if (give === receive) {
    throw new Error('Cannot trade a resource for itself');
  }
  const active = getActivePlayer(state);
  if (active.resources[give] < 3) {
    throw new Error(`Not enough ${give} to trade 3:1`);
  }
  const players = updatePlayerResources(state.players, active.id, (res) => ({
    ...res,
    [give]: res[give] - 3,
    [receive]: res[receive] + 1,
  }));
  return { ...state, players };
}

export function moveTroops(
  state: GameState,
  fromHex: HexId,
  toHex: HexId,
  amount: number,
): GameState {
  assertActivePhase(state, 'action');
  const active = getActivePlayer(state);
  const origin = state.hexes[fromHex];
  const target = state.hexes[toHex];
  if (!origin || !target) {
    throw new Error('Invalid source or target hex');
  }
  if (!getNeighbors(fromHex).includes(toHex)) {
    throw new Error(`Hexes ${fromHex} and ${toHex} are not adjacent`);
  }
  if (origin.ownerId !== active.id) {
    throw new Error(`Origin hex ${fromHex} is not owned by active player`);
  }
  if (target.ownerId !== null && target.ownerId !== active.id) {
    throw new Error(`Target hex ${toHex} is owned by an enemy; use attackVolley`);
  }
  if (!Number.isInteger(amount) || amount < 1 || amount > origin.troops - 1) {
    throw new Error(`Invalid troop move amount: ${amount}`);
  }
  const hexes = {
    ...state.hexes,
    [fromHex]: { ...origin, troops: origin.troops - amount },
    [toHex]: {
      ...target,
      ownerId: active.id,
      troops: target.troops + amount,
    },
  };
  return checkVictory({ ...state, hexes });
}

export function attackVolley(
  state: GameState,
  fromHex: HexId,
  toHex: HexId,
): { nextState: GameState; battle: BattleVolley } {
  assertActivePhase(state, 'action');
  const active = getActivePlayer(state);
  const origin = state.hexes[fromHex];
  const target = state.hexes[toHex];
  if (!origin || !target) {
    throw new Error('Invalid source or target hex');
  }
  if (!getNeighbors(fromHex).includes(toHex)) {
    throw new Error(`Hexes ${fromHex} and ${toHex} are not adjacent`);
  }
  if (origin.ownerId !== active.id) {
    throw new Error(`Origin hex ${fromHex} is not owned by active player`);
  }
  if (origin.troops < 2) {
    throw new Error(`Origin hex ${fromHex} needs at least 2 troops to attack`);
  }
  if (!target.ownerId || target.ownerId === active.id) {
    throw new Error(`Target hex ${toHex} must belong to an enemy`);
  }
  if (target.troops < 1) {
    throw new Error(`Target hex ${toHex} has no defending troops`);
  }

  const attCount = Math.min(3, origin.troops - 1);
  const defCount = Math.min(2, target.troops);

  const attRoll = rollDiceList(attCount, state.rngState);
  const defRoll = rollDiceList(defCount, attRoll.rngState);

  const attackerDice = attRoll.dice;
  const defenderDice = [...defRoll.dice];
  const defenderCastleBonus = target.hasCastle;
  if (defenderCastleBonus && defenderDice.length > 0) {
    defenderDice[0] = Math.min(6, defenderDice[0] + 1);
  }

  let attackerLosses = 0;
  let defenderLosses = 0;
  const pairs = Math.min(attackerDice.length, defenderDice.length);
  for (let i = 0; i < pairs; i++) {
    if (attackerDice[i] > defenderDice[i]) {
      defenderLosses += 1;
    } else {
      attackerLosses += 1;
    }
  }

  const remainingOrigin = origin.troops - attackerLosses;
  const remainingTarget = target.troops - defenderLosses;
  const conquered = remainingTarget <= 0;

  let nextOriginTroops = remainingOrigin;
  let nextTargetTroops = remainingTarget;
  let nextTargetOwner = target.ownerId;

  if (conquered) {
    const moveIn = Math.min(remainingOrigin - 1, Math.max(1, attackerDice.length));
    nextOriginTroops = remainingOrigin - moveIn;
    nextTargetTroops = moveIn;
    nextTargetOwner = active.id;
  }

  const battle: BattleVolley = {
    fromHex,
    toHex,
    attackerId: active.id,
    defenderId: target.ownerId,
    attackerDice,
    defenderDice,
    defenderCastleBonus,
    attackerLosses,
    defenderLosses,
    conquered,
  };

  const hexes = {
    ...state.hexes,
    [fromHex]: { ...origin, troops: nextOriginTroops },
    [toHex]: {
      ...target,
      ownerId: nextTargetOwner,
      troops: nextTargetTroops,
    },
  };

  const nextState = checkVictory({
    ...state,
    hexes,
    rngState: defRoll.rngState,
  });

  return { nextState, battle };
}

export function resolveFullBattle(
  state: GameState,
  fromHex: HexId,
  toHex: HexId,
): { nextState: GameState; volleys: BattleVolley[] } {
  const active = getActivePlayer(state);
  let current = state;
  const volleys: BattleVolley[] = [];

  for (let safety = 0; safety < 200; safety++) {
    if (current.status !== 'active') break;
    const origin = current.hexes[fromHex];
    const target = current.hexes[toHex];
    if (!origin || !target) break;
    if (origin.ownerId !== active.id || origin.troops < 2) break;
    if (!target.ownerId || target.ownerId === active.id) break;

    const result = attackVolley(current, fromHex, toHex);
    current = result.nextState;
    volleys.push(result.battle);
    if (result.battle.conquered) break;
  }

  return { nextState: current, volleys };
}

export function endTurn(state: GameState): GameState {
  if (state.status !== 'active') {
    return state;
  }
  return {
    ...state,
    currentSeat: (state.currentSeat + 1) % state.players.length,
    turnNumber: state.turnNumber + 1,
    phase: 'roll',
  };
}

function pipValue(num: number | null): number {
  if (num === null) return 0;
  return 6 - Math.abs(7 - num);
}

function pickBestRobberTarget(state: GameState, activeId: string): HexId {
  const leader = [...state.players]
    .filter((p) => p.id !== activeId)
    .sort((a, b) => getPlayerVP(state, b.id).total - getPlayerVP(state, a.id).total)[0];

  let bestHex: HexId | null = null;
  let bestScore = -1;

  for (const id of ALL_HEX_IDS) {
    if (id === state.robberHex) continue;
    const hex = state.hexes[id];
    if (!hex.ownerId || hex.ownerId === activeId) continue;
    const ownerBonus = leader && hex.ownerId === leader.id ? 20 : 0;
    const castleBonus = hex.hasCastle ? 6 : 0;
    const score = ownerBonus + castleBonus + pipValue(hex.number);
    if (score > bestScore) {
      bestScore = score;
      bestHex = id;
    }
  }

  if (bestHex) return bestHex;
  const fallback = ALL_HEX_IDS.find((id) => id !== state.robberHex);
  return fallback ?? state.robberHex;
}

function pickBotTrade(res: Resources): { give: ResourceType; receive: ResourceType } | null {
  const surplus = RESOURCE_TYPES.find((rt) => res[rt] >= 3);
  if (!surplus) return null;

  // Prefer trading toward a castle if close, else toward recruiting
  const castleMissing = RESOURCE_TYPES.filter(
    (rt) => rt !== surplus && res[rt] < CASTLE_COST[rt],
  );
  if (castleMissing.length > 0 && res[surplus] - 3 >= CASTLE_COST[surplus]) {
    return { give: surplus, receive: castleMissing[0] };
  }
  const recruitMissing = RESOURCE_TYPES.filter(
    (rt) => rt !== surplus && res[rt] < RECRUIT_COST[rt],
  );
  if (recruitMissing.length > 0 && res[surplus] - 3 >= RECRUIT_COST[surplus]) {
    return { give: surplus, receive: recruitMissing[0] };
  }
  // If overflowing (>=4), turn surplus into lowest resource
  if (res[surplus] >= 4) {
    const lowest = [...RESOURCE_TYPES]
      .filter((rt) => rt !== surplus)
      .sort((a, b) => res[a] - res[b])[0];
    if (lowest) {
      return { give: surplus, receive: lowest };
    }
  }
  return null;
}

export function runBotTurn(state: GameState): { nextState: GameState; log: BotTurnEvent[] } {
  const log: BotTurnEvent[] = [];
  let current = state;
  const active = getActivePlayer(current);

  if (current.status !== 'active') {
    return { nextState: current, log };
  }

  // 1. Roll dice
  if (current.phase === 'roll') {
    const roll = rollDice(current);
    current = roll.nextState;
    log.push({
      kind: 'roll',
      dice: roll.dice,
      textEs: `${active.name} tiró ${roll.dice[0]}+${roll.dice[1]}=${roll.sum}.`,
    });
  }

  // 2. Move robber if rolled 7
  if (current.phase === 'robber') {
    const targetHex = pickBestRobberTarget(current, active.id);
    const rob = moveRobber(current, targetHex);
    current = rob.nextState;
    const stealText = rob.stolenResource
      ? ` y robó 1 ${RESOURCE_LABEL_ES[rob.stolenResource]}`
      : '';
    log.push({
      kind: 'robber',
      hexId: targetHex,
      textEs: `${active.name} movió al ladrón a ${targetHex}${stealText}.`,
    });
  }

  // 3. Opportunistic 3:1 trades
  for (let t = 0; t < 4 && current.status === 'active'; t++) {
    const me = getActivePlayer(current);
    const trade = pickBotTrade(me.resources);
    if (!trade) break;
    current = bankTrade(current, trade.give, trade.receive);
    log.push({
      kind: 'trade',
      textEs: `${active.name} cambió 3 ${RESOURCE_LABEL_ES[trade.give]} por 1 ${RESOURCE_LABEL_ES[trade.receive]}.`,
    });
  }

  // 4. Upgrade castle(s) when affordable
  while (current.status === 'active') {
    const me = getActivePlayer(current);
    if (!canAfford(me.resources, CASTLE_COST)) break;
    const candidates = ALL_HEX_IDS
      .map((id) => current.hexes[id])
      .filter((h) => h.ownerId === me.id && !h.hasCastle)
      .sort((a, b) => pipValue(b.number) - pipValue(a.number));
    if (candidates.length === 0) break;
    const chosen = candidates[0];
    current = upgradeCastle(current, chosen.id);
    log.push({
      kind: 'upgrade',
      hexId: chosen.id,
      textEs: `${active.name} construyó un castillo en ${chosen.id}.`,
    });
  }

  // 5. Recruit troops on border hexes
  while (current.status === 'active') {
    const me = getActivePlayer(current);
    if (!canAfford(me.resources, RECRUIT_COST)) break;
    const owned = ALL_HEX_IDS
      .map((id) => current.hexes[id])
      .filter((h) => h.ownerId === me.id);
    if (owned.length === 0) break;
    owned.sort((a, b) => {
      const score = (id: HexId): number => {
        const neighbors = getNeighbors(id).map((n) => current.hexes[n]);
        const enemyAdj = neighbors.some((n) => n.ownerId && n.ownerId !== me.id) ? 20 : 0;
        const neutralAdj = neighbors.some((n) => n.ownerId === null) ? 10 : 0;
        return enemyAdj + neutralAdj + pipValue(current.hexes[id].number);
      };
      return score(b.id) - score(a.id);
    });
    const chosen = owned[0];
    current = recruitTroop(current, chosen.id);
    log.push({
      kind: 'recruit',
      hexId: chosen.id,
      textEs: `${active.name} reclutó 1 tropa en ${chosen.id}.`,
    });
  }

  // 6. Expand into adjacent neutral hexes
  for (let m = 0; m < 10 && current.status === 'active'; m++) {
    const me = getActivePlayer(current);
    let moved = false;
    const origins = ALL_HEX_IDS
      .map((id) => current.hexes[id])
      .filter((h) => h.ownerId === me.id && h.troops >= 2)
      .sort((a, b) => b.troops - a.troops);

    for (const origin of origins) {
      const neutralNeighbors = getNeighbors(origin.id)
        .map((n) => current.hexes[n])
        .filter((n) => n.ownerId === null)
        .sort((a, b) => pipValue(b.number) - pipValue(a.number));
      if (neutralNeighbors.length === 0) continue;
      const target = neutralNeighbors[0];
      const amount = origin.troops - 1;
      current = moveTroops(current, origin.id, target.id, amount);
      log.push({
        kind: 'move',
        fromHex: origin.id,
        toHex: target.id,
        textEs: `${active.name} conquistó el hex neutral ${target.id} con ${amount} tropas.`,
      });
      moved = true;
      break;
    }
    if (!moved) break;
  }

  // 7. Attack weaker adjacent enemy hexes
  for (let a = 0; a < 12 && current.status === 'active'; a++) {
    const me = getActivePlayer(current);
    let bestOrigin: HexId | null = null;
    let bestTarget: HexId | null = null;
    let bestAdv = 0;

    for (const id of ALL_HEX_IDS) {
      const origin = current.hexes[id];
      if (origin.ownerId !== me.id || origin.troops < 3) continue;
      for (const nId of getNeighbors(id)) {
        const target = current.hexes[nId];
        if (!target.ownerId || target.ownerId === me.id) continue;
        const threshold = target.troops + (target.hasCastle ? 2 : 1);
        const adv = origin.troops - threshold;
        if (adv >= 0 && adv + (target.hasCastle ? 1 : 0) > bestAdv - 0.1) {
          bestAdv = adv + (target.hasCastle ? 1 : 0);
          bestOrigin = id;
          bestTarget = nId;
        }
      }
    }

    if (!bestOrigin || !bestTarget) break;
    const res = attackVolley(current, bestOrigin, bestTarget);
    current = res.nextState;
    log.push({
      kind: 'attack',
      fromHex: bestOrigin,
      toHex: bestTarget,
      battle: res.battle,
      textEs: res.battle.conquered
        ? `${active.name} conquistó ${bestTarget} desde ${bestOrigin}.`
        : `${active.name} atacó ${bestTarget} desde ${bestOrigin} (${res.battle.attackerLosses}-${res.battle.defenderLosses}).`,
    });
  }

  // 8. End turn if game is still active
  if (current.status === 'active') {
    current = endTurn(current);
    log.push({
      kind: 'end',
      textEs: `${active.name} terminó su turno.`,
    });
  }

  return { nextState: current, log };
}
