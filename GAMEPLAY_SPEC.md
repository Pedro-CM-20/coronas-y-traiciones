# Gameplay Specification — *Coronas y Traiciones* (v1)

> Complete deterministic ruleset for the 4-player async simultaneous-turn hex board game.  
> This document is the single source of truth for the **M1 Game Engine** (`src/engine`) and **Replay System**.

---

## 1. Match Setup & Victory

- **Players:** 4 seats (`seat 0..3`), each assigned a distinct Kingdom color & crest.
- **Starting State (Round 1):**
  - Each player owns only their **Corner Castle** (1 hex).
  - **Coronas (VP):** `0` each.
  - **Starting Hand:** `2` random *Cartas de Intriga* drawn from a shared deck (reshuffles discard pile when empty).
- **Victory Conditions (checked at end of Phase 5):**
  1. **12 Coronas** (`vp >= 12`), **OR**
  2. **3 Reliquias** controlled simultaneously at the end of a round.
- **Tie-Breakers (if 2+ players meet a victory condition on the same round):**
  1. Highest Coronas (`vp`).
  2. Most Relics controlled.
  3. Most total hexes controlled.
  4. If still tied → **Sudden Death** (1 extra round; repeat tie-breakers).
- **No Elimination:** Home Castles can never be captured (only raided). Every player stays in the match until the end.

---

## 2. The Board — 4-Way Mirrored Procedural Hex Map

### 2.1 Grid Geometry (23 Hexes, Portrait-First)
To guarantee **exact 4-way mirror symmetry** on a pointy-top hex grid (impossible on standard odd-r rectangular grids), the board uses alternating row widths **`5, 4, 5, 4, 5`** (`23` hexes total):

```text
Row 0 (5):   [0,0]*  [0,1]   [0,2]   [0,3]   [0,4]*
Row 1 (4):       [1,0]   [1,1]   [1,2]   [1,3]
Row 2 (5):   [2,0]   [2,1]  [2,2]★   [2,3]   [2,4]
Row 3 (4):       [3,0]   [3,1]   [3,2]   [3,3]
Row 4 (5):   [4,0]*  [4,1]   [4,2]   [4,3]   [4,4]*
```
- `*` = **4 Corner Castles**: `(0,0)`, `(0,4)`, `(4,0)`, `(4,4)`.
- `★` = **Center Crown Shrine**: `(2,2)` — **exact distance 3** from all 4 Castles.
- **Mirror symmetry:**
  - Horizontal mirror: `(r, c) ↔ (r, rowWidth(r) - 1 - c)`
  - Vertical mirror: `(r, c) ↔ (4 - r, c)`
- **Mobile ergonomics:** Max 5 hexes wide (~70px per hex on a 390px iPhone screen — comfortable one-thumb tapping, zero panning/scrolling).

### 2.2 Adjacency Rule
For a hex at `(r, c)`:
- Same row: `(r, c - 1)`, `(r, c + 1)` (if in bounds).
- If `r` is **even** (width 5): neighbors on `r ± 1` (width 4) are `(r ± 1, c - 1)` and `(r ± 1, c)` (if in bounds).
- If `r` is **odd** (width 4): neighbors on `r ± 1` (width 5) are `(r ± 1, c)` and `(r ± 1, c + 1)` (if in bounds).

### 2.3 Procedural Terrain Generation (Seeded, 100% Fair)
Given `map_seed`:
1. **Fixed:**
   - 4 Castles at `(0,0), (0,4), (4,0), (4,4)`.
   - 1 Center Relic Shrine at `(2,2)`.
2. **4 Outer Relic Shrines** — randomly choose one of 2 symmetric patterns:
   - *Pattern A (Border Shrines):* `(0,2), (4,2), (2,0), (2,4)` (each 2 steps from two rival Castles).
   - *Pattern B (Inner Ring Shrines):* `(1,1), (1,2), (3,1), (3,2)` (tighter brawl near the center).
3. **Mirrored Quadrant Features** (pick from remaining open hexes in NW quadrant `{(0,1), (1,0), (1,1)}` + axes `{(0,2), (2,0), (2,1)}` and mirror across all 4 quadrants / pairs):
   - **4 Minas de Oro (Gold Mines):** 1 per quadrant.
   - **4 Torres de Vigía (Watchtowers):** 1 per quadrant.
   - **Optional 2 Montañas (Impassable):** 50% chance to place 1 mirrored pair on `(2,0)/(2,4)` or `(0,2)/(4,2)` (only if not occupied by Relics, and always verifying all Castles remain connected to all Shrines).
   - Remaining hexes = **Llanuras (Plains)**.

### 2.4 Terrain Effects
| Terrain (ES) | Passable | Base Defense | Special Effect |
|---|---|---|---|
| **Castillo** (Castle) | Home only | `∞` (uncapturable) | Permanent home hex; can be Raided for Coronas. |
| **Santuario de Reliquia** | Yes | `0` neutral / `1` owned | **+1 Corona** at Phase 5 if owned & not Raided; counts toward 3-Relic win. |
| **Torre de Vigía** | Yes | `0` neutral / `2` owned | Grants **+1 Defense** while owned. |
| **Mina de Oro** | Yes | `0` neutral / `1` owned | Owner draws **+1 extra Scheming Card** at Phase 5 (capped at 1 bonus draw/round even if holding multiple mines; max hand 4). |
| **Llanura** (Plains) | Yes | `0` neutral / `1` owned | Standard territory. |
| **Montaña** | No | — | Blocks movement and adjacency shortcuts. |

---

## 3. Turn Input (Simultaneous Blind Submission)

Each round, every player secretly submits:
1. **Exactly 2 Board Orders** (can leave unused if desired, though 2 is standard).
2. **0 or 1 *Carta de Intriga*** from their hand (max hand size `4`).

### 3.1 The 4 Board Orders
All targeting is validated against **start-of-round ownership** (no supply-line penalties in v1).

| Order (ES) | Valid Target | Effect |
|---|---|---|
| **Avanzar** (*March*) | Passable hex adjacent to any hex you own (not an enemy Castle, not a Mountain). | Attack/claim target with **Strength 1**. Committing **both orders** to the same target hex = **Strength 2** (*Doble Avance*). |
| **Fortificar** (*Fortify*) | Any hex you own (including Castle). | Grants **+2 Defense** this round AND **blocks all Raids** on that hex. Max 1 Fortify per hex. |
| **Saquear** (*Raid*) | Any **enemy-owned** hex adjacent to a hex you own (including enemy Castles). | Does not capture. If target is not Fortified, **steals 1 Corona** from owner (if owner has ≥1) + triggers **Leader Bounty** if applicable. If target is a Relic Shrine, it is **Disrupted** (scores 0 Coronas this round). |
| **Emboscada** (*Ambush*) | Any hex you own OR any **neutral** hex adjacent to you. | Arms a trap. If **any enemy Marches** into this hex, their March **fails** and you **steal 1 random card** from them (or gain **+1 Corona** if their hand is empty). Fizzles if nobody marches in. |

### 3.2 Leader Bounty (*La Corona del Objetivo*)
- Active from **Round 2 onward** whenever **one player is strictly in 1st place** by Coronas AND has **`vp >= 3`**.
- That player displays a glowing Crown badge on the board and HUD.
- Any successful **Raid** against any hex owned by the Leader grants the raider **+1 bonus Corona** (from the bank, in addition to the 1 stolen Corona).
- *Intent:* Organically creates hilarious 3v1 betrayals whenever someone pulls ahead, without punishing early Round 1 luck.

---

## 4. Deterministic 5-Phase Resolution Pipeline

When 4/4 players submit (or timer auto-submits empty orders), the server runs this exact sequence and emits typed `round_events[]` for the animated replay.

### Phase 1 — Cartas de Intriga (Scheming Cards)
- All played cards reveal simultaneously and apply modifiers/cancellations in priority order (`CANCEL` → `BUFF/DEBUFF` → `PASSIVE_TRIGGER`).
- If two players target each other with conflicting cancels (e.g., both play *Soborno*), both resolve independently against start-of-round orders.

### Phase 2 — Fortificaciones y Emboscadas (Defenses & Traps)
- All uncancelled **Fortify** orders arm (+2 Defense, Raid immunity).
- All uncancelled **Ambush** orders arm on their target hexes.
- *Edge case:* If 2 players place an Ambush on the same neutral hex, both arm; if a 3rd player marches in, both trigger (each steals 1 card/Corona). If nobody marches in, both fizzle with a funny replay line.

### Phase 3 — Avances y Choques (Marches & Clashes)
For every hex targeted by at least one March:
1. **Check Ambushes first:** Any March targeting a hex armed with an enemy Ambush is **negated** immediately; the ambusher receives the steal reward.
2. **Compute Attack Strength** for each remaining attacker on that hex:
   - `strength = marchOrdersOnHex (1 or 2) + cardStrengthBonus`.
3. **Compute Hex Defense** (based on start-of-round owner):
   - Neutral: `0`
   - Owned Plains / Mine / Shrine: `1`
   - Owned Watchtower: `2` (unless attacker has *Niebla de Guerra* → `1`)
   - Add `+2` if Fortified (unless cancelled by *Soborno*).
   - Add any card defense modifiers.
4. **Resolve Winner:**
   - Find highest `strength` among attackers (`topStrength`).
   - If there is a **strictly unique** top attacker AND `topStrength > hexDefense`: that player **captures the hex**.
   - Otherwise (tie between attackers OR `topStrength <= hexDefense`): **Clash / Bounce!** All attackers bounce back; hex ownership does not change.

### Phase 4 — Saqueos (Raids)
For every uncancelled **Raid** order (resolved against **start-of-round ownership**, so a Raid still hits even if the target hex changed hands in Phase 3? Wait — **cleaner rule**: Raids check the **current owner after Phase 3**; if you now own it yourself, the raid fizzles; if an enemy owns it and it is not Fortified, the raid succeeds!).
- If target hex is **Fortified** → Raid is **blocked**.
- Otherwise → Raid **succeeds**:
  - Victim loses `min(1, victim.vp)` Coronas; Raider gains that amount.
  - If victim is the **Leader Bounty** target → Raider gains **+1 bonus Corona** (max once per raider per round to prevent double-raid cheese).
  - If target hex is a **Relic Shrine** → mark hex `disrupted = true` for Phase 5.
- *Edge case (2 raiders hit a 1-VP victim):* Order doesn't matter for fairness — if victim has `1` VP and 2 raiders hit, victim drops to `0` and **both** raiders still get `1` Corona (small bank cushion avoids arbitrary seat-order bias!).

### Phase 5 — Puntuación, Robo y Victoria (Scoring, Draw & Win Check)
1. **Relic Scoring:** Each player gains **+1 Corona** per Relic Shrine they own that is **not Disrupted**.
2. **Territory Bonus (*Dominio*):** Player with strictly the most owned hexes (no tie) gains **+1 Corona** (unless blocked by *Pacto Roto*).
3. **Passive Card Triggers:** Resolve end-of-round card bonuses (e.g., *Traición*, *Espía Real*).
4. **Victory Check:** Check `vp >= 12` or `relicsOwned >= 3` → apply tie-breakers → end match or advance to `round + 1`.
5. **Card Draw:** Each player draws **1 card** (+1 extra if they own at least one **Mina de Oro**), up to **max hand size 4**.

---

## 5. Starter Deck — 12 *Cartas de Intriga* (24-Card Deck, 2 Copies Each)

All cards are self-contained (zero mid-turn response prompts).

| # | Card (ES) | Target | Phase | Effect |
|---|---|---|---|---|
| 1 | **Soborno** | 1 enemy hex | P1 | Cancels any **Fortify** order on that hex this round. |
| 2 | **Falsa Alarma** | 1 rival player | P1 | Cancels that rival's first **Raid** order this round. |
| 3 | **Niebla de Guerra** | Self | P1 | Your Marches ignore **Torre de Vigía** defense bonus this round. |
| 4 | **Carga Furiosa** | 1 of your March hexes | P1 | Grants **+1 Attack Strength** to your March on that hex. |
| 5 | **Muralla Express** | 1 owned hex | P2 | Grants a free **Fortify** (+2 Defense & Raid immunity) on that hex. |
| 6 | **Ladrón de Reliquias** | Self | P4 | If you successfully **Raid** a Relic Shrine this round, gain **+1 extra Corona**. |
| 7 | **Traición** | 1 rival player | P5 | If that rival marched into **any Relic Shrine** this round, you gain **+2 Coronas**. |
| 8 | **Pacto Roto** | 1 rival player | P5 | That rival cannot earn the **Dominio** (most hexes) bonus this round. |
| 9 | **Tributo Secreto** | Self | P5 | Gain **+1 Corona** immediately at Phase 5 if none of your hexes were captured this round. |
| 10 | **Saqueo Relámpago** | 1 enemy hex (2 steps away) | P4 | Lets your **Raid** ignore adjacency once (target any enemy hex up to distance 2). |
| 11 | **Señuelo** | 1 owned hex | P2 | Acts as a free **Ambush** on an owned hex (blocks enemy March, steals 1 card). |
| 12 | **Espía Real** | 1 rival player | P5 | Draw **+1 extra card** (ignoring hand limit for 1 turn) and reveal that rival's remaining hand to you next round. |

*(Total: 12 unique cards × 2 copies = 24-card deck. Easy to tune via a single data table in `src/engine/cards.ts`.)*

---

## 6. Worked Example Round (Sanity Check)

**Round 4:** Ana (Leader, 7 Coronas) holds the Center Shrine `(2,2)`. Luis (5 Coronas) and Pedro (4 Coronas) border it.
- **Ana** plays `Fortificar (2,2)` + `Avanzar (1,2)` + no card (saving hand).
- **Luis** plays `Avanzar (2,2)` + `Avanzar (2,2)` (Strength 2) + `Soborno` targeting `(2,2)`.
- **Pedro** plays `Saquear (2,2)` + `Emboscada (1,2)` + `Ladrón de Reliquias`.
- **Sofía** plays `Avanzar (0,2)` + `Fortificar (4,3)` + `Tributo Secreto`.

**Replay Resolution:**
1. **P1 (Intriga):** Luis's *Soborno* cancels Ana's Fortify on `(2,2)`!
2. **P2 (Defensas):** Sofía fortifies `(4,3)`. Pedro sets Ambush on `(1,2)`.
3. **P3 (Avances):**
   - Ana marches into `(1,2)` → **AMBUSHEADA por Pedro!** Ana bounces back, Pedro steals 1 card from Ana.
   - Luis double-marches `(2,2)` with Strength `2` vs Ana's unfortified Defense `1` → **Luis captures the Center Shrine!**
   - Sofía claims neutral `(0,2)` with Strength `1`.
4. **P4 (Saqueos):** Pedro raids `(2,2)` — now owned by **Luis** (not Fortified!) → Pedro steals 1 Corona from Luis + 1 extra from *Ladrón de Reliquias*, and disrupts `(2,2)`! *(Hilarious friendly-fire betrayal!)*
5. **P5 (Puntos):** `(2,2)` is disrupted (0 Coronas for Luis), Sofía scores `(0,2)` + *Tributo Secreto* (+2 Coronas). Next round begins!

---

## 7. Engine Contract (for M1 Implementation)

Pure TypeScript module (`src/engine/`), zero DOM/network dependencies, shared identically by **frontend preview/validation** and **Supabase Edge Function**:
- `generateMap(seed: number): HexCell[]` — deterministic 23-hex 4-way symmetric generator.
- `validateSubmission(state: GameState, playerId: string, submission: TurnSubmission): ValidationResult`
- `resolveRound(state: GameState, submissions: Record<string, TurnSubmission>): { nextState: GameState; events: RoundEvent[]; summaryEs: string }`
- Every `RoundEvent` carries `{ stepIndex, phase, type, actorId, targetHex?, targetPlayerId?, deltaVp?, narrativeEs }` so the Replay UI is a pure player over `events[]`.
