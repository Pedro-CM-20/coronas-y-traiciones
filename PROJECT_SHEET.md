# Project Sheet — Online Tabletop Game (4 Friends)

> **Working Title:** *Coronas y Traiciones* (placeholder)  
> **Format:** Mobile-first browser PWA (iOS Safari + Android + Desktop)  
> **Players:** 4 players, competitive free-for-all  
> **Pacing:** Async simultaneous blind turns (1–2 min/turn, ~15–25 min total active time across a match)  
> **UI Language:** Spanish (`es`)

---

## 1. Core Concept

A fast, high-chaos, stylized medieval-fantasy territory & sabotage board game built specifically for 4 friends playing asynchronously from their phones.

Instead of waiting sequentially on one friend for hours, **all 4 players secretly submit their orders for the round**. The moment the 4th player locks in, the server resolves everything simultaneously and plays a **10–15 second animated replay** showing clashes, ambushes, stolen relics, and betrayals.

---

## 2. Game Design & Rules (v1)

### 2.1 Win Condition (Race)
A match ends at the end of any round when at least one player meets either condition:
- **12 Victory Points (*Coronas*)**, **OR**
- Controls **3 Relics (*Reliquias*)** simultaneously at round end.

*Tie-breaker:* Most Relics held → Most hexes controlled → Sudden-death extra round.  
*No player elimination:* Home Castles can be raided for points, never permanently destroyed, so nobody sits out a multi-day match.

### 2.2 The Board (Compact Mobile Hex Grid)
- **25-hex symmetric map** designed to fit cleanly in **portrait phone view** without tiny touch targets.
- **4 Corner Castles (*Castillos*)**: One per player (starting territory, permanent respawn/anchor).
- **5 Relic Shrines (*Santuarios de Reliquia*)**: 1 central Crown Shrine + 4 mid-ring Shrines.
- **Terrain / Special Hexes**:
  - **Castillo (Home):** +1 innate defense; cannot be permanently lost.
  - **Santuario de Reliquia:** Worth **+1 Corona/round** while held; counts toward the 3-Relic instant win.
  - **Torre de Vigía (Watchtower):** +1 defense to the owner.
  - **Mina de Oro (Gold Mine):** Draw +1 extra Scheming Card choice next round.
  - **Llanura (Plains):** Standard neutral/claimable hex.

### 2.3 Turn Structure (1–2 min per round)
Each round, every player secretly submits:
1. **2 Board Orders** (tap hexes on the map):
   - **Avanzar (*March*):** Claim or attack an adjacent hex (Strength 1; commit both orders to the same hex for Strength 2).
   - **Fortificar (*Fortify*):** Grant +2 defense to an owned hex this round.
   - **Saquear (*Raid*):** Strike an adjacent enemy hex without moving in. If unfortified, steal **1 Corona** (or disable a Relic's scoring this round).
   - **Emboscada (*Ambush*):** Set a trap on an owned or adjacent neutral hex. If an enemy marches into it, their move fails and you steal 1 Scheming Card (or +1 Corona).
2. **1 Optional Scheming Card (*Carta de Intriga*)** from a hand of 3 cards.

### 2.4 Simultaneous Resolution Order
Deterministic 5-phase pipeline (runs server-side, generates the replay timeline):
1. **Fase 1 — Cartas de Intriga:** Sabotage, swaps, fog, and modifiers trigger.
2. **Fase 2 — Fortificaciones y Emboscadas:** Defenses and traps arm.
3. **Fase 3 — Avances y Choques:** All marches resolve at once. Higher strength wins; equal strength bounces back (hex stays contested).
4. **Fase 4 — Saqueos:** Unblocked raids steal Coronas / disrupt Relics.
5. **Fase 5 — Puntuación y Victoria:**
   - +1 Corona per Relic Shrine controlled.
   - +1 Corona if you control the most hexes this round (no tie).
   - Check win condition (12 Coronas or 3 Relics). Refill hands to 3 cards.

### 2.5 Starter Scheming Cards (*Cartas de Intriga*, sample pool)
| Card (ES) | Effect |
|---|---|
| **Soborno** | Cancel 1 Fortify order on a target adjacent hex. |
| **Falsa Alarma** | Force a chosen opponent's Raid to miss. |
| **Niebla de Guerra** | Your marches ignore Watchtower defense this round. |
| **Ladrón de Reliquias** | If you raid a Relic Shrine, steal +1 extra Corona. |
| **Muralla Express** | Free Fortify on your Castle or 1 Relic Shrine. |
| **Traición** | Pick 1 rival: if they march into any Relic Shrine, you gain +1 Corona. |
| **Cambio de Plan** | Swap one of your hexes' strength (+1) at the cost of -1 defense elsewhere. |
| **Pacto Roto** | Target rival cannot score the "most hexes" bonus this round. |

*(Pool of ~12–15 balanced cards in v1, easy to tweak in a JSON/TS registry.)*

---

## 3. Key Features (v1 Scope)

1. **Animated Step-by-Step Round Replay**
   - Server saves an ordered `round_events[]` array for every resolved round.
   - When a player opens a newly resolved round, the board animates Phase 1 → 5 (card popups, clash sparks, stolen Crown icons, Spanish play-by-play feed).
   - Includes Replay / Skip controls and ability to rewatch previous rounds.
2. **All-Time Friend Group Leaderboard & Match History**
   - Persistent profiles tracking wins, total matches, win rate, Coronas earned, Relics captured, and successful Ambushes/Raids.
   - Past match archive with final board state and winner badge.
3. **iPhone-Friendly Async Notifications**
   - **Primary (Zero-friction):** 1-tap **"Copiar resumen para WhatsApp"** button after a round resolves + optional **Discord / Telegram webhook** per match ("¡Ronda 4 resuelta! [link]").
   - **Secondary (Native feel):** **PWA Web Push** (Service Worker + VAPID). Works on Android Chrome and **iPhone iOS 16.4+** once added to Home Screen (with a clear Spanish install guide banner for iOS Safari).
4. **Stylized 2D Tabletop Visuals**
   - Clean custom SVG hex board with parchment/medieval tabletop palette, distinct kingdom colors & crests, crisp icons, and smooth 60fps animations.

---

## 4. Architecture & Tech Stack

### 4.1 Why Cloud Free-Tier Beats an Old 24/7 Phone
- **HTTPS out of the box** — strictly required for iPhone PWA installation, Web Push, and Google/Magic Link auth.
- **Zero networking ops** — no router port forwarding, dynamic DNS, CGNAT issues, Wi-Fi drops, or swollen phone batteries.
- **$0/month** — 4 friends use <0.1% of free-tier quotas.

### 4.2 Stack
- **Frontend:** React + TypeScript + Vite + Tailwind CSS + Framer Motion + `vite-plugin-pwa`
- **Hosting (Frontend):** **Vercel** (auto-deploy from Git, instant HTTPS)
- **Backend / DB / Auth / Realtime:** **Supabase**
  - **Auth:** Google Login + Magic Link (persistent profiles across matches).
  - **Database:** PostgreSQL with **Row Level Security (RLS)**.
  - **Server-Authoritative Engine:** Supabase Edge Function resolves turns using the service role key so **no player can inspect rivals' secret orders** before resolution.
  - **Realtime:** Live UI update if multiple friends happen to be online together.
  - **Free-tier keep-alive:** Lightweight GitHub Actions cron every 5 days so Supabase never auto-pauses from inactivity.

### 4.3 Core Data Model (PostgreSQL)
- `profiles` (`id`, `display_name`, `avatar_color`, `crest`, `created_at`)
- `matches` (`id`, `code`, `status`, `current_round`, `board_state_json`, `winner_id`, `webhook_url`, `created_at`, `finished_at`)
- `match_players` (`match_id`, `user_id`, `seat_index`, `color`, `vp`, `hand_json`, `is_ready`)
- `rounds` (`id`, `match_id`, `round_number`, `status`, `resolved_at`, `summary_text`)
- `orders` (`id`, `round_id`, `user_id`, `orders_json`, `card_id`, `submitted_at`) — **RLS: readable only by `auth.uid() = user_id` while round is open; readable by all match players once resolved.**
- `round_events` (`id`, `round_id`, `step_index`, `phase`, `event_type`, `payload_json`, `narrative_es`) — drives the animated replay.
- `push_subscriptions` (`id`, `user_id`, `endpoint`, `keys_json`, `device_label`)
- `leaderboard_view` — SQL view aggregating wins, matches played, avg Coronas, raids, and ambushes per `profile`.

---

## 5. Build Roadmap (Milestones)

1. **M1 — Pure Game Engine (`packages/engine` or `src/engine`)**
   - Hex math, symmetric 25-hex map generator, deterministic 5-phase resolver, Scheming Card registry, and replay event generator.
   - 100% unit-tested with Vitest before touching UI or backend.
2. **M2 — App Shell, Auth & Lobby**
   - Vite + React + Tailwind + PWA setup, Supabase Auth (Google + Magic Link), create/join 4-player match lobby, persistent profiles.
3. **M3 — Mobile Hex Board & Order Submission**
   - Portrait-first interactive SVG hex map, tap-to-order flow, Scheming Card selector, lock-in confirmation, RLS-protected submission.
4. **M4 — Server Resolution & Animated Replay**
   - Supabase Edge Function running the shared TypeScript engine when 4/4 orders arrive; animated step-by-step replay player + Spanish narrative feed.
5. **M5 — Leaderboard, History & Notifications**
   - All-time friend leaderboard, match history viewer, 1-tap WhatsApp share summary, optional Discord/Telegram webhook, and iOS/Android PWA Web Push.
6. **M6 — Playtest & Balance Pass**
   - Play 1–2 real matches with the 4 friends, tune VP target / card power / mobile ergonomics.

---

## 6. Open Decisions Before Coding
- **Game title:** Keep *Coronas y Traiciones* or pick another name?
- **Notification channel:** WhatsApp copy-summary + PWA Push only, or also wire a Discord/Telegram webhook?
- **Supabase account:** Do you already have a Supabase + Vercel account ready, or should we start with M1 (pure local Game Engine + interactive local prototype) first?
