# Gameplay Specification — *Isla de Conquista* (Catan × Risk, v3)

> **Genre:** Catan resource dice + Risk troop conquest & dice battles on a 19-hex pastel diorama island.  
> **Players:** 4 players (Human + Bot mix or 4-player Pass-and-Play), turn-by-turn.  
> **UI Language:** Spanish (`es`).

---

## 1. Objective & Victory (10 PV)

First player to reach **10 Puntos de Victoria (⭐ PV)** on their turn (or immediately upon gaining the 10th PV) wins!
- **+1 PV** per owned hex on the island.
- **+1 PV extra** per owned **Castillo 🏰** (so a Castle hex is worth `2 PV` total).
- **+2 PV** for **Ejército Más Grande ⚔️** (strictly most total troops on the island, minimum `8` troops).

---

## 2. The 19-Hex Catan Island (`3-4-5-4-3`)

Classic hexagonal island floating in pastel sea:
```text
Row 0 (3):       [0,0]   [0,1]   [0,2]
Row 1 (4):     [1,0]  [1,1]  [1,2]  [1,3]
Row 2 (5):   [2,0] [2,1] [2,2]🏜 [2,3] [2,4]
Row 3 (4):     [3,0]  [3,1]  [3,2]  [3,3]
Row 4 (3):       [4,0]   [4,1]   [4,2]
```
- **Center `(2,2)`:** **Desierto 🏜️** — no number token, starts with **El Ladrón 🥷** on it.
- **18 Resource Hexes** (shuffled deterministically from `seed`):
  - `6` **Bosque** → produces **Madera 🪵** (`wood`)
  - `6` **Campo** → produces **Trigo 🌾** (`wheat`)
  - `6` **Montaña** → produces **Hierro ⛏️** (`ore`)
- **18 Number Tokens:** `[2, 3, 3, 4, 4, 5, 5, 6, 6, 8, 8, 9, 9, 10, 10, 11, 11, 12]` assigned deterministically (ensuring no two `6`/`8` are adjacent if possible, or balanced across quadrants).
- **Starting Positions (4 Players, Fair Balanced Outer Ring):**
  - Seat 0: `(0,0)` & `(3,0)` — 2 hexes, `2` troops each.
  - Seat 1: `(0,2)` & `(1,3)` — 2 hexes, `2` troops each.
  - Seat 2: `(4,2)` & `(3,3)` — 2 hexes, `2` troops each.
  - Seat 3: `(4,0)` & `(1,0)` — 2 hexes, `2` troops each.
  - Every player starts with `wood: 1, wheat: 1, ore: 1` (so you can immediately recruit on Turn 1!).
  - Neutral resource hexes start with `0` owner and `0` troops (easy early expansion!).

---

## 3. Turn Structure (Catan → Risk)

Each player's turn has 2 simple phases:

### Phase 1 — Tirar los Dados (`roll`)
1. Roll **2d6** (`die1`, `die2`, `sum = die1 + die2`).
2. **If `sum !== 7`:** Every owned hex with `number === sum` and NOT occupied by **El Ladrón** produces:
   - `+1` resource (Village) or **`+2` resources** (Castillo 🏰) for its owner.
3. **If `sum === 7` (`robber` sub-phase):**
   - Active player MUST move **El Ladrón 🥷** to any other hex (`targetHex !== robberHex`).
   - If an enemy owns `targetHex` and has ≥1 resource, active player **steals 1 random resource** from them!
   - Then proceed to Phase 2 (`action`).

### Phase 2 — Construir, Reclutar y Atacar (`action`)
Active player can perform any combination of actions in any order before pressing **Terminar Turno**:

1. **Reclutar Tropa (`recruit`)** — Cost: **`1 🌾 Trigo + 1 🪵 Madera`**
   - Adds `+1` troop to any hex you own.
2. **Construir Castillo (`upgrade`)** — Cost: **`2 🪵 Madera + 2 ⛏️ Hierro`**
   - Upgrades any owned non-Castle hex to a **Castillo 🏰**:
     - Produces **×2 resources** when its number rolls.
     - Adds **`+1` to your highest defense die** in Risk battles (capped at `6`).
     - Worth **`+1 PV` extra**.
3. **Cambio Banco 3:1 (`trade`)**
   - Spend `3` of any one resource → receive `1` of any other resource.
4. **Mover / Conquistar Neutral (`move`)**
   - From any owned hex with `troops >= 2` to an adjacent **friendly** OR **neutral** hex.
   - Moves `amount` troops (`1 .. origin.troops - 1`; default moves `1` to friendly or `origin.troops - 1` into neutral, claiming it!).
5. **Atacar Enemigo (`attack` — Risk Dice Battle!)**
   - From any owned hex with `troops >= 2` to an adjacent **enemy** hex.
   - **Volley resolution:**
     - Attacker rolls `min(3, origin.troops - 1)` dice (sorted descending).
     - Defender rolls `min(2, target.troops)` dice (sorted descending). If `target.hasCastle`, add `+1` to defender's highest die (max `6`).
     - Compare pairs (`min(attDice.length, defDice.length)`):
       - `attDie > defDie` → defender loses `1` troop.
       - `defDie >= attDie` (defender wins ties!) → attacker loses `1` troop.
     - If `target.troops` reaches `0` → **¡Conquistado!** Attacker claims `target` (keeps any existing Castle!) and moves `min(origin.troops - 1, Math.max(1, attDice.length))` troops into `target` (leaving ≥1 behind).
   - Also expose `resolveFullBattle` helper (runs volleys until conquered or `origin.troops <= 1`) for the **"⚡ Batalla Rápida"** button!
6. **Terminar Turno (`endTurn`)**
   - Advances to next seat `(currentSeat + 1) % 4` and sets phase back to `'roll'`.

---

## 4. Pure Engine Contract (`src/engine/`)
- `createInitialState(seed, players): GameState`
- `getNeighbors(hexId): HexId[]`
- `getPlayerVP(state, playerId): { total, hexes, castles, biggestArmy }`
- `getBiggestArmyOwner(state): string | null`
- `rollDice(state): { nextState, dice: [number, number], sum: number, produced: ProductionEvent[] }`
- `moveRobber(state, targetHex): { nextState, stolenResource, victimId }`
- `recruitTroop(state, hexId): GameState`
- `upgradeCastle(state, hexId): GameState`
- `bankTrade(state, give, receive): GameState`
- `moveTroops(state, fromHex, toHex, amount): GameState`
- `attackVolley(state, fromHex, toHex): { nextState, battle: BattleVolley }`
- `endTurn(state): GameState`
- `runBotTurn(state): { nextState, log: BotTurnEvent[] }`
