// Core types for the Coronas y Traiciones deterministic engine.
// 100% pure TypeScript: no DOM, React or network dependencies.

export type HexId = string; // "r,c"

export type Terrain =
  | 'castle'
  | 'shrine'
  | 'watchtower'
  | 'mine'
  | 'plains'
  | 'mountain';

export interface HexCell {
  id: HexId;
  r: number;
  c: number;
  terrain: Terrain;
  ownerId: string | null;
  /** For castle hexes: the player who owns this home castle forever. */
  castleOwnerId: string | null;
  /** Relic Shrine disrupted by a Raid this round (does not score in Phase 5). */
  disrupted: boolean;
}

export type CardId =
  | 'soborno'
  | 'falsa_alarma'
  | 'niebla_de_guerra'
  | 'carga_furiosa'
  | 'muralla_express'
  | 'ladron_de_reliquias'
  | 'traicion'
  | 'pacto_roto'
  | 'tributo_secreto'
  | 'saqueo_relampago'
  | 'senuelo'
  | 'espia_real';

export type CardTargetType =
  | 'enemyHex'
  | 'rivalPlayer'
  | 'self'
  | 'ownMarchHex'
  | 'ownedHex'
  | 'enemyHexWithin2';

export type CardPhase = 1 | 2 | 4 | 5;

export type CardPriority = 'CANCEL' | 'BUFF' | 'DEBUFF' | 'PASSIVE_TRIGGER';

export interface CardDef {
  id: CardId;
  nameEs: string;
  descriptionEs: string;
  targetType: CardTargetType;
  phase: CardPhase;
  priority: CardPriority;
  copies: number;
}

export type OrderType = 'march' | 'fortify' | 'raid' | 'ambush';

export interface BoardOrder {
  type: OrderType;
  targetHex: HexId;
}

export interface CardPlay {
  cardId: CardId;
  targetHex?: HexId;
  targetPlayerId?: string;
}

export interface TurnSubmission {
  orders: BoardOrder[];
  card?: CardPlay | null;
}

export interface ValidationResult {
  valid: boolean;
  errors: string[];
}

export interface PlayerInit {
  id: string;
  name: string;
  seat?: number;
  color?: string;
  crest?: string;
}

export interface PlayerState {
  id: string;
  name: string;
  seat: number;
  color: string;
  crest: string;
  vp: number;
  hand: CardId[];
}

export type GameStatus = 'active' | 'finished';

export interface GameState {
  seed: number;
  mapSeed: number;
  /** Current round, starting at 1. */
  round: number;
  status: GameStatus;
  /** True once a victory tie forced an extra sudden-death round. */
  suddenDeath: boolean;
  winnerId: string | null;
  /** Round in which the match ended, if finished. */
  finishedRound: number | null;
  players: PlayerState[];
  hexes: Record<HexId, HexCell>;
  deck: CardId[];
  discard: CardId[];
  /** Internal PRNG state (mulberry32) so every draw/steal is deterministic. */
  rngState: number;
  /**
   * Persisted reveals for the next round: viewerId -> targetId -> revealed hand.
   * Populated at Phase 5 by Espía Real and replaced each round.
   */
  revealedHands: Record<string, Record<string, CardId[]>>;
}

export type RoundEventType =
  | 'card_resolved'
  | 'fortify_armed'
  | 'fortify_cancelled'
  | 'ambush_armed'
  | 'ambush_fizzled'
  | 'march_ambushed'
  | 'card_stolen'
  | 'ambush_reward'
  | 'march_bounced'
  | 'hex_captured'
  | 'raid_cancelled'
  | 'raid_fizzled'
  | 'raid_blocked'
  | 'raid_succeeded'
  | 'leader_bounty'
  | 'shrine_disrupted'
  | 'relic_scored'
  | 'dominio_scored'
  | 'dominio_blocked'
  | 'passive_scored'
  | 'extra_draw'
  | 'card_drawn'
  | 'victory_check'
  | 'sudden_death'
  | 'match_finished';

export interface RoundEvent {
  stepIndex: number;
  phase: 1 | 2 | 3 | 4 | 5;
  type: RoundEventType;
  actorId: string;
  targetHex?: HexId;
  targetPlayerId?: string;
  cardId?: CardId;
  deltaVp?: number;
  narrativeEs: string;
  boardSnapshot?: HexCell[];
  vpSnapshot?: Record<string, number>;
  /** Optional extra replay helpers. */
  strength?: number;
  defense?: number;
  amount?: number;
}
