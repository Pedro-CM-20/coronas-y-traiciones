import type { HexCell, HexId, Terrain } from './types';

/** Alternating row widths for the 23-hex 5-4-5-4-5 portrait board. */
export const HEX_LAYOUT = [5, 4, 5, 4, 5] as const;

export const CENTER_HEX: HexId = '2,2';

/** Corner castles clockwise: NW, NE, SE, SW (seats 0..3). */
export const CASTLE_COORDS: ReadonlyArray<readonly [number, number]> = [
  [0, 0],
  [0, 4],
  [4, 4],
  [4, 0],
];

export const CASTLE_HEX_IDS: readonly HexId[] = CASTLE_COORDS.map(([r, c]) =>
  makeHexId(r, c),
);

export const TERRITORY_ORBITS: Record<string, readonly HexId[]> = {
  Q1: ['0,1', '0,3', '4,1', '4,3'],
  Q2: ['1,0', '1,3', '3,0', '3,3'],
  Q3: ['1,1', '1,2', '3,1', '3,2'],
  AXIS_A: ['0,2', '4,2'],
  AXIS_B: ['2,0', '2,4'],
  AXIS_C: ['2,1', '2,3'],
};

export const SHRINE_PATTERN_A: readonly HexId[] = [
  '0,2',
  '4,2',
  '2,0',
  '2,4',
];
export const SHRINE_PATTERN_B: readonly HexId[] = [
  '1,1',
  '1,2',
  '3,1',
  '3,2',
];

export const ALL_HEX_IDS: readonly HexId[] = (() => {
  const ids: HexId[] = [];
  for (let r = 0; r < HEX_LAYOUT.length; r++) {
    for (let c = 0; c < HEX_LAYOUT[r]; c++) ids.push(makeHexId(r, c));
  }
  return ids;
})();

const HEX_ID_SET = new Set<HexId>(ALL_HEX_IDS);

const NEIGHBOR_TABLE: Record<HexId, HexId[]> = (() => {
  const table: Record<HexId, HexId[]> = {};
  for (const id of ALL_HEX_IDS) {
    const { r, c } = parseHexId(id)!;
    const out: HexId[] = [];
    const add = (rr: number, cc: number) => {
      if (rr < 0 || rr >= HEX_LAYOUT.length) return;
      if (cc < 0 || cc >= HEX_LAYOUT[rr]) return;
      const nid = makeHexId(rr, cc);
      if (!out.includes(nid)) out.push(nid);
    };
    add(r, c - 1);
    add(r, c + 1);
    // Vertical neighbors: even rows (width 5) connect to c-1/c on odd rows;
    // odd rows (width 4) connect to c/c+1 on even rows.
    if (r % 2 === 0) {
      add(r - 1, c - 1);
      add(r - 1, c);
      add(r + 1, c - 1);
      add(r + 1, c);
    } else {
      add(r - 1, c);
      add(r - 1, c + 1);
      add(r + 1, c);
      add(r + 1, c + 1);
    }
    table[id] = out;
  }
  return table;
})();

export function makeHexId(r: number, c: number): HexId {
  return `${r},${c}`;
}

export function parseHexId(id: HexId): { r: number; c: number } | null {
  if (typeof id !== 'string') return null;
  const parts = id.split(',');
  if (parts.length !== 2) return null;
  const r = Number(parts[0]);
  const c = Number(parts[1]);
  if (!Number.isInteger(r) || !Number.isInteger(c)) return null;
  if (r < 0 || r >= HEX_LAYOUT.length) return null;
  if (c < 0 || c >= HEX_LAYOUT[r]) return null;
  return { r, c };
}

export function isValidHexId(id: HexId): boolean {
  return HEX_ID_SET.has(id);
}

export function hexLabel(id: HexId): string {
  return `(${id})`;
}

/** Physical neighbors on the hex grid (mountains do not remove edges here). */
export function getNeighbors(hexId: HexId): HexId[] {
  return NEIGHBOR_TABLE[hexId] ? [...NEIGHBOR_TABLE[hexId]] : [];
}

export function areAdjacent(a: HexId, b: HexId): boolean {
  return getNeighbors(a).includes(b);
}

/** Graph distance on the hex grid (ignores terrain/ownership). */
export function getHexDistance(a: HexId, b: HexId): number {
  if (!isValidHexId(a) || !isValidHexId(b)) return Infinity;
  if (a === b) return 0;
  const visited = new Set<HexId>([a]);
  const queue: HexId[] = [a];
  let distance = 0;
  while (queue.length > 0) {
    distance++;
    const next: HexId[] = [];
    for (const current of queue) {
      for (const n of getNeighbors(current)) {
        if (visited.has(n)) continue;
        if (n === b) return distance;
        visited.add(n);
        next.push(n);
      }
    }
    queue.length = 0;
    queue.push(...next);
  }
  return Infinity;
}

// ---------------------------------------------------------------------------
// Deterministic PRNG (mulberry32) stored as a plain integer so GameState is
// fully JSON-serializable and deterministic across runs/platforms.
// ---------------------------------------------------------------------------

export function normalizeSeed(seed: number): number {
  return Number.isFinite(seed) ? Math.trunc(seed) >>> 0 : 0;
}

export function nextRandom(state: number): { value: number; nextState: number } {
  const nextState = (state + 0x6d2b79f5) | 0;
  let t = nextState;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  const value = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return { value, nextState };
}

export function shuffleWithRng<T>(
  items: readonly T[],
  rngState: number,
): { items: T[]; nextState: number } {
  const result = [...items];
  let state = rngState;
  for (let i = result.length - 1; i > 0; i--) {
    const step = nextRandom(state);
    state = step.nextState;
    const j = Math.floor(step.value * (i + 1));
    const tmp = result[i];
    result[i] = result[j];
    result[j] = tmp;
  }
  return { items: result, nextState: state };
}

// ---------------------------------------------------------------------------
// Procedural map generation
// ---------------------------------------------------------------------------

function keepConnected(cells: HexCell[]): boolean {
  const passable = cells.filter((cell) => cell.terrain !== 'mountain');
  if (passable.length === 0) return true;
  const byId = new Map<HexId, HexCell>(cells.map((cell) => [cell.id, cell]));
  const visited = new Set<HexId>();
  const start = passable[0].id;
  const stack: HexId[] = [start];
  visited.add(start);
  while (stack.length > 0) {
    const current = stack.pop()!;
    for (const n of getNeighbors(current)) {
      const cell = byId.get(n);
      if (!cell || cell.terrain === 'mountain') continue;
      if (visited.has(n)) continue;
      visited.add(n);
      stack.push(n);
    }
  }
  if (visited.size !== passable.length) return false;
  // Explicitly guarantee every Castle reaches every Shrine.
  const important = cells.filter(
    (cell) => cell.terrain === 'castle' || cell.terrain === 'shrine',
  );
  return important.every((cell) => visited.has(cell.id));
}

/**
 * Deterministic 23-hex 4-way mirrored map generator.
 * Fixed castles at the 4 corners, center relic shrine at (2,2), and a random
 * symmetric pattern of 4 outer shrines, 4 gold mines, 4 watchtowers and an
 * optional mirrored mountain pair (only when connectivity is preserved).
 */
export function generateMap(seed: number): HexCell[] {
  let rng = normalizeSeed(seed);

  const terrainById = new Map<HexId, Terrain>();
  for (const id of ALL_HEX_IDS) terrainById.set(id, 'plains');
  for (const id of CASTLE_HEX_IDS) terrainById.set(id, 'castle');
  terrainById.set(CENTER_HEX, 'shrine');

  const coinPattern = nextRandom(rng);
  rng = coinPattern.nextState;
  const pattern: 'A' | 'B' = coinPattern.value < 0.5 ? 'A' : 'B';

  const shrines =
    pattern === 'A' ? SHRINE_PATTERN_A : SHRINE_PATTERN_B;
  for (const id of shrines) terrainById.set(id, 'shrine');

  // Pick one quadrant orbit for mines and one (distinct) for watchtowers.
  if (pattern === 'A') {
    const shuffled = shuffleWithRng(['Q1', 'Q2', 'Q3'], rng);
    rng = shuffled.nextState;
    for (const id of TERRITORY_ORBITS[shuffled.items[0]]) {
      terrainById.set(id, 'mine');
    }
    for (const id of TERRITORY_ORBITS[shuffled.items[1]]) {
      terrainById.set(id, 'watchtower');
    }
  } else {
    const coinAssign = nextRandom(rng);
    rng = coinAssign.nextState;
    const mineOrbit = coinAssign.value < 0.5 ? 'Q1' : 'Q2';
    const towerOrbit = mineOrbit === 'Q1' ? 'Q2' : 'Q1';
    for (const id of TERRITORY_ORBITS[mineOrbit]) {
      terrainById.set(id, 'mine');
    }
    for (const id of TERRITORY_ORBITS[towerOrbit]) {
      terrainById.set(id, 'watchtower');
    }
  }

  // Optional mirrored mountain pair: only possible on free axes (pattern B).
  if (pattern === 'B') {
    const coinMountain = nextRandom(rng);
    rng = coinMountain.nextState;
    if (coinMountain.value < 0.5) {
      const coinAxis = nextRandom(rng);
      rng = coinAxis.nextState;
      const first = coinAxis.value < 0.5 ? 'AXIS_A' : 'AXIS_B';
      const second = first === 'AXIS_A' ? 'AXIS_B' : 'AXIS_A';
      for (const axisKey of [first, second]) {
        const axisIds = TERRITORY_ORBITS[axisKey];
        if (axisIds.some((id) => terrainById.get(id) !== 'plains')) continue;
        const trial = new Map(terrainById);
        for (const id of axisIds) trial.set(id, 'mountain');
        const cells = buildCells(trial);
        if (keepConnected(cells)) {
          for (const id of axisIds) terrainById.set(id, 'mountain');
          break;
        }
      }
    }
  }

  return buildCells(terrainById);
}

function buildCells(terrainById: Map<HexId, Terrain>): HexCell[] {
  const cells: HexCell[] = [];
  for (const id of ALL_HEX_IDS) {
    const { r, c } = parseHexId(id)!;
    cells.push({
      id,
      r,
      c,
      terrain: terrainById.get(id) ?? 'plains',
      ownerId: null,
      castleOwnerId: null,
      disrupted: false,
    });
  }
  return cells;
}
