import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import type { GameState, PlayerInit, TurnSubmission } from './engine';
import {
  createInitialState,
  resolveRound,
  validateSubmission,
} from './engine';
import { chooseBotSubmission } from './engine/bot';
import { getKingdom } from './theme/pastel';
import {
  DEFAULT_SEATS,
  LobbyScreen,
  type SeatConfig,
} from './components/LobbyScreen';
import { TurnPlanner } from './components/TurnPlanner';
import { ReplayView, type ReplayData } from './components/ReplayView';
import { OnboardingModal, hasSeenTutorial, markTutorialSeen } from './components/OnboardingModal';

const STORAGE_KEY = 'coronas_y_traiciones_v1';

interface SavedMatch {
  state: GameState;
  seats: SeatConfig[];
}

type Screen = 'lobby' | 'pass' | 'planning' | 'replay';

function randomSeed(): number {
  return Math.floor(Math.random() * 2_000_000_000) + 1;
}

function copySeats(seats: readonly SeatConfig[]): SeatConfig[] {
  return seats.map((s) => ({ ...s }));
}

function loadSaved(): SavedMatch | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedMatch> | null;
    if (!parsed || typeof parsed !== 'object') return null;
    const st = parsed.state;
    if (!st || typeof st !== 'object') return null;
    if (!Array.isArray(st.players) || st.players.length !== 4) return null;
    if (!st.hexes || typeof st.hexes !== 'object') return null;
    if (typeof st.round !== 'number' || typeof st.status !== 'string') return null;
    const rawSeats = Array.isArray(parsed.seats) ? parsed.seats : [];
    const seats: SeatConfig[] = DEFAULT_SEATS.map((fallback, i) => {
      const s = rawSeats[i];
      return {
        name:
          s && typeof s.name === 'string' && s.name.trim()
            ? s.name.slice(0, 14)
            : fallback.name,
        isBot: s && typeof s.isBot === 'boolean' ? s.isBot : fallback.isBot,
      };
    });
    return { state: st, seats };
  } catch {
    return null;
  }
}

function PassCurtain({
  name,
  seat,
  round,
  humanIndex,
  humanTotal,
  onReady,
}: {
  name: string;
  seat: number;
  round: number;
  humanIndex: number;
  humanTotal: number;
  onReady: () => void;
}) {
  const k = getKingdom(seat);
  return (
    <div
      className="relative mx-auto flex min-h-dvh w-full max-w-[430px] flex-col items-center justify-center overflow-hidden px-5 text-center"
      style={{
        paddingTop: 'calc(1rem + env(safe-area-inset-top))',
        paddingBottom: 'calc(1.5rem + env(safe-area-inset-bottom))',
        background: `radial-gradient(100% 60% at 50% 0%, #FFFFFF 0%, ${k.soft} 45%, ${k.fill} 100%)`,
      }}
    >
      <span
        className="rounded-full border-2 bg-white/80 px-3 py-1 text-[12px] font-extrabold"
        style={{ borderColor: k.border, color: k.ink }}
      >
        🔒 Turno secreto · Ronda {round} · {humanIndex + 1}/{humanTotal}
      </span>
      <motion.div
        initial={{ scale: 0.85, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 250, damping: 18 }}
        className="mt-5 flex h-24 w-24 items-center justify-center rounded-full border-4 border-b-[6px] bg-white/75 text-[46px] shadow-[0_14px_30px_rgba(67,57,74,0.14)]"
        style={{ borderColor: k.border }}
        aria-hidden="true"
      >
        {k.crestEmoji}
      </motion.div>
      <p className="mt-4 font-display text-[16px] font-semibold text-[#6F6276]">
        Pasa el móvil a
      </p>
      <h1
        className="mt-0.5 font-display text-[36px] leading-tight font-bold"
        style={{ color: k.ink }}
      >
        {name}
      </h1>
      <p className="mt-1 text-[13px] font-extrabold" style={{ color: k.ink }}>
        {k.nameEs} · {k.crestEs}
      </p>
      <div className="mt-4 max-w-[290px] rounded-2xl border-2 border-white/80 bg-white/75 px-4 py-3 text-[12.5px] font-semibold leading-snug text-[#6F6276] backdrop-blur-sm">
        🤫 Que nadie más mire la pantalla: las órdenes son secretas hasta que todos confirmen.
      </div>
      <button
        type="button"
        onClick={onReady}
        className="mt-6 w-full max-w-[300px] rounded-2xl border-2 border-b-4 px-5 py-4 font-display text-[19px] font-semibold text-white shadow-[0_10px_22px_rgba(67,57,74,0.16)] transition active:translate-y-[2px] active:border-b-2"
        style={{ backgroundColor: k.ink, borderColor: k.ink }}
      >
        Soy {name}, ¡listo! 👋
      </button>
    </div>
  );
}

export default function App() {
  const [saved, setSaved] = useState<SavedMatch | null>(() => loadSaved());
  const [seats, setSeats] = useState<SeatConfig[]>(() =>
    saved ? copySeats(saved.seats) : copySeats(DEFAULT_SEATS),
  );
  const [activeSeats, setActiveSeats] = useState<SeatConfig[]>(() =>
    saved ? copySeats(saved.seats) : copySeats(DEFAULT_SEATS),
  );
  const [mapSeed, setMapSeed] = useState<number>(() => randomSeed());
  const [screen, setScreen] = useState<Screen>('lobby');
  const [game, setGame] = useState<GameState | null>(null);
  const [humanQueue, setHumanQueue] = useState<string[]>([]);
  const [queueIndex, setQueueIndex] = useState(0);
  const [roundSubmissions, setRoundSubmissions] = useState<
    Record<string, TurnSubmission>
  >({});
  const [replayData, setReplayData] = useState<ReplayData | null>(null);
  const [showTutorial, setShowTutorial] = useState(false);

  // Persist the active match (and configured seats) under the v1 key.
  useEffect(() => {
    try {
      if (saved) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
      } else {
        localStorage.removeItem(STORAGE_KEY);
      }
    } catch {
      // Storage may be unavailable (private mode / quota); play continues in memory.
    }
  }, [saved]);

  function finalizeRound(
    state: GameState,
    humanSubs: Record<string, TurnSubmission>,
    seatCfg: readonly SeatConfig[],
  ) {
    const submissions: Record<string, TurnSubmission> = {};
    for (const p of state.players) {
      const cfg = seatCfg[p.seat];
      const isHuman = !!cfg && !cfg.isBot;
      const provided = isHuman ? humanSubs[p.id] : undefined;
      if (provided && validateSubmission(state, p.id, provided).valid) {
        submissions[p.id] = provided;
      } else {
        submissions[p.id] = chooseBotSubmission(state, p.id);
      }
    }

    let result;
    try {
      result = resolveRound(state, submissions);
    } catch {
      // Last-resort safe resolution: every player passes with empty orders.
      const empty: Record<string, TurnSubmission> = {};
      for (const p of state.players) empty[p.id] = { orders: [] };
      result = resolveRound(state, empty);
    }

    setReplayData({
      before: state,
      nextState: result.nextState,
      events: result.events,
      summaryEs: result.summaryEs,
    });
    setGame(result.nextState);
    setRoundSubmissions({});
    setHumanQueue([]);
    setQueueIndex(0);
    setSaved({ state: result.nextState, seats: copySeats(seatCfg) });
    setScreen('replay');
  }

  function beginRound(state: GameState, seatCfg: readonly SeatConfig[]) {
    const queue = state.players
      .filter((p) => {
        const cfg = seatCfg[p.seat];
        return !cfg || !cfg.isBot;
      })
      .map((p) => p.id);
    setHumanQueue(queue);
    setQueueIndex(0);
    setRoundSubmissions({});
    if (queue.length === 0) {
      finalizeRound(state, {}, seatCfg);
      return;
    }
    setScreen(queue.length > 1 ? 'pass' : 'planning');
  }

  function startNewGame() {
    const chosenSeats = seats.map((s, i) => ({
      name: s.name.trim() || DEFAULT_SEATS[i].name,
      isBot: s.isBot,
    }));
    const inits: PlayerInit[] = chosenSeats.map((s, i) => ({
      id: `p${i}`,
      name: s.name,
      seat: i,
    }));
    const state = createInitialState(mapSeed, inits);
    const cfg = copySeats(chosenSeats);
    setSeats(cfg);
    setActiveSeats(cfg);
    setGame(state);
    setReplayData(null);
    setSaved({ state, seats: copySeats(cfg) });
    beginRound(state, cfg);
    // First-ever match: pop the 30-second visual tutorial once.
    if (!hasSeenTutorial()) setShowTutorial(true);
  }

  function continueGame() {
    if (!saved || saved.state.status !== 'active') return;
    const cfg = copySeats(saved.seats);
    setActiveSeats(cfg);
    setSeats(cfg);
    setGame(saved.state);
    setReplayData(null);
    beginRound(saved.state, cfg);
  }

  function exitToLobby() {
    if (game && game.status === 'active') {
      setSaved({ state: game, seats: copySeats(activeSeats) });
    }
    setReplayData(null);
    setGame(null);
    setHumanQueue([]);
    setQueueIndex(0);
    setScreen('lobby');
  }

  function handleHumanSubmit(submission: TurnSubmission) {
    if (!game) return;
    const currentId = humanQueue[queueIndex];
    if (!currentId) return;
    const nextSubs = { ...roundSubmissions, [currentId]: submission };
    setRoundSubmissions(nextSubs);
    if (queueIndex + 1 < humanQueue.length) {
      setQueueIndex(queueIndex + 1);
      setScreen('pass');
      return;
    }
    finalizeRound(game, nextSubs, activeSeats);
  }

  function handleNextRound() {
    if (!replayData) return;
    const next = replayData.nextState;
    if (next.status !== 'active') return;
    setReplayData(null);
    setGame(next);
    beginRound(next, activeSeats);
  }

  function handleNewGameFromVictory() {
    setSaved(null);
    setReplayData(null);
    setGame(null);
    setHumanQueue([]);
    setQueueIndex(0);
    setMapSeed(randomSeed());
    setScreen('lobby');
  }

  const currentHumanId = humanQueue[queueIndex];
  const currentPlayer =
    game && currentHumanId
      ? game.players.find((p) => p.id === currentHumanId)
      : undefined;

  if (screen === 'replay' && replayData) {
    return (
      <ReplayView
        key={`${replayData.before.round}-${replayData.before.rngState}`}
        data={replayData}
        onNextRound={handleNextRound}
        onNewGame={handleNewGameFromVictory}
      />
    );
  }

  if (screen === 'pass' && game && currentPlayer && humanQueue.length > 1) {
    return (
      <PassCurtain
        name={currentPlayer.name}
        seat={currentPlayer.seat}
        round={game.round}
        humanIndex={queueIndex}
        humanTotal={humanQueue.length}
        onReady={() => setScreen('planning')}
      />
    );
  }

  if (screen === 'planning' && game && currentPlayer) {
    return (
      <>
        <TurnPlanner
          key={`${game.seed}-${game.round}-${currentPlayer.id}`}
          state={game}
          playerId={currentPlayer.id}
          onSubmit={handleHumanSubmit}
          onExitToLobby={exitToLobby}
        />
        {showTutorial && (
          <OnboardingModal
            onClose={() => {
              markTutorialSeen();
              setShowTutorial(false);
            }}
          />
        )}
      </>
    );
  }

  const savedActive = saved && saved.state.status === 'active' ? saved : null;
  const savedSummary = savedActive
    ? `Ronda ${savedActive.state.round} · ${savedActive.state.players
        .map((p) => p.name)
        .join(', ')}`
    : null;

  return (
    <LobbyScreen
      seats={seats}
      mapSeed={mapSeed}
      savedSummary={savedSummary}
      onChangeSeats={setSeats}
      onNewMap={() => setMapSeed(randomSeed())}
      onStart={startNewGame}
      onContinue={savedActive ? continueGame : undefined}
    />
  );
}
