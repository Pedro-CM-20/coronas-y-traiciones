// Deterministic engine for "¡Botín y Traición!" — pure TypeScript, seeded PRNG,
// no React/DOM imports. Every random value comes from GameState.rngState.

import type {
  GameState,
  LocationId,
  LocationLoot,
  LocationResolution,
  OutcomeKind,
  PlayerInit,
  PlayerOutcomeStatus,
  PlayerState,
  TokenId,
  TurnSubmission,
  ValidationResult,
  RoundResult,
} from './types';

export const LOCATION_ORDER: LocationId[] = ['boveda', 'muelle', 'taberna', 'faro'];
export const TOKEN_ORDER: TokenId[] = ['ladron', 'guardia', 'bomba', 'espia', 'rey'];

export const LOCATION_META: Record<
  LocationId,
  { nameEs: string; emoji: string; ruleEs: string }
> = {
  boveda: {
    nameEs: 'La Bóveda',
    emoji: '🏦',
    ruleEs: 'Riesgo alto: 5–8 🪙 sin gemas.',
  },
  muelle: {
    nameEs: 'El Muelle',
    emoji: '⚓',
    ruleEs: '3–5 🪙 + 1 💎 (la gema vale +3 🪙 y desempata).',
  },
  taberna: {
    nameEs: 'La Taberna',
    emoji: '🍺',
    ruleEs: '4–6 🪙, con chance de cofre bonus (+2 🪙).',
  },
  faro: {
    nameEs: 'El Faro',
    emoji: '🗼',
    ruleEs: '2–4 🪙, escondida y segura.',
  },
};

export const TOKEN_META: Record<TokenId, { nameEs: string; emoji: string; ruleEs: string }> = {
  ladron: {
    nameEs: 'Ladrón',
    emoji: '🦊',
    ruleEs: 'Solo se lleva TODO. Dos Ladrones se bloquean.',
  },
  guardia: {
    nameEs: 'Guardia',
    emoji: '🛡️',
    ruleEs: 'Vence a Ladrones y desactiva Bombas (+2 🪙). Dos Guardias se bloquean.',
  },
  bomba: {
    nameEs: 'Bomba',
    emoji: '💣',
    ruleEs: 'Explota a Ladrones, Espías y Reyes (−3 🪙 c/u, tú ganas +2 🪙 por víctima).',
  },
  espia: {
    nameEs: 'Espía',
    emoji: '🦉',
    ruleEs: 'En líos o ante Guardia, roba la mitad del botín sin pelear. Muere con Bomba.',
  },
  rey: {
    nameEs: 'Rey',
    emoji: '👑',
    ruleEs: 'Solo gana +2 🪙 extra. Si alguien más viene, ¡todos le roban 2 🪙!',
  },
};

export const GEM_COIN_VALUE = 3;
export const VIP_BONUS = 2;
export const DEFUSE_BONUS = 2;
export const BLAST_DAMAGE = 3;
export const AMBUSH_DAMAGE = 2;
export const ROLLOVER_ADD = 2;
export const START_COINS = 3;
export const DEFAULT_MAX_ROUNDS = 6;
export const DEFAULT_TARGET_COINS = 25;

// --- Seeded PRNG (mulberry32). State is a signed 32-bit int kept in GameState. ---

export function nextRandom(rngState: number): { value: number; state: number } {
  const state = (rngState + 0x6d2b79f5) | 0;
  let t = Math.imul(state ^ (state >>> 15), state | 1);
  t = (t + Math.imul(t ^ (t >>> 7), t | 61)) ^ t;
  const value = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return { value, state };
}

function rollInt(rngState: number, min: number, max: number): { value: number; state: number } {
  const roll = nextRandom(rngState);
  const span = max - min + 1;
  return { value: min + Math.floor(roll.value * span), state: roll.state };
}

function coinRange(id: LocationId): { min: number; max: number } {
  switch (id) {
    case 'boveda':
      return { min: 5, max: 8 };
    case 'muelle':
      return { min: 3, max: 5 };
    case 'taberna':
      return { min: 4, max: 6 };
    case 'faro':
      return { min: 2, max: 4 };
  }
}

export function generateLoot(
  rngState: number,
  rollovers: Record<LocationId, number>,
): { loot: Record<LocationId, LocationLoot>; state: number } {
  let state = rngState;
  const loot = {} as Record<LocationId, LocationLoot>;
  for (const id of LOCATION_ORDER) {
    const range = coinRange(id);
    const coins = rollInt(state, range.min, range.max);
    state = coins.state;
    const gems = id === 'muelle' ? 1 : 0;
    let chest = false;
    if (id === 'taberna') {
      const flip = nextRandom(state);
      state = flip.state;
      chest = flip.value < 0.5;
    }
    loot[id] = {
      id,
      baseCoins: coins.value,
      rolloverCoins: rollovers[id],
      gems,
      hasBonusChest: chest,
    };
  }
  return { loot, state };
}

function lootValue(loot: LocationLoot): number {
  return loot.baseCoins + loot.rolloverCoins + loot.gems * GEM_COIN_VALUE + (loot.hasBonusChest ? 2 : 0);
}

export function createInitialState(
  seed: number,
  players: PlayerInit[],
  options: { maxRounds?: number; targetCoins?: number } = {},
): GameState {
  const { loot, state } = generateLoot(seed | 0, {
    boveda: 0,
    muelle: 0,
    taberna: 0,
    faro: 0,
  });
  return {
    seed: seed | 0,
    round: 1,
    maxRounds: options.maxRounds ?? DEFAULT_MAX_ROUNDS,
    targetCoins: options.targetCoins ?? DEFAULT_TARGET_COINS,
    status: 'active',
    suddenDeath: false,
    winnerId: null,
    players: players.map((p, index) => ({
      id: p.id,
      name: p.name,
      seat: p.seat ?? index,
      coins: START_COINS,
      gems: 0,
      cooldownToken: null,
      lastLocation: null,
    })),
    locations: loot,
    rngState: state,
  };
}

export function validateSubmission(state: GameState, playerId: string, sub: TurnSubmission): ValidationResult {
  const player = state.players.find((p) => p.id === playerId);
  const errors: string[] = [];
  if (!player) errors.push(`Jugador desconocido: ${playerId}`);
  if (!LOCATION_ORDER.includes(sub.location)) errors.push(`Locación inválida: ${String(sub.location)}`);
  if (!TOKEN_ORDER.includes(sub.token)) errors.push(`Ficha inválida: ${String(sub.token)}`);
  if (player && player.cooldownToken && player.cooldownToken === sub.token) {
    errors.push(`${TOKEN_META[sub.token].nameEs} está en cooldown esta ronda`);
  }
  return { valid: errors.length === 0, errors };
}

// --- Location resolution ---

interface Slot {
  player: PlayerState;
  token: TokenId;
  coins: number;
  gems: number;
  status: PlayerOutcomeStatus;
  badgeEs: string;
}

function toSlot(player: PlayerState, token: TokenId): Slot {
  return { player, token, coins: 0, gems: 0, status: 'won', badgeEs: '' };
}

function badgeFor(token: TokenId): string {
  return `${TOKEN_META[token].emoji} ${TOKEN_META[token].nameEs}`;
}

function resolveEmpty(loc: LocationId, loot: LocationLoot): LocationResolution {
  const name = LOCATION_META[loc].nameEs;
  return {
    location: loc,
    totalCoins: lootValue(loot),
    gems: loot.gems,
    entries: [],
    lootClaimed: false,
    nextRolloverAdded: ROLLOVER_ADD,
    headlineEs: `🕳️ Nadie fue a ${name}`,
    narrativeEs: `${LOCATION_META[loc].emoji} ${name} quedó vacía: +${ROLLOVER_ADD} 🪙 acumulado para la próxima ronda.`,
    outcomeKind: 'empty',
  };
}

// lootValue() already converts gems into coins, so claim branches must not add them twice.
function resolveSolo(loc: LocationId, loot: LocationLoot, slot: Slot): LocationResolution {
  const name = LOCATION_META[loc].nameEs;
  if (slot.token === 'bomba') {
    return {
      location: loc,
      totalCoins: lootValue(loot),
      gems: loot.gems,
      entries: [{ playerId: slot.player.id, token: slot.token, deltaCoins: 0, deltaGems: 0, status: 'fizzled', badgeEs: '💣 ¡Chispa! Nadie más aquí' }],
      lootClaimed: false,
      nextRolloverAdded: ROLLOVER_ADD,
      headlineEs: `💣 La bomba falló en ${name}`,
      narrativeEs: `${slot.player.name} soltó la Bomba sola: no hay blancos. El botín se queda y acumula +${ROLLOVER_ADD} 🪙.`,
      // 'fizzled' is a PlayerOutcome status, not an OutcomeKind: solo actants read as 'solo'.
      outcomeKind: 'solo',
    };
  }
  const vip = slot.token === 'rey' ? VIP_BONUS : 0;
  const taken = lootValue(loot) + vip;
  return {
    location: loc,
    totalCoins: lootValue(loot),
    gems: loot.gems,
    entries: [
      {
        playerId: slot.player.id,
        token: slot.token,
        deltaCoins: taken,
        deltaGems: loot.gems,
        status: 'won',
        badgeEs: `${badgeFor(slot.token)} +${taken} 🪙${vip ? ' y +2 👑 VIP' : ''}${loot.gems ? ` y 💎 x${loot.gems}` : ''}`,
      },
    ],
    lootClaimed: true,
    nextRolloverAdded: 0,
    headlineEs: `${badgeFor(slot.token)} saqueó ${name}`,
    narrativeEs: `${slot.player.name} fue solo a ${name} y se lleva ${taken} 🪙${loot.gems ? ` (incluye ${loot.gems} 💎)` : ''}${vip ? ' con el bonus 👑 VIP' : ''}.`,
    outcomeKind: 'solo',
  };
}

function resolveClash(loc: LocationId, loot: LocationLoot, slots: Slot[]): LocationResolution {
  const name = LOCATION_META[loc].nameEs;
  const totalCoins = lootValue(loot);
  let kind: OutcomeKind = 'clash';
  let lootClaimed = true;
  let nextRollover = 0;
  const notes: string[] = [];

  const guards = slots.filter((s) => s.token === 'guardia');
  const bombs = slots.filter((s) => s.token === 'bomba');

  if (bombs.length > 0 && guards.length === 0) {
    const victims = slots.filter((s) => s.token === 'ladron' || s.token === 'espia' || s.token === 'rey');
    for (const victim of victims) {
      const lost = Math.min(BLAST_DAMAGE, victim.player.coins);
      victim.coins -= lost;
      victim.status = 'bombed';
      victim.badgeEs = `💥 ¡Boom! −${lost} 🪙`;
    }
    for (const bomb of bombs) {
      if (victims.length > 0) {
        bomb.coins += 2 * victims.length;
        bomb.status = 'won';
        bomb.badgeEs = `💣 ¡BOOM! +${2 * victims.length} 🪙 por ${victims.length} víctima${victims.length > 1 ? 's' : ''}`;
        notes.push(`💣 ${bomb.player.name} gana +${2 * victims.length} 🪙 por la explosión.`);
      } else {
        bomb.status = 'fizzled';
        bomb.badgeEs = '💣 ¡Sin blancos!';
      }
    }
    notes.push(`El botín de ${name} se pierde en la explosión y acumula +${ROLLOVER_ADD} 🪙.`);
    return {
      location: loc,
      totalCoins,
      gems: loot.gems,
      entries: slots.map((s) => ({ playerId: s.player.id, token: s.token, deltaCoins: s.coins, deltaGems: s.gems, status: s.status, badgeEs: s.badgeEs })),
      lootClaimed: false,
      nextRolloverAdded: ROLLOVER_ADD,
      headlineEs: `💥 ¡BOOM en ${name}!`,
      narrativeEs: notes.join(' '),
      outcomeKind: 'boom',
    };
  }

  if (bombs.length > 0 && guards.length > 0) {
    for (const guard of guards) {
      guard.coins += DEFUSE_BONUS;
      guard.status = 'defused';
      guard.badgeEs = `🛡️ Desactivó la bomba +${DEFUSE_BONUS} 🪙`;
      notes.push(`🛡️ ${guard.player.name} desactiva la bomba y gana +${DEFUSE_BONUS} 🪙.`);
    }
    for (const bomb of bombs) {
      bomb.coins = 0;
      bomb.status = 'blocked';
      bomb.badgeEs = '💣 Desactivada por la Guardia';
    }
    kind = 'defuse';
  }

  const fighters = slots.filter((s) => s.token !== 'bomba');
  const kings = fighters.filter((s) => s.token === 'rey');
  if (kings.length > 0 && fighters.length - kings.length >= 1) {
    for (const king of kings) {
      const lost = Math.min(AMBUSH_DAMAGE, king.player.coins);
      king.coins -= lost;
      king.status = 'ambushed';
      king.badgeEs = `👑 ¡Te robaron! −${lost} 🪙`;
      notes.push(`👑 ${king.player.name} pierde ${lost} 🪙 y queda fuera del saqueo.`);
    }
    for (const other of fighters.filter((s) => s.token !== 'rey')) {
      other.coins += AMBUSH_DAMAGE * kings.length;
      other.badgeEs = `${badgeFor(other.token)} +${AMBUSH_DAMAGE * kings.length} 🪙 del Rey robado`;
      notes.push(`🪙 ${other.player.name} roba ${AMBUSH_DAMAGE * kings.length} 🪙 al Rey.`);
    }
    if (kind === 'clash') kind = 'king_ambush';
  }

  const pool = fighters.filter((s) => s.status !== 'ambushed');
  if (pool.length === 1) {
    const only = pool[0];
    only.coins += totalCoins;
    only.gems += loot.gems;
    only.status = only.status === 'defused' ? 'defused' : 'won';
    only.badgeEs =
      only.status === 'defused'
        ? `🛡️ Desactivó la bomba y se lleva ${totalCoins} 🪙`
        : `${badgeFor(only.token)} sobrevive y se lleva ${totalCoins} 🪙`;
    lootClaimed = true;
    nextRollover = 0;
    notes.push(`${only.player.name} se queda con el botín tras el lío.`);
    return buildClashResolution(loc, totalCoins, loot.gems, slots, kind, lootClaimed, nextRollover, notes);
  }

  const spies = pool.filter((s) => s.token === 'espia');
  const guardFighters = pool.filter((s) => s.token === 'guardia');
  const thiefFighters = pool.filter((s) => s.token === 'ladron');
  let claimer: Slot | null = null;
  let remaining = totalCoins;

  if (spies.length > 0 && fighters.length >= 2) {
    const spyPool = Math.ceil(totalCoins / 2);
    const perSpy = Math.max(1, Math.floor(spyPool / spies.length));
    for (const spy of spies) {
      spy.coins += perSpy;
      spy.status = 'shared';
      spy.badgeEs = `🦉 Se filtró y roba ${perSpy} 🪙`;
      notes.push(`🦉 ${spy.player.name} se filtra y roba ${perSpy} 🪙 de ${name}.`);
    }
    remaining = Math.max(0, totalCoins - spyPool);
    if (kind === 'clash') kind = 'steal';
  }

  if (guardFighters.length === 1) {
    const guard = guardFighters[0];
    guard.coins += remaining;
    guard.gems += loot.gems;
    guard.status = 'won';
    guard.badgeEs = `🛡️ Vence y se lleva ${remaining} 🪙`;
    claimer = guard;
    notes.push(`🛡️ ${guard.player.name} vence y se lleva ${remaining} 🪙${loot.gems ? ` + ${loot.gems} 💎` : ''}.`);
    lootClaimed = true;
    nextRollover = 0;
  } else if (guardFighters.length >= 2) {
    for (const guard of guardFighters) {
      guard.status = 'blocked';
      guard.badgeEs = '🛡️ Dos Guardias se bloquean';
    }
    notes.push(`🛡️ Dos Guardias se bloquean: ${name} acumula +${ROLLOVER_ADD} 🪙.`);
    lootClaimed = false;
    nextRollover = ROLLOVER_ADD;
    kind = 'clash';
  } else if (thiefFighters.length === 1) {
    const thief = thiefFighters[0];
    thief.coins += remaining;
    thief.gems += loot.gems;
    thief.status = 'won';
    thief.badgeEs = `🦊 Se lleva ${remaining} 🪙`;
    claimer = thief;
    notes.push(`🦊 ${thief.player.name} se lleva ${remaining} 🪙${loot.gems ? ` + ${loot.gems} 💎` : ''}.`);
    lootClaimed = true;
    nextRollover = 0;
  } else if (thiefFighters.length >= 2) {
    for (const thief of thiefFighters) {
      thief.status = 'blocked';
      thief.badgeEs = '🦊 Dos Ladrones se bloquean';
    }
    notes.push(`🦊 Dos Ladrones se bloquean: ${name} acumula +${ROLLOVER_ADD} 🪙.`);
    lootClaimed = false;
    nextRollover = ROLLOVER_ADD;
    kind = 'clash';
  } else if (spies.length === 1) {
    const spy = spies[0];
    spy.coins += remaining;
    spy.status = 'won';
    spy.badgeEs = `🦉 Se lleva todo: ${spy.coins} 🪙`;
    claimer = spy;
    lootClaimed = true;
    nextRollover = 0;
  } else if (spies.length >= 2) {
    notes.push(`🦉 Los Espías se repartieron y ${name} acumula +${ROLLOVER_ADD} 🪙.`);
    lootClaimed = false;
    nextRollover = ROLLOVER_ADD;
    kind = 'clash';
  } else {
    notes.push(`Nadie se lleva el botín de ${name}: acumula +${ROLLOVER_ADD} 🪙.`);
    lootClaimed = false;
    nextRollover = ROLLOVER_ADD;
    kind = 'clash';
  }

  for (const slot of pool) {
    if (claimer && slot.player.id === claimer.player.id) continue;
    if (slot.status === 'won' && slot.coins === 0 && slot.gems === 0) {
      slot.status = 'blocked';
      slot.badgeEs = `${badgeFor(slot.token)} Bloqueado`;
      notes.push(`${badgeFor(slot.token)} ${slot.player.name} se queda sin botín.`);
    }
  }

  return buildClashResolution(loc, totalCoins, loot.gems, slots, kind, lootClaimed, nextRollover, notes);
}

function buildClashResolution(
  loc: LocationId,
  totalCoins: number,
  gems: number,
  slots: Slot[],
  kind: OutcomeKind,
  lootClaimed: boolean,
  nextRollover: number,
  notes: string[],
): LocationResolution {
  const headline =
    kind === 'boom'
      ? `💥 ¡BOOM en ${LOCATION_META[loc].nameEs}!`
      : kind === 'defuse'
        ? `🛡️ La Guardia desactivó la bomba en ${LOCATION_META[loc].nameEs}`
        : kind === 'king_ambush'
          ? `👑 ¡Arobaron al Rey en ${LOCATION_META[loc].nameEs}!`
          : kind === 'steal'
            ? `🦉 El Espía se filtró en ${LOCATION_META[loc].nameEs}`
            : `⚔️ Choque en ${LOCATION_META[loc].nameEs}`;
  return {
    location: loc,
    totalCoins,
    gems,
    entries: slots.map((s) => ({ playerId: s.player.id, token: s.token, deltaCoins: s.coins, deltaGems: s.gems, status: s.status, badgeEs: s.badgeEs })),
    lootClaimed,
    nextRolloverAdded: nextRollover,
    headlineEs: headline,
    narrativeEs: notes.join(' '),
    outcomeKind: kind,
  };
}

// --- Round resolution ---

function cloneState(state: GameState): GameState {
  const locations = {} as Record<LocationId, LocationLoot>;
  for (const id of LOCATION_ORDER) locations[id] = { ...state.locations[id] };
  return {
    ...state,
    players: state.players.map((p) => ({ ...p })),
    locations,
  };
}

function rankPlayers(players: PlayerState[]): PlayerState[] {
  return [...players].sort((a, b) => b.coins - a.coins || b.gems - a.gems || a.seat - b.seat);
}

function standingsEs(players: PlayerState[]): string {
  return rankPlayers(players)
    .map((p, i) => `${i + 1}. ${p.name} ${p.coins}🪙${p.gems ? ` ${p.gems}💎` : ''}`)
    .join('  ·  ');
}

export function resolveRound(state: GameState, submissions: Record<string, TurnSubmission>): RoundResult {
  const next = cloneState(state);
  const pending: { player: PlayerState; slot: Slot; location: LocationId }[] = [];

  for (const player of next.players) {
    const sub = submissions[player.id];
    if (!sub) continue;
    if (!validateSubmission(next, player.id, sub).valid) continue;
    pending.push({ player, slot: toSlot(player, sub.token), location: sub.location });
  }

  const vpAfterLocation = {} as RoundResult['vpAfterLocation'];
  const resolutions: LocationResolution[] = [];

  for (const loc of LOCATION_ORDER) {
    const here = pending.filter((entry) => entry.location === loc);
    const resolution =
      here.length === 0
        ? resolveEmpty(loc, next.locations[loc])
        : here.length === 1
          ? resolveSolo(loc, next.locations[loc], here[0].slot)
          : resolveClash(loc, next.locations[loc], here.map((entry) => entry.slot));

    for (const entry of resolution.entries) {
      const player = next.players.find((p) => p.id === entry.playerId);
      if (!player) continue;
      player.coins = Math.max(0, player.coins + entry.deltaCoins);
      player.gems += entry.deltaGems;
    }

    resolutions.push(resolution);
    const snapshot: Record<string, { coins: number; gems: number }> = {};
    for (const player of next.players) snapshot[player.id] = { coins: player.coins, gems: player.gems };
    vpAfterLocation[loc] = snapshot;
  }

  for (const entry of pending) {
    entry.player.cooldownToken = entry.slot.token;
    entry.player.lastLocation = entry.location;
  }

  const ranked = rankPlayers(next.players);
  const earlyWin = next.players.some((p) => p.coins >= next.targetCoins);
  const matchOver = earlyWin || next.round >= next.maxRounds;
  const top = ranked[0];
  const second = ranked[1];
  const tied = !second || (top.coins === second.coins && top.gems === second.gems);

  if (matchOver) {
    if (tied && next.round >= next.maxRounds && !next.suddenDeath) {
      next.suddenDeath = true;
    } else {
      next.status = 'finished';
      next.winnerId = top.id;
    }
  }
  if (next.status === 'active') next.round += 1;

  const rollovers = {} as Record<LocationId, number>;
  for (const loc of LOCATION_ORDER) rollovers[loc] = 0;
  for (const resolution of resolutions) rollovers[resolution.location] = resolution.nextRolloverAdded;
  const { loot, state: nextRngState } = generateLoot(next.rngState, rollovers);
  next.locations = loot;
  next.rngState = nextRngState;

  const lines: string[] = [`🏆 ¡Botín y Traición! — Ronda ${state.round}`];
  lines.push(resolutions.map((r) => r.headlineEs).join('  ·  '));
  lines.push(` standings: ${standingsEs(next.players)}`.trim());
  if (next.status === 'finished') {
    const winner = next.players.find((p) => p.id === next.winnerId);
    lines.push(winner ? `🥇 ¡Gana ${winner.name} con ${winner.coins} 🪙!` : '🥇 Empate técnico.');
  } else if (next.suddenDeath) {
    lines.push('⚡ ¡Empate! Ronda extra de muerte súbita.');
  }

  return { nextState: next, resolutions, summaryEs: lines.join('\n'), vpAfterLocation };
}

// --- Smart bot ---

type BotStyle = 'acher' | 'watcher' | 'sneak' | 'mix';
const BOT_STYLES: BotStyle[] = ['acher', 'watcher', 'sneak', 'mix'];

function hashId(id: string): number {
  let hash = 2166136261;
  for (let i = 0; i < id.length; i += 1) {
    hash ^= id.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function chooseBotSubmission(state: GameState, playerId: string): TurnSubmission {
  const player = state.players.find((p) => p.id === playerId);
  const cooldown = player?.cooldownToken ?? null;
  const style = BOT_STYLES[hashId(playerId) % BOT_STYLES.length];

  let rng = (state.rngState ^ hashId(playerId)) | 0;
  const scored = LOCATION_ORDER.map((id) => {
    const roll = nextRandom(rng);
    rng = roll.state;
    return { id, score: lootValue(state.locations[id]) + roll.value * 3 };
  }).sort((a, b) => b.score - a.score);

  const best = scored[0].id;
  const bestValue = lootValue(state.locations[best]);
  const roll = nextRandom(rng);
  const pick = roll.value;
  rng = roll.state;

  const available = TOKEN_ORDER.filter((token) => token !== cooldown);
  const has = (token: TokenId): boolean => available.includes(token);

  let token: TokenId | null = null;
  if (style === 'acher') {
    if (pick < 0.35 && bestValue >= 6 && has('bomba')) token = 'bomba';
    else if (has('ladron')) token = 'ladron';
  } else if (style === 'watcher') {
    if (pick < 0.5 && has('guardia')) token = 'guardia';
    else if (has('ladron')) token = 'ladron';
    else if (has('espia')) token = 'espia';
  } else if (style === 'sneak') {
    if (best === 'faro' && has('rey')) token = 'rey';
    else if (has('espia')) token = 'espia';
    else if (has('guardia')) token = 'guardia';
  } else {
    if (pick < 0.25 && bestValue >= 7 && has('bomba')) token = 'bomba';
    else if (has('espia') && best === 'muelle') token = 'espia';
    else if (has('guardia') && pick > 0.6) token = 'guardia';
    else if (has('ladron')) token = 'ladron';
  }

  const chosen = token && available.includes(token) ? token : available[0] ?? 'ladron';
  return { location: best, token: chosen };
}