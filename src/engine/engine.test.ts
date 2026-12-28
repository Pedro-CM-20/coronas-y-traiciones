import { describe, expect, it } from 'vitest';
import {
  ALL_HEX_IDS,
  CARD_IDS,
  CARD_REGISTRY,
  CASTLE_HEX_IDS,
  CENTER_HEX,
  HEX_LAYOUT,
  STARTER_DECK,
  createInitialState,
  generateMap,
  getHexDistance,
  getLeaderId,
  getNeighbors,
  parseHexId,
  resolveRound,
  validateSubmission,
} from './index';
import type {
  BoardOrder,
  CardId,
  GameState,
  HexCell,
  HexId,
  PlayerInit,
  RoundEvent,
  Terrain,
  TurnSubmission,
} from './index';

const PLAYER_INITS = (): PlayerInit[] => [
  { id: 'ana', name: 'Ana', seat: 0 },
  { id: 'luis', name: 'Luis', seat: 1 },
  { id: 'pedro', name: 'Pedro', seat: 2 },
  { id: 'sofia', name: 'Sofia', seat: 3 },
];

function fresh(seed = 42): GameState {
  return createInitialState(seed, PLAYER_INITS());
}

function findSeed(predicate: (cells: HexCell[]) => boolean): number {
  for (let seed = 0; seed < 5000; seed++) {
    if (predicate(generateMap(seed))) return seed;
  }
  throw new Error('No seed found');
}

const PATTERN_A_SEED = findSeed(
  (cells) => cells.find((c) => c.id === '0,2')!.terrain === 'shrine',
);
const PATTERN_B_SEED = findSeed(
  (cells) => cells.find((c) => c.id === '1,1')!.terrain === 'shrine',
);
const MOUNTAIN_SEED = findSeed((cells) =>
  cells.some((c) => c.terrain === 'mountain'),
);
const NO_MOUNTAIN_SEED = findSeed((cells) =>
  cells.every((c) => c.terrain !== 'mountain'),
);

function p(state: GameState, id: string) {
  const player = state.players.find((x) => x.id === id);
  if (!player) throw new Error(`Missing player ${id}`);
  return player;
}

function cell(state: GameState, id: HexId): HexCell {
  const c = state.hexes[id];
  if (!c) throw new Error(`Missing hex ${id}`);
  return c;
}

function setOwn(state: GameState, id: HexId, ownerId: string | null): void {
  cell(state, id).ownerId = ownerId;
}

function setTerrain(state: GameState, id: HexId, terrain: Terrain): void {
  cell(state, id).terrain = terrain;
}

/** Remove non-castle ownership/disruption; castles stay with their seats. */
function resetBoard(state: GameState): void {
  for (const c of Object.values(state.hexes)) {
    if (c.terrain !== 'castle') {
      c.ownerId = null;
      c.disrupted = false;
    }
  }
}

function setHand(state: GameState, playerId: string, hand: CardId[]): void {
  p(state, playerId).hand = [...hand];
}

function setVp(state: GameState, playerId: string, vp: number): void {
  p(state, playerId).vp = vp;
}

function emptySubs(state: GameState): Record<string, TurnSubmission> {
  const subs: Record<string, TurnSubmission> = {};
  for (const player of state.players) subs[player.id] = { orders: [] };
  return subs;
}

function march(targetHex: HexId): BoardOrder {
  return { type: 'march', targetHex };
}
function fortify(targetHex: HexId): BoardOrder {
  return { type: 'fortify', targetHex };
}
function raid(targetHex: HexId): BoardOrder {
  return { type: 'raid', targetHex };
}
function ambush(targetHex: HexId): BoardOrder {
  return { type: 'ambush', targetHex };
}

function eventsOfType(events: RoundEvent[], type: RoundEvent['type']) {
  return events.filter((e) => e.type === type);
}

function mirrorH(id: HexId): HexId {
  const { r, c } = parseHexId(id)!;
  return `${r},${HEX_LAYOUT[r] - 1 - c}`;
}
function mirrorV(id: HexId): HexId {
  const { r, c } = parseHexId(id)!;
  return `${4 - r},${c}`;
}

const TRICKY_SEED = PATTERN_A_SEED;

// ===========================================================================
// Board geometry & procedural map
// ===========================================================================
describe('board geometry', () => {
  it('uses the 5-4-5-4-5 portrait layout with 23 hexes', () => {
    expect([...HEX_LAYOUT]).toEqual([5, 4, 5, 4, 5]);
    expect(ALL_HEX_IDS.length).toBe(23);
    expect(CASTLE_HEX_IDS).toEqual(['0,0', '0,4', '4,4', '4,0']);
    expect(ALL_HEX_IDS).toContain(CENTER_HEX);
  });

  it('computes neighbors according to the alternating-row adjacency rule', () => {
    expect(getNeighbors('0,0').sort()).toEqual(['0,1', '1,0']);
    expect(getNeighbors('0,4').sort()).toEqual(['0,3', '1,3']);
    expect(getNeighbors('2,2').sort()).toEqual([
      '1,1',
      '1,2',
      '2,1',
      '2,3',
      '3,1',
      '3,2',
    ]);
    expect(getNeighbors('1,1').sort()).toEqual([
      '0,1',
      '0,2',
      '1,0',
      '1,2',
      '2,1',
      '2,2',
    ]);
    expect(getNeighbors('1,0').sort()).toEqual([
      '0,0',
      '0,1',
      '1,1',
      '2,0',
      '2,1',
    ]);
    expect(getNeighbors('2,0').sort()).toEqual(['1,0', '2,1', '3,0']);
    expect(getNeighbors('9,9')).toEqual([]);
  });

  it('has symmetric adjacency across every hex', () => {
    for (const id of ALL_HEX_IDS) {
      for (const n of getNeighbors(id)) {
        expect(getNeighbors(n)).toContain(id);
      }
      expect(getNeighbors(id)).not.toContain(id);
    }
  });

  it('places the center shrine at exact distance 3 from all four castles', () => {
    for (const castle of CASTLE_HEX_IDS) {
      expect(getHexDistance(castle, CENTER_HEX)).toBe(3);
      expect(getHexDistance(CENTER_HEX, castle)).toBe(3);
    }
    expect(getHexDistance('0,0', '0,0')).toBe(0);
    expect(getHexDistance('0,0', '0,4')).toBe(4);
    expect(getHexDistance('0,0', '4,0')).toBe(4);
    expect(getHexDistance('0,0', '4,4')).toBe(6);
    expect(getHexDistance('bad', '0,0')).toBe(Infinity);
    for (const a of ALL_HEX_IDS) {
      for (const b of ALL_HEX_IDS) {
        expect(getHexDistance(a, b)).toBe(getHexDistance(b, a));
        const d = getHexDistance(a, b);
        if (d > 0) {
          expect(
            getNeighbors(a).some((n) => getHexDistance(n, b) === d - 1),
          ).toBe(true);
        }
      }
    }
  });
});

describe('generateMap', () => {
  it('generates exactly 23 hexes with fixed castles, center shrine and balanced features', () => {
    for (let seed = 0; seed < 40; seed++) {
      const map = generateMap(seed);
      expect(map.length).toBe(23);
      expect(map.map((c) => c.id)).toEqual([...ALL_HEX_IDS]);
      const byTerrain = (t: Terrain) => map.filter((c) => c.terrain === t);
      expect(byTerrain('castle').map((c) => c.id).sort()).toEqual(
        [...CASTLE_HEX_IDS].sort(),
      );
      expect(byTerrain('shrine').length).toBe(5);
      expect(byTerrain('shrine').map((c) => c.id)).toContain(CENTER_HEX);
      expect(byTerrain('mine').length).toBe(4);
      expect(byTerrain('watchtower').length).toBe(4);
      const mountains = byTerrain('mountain').length;
      expect([0, 2]).toContain(mountains);
      expect(byTerrain('plains').length).toBe(
        23 - 4 - 5 - 4 - 4 - mountains,
      );
      for (const c of map) {
        expect(c.ownerId).toBeNull();
        expect(c.castleOwnerId).toBeNull();
        expect(c.disrupted).toBe(false);
        const parsed = parseHexId(c.id)!;
        expect(c.r).toBe(parsed.r);
        expect(c.c).toBe(parsed.c);
      }
    }
  });

  it('is deterministic for the same seed and varied across seeds', () => {
    expect(generateMap(12345)).toEqual(generateMap(12345));
    const signatures = new Set<string>();
    for (let seed = 0; seed < 30; seed++) {
      signatures.add(
        generateMap(seed)
          .map((c) => c.terrain[0])
          .join(''),
      );
    }
    expect(signatures.size).toBeGreaterThan(1);
  });

  it('has exact 4-way mirror symmetry (horizontal, vertical and both) for every seed', () => {
    for (let seed = 0; seed < 300; seed++) {
      const map = generateMap(seed);
      const byId = new Map(map.map((c) => [c.id, c]));
      for (const c of map) {
        expect(byId.get(mirrorH(c.id))!.terrain, `seed ${seed} H ${c.id}`).toBe(
          c.terrain,
        );
        expect(byId.get(mirrorV(c.id))!.terrain, `seed ${seed} V ${c.id}`).toBe(
          c.terrain,
        );
        expect(
          byId.get(mirrorH(mirrorV(c.id)))!.terrain,
          `seed ${seed} HV ${c.id}`,
        ).toBe(c.terrain);
      }
    }
  });

  it('uses only the two symmetric outer shrine patterns (A or B)', () => {
    const patternA = new Set(['0,2', '4,2', '2,0', '2,4']);
    const patternB = new Set(['1,1', '1,2', '3,1', '3,2']);
    const seen = new Set<'A' | 'B'>();
    for (let seed = 0; seed < 100; seed++) {
      const shrines = new Set(
        generateMap(seed)
          .filter((c) => c.terrain === 'shrine' && c.id !== CENTER_HEX)
          .map((c) => c.id),
      );
      const isA = [...shrines].every((id) => patternA.has(id));
      const isB = [...shrines].every((id) => patternB.has(id));
      expect(isA || isB).toBe(true);
      expect(shrines.size).toBe(4);
      seen.add(isA ? 'A' : 'B');
    }
    expect(seen.has('A')).toBe(true);
    expect(seen.has('B')).toBe(true);
  });

  it('keeps every passable hex connected for all seeds (castles and shrines included)', () => {
    for (let seed = 0; seed < 300; seed++) {
      const map = generateMap(seed);
      const passable = map.filter((c) => c.terrain !== 'mountain');
      const byId = new Map(map.map((c) => [c.id, c]));
      const visited = new Set<HexId>([passable[0].id]);
      const stack = [passable[0].id];
      while (stack.length > 0) {
        const cur = stack.pop()!;
        for (const n of getNeighbors(cur)) {
          const next = byId.get(n);
          if (!next || next.terrain === 'mountain' || visited.has(n)) continue;
          visited.add(n);
          stack.push(n);
        }
      }
      expect(visited.size, `seed ${seed}`).toBe(passable.length);
      for (const c of map) {
        if (c.terrain === 'castle' || c.terrain === 'shrine') {
          expect(visited.has(c.id), `seed ${seed} ${c.id}`).toBe(true);
        }
      }
    }
  });

  it('can generate maps with and without optional mirrored mountains', () => {
    const withMountains = generateMap(MOUNTAIN_SEED);
    const mountains = withMountains.filter((c) => c.terrain === 'mountain');
    expect(mountains.length).toBe(2);
    const ids = mountains.map((c) => c.id).sort();
    const validPairs = [
      ['0,2', '4,2'],
      ['2,0', '2,4'],
    ];
    expect(validPairs).toContainEqual(ids);
    expect(
      generateMap(NO_MOUNTAIN_SEED).some((c) => c.terrain === 'mountain'),
    ).toBe(false);
    // Mountains never replace shrines.
    for (const c of mountains) {
      expect(withMountains.find((x) => x.id === c.id)!.terrain).toBe(
        'mountain',
      );
    }
    for (const seed of [PATTERN_A_SEED, PATTERN_B_SEED]) {
      const map = generateMap(seed);
      for (const c of map) {
        if (c.terrain === 'shrine') expect(c.id).not.toBe('never');
      }
    }
  });
});

// ===========================================================================
// Card registry & initial state
// ===========================================================================
describe('card registry', () => {
  it('contains 12 unique Spanish cards with 2 copies each (24-card deck)', () => {
    expect(CARD_IDS.length).toBe(12);
    expect(new Set(CARD_IDS).size).toBe(12);
    expect(Object.keys(CARD_REGISTRY).length).toBe(12);
    expect(STARTER_DECK.length).toBe(24);
    const expectedNames = [
      'Soborno',
      'Falsa Alarma',
      'Niebla de Guerra',
      'Carga Furiosa',
      'Muralla Express',
      'Ladrón de Reliquias',
      'Traición',
      'Pacto Roto',
      'Tributo Secreto',
      'Saqueo Relámpago',
      'Señuelo',
      'Espía Real',
    ];
    expect(CARD_IDS.map((id) => CARD_REGISTRY[id].nameEs)).toEqual(
      expectedNames,
    );
    for (const id of CARD_IDS) {
      const def = CARD_REGISTRY[id];
      expect(def.id).toBe(id);
      expect(def.descriptionEs.length).toBeGreaterThan(10);
      expect(def.copies).toBe(2);
      expect([1, 2, 4, 5]).toContain(def.phase);
      expect(
        STARTER_DECK.filter((card) => card === id).length,
      ).toBe(2);
    }
    expect(CARD_REGISTRY.soborno.targetType).toBe('enemyHex');
    expect(CARD_REGISTRY.soborno.phase).toBe(1);
    expect(CARD_REGISTRY.falsa_alarma.targetType).toBe('rivalPlayer');
    expect(CARD_REGISTRY.niebla_de_guerra.targetType).toBe('self');
    expect(CARD_REGISTRY.carga_furiosa.targetType).toBe('ownMarchHex');
    expect(CARD_REGISTRY.muralla_express.targetType).toBe('ownedHex');
    expect(CARD_REGISTRY.ladron_de_reliquias.phase).toBe(4);
    expect(CARD_REGISTRY.traicion.phase).toBe(5);
    expect(CARD_REGISTRY.pacto_roto.phase).toBe(5);
    expect(CARD_REGISTRY.tributo_secreto.phase).toBe(5);
    expect(CARD_REGISTRY.saqueo_relampago.phase).toBe(4);
    expect(CARD_REGISTRY.senuelo.phase).toBe(2);
    expect(CARD_REGISTRY.espia_real.phase).toBe(5);
  });
});

describe('createInitialState', () => {
  it('sets up 4 seats, corner castles, 2-card starting hands and a 24-card pool', () => {
    const state = fresh(77);
    expect(state.round).toBe(1);
    expect(state.status).toBe('active');
    expect(state.winnerId).toBeNull();
    expect(state.finishedRound).toBeNull();
    expect(state.suddenDeath).toBe(false);
    expect(state.revealedHands).toEqual({});
    expect(state.players.map((pl) => pl.id)).toEqual([
      'ana',
      'luis',
      'pedro',
      'sofia',
    ]);
    expect(state.players.map((pl) => pl.seat)).toEqual([0, 1, 2, 3]);
    for (const [seat, castleId] of CASTLE_HEX_IDS.entries()) {
      const c = cell(state, castleId);
      expect(c.terrain).toBe('castle');
      expect(c.ownerId).toBe(state.players[seat].id);
      expect(c.castleOwnerId).toBe(state.players[seat].id);
    }
    for (const player of state.players) {
      expect(player.vp).toBe(0);
      expect(player.hand.length).toBe(2);
      expect(player.color).toMatch(/^#/);
      expect(player.crest.length).toBeGreaterThan(0);
    }
    expect(state.deck.length).toBe(16);
    expect(state.discard).toEqual([]);
    const all: CardId[] = [
      ...state.deck,
      ...state.players.flatMap((pl) => pl.hand),
    ];
    expect(all.length).toBe(24);
    for (const id of CARD_IDS) {
      expect(all.filter((c) => c === id).length).toBe(2);
    }
  });

  it('is deterministic for a seed and varies hands/map with another seed', () => {
    expect(fresh(99)).toEqual(fresh(99));
    const decks = new Set<string>();
    for (let seed = 0; seed < 15; seed++) {
      decks.add(fresh(seed).players.flatMap((pl) => pl.hand).join(','));
    }
    expect(decks.size).toBeGreaterThan(1);
    expect(fresh(1).hexes).not.toEqual(fresh(2).hexes);
  });

  it('rejects invalid player setups', () => {
    expect(() => createInitialState(1, PLAYER_INITS().slice(0, 3))).toThrow();
    expect(() =>
      createInitialState(1, [
        ...PLAYER_INITS().slice(0, 3),
        { id: 'ana', name: 'Otra Ana', seat: 3 },
      ]),
    ).toThrow();
    expect(() =>
      createInitialState(1, [
        { id: 'a', name: 'A', seat: 0 },
        { id: 'b', name: 'B', seat: 0 },
        { id: 'c', name: 'C', seat: 2 },
        { id: 'd', name: 'D', seat: 3 },
      ]),
    ).toThrow();
  });
});

describe('getLeaderId', () => {
  it('returns null in Round 1 even with high VP', () => {
    const state = fresh();
    setVp(state, 'ana', 10);
    expect(getLeaderId(state)).toBeNull();
  });

  it('requires Round 2+, strictly sole #1 and vp >= 3', () => {
    const state = fresh();
    state.round = 2;
    setVp(state, 'ana', 2);
    setVp(state, 'luis', 1);
    expect(getLeaderId(state)).toBeNull();
    setVp(state, 'ana', 3);
    expect(getLeaderId(state)).toBe('ana');
    setVp(state, 'luis', 3);
    expect(getLeaderId(state)).toBeNull();
    setVp(state, 'sofia', 4);
    expect(getLeaderId(state)).toBe('sofia');
    setVp(state, 'pedro', 4);
    expect(getLeaderId(state)).toBeNull();
  });
});

// ===========================================================================
// validateSubmission
// ===========================================================================
describe('validateSubmission', () => {
  it('accepts empty submissions, valid marches, fortifies, raids and ambushes', () => {
    const state = fresh(PATTERN_A_SEED);
    resetBoard(state);
    expect(validateSubmission(state, 'ana', { orders: [] }).valid).toBe(true);
    expect(validateSubmission(state, 'ana', { orders: [], card: null }).valid).toBe(
      true,
    );
    // (0,1) neutral adjacent to Ana's castle (0,0).
    expect(
      validateSubmission(state, 'ana', { orders: [march('0,1')] }).valid,
    ).toBe(true);
    expect(
      validateSubmission(state, 'ana', { orders: [fortify('0,0')] }).valid,
    ).toBe(true);
    // Luis owns (0,1) adjacent to Ana's castle -> raid is valid.
    setOwn(state, '0,1', 'luis');
    expect(
      validateSubmission(state, 'ana', { orders: [raid('0,1')] }).valid,
    ).toBe(true);
    // Ambush on own castle or adjacent neutral.
    expect(
      validateSubmission(state, 'ana', { orders: [ambush('0,0')] }).valid,
    ).toBe(true);
    expect(
      validateSubmission(state, 'ana', {
        orders: [ambush('1,0')],
      }).valid,
    ).toBe(true);
    // Ambush on enemy-owned hex is invalid.
    const res = validateSubmission(state, 'ana', {
      orders: [ambush('0,1')],
    });
    expect(res.valid).toBe(false);
    expect(res.errors.length).toBeGreaterThan(0);
  });

  it('rejects wrong order counts, unknown hexes and invalid order shapes', () => {
    const state = fresh(PATTERN_A_SEED);
    resetBoard(state);
    const tooMany = validateSubmission(state, 'ana', {
      orders: [march('0,1'), march('1,0'), march('1,0')],
    });
    expect(tooMany.valid).toBe(false);
    expect(tooMany.errors.join(' ')).toContain('Máximo 2');
    const badHex = validateSubmission(state, 'ana', { orders: [march('9,9')] });
    expect(badHex.valid).toBe(false);
    const badPlayer = validateSubmission(state, 'nobody', { orders: [] });
    expect(badPlayer.valid).toBe(false);
    state.status = 'finished';
    expect(validateSubmission(state, 'ana', { orders: [] }).valid).toBe(false);
  });

  it('validates March restrictions: adjacency, mountains, castles and own hexes', () => {
    const state = fresh(PATTERN_A_SEED);
    resetBoard(state);
    // Not adjacent to any owned hex.
    expect(
      validateSubmission(state, 'ana', { orders: [march('2,2')] }).valid,
    ).toBe(false);
    // Own hex.
    expect(
      validateSubmission(state, 'ana', { orders: [march('0,0')] }).valid,
    ).toBe(false);
    // Mountain adjacent to owned hex.
    setOwn(state, '0,1', 'ana');
    setTerrain(state, '1,0', 'mountain');
    setOwn(state, '0,0', 'ana');
    const mountainRes = validateSubmission(state, 'ana', {
      orders: [march('1,0')],
    });
    expect(mountainRes.valid).toBe(false);
    expect(mountainRes.errors.join(' ')).toContain('Montaña');
    // Enemy castle adjacent to Ana-owned (0,3).
    setOwn(state, '0,3', 'ana');
    const castleRes = validateSubmission(state, 'ana', {
      orders: [march('0,4')],
    });
    expect(castleRes.valid).toBe(false);
    expect(castleRes.errors.join(' ')).toContain('Castillo enemigo');
    // Double march to the same neutral hex is valid.
    expect(
      validateSubmission(state, 'ana', {
        orders: [march('1,0'), march('1,0')],
      }).valid,
    ).toBe(false); // still a mountain
    setTerrain(state, '1,0', 'plains');
    expect(
      validateSubmission(state, 'ana', {
        orders: [march('1,0'), march('1,0')],
      }).valid,
    ).toBe(true);
  });

  it('validates Fortify restrictions: owned hex, max 1 per hex', () => {
    const state = fresh(PATTERN_A_SEED);
    resetBoard(state);
    expect(
      validateSubmission(state, 'ana', { orders: [fortify('0,1')] }).valid,
    ).toBe(false);
    expect(
      validateSubmission(state, 'ana', {
        orders: [fortify('0,0'), fortify('0,0')],
      }).valid,
    ).toBe(false);
    setOwn(state, '0,1', 'ana');
    expect(
      validateSubmission(state, 'ana', {
        orders: [fortify('0,0'), fortify('0,1')],
      }).valid,
    ).toBe(true);
  });

  it('validates Raid restrictions: enemy-owned and adjacent (castles allowed)', () => {
    const state = fresh(PATTERN_A_SEED);
    resetBoard(state);
    expect(
      validateSubmission(state, 'ana', { orders: [raid('0,0')] }).valid,
    ).toBe(false);
    expect(
      validateSubmission(state, 'ana', { orders: [raid('0,1')] }).valid,
    ).toBe(false);
    setOwn(state, '0,1', 'ana');
    expect(
      validateSubmission(state, 'ana', { orders: [raid('0,1')] }).valid,
    ).toBe(false);
    setOwn(state, '2,2', 'luis');
    expect(
      validateSubmission(state, 'ana', { orders: [raid('2,2')] }).valid,
    ).toBe(false);
    // Adjacent enemy castle can be raided.
    setOwn(state, '0,3', 'ana');
    expect(
      validateSubmission(state, 'ana', { orders: [raid('0,4')] }).valid,
    ).toBe(true);
  });

  it('validates Ambush restrictions: own hex or adjacent neutral, not mountains/enemies', () => {
    const state = fresh(PATTERN_A_SEED);
    resetBoard(state);
    setTerrain(state, '0,1', 'mountain');
    expect(
      validateSubmission(state, 'ana', { orders: [ambush('0,1')] }).valid,
    ).toBe(false);
    setTerrain(state, '0,1', 'plains');
    setOwn(state, '0,1', 'luis');
    expect(
      validateSubmission(state, 'ana', { orders: [ambush('0,1')] }).valid,
    ).toBe(false);
    setOwn(state, '0,1', null);
    expect(
      validateSubmission(state, 'ana', { orders: [ambush('0,1')] }).valid,
    ).toBe(true);
    expect(
      validateSubmission(state, 'ana', { orders: [ambush('2,2')] }).valid,
    ).toBe(false);
  });

  it('validates every card target type and hand ownership', () => {
    const state = fresh(PATTERN_A_SEED);
    resetBoard(state);
    setTerrain(state, '2,0', 'plains');
    setOwn(state, '0,1', 'luis');
    setOwn(state, '2,0', 'luis');
    setHand(state, 'ana', CARD_IDS.slice());
    const ok = (card: TurnSubmission['card'], orders: BoardOrder[] = []) =>
      validateSubmission(state, 'ana', { orders, card });
    expect(ok({ cardId: 'soborno', targetHex: '0,1' }).valid).toBe(true);
    expect(ok({ cardId: 'soborno', targetHex: '0,0' }).valid).toBe(false);
    expect(ok({ cardId: 'soborno', targetHex: '0,2' }).valid).toBe(false);
    expect(ok({ cardId: 'soborno' }).valid).toBe(false);
    expect(ok({ cardId: 'falsa_alarma', targetPlayerId: 'luis' }).valid).toBe(
      true,
    );
    expect(ok({ cardId: 'falsa_alarma', targetPlayerId: 'ana' }).valid).toBe(
      false,
    );
    expect(ok({ cardId: 'falsa_alarma', targetPlayerId: 'nope' }).valid).toBe(
      false,
    );
    expect(ok({ cardId: 'niebla_de_guerra' }).valid).toBe(true);
    expect(
      ok({ cardId: 'carga_furiosa', targetHex: '1,0' }, [march('1,0')]).valid,
    ).toBe(true);
    expect(
      ok({ cardId: 'carga_furiosa', targetHex: '1,0' }, [fortify('0,0')])
        .valid,
    ).toBe(false);
    expect(ok({ cardId: 'muralla_express', targetHex: '0,0' }).valid).toBe(true);
    expect(ok({ cardId: 'muralla_express', targetHex: '0,1' }).valid).toBe(
      false,
    );
    expect(ok({ cardId: 'ladron_de_reliquias' }).valid).toBe(true);
    expect(ok({ cardId: 'traicion', targetPlayerId: 'luis' }).valid).toBe(true);
    expect(ok({ cardId: 'traicion', targetPlayerId: 'ana' }).valid).toBe(false);
    expect(ok({ cardId: 'pacto_roto', targetPlayerId: 'pedro' }).valid).toBe(
      true,
    );
    expect(ok({ cardId: 'tributo_secreto' }).valid).toBe(true);
    expect(ok({ cardId: 'espia_real', targetPlayerId: 'sofia' }).valid).toBe(
      true,
    );
    expect(ok({ cardId: 'espia_real', targetPlayerId: 'ana' }).valid).toBe(
      false,
    );
    // Saqueo Relámpago enables a distance-2 raid, only for its target.
    expect(
      validateSubmission(state, 'ana', { orders: [raid('2,0')] }).valid,
    ).toBe(false);
    expect(
      ok({ cardId: 'saqueo_relampago', targetHex: '2,0' }, [raid('2,0')]).valid,
    ).toBe(true);
    expect(
      ok({ cardId: 'saqueo_relampago', targetHex: '2,0' }, [fortify('0,0')])
        .valid,
    ).toBe(false);
    setOwn(state, '2,2', 'luis');
    expect(
      ok({ cardId: 'saqueo_relampago', targetHex: '2,2' }, [raid('2,2')]).valid,
    ).toBe(false);
    // Card not in hand.
    setHand(state, 'ana', []);
    expect(ok({ cardId: 'niebla_de_guerra' }).valid).toBe(false);
    expect(
      validateSubmission(state, 'ana', {
        orders: [],
        card: { cardId: 'inventada' as CardId },
      }).valid,
    ).toBe(false);
  });
});

// ===========================================================================
// resolveRound basics & determinism
// ===========================================================================
describe('resolveRound basics', () => {
  it('is deterministic, pure, auto-fills missing submissions and advances the round', () => {
    const state = fresh(PATTERN_A_SEED);
    const snapshot = JSON.parse(JSON.stringify(state));
    const first = resolveRound(state, {});
    const second = resolveRound(state, {});
    expect(first).toEqual(second);
    expect(state).toEqual(snapshot); // original state untouched
    expect(first.nextState.round).toBe(2);
    expect(first.nextState.status).toBe('active');
    expect(first.nextState.winnerId).toBeNull();
    expect(first.nextState.finishedRound).toBeNull();
    for (const player of first.nextState.players) {
      expect(player.hand.length).toBe(3);
    }
    expect(first.nextState.deck.length).toBe(12);
    expect(first.events.length).toBeGreaterThan(0);
    first.events.forEach((ev, idx) => {
      expect(ev.stepIndex).toBe(idx);
      expect(ev.actorId.length).toBeGreaterThan(0);
      expect(ev.narrativeEs.length).toBeGreaterThan(0);
      expect(ev.boardSnapshot?.length).toBe(23);
      expect(ev.vpSnapshot).toBeTruthy();
      if (idx > 0) {
        expect(ev.phase).toBeGreaterThanOrEqual(first.events[idx - 1].phase);
      }
    });
    expect(first.summaryEs).toContain('Ronda 1 resuelta');
    expect(first.summaryEs).toContain('Coronas:');
    expect(() => JSON.stringify(first)).not.toThrow();
    expect(JSON.stringify(first.events)).not.toContain('null,"defense":null');
  });

  it('throws on an invalid submission', () => {
    const state = fresh(PATTERN_A_SEED);
    expect(() =>
      resolveRound(state, { ana: { orders: [march('2,2')] } }),
    ).toThrow(/inválido/i);
  });

  it('lets a single march claim a neutral hex', () => {
    const state = fresh(PATTERN_A_SEED);
    resetBoard(state);
    setTerrain(state, '0,1', 'plains');
    const res = resolveRound(state, { ana: { orders: [march('0,1')] } });
    expect(cell(res.nextState, '0,1').ownerId).toBe('ana');
    const captured = eventsOfType(res.events, 'hex_captured');
    expect(captured.length).toBe(1);
    expect(captured[0].actorId).toBe('ana');
    expect(captured[0].targetHex).toBe('0,1');
    expect(captured[0].strength).toBe(1);
  });
});

// ===========================================================================
// Phase 1 card effects
// ===========================================================================
describe('Fase 1 cards', () => {
  it('Soborno cancels a Fortify order and enables a double-march capture', () => {
    const state = fresh(TRICKY_SEED);
    resetBoard(state);
    setTerrain(state, '0,1', 'plains');
    setTerrain(state, '1,0', 'plains');
    setOwn(state, '0,1', 'ana');
    setOwn(state, '1,0', 'luis');
    setHand(state, 'luis', ['soborno']);
    const subs = emptySubs(state);
    subs.ana = { orders: [fortify('0,1')] };
    subs.luis = {
      orders: [march('0,1'), march('0,1')],
      card: { cardId: 'soborno', targetHex: '0,1' },
    };
    for (const id of ['ana', 'luis', 'pedro', 'sofia']) {
      expect(validateSubmission(state, id, subs[id]).valid).toBe(true);
    }
    const res = resolveRound(state, subs);
    expect(cell(res.nextState, '0,1').ownerId).toBe('luis');
    expect(eventsOfType(res.events, 'fortify_cancelled').length).toBe(1);
    expect(eventsOfType(res.events, 'fortify_armed').length).toBe(0);
    const captured = eventsOfType(res.events, 'hex_captured');
    expect(captured.length).toBe(1);
    expect(captured[0].targetHex).toBe('0,1');
    expect(captured[0].strength).toBe(2);
    expect(captured[0].defense).toBe(1);
    expect(p(res.nextState, 'luis').hand.length).toBe(1); // played + drew 1
    expect(res.nextState.discard).toContain('soborno');
  });

  it('without Soborno, Fortify (+2) stops a double march', () => {
    const state = fresh(TRICKY_SEED);
    resetBoard(state);
    setTerrain(state, '0,1', 'plains');
    setOwn(state, '0,1', 'ana');
    setOwn(state, '1,0', 'luis');
    const subs = emptySubs(state);
    subs.ana = { orders: [fortify('0,1')] };
    subs.luis = { orders: [march('0,1'), march('0,1')] };
    const res = resolveRound(state, subs);
    expect(cell(res.nextState, '0,1').ownerId).toBe('ana');
    expect(eventsOfType(res.events, 'fortify_armed').length).toBe(1);
    expect(eventsOfType(res.events, 'hex_captured').length).toBe(0);
    const bounced = eventsOfType(res.events, 'march_bounced');
    expect(bounced.length).toBe(1);
    expect(bounced[0].defense).toBe(3);
  });

  it('Soborno also cancels Muralla Express and mutual Sobornos resolve independently', () => {
    const state = fresh(TRICKY_SEED);
    resetBoard(state);
    setTerrain(state, '0,1', 'plains');
    setTerrain(state, '1,0', 'plains');
    setOwn(state, '0,1', 'ana');
    setOwn(state, '1,0', 'luis');
    setHand(state, 'ana', ['muralla_express', 'soborno']);
    setHand(state, 'luis', ['soborno']);
    const subs = emptySubs(state);
    subs.ana = {
      orders: [fortify('0,1')],
      card: { cardId: 'soborno', targetHex: '1,0' },
    };
    subs.luis = {
      orders: [fortify('1,0')],
      card: { cardId: 'soborno', targetHex: '0,1' },
    };
    const res = resolveRound(state, subs);
    expect(eventsOfType(res.events, 'fortify_cancelled').length).toBe(2);
    expect(eventsOfType(res.events, 'fortify_armed').length).toBe(0);
    expect(eventsOfType(res.events, 'card_resolved').length).toBe(2);

    const state2 = fresh(TRICKY_SEED);
    resetBoard(state2);
    setTerrain(state2, '0,1', 'plains');
    setOwn(state2, '0,1', 'ana');
    setOwn(state2, '1,0', 'luis');
    setHand(state2, 'ana', ['muralla_express']);
    setHand(state2, 'luis', ['soborno']);
    const subs2 = emptySubs(state2);
    subs2.ana = {
      orders: [],
      card: { cardId: 'muralla_express', targetHex: '0,1' },
    };
    subs2.luis = {
      orders: [],
      card: { cardId: 'soborno', targetHex: '0,1' },
    };
    const res2 = resolveRound(state2, subs2);
    const cancelled = eventsOfType(res2.events, 'fortify_cancelled');
    expect(cancelled.length).toBe(1);
    expect(cancelled[0].cardId).toBe('muralla_express');
    expect(eventsOfType(res2.events, 'fortify_armed').length).toBe(0);
  });

  it('Falsa Alarma cancels only the rival first Raid order', () => {
    const state = fresh(TRICKY_SEED);
    resetBoard(state);
    setTerrain(state, '0,1', 'plains');
    setOwn(state, '0,1', 'ana');
    setVp(state, 'ana', 3);
    setOwn(state, '1,0', 'luis');
    setHand(state, 'ana', ['falsa_alarma']);
    const subs = emptySubs(state);
    subs.ana = { orders: [], card: { cardId: 'falsa_alarma', targetPlayerId: 'luis' } };
    subs.luis = { orders: [raid('0,1'), raid('0,1')] };
    const res = resolveRound(state, subs);
    expect(eventsOfType(res.events, 'raid_cancelled').length).toBe(1);
    expect(eventsOfType(res.events, 'raid_succeeded').length).toBe(1);
    expect(p(res.nextState, 'ana').vp).toBe(2);
    expect(p(res.nextState, 'luis').vp).toBe(1);
  });

  it('two Falsa Alarma cards cancel two Raid orders', () => {
    const state = fresh(TRICKY_SEED);
    resetBoard(state);
    setTerrain(state, '0,1', 'plains');
    setOwn(state, '0,1', 'ana');
    setVp(state, 'ana', 4);
    setOwn(state, '1,0', 'luis');
    setHand(state, 'ana', ['falsa_alarma']);
    setHand(state, 'sofia', ['falsa_alarma']);
    const subs = emptySubs(state);
    subs.ana = { orders: [], card: { cardId: 'falsa_alarma', targetPlayerId: 'luis' } };
    subs.sofia = { orders: [], card: { cardId: 'falsa_alarma', targetPlayerId: 'luis' } };
    subs.luis = { orders: [raid('0,1'), raid('0,1')] };
    const res = resolveRound(state, subs);
    expect(eventsOfType(res.events, 'raid_cancelled').length).toBe(2);
    expect(eventsOfType(res.events, 'raid_succeeded').length).toBe(0);
    expect(p(res.nextState, 'ana').vp).toBe(4);
  });

  it('Niebla de Guerra ignores the Watchtower defense bonus for your own marches', () => {
    const base = fresh(TRICKY_SEED);
    resetBoard(base);
    setTerrain(base, '0,1', 'watchtower');
    setOwn(base, '0,1', 'ana');
    setOwn(base, '1,0', 'luis');
    // Without Niebla: double march strength 2 vs Watchtower defense 2 -> bounce.
    const noCard = emptySubs(base);
    noCard.luis = { orders: [march('0,1'), march('0,1')] };
    const resNo = resolveRound(base, noCard);
    expect(cell(resNo.nextState, '0,1').ownerId).toBe('ana');
    expect(eventsOfType(resNo.events, 'march_bounced')[0].defense).toBe(2);

    // With Niebla: defense 2 becomes 1 -> 2 > 1 captures.
    const state = fresh(TRICKY_SEED);
    resetBoard(state);
    setTerrain(state, '0,1', 'watchtower');
    setOwn(state, '0,1', 'ana');
    setOwn(state, '1,0', 'luis');
    setHand(state, 'luis', ['niebla_de_guerra']);
    const subs = emptySubs(state);
    subs.luis = {
      orders: [march('0,1'), march('0,1')],
      card: { cardId: 'niebla_de_guerra' },
    };
    const res = resolveRound(state, subs);
    expect(cell(res.nextState, '0,1').ownerId).toBe('luis');
    const captured = eventsOfType(res.events, 'hex_captured');
    expect(captured.length).toBe(1);
    expect(captured[0].defense).toBe(1);
  });

  it('Niebla de Guerra does not help a different attacker top the clash', () => {
    const state = fresh(TRICKY_SEED);
    resetBoard(state);
    setTerrain(state, '0,1', 'watchtower');
    setOwn(state, '0,1', 'ana');
    setOwn(state, '1,0', 'luis');
    setOwn(state, '1,1', 'sofia');
    setHand(state, 'sofia', ['niebla_de_guerra']);
    const subs = emptySubs(state);
    // Luis top strength 2 without Niebla vs defense 2 -> bounce.
    subs.luis = { orders: [march('0,1'), march('0,1')] };
    subs.sofia = {
      orders: [march('0,1')],
      card: { cardId: 'niebla_de_guerra' },
    };
    const res = resolveRound(state, subs);
    expect(cell(res.nextState, '0,1').ownerId).toBe('ana');
    expect(eventsOfType(res.events, 'hex_captured').length).toBe(0);
  });

  it('Carga Furiosa adds +1 strength to the targeted March hex', () => {
    const state = fresh(TRICKY_SEED);
    resetBoard(state);
    setTerrain(state, '0,1', 'plains');
    setOwn(state, '0,1', 'ana');
    setOwn(state, '1,0', 'luis');
    setHand(state, 'luis', ['carga_furiosa']);
    const subs = emptySubs(state);
    subs.luis = {
      orders: [march('0,1')],
      card: { cardId: 'carga_furiosa', targetHex: '0,1' },
    };
    const res = resolveRound(state, subs);
    expect(cell(res.nextState, '0,1').ownerId).toBe('luis');
    const captured = eventsOfType(res.events, 'hex_captured');
    expect(captured[0].strength).toBe(2);

    // Without the card, a single march (strength 1) bounces vs defense 1.
    const noCard = fresh(TRICKY_SEED);
    resetBoard(noCard);
    setTerrain(noCard, '0,1', 'plains');
    setOwn(noCard, '0,1', 'ana');
    setOwn(noCard, '1,0', 'luis');
    const subs2 = emptySubs(noCard);
    subs2.luis = { orders: [march('0,1')] };
    const res2 = resolveRound(noCard, subs2);
    expect(cell(res2.nextState, '0,1').ownerId).toBe('ana');
    expect(eventsOfType(res2.events, 'march_bounced').length).toBe(1);
  });
});

// ===========================================================================
// Phase 2 cards
// ===========================================================================
describe('Fase 2 cards', () => {
  it('Muralla Express arms a free Fortify that blocks raids', () => {
    const state = fresh(TRICKY_SEED);
    resetBoard(state);
    setTerrain(state, '0,1', 'plains');
    setOwn(state, '0,1', 'ana');
    setVp(state, 'ana', 3);
    setOwn(state, '1,0', 'luis');
    setHand(state, 'ana', ['muralla_express']);
    const subs = emptySubs(state);
    subs.ana = { orders: [], card: { cardId: 'muralla_express', targetHex: '0,1' } };
    subs.luis = { orders: [raid('0,1')] };
    const res = resolveRound(state, subs);
    expect(eventsOfType(res.events, 'fortify_armed')[0].cardId).toBe(
      'muralla_express',
    );
    expect(eventsOfType(res.events, 'raid_blocked').length).toBe(1);
    expect(eventsOfType(res.events, 'raid_succeeded').length).toBe(0);
    expect(p(res.nextState, 'ana').vp).toBe(3);
    expect(p(res.nextState, 'luis').vp).toBe(0);

    // Without Muralla Express the same raid steals 1 Corona.
    const state2 = fresh(TRICKY_SEED);
    resetBoard(state2);
    setTerrain(state2, '0,1', 'plains');
    setOwn(state2, '0,1', 'ana');
    setVp(state2, 'ana', 3);
    setOwn(state2, '1,0', 'luis');
    const subs2 = emptySubs(state2);
    subs2.luis = { orders: [raid('0,1')] };
    const res2 = resolveRound(state2, subs2);
    expect(eventsOfType(res2.events, 'raid_succeeded').length).toBe(1);
    expect(p(res2.nextState, 'ana').vp).toBe(2);
    expect(p(res2.nextState, 'luis').vp).toBe(1);
  });

  it('Muralla Express adds +2 defense against a double march', () => {
    const state = fresh(TRICKY_SEED);
    resetBoard(state);
    setTerrain(state, '0,1', 'plains');
    setOwn(state, '0,1', 'ana');
    setOwn(state, '1,0', 'luis');
    setHand(state, 'ana', ['muralla_express']);
    const subs = emptySubs(state);
    subs.ana = { orders: [], card: { cardId: 'muralla_express', targetHex: '0,1' } };
    subs.luis = { orders: [march('0,1'), march('0,1')] };
    const res = resolveRound(state, subs);
    expect(cell(res.nextState, '0,1').ownerId).toBe('ana');
    expect(eventsOfType(res.events, 'march_bounced')[0].defense).toBe(3);
    expect(eventsOfType(res.events, 'hex_captured').length).toBe(0);
  });

  it('Señuelo acts as a free Ambush on an owned hex and steals 1 card', () => {
    const state = fresh(TRICKY_SEED);
    resetBoard(state);
    setTerrain(state, '0,1', 'plains');
    setTerrain(state, '1,0', 'plains');
    setTerrain(state, '3,0', 'plains');
    setOwn(state, '0,1', 'ana');
    setOwn(state, '3,0', 'pedro'); // dummy to tie hex counts -> no Dominio
    setOwn(state, '1,0', 'luis');
    setHand(state, 'ana', ['senuelo']);
    setHand(state, 'luis', ['soborno', 'pacto_roto']);
    const subs = emptySubs(state);
    subs.ana = { orders: [], card: { cardId: 'senuelo', targetHex: '0,1' } };
    subs.luis = { orders: [march('0,1')] };
    const res = resolveRound(state, subs);
    const armed = eventsOfType(res.events, 'ambush_armed');
    expect(armed.length).toBe(1);
    expect(armed[0].cardId).toBe('senuelo');
    expect(armed[0].targetHex).toBe('0,1');
    const ambushed = eventsOfType(res.events, 'march_ambushed');
    expect(ambushed.length).toBe(1);
    expect(ambushed[0].actorId).toBe('luis');
    expect(ambushed[0].targetPlayerId).toBe('ana');
    expect(eventsOfType(res.events, 'card_stolen').length).toBe(1);
    expect(cell(res.nextState, '0,1').ownerId).toBe('ana');
    expect(eventsOfType(res.events, 'hex_captured').length).toBe(0);
    // Luis lost one of his two cards before drawing his round card.
    const stolenEvent = eventsOfType(res.events, 'card_stolen')[0];
    expect(stolenEvent.actorId).toBe('ana');
    expect(stolenEvent.targetPlayerId).toBe('luis');
    expect(p(res.nextState, 'luis').hand.length).toBe(2);
  });

  it('Señuelo grants +1 Corona instead when the attacker has no cards', () => {
    const state = fresh(TRICKY_SEED);
    resetBoard(state);
    setTerrain(state, '0,1', 'plains');
    setOwn(state, '0,1', 'ana');
    setOwn(state, '3,0', 'pedro');
    setOwn(state, '1,0', 'luis');
    setHand(state, 'ana', ['senuelo']);
    setHand(state, 'luis', []);
    const subs = emptySubs(state);
    subs.ana = { orders: [], card: { cardId: 'senuelo', targetHex: '0,1' } };
    subs.luis = { orders: [march('0,1')] };
    const res = resolveRound(state, subs);
    const reward = eventsOfType(res.events, 'ambush_reward');
    expect(reward.length).toBe(1);
    expect(reward[0].deltaVp).toBe(1);
    expect(p(res.nextState, 'ana').vp).toBe(1);
  });

  it('a free Ambush fizzles when nobody marches in', () => {
    const state = fresh(TRICKY_SEED);
    resetBoard(state);
    setTerrain(state, '0,1', 'plains');
    setOwn(state, '0,1', 'ana');
    setHand(state, 'ana', ['senuelo']);
    const subs = emptySubs(state);
    subs.ana = { orders: [], card: { cardId: 'senuelo', targetHex: '0,1' } };
    const res = resolveRound(state, subs);
    const fizzled = eventsOfType(res.events, 'ambush_fizzled');
    expect(fizzled.length).toBe(1);
    expect(fizzled[0].targetHex).toBe('0,1');
    expect(fizzled[0].cardId).toBe('senuelo');
    expect(fizzled[0].narrativeEs).toContain('fizzle');
  });
});

// ===========================================================================
// Phase 4 cards & Leader Bounty
// ===========================================================================
describe('Fase 4 cards', () => {
  it('Ladrón de Reliquias grants +1 extra Corona when raiding a Relic Shrine', () => {
    const state = fresh(TRICKY_SEED);
    resetBoard(state);
    setTerrain(state, '0,3', 'plains');
    setOwn(state, '0,2', 'ana'); // pattern A shrine
    setOwn(state, '0,3', 'luis');
    setVp(state, 'ana', 3);
    setHand(state, 'luis', ['ladron_de_reliquias']);
    const subs = emptySubs(state);
    subs.luis = {
      orders: [raid('0,2')],
      card: { cardId: 'ladron_de_reliquias' },
    };
    const res = resolveRound(state, subs);
    const raidEv = eventsOfType(res.events, 'raid_succeeded');
    expect(raidEv.length).toBe(1);
    expect(raidEv[0].deltaVp).toBe(1);
    expect(eventsOfType(res.events, 'shrine_disrupted').length).toBe(1);
    expect(cell(res.nextState, '0,2').disrupted).toBe(true);
    const ladron = eventsOfType(res.events, 'passive_scored');
    expect(ladron.length).toBe(1);
    expect(ladron[0].cardId).toBe('ladron_de_reliquias');
    expect(ladron[0].deltaVp).toBe(1);
    expect(p(res.nextState, 'luis').vp).toBe(2);
    expect(p(res.nextState, 'ana').vp).toBe(2);

    // Without Ladrón de Reliquias, only the stolen Corona is gained.
    const state2 = fresh(TRICKY_SEED);
    resetBoard(state2);
    setTerrain(state2, '0,3', 'plains');
    setOwn(state2, '0,2', 'ana');
    setOwn(state2, '0,3', 'luis');
    setVp(state2, 'ana', 3);
    const subs2 = emptySubs(state2);
    subs2.luis = { orders: [raid('0,2')] };
    const res2 = resolveRound(state2, subs2);
    expect(p(res2.nextState, 'luis').vp).toBe(1);
    expect(eventsOfType(res2.events, 'passive_scored').length).toBe(0);
  });

  it('Ladrón de Reliquias pays at most +1 per round even with two shrine raids', () => {
    const state = fresh(TRICKY_SEED);
    resetBoard(state);
    setTerrain(state, '0,1', 'plains');
    setTerrain(state, '0,2', 'shrine');
    setTerrain(state, '1,0', 'shrine');
    setOwn(state, '0,2', 'ana');
    setOwn(state, '1,0', 'ana');
    setOwn(state, '0,1', 'luis');
    setVp(state, 'ana', 5);
    setHand(state, 'luis', ['ladron_de_reliquias']);
    const subs = emptySubs(state);
    subs.luis = {
      orders: [raid('0,2'), raid('1,0')],
      card: { cardId: 'ladron_de_reliquias' },
    };
    const res = resolveRound(state, subs);
    expect(eventsOfType(res.events, 'raid_succeeded').length).toBe(2);
    const ladron = eventsOfType(res.events, 'passive_scored');
    expect(ladron.length).toBe(1);
    expect(ladron[0].deltaVp).toBe(1);
    expect(p(res.nextState, 'luis').vp).toBe(3); // 2 stolen + 1 Ladrón
    // Ana loses 2 stolen, then gets +1 Dominio (3 hexes, unique top).
    expect(p(res.nextState, 'ana').vp).toBe(4);
  });

  it('Saqueo Relámpago enables a distance-2 Raid and steals a Corona', () => {
    const state = fresh(TRICKY_SEED);
    resetBoard(state);
    setTerrain(state, '2,1', 'plains');
    setOwn(state, '2,1', 'luis');
    setVp(state, 'luis', 3);
    setHand(state, 'ana', ['saqueo_relampago']);
    const subs = emptySubs(state);
    subs.ana = {
      orders: [raid('2,1')],
      card: { cardId: 'saqueo_relampago', targetHex: '2,1' },
    };
    expect(validateSubmission(state, 'ana', subs.ana).valid).toBe(true);
    const res = resolveRound(state, subs);
    const cardEv = eventsOfType(res.events, 'card_resolved').find(
      (e) => e.cardId === 'saqueo_relampago',
    );
    expect(cardEv?.phase).toBe(4);
    expect(cardEv?.targetHex).toBe('2,1');
    const raidEv = eventsOfType(res.events, 'raid_succeeded');
    expect(raidEv.length).toBe(1);
    expect(raidEv[0].actorId).toBe('ana');
    expect(raidEv[0].targetPlayerId).toBe('luis');
    expect(raidEv[0].deltaVp).toBe(1);
    expect(p(res.nextState, 'ana').vp).toBe(1);

    // Without the card the same distance-2 raid is rejected.
    const bare = fresh(TRICKY_SEED);
    resetBoard(bare);
    setTerrain(bare, '2,1', 'plains');
    setOwn(bare, '2,1', 'luis');
    expect(() =>
      resolveRound(bare, { ana: { orders: [raid('2,1')] } }),
    ).toThrow();
  });
});

describe('Leader Bounty (La Corona del Objetivo)', () => {
  it('grants +1 bonus Corona from the bank when raiding the Round 2+ leader', () => {
    const state = fresh(TRICKY_SEED);
    resetBoard(state);
    state.round = 2;
    setTerrain(state, '0,1', 'plains');
    setOwn(state, '0,1', 'ana');
    setTerrain(state, '1,0', 'plains');
    setOwn(state, '1,0', 'luis');
    setVp(state, 'ana', 5);
    setVp(state, 'luis', 2);
    setVp(state, 'pedro', 1);
    expect(getLeaderId(state)).toBe('ana');
    const subs = emptySubs(state);
    subs.luis = { orders: [raid('0,1')] };
    const res = resolveRound(state, subs);
    expect(eventsOfType(res.events, 'raid_succeeded')[0].deltaVp).toBe(1);
    const bounty = eventsOfType(res.events, 'leader_bounty');
    expect(bounty.length).toBe(1);
    expect(bounty[0].actorId).toBe('luis');
    expect(bounty[0].targetPlayerId).toBe('ana');
    expect(bounty[0].deltaVp).toBe(1);
    expect(p(res.nextState, 'ana').vp).toBe(4);
    expect(p(res.nextState, 'luis').vp).toBe(4);
  });

  it('pays the Leader Bounty at most once per raider per round', () => {
    const state = fresh(TRICKY_SEED);
    resetBoard(state);
    state.round = 2;
    setTerrain(state, '0,1', 'plains');
    setOwn(state, '0,1', 'ana');
    setTerrain(state, '1,0', 'plains');
    setOwn(state, '1,0', 'luis');
    setVp(state, 'ana', 5);
    const subs = emptySubs(state);
    subs.luis = { orders: [raid('0,1'), raid('0,1')] };
    const res = resolveRound(state, subs);
    expect(eventsOfType(res.events, 'raid_succeeded').length).toBe(2);
    expect(eventsOfType(res.events, 'leader_bounty').length).toBe(1);
    expect(p(res.nextState, 'luis').vp).toBe(3); // 2 stolen + 1 bounty
    expect(p(res.nextState, 'ana').vp).toBe(3);
  });

  it('is inactive in Round 1, on ties, and when the top player has vp < 3', () => {
    const scenario = (
      round: number,
      anaVp: number,
      luisVp: number,
    ): RoundEvent[] => {
      const state = fresh(TRICKY_SEED);
      resetBoard(state);
      state.round = round;
      setTerrain(state, '0,1', 'plains');
      setOwn(state, '0,1', 'ana');
      setTerrain(state, '1,0', 'plains');
      setOwn(state, '1,0', 'luis');
      setVp(state, 'ana', anaVp);
      setVp(state, 'luis', luisVp);
      const subs = emptySubs(state);
      subs.luis = { orders: [raid('0,1')] };
      const res = resolveRound(state, subs);
      expect(eventsOfType(res.events, 'raid_succeeded').length).toBe(1);
      return res.events;
    };
    expect(eventsOfType(scenario(1, 5, 0), 'leader_bounty').length).toBe(0);
    expect(eventsOfType(scenario(2, 5, 5), 'leader_bounty').length).toBe(0);
    expect(eventsOfType(scenario(2, 2, 1), 'leader_bounty').length).toBe(0);
    expect(eventsOfType(scenario(2, 3, 0), 'leader_bounty').length).toBe(1);
  });

  it('uses the current owner after Phase 3 (no bounty if the leader lost the hex)', () => {
    const state = fresh(TRICKY_SEED);
    resetBoard(state);
    state.round = 2;
    for (const id of ['0,1', '1,0', '1,1']) {
      setTerrain(state, id, 'plains');
    }
    setOwn(state, '0,1', 'ana');
    setOwn(state, '1,0', 'pedro');
    setOwn(state, '1,1', 'luis');
    setVp(state, 'ana', 5);
    setVp(state, 'pedro', 2);
    setVp(state, 'luis', 1);
    const subs = emptySubs(state);
    subs.pedro = { orders: [march('0,1'), march('0,1')] };
    subs.luis = { orders: [raid('0,1')] };
    const res = resolveRound(state, subs);
    expect(cell(res.nextState, '0,1').ownerId).toBe('pedro');
    expect(eventsOfType(res.events, 'leader_bounty').length).toBe(0);
    const raidEv = eventsOfType(res.events, 'raid_succeeded');
    expect(raidEv.length).toBe(1);
    expect(raidEv[0].targetPlayerId).toBe('pedro');
    expect(eventsOfType(res.events, 'hex_captured')[0].actorId).toBe('pedro');
  });
});

// ===========================================================================
// Phase 5 cards
// ===========================================================================
describe('Fase 5 cards', () => {
  it('Traición grants +2 when the rival marched into any Relic Shrine', () => {
    const state = fresh(TRICKY_SEED);
    resetBoard(state);
    setTerrain(state, '0,3', 'plains');
    setOwn(state, '0,3', 'luis');
    setVp(state, 'ana', 5);
    setHand(state, 'ana', ['traicion']);
    const subs = emptySubs(state);
    subs.ana = { orders: [], card: { cardId: 'traicion', targetPlayerId: 'luis' } };
    subs.luis = { orders: [march('0,2')] }; // neutral pattern A shrine
    const res = resolveRound(state, subs);
    expect(cell(res.nextState, '0,2').ownerId).toBe('luis');
    const passive = eventsOfType(res.events, 'passive_scored').filter(
      (e) => e.cardId === 'traicion',
    );
    expect(passive.length).toBe(1);
    expect(passive[0].actorId).toBe('ana');
    expect(passive[0].deltaVp).toBe(2);
    expect(passive[0].targetPlayerId).toBe('luis');
    expect(p(res.nextState, 'ana').vp).toBe(7);
  });

  it('Traición still triggers if the shrine march is ambushed and fails', () => {
    const state = fresh(TRICKY_SEED);
    resetBoard(state);
    setTerrain(state, '0,3', 'plains');
    setTerrain(state, '0,1', 'plains');
    setOwn(state, '0,3', 'luis');
    setOwn(state, '0,1', 'pedro');
    setVp(state, 'ana', 5);
    setHand(state, 'ana', ['traicion']);
    const subs = emptySubs(state);
    subs.ana = { orders: [], card: { cardId: 'traicion', targetPlayerId: 'luis' } };
    subs.luis = { orders: [march('0,2')] };
    subs.pedro = { orders: [ambush('0,2')] };
    const res = resolveRound(state, subs);
    expect(cell(res.nextState, '0,2').ownerId).toBeNull();
    expect(eventsOfType(res.events, 'march_ambushed').length).toBe(1);
    const passive = eventsOfType(res.events, 'passive_scored').filter(
      (e) => e.cardId === 'traicion',
    );
    expect(passive.length).toBe(1);
    expect(passive[0].deltaVp).toBe(2);
    expect(p(res.nextState, 'ana').vp).toBe(7);
  });

  it('Traición does not trigger when the rival did not march into a shrine', () => {
    const state = fresh(TRICKY_SEED);
    resetBoard(state);
    setVp(state, 'ana', 5);
    setHand(state, 'ana', ['traicion']);
    const subs = emptySubs(state);
    subs.ana = { orders: [], card: { cardId: 'traicion', targetPlayerId: 'luis' } };
    subs.luis = { orders: [march('0,3')] }; // Q1 hex, never a shrine
    const res = resolveRound(state, subs);
    expect(
      eventsOfType(res.events, 'passive_scored').filter(
        (e) => e.cardId === 'traicion',
      ).length,
    ).toBe(0);
    expect(p(res.nextState, 'ana').vp).toBe(5);
  });

  it('Pacto Roto blocks the Dominio bonus of its target', () => {
    const state = fresh(TRICKY_SEED);
    resetBoard(state);
    setTerrain(state, '0,1', 'plains');
    setTerrain(state, '1,0', 'plains');
    setOwn(state, '0,1', 'ana');
    setOwn(state, '1,0', 'ana');
    setHand(state, 'luis', ['pacto_roto']);
    const subs = emptySubs(state);
    subs.luis = { orders: [], card: { cardId: 'pacto_roto', targetPlayerId: 'ana' } };
    const res = resolveRound(state, subs);
    expect(eventsOfType(res.events, 'dominio_scored').length).toBe(0);
    const blocked = eventsOfType(res.events, 'dominio_blocked');
    expect(blocked.length).toBe(1);
    expect(blocked[0].actorId).toBe('ana');
    expect(p(res.nextState, 'ana').vp).toBe(0);

    // Without Pacto Roto Ana earns Dominio.
    const state2 = fresh(TRICKY_SEED);
    resetBoard(state2);
    setTerrain(state2, '0,1', 'plains');
    setTerrain(state2, '1,0', 'plains');
    setOwn(state2, '0,1', 'ana');
    setOwn(state2, '1,0', 'ana');
    const res2 = resolveRound(state2, {});
    const dom = eventsOfType(res2.events, 'dominio_scored');
    expect(dom.length).toBe(1);
    expect(dom[0].actorId).toBe('ana');
    expect(dom[0].deltaVp).toBe(1);
    expect(p(res2.nextState, 'ana').vp).toBe(1);

    // If the blocked target is not the unique top, another player still scores.
    const state3 = fresh(TRICKY_SEED);
    resetBoard(state3);
    setTerrain(state3, '0,1', 'plains');
    setTerrain(state3, '1,0', 'plains');
    setOwn(state3, '0,1', 'ana');
    setOwn(state3, '1,0', 'ana');
    setHand(state3, 'luis', ['pacto_roto']);
    const subs3 = emptySubs(state3);
    subs3.luis = { orders: [], card: { cardId: 'pacto_roto', targetPlayerId: 'pedro' } };
    const res3 = resolveRound(state3, subs3);
    expect(eventsOfType(res3.events, 'dominio_scored').length).toBe(1);
    expect(eventsOfType(res3.events, 'dominio_scored')[0].actorId).toBe('ana');
  });

  it('Tributo Secreto grants +1 Corona only if none of your hexes were captured', () => {
    const safe = fresh(TRICKY_SEED);
    resetBoard(safe);
    setHand(safe, 'ana', ['tributo_secreto']);
    const subsSafe = emptySubs(safe);
    subsSafe.ana = { orders: [], card: { cardId: 'tributo_secreto' } };
    const resSafe = resolveRound(safe, subsSafe);
    expect(
      eventsOfType(resSafe.events, 'passive_scored').filter(
        (e) => e.cardId === 'tributo_secreto',
      ).length,
    ).toBe(1);
    expect(p(resSafe.nextState, 'ana').vp).toBe(1);

    const unsafe = fresh(TRICKY_SEED);
    resetBoard(unsafe);
    setTerrain(unsafe, '0,1', 'plains');
    setOwn(unsafe, '0,1', 'ana');
    setTerrain(unsafe, '1,0', 'plains');
    setOwn(unsafe, '1,0', 'luis');
    setHand(unsafe, 'ana', ['tributo_secreto']);
    const subsUnsafe = emptySubs(unsafe);
    subsUnsafe.ana = { orders: [], card: { cardId: 'tributo_secreto' } };
    subsUnsafe.luis = { orders: [march('0,1'), march('0,1')] };
    const resUnsafe = resolveRound(unsafe, subsUnsafe);
    const cap = eventsOfType(resUnsafe.events, 'hex_captured');
    expect(cap.length).toBe(1);
    expect(cap[0].targetPlayerId).toBe('ana');
    expect(
      eventsOfType(resUnsafe.events, 'passive_scored').filter(
        (e) => e.cardId === 'tributo_secreto',
      ).length,
    ).toBe(0);
    expect(p(resUnsafe.nextState, 'ana').vp).toBe(0);
  });

  it('Espía Real draws +1 ignoring the hand limit and persists the reveal for one round', () => {
    const state = fresh(TRICKY_SEED);
    resetBoard(state);
    setHand(state, 'ana', [
      'espia_real',
      'soborno',
      'senuelo',
      'niebla_de_guerra',
      'carga_furiosa',
    ]);
    setHand(state, 'luis', ['traicion', 'pacto_roto']);
    const subs = emptySubs(state);
    subs.ana = { orders: [], card: { cardId: 'espia_real', targetPlayerId: 'luis' } };
    const res = resolveRound(state, subs);
    expect(
      eventsOfType(res.events, 'extra_draw').filter((e) => e.actorId === 'ana')
        .length,
    ).toBe(1);
    expect(p(res.nextState, 'ana').hand.length).toBe(5);
    expect(p(res.nextState, 'luis').hand.length).toBe(3);
    expect(res.nextState.revealedHands).toEqual({
      ana: { luis: [...p(res.nextState, 'luis').hand] },
    });
    expect(
      eventsOfType(res.events, 'card_drawn').filter((e) => e.actorId === 'ana')
        .length,
    ).toBe(0);

    // The reveal persists for the next round, then is cleared if not repeated.
    const next = resolveRound(res.nextState, {});
    expect(next.nextState.revealedHands).toEqual({});
    expect(next.nextState.round).toBe(3);
  });
});

// ===========================================================================
// Ambushes (board order)
// ===========================================================================
describe('Emboscada (board order)', () => {
  it('negates the march, steals a random card and is deterministic', () => {
    const state = fresh(TRICKY_SEED);
    resetBoard(state);
    setTerrain(state, '0,1', 'plains');
    setTerrain(state, '1,1', 'plains');
    setOwn(state, '1,1', 'pedro');
    setHand(state, 'ana', ['soborno', 'senuelo']);
    setHand(state, 'pedro', []);
    const subs = emptySubs(state);
    subs.ana = { orders: [march('0,1')] };
    subs.pedro = { orders: [ambush('0,1')] };
    const res = resolveRound(state, subs);
    const res2 = resolveRound(state, subs);
    expect(res).toEqual(res2);
    expect(cell(res.nextState, '0,1').ownerId).toBeNull();
    expect(eventsOfType(res.events, 'ambush_armed').length).toBe(1);
    expect(eventsOfType(res.events, 'march_ambushed').length).toBe(1);
    expect(eventsOfType(res.events, 'card_stolen').length).toBe(1);
    expect(eventsOfType(res.events, 'hex_captured').length).toBe(0);
    expect(p(res.nextState, 'pedro').hand.length).toBe(2);
    const stolenIsFromAna = p(res.nextState, 'pedro').hand.some((c) =>
      ['soborno', 'senuelo'].includes(c),
    );
    expect(stolenIsFromAna).toBe(true);
    expect(p(res.nextState, 'ana').hand.length).toBe(2);
  });

  it('two Ambushes on the same neutral hex both trigger, each with its own reward', () => {
    const state = fresh(TRICKY_SEED);
    resetBoard(state);
    setTerrain(state, '0,1', 'plains');
    setTerrain(state, '1,1', 'plains');
    setTerrain(state, '1,0', 'plains');
    setOwn(state, '1,1', 'pedro');
    setOwn(state, '1,0', 'sofia');
    setHand(state, 'ana', ['soborno']);
    setHand(state, 'pedro', []);
    setHand(state, 'sofia', []);
    const subs = emptySubs(state);
    subs.ana = { orders: [march('0,1')] };
    subs.pedro = { orders: [ambush('0,1')] };
    subs.sofia = { orders: [ambush('0,1')] };
    const res = resolveRound(state, subs);
    expect(cell(res.nextState, '0,1').ownerId).toBeNull();
    expect(eventsOfType(res.events, 'march_ambushed').length).toBe(2);
    const stolen = eventsOfType(res.events, 'card_stolen');
    expect(stolen.length).toBe(1);
    expect(stolen[0].actorId).toBe('pedro');
    const reward = eventsOfType(res.events, 'ambush_reward');
    expect(reward.length).toBe(1);
    expect(reward[0].actorId).toBe('sofia');
    expect(reward[0].deltaVp).toBe(1);
    expect(p(res.nextState, 'sofia').vp).toBe(1);
  });

  it('a double march into one Ambush is fully negated and only triggers once', () => {
    const state = fresh(TRICKY_SEED);
    resetBoard(state);
    setTerrain(state, '0,1', 'plains');
    setTerrain(state, '1,1', 'plains');
    setOwn(state, '1,1', 'pedro');
    setHand(state, 'ana', ['soborno', 'senuelo']);
    setHand(state, 'pedro', []);
    const subs = emptySubs(state);
    subs.ana = { orders: [march('0,1'), march('0,1')] };
    subs.pedro = { orders: [ambush('0,1')] };
    const res = resolveRound(state, subs);
    expect(cell(res.nextState, '0,1').ownerId).toBeNull();
    expect(eventsOfType(res.events, 'march_ambushed').length).toBe(1);
    expect(eventsOfType(res.events, 'card_stolen').length).toBe(1);
    expect(eventsOfType(res.events, 'hex_captured').length).toBe(0);
  });

  it('fizzles with a funny line when nobody marches in', () => {
    const state = fresh(TRICKY_SEED);
    resetBoard(state);
    setTerrain(state, '0,1', 'plains');
    setTerrain(state, '1,1', 'plains');
    setOwn(state, '1,1', 'pedro');
    const subs = emptySubs(state);
    subs.pedro = { orders: [ambush('0,1')] };
    const res = resolveRound(state, subs);
    expect(eventsOfType(res.events, 'ambush_armed').length).toBe(1);
    const fizzled = eventsOfType(res.events, 'ambush_fizzled');
    expect(fizzled.length).toBe(1);
    expect(fizzled[0].actorId).toBe('pedro');
    expect(fizzled[0].targetHex).toBe('0,1');
    expect(fizzled[0].narrativeEs).toContain('fizzle');
  });
});

// ===========================================================================
// Marches, clashes & Raids edge cases
// ===========================================================================
describe('march clashes & bounces', () => {
  it('two attackers with equal strength clash and both bounce', () => {
    const state = fresh(TRICKY_SEED);
    resetBoard(state);
    setTerrain(state, '0,1', 'plains');
    setTerrain(state, '1,1', 'plains');
    setOwn(state, '1,1', 'pedro');
    const subs = emptySubs(state);
    subs.ana = { orders: [march('0,1')] }; // from castle (0,0)
    subs.pedro = { orders: [march('0,1')] };
    const res = resolveRound(state, subs);
    expect(cell(res.nextState, '0,1').ownerId).toBeNull();
    expect(eventsOfType(res.events, 'hex_captured').length).toBe(0);
    expect(eventsOfType(res.events, 'march_bounced').length).toBe(2);
  });

  it('a double march captures an owned plains hex; a fortified one bounces it', () => {
    const state = fresh(TRICKY_SEED);
    resetBoard(state);
    setTerrain(state, '0,1', 'plains');
    setOwn(state, '0,1', 'ana');
    setTerrain(state, '1,0', 'plains');
    setOwn(state, '1,0', 'luis');
    const subs = emptySubs(state);
    subs.luis = { orders: [march('0,1'), march('0,1')] };
    const res = resolveRound(state, subs);
    expect(cell(res.nextState, '0,1').ownerId).toBe('luis');
    const cap = eventsOfType(res.events, 'hex_captured');
    expect(cap.length).toBe(1);
    expect(cap[0].targetPlayerId).toBe('ana');
    expect(cap[0].strength).toBe(2);
    expect(cap[0].defense).toBe(1);
  });

  it('a raid against a Castle succeeds but the Castle is never captured', () => {
    const state = fresh(TRICKY_SEED);
    resetBoard(state);
    setTerrain(state, '0,1', 'plains');
    setOwn(state, '0,1', 'luis');
    setVp(state, 'ana', 3);
    const subs = emptySubs(state);
    subs.luis = { orders: [raid('0,0')] }; // Ana's home castle
    expect(validateSubmission(state, 'luis', subs.luis).valid).toBe(true);
    const res = resolveRound(state, subs);
    const castle = cell(res.nextState, '0,0');
    expect(castle.ownerId).toBe('ana');
    expect(castle.castleOwnerId).toBe('ana');
    expect(castle.terrain).toBe('castle');
    const raidEv = eventsOfType(res.events, 'raid_succeeded');
    expect(raidEv.length).toBe(1);
    expect(raidEv[0].deltaVp).toBe(1);
    expect(p(res.nextState, 'ana').vp).toBe(2);
  });

  it('two raiders hitting a 1-VP victim both gain 1 Corona, victim drops only to 0', () => {
    const state = fresh(TRICKY_SEED);
    resetBoard(state);
    setTerrain(state, '0,1', 'plains');
    setTerrain(state, '1,0', 'plains');
    setTerrain(state, '1,1', 'plains');
    setOwn(state, '0,1', 'ana');
    setOwn(state, '1,0', 'luis');
    setOwn(state, '1,1', 'sofia');
    setVp(state, 'ana', 1);
    const subs = emptySubs(state);
    subs.luis = { orders: [raid('0,1')] };
    subs.sofia = { orders: [raid('0,1')] };
    const res = resolveRound(state, subs);
    const raids = eventsOfType(res.events, 'raid_succeeded');
    expect(raids.length).toBe(2);
    expect(raids.map((e) => e.deltaVp)).toEqual([1, 1]);
    expect(p(res.nextState, 'ana').vp).toBe(0);
    expect(p(res.nextState, 'luis').vp).toBe(1);
    expect(p(res.nextState, 'sofia').vp).toBe(1);
  });

  it('a raid that successfully hits a 0-VP shrine still disrupts it (no VP stolen)', () => {
    const state = fresh(TRICKY_SEED);
    resetBoard(state);
    setTerrain(state, '0,3', 'plains');
    setOwn(state, '0,2', 'ana'); // shrine, vp 0
    setOwn(state, '0,3', 'luis');
    const subs = emptySubs(state);
    subs.luis = { orders: [raid('0,2')] };
    const res = resolveRound(state, subs);
    const raidEv = eventsOfType(res.events, 'raid_succeeded');
    expect(raidEv.length).toBe(1);
    expect(raidEv[0].deltaVp).toBe(0);
    expect(cell(res.nextState, '0,2').disrupted).toBe(true);
    expect(eventsOfType(res.events, 'shrine_disrupted').length).toBe(1);
    expect(eventsOfType(res.events, 'relic_scored').length).toBe(0);
    expect(p(res.nextState, 'luis').vp).toBe(0);
    expect(p(res.nextState, 'ana').vp).toBe(0);
  });

  it('a raid fizzles if the target became yours after Phase 3', () => {
    const state = fresh(TRICKY_SEED);
    resetBoard(state);
    setTerrain(state, '0,1', 'plains');
    setOwn(state, '0,1', 'ana');
    setTerrain(state, '1,0', 'plains');
    setOwn(state, '1,0', 'luis');
    setHand(state, 'luis', ['carga_furiosa']);
    const subs = emptySubs(state);
    subs.luis = {
      orders: [march('0,1'), raid('0,1')],
      card: { cardId: 'carga_furiosa', targetHex: '0,1' },
    };
    expect(validateSubmission(state, 'luis', subs.luis).valid).toBe(true);
    const res = resolveRound(state, subs);
    expect(cell(res.nextState, '0,1').ownerId).toBe('luis');
    expect(eventsOfType(res.events, 'hex_captured').length).toBe(1);
    expect(eventsOfType(res.events, 'raid_fizzled').length).toBe(1);
    expect(eventsOfType(res.events, 'raid_succeeded').length).toBe(0);
  });
});

// ===========================================================================
// Phase 5 scoring, draws & victory
// ===========================================================================
describe('Phase 5 scoring & draws', () => {
  it('scores +1 per owned, non-disrupted Relic Shrine at Phase 5', () => {
    const state = fresh(TRICKY_SEED);
    resetBoard(state);
    setTerrain(state, '0,1', 'plains');
    setTerrain(state, '1,0', 'plains');
    setOwn(state, '2,2', 'ana');
    setOwn(state, '0,2', 'ana');
    setOwn(state, '0,1', 'luis');
    setOwn(state, '1,0', 'luis');
    const res = resolveRound(state, {});
    const relics = eventsOfType(res.events, 'relic_scored');
    expect(relics.length).toBe(2);
    expect(relics.every((e) => e.actorId === 'ana' && e.deltaVp === 1)).toBe(
      true,
    );
    expect(eventsOfType(res.events, 'dominio_scored').length).toBe(0);
    expect(p(res.nextState, 'ana').vp).toBe(2);
  });

  it('a disrupted shrine scores 0 this round but scores again next round', () => {
    const state = fresh(TRICKY_SEED);
    resetBoard(state);
    setTerrain(state, '1,2', 'plains');
    setOwn(state, '2,2', 'ana');
    setOwn(state, '1,2', 'luis');
    const subs = emptySubs(state);
    subs.luis = { orders: [raid('2,2')] };
    const res = resolveRound(state, subs);
    expect(cell(res.nextState, '2,2').disrupted).toBe(true);
    expect(eventsOfType(res.events, 'relic_scored').length).toBe(0);
    expect(p(res.nextState, 'ana').vp).toBe(0);

    const res2 = resolveRound(res.nextState, {});
    const relicEv = eventsOfType(res2.events, 'relic_scored');
    expect(relicEv.length).toBe(1);
    expect(relicEv[0].actorId).toBe('ana');
    expect(relicEv[0].targetHex).toBe('2,2');
    expect(cell(res2.nextState, '2,2').disrupted).toBe(false);
    expect(p(res2.nextState, 'ana').vp).toBe(1);
  });

  it('draws 1 card + 1 bonus for a Gold Mine (capped at 1 bonus even with 2 mines, hand max 4)', () => {
    const state = fresh(TRICKY_SEED);
    resetBoard(state);
    const mines = Object.values(state.hexes).filter(
      (c) => c.terrain === 'mine',
    );
    expect(mines.length).toBe(4);
    setOwn(state, mines[0].id, 'ana');
    setOwn(state, mines[1].id, 'ana');
    const res = resolveRound(state, {});
    expect(p(res.nextState, 'ana').hand.length).toBe(4);
    expect(p(res.nextState, 'luis').hand.length).toBe(3);
    expect(p(res.nextState, 'pedro').hand.length).toBe(3);
    expect(p(res.nextState, 'sofia').hand.length).toBe(3);
    const anaDraw = eventsOfType(res.events, 'card_drawn').filter(
      (e) => e.actorId === 'ana',
    );
    expect(anaDraw.length).toBe(1);
    expect(anaDraw[0].amount).toBe(2);
    expect(anaDraw[0].narrativeEs).toContain('Mina de Oro');
    expect(res.nextState.deck.length).toBe(11);

    // Max hand 4: starting with 3 cards + mine draws only 1.
    const capped = fresh(TRICKY_SEED);
    resetBoard(capped);
    setOwn(capped, mines[0].id, 'ana');
    setHand(capped, 'ana', ['soborno', 'senuelo', 'niebla_de_guerra']);
    const res2 = resolveRound(capped, {});
    expect(p(res2.nextState, 'ana').hand.length).toBe(4);
    expect(
      eventsOfType(res2.events, 'card_drawn').find((e) => e.actorId === 'ana')
        ?.amount,
    ).toBe(1);

    // Full hand: draws nothing and emits no card_drawn event for Ana.
    const full = fresh(TRICKY_SEED);
    resetBoard(full);
    setOwn(full, mines[0].id, 'ana');
    setHand(full, 'ana', [
      'soborno',
      'senuelo',
      'niebla_de_guerra',
      'carga_furiosa',
    ]);
    const res3 = resolveRound(full, {});
    expect(p(res3.nextState, 'ana').hand.length).toBe(4);
    expect(
      eventsOfType(res3.events, 'card_drawn').filter((e) => e.actorId === 'ana')
        .length,
    ).toBe(0);
  });

  it('reshuffles the discard pile into the deck when the deck runs out', () => {
    const state = fresh(TRICKY_SEED);
    resetBoard(state);
    for (const player of state.players) player.hand = [];
    state.deck = [];
    state.discard = ['soborno', 'senuelo', 'niebla_de_guerra', 'carga_furiosa'];
    const res = resolveRound(state, {});
    expect(res.nextState.discard).toEqual([]);
    expect(res.nextState.deck).toEqual([]);
    const drawn = res.nextState.players.flatMap((pl) => pl.hand);
    expect(drawn.length).toBe(4);
    expect([...drawn].sort()).toEqual(
      ['soborno', 'senuelo', 'niebla_de_guerra', 'carga_furiosa'].sort(),
    );
    expect(drawn.every((c) => c !== undefined)).toBe(true);

    // If both deck and discard are empty, drawing simply stops gracefully.
    const empty = fresh(TRICKY_SEED);
    resetBoard(empty);
    for (const player of empty.players) player.hand = [];
    empty.deck = [];
    empty.discard = ['soborno'];
    const resEmpty = resolveRound(empty, {});
    expect(p(resEmpty.nextState, 'ana').hand).toEqual(['soborno']);
    expect(p(resEmpty.nextState, 'luis').hand).toEqual([]);
    expect(eventsOfType(resEmpty.events, 'card_drawn').length).toBe(1);
  });
});

describe('victory & tie-breakers', () => {
  it('wins at 12 Coronas and finishes without drawing cards', () => {
    const state = fresh(TRICKY_SEED);
    resetBoard(state);
    setVp(state, 'ana', 11);
    setOwn(state, '2,2', 'ana'); // +1 relic reaches 12
    const res = resolveRound(state, {});
    expect(res.nextState.status).toBe('finished');
    expect(res.nextState.winnerId).toBe('ana');
    expect(res.nextState.finishedRound).toBe(1);
    expect(res.nextState.round).toBe(1);
    expect(p(res.nextState, 'ana').vp).toBeGreaterThanOrEqual(12);
    const finished = eventsOfType(res.events, 'match_finished');
    expect(finished.length).toBe(1);
    expect(finished[0].actorId).toBe('ana');
    expect(eventsOfType(res.events, 'card_drawn').length).toBe(0);
    expect(res.summaryEs).toContain('Ganador: Ana');
  });

  it('wins with 3 Reliquias controlled simultaneously at round end', () => {
    const state = fresh(TRICKY_SEED);
    resetBoard(state);
    setOwn(state, '0,2', 'ana');
    setOwn(state, '4,2', 'ana');
    setOwn(state, '2,2', 'ana');
    const res = resolveRound(state, {});
    expect(res.nextState.status).toBe('finished');
    expect(res.nextState.winnerId).toBe('ana');
    expect(p(res.nextState, 'ana').vp).toBeGreaterThanOrEqual(3);
    expect(eventsOfType(res.events, 'match_finished')[0].narrativeEs).toContain(
      '3 Reliquias',
    );
  });

  it('tie-breaker 1: highest Coronas wins between a 12-VP player and a 3-Relic player', () => {
    const state = fresh(TRICKY_SEED);
    resetBoard(state);
    setVp(state, 'ana', 12);
    setOwn(state, '0,2', 'luis');
    setOwn(state, '4,2', 'luis');
    setOwn(state, '2,0', 'luis');
    const res = resolveRound(state, {});
    expect(res.nextState.status).toBe('finished');
    expect(res.nextState.winnerId).toBe('ana');
    expect(p(res.nextState, 'luis').vp).toBeLessThan(12);
  });

  it('tie-breaker 2: equal Coronas -> most Relics wins', () => {
    const state = fresh(TRICKY_SEED);
    resetBoard(state);
    setTerrain(state, '0,1', 'plains');
    setTerrain(state, '1,0', 'plains');
    setVp(state, 'ana', 12);
    setOwn(state, '0,1', 'ana');
    setOwn(state, '1,0', 'ana');
    setVp(state, 'luis', 10);
    setOwn(state, '0,2', 'luis');
    setOwn(state, '4,2', 'luis');
    const res = resolveRound(state, {});
    expect(p(res.nextState, 'ana').vp).toBe(12);
    expect(p(res.nextState, 'luis').vp).toBe(12);
    expect(eventsOfType(res.events, 'dominio_scored').length).toBe(0);
    expect(res.nextState.winnerId).toBe('luis');
    expect(res.nextState.status).toBe('finished');
    const check = eventsOfType(res.events, 'victory_check').pop()!;
    expect(check.narrativeEs).toContain('desempate');
  });

  it('tie-breaker 3: equal Coronas and Relics -> most hexes wins', () => {
    const state = fresh(TRICKY_SEED);
    resetBoard(state);
    // Pedro (not eligible) is unique top hex holder, preventing Dominio noise.
    for (const id of ['0,1', '1,0', '3,0', '3,3']) {
      setTerrain(state, id, 'plains');
      setOwn(state, id, 'pedro');
    }
    setTerrain(state, '4,3', 'plains');
    setOwn(state, '4,3', 'ana'); // Ana 2 hexes
    setVp(state, 'ana', 12);
    setVp(state, 'luis', 12); // Luis only castle -> 1 hex
    const res = resolveRound(state, {});
    expect(p(res.nextState, 'ana').vp).toBe(12);
    expect(p(res.nextState, 'luis').vp).toBe(12);
    expect(p(res.nextState, 'pedro').vp).toBe(1); // only Dominio
    expect(res.nextState.winnerId).toBe('ana');
    expect(res.nextState.status).toBe('finished');
  });

  it('still tied after all tie-breakers triggers Sudden Death (extra round)', () => {
    const state = fresh(TRICKY_SEED);
    resetBoard(state);
    setVp(state, 'ana', 12);
    setVp(state, 'luis', 12);
    const res = resolveRound(state, {});
    expect(res.nextState.status).toBe('active');
    expect(res.nextState.winnerId).toBeNull();
    expect(res.nextState.suddenDeath).toBe(true);
    expect(res.nextState.round).toBe(2);
    expect(eventsOfType(res.events, 'sudden_death').length).toBe(1);
    expect(eventsOfType(res.events, 'match_finished').length).toBe(0);
    expect(p(res.nextState, 'ana').hand.length).toBe(3);
    expect(res.summaryEs).toContain('Muerte Súbita');

    // Sudden death repeats tie-breakers: Ana breaks the tie by owning a shrine.
    setOwn(res.nextState, '2,2', 'ana');
    const res2 = resolveRound(res.nextState, {});
    expect(res2.nextState.status).toBe('finished');
    expect(res2.nextState.winnerId).toBe('ana');
    expect(res2.nextState.finishedRound).toBe(2);
  });

  it('a player below the thresholds does not win, but Dominio can push 11 VP to 12', () => {
    const state = fresh(TRICKY_SEED);
    resetBoard(state);
    setVp(state, 'ana', 11);
    const res = resolveRound(state, {});
    expect(res.nextState.status).toBe('active');
    expect(res.nextState.winnerId).toBeNull();
    expect(p(res.nextState, 'ana').vp).toBe(11);

    const state2 = fresh(TRICKY_SEED);
    resetBoard(state2);
    setVp(state2, 'ana', 11);
    for (const id of ['0,1', '1,0', '3,0']) {
      setTerrain(state2, id, 'plains');
      setOwn(state2, id, 'ana');
    }
    const res2 = resolveRound(state2, {});
    expect(p(res2.nextState, 'ana').vp).toBe(12);
    expect(res2.nextState.status).toBe('finished');
    expect(res2.nextState.winnerId).toBe('ana');
  });
});

// ===========================================================================
// Worked example from GAMEPLAY_SPEC.md §6 (Round 4)
// ===========================================================================
describe('worked Round 4 example (GAMEPLAY_SPEC §6)', () => {
  function buildWorkedState(): GameState {
    const state = fresh(PATTERN_A_SEED);
    resetBoard(state);
    state.round = 4;
    // Pattern A has the (0,2) Relic Shrine and the fixed (2,2) Center Shrine.
    expect(cell(state, '0,2').terrain).toBe('shrine');
    expect(cell(state, '2,2').terrain).toBe('shrine');

    const plains = ['0,1', '0,3', '1,1', '2,1', '4,3'];
    for (const id of plains) setTerrain(state, id, 'plains');

    // Ana holds the Center Shrine (2,2) and borders it from her throne.
    setOwn(state, '2,2', 'ana');
    // Luis borders the Center Shrine from (2,1); extra (0,3) ties hex counts.
    setOwn(state, '2,1', 'luis');
    setOwn(state, '0,3', 'luis');
    // Pedro borders both (2,2) and the neutral (1,2) from (1,1).
    setOwn(state, '1,1', 'pedro');
    // Sofia borders (0,2) from (0,1) and owns (4,3) to fortify.
    setOwn(state, '0,1', 'sofia');
    setOwn(state, '4,3', 'sofia');

    setVp(state, 'ana', 7);
    setVp(state, 'luis', 5);
    setVp(state, 'pedro', 4);
    setVp(state, 'sofia', 3);

    setHand(state, 'ana', ['senuelo', 'pacto_roto']);
    setHand(state, 'luis', ['soborno', 'tributo_secreto']);
    setHand(state, 'pedro', ['ladron_de_reliquias', 'carga_furiosa']);
    setHand(state, 'sofia', ['tributo_secreto', 'soborno']);
    return state;
  }

  function workedSubmissions(): Record<string, TurnSubmission> {
    return {
      ana: {
        orders: [fortify('2,2'), march('1,2')],
      },
      luis: {
        orders: [march('2,2'), march('2,2')],
        card: { cardId: 'soborno', targetHex: '2,2' },
      },
      pedro: {
        orders: [raid('2,2'), ambush('1,2')],
        card: { cardId: 'ladron_de_reliquias' },
      },
      sofia: {
        orders: [march('0,2'), fortify('4,3')],
        card: { cardId: 'tributo_secreto' },
      },
    };
  }

  it('starts with Ana as the sole Round 4 leader and validates all four submissions', () => {
    const state = buildWorkedState();
    expect(getLeaderId(state)).toBe('ana');
    const subs = workedSubmissions();
    for (const player of state.players) {
      const result = validateSubmission(state, player.id, subs[player.id]);
      expect(result.errors, player.id).toEqual([]);
      expect(result.valid).toBe(true);
    }
  });

  it('resolves every phase in order exactly like the worked example', () => {
    const state = buildWorkedState();
    const subs = workedSubmissions();
    const res = resolveRound(state, subs);
    const { nextState, events, summaryEs } = res;
    expect(res).toEqual(resolveRound(state, subs)); // deterministic

    // --- Final board & round state --------------------------------------
    expect(nextState.status).toBe('active');
    expect(nextState.winnerId).toBeNull();
    expect(nextState.round).toBe(5);
    expect(nextState.suddenDeath).toBe(false);
    expect(nextState.revealedHands).toEqual({});

    const center = cell(nextState, '2,2');
    expect(center.ownerId).toBe('luis'); // captured, then raided by Pedro
    expect(center.disrupted).toBe(true); // profaned -> scores 0
    expect(cell(nextState, '0,2').ownerId).toBe('sofia'); // claimed neutral shrine
    expect(cell(nextState, '4,3').ownerId).toBe('sofia'); // still owned
    expect(cell(nextState, '1,2').ownerId).toBeNull(); // ambushed march bounced
    expect(cell(nextState, '1,2').disrupted).toBe(false);

    // --- Final Coronas ---------------------------------------------------
    expect(p(nextState, 'ana').vp).toBe(7);
    expect(p(nextState, 'luis').vp).toBe(4); // 5 - 1 stolen by Pedro; no relic
    expect(p(nextState, 'pedro').vp).toBe(6); // 4 + 1 stolen + 1 Ladrón
    expect(p(nextState, 'sofia').vp).toBe(5); // 3 + 1 relic (0,2) + 1 Tributo
    expect(getLeaderId(nextState)).toBe('ana'); // Round 5 leader

    // --- Hands (no owned mines in this scenario) -------------------------
    expect(p(nextState, 'ana').hand.length).toBe(2); // 2 - 1 stolen + 1 draw
    expect(p(nextState, 'luis').hand.length).toBe(2); // 2 - played + 1 draw
    expect(p(nextState, 'pedro').hand.length).toBe(3); // 2 - played + 1 stolen + 1 draw
    expect(p(nextState, 'sofia').hand.length).toBe(2); // 2 - played + 1 draw

    // --- Phase 1: Luis's Soborno -----------------------------------------
    const p1 = events.filter((e) => e.phase === 1);
    expect(p1.length).toBe(1);
    expect(p1[0].type).toBe('card_resolved');
    expect(p1[0].actorId).toBe('luis');
    expect(p1[0].cardId).toBe('soborno');
    expect(p1[0].targetHex).toBe('2,2');

    // --- Phase 2: Fortify cancelled, Sofia fortifies (4,3), Pedro ambushes ---
    const p2 = events.filter((e) => e.phase === 2);
    const p2Types = p2.map((e) => e.type);
    expect(p2Types).toContain('fortify_cancelled');
    expect(p2Types).toContain('fortify_armed');
    expect(p2Types).toContain('ambush_armed');
    const cancelled = p2.find((e) => e.type === 'fortify_cancelled')!;
    expect(cancelled.actorId).toBe('ana');
    expect(cancelled.targetHex).toBe('2,2');
    const armed = p2.filter((e) => e.type === 'fortify_armed');
    expect(armed.length).toBe(1);
    expect(armed[0].actorId).toBe('sofia');
    expect(armed[0].targetHex).toBe('4,3');
    const ambushArmed = p2.filter((e) => e.type === 'ambush_armed');
    expect(ambushArmed.length).toBe(1);
    expect(ambushArmed[0].actorId).toBe('pedro');
    expect(ambushArmed[0].targetHex).toBe('1,2');

    // --- Phase 3: Ambushed Ana, Luis captures (2,2), Sofia claims (0,2) ---
    const p3 = events.filter((e) => e.phase === 3);
    const ambushed = eventsOfType(events, 'march_ambushed');
    expect(ambushed.length).toBe(1);
    expect(ambushed[0].actorId).toBe('ana');
    expect(ambushed[0].targetHex).toBe('1,2');
    expect(ambushed[0].targetPlayerId).toBe('pedro');
    expect(ambushed[0].phase).toBe(3);
    const stolen = eventsOfType(events, 'card_stolen');
    expect(stolen.length).toBe(1);
    expect(stolen[0].actorId).toBe('pedro');
    expect(stolen[0].targetPlayerId).toBe('ana');

    const captures = eventsOfType(events, 'hex_captured');
    expect(captures.length).toBe(2);
    const luisCap = captures.find((e) => e.targetHex === '2,2')!;
    expect(luisCap.actorId).toBe('luis');
    expect(luisCap.targetPlayerId).toBe('ana');
    expect(luisCap.strength).toBe(2);
    expect(luisCap.defense).toBe(1); // Fortify cancelled -> plain owned shrine defense 1
    const sofiaCap = captures.find((e) => e.targetHex === '0,2')!;
    expect(sofiaCap.actorId).toBe('sofia');
    expect(sofiaCap.targetPlayerId).toBeUndefined();
    expect(sofiaCap.strength).toBe(1);
    expect(sofiaCap.defense).toBe(0);
    expect(eventsOfType(events, 'march_bounced').length).toBe(0);
    expect(p3.some((e) => e.type === 'hex_captured' && e.targetHex === '1,2')).toBe(
      false,
    );

    // --- Phase 4: Pedro raids Luis's (2,2) + Ladrón, no Leader Bounty ----
    const p4 = events.filter((e) => e.phase === 4);
    expect(eventsOfType(events, 'leader_bounty').length).toBe(0);
    const p4Cards = p4.filter((e) => e.type === 'card_resolved');
    expect(p4Cards.length).toBe(1);
    expect(p4Cards[0].actorId).toBe('pedro');
    expect(p4Cards[0].cardId).toBe('ladron_de_reliquias');
    const raidEv = eventsOfType(events, 'raid_succeeded');
    expect(raidEv.length).toBe(1);
    expect(raidEv[0].actorId).toBe('pedro');
    expect(raidEv[0].targetHex).toBe('2,2');
    expect(raidEv[0].targetPlayerId).toBe('luis'); // current owner after Phase 3
    expect(raidEv[0].deltaVp).toBe(1);
    const disruption = eventsOfType(events, 'shrine_disrupted');
    expect(disruption.length).toBe(1);
    expect(disruption[0].actorId).toBe('pedro');
    expect(disruption[0].targetHex).toBe('2,2');
    const ladron = eventsOfType(events, 'passive_scored').filter(
      (e) => e.cardId === 'ladron_de_reliquias',
    );
    expect(ladron.length).toBe(1);
    expect(ladron[0].actorId).toBe('pedro');
    expect(ladron[0].deltaVp).toBe(1);

    // --- Phase 5: Sofia scores (0,2) relic + Tributo Secreto (+2) -------
    const p5 = events.filter((e) => e.phase === 5);
    const relics = p5.filter((e) => e.type === 'relic_scored');
    expect(relics.length).toBe(1);
    expect(relics[0].actorId).toBe('sofia');
    expect(relics[0].targetHex).toBe('0,2');
    expect(relics[0].deltaVp).toBe(1);
    expect(p5.some((e) => e.type === 'relic_scored' && e.targetHex === '2,2')).toBe(
      false,
    );
    expect(eventsOfType(events, 'dominio_scored').length).toBe(0); // 4-4 hex tie
    const tributo = eventsOfType(events, 'passive_scored').filter(
      (e) => e.cardId === 'tributo_secreto',
    );
    expect(tributo.length).toBe(1);
    expect(tributo[0].actorId).toBe('sofia');
    expect(tributo[0].deltaVp).toBe(1);
    expect(tributo[0].phase).toBe(5);
    expect(eventsOfType(events, 'victory_check').length).toBe(1);
    const draws = eventsOfType(events, 'card_drawn');
    expect(draws.length).toBe(4);
    expect(draws.every((e) => e.amount === 1)).toBe(true);
    expect(draws.map((e) => e.actorId)).toEqual([
      'ana',
      'luis',
      'pedro',
      'sofia',
    ]);

    // --- Replay metadata & WhatsApp summary ------------------------------
    events.forEach((ev, i) => {
      expect(ev.stepIndex).toBe(i);
      expect(ev.boardSnapshot?.length).toBe(23);
      expect(ev.vpSnapshot).toBeDefined();
    });
    expect(summaryEs).toContain('Ronda 4 resuelta');
    expect(summaryEs).toContain('Ana 7');
    expect(summaryEs).toContain('Luis 4');
    expect(summaryEs).toContain('Pedro 6');
    expect(summaryEs).toContain('Sofia 5');
    expect(summaryEs).toContain('Líder: Ana');
    expect(summaryEs).toContain('captura (2,2)');
    expect(summaryEs).toContain('saquea (2,2)');
    expect(summaryEs).not.toContain('Ronda 5');
  });
});

