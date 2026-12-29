export type HexId = string;

export type ResourceType = 'wood' | 'wheat' | 'ore';

export type HexTerrain = ResourceType | 'desert';

export interface HexCell {
  id: HexId;
  r: number;
  c: number;
  x: number;
  terrain: HexTerrain;
  number: number | null;
  ownerId: string | null;
  troops: number;
  hasCastle: boolean;
}

export interface Resources {
  wood: number;
  wheat: number;
  ore: number;
}

export interface PlayerState {
  id: string;
  name: string;
  seat: number;
  resources: Resources;
}

export type TurnPhase = 'roll' | 'robber' | 'action';

export interface ProductionEvent {
  playerId: string;
  hexId: HexId;
  resource: ResourceType;
  amount: number;
}

export interface BattleVolley {
  fromHex: HexId;
  toHex: HexId;
  attackerId: string;
  defenderId: string;
  attackerDice: number[];
  defenderDice: number[];
  defenderCastleBonus: boolean;
  attackerLosses: number;
  defenderLosses: number;
  conquered: boolean;
}

export interface BotTurnEvent {
  kind: 'roll' | 'robber' | 'trade' | 'recruit' | 'upgrade' | 'move' | 'attack' | 'end';
  textEs: string;
  dice?: [number, number];
  hexId?: HexId;
  fromHex?: HexId;
  toHex?: HexId;
  battle?: BattleVolley;
}

export interface GameState {
  seed: number;
  turnNumber: number;
  currentSeat: number;
  phase: TurnPhase;
  status: 'active' | 'finished';
  winnerId: string | null;
  targetVp: number;
  robberHex: HexId;
  lastDice: [number, number] | null;
  players: PlayerState[];
  hexes: Record<HexId, HexCell>;
  rngState: number;
}

export interface PlayerVP {
  total: number;
  hexes: number;
  castles: number;
  biggestArmy: number;
}
