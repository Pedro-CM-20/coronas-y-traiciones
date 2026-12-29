import { useCallback, useEffect, useMemo, useState } from 'react';
import { createInitialState } from './engine/game';
import type { GameState } from './engine/types';
import { getKingdomPalette, RULES_SEEN_KEY, STORAGE_KEY } from './theme/island';
import { GameScreen } from './components/GameScreen';
import { LobbyScreen, type PlayerSlotConfig } from './components/LobbyScreen';
import { RulesModal } from './components/RulesModal';

interface SavedMatch {
  state: GameState;
  slots: PlayerSlotConfig[];
}

const DEFAULT_SLOTS: PlayerSlotConfig[] = [
  { id: 'p0', name: 'Pedro', seat: 0, isBot: false },
  { id: 'p1', name: 'Ana', seat: 1, isBot: true },
  { id: 'p2', name: 'Luis', seat: 2, isBot: true },
  { id: 'p3', name: 'Sofía', seat: 3, isBot: true },
];

function loadSavedMatch(): SavedMatch | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedMatch>;
    if (
      !parsed ||
      !parsed.state ||
      !Array.isArray(parsed.state.players) ||
      parsed.state.players.length !== 4 ||
      !parsed.state.hexes ||
      !Array.isArray(parsed.slots) ||
      parsed.slots.length !== 4
    ) {
      return null;
    }
    return parsed as SavedMatch;
  } catch {
    return null;
  }
}

export default function App() {
  const [savedMatch, setSavedMatch] = useState<SavedMatch | null>(() => loadSavedMatch());
  const [slots, setSlots] = useState<PlayerSlotConfig[]>(() =>
    savedMatch ? savedMatch.slots : DEFAULT_SLOTS,
  );
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [curtainDismissedKey, setCurtainDismissedKey] = useState<string>('');

  const humanCount = useMemo(() => slots.filter((s) => !s.isBot).length, [slots]);

  // Persist active game to localStorage
  useEffect(() => {
    if (!gameState) return;
    const payload: SavedMatch = { state: gameState, slots };
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
      setSavedMatch(payload);
    } catch {
      // Ignore storage quota errors
    }
  }, [gameState, slots]);

  const handleUpdateSlot = useCallback(
    (seat: number, patch: Partial<Pick<PlayerSlotConfig, 'name' | 'isBot'>>) => {
      setSlots((prev) => prev.map((s) => (s.seat === seat ? { ...s, ...patch } : s)));
    },
    [],
  );

  const maybeAutoOpenRules = useCallback(() => {
    try {
      if (!window.localStorage.getItem(RULES_SEEN_KEY)) {
        window.localStorage.setItem(RULES_SEEN_KEY, '1');
        setRulesOpen(true);
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  const handleStartNew = useCallback(() => {
    const cleanSlots = slots.map((s, idx) => ({
      ...s,
      name: s.name.trim() || DEFAULT_SLOTS[idx].name,
    }));
    setSlots(cleanSlots);
    const seed = Math.floor(Math.random() * 2_000_000_000) + 1;
    const initial = createInitialState(
      seed,
      cleanSlots.map((s) => ({ id: s.id, name: s.name, seat: s.seat })),
    );
    setGameState(initial);
    setCurtainDismissedKey(`${initial.turnNumber}-${initial.currentSeat}`);
    maybeAutoOpenRules();
  }, [slots, maybeAutoOpenRules]);

  const handleContinue = useCallback(() => {
    const loaded = savedMatch ?? loadSavedMatch();
    if (!loaded) return;
    setSlots(loaded.slots);
    setGameState(loaded.state);
    setCurtainDismissedKey(`${loaded.state.turnNumber}-${loaded.state.currentSeat}`);
    maybeAutoOpenRules();
  }, [savedMatch, maybeAutoOpenRules]);

  const handleStateChange = useCallback((next: GameState) => {
    setGameState(next);
  }, []);

  const turnKey = gameState ? `${gameState.turnNumber}-${gameState.currentSeat}` : '';
  const activePlayer = gameState
    ? gameState.players.find((p) => p.seat === gameState.currentSeat) ?? gameState.players[0]
    : null;
  const activeSlot = gameState
    ? slots.find((s) => s.seat === gameState.currentSeat) ?? null
    : null;

  const showPrivacyCurtain =
    !!gameState &&
    gameState.status === 'active' &&
    humanCount > 1 &&
    !!activeSlot &&
    !activeSlot.isBot &&
    curtainDismissedKey !== turnKey;

  return (
    <div className="min-h-dvh w-full overflow-x-hidden bg-[#FDF8F2]">
      {!gameState ? (
        <LobbyScreen
          slots={slots}
          hasSavedGame={!!savedMatch && savedMatch.state.status === 'active'}
          onUpdateSlot={handleUpdateSlot}
          onStartNew={handleStartNew}
          onContinue={handleContinue}
          onOpenRules={() => setRulesOpen(true)}
        />
      ) : (
        <GameScreen
          state={gameState}
          slots={slots}
          onStateChange={handleStateChange}
          onOpenRules={() => setRulesOpen(true)}
          onBackToMenu={() => setGameState(null)}
          onNewGame={handleStartNew}
        />
      )}

      {/* Optional Pass-and-Play privacy curtain (>1 human) */}
      {showPrivacyCurtain && activePlayer && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#4A3B4C]/92 p-6 text-center backdrop-blur-sm">
          <div
            className="w-full max-w-[340px] rounded-[28px] border-[3px] border-[#4A3B4C] p-5 shadow-[0_8px_0_rgba(0,0,0,0.3)]"
            style={{ backgroundColor: getKingdomPalette(activePlayer.seat).badgeBg }}
          >
            <div className="text-4xl">🤫</div>
            <p className="mt-2 text-xs font-extrabold uppercase tracking-wider text-[#6E5B70]">
              Pasa el móvil a
            </p>
            <h2
              className="font-display mt-1 text-2xl font-bold"
              style={{ color: getKingdomPalette(activePlayer.seat).ink }}
            >
              {activePlayer.name}
            </h2>
            <button
              type="button"
              onClick={() => setCurtainDismissedKey(turnKey)}
              className="font-display mt-5 w-full rounded-2xl border-2 border-[#256343] border-b-[5px] bg-[#6AD199] py-3 text-base font-bold text-[#1A4730] active:translate-y-0.5 active:border-b-[2px]"
            >
              Soy {activePlayer.name}, ¡ver mi turno!
            </button>
          </div>
        </div>
      )}

      <RulesModal open={rulesOpen} onClose={() => setRulesOpen(false)} />
    </div>
  );
}
