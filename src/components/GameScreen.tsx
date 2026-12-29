import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  Check,
  Crown,
  FastForward,
  HelpCircle,
  Home,
  Lock,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react';
import { LOCATION_ORDER, TOKEN_ORDER } from '../engine/game';
import type {
  GameState,
  LocationId,
  LocationLoot,
  RoundResult,
  TokenId,
  TurnSubmission,
} from '../engine/types';
import {
  getKingdomPalette,
  LOCATION_THEMES,
  TABLETOP_COLORS,
  TOKEN_THEMES,
} from '../theme/tabletop';
import { TokenIcon, WoodCornerRivet, WoodGrainOverlay } from './DioramaArt';
import { hasSeenRules, RulesModal } from './RulesModal';
import { TabletopBoard } from './TabletopBoard';

export interface ActiveRevealData {
  roundNumber: number;
  lootSnapshot: Record<LocationId, LocationLoot>;
  submissions: Record<string, TurnSubmission>;
  roundResult: RoundResult;
}

interface GameScreenProps {
  gameState: GameState;
  activePlayerId: string;
  phase: 'planning' | 'reveal';
  revealData: ActiveRevealData | null;
  onSubmitTurn: (sub: TurnSubmission) => void;
  onAdvanceFromReveal: () => void;
  onNewGame: () => void;
  onOpenMenu: () => void;
}

export const GameScreen: React.FC<GameScreenProps> = ({
  gameState,
  activePlayerId,
  phase,
  revealData,
  onSubmitTurn,
  onAdvanceFromReveal,
  onNewGame,
  onOpenMenu,
}) => {
  const [selectedLocation, setSelectedLocation] = React.useState<LocationId | null>(null);
  const [selectedToken, setSelectedToken] = React.useState<TokenId | null>(null);
  const [revealIndex, setRevealIndex] = React.useState<number>(0);
  const [isPlaying, setIsPlaying] = React.useState<boolean>(true);
  const [copied, setCopied] = React.useState<boolean>(false);
  const [showRules, setShowRules] = React.useState<boolean>(() => !hasSeenRules());

  const activePlayer =
    gameState.players.find((p) => p.id === activePlayerId) ?? gameState.players[0];
  const activePalette = getKingdomPalette(activePlayer.seat);

  // Reset planning selection whenever active player or round changes
  React.useEffect(() => {
    if (phase === 'planning') {
      setSelectedLocation(null);
      setSelectedToken(null);
    }
  }, [phase, activePlayerId, gameState.round]);

  // Reset reveal state when entering reveal
  React.useEffect(() => {
    if (phase === 'reveal' && revealData) {
      setRevealIndex(0);
      setIsPlaying(true);
      setCopied(false);
    }
  }, [phase, revealData]);

  // Auto-advance reveal every 1.9s
  React.useEffect(() => {
    if (phase !== 'reveal' || !revealData || !isPlaying) return;
    if (revealIndex >= LOCATION_ORDER.length - 1) {
      setIsPlaying(false);
      return;
    }
    const timer = window.setTimeout(() => {
      setRevealIndex((i) => Math.min(LOCATION_ORDER.length - 1, i + 1));
    }, 1900);
    return () => window.clearTimeout(timer);
  }, [phase, revealData, isPlaying, revealIndex]);

  const currentRevealLoc = LOCATION_ORDER[revealIndex];
  const currentResolution =
    phase === 'reveal' && revealData
      ? revealData.roundResult.resolutions[revealIndex]
      : null;

  const isRevealFinished =
    phase === 'reveal' && revealIndex >= LOCATION_ORDER.length - 1;
  const isMatchFinishedAfterReveal =
    isRevealFinished && revealData?.roundResult.nextState.status === 'finished';

  // Live scoreboard values (during reveal use vpAfterLocation[currentRevealLoc])
  const getDisplayedScore = (playerId: string): { coins: number; gems: number } => {
    if (phase === 'reveal' && revealData) {
      const snap = revealData.roundResult.vpAfterLocation[currentRevealLoc]?.[playerId];
      if (snap) return snap;
    }
    const p = gameState.players.find((pl) => pl.id === playerId);
    return { coins: p?.coins ?? 0, gems: p?.gems ?? 0 };
  };

  // Dynamic 1-line prompt
  const promptText = React.useMemo(() => {
    if (phase === 'reveal' && revealData) {
      return `Revelando ${revealIndex + 1}/4 · ${LOCATION_THEMES[currentRevealLoc].nameEs}`;
    }
    if (!selectedLocation) return '① Toca un lugar del tablero';
    if (!selectedToken) return '② Elige tu ficha de madera';
    return `③ ¡Listo! ${LOCATION_THEMES[selectedLocation].nameEs} · ${TOKEN_THEMES[selectedToken].nameEs}`;
  }, [phase, revealData, revealIndex, currentRevealLoc, selectedLocation, selectedToken]);

  const handleConfirm = () => {
    if (!selectedLocation || !selectedToken) return;
    if (activePlayer.cooldownToken === selectedToken) return;
    onSubmitTurn({ location: selectedLocation, token: selectedToken });
  };

  const handleCopySummary = async () => {
    if (!revealData) return;
    try {
      await navigator.clipboard.writeText(revealData.roundResult.summaryEs);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  const rankedFinal = React.useMemo(() => {
    if (!revealData) return [];
    return [...revealData.roundResult.nextState.players].sort(
      (a, b) => b.coins - a.coins || b.gems - a.gems || a.seat - b.seat,
    );
  }, [revealData]);

  const winner =
    revealData?.roundResult.nextState.players.find(
      (p) => p.id === revealData.roundResult.nextState.winnerId,
    ) ?? rankedFinal[0];

  const displayedRound = phase === 'reveal' && revealData ? revealData.roundNumber : gameState.round;

  return (
    <div className="mx-auto flex min-h-[100dvh] w-full max-w-[430px] flex-col gap-2 px-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-[max(0.5rem,env(safe-area-inset-top))]">
      {/* Top Bar: Round Pill + Menu */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <span className="inline-flex items-center gap-1 rounded-full border-2 border-[#4A3B4C] bg-[#FFE89E] px-2.5 py-0.5 font-display text-xs font-bold text-[#5A410E] shadow-[0_2px_0_#4A3B4C]">
            {gameState.suddenDeath ? '⚡ Muerte Súbita' : `Ronda ${displayedRound}/${gameState.maxRounds}`}
          </span>
          <span className="rounded-full border border-[#D6C7B2] bg-[#FAF4EA] px-2 py-0.5 text-[10px] font-extrabold text-[#7A6A7E]">
            Meta: {gameState.targetCoins} 🪙
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowRules(true)}
            className="inline-flex items-center gap-1 rounded-full border-2 border-[#4A3B4C] border-b-[3px] border-b-[#9E88C7] bg-[#F1E6FF] px-2.5 py-1 text-[11px] font-extrabold text-[#5B3E8F] active:translate-y-[1px]"
          >
            <HelpCircle className="h-3.5 w-3.5" />
            <span>Reglas</span>
          </button>
          <button
            type="button"
            onClick={onOpenMenu}
            className="inline-flex items-center gap-1 rounded-full border-2 border-[#4A3B4C] border-b-[3px] bg-[#FAF4EA] px-2.5 py-1 text-[11px] font-extrabold text-[#4A3B4C] active:translate-y-[1px]"
          >
            <Home className="h-3.5 w-3.5" />
            <span>Menú</span>
          </button>
        </div>
      </div>

      {/* 4 Pastel Kingdom Scoreboard Pills (with visible cooldownToken!) */}
      <div className="grid grid-cols-4 gap-1.5">
        {gameState.players.map((player) => {
          const palette = getKingdomPalette(player.seat);
          const score = getDisplayedScore(player.id);
          const isTurn = phase === 'planning' && player.id === activePlayer.id;
          const cd = player.cooldownToken;

          return (
            <div
              key={player.id}
              className={`relative flex flex-col rounded-2xl border-2 px-1.5 py-1 transition-all ${
                isTurn
                  ? 'border-[#4A3B4C] ring-2 ring-[#F5C542] shadow-[0_3px_0_#4A3B4C]'
                  : 'border-[#4A3B4C]/75 shadow-[0_2px_0_rgba(74,59,76,0.18)]'
              }`}
              style={{
                backgroundColor: palette.fill,
                borderBottomWidth: '4px',
                borderBottomColor: palette.rim,
              }}
            >
              <div className="flex items-center justify-between gap-0.5">
                <span
                  className="truncate font-display text-[11px] font-bold leading-tight"
                  style={{ color: palette.ink }}
                >
                  {player.name}
                </span>
              </div>

              <div className="mt-0.5 flex items-center justify-between gap-0.5">
                <span className="text-[11px] font-black leading-none text-[#4A3B4C]">
                  {score.coins}
                  <span className="text-[10px]">🪙</span>
                </span>
                {score.gems > 0 && (
                  <span className="text-[10px] font-black leading-none text-[#1E5673]">
                    {score.gems}💎
                  </span>
                )}
              </div>

              {/* Rival cooldown badge */}
              <div className="mt-1 flex items-center gap-0.5 rounded-md bg-white/60 px-1 py-[1px]">
                {cd ? (
                  <>
                    <TokenIcon token={cd} className="h-3 w-3 shrink-0 opacity-75" />
                    <span
                      className="truncate text-[8px] font-extrabold leading-none text-[#6F5E72]"
                      title={`No puede jugar ${TOKEN_THEMES[cd].nameEs} esta ronda`}
                    >
                      Desc.
                    </span>
                  </>
                ) : (
                  <span className="truncate text-[8px] font-bold leading-none text-[#6F5E72]/70">
                    Libre
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* 1-line Dynamic Step Prompt */}
      <div className="flex items-center justify-center gap-1.5 rounded-full border-2 border-[#4A3B4C]/80 bg-[#FFFDF8] px-3 py-1 shadow-[0_2px_0_rgba(74,59,76,0.12)]">
        {phase === 'planning' && (
          <span
            className="h-2.5 w-2.5 shrink-0 rounded-full border border-[#4A3B4C]"
            style={{ backgroundColor: activePalette.fill }}
            aria-hidden="true"
          />
        )}
        <p className="truncate text-xs font-extrabold text-[#4A3B4C]">{promptText}</p>
      </div>

      {/* Center Wooden Tabletop Board */}
      <TabletopBoard
        mode={phase}
        locations={phase === 'reveal' && revealData ? revealData.lootSnapshot : gameState.locations}
        players={gameState.players}
        selectedLocation={selectedLocation}
        selectedToken={selectedToken}
        onSelectLocation={phase === 'planning' ? setSelectedLocation : undefined}
        activeRevealIndex={revealIndex}
        resolutions={revealData?.roundResult.resolutions ?? []}
        submissions={revealData?.submissions ?? {}}
      />

      {/* Bottom Tray: Planning OR Reveal OR Victory Podium */}
      <div className="mt-auto">
        <AnimatePresence mode="wait">
          {phase === 'planning' ? (
            <motion.div
              key="planning-tray"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
              className="space-y-2"
            >
              {/* 5 Chunky 3D Wooden Token Cards */}
              <div className="grid grid-cols-2 gap-1.5">
                {TOKEN_ORDER.map((tokenId, idx) => {
                  const t = TOKEN_THEMES[tokenId];
                  const isCooldown = activePlayer.cooldownToken === tokenId;
                  const isSelected = selectedToken === tokenId && !isCooldown;
                  const isLastFull = idx === TOKEN_ORDER.length - 1;

                  return (
                    <button
                      key={tokenId}
                      type="button"
                      disabled={isCooldown}
                      onClick={() => setSelectedToken(tokenId)}
                      aria-pressed={isSelected}
                      className={`relative flex items-center gap-2 rounded-2xl border-2 px-2 py-2 text-left transition-all focus:outline-none ${
                        isLastFull ? 'col-span-2' : ''
                      } ${
                        isCooldown
                          ? 'cursor-not-allowed opacity-55 grayscale-[35%]'
                          : 'cursor-pointer active:translate-y-[2px]'
                      } ${
                        isSelected
                          ? 'ring-[3px] ring-[#F5C542] shadow-[0_0_0_1.5px_#4A3B4C,0_5px_12px_-3px_rgba(245,197,66,0.55)] -translate-y-0.5'
                          : 'shadow-[0_3px_0_rgba(74,59,76,0.14)]'
                      }`}
                      style={{
                        backgroundColor: isSelected ? t.face : t.faceSoft,
                        borderColor: isSelected ? '#4A3B4C' : t.border,
                        borderBottomWidth: '5px',
                        borderBottomColor: isSelected ? '#C9951B' : t.rim,
                      }}
                    >
                      <span
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-2 border-[#4A3B4C] shadow-xs"
                        style={{ backgroundColor: t.face }}
                      >
                        <TokenIcon token={tokenId} className="h-6 w-6" />
                      </span>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1">
                          <span
                            className="font-display text-[13px] font-bold leading-none"
                            style={{ color: t.ink }}
                          >
                            {t.nameEs}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[10px] font-bold leading-tight text-[#4A3B4C]/85">
                          {t.shortRuleEs}
                        </p>
                      </div>

                      {isCooldown && (
                        <span className="absolute right-1.5 top-1.5 -rotate-6 rounded-md border border-[#4A3B4C] bg-[#D96B78] px-1.5 py-0.5 text-[9px] font-black uppercase leading-none text-white shadow-xs">
                          Descansa
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Confirm CTA */}
              <motion.button
                type="button"
                whileTap={{ scale: selectedLocation && selectedToken ? 0.98 : 1 }}
                disabled={!selectedLocation || !selectedToken}
                onClick={handleConfirm}
                className={`flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-[#4A3B4C] border-b-[5px] px-4 py-3 font-display text-base font-bold transition-all ${
                  selectedLocation && selectedToken
                    ? 'border-b-[#B87D1E] bg-[#FFD86B] text-[#4A3B4C] shadow-[0_6px_14px_-4px_rgba(74,59,76,0.28)] active:translate-y-[2px]'
                    : 'cursor-not-allowed border-b-[#B7AB9C] bg-[#EAE0CE] text-[#8E7F70]'
                }`}
              >
                <Lock className="h-4 w-4" />
                <span>¡Colocar Ficha!</span>
              </motion.button>
            </motion.div>
          ) : isMatchFinishedAfterReveal && revealData ? (
            /* Victory Podium Card */
            <motion.div
              key="victory-podium"
              initial={{ opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{ type: 'spring', stiffness: 320, damping: 24 }}
              className="relative rounded-[22px] border-2 border-[#4A3B4C] border-b-[6px] border-b-[#8F6039] p-2 shadow-[0_12px_24px_-8px_rgba(74,59,76,0.3)]"
              style={{
                background: `linear-gradient(155deg, ${TABLETOP_COLORS.woodLight} 0%, ${TABLETOP_COLORS.woodDark} 100%)`,
              }}
            >
              <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-[20px]">
                <WoodGrainOverlay />
              </div>
              <WoodCornerRivet className="absolute left-1.5 top-1.5 z-10 h-3 w-3" />
              <WoodCornerRivet className="absolute right-1.5 top-1.5 z-10 h-3 w-3" />

              <div
                className="relative z-10 rounded-[16px] border-2 border-dashed border-[#D6C7B2] p-3 text-center"
                style={{ backgroundColor: TABLETOP_COLORS.felt }}
              >
                <div className="inline-flex items-center gap-1 rounded-full border-2 border-[#4A3B4C] bg-[#FFE483] px-3 py-0.5 font-display text-xs font-bold text-[#5A410E]">
                  <Crown className="h-3.5 w-3.5 fill-[#F7B928]" />
                  <span>¡Fin de la Partida!</span>
                </div>

                {winner && (
                  <h2 className="mt-1.5 font-display text-xl font-bold text-[#4A3B4C]">
                    🥇 ¡Gana {winner.name}!
                  </h2>
                )}

                <div className="mt-2 grid grid-cols-2 gap-1.5">
                  {rankedFinal.map((p, i) => {
                    const pal = getKingdomPalette(p.seat);
                    return (
                      <div
                        key={p.id}
                        className="flex items-center justify-between rounded-xl border-2 border-[#4A3B4C]/85 px-2 py-1 text-xs font-extrabold"
                        style={{ backgroundColor: pal.fill, color: pal.ink }}
                      >
                        <span className="truncate">
                          {i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : '4.'} {p.name}
                        </span>
                        <span className="shrink-0 text-[#4A3B4C]">
                          {p.coins}🪙{p.gems ? ` ${p.gems}💎` : ''}
                        </span>
                      </div>
                    );
                  })}
                </div>

                <div className="mt-2.5 flex gap-2">
                  <button
                    type="button"
                    onClick={handleCopySummary}
                    className="flex flex-1 items-center justify-center gap-1 rounded-xl border-2 border-[#4A3B4C] border-b-[4px] border-b-[#5AA67A] bg-[#CCF0DC] px-2.5 py-2 text-xs font-extrabold text-[#2C6B49] active:translate-y-[1px]"
                  >
                    {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{copied ? '¡Copiado!' : 'WhatsApp'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={onNewGame}
                    className="flex flex-[1.4] items-center justify-center gap-1.5 rounded-xl border-2 border-[#4A3B4C] border-b-[4px] border-b-[#B87D1E] bg-[#FFD86B] px-3 py-2 font-display text-sm font-bold text-[#4A3B4C] active:translate-y-[1px]"
                  >
                    <RotateCcw className="h-4 w-4" />
                    <span>🎲 Nueva Partida</span>
                  </button>
                </div>
              </div>
            </motion.div>
          ) : (
            /* Reveal Narration & Playback Controls Tray */
            <motion.div
              key="reveal-tray"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
              className="rounded-[20px] border-2 border-[#4A3B4C] border-b-[5px] border-b-[#B5A591] bg-[#FAF4EA] p-2.5 shadow-[0_6px_14px_-6px_rgba(74,59,76,0.2)]"
            >
              {/* Location Resolution Story */}
              {currentResolution && (
                <div className="min-h-[78px]">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-sm font-bold text-[#4A3B4C]">
                      {currentResolution.headlineEs}
                    </h3>
                    <div className="flex shrink-0 items-center gap-1">
                      {LOCATION_ORDER.map((loc, i) => (
                        <button
                          key={loc}
                          type="button"
                          onClick={() => {
                            setIsPlaying(false);
                            setRevealIndex(i);
                          }}
                          aria-label={`Ver ${LOCATION_THEMES[loc].nameEs}`}
                          className={`h-2.5 rounded-full border border-[#4A3B4C] transition-all ${
                            i === revealIndex
                              ? 'w-5 bg-[#FFD86B]'
                              : i < revealIndex
                                ? 'w-2.5 bg-[#78C79B]'
                                : 'w-2.5 bg-white'
                          }`}
                        />
                      ))}
                    </div>
                  </div>

                  <p className="mt-1 text-[11.5px] font-semibold leading-snug text-[#5D4E61]">
                    {currentResolution.narrativeEs}
                  </p>

                  {currentResolution.entries.length > 0 && (
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {currentResolution.entries.map((entry) => {
                        const pl = gameState.players.find((p) => p.id === entry.playerId);
                        const pal = getKingdomPalette(pl?.seat ?? 0);
                        return (
                          <span
                            key={entry.playerId}
                            className="inline-flex items-center gap-1 rounded-full border border-[#4A3B4C] px-2 py-0.5 text-[10px] font-extrabold leading-none"
                            style={{ backgroundColor: pal.fill, color: pal.ink }}
                          >
                            <span>{pl?.name}:</span>
                            <span>{entry.badgeEs}</span>
                          </span>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* Playback controls */}
              <div className="mt-2 flex items-center justify-between gap-1.5">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={revealIndex === 0}
                    onClick={() => {
                      setIsPlaying(false);
                      setRevealIndex((i) => Math.max(0, i - 1));
                    }}
                    aria-label="Lugar anterior"
                    className="flex h-8 w-8 items-center justify-center rounded-xl border-2 border-[#4A3B4C] border-b-[3px] bg-white text-[#4A3B4C] disabled:opacity-40"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsPlaying((p) => !p)}
                    aria-label={isPlaying ? 'Pausar' : 'Reproducir'}
                    className="flex h-8 items-center gap-1 rounded-xl border-2 border-[#4A3B4C] border-b-[3px] bg-[#FFF1B8] px-2.5 text-[11px] font-extrabold text-[#4A3B4C]"
                  >
                    {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                    <span>{isPlaying ? 'Pausa' : 'Auto'}</span>
                  </button>

                  <button
                    type="button"
                    disabled={isRevealFinished}
                    onClick={() => {
                      setIsPlaying(false);
                      setRevealIndex((i) => Math.min(LOCATION_ORDER.length - 1, i + 1));
                    }}
                    aria-label="Siguiente lugar"
                    className="flex h-8 w-8 items-center justify-center rounded-xl border-2 border-[#4A3B4C] border-b-[3px] bg-white text-[#4A3B4C] disabled:opacity-40"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>

                  {!isRevealFinished && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsPlaying(false);
                        setRevealIndex(LOCATION_ORDER.length - 1);
                      }}
                      aria-label="Saltar al final"
                      className="flex h-8 w-8 items-center justify-center rounded-xl border-2 border-[#4A3B4C] border-b-[3px] bg-[#EFE7FE] text-[#453263]"
                    >
                      <FastForward className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                {isRevealFinished && (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleCopySummary}
                      title="Copiar resumen WhatsApp"
                      className="flex h-9 items-center gap-1 rounded-xl border-2 border-[#4A3B4C] border-b-[3px] border-b-[#5AA67A] bg-[#CCF0DC] px-2.5 text-[11px] font-extrabold text-[#2C6B49] active:translate-y-[1px]"
                    >
                      {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                      <span>{copied ? '¡Copiado!' : '📋 WhatsApp'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={onAdvanceFromReveal}
                      className="flex h-9 items-center gap-1 rounded-xl border-2 border-[#4A3B4C] border-b-[4px] border-b-[#B87D1E] bg-[#FFD86B] px-3 font-display text-xs font-bold text-[#4A3B4C] active:translate-y-[1px]"
                    >
                      <span>Siguiente Ronda →</span>
                    </button>
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <RulesModal open={showRules} onClose={() => setShowRules(false)} />
    </div>
  );
};
