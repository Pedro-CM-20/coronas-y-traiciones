// Pure data contract for the "¡Botín y Traición!" engine (no React, no DOM).

export type LocationId = 'boveda' | 'muelle' | 'taberna' | 'faro';

export type TokenId = 'ladron' | 'guardia' | 'bomba' | 'espia' | 'rey';

export interface LocationLoot {
  id: LocationId;
  baseCoins: number;
  rolloverCoins: number;
  gems: number;
  hasBonusChest: boolean;
}

export interface PlayerState {
  id: string;
  name: string;
  seat: number;
  coins: number;
  gems: number;
  cooldownToken: TokenId | null;
  lastLocation: LocationId | null;
}

export interface PlayerInit {
  id: string;
  name: string;
  seat?: number;
}

export interface TurnSubmission {
  location: LocationId;
  token: TokenId;
}

export type PlayerOutcomeStatus =
  | 'won'
  | 'shared'
  | 'blocked'
  | 'bombed'
  | 'defused'
  | 'ambushed'
  | 'fizzled';

export interface PlayerOutcome {
  playerId: string;
  token: TokenId;
  deltaCoins: number;
  deltaGems: number;
  status: PlayerOutcomeStatus;
  badgeEs: string;
}

export type OutcomeKind =
  | 'empty'
  | 'solo'
  | 'boom'
  | 'defuse'
  | 'clash'
  | 'steal'
  | 'king_ambush';

export interface LocationResolution {
  location: LocationId;
  totalCoins: number;
  gems: number;
  entries: PlayerOutcome[];
  lootClaimed: boolean;
  nextRolloverAdded: number;
  headlineEs: string;
  narrativeEs: string;
  outcomeKind: OutcomeKind;
}

export interface GameState {
  seed: number;
  round: number;
  maxRounds: number;
  targetCoins: number;
  status: 'active' | 'finished';
  suddenDeath: boolean;
  winnerId: string | null;
  players: PlayerState[];
  locations: Record<LocationId, LocationLoot>;
  rngState: number;
}

export interface ValidationResult {
  valid: boolean;
  errors: string[];
}

export interface RoundResult {
  nextState: GameState;
  resolutions: LocationResolution[];
  summaryEs: string;
  vpAfterLocation: Record<LocationId, Record<string, { coins: number; gems: number }>>;
}