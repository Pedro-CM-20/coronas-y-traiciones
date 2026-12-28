import {
  ALL_HEX_IDS,
  CARD_REGISTRY,
  distanceToOwnedHex,
  getLeaderId,
  getNeighbors,
  getPlayer,
  validateSubmission,
} from './index';
import type {
  BoardOrder,
  CardId,
  CardPlay,
  GameState,
  HexCell,
  HexId,
  OrderType,
  PlayerState,
  TurnSubmission,
} from './types';

interface Candidate {
  orders: BoardOrder[];
  score: number;
}

interface CardCandidate {
  card: CardPlay;
  score: number;
}

function sortCandidates(a: Candidate, b: Candidate): number {
  if (b.score !== a.score) return b.score - a.score;
  const ka = a.orders.map((o) => `${o.type}:${o.targetHex}`).join('|');
  const kb = b.orders.map((o) => `${o.type}:${o.targetHex}`).join('|');
  return ka < kb ? -1 : ka > kb ? 1 : 0;
}

function sortCardCandidates(a: CardCandidate, b: CardCandidate): number {
  if (b.score !== a.score) return b.score - a.score;
  const ka = `${a.card.cardId}:${a.card.targetHex ?? ''}:${a.card.targetPlayerId ?? ''}`;
  const kb = `${b.card.cardId}:${b.card.targetHex ?? ''}:${b.card.targetPlayerId ?? ''}`;
  return ka < kb ? -1 : ka > kb ? 1 : 0;
}

function rivalOrder(players: PlayerState[], playerId: string, leaderId: string | null): PlayerState[] {
  return players
    .filter((p) => p.id !== playerId)
    .sort((a, b) => {
      const aLeader = a.id === leaderId ? 1 : 0;
      const bLeader = b.id === leaderId ? 1 : 0;
      if (aLeader !== bLeader) return bLeader - aLeader;
      if (b.vp !== a.vp) return b.vp - a.vp;
      return a.seat - b.seat;
    });
}

function isAdjacentToOwned(
  cellId: HexId,
  ownedIds: Set<HexId>,
): boolean {
  return getNeighbors(cellId).some((n) => ownedIds.has(n));
}

/**
 * Picks a smart, always-valid TurnSubmission for a bot player.
 * Pure: never mutates `state`. Falls back safely so the result always
 * passes `validateSubmission` for an active match.
 */
export function chooseBotSubmission(
  state: GameState,
  playerId: string,
): TurnSubmission {
  const empty: TurnSubmission = { orders: [], card: null };
  const player = getPlayer(state, playerId);
  if (!player || state.status !== 'active') return empty;

  const leaderId = getLeaderId(state);
  const allCells = ALL_HEX_IDS.map((id) => state.hexes[id]).filter(
    (c): c is HexCell => Boolean(c),
  );
  const owned = allCells.filter((c) => c.ownerId === playerId);
  const ownedIds = new Set<HexId>(owned.map((c) => c.id));
  const enemyOwned = allCells.filter(
    (c) => c.ownerId !== null && c.ownerId !== playerId,
  );
  const hasOwnedShrine = owned.some((c) => c.terrain === 'shrine');
  const enemyNeighborsHex = (cell: HexCell): boolean =>
    getNeighbors(cell.id).some((n) => {
      const nc = state.hexes[n];
      return !!nc && nc.ownerId !== null && nc.ownerId !== playerId;
    });

  const candidates: Candidate[] = [];

  for (const cell of allCells) {
    const adjacent = isAdjacentToOwned(cell.id, ownedIds);

    if (cell.ownerId === null) {
      if (!adjacent || cell.terrain === 'mountain' || cell.terrain === 'castle') {
        continue;
      }
      // --- March on neutral hex ---
      let marchScore = 45; // plains
      if (cell.terrain === 'shrine') {
        marchScore = cell.id === '2,2' ? 110 : 102;
      } else if (cell.terrain === 'mine') {
        marchScore = 88;
      } else if (cell.terrain === 'watchtower') {
        marchScore = 62;
      }
      candidates.push({
        orders: [{ type: 'march', targetHex: cell.id }],
        score: marchScore,
      });

      // --- Double march on a contested neutral shrine ---
      if (
        cell.terrain === 'shrine' &&
        (enemyNeighborsHex(cell) || cell.id === '2,2')
      ) {
        candidates.push({
          orders: [
            { type: 'march', targetHex: cell.id },
            { type: 'march', targetHex: cell.id },
          ],
          score: 96,
        });
      }

      // --- Ambush on a neutral shrine / bottleneck next to enemies ---
      if (cell.terrain === 'shrine' && enemyNeighborsHex(cell)) {
        candidates.push({
          orders: [{ type: 'ambush', targetHex: cell.id }],
          score: 52,
        });
      }
      continue;
    }

    if (cell.ownerId === playerId) {
      // --- Own hexes: fortify or ambush ---
      if (cell.terrain === 'shrine') {
        candidates.push({
          orders: [{ type: 'fortify', targetHex: cell.id }],
          score: 74,
        });
        candidates.push({
          orders: [{ type: 'ambush', targetHex: cell.id }],
          score: 56,
        });
      } else if (cell.terrain === 'watchtower') {
        candidates.push({
          orders: [{ type: 'fortify', targetHex: cell.id }],
          score: 48,
        });
        if (enemyNeighborsHex(cell)) {
          candidates.push({
            orders: [{ type: 'ambush', targetHex: cell.id }],
            score: 42,
          });
        }
      } else {
        const threatened = enemyNeighborsHex(cell);
        if (threatened) {
          candidates.push({
            orders: [{ type: 'fortify', targetHex: cell.id }],
            score: 38,
          });
          candidates.push({
            orders: [{ type: 'ambush', targetHex: cell.id }],
            score: 34,
          });
        }
        if (cell.terrain === 'castle') {
          candidates.push({
            orders: [{ type: 'fortify', targetHex: cell.id }],
            score: 24,
          });
        }
      }
      continue;
    }

    // --- Enemy-owned hexes (adjacent only) ---
    if (!adjacent) continue;
    const owner = state.players.find((p) => p.id === cell.ownerId);
    const ownerIsLeader = leaderId !== null && cell.ownerId === leaderId;
    const ownerIsRich = (owner?.vp ?? 0) > 0;

    // Raid
    let raidScore = 55;
    if (ownerIsLeader) raidScore += 45;
    if (cell.terrain === 'shrine') raidScore += 16;
    if (ownerIsRich) raidScore += 8;
    if (cell.terrain === 'castle' && !ownerIsLeader) raidScore -= 6;
    candidates.push({
      orders: [{ type: 'raid', targetHex: cell.id }],
      score: raidScore,
    });

    if (cell.terrain === 'mountain' || cell.terrain === 'castle') continue;

    // Double march to capture an owned shrine / other enemy hex
    if (cell.terrain === 'shrine') {
      candidates.push({
        orders: [
          { type: 'march', targetHex: cell.id },
          { type: 'march', targetHex: cell.id },
        ],
        score: ownerIsLeader ? 94 : 90,
      });
    } else {
      candidates.push({
        orders: [
          { type: 'march', targetHex: cell.id },
          { type: 'march', targetHex: cell.id },
        ],
        score: cell.terrain === 'watchtower' ? 50 : 58,
      });
    }
    // A single march can still pick off an enemy watchtower with Carga Furiosa
    // or pile onto a hex another player is attacking; keep it as a cheap option.
    if (cell.terrain === 'watchtower') {
      candidates.push({
        orders: [{ type: 'march', targetHex: cell.id }],
        score: 46,
      });
    }
  }

  // Greedy selection of up to 2 compatible orders.
  candidates.sort(sortCandidates);
  const chosen: BoardOrder[] = [];
  const usedFortifyHexes = new Set<HexId>();

  for (const cand of candidates) {
    if (chosen.length + cand.orders.length > 2) continue;
    const conflicts = cand.orders.some((o) => {
      if (o.type === 'fortify') {
        if (usedFortifyHexes.has(o.targetHex)) return true;
      }
      return chosen.some((picked) => {
        if (picked.targetHex !== o.targetHex) return false;
        // Repeating a March on the same hex is a legal Double March.
        // Other same-hex combos (e.g. Fortify + Ambush) are wasteful.
        return !(picked.type === 'march' && o.type === 'march');
      });
    });
    if (conflicts) continue;
    for (const o of cand.orders) {
      chosen.push(o);
      if (o.type === 'fortify') usedFortifyHexes.add(o.targetHex);
    }
    if (chosen.length >= 2) break;
  }

  // Safety net: if somehow no board order was chosen, take any legal one.
  if (chosen.length === 0) {
    for (const cell of allCells) {
      for (const type of ['march', 'fortify', 'ambush'] as OrderType[]) {
        const trial: BoardOrder = { type, targetHex: cell.id };
        if (validateSubmission(state, playerId, { orders: [trial], card: null }).valid) {
          chosen.push(trial);
          break;
        }
      }
      if (chosen.length > 0) break;
    }
  }

  // -------------------------------------------------------------------------
  // Card choice: pick the highest-value valid card from hand.
  // -------------------------------------------------------------------------
  const rivalFor = (): PlayerState | undefined =>
    rivalOrder(state.players, playerId, leaderId)[0];

  const cardCandidates: CardCandidate[] = [];
  const hand = Array.isArray(player.hand) ? player.hand : [];
  const uniqueCardIds = Array.from(new Set<CardId>(hand));

  const marchTargets = chosen
    .filter((o) => o.type === 'march')
    .map((o) => o.targetHex);
  const raidTargets = chosen
    .filter((o) => o.type === 'raid')
    .map((o) => o.targetHex);

  for (const cardId of uniqueCardIds) {
    const def = CARD_REGISTRY[cardId];
    if (!def) continue;

    switch (def.targetType) {
      case 'self': {
        let score = 30;
        if (cardId === 'ladron_de_reliquias') {
          const raidsShrine = raidTargets.some(
            (id) => state.hexes[id]?.terrain === 'shrine',
          );
          score = raidsShrine ? 100 : 20;
        } else if (cardId === 'niebla_de_guerra') {
          const hitsTower = marchTargets.some((id) => {
            const c = state.hexes[id];
            return !!c && c.terrain === 'watchtower' && c.ownerId !== null;
          });
          score = hitsTower ? 92 : 26;
        } else if (cardId === 'tributo_secreto') {
          score = owned.length >= 2 ? 46 : 40;
        }
        cardCandidates.push({ card: { cardId }, score });
        break;
      }
      case 'enemyHex': {
        // Soborno: cancel a Fortify on an enemy hex.
        let best: { id: HexId; score: number } | null = null;
        for (const cell of enemyOwned) {
          let score = 34;
          if (cell.terrain === 'shrine') score += 16;
          if (leaderId !== null && cell.ownerId === leaderId) score += 12;
          if (!best || score > best.score) best = { id: cell.id, score };
        }
        if (best) {
          cardCandidates.push({
            card: { cardId, targetHex: best.id },
            score: best.score,
          });
        }
        break;
      }
      case 'ownedHex': {
        // Muralla Express / Señuelo
        const ownShrine = owned.find((c) => c.terrain === 'shrine');
        let target: HexCell | undefined = ownShrine;
        let score = cardId === 'muralla_express' ? 78 : 66;
        if (!target) {
          const tower = owned.find((c) => c.terrain === 'watchtower');
          if (tower) {
            target = tower;
            score = cardId === 'muralla_express' ? 58 : 50;
          }
        }
        if (!target) {
          const frontier = owned.find((c) => enemyNeighborsHex(c));
          if (frontier) {
            target = frontier;
            score = cardId === 'muralla_express' ? 52 : 48;
          }
        }
        if (!target) {
          target = owned.find((c) => c.terrain === 'castle') ?? owned[0];
          score = cardId === 'muralla_express' ? 32 : 30;
        }
        if (target) {
          if (cardId === 'muralla_express' && !hasOwnedShrine) score -= 2;
          cardCandidates.push({
            card: { cardId, targetHex: target.id },
            score,
          });
        }
        break;
      }
      case 'ownMarchHex': {
        // Carga Furiosa: needs one of our March targets.
        let best: { id: HexId; score: number } | null = null;
        for (const id of marchTargets) {
          const cell = state.hexes[id];
          if (!cell) continue;
          let score = 40;
          if (cell.ownerId !== null) {
            score = cell.terrain === 'shrine' ? 90 : 70;
          } else if (cell.terrain === 'shrine') {
            score = 72;
          } else if (cell.terrain === 'mine') {
            score = 56;
          } else if (cell.terrain === 'watchtower') {
            score = 64;
          }
          if (!best || score > best.score) best = { id, score };
        }
        if (best) {
          cardCandidates.push({
            card: { cardId, targetHex: best.id },
            score: best.score,
          });
        }
        break;
      }
      case 'enemyHexWithin2': {
        // Saqueo Relámpago: needs one of our Raids within distance 2.
        let best: { id: HexId; score: number } | null = null;
        for (const id of raidTargets) {
          const cell = state.hexes[id];
          if (!cell || cell.ownerId === null || cell.ownerId === playerId) {
            continue;
          }
          if (distanceToOwnedHex(state, playerId, id) > 2) continue;
          const score =
            cell.terrain === 'shrine'
              ? 84
              : leaderId !== null && cell.ownerId === leaderId
                ? 78
                : 62;
          if (!best || score > best.score) best = { id, score };
        }
        if (best) {
          cardCandidates.push({
            card: { cardId, targetHex: best.id },
            score: best.score,
          });
        }
        break;
      }
      case 'rivalPlayer': {
        const rival = rivalFor();
        if (!rival) break;
        let score = 38;
        if (cardId === 'falsa_alarma') score = 46;
        else if (cardId === 'pacto_roto') score = leaderId === rival.id ? 52 : 42;
        else if (cardId === 'traicion') score = leaderId === rival.id ? 44 : 34;
        else if (cardId === 'espia_real') score = 68;
        if (leaderId === rival.id) score += 4;
        cardCandidates.push({
          card: { cardId, targetPlayerId: rival.id },
          score,
        });
        break;
      }
      default:
        break;
    }
  }

  cardCandidates.sort(sortCardCandidates);
  let card: CardPlay | null = null;
  for (const cc of cardCandidates) {
    const trial: TurnSubmission = { orders: chosen, card: cc.card };
    if (validateSubmission(state, playerId, trial).valid) {
      card = cc.card;
      break;
    }
  }

  // Final safety: validate the full submission, pruning orders if needed.
  const finalSubmission: TurnSubmission = { orders: chosen, card };
  if (validateSubmission(state, playerId, finalSubmission).valid) {
    return finalSubmission;
  }
  if (validateSubmission(state, playerId, { orders: chosen, card: null }).valid) {
    return { orders: chosen, card: null };
  }
  for (const order of chosen) {
    const single: TurnSubmission = { orders: [order], card: null };
    if (validateSubmission(state, playerId, single).valid) return single;
  }
  return empty;
}
