import React from 'react';
import { motion } from 'framer-motion';
import { BookOpen, Bot, Play, Sparkles, User } from 'lucide-react';
import { TOKEN_ORDER } from '../engine/game';
import {
  getKingdomPalette,
  TABLETOP_COLORS,
  TOKEN_THEMES,
} from '../theme/tabletop';
import { TokenIcon, WoodCornerRivet, WoodGrainOverlay } from './DioramaArt';
import { RulesModal } from './RulesModal';

export interface PlayerSetup {
  id: string;
  name: string;
  isBot: boolean;
  seat: number;
}

interface LobbyScreenProps {
  initialPlayers: PlayerSetup[];
  hasSavedGame: boolean;
  onStartNewGame: (players: PlayerSetup[]) => void;
  onContinueGame: () => void;
}

export const LobbyScreen: React.FC<LobbyScreenProps> = ({
  initialPlayers,
  hasSavedGame,
  onStartNewGame,
  onContinueGame,
}) => {
  const [players, setPlayers] = React.useState<PlayerSetup[]>(initialPlayers);
  const [showRules, setShowRules] = React.useState<boolean>(false);

  const humanCount = players.filter((p) => !p.isBot).length;
  const canStart = humanCount >= 1;

  const updateName = (seat: number, name: string) => {
    setPlayers((prev) =>
      prev.map((p) => (p.seat === seat ? { ...p, name: name.slice(0, 14) } : p)),
    );
  };

  const toggleBot = (seat: number) => {
    setPlayers((prev) => {
      const target = prev.find((p) => p.seat === seat);
      if (!target) return prev;
      // Keep at least 1 human player
      if (!target.isBot && prev.filter((p) => !p.isBot).length <= 1) return prev;
      return prev.map((p) => (p.seat === seat ? { ...p, isBot: !p.isBot } : p));
    });
  };

  const handleStart = () => {
    const cleaned = players.map((p, i) => ({
      ...p,
      name: p.name.trim() || `Jugador ${i + 1}`,
    }));
    onStartNewGame(cleaned);
  };

  return (
    <div className="mx-auto flex min-h-[100dvh] w-full max-w-[430px] flex-col justify-between px-3.5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-[max(1rem,env(safe-area-inset-top))]">
      {/* Title Banner */}
      <motion.div
        initial={{ opacity: 0, y: -12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="text-center"
      >
        <div className="inline-flex items-center gap-1.5 rounded-full border-2 border-[#4A3B4C] bg-[#FFE89E] px-3 py-1 text-[11px] font-extrabold text-[#5A410E] shadow-[0_3px_0_#4A3B4C]">
          <Sparkles className="h-3.5 w-3.5 text-[#B88B28]" />
          <span>Juego de Mesa · 6 Rondas · 10 seg</span>
        </div>

        <h1 className="mt-2.5 font-display text-[32px] font-bold leading-[1.05] tracking-tight text-[#4A3B4C] drop-shadow-[0_2px_0_#FFE082]">
          ¡Botín y Traición!
        </h1>
        <p className="mt-1 text-[13px] font-bold text-[#7A6A7E]">
          Elige lugar, esconde tu ficha y ¡a reír con las traiciones!
        </p>
      </motion.div>

      {/* Wooden Framed Setup Board */}
      <motion.div
        initial={{ opacity: 0, scale: 0.97 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.35, delay: 0.05 }}
        className="relative my-3 rounded-[26px] border-2 border-[#4A3B4C] border-b-[7px] border-b-[#8F6039] p-2.5 shadow-[0_14px_28px_-10px_rgba(74,59,76,0.28)]"
        style={{
          background: `linear-gradient(155deg, ${TABLETOP_COLORS.woodLight} 0%, ${TABLETOP_COLORS.woodMid} 52%, ${TABLETOP_COLORS.woodDark} 100%)`,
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
          className="relative rounded-[18px] border-2 border-[#8F6039]/45 p-3 shadow-[inset_0_3px_10px_rgba(74,59,76,0.14)]"
          style={{ backgroundColor: TABLETOP_COLORS.felt }}
        >
          <div
            className="pointer-events-none absolute inset-1 rounded-[14px] border-2 border-dashed"
            style={{ borderColor: TABLETOP_COLORS.stitch }}
            aria-hidden="true"
          />

          <div className="relative z-10 space-y-2">
            <div className="flex items-center justify-between px-0.5">
              <h2 className="font-display text-sm font-bold text-[#4A3B4C]">
                Jugadores en la mesa
              </h2>
              <span className="rounded-full border border-[#D6C7B2] bg-[#FFF8EE] px-2 py-0.5 text-[10px] font-extrabold text-[#7A6A7E]">
                {humanCount} Humano{humanCount > 1 ? 's' : ''} · {4 - humanCount} Bot
                {4 - humanCount !== 1 ? 's' : ''}
              </span>
            </div>

            {players.map((player) => {
              const palette = getKingdomPalette(player.seat);
              return (
                <div
                  key={player.id}
                  className="flex items-center gap-2 rounded-2xl border-2 border-[#4A3B4C] border-b-[4px] p-1.5 pl-2 shadow-xs"
                  style={{
                    backgroundColor: palette.fillSoft,
                    borderBottomColor: palette.rim,
                  }}
                >
                  {/* Kingdom color badge */}
                  <div
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-2 border-[#4A3B4C] font-display text-sm font-bold shadow-[0_2px_0_rgba(74,59,76,0.2)]"
                    style={{
                      backgroundColor: palette.fill,
                      color: palette.ink,
                    }}
                  >
                    {(player.name.trim()[0] || `${player.seat + 1}`).toUpperCase()}
                  </div>

                  {/* Editable name */}
                  <input
                    type="text"
                    value={player.name}
                    onChange={(e) => updateName(player.seat, e.target.value)}
                    placeholder={`Jugador ${player.seat + 1}`}
                    aria-label={`Nombre jugador ${player.seat + 1}`}
                    className="min-w-0 flex-1 rounded-xl border border-[#4A3B4C]/25 bg-white/85 px-2.5 py-1.5 text-sm font-extrabold text-[#4A3B4C] placeholder:text-[#4A3B4C]/40 focus:border-[#4A3B4C] focus:outline-none"
                  />

                  {/* Humano / Bot toggle */}
                  <button
                    type="button"
                    onClick={() => toggleBot(player.seat)}
                    className="flex shrink-0 items-center gap-1 rounded-xl border-2 border-[#4A3B4C] border-b-[3px] px-2.5 py-1.5 text-[11px] font-extrabold transition-transform active:translate-y-[1px]"
                    style={{
                      backgroundColor: player.isBot ? '#EDE4F5' : '#FFF1B8',
                      color: '#4A3B4C',
                      borderBottomColor: player.isBot ? '#B39CD8' : '#D9A736',
                    }}
                    title={player.isBot ? 'Cambiar a Humano' : 'Cambiar a Bot'}
                  >
                    {player.isBot ? (
                      <>
                        <Bot className="h-3.5 w-3.5" />
                        <span>Bot</span>
                      </>
                    ) : (
                      <>
                        <User className="h-3.5 w-3.5" />
                        <span>Humano</span>
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>

          {/* Compact 5-Token Visual Legend */}
          <div className="relative z-10 mt-3 rounded-2xl border-2 border-dashed border-[#D6C7B2] bg-[#FAF4EA] p-2.5">
            <p className="mb-1.5 text-[10px] font-extrabold uppercase tracking-wide text-[#8C7A6B]">
              Las 5 fichas de madera
            </p>
            <div className="space-y-1">
              {TOKEN_ORDER.map((tId) => {
                const t = TOKEN_THEMES[tId];
                return (
                  <div key={tId} className="flex items-center gap-2 text-[11px] leading-tight">
                    <span
                      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border-[1.5px] border-[#4A3B4C]"
                      style={{ backgroundColor: t.face }}
                    >
                      <TokenIcon token={tId} className="h-4.5 w-4.5" />
                    </span>
                    <span className="font-extrabold text-[#4A3B4C]" style={{ minWidth: 52 }}>
                      {t.nameEs}
                    </span>
                    <span className="font-semibold text-[#6F5E72]">{t.shortRuleEs}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </motion.div>

      {/* Primary CTAs */}
      <div className="space-y-2">
        <button
          type="button"
          onClick={() => setShowRules(true)}
          className="flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-[#4A3B4C] border-b-[4px] border-b-[#9E88C7] bg-[#F1E6FF] px-4 py-2 text-xs font-extrabold text-[#5B3E8F] transition-transform active:translate-y-[1px]"
        >
          <BookOpen className="h-4 w-4" />
          <span>¿Cómo se juega? (10 seg)</span>
        </button>

        <motion.button
          type="button"
          whileTap={{ scale: 0.98 }}
          disabled={!canStart}
          onClick={handleStart}
          className="flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-[#4A3B4C] border-b-[6px] border-b-[#B87D1E] bg-[#FFD86B] px-5 py-3.5 font-display text-lg font-bold text-[#4A3B4C] shadow-[0_6px_14px_-4px_rgba(74,59,76,0.28)] transition-transform active:translate-y-[2px] disabled:opacity-50"
        >
          <span>🎲 ¡Empezar Partida!</span>
        </motion.button>

        {hasSavedGame && (
          <button
            type="button"
            onClick={onContinueGame}
            className="flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-[#4A3B4C] border-b-[4px] border-b-[#8FB4D1] bg-[#E3F2FF] px-4 py-2.5 text-sm font-extrabold text-[#2D608C] transition-transform active:translate-y-[1px]"
          >
            <Play className="h-4 w-4 fill-current" />
            <span>Continuar partida</span>
          </button>
        )}
      </div>

      <RulesModal open={showRules} onClose={() => setShowRules(false)} />
    </div>
  );
};
