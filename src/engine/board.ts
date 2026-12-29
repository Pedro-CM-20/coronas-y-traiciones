import type { HexCell, HexId, ResourceType } from './types';

export const ROW_WIDTHS = [3, 4, 5, 4, 3] as const;

export const DESERT_HEX: HexId = '2,2';

export interface HexCoord {
  r: number;
  c: number;
  x: number;
}

const coords: Record<HexId, HexCoord> = {};
const ids: HexId[] = [];

for (let r = 0; r < ROW_WIDTHS.length; r++) {
  const width = ROW_WIDTHS[r];
  const offset = (5 - width) / 2;
  for (let c = 0; c < width; c++) {
    const id = `${r},${c}`;
    coords[id] = { r, c, x: c + offset };
    ids.push(id);
  }
}

export const HEX_COORDS: Record<HexId, HexCoord> = coords;
export const ALL_HEX_IDS: HexId[] = ids;

const NEIGHBOR_MAP: Record<HexId, HexId[]> = {};

for (const id1 of ALL_HEX_IDS) {
  const a = HEX_COORDS[id1];
  const list: HexId[] = [];
  for (const id2 of ALL_HEX_IDS) {
    if (id1 === id2) continue;
    const b = HEX_COORDS[id2];
    const sameRowAdj = a.r === b.r && Math.abs(a.x - b.x) === 1;
    const adjRowAdj = Math.abs(a.r - b.r) === 1 && Math.abs(a.x - b.x) === 0.5;
    if (sameRowAdj || adjRowAdj) {
      list.push(id2);
    }
  }
  NEIGHBOR_MAP[id1] = list;
}

export function getNeighbors(hexId: HexId): HexId[] {
  const found = NEIGHBOR_MAP[hexId];
  return found ? [...found] : [];
}

/** Deterministic mulberry32 PRNG step. */
export function nextRng(state: number): { value: number; nextState: number } {
  const nextState = (state + 0x6d2b79f5) | 0;
  let t = Math.imul(nextState ^ (nextState >>> 15), 1 | nextState);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  const value = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return { value, nextState };
}

function shuffle<T>(items: readonly T[], rngState: number): { result: T[]; rngState: number } {
  const result = [...items];
  let state = rngState;
  for (let i = result.length - 1; i > 0; i--) {
    const step = nextRng(state);
    state = step.nextState;
    const j = Math.floor(step.value * (i + 1));
    const tmp = result[i];
    result[i] = result[j];
    result[j] = tmp;
  }
  return { result, rngState: state };
}

const TERRAIN_POOL: ResourceType[] = [
  'wood', 'wood', 'wood', 'wood', 'wood', 'wood',
  'wheat', 'wheat', 'wheat', 'wheat', 'wheat', 'wheat',
  'ore', 'ore', 'ore', 'ore', 'ore', 'ore',
];

const NUMBER_TOKENS: number[] = [
  2, 3, 3, 4, 4, 5, 5, 6, 6, 8, 8, 9, 9, 10, 10, 11, 11, 12,
];

function hasAdjacentHighNumbers(nonDesertIds: HexId[], tokens: number[]): boolean {
  const tokenById: Record<HexId, number> = {};
  for (let i = 0; i < nonDesertIds.length; i++) {
    tokenById[nonDesertIds[i]] = tokens[i];
  }
  for (const id of nonDesertIds) {
    const num = tokenById[id];
    if (num !== 6 && num !== 8) continue;
    for (const neighborId of NEIGHBOR_MAP[id]) {
      const nNum = tokenById[neighborId];
      if (nNum === 6 || nNum === 8) {
        return true;
      }
    }
  }
  return false;
}

export function generateIsland(seed: number): { hexes: Record<HexId, HexCell>; rngState: number } {
  const nonDesertIds = ALL_HEX_IDS.filter((id) => id !== DESERT_HEX);
  const shuffledTerrains = shuffle(TERRAIN_POOL, seed | 0);
  let rngState = shuffledTerrains.rngState;

  let chosenTokens: number[] = NUMBER_TOKENS;
  for (let attempt = 0; attempt < 20; attempt++) {
    const shuffled = shuffle(NUMBER_TOKENS, rngState);
    rngState = shuffled.rngState;
    chosenTokens = shuffled.result;
    if (!hasAdjacentHighNumbers(nonDesertIds, chosenTokens)) {
      break;
    }
  }

  const hexes: Record<HexId, HexCell> = {};
  const desertCoord = HEX_COORDS[DESERT_HEX];
  hexes[DESERT_HEX] = {
    id: DESERT_HEX,
    r: desertCoord.r,
    c: desertCoord.c,
    x: desertCoord.x,
    terrain: 'desert',
    number: null,
    ownerId: null,
    troops: 0,
    hasCastle: false,
  };

  for (let i = 0; i < nonDesertIds.length; i++) {
    const id = nonDesertIds[i];
    const coord = HEX_COORDS[id];
    hexes[id] = {
      id,
      r: coord.r,
      c: coord.c,
      x: coord.x,
      terrain: shuffledTerrains.result[i],
      number: chosenTokens[i],
      ownerId: null,
      troops: 0,
      hasCastle: false,
    };
  }

  return { hexes, rngState };
}
