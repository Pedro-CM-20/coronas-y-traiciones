import { describe, expect, it } from 'vitest';
import { ALL_HEX_IDS, DESERT_HEX, generateIsland, getNeighbors, HEX_COORDS } from './board';
import {
  attackVolley,
  bankTrade,
  BIGGEST_ARMY_MIN,
  CASTLE_COST,
  createInitialState,
  endTurn,
  getBiggestArmyOwner,
  getPlayerVP,
  getTotalTroops,
  moveRobber,
  moveTroops,
  RECRUIT_COST,
  recruitTroop,
  resolveFullBattle,
  rollDice,
  runBotTurn,
  TARGET_VP,
  upgradeCastle,
} from './game';
import type { GameState } from './types';

const TEST_PLAYERS = [
  { id: 'p0', name: 'Ana', seat: 0 },
  { id: 'p1', name: 'Beto', seat: 1 },
  { id: 'p2', name: 'Clara', seat: 2 },
  { id: 'p3', name: 'Diego', seat: 3 },
];

function makeActionState(seed = 42): GameState {
  const s = createInitialState(seed, TEST_PLAYERS);
  return { ...s, phase: 'action' };
}

describe('board geometry and generation', () => {
  it('has 19 hexes in 3-4-5-4-3 rows with symmetric adjacency', () => {
    expect(ALL_HEX_IDS).toHaveLength(19);
    expect(getNeighbors('2,2')).toHaveLength(6);
    expect(getNeighbors('0,0')).toHaveLength(3);
    expect(getNeighbors('0,1')).toHaveLength(4);
    expect(getNeighbors('2,0')).toHaveLength(3);
    expect(getNeighbors('4,2')).toHaveLength(3);

    for (const id of ALL_HEX_IDS) {
      const neighbors = getNeighbors(id);
      for (const n of neighbors) {
        expect(HEX_COORDS[n]).toBeDefined();
        expect(getNeighbors(n)).toContain(id);
      }
    }
  });

  it('generates deterministic islands with exact terrain and token counts', () => {
    const a = generateIsland(12345);
    const b = generateIsland(12345);
    const c = generateIsland(54321);

    expect(a.hexes).toEqual(b.hexes);
    expect(a.rngState).toBe(b.rngState);
    expect(a.hexes).not.toEqual(c.hexes);

    expect(a.hexes[DESERT_HEX].terrain).toBe('desert');
    expect(a.hexes[DESERT_HEX].number).toBeNull();

    const terrainCounts = { wood: 0, wheat: 0, ore: 0, desert: 0 };
    const tokens: number[] = [];
    for (const id of ALL_HEX_IDS) {
      const hex = a.hexes[id];
      terrainCounts[hex.terrain] += 1;
      if (hex.number !== null) tokens.push(hex.number);
    }

    expect(terrainCounts).toEqual({ wood: 6, wheat: 6, ore: 6, desert: 1 });
    tokens.sort((x, y) => x - y);
    expect(tokens).toEqual([2, 3, 3, 4, 4, 5, 5, 6, 6, 8, 8, 9, 9, 10, 10, 11, 11, 12]);
  });
});

describe('initial setup and VP rules', () => {
  it('initializes starting hexes, resources, robber, and 2 VP each', () => {
    const state = createInitialState(101, TEST_PLAYERS);
    expect(state.phase).toBe('roll');
    expect(state.status).toBe('active');
    expect(state.targetVp).toBe(TARGET_VP);
    expect(state.robberHex).toBe(DESERT_HEX);
    expect(state.turnNumber).toBe(1);
    expect(state.currentSeat).toBe(0);

    for (const p of state.players) {
      expect(p.resources).toEqual({ wood: 1, wheat: 1, ore: 1 });
      expect(getTotalTroops(state, p.id)).toBe(4);
      expect(getPlayerVP(state, p.id)).toEqual({
        total: 2,
        hexes: 2,
        castles: 0,
        biggestArmy: 0,
      });
    }
    expect(getBiggestArmyOwner(state)).toBeNull();
  });

  it('awards Biggest Army (+2 VP) only for strict unique max >= 8', () => {
    const state = makeActionState(7);
    state.hexes['0,0'] = { ...state.hexes['0,0'], troops: BIGGEST_ARMY_MIN - 2 }; // total 8 for p0
    expect(getTotalTroops(state, 'p0')).toBe(8);
    expect(getBiggestArmyOwner(state)).toBe('p0');
    expect(getPlayerVP(state, 'p0').biggestArmy).toBe(2);
    expect(getPlayerVP(state, 'p0').total).toBe(4);

    // Tie at 8 -> nobody owns Biggest Army
    state.hexes['0,2'] = { ...state.hexes['0,2'], troops: BIGGEST_ARMY_MIN - 2 }; // total 8 for p1
    expect(getBiggestArmyOwner(state)).toBeNull();
    expect(getPlayerVP(state, 'p0').biggestArmy).toBe(0);
    expect(getPlayerVP(state, 'p1').biggestArmy).toBe(0);
  });
});

describe('dice production and robber', () => {
  it('produces +1 for village, +2 for castle, and blocks robber hex', () => {
    let seedWithNonSeven = 1;
    let roll = rollDice(createInitialState(seedWithNonSeven, TEST_PLAYERS));
    while (roll.sum === 7) {
      seedWithNonSeven += 1;
      roll = rollDice(createInitialState(seedWithNonSeven, TEST_PLAYERS));
    }

    const base = createInitialState(seedWithNonSeven, TEST_PLAYERS);
    const targetSum = roll.sum;
    const h0 = base.hexes['0,0'];
    const h1 = base.hexes['3,0'];
    const h2 = base.hexes['0,2'];

    const rigged: GameState = {
      ...base,
      robberHex: '0,2',
      hexes: {
        ...base.hexes,
        '0,0': { ...h0, terrain: 'wood', number: targetSum, hasCastle: false },
        '3,0': { ...h1, terrain: 'ore', number: targetSum, hasCastle: true },
        '0,2': { ...h2, terrain: 'wheat', number: targetSum, hasCastle: true },
      },
    };

    const res = rollDice(rigged);
    expect(res.nextState.phase).toBe('action');
    expect(res.produced).toHaveLength(2);
    expect(res.nextState.players[0].resources).toEqual({ wood: 2, wheat: 1, ore: 3 });
    expect(res.nextState.players[1].resources).toEqual({ wood: 1, wheat: 1, ore: 1 });
  });

  it('enters robber phase on 7 and steals 1 resource from enemy', () => {
    let seedWithSeven = 1;
    while (rollDice(createInitialState(seedWithSeven, TEST_PLAYERS)).sum !== 7) {
      seedWithSeven += 1;
    }

    const rolled = rollDice(createInitialState(seedWithSeven, TEST_PLAYERS));
    expect(rolled.sum).toBe(7);
    expect(rolled.nextState.phase).toBe('robber');
    expect(rolled.produced).toEqual([]);

    const rob = moveRobber(rolled.nextState, '0,2');
    expect(rob.nextState.phase).toBe('action');
    expect(rob.nextState.robberHex).toBe('0,2');
    expect(rob.victimId).toBe('p1');
    expect(rob.stolenResource).not.toBeNull();

    const p0Total =
      rob.nextState.players[0].resources.wood +
      rob.nextState.players[0].resources.wheat +
      rob.nextState.players[0].resources.ore;
    const p1Total =
      rob.nextState.players[1].resources.wood +
      rob.nextState.players[1].resources.wheat +
      rob.nextState.players[1].resources.ore;
    expect(p0Total).toBe(4);
    expect(p1Total).toBe(2);
  });
});

describe('actions, trade, and movement', () => {
  it('recruits troops, upgrades castles, and performs 3:1 bank trade', () => {
    let state = makeActionState(55);
    expect(RECRUIT_COST).toEqual({ wood: 1, wheat: 1, ore: 0 });
    expect(CASTLE_COST).toEqual({ wood: 2, wheat: 0, ore: 2 });

    // Recruit with starting 1 wood + 1 wheat
    state = recruitTroop(state, '0,0');
    expect(state.hexes['0,0'].troops).toBe(3);
    expect(state.players[0].resources).toEqual({ wood: 0, wheat: 0, ore: 1 });

    // Give resources for bank trade and castle
    state.players[0] = {
      ...state.players[0],
      resources: { wood: 4, wheat: 0, ore: 2 },
    };
    state = bankTrade(state, 'wood', 'ore');
    expect(state.players[0].resources).toEqual({ wood: 1, wheat: 0, ore: 3 });

    state.players[0] = {
      ...state.players[0],
      resources: { wood: 2, wheat: 0, ore: 2 },
    };
    state = upgradeCastle(state, '0,0');
    expect(state.hexes['0,0'].hasCastle).toBe(true);
    expect(state.players[0].resources).toEqual({ wood: 0, wheat: 0, ore: 0 });
    expect(getPlayerVP(state, 'p0').total).toBe(3);
    expect(() => upgradeCastle(state, '0,0')).toThrow();
  });

  it('claims neutral hex and reinforces friendly adjacent hex', () => {
    let state = makeActionState(66);
    state.hexes['0,0'] = { ...state.hexes['0,0'], troops: 4 };

    // Neutral claim: 0,0 -> 0,1
    state = moveTroops(state, '0,0', '0,1', 2);
    expect(state.hexes['0,0'].troops).toBe(2);
    expect(state.hexes['0,1'].ownerId).toBe('p0');
    expect(state.hexes['0,1'].troops).toBe(2);
    expect(getPlayerVP(state, 'p0').total).toBe(3);

    // Friendly reinforce: 0,1 -> 0,0
    state = moveTroops(state, '0,1', '0,0', 1);
    expect(state.hexes['0,1'].troops).toBe(1);
    expect(state.hexes['0,0'].troops).toBe(3);

    // Cannot leave 0 troops behind
    expect(() => moveTroops(state, '0,1', '0,0', 1)).toThrow();
  });
});

describe('risk battles and victory', () => {
  it('resolves Risk volleys with castle bonus capped at 6 and defender winning ties', () => {
    const state = makeActionState(88);
    state.hexes['0,0'] = { ...state.hexes['0,0'], ownerId: 'p0', troops: 5 };
    state.hexes['0,1'] = {
      ...state.hexes['0,1'],
      ownerId: 'p1',
      troops: 2,
      hasCastle: true,
    };

    const { nextState, battle } = attackVolley(state, '0,0', '0,1');
    expect(battle.attackerDice).toHaveLength(3);
    expect(battle.defenderDice).toHaveLength(2);
    expect(battle.defenderCastleBonus).toBe(true);
    expect(battle.defenderDice[0]).toBeLessThanOrEqual(6);
    expect(battle.attackerLosses + battle.defenderLosses).toBe(2);

    // Verify losses match tie-favoring-defender rule
    let expectedAttLoss = 0;
    let expectedDefLoss = 0;
    for (let i = 0; i < 2; i++) {
      if (battle.attackerDice[i] > battle.defenderDice[i]) expectedDefLoss += 1;
      else expectedAttLoss += 1;
    }
    expect(battle.attackerLosses).toBe(expectedAttLoss);
    expect(battle.defenderLosses).toBe(expectedDefLoss);

    if (battle.conquered) {
      expect(nextState.hexes['0,1'].ownerId).toBe('p0');
      expect(nextState.hexes['0,1'].hasCastle).toBe(true);
      expect(nextState.hexes['0,0'].troops).toBeGreaterThanOrEqual(1);
      expect(nextState.hexes['0,1'].troops).toBeGreaterThanOrEqual(1);
    } else {
      expect(nextState.hexes['0,0'].troops).toBe(5 - expectedAttLoss);
      expect(nextState.hexes['0,1'].troops).toBe(2 - expectedDefLoss);
    }
  });

  it('conquers enemy castle with resolveFullBattle and triggers 10 VP victory', () => {
    const state = makeActionState(99);
    // Give p0 8 owned hexes + 1 castle = 9 VP
    const ownIds = ['0,0', '0,1', '1,0', '1,1', '1,2', '2,0', '2,1', '3,0'];
    for (const id of ownIds) {
      state.hexes[id] = { ...state.hexes[id], ownerId: 'p0', troops: 1, hasCastle: false };
    }
    state.hexes['0,0'] = { ...state.hexes['0,0'], troops: 12 };
    // Wait: keep troops < 8? No, biggest army is +2, so 8 hexes + 2 army = 10 already!
    // Use 6 hexes (+6) + 0 army? Instead test conquest VP with a castle hex:
    const vState = makeActionState(99);
    // Clear starting troops to avoid Biggest Army skew
    for (const id of ALL_HEX_IDS) {
      vState.hexes[id] = { ...vState.hexes[id], ownerId: null, troops: 0, hasCastle: false };
    }
    // p0 owns 6 hexes + 2 castles = 8 VP; troops total = 6+1 = 7 (< 8)
    vState.hexes['0,0'] = { ...vState.hexes['0,0'], ownerId: 'p0', troops: 6, hasCastle: false };
    vState.hexes['1,0'] = { ...vState.hexes['1,0'], ownerId: 'p0', troops: 1, hasCastle: true };
    vState.hexes['2,0'] = { ...vState.hexes['2,0'], ownerId: 'p0', troops: 1, hasCastle: true };
    vState.hexes['3,0'] = { ...vState.hexes['3,0'], ownerId: 'p0', troops: 1, hasCastle: false };
    vState.hexes['4,0'] = { ...vState.hexes['4,0'], ownerId: 'p0', troops: 1, hasCastle: false };
    vState.hexes['4,1'] = { ...vState.hexes['4,1'], ownerId: 'p0', troops: 1, hasCastle: false };
    // Give p1 14 troops on far side so p1 holds Biggest Army instead
    vState.hexes['0,2'] = { ...vState.hexes['0,2'], ownerId: 'p1', troops: 14, hasCastle: false };
    // Weak enemy castle adjacent to 0,0 -> conquering adds +1 hex +1 castle = +2 VP -> 10 VP!
    vState.hexes['0,1'] = { ...vState.hexes['0,1'], ownerId: 'p1', troops: 1, hasCastle: true };

    expect(getPlayerVP(vState, 'p0').total).toBe(8);
    const full = resolveFullBattle(vState, '0,0', '0,1');
    expect(full.volleys.length).toBeGreaterThanOrEqual(1);
    expect(full.nextState.hexes['0,1'].ownerId).toBe('p0');
    expect(full.nextState.hexes['0,1'].hasCastle).toBe(true);
    expect(getPlayerVP(full.nextState, 'p0').total).toBeGreaterThanOrEqual(10);
    expect(full.nextState.status).toBe('finished');
    expect(full.nextState.winnerId).toBe('p0');
  });

  it('advances turn cleanly with endTurn', () => {
    const state = makeActionState(12);
    const next = endTurn(state);
    expect(next.currentSeat).toBe(1);
    expect(next.turnNumber).toBe(2);
    expect(next.phase).toBe('roll');
  });
});

describe('15-match full bot simulation', () => {
  it('finishes all 15 seeded matches cleanly with valid state', () => {
    for (let match = 0; match < 15; match++) {
      let state = createInitialState(1000 + match * 37, TEST_PLAYERS);
      let turns = 0;

      while (state.status === 'active' && turns < 300) {
        const res = runBotTurn(state);
        state = res.nextState;
        expect(res.log.length).toBeGreaterThan(0);

        for (const p of state.players) {
          expect(p.resources.wood).toBeGreaterThanOrEqual(0);
          expect(p.resources.wheat).toBeGreaterThanOrEqual(0);
          expect(p.resources.ore).toBeGreaterThanOrEqual(0);
        }
        for (const id of ALL_HEX_IDS) {
          const hex = state.hexes[id];
          expect(hex.troops).toBeGreaterThanOrEqual(0);
          if (hex.ownerId === null) {
            expect(hex.troops).toBe(0);
          }
        }
        turns += 1;
      }

      expect(state.status).toBe('finished');
      expect(state.winnerId).not.toBeNull();
      expect(getPlayerVP(state, state.winnerId!).total).toBeGreaterThanOrEqual(TARGET_VP);
    }
  });
});
