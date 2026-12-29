# Gameplay Specification — *¡Botín y Traición!* (v2)

> Ultra-clean, 10-second-to-learn 4-player async simultaneous-prediction tabletop game.  
> **Core hook:** Predict where your 3 friends will get greedy — steal alone, counter with Guard, blow them up with Bomb, or slip past with Spy.

---

## 1. Match Setup & Victory

- **Players:** 4 seats (`seat 0..3`), each with a pastel kingdom crest & color.
- **Starting State (Round 1):** `3` Monedas (`coins: 3`) each (so Round 1 Bombs and King ambushes immediately have stakes!), `0` Gems (`gems: 0`), all `5` Tokens available (`cooldownToken: null`).
- **Match Length:** **6 Rounds** (or early win if anyone reaches **25 Monedas** at round end).
- **Victory & Tie-Breakers:**
  1. Highest **Monedas (`coins`)**.
  2. Most **Gemas (`gems`)**.
  3. Sudden-death extra round if still tied.

---

## 2. The 4 Tabletop Locations (Visible Loot Every Round)

Each round, deterministic seeded loot spawns on 4 distinct diorama locations on the island mat:
1. **`boveda` — La Bóveda** (*High risk / high reward*): `5–8` Monedas.
2. **`muelle` — El Muelle** (*Gems & steady coins*): `3–5` Monedas + `1` Gema (`+3` Monedas value + tie-breaker).
3. **`taberna` — La Taberna** (*Medium bait*): `4–6` Monedas (chance of bonus `+2` Monedas chest).
4. **`faro` — El Faro** (*Sneaky safe spot*): `2–4` Monedas.

- **Rollover (*¡Botín Acumulado!*):** Whenever a location's loot is NOT claimed (empty spot, clash bounce, or Bomb explosion), **`+2` Monedas** rolls over onto that location next round (shown with a glowing `+2 Acum.` badge!).

---

## 3. Turn Input (2 Taps: 1 Location + 1 Token)

Each round, every player secretly picks:
1. **1 Location** (`boveda | muelle | taberna | faro`).
2. **1 Token** from their 5 wooden tokens (excluding their `cooldownToken` from last round!).

### The 5 Wooden Tokens
| Token | ID | Emoji | 1-Line Rule (ES) |
|---|---|---|---|
| **Ladrón** | `ladron` | 🦊 | Solo se lleva TODO. Dos Ladrones se bloquean. |
| **Guardia** | `guardia` | 🛡️ | Vence a Ladrones y desactiva Bombas (`+2 🪙`). Dos Guardias se bloquean. |
| **Bomba** | `bomba` | 💣 | Explota a Ladrones, Espías y Reyes (`-3 🪙` c/u, tú ganas `+2 🪙` por víctima). |
| **Espía** | `espia` | 🦉 | En líos o ante Guardia, roba la mitad del botín sin pelear. Muere con Bomba. |
| **Rey** | `rey` | 👑 | Solo gana **+2 🪙 extra**. Si alguien más viene, ¡todos le roban `2 🪙`! |

- **1-Round Cooldown:** After each round, the token you just played enters `cooldownToken` for the next round (visible to all 4 players so they can read your remaining options!).

---

## 4. Deterministic Location-by-Location Resolution

Locations resolve in fixed order: **`boveda` → `muelle` → `taberna` → `faro`**.  
Each location emits structured `LocationResolution` data + Spanish `narrativeEs` for the animated tabletop reveal:

1. **0 players here:** Loot unclaimed → `+2 🪙` rollover next round.
2. **1 player alone:**
   - `bomba`: Fizzles (`0 🪙`), loot unclaimed → `+2 🪙` rollover.
   - `rey`: Claims full location `coins` + `gems` (each gem immediately awards `+3 🪙` + `1` gem count) **+ `2 🪙` VIP bonus**.
   - `ladron` / `guardia` / `espia`: Claims full location `coins` + `gems`.
3. **2+ players here (Clash):**
   - **Step A — Bombs & Guards:**
     - If `guardias.length > 0` and `bombas.length > 0`: Guards **defuse** all Bombs! Each Guardia gains `+2 🪙`; all Bombs are eliminated from the location.
     - Else if `bombas.length > 0` and `guardias.length === 0`: **¡BOOM!** Every `ladron`, `espia`, and `rey` here is blasted: each victim loses `min(3, victim.coins)` Monedas, and each `bomba` gains `+2 🪙` per victim. Location loot is unclaimed → `+2 🪙` rollover. Stop resolving this location.
   - **Step B — King Ambush (no explosion):**
     - If any `rey` shares the location with at least 1 other non-`bomba` player: each `rey` loses `min(2, rey.coins)` Monedas and is knocked out of claiming loot; each other non-`bomba` player gains `+2 🪙` per ambushed `rey`.
   - **Step C — Claiming Loot (no explosion):**
     - Let `totalCoins = location.coins + location.rolloverCoins` and `gems = location.gems`.
     - If `espias.length > 0` and (total non-bomba players here ≥ 2):
       - Spies slip in and skim `spyPool = Math.ceil(totalCoins / 2)`, split `Math.floor(spyPool / espias.length)` (min 1) to each Spy. Remaining loot is `remCoins = Math.max(0, totalCoins - spyPool)`.
     - Remaining fighters (`guardias` vs `ladrones`):
       - If `guardias.length === 1`: that Guardia takes `remCoins` + `gems`.
       - Else if `guardias.length >= 2`: Guardias clash and block each other (`remCoins` unclaimed → `+2 🪙` rollover).
       - Else if `ladrones.length === 1`: that Ladrón takes `remCoins` + `gems`.
       - Else if `ladrones.length >= 2`: Ladrones clash and block each other (`remCoins` unclaimed → `+2 🪙` rollover).
       - Else (only Spies were here): if `espias.length === 1` they take all; if `espias.length >= 2` they already split `spyPool` and the rest rolls over.

---

## 5. Pure Engine Contract (`src/engine/`)
- `createInitialState(seed: number, players: PlayerInit[]): GameState`
- `validateSubmission(state: GameState, playerId: string, sub: TurnSubmission): ValidationResult`
- `resolveRound(state: GameState, submissions: Record<string, TurnSubmission>): RoundResult`
- `chooseBotSubmission(state: GameState, playerId: string): TurnSubmission`
