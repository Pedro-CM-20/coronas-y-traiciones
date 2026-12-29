import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { EyeOff } from 'lucide-react';
import { chooseBotSubmission, createInitialState, resolveRound } from './engine/game';
import type { GameState, LocationId, LocationLoot, TurnSubmission } from './engine/types';
import { getKingdomPalette, TABLETOP_COLORS } from './theme/tabletop';
import { WoodCornerRivet, WoodGrainOverlay } from './components/DioramaArt';
import { LobbyScreen, type PlayerSetup } from './components/LobbyScreen';
import { GameScreen, type ActiveRevealData } from './components/GameScreen';

const STORAGE_KEY = 'botin_y_traicion_v2';

const DEFAULT_PLAYERS: PlayerSetup[] = [
  { id: 'p0', name: 'Pedro', isBot: false, seat: 0 },
  { id: 'p1', name: 'Ana', isBot: true, seat: 1 },
  { id: 'p2', name: 'Luis', isBot: true, seat: 2 },
  { id: 'p3', name: 'Sofía', isBot: true, seat: 3 },
];

interface PersistedSession {
  playerSetup: PlayerSetup[];
  gameState: GameState;
}

function loadSession(): PersistedSession | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PersistedSession;
    if (!parsed?.gameState || !Array.isArray(parsed.playerSetup)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function saveSession(session: PersistedSession | null) {
  try {
    if (!session) {
      window.localStorage.removeItem(STORAGE_KEY);
    } else {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    }
  } catch {
    // Ignore storage quota errors
  }
}

function cloneLocations(locations: Record<LocationId, LocationLoot>): Record<LocationId, LocationLoot> {
  return {
    boveda: { ...locations.boveda },
    muelle: { ...locations.muelle },
    taberna: { ...locations.taberna },
    faro: { ...locations.faro },
  };
}

export function App() {
  const initialSaved = React.useMemo(() => loadSession(), []);

  const [screen, setScreen] = React.useState<'lobby' | 'game'>('lobby');
  const [playerSetup, setPlayerSetup] = React.useState<PlayerSetup[]>(
    initialSaved?.playerSetup ?? DEFAULT_PLAYERS,
  );
  const [gameState, setGameState] = React.useState<GameState | null>(
    initialSaved?.gameState ?? null,
  );

  // Turn orchestration
  const [phase, setPhase] = React.useState<'planning' | 'reveal'>('planning');
  const [humanQueueIndex, setHumanQueueIndex] = React.useState<number>(0);
  const [pendingSubmissions, setPendingSubmissions] = React.useState<Record<string, TurnSubmission>>({});
  const [showPrivacyCurtain, setShowPrivacyCurtain] = React.useState<boolean>(false);
  const [revealData, setRevealData] = React.useState<ActiveRevealData | null>(null);

  const humanPlayers = React.useMemo(
    () => playerSetup.filter((p) => !p.isBot),
    [playerSetup],
  );
  const activeHuman = humanPlayers[humanQueueIndex] ?? humanPlayers[0] ?? playerSetup[0];
  const needsPassAndPlay = humanPlayers.length > 1;

  // Persist active game state
  React.useEffect(() => {
    if (gameState && gameState.status === 'active') {
      saveSession({ playerSetup, gameState });
    }
  }, [gameState, playerSetup]);

  const startNewGame = (setup: PlayerSetup[]) => {
    const seed = (Date.now() ^ Math.floor(Math.random() * 0xffffffff)) | 0;
    const initial = createInitialState(
      seed,
      setup.map((p) => ({ id: p.id, name: p.name, seat: p.seat })),
    );
    setPlayerSetup(setup);
    setGameState(initial);
    setPhase('planning');
    setHumanQueueIndex(0);
    setPendingSubmissions({});
    setRevealData(null);
    setShowPrivacyCurtain(setup.filter((p) => !p.isBot).length > 1);
    setScreen('game');
  };

  const continueGame = () => {
    if (!gameState) return;
    if (gameState.status === 'finished') {
      startNewGame(playerSetup);
      return;
    }
    setPhase('planning');
    setHumanQueueIndex(0);
    setPendingSubmissions({});
    setRevealData(null);
    setShowPrivacyCurtain(needsPassAndPlay);
    setScreen('game');
  };

  const handleSubmitTurn = (sub: TurnSubmission) => {
    if (!gameState || !activeHuman) return;

    const updatedSubs: Record<string, TurnSubmission> = {
      ...pendingSubmissions,
      [activeHuman.id]: sub,
    };

    // More human players still need to submit?
    if (humanQueueIndex + 1 < humanPlayers.length) {
      setPendingSubmissions(updatedSubs);
      setHumanQueueIndex((idx) => idx + 1);
      setShowPrivacyCurtain(true);
      return;
    }

    // All humans done -> auto-generate bot submissions
    for (const p of playerSetup) {
      if (p.isBot) {
        updatedSubs[p.id] = chooseBotSubmission(gameState, p.id);
      }
    }

    const lootSnapshot = cloneLocations(gameState.locations);
    const roundNumber = gameState.round;
    const roundResult = resolveRound(gameState, updatedSubs);

    setPendingSubmissions({});
    setRevealData({
      roundNumber,
      lootSnapshot,
      submissions: updatedSubs,
      roundResult,
    });
    setPhase('reveal');
  };

  const handleAdvanceFromReveal = () => {
    if (!revealData) return;
    const nextState = revealData.roundResult.nextState;
    setGameState(nextState);
    if (nextState.status === 'finished') {
      saveSession(null);
      return;
    }
    setRevealData(null);
    setHumanQueueIndex(0);
    setPhase('planning');
    setShowPrivacyCurtain(needsPassAndPlay);
  };

  const handleNewGameFromMatch = () => {
    saveSession(null);
    setGameState(null);
    setRevealData(null);
    setPhase('planning');
    setScreen('lobby');
  };

  if (screen === 'lobby' || !gameState) {
    return (
      <LobbyScreen
        initialPlayers={playerSetup}
        hasSavedGame={Boolean(gameState && gameState.status === 'active')}
        onStartNewGame={startNewGame}
        onContinueGame={continueGame}
      />
    );
  }

  return (
    <div className="relative min-h-[100dvh] bg-[#FDF8F2]">
      <GameScreen
        gameState={gameState}
        activePlayerId={activeHuman.id}
        phase={phase}
        revealData={revealData}
        onSubmitTurn={handleSubmitTurn}
        onAdvanceFromReveal={handleAdvanceFromReveal}
        onNewGame={handleNewGameFromMatch}
        onOpenMenu={() => setScreen('lobby')}
      />

      {/* Optional Pass-and-Play Privacy Curtain when >1 Human */}
      <AnimatePresence>
        {phase === 'planning' && needsPassAndPlay && showPrivacyCurtain && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#4A3B4C]/55 p-4 backdrop-blur-sm"
          >
            <motion.div
              initial={{ scale: 0.92, y: 12 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="relative w-full max-w-[360px] rounded-[26px] border-2 border-[#4A3B4C] border-b-[7px] border-b-[#8F6039] p-2.5 shadow-2xl"
              style={{
                background: `linear-gradient(155deg, ${TABLETOP_COLORS.woodLight} 0%, ${TABLETOP_COLORS.woodDark} 100%)`,
              }}
            >
              <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-[24px]">
                <WoodGrainOverlay />
              </div>
              <WoodCornerRivet className="absolute left-1.5 top-1.5 z-10" />
              <WoodCornerRivet className="absolute right-1.5 top-1.5 z-10" />
              <WoodCornerRivet className="absolute bottom-1.5 left-1.5 z-10" />
              <WoodCornerRivet className="absolute bottom-1.5 right-1.5 z-10" />

              <div
                className="relative z-10 flex flex-col items-center rounded-[18px] border-2 border-dashed border-[#D6C7B2] px-5 py-7 text-center"
                style={{ backgroundColor: TABLETOP_COLORS.felt }}
              >
                <div
                  className="flex h-16 w-16 items-center justify-center rounded-2xl border-2 border-[#4A3B4C] shadow-[0_4px_0_rgba(74,59,76,0.2)]"
                  style={{ backgroundColor: getKingdomPalette(activeHuman.seat).fill }}
                >
                  <EyeOff
                    className="h-8 w-8"
                    style={{ color: getKingdomPalette(activeHuman.seat).ink }}
                  />
                </div>

                <p className="mt-4 text-xs font-extrabold uppercase tracking-wider text-[#8C7A6B]">
                  Turno secreto · Ronda {gameState.round}
                </p>
                <h2 className="mt-1 font-display text-2xl font-bold text-[#4A3B4C]">
                  Pasa el móvil a {activeHuman.name}
                </h2>
                <p className="mt-1 text-xs font-semibold text-[#6F5E72]">
                  Que nadie mire antes de elegir su ficha 😉
                </p>

                <button
                  type="button"
                  onClick={() => setShowPrivacyCurtain(false)}
                  className="mt-5 w-full rounded-2xl border-2 border-[#4A3B4C] border-b-[5px] border-b-[#B87D1E] bg-[#FFD86B] px-5 py-3 font-display text-base font-bold text-[#4A3B4C] active:translate-y-[2px]"
                >
                  Soy {activeHuman.name}, ¡listo!
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default App;
