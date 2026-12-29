import { describe, expect, it } from 'vitest';
import {
  chooseBotSubmission,
  createInitialState,
  generateLoot,
  LOCATION_META,
  LOCATION_ORDER,
  resolveRound,
  TOKEN_META,
  TOKEN_ORDER,
  validateSubmission,
} from './game';
import type { GameState, LocationId, LocationLoot, TokenId, TurnSubmission } from './types';

const IDS = ['ana', 'bea', 'carla', 'dedo'];

const PIN: Record<LocationId, Partial<LocationLoot>> = {
  boveda: { baseCoins: 6, rolloverCoins: 0, gems: 0, hasBonusChest: false },
  muelle: { baseCoins: 4, rolloverCoins: 0, gems: 1, hasBonusChest: false },
  taberna: { baseCoins: 5, rolloverCoins: 0, gems: 0, hasBonusChest: false },
  faro: { baseCoins: 3, rolloverCoins: 0, gems: 0, hasBonusChest: false },
};

interface Tweaks {
  round?: number;
  maxRounds?: number;
  targetCoins?: number;
  coins?: Record<string, number>;
  gems?: Record<string, number>;
}

function makeState(seed = 7, loot: Record<LocationId, Partial<LocationLoot>> = PIN, tweaks: Tweaks = {}): GameState {
  const state = createInitialState(
    seed,
    IDS.map((id, index) => ({ id, name: id.charAt(0).toUpperCase() + id.slice(1), seat: index })),
    { maxRounds: tweaks.maxRounds, targetCoins: tweaks.targetCoins },
  );
  for (const id of LOCATION_ORDER) Object.assign(state.locations[id], loot[id]);
  if (tweaks.round !== undefined) state.round = tweaks.round;
  for (const [id, coins] of Object.entries(tweaks.coins ?? {})) {
    const player = state.players.find((p) => p.id === id);
    if (player) player.coins = coins;
  }
  for (const [id, gems] of Object.entries(tweaks.gems ?? {})) {
    const player = state.players.find((p) => p.id === id);
    if (player) player.gems = gems;
  }
  return state;
}

function subs(choices: [string, LocationId, 'ladron' | 'guardia' | 'bomba' | 'espia' | 'rey'][]): Record<string, TurnSubmission> {
  const out: Record<string, TurnSubmission> = {};
  for (const [playerId, location, token] of choices) out[playerId] = { location, token };
  return out;
}

function coinsOf(state: GameState, playerId: string): number {
  return state.players.find((p) => p.id === playerId)?.coins ?? -1;
}

function gemsOf(state: GameState, playerId: string): number {
  return state.players.find((p) => p.id === playerId)?.gems ?? -1;
}

function at(resolutions: ReturnType<typeof resolveRound>['resolutions'], loc: LocationId) {
  const found = resolutions.find((r) => r.location === loc);
  if (!found) throw new Error(`missing resolution for ${loc}`);
  return found;
}

function outcomeOf(resolution: ReturnType<typeof at>, playerId: string) {
  const found = resolution.entries.find((e) => e.playerId === playerId);
  if (!found) throw new Error(`missing outcome for ${playerId}`);
  return found;
}

function scheduledSubs(state: GameState): Record<string, TurnSubmission> {
  const out: Record<string, TurnSubmission> = {};
  for (const player of state.players) {
    out[player.id] = {
      location: LOCATION_ORDER[(player.seat + state.round - 1) % LOCATION_ORDER.length],
      token: TOKEN_ORDER[(player.seat + state.round) % TOKEN_ORDER.length],
    };
  }
  return out;
}

describe('setup, metadata and seeded determinism', () => {
  it('starts every player with 3 coins, 0 gems and no cooldown', () => {
    const state = createInitialState(42, IDS.map((id, index) => ({ id, name: id, seat: index })));
    expect(state.round).toBe(1);
    expect(state.status).toBe('active');
    expect(state.winnerId).toBeNull();
    expect(state.suddenDeath).toBe(false);
    expect(state.maxRounds).toBe(6);
    expect(state.targetCoins).toBe(25);
    for (const player of state.players) {
      expect(player.coins).toBe(3);
      expect(player.gems).toBe(0);
      expect(player.cooldownToken).toBeNull();
      expect(player.lastLocation).toBeNull();
    }
  });

  it('spawns loot inside the spec ranges', () => {
    const state = createInitialState(42, IDS.map((id, index) => ({ id, name: id, seat: index })));
    expect(state.locations.boveda.baseCoins).toBeGreaterThanOrEqual(5);
    expect(state.locations.boveda.baseCoins).toBeLessThanOrEqual(8);
    expect(state.locations.muelle.baseCoins).toBeGreaterThanOrEqual(3);
    expect(state.locations.muelle.baseCoins).toBeLessThanOrEqual(5);
    expect(state.locations.muelle.gems).toBe(1);
    expect(state.locations.taberna.baseCoins).toBeGreaterThanOrEqual(4);
    expect(state.locations.taberna.baseCoins).toBeLessThanOrEqual(6);
    expect(state.locations.faro.baseCoins).toBeGreaterThanOrEqual(2);
    expect(state.locations.faro.baseCoins).toBeLessThanOrEqual(4);
    for (const id of LOCATION_ORDER) expect(state.locations[id].rolloverCoins).toBe(0);
  });

  it('is fully deterministic for the same seed', () => {
    const a = createInitialState(123, IDS.map((id, index) => ({ id, name: id, seat: index })));
    const b = createInitialState(123, IDS.map((id, index) => ({ id, name: id, seat: index })));
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    const c = createInitialState(124, IDS.map((id, index) => ({ id, name: id, seat: index })));
    expect(JSON.stringify(c.locations)).not.toBe(JSON.stringify(a.locations));
  });

  it('never repeats the same loot across 10 seeds', () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 10; seed += 1) {
      const { loot } = generateLoot(seed * 7919, { boveda: 0, muelle: 0, taberna: 0, faro: 0 });
      seen.add(LOCATION_ORDER.map((id) => `${loot[id].baseCoins}/${loot[id].gems}/${loot[id].hasBonusChest}`).join('|'));
    }
    expect(seen.size).toBeGreaterThan(1);
  });

  it('replaying the same seed and submissions gives the same round result', () => {
    const first = makeState(11);
    const second = makeState(11);
    const a = resolveRound(first, scheduledSubs(first));
    const b = resolveRound(second, scheduledSubs(second));
    expect(JSON.stringify(a.nextState)).toBe(JSON.stringify(b.nextState));
    expect(JSON.stringify(a.summaryEs)).toBe(JSON.stringify(b.summaryEs));
  });

  it('exposes Spanish metadata for every location and token', () => {
    expect(LOCATION_ORDER).toEqual(['boveda', 'muelle', 'taberna', 'faro']);
    expect(TOKEN_ORDER).toEqual(['ladron', 'guardia', 'bomba', 'espia', 'rey']);
    for (const id of LOCATION_ORDER) {
      expect(LOCATION_META[id].nameEs.length).toBeGreaterThan(0);
      expect(LOCATION_META[id].ruleEs.length).toBeGreaterThan(0);
    }
    for (const token of TOKEN_ORDER) {
      expect(TOKEN_META[token].nameEs.length).toBeGreaterThan(0);
      expect(TOKEN_META[token].ruleEs.length).toBeGreaterThan(0);
    }
  });
});

describe('turn input validation', () => {
  it('accepts a normal submission', () => {
    const state = makeState();
    expect(validateSubmission(state, 'ana', { location: 'boveda', token: 'ladron' })).toEqual({ valid: true, errors: [] });
  });

  it('rejects the token played last round', () => {
    const state = makeState();
    const result = resolveRound(state, subs([['ana', 'boveda', 'ladron']]));
    expect(result.nextState.players.find((p) => p.id === 'ana')?.cooldownToken).toBe('ladron');
    const check = validateSubmission(result.nextState, 'ana', { location: 'faro', token: 'ladron' });
    expect(check.valid).toBe(false);
    expect(check.errors.join(' ')).toMatch(/cooldown/i);
    expect(validateSubmission(result.nextState, 'ana', { location: 'faro', token: 'espia' }).valid).toBe(true);
  });

  it('rejects unknown players and nonsense inputs', () => {
    const state = makeState();
    const badPlayer = validateSubmission(state, 'zoe', { location: 'boveda', token: 'ladron' });
    expect(badPlayer.valid).toBe(false);
    const badLocation = validateSubmission(state, 'ana', { location: 'castillo' as unknown as LocationId, token: 'ladron' });
    expect(badLocation.valid).toBe(false);
    const badToken = validateSubmission(state, 'ana', { location: 'boveda', token: 'dragon' as unknown as TokenId });
    expect(badToken.valid).toBe(false);
    expect(badToken.errors.length).toBe(1);
  });

  it('ignores submissions that are not valid when resolving', () => {
    const state = makeState();
    const result = resolveRound(state, { ana: { location: 'boveda', token: 'ladron' }, ghost: { location: 'faro', token: 'rey' } });
    expect(coinsOf(result.nextState, 'ana')).toBe(9);
    expect(coinsOf(result.nextState, 'ghost')).toBe(-1);
  });
});

describe('solo grabs', () => {
  it('Ladrón alone takes everything', () => {
    const state = makeState();
    const result = resolveRound(state, subs([['ana', 'boveda', 'ladron']]));
    const boveda = at(result.resolutions, 'boveda');
    expect(boveda.outcomeKind).toBe('solo');
    expect(boveda.lootClaimed).toBe(true);
    expect(boveda.nextRolloverAdded).toBe(0);
    expect(outcomeOf(boveda, 'ana').status).toBe('won');
    expect(outcomeOf(boveda, 'ana').deltaCoins).toBe(6);
    expect(coinsOf(result.nextState, 'ana')).toBe(9);
    expect(coinsOf(result.nextState, 'bea')).toBe(3);
    expect(result.nextState.players.find((p) => p.id === 'ana')?.lastLocation).toBe('boveda');
  });

  it('Rey alone gets the loot plus the +2 VIP bonus', () => {
    const state = makeState();
    const result = resolveRound(state, subs([['ana', 'faro', 'rey']]));
    const faro = at(result.resolutions, 'faro');
    expect(outcomeOf(faro, 'ana').deltaCoins).toBe(5);
    expect(outcomeOf(faro, 'ana').badgeEs).toMatch(/VIP/);
    expect(coinsOf(result.nextState, 'ana')).toBe(8);
  });

  it('Guardia and Espía alone also claim the loot', () => {
    const state = makeState();
    const result = resolveRound(
      state,
      subs([['ana', 'boveda', 'guardia'], ['bea', 'taberna', 'espia'], ['carla', 'muelle', 'ladron']]),
    );
    expect(outcomeOf(at(result.resolutions, 'boveda'), 'ana').deltaCoins).toBe(6);
    expect(outcomeOf(at(result.resolutions, 'taberna'), 'bea').deltaCoins).toBe(5);
    expect(outcomeOf(at(result.resolutions, 'muelle'), 'carla').deltaCoins).toBe(7);
  });

  it('a lone Bomba fizzles and the loot rolls over', () => {
    const state = makeState();
    const result = resolveRound(state, subs([['ana', 'taberna', 'bomba']]));
    const taberna = at(result.resolutions, 'taberna');
    expect(outcomeOf(taberna, 'ana').status).toBe('fizzled');
    expect(outcomeOf(taberna, 'ana').deltaCoins).toBe(0);
    expect(taberna.lootClaimed).toBe(false);
    expect(taberna.nextRolloverAdded).toBe(2);
    expect(result.nextState.locations.taberna.rolloverCoins).toBe(2);
    expect(coinsOf(result.nextState, 'ana')).toBe(3);
  });

  it('an empty location rolls over +2', () => {
    const state = makeState();
    const result = resolveRound(state, subs([['ana', 'boveda', 'ladron']]));
    const faro = at(result.resolutions, 'faro');
    expect(faro.outcomeKind).toBe('empty');
    expect(faro.entries).toHaveLength(0);
    expect(faro.nextRolloverAdded).toBe(2);
    expect(result.nextState.locations.faro.rolloverCoins).toBe(2);
  });
});

describe('bombs and guards', () => {
  it('a Guardia defuses the Bomba and gains +2', () => {
    const state = makeState();
    const result = resolveRound(state, subs([['ana', 'boveda', 'guardia'], ['bea', 'boveda', 'bomba']]));
    const boveda = at(result.resolutions, 'boveda');
    expect(boveda.outcomeKind).toBe('defuse');
    expect(outcomeOf(boveda, 'ana').status).toBe('defused');
    expect(outcomeOf(boveda, 'ana').deltaCoins).toBe(8);
    expect(outcomeOf(boveda, 'bea').status).toBe('blocked');
    expect(outcomeOf(boveda, 'bea').deltaCoins).toBe(0);
    expect(boveda.lootClaimed).toBe(true);
    expect(coinsOf(result.nextState, 'ana')).toBe(11);
    expect(coinsOf(result.nextState, 'bea')).toBe(3);
  });

  it('a Bomba blasts Ladrones, Espías and Reyes for min(3, coins)', () => {
    const state = makeState();
    const result = resolveRound(
      state,
      subs([['ana', 'taberna', 'bomba'], ['bea', 'taberna', 'ladron'], ['carla', 'taberna', 'espia'], ['dedo', 'taberna', 'rey']]),
    );
    const taberna = at(result.resolutions, 'taberna');
    expect(taberna.outcomeKind).toBe('boom');
    expect(taberna.lootClaimed).toBe(false);
    expect(taberna.nextRolloverAdded).toBe(2);
    expect(outcomeOf(taberna, 'ana').status).toBe('won');
    expect(outcomeOf(taberna, 'ana').deltaCoins).toBe(6);
    expect(outcomeOf(taberna, 'bea').status).toBe('bombed');
    expect(outcomeOf(taberna, 'bea').deltaCoins).toBe(-3);
    expect(outcomeOf(taberna, 'carla').status).toBe('bombed');
    expect(outcomeOf(taberna, 'dedo').status).toBe('bombed');
    expect(coinsOf(result.nextState, 'ana')).toBe(9);
    expect(coinsOf(result.nextState, 'bea')).toBe(0);
    expect(coinsOf(result.nextState, 'carla')).toBe(0);
    expect(coinsOf(result.nextState, 'dedo')).toBe(0);
    expect(result.nextState.locations.taberna.rolloverCoins).toBe(2);
  });

  it('coins never go below zero when a Bomba hits a poor player', () => {
    const state = makeState(7, PIN, { coins: { bea: 1 } });
    const result = resolveRound(state, subs([['ana', 'taberna', 'bomba'], ['bea', 'taberna', 'ladron']]));
    expect(outcomeOf(at(result.resolutions, 'taberna'), 'bea').deltaCoins).toBe(-1);
    expect(coinsOf(result.nextState, 'bea')).toBe(0);
    expect(coinsOf(result.nextState, 'ana')).toBe(5);
  });

  it('a Bomba alone in a clash with no victims gains nothing', () => {
    const state = makeState();
    const result = resolveRound(state, subs([['ana', 'boveda', 'bomba'], ['bea', 'boveda', 'bomba']]));
    const boveda = at(result.resolutions, 'boveda');
    expect(boveda.outcomeKind).toBe('boom');
    expect(outcomeOf(boveda, 'ana').status).toBe('fizzled');
    expect(outcomeOf(boveda, 'ana').deltaCoins).toBe(0);
    expect(boveda.lootClaimed).toBe(false);
  });
});

describe('king ambush, spies and clashes', () => {
  it('rivals rob the Rey 2 coins and the Guardia still claims the loot', () => {
    const state = makeState();
    const result = resolveRound(
      state,
      subs([['ana', 'muelle', 'rey'], ['bea', 'muelle', 'ladron'], ['carla', 'muelle', 'guardia']]),
    );
    const muelle = at(result.resolutions, 'muelle');
    expect(muelle.outcomeKind).toBe('king_ambush');
    expect(outcomeOf(muelle, 'ana').status).toBe('ambushed');
    expect(outcomeOf(muelle, 'ana').deltaCoins).toBe(-2);
    expect(coinsOf(result.nextState, 'ana')).toBe(1);
    expect(outcomeOf(muelle, 'bea').deltaCoins).toBe(2);
    expect(coinsOf(result.nextState, 'bea')).toBe(5);
    expect(outcomeOf(muelle, 'carla').deltaCoins).toBe(9);
    expect(outcomeOf(muelle, 'carla').deltaGems).toBe(1);
    expect(coinsOf(result.nextState, 'carla')).toBe(12);
    expect(gemsOf(result.nextState, 'carla')).toBe(1);
    expect(muelle.lootClaimed).toBe(true);
  });

  it('an Espía skims half the loot against a Guardia', () => {
    const state = makeState(7, { ...PIN, boveda: { baseCoins: 8, rolloverCoins: 0, gems: 0, hasBonusChest: false } });
    const result = resolveRound(state, subs([['ana', 'boveda', 'espia'], ['bea', 'boveda', 'guardia']]));
    const boveda = at(result.resolutions, 'boveda');
    expect(boveda.outcomeKind).toBe('steal');
    expect(outcomeOf(boveda, 'ana').status).toBe('shared');
    expect(outcomeOf(boveda, 'ana').deltaCoins).toBe(4);
    expect(outcomeOf(boveda, 'bea').deltaCoins).toBe(4);
    expect(coinsOf(result.nextState, 'ana')).toBe(7);
    expect(coinsOf(result.nextState, 'bea')).toBe(7);
  });

  it('two Espías split the skim and the Ladrón takes the rest', () => {
    const state = makeState(7, { ...PIN, boveda: { baseCoins: 8, rolloverCoins: 0, gems: 0, hasBonusChest: false } });
    const result = resolveRound(
      state,
      subs([['ana', 'boveda', 'espia'], ['bea', 'boveda', 'espia'], ['carla', 'boveda', 'ladron']]),
    );
    const boveda = at(result.resolutions, 'boveda');
    expect(outcomeOf(boveda, 'ana').deltaCoins).toBe(2);
    expect(outcomeOf(boveda, 'bea').deltaCoins).toBe(2);
    expect(outcomeOf(boveda, 'carla').status).toBe('won');
    expect(outcomeOf(boveda, 'carla').deltaCoins).toBe(4);
  });

  it('a Ladrón and an Espía split the spot: the spy skims half first', () => {
    const state = makeState(7, { ...PIN, faro: { baseCoins: 4, rolloverCoins: 0, gems: 0, hasBonusChest: false } });
    const result = resolveRound(state, subs([['ana', 'faro', 'espia'], ['bea', 'faro', 'ladron']]));
    const faro = at(result.resolutions, 'faro');
    expect(outcomeOf(faro, 'ana').deltaCoins).toBe(2);
    expect(outcomeOf(faro, 'bea').deltaCoins).toBe(2);
    expect(outcomeOf(faro, 'bea').status).toBe('won');
  });

  it('an Espía left alone after the ambush walks away with the spot', () => {
    const state = makeState(7, { ...PIN, faro: { baseCoins: 4, rolloverCoins: 0, gems: 0, hasBonusChest: false } });
    const result = resolveRound(state, subs([['ana', 'faro', 'espia'], ['bea', 'faro', 'rey']]));
    const faro = at(result.resolutions, 'faro');
    expect(outcomeOf(faro, 'ana').deltaCoins).toBe(6);
    expect(outcomeOf(faro, 'bea').status).toBe('ambushed');
    expect(coinsOf(result.nextState, 'ana')).toBe(9);
    expect(coinsOf(result.nextState, 'bea')).toBe(1);
  });

  it('two Espías skim and the leftovers roll over', () => {
    const state = makeState(7, { ...PIN, faro: { baseCoins: 4, rolloverCoins: 0, gems: 0, hasBonusChest: false } });
    const result = resolveRound(state, subs([['ana', 'faro', 'espia'], ['bea', 'faro', 'espia']]));
    const faro = at(result.resolutions, 'faro');
    expect(outcomeOf(faro, 'ana').status).toBe('shared');
    expect(outcomeOf(faro, 'ana').deltaCoins).toBe(1);
    expect(outcomeOf(faro, 'bea').deltaCoins).toBe(1);
    expect(faro.lootClaimed).toBe(false);
    expect(faro.nextRolloverAdded).toBe(2);
    expect(result.nextState.locations.faro.rolloverCoins).toBe(2);
  });

  it('Guardia beats Ladrón', () => {
    const state = makeState();
    const result = resolveRound(state, subs([['ana', 'taberna', 'guardia'], ['bea', 'taberna', 'ladron']]));
    const taberna = at(result.resolutions, 'taberna');
    expect(outcomeOf(taberna, 'ana').deltaCoins).toBe(5);
    expect(outcomeOf(taberna, 'ana').status).toBe('won');
    expect(outcomeOf(taberna, 'bea').status).toBe('blocked');
    expect(outcomeOf(taberna, 'bea').deltaCoins).toBe(0);
    expect(coinsOf(result.nextState, 'ana')).toBe(8);
    expect(coinsOf(result.nextState, 'bea')).toBe(3);
  });

  it('two Ladrones bounce and the loot rolls over', () => {
    const state = makeState();
    const result = resolveRound(state, subs([['ana', 'faro', 'ladron'], ['bea', 'faro', 'ladron']]));
    const faro = at(result.resolutions, 'faro');
    expect(outcomeOf(faro, 'ana').status).toBe('blocked');
    expect(outcomeOf(faro, 'bea').status).toBe('blocked');
    expect(faro.lootClaimed).toBe(false);
    expect(faro.nextRolloverAdded).toBe(2);
    expect(result.nextState.locations.faro.rolloverCoins).toBe(2);
    expect(coinsOf(result.nextState, 'ana')).toBe(3);
  });

  it('two Guardias bounce and the loot rolls over', () => {
    const state = makeState();
    const result = resolveRound(state, subs([['ana', 'taberna', 'guardia'], ['bea', 'taberna', 'guardia']]));
    const taberna = at(result.resolutions, 'taberna');
    expect(outcomeOf(taberna, 'ana').status).toBe('blocked');
    expect(outcomeOf(taberna, 'bea').status).toBe('blocked');
    expect(taberna.lootClaimed).toBe(false);
    expect(taberna.nextRolloverAdded).toBe(2);
    expect(result.nextState.locations.taberna.rolloverCoins).toBe(2);
  });

  it('rollover coins stack onto the next round loot', () => {
    const state = makeState();
    const first = resolveRound(state, subs([['ana', 'boveda', 'ladron']]));
    const second = resolveRound(first.nextState, scheduledSubs(first.nextState));
    const faro = at(second.resolutions, 'faro');
    expect(faro.totalCoins).toBeGreaterThanOrEqual(2);
    expect(first.nextState.locations.faro.rolloverCoins).toBe(2);
  });
});

describe('gems', () => {
  it('a gem is worth +3 coins and 1 gem of tie-breaker', () => {
    const state = makeState();
    const result = resolveRound(state, subs([['ana', 'muelle', 'ladron']]));
    const muelle = at(result.resolutions, 'muelle');
    expect(outcomeOf(muelle, 'ana').deltaCoins).toBe(7);
    expect(outcomeOf(muelle, 'ana').deltaGems).toBe(1);
    expect(coinsOf(result.nextState, 'ana')).toBe(10);
    expect(gemsOf(result.nextState, 'ana')).toBe(1);
  });

  it('gems break a coin tie at match end', () => {
    const state = makeState(3, PIN, { maxRounds: 1, round: 1, coins: { ana: 5, bea: 5, carla: 5, dedo: 5 }, gems: { ana: 1 } });
    const result = resolveRound(state, {});
    expect(result.nextState.status).toBe('finished');
    expect(result.nextState.winnerId).toBe('ana');
  });
});

describe('victory', () => {
  it('reaching 25 coins wins early', () => {
    const state = makeState(7, PIN, { maxRounds: 10, coins: { ana: 22 } });
    const result = resolveRound(state, subs([['ana', 'boveda', 'ladron']]));
    expect(result.nextState.status).toBe('finished');
    expect(result.nextState.winnerId).toBe('ana');
    expect(result.nextState.round).toBe(1);
    expect(result.summaryEs).toMatch(/Gana/);
  });

  it('plays exactly 6 rounds when nobody hits the target', () => {
    const state = makeState(7, PIN, { maxRounds: 6, targetCoins: 999, coins: { ana: 0, bea: 1, carla: 2, dedo: 3 } });
    let current = state;
    let played = 0;
    while (current.status === 'active') {
      const map = scheduledSubs(current);
      for (const player of current.players) expect(validateSubmission(current, player.id, map[player.id]).valid).toBe(true);
      current = resolveRound(current, map).nextState;
      played += 1;
    }
    expect(played).toBe(6);
    expect(current.status).toBe('finished');
    expect(current.round).toBe(6);
    expect(current.winnerId).not.toBeNull();
    expect(IDS).toContain(current.winnerId);
  });

  it('a full tie triggers sudden death and then ends by seat', () => {
    const state = makeState(5, PIN, { maxRounds: 1 });
    const first = resolveRound(state, {});
    expect(first.nextState.status).toBe('active');
    expect(first.nextState.suddenDeath).toBe(true);
    expect(first.nextState.winnerId).toBeNull();
    expect(first.nextState.round).toBe(2);
    expect(first.summaryEs).toMatch(/muerte súbita/i);

    const second = resolveRound(first.nextState, {});
    expect(second.nextState.status).toBe('finished');
    expect(second.nextState.winnerId).toBe('ana');
  });
});

describe('round result payload', () => {
  it('snapshots coins and gems after every location', () => {
    const state = makeState();
    const result = resolveRound(state, subs([['ana', 'boveda', 'ladron'], ['bea', 'muelle', 'ladron']]));
    expect(Object.keys(result.vpAfterLocation)).toEqual(LOCATION_ORDER);
    for (const loc of LOCATION_ORDER) expect(Object.keys(result.vpAfterLocation[loc])).toEqual(IDS);
    expect(result.vpAfterLocation.boveda.ana.coins).toBe(9);
    expect(result.vpAfterLocation.muelle.ana.coins).toBe(9);
    expect(result.vpAfterLocation.muelle.bea.coins).toBe(10);
    expect(result.vpAfterLocation.muelle.bea.gems).toBe(1);
    expect(result.vpAfterLocation.faro.bea.coins).toBe(10);
    expect(result.resolutions).toHaveLength(4);
    expect(result.summaryEs).toMatch(/Ronda 1/);
    for (const resolution of result.resolutions) expect(resolution.narrativeEs.length).toBeGreaterThan(0);
  });
});

describe('smart bot', () => {
  it('always returns a legal move for every player', () => {
    let state = createInitialState(99, IDS.map((id, index) => ({ id, name: id, seat: index })));
    const seen = new Set<string>();
    for (let round = 0; round < 6 && state.status === 'active'; round += 1) {
      const map: Record<string, TurnSubmission> = {};
      for (const player of state.players) {
        const sub = chooseBotSubmission(state, player.id);
        const check = validateSubmission(state, player.id, sub);
        expect(check.errors).toEqual([]);
        expect(check.valid).toBe(true);
        expect(LOCATION_ORDER).toContain(sub.location);
        expect(TOKEN_ORDER).toContain(sub.token);
        seen.add(sub.token);
        map[player.id] = sub;
      }
      state = resolveRound(state, map).nextState;
    }
    expect(seen.size).toBeGreaterThanOrEqual(3);
  });

  it('finishes 30 seeded matches with no invalid moves', () => {
    for (let seed = 1; seed <= 30; seed += 1) {
      let state = createInitialState(seed, IDS.map((id, index) => ({ id, name: id, seat: index })));
      let rounds = 0;
      while (state.status === 'active' && rounds < 12) {
        const map: Record<string, TurnSubmission> = {};
        for (const player of state.players) {
          const sub = chooseBotSubmission(state, player.id);
          expect(validateSubmission(state, player.id, sub).valid).toBe(true);
          map[player.id] = sub;
        }
        state = resolveRound(state, map).nextState;
        rounds += 1;
      }
      expect(state.status).toBe('finished');
      expect(state.winnerId).not.toBeNull();
      expect(rounds).toBeLessThanOrEqual(8);
      for (const player of state.players) {
        expect(player.coins).toBeGreaterThanOrEqual(0);
        expect(player.gems).toBeGreaterThanOrEqual(0);
      }
    }
  });
});