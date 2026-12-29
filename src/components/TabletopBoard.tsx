import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { MapPin } from 'lucide-react';
import { LOCATION_ORDER } from '../engine/game';
import type {
  LocationId,
  LocationLoot,
  LocationResolution,
  PlayerState,
  TokenId,
  TurnSubmission,
} from '../engine/types';
import {
  getKingdomPalette,
  LOCATION_THEMES,
  TABLETOP_COLORS,
  TOKEN_THEMES,
} from '../theme/tabletop';
import {
  LocationDiorama,
  TabletopMatDetails,
  TokenIcon,
  WoodCornerRivet,
  WoodGrainOverlay,
} from './DioramaArt';

interface TabletopBoardProps {
  mode: 'planning' | 'reveal';
  locations: Record<LocationId, LocationLoot>;
  players: PlayerState[];
  selectedLocation?: LocationId | null;
  selectedToken?: TokenId | null;
  onSelectLocation?: (loc: LocationId) => void;
  activeRevealIndex?: number;
  resolutions?: LocationResolution[];
  submissions?: Record<string, TurnSubmission>;
}

export const TabletopBoard: React.FC<TabletopBoardProps> = ({
  mode,
  locations,
  players,
  selectedLocation = null,
  selectedToken = null,
  onSelectLocation,
  activeRevealIndex = -1,
  resolutions = [],
  submissions = {},
}) => {
  const playerMap = React.useMemo(() => {
    const map = new Map<string, PlayerState>();
    for (const p of players) map.set(p.id, p);
    return map;
  }, [players]);

  const resolutionByLoc = React.useMemo(() => {
    const map = {} as Partial<Record<LocationId, LocationResolution>>;
    for (const r of resolutions) map[r.location] = r;
    return map;
  }, [resolutions]);

  return (
    <div
      className="relative rounded-[26px] p-2.5 border-2 border-[#4A3B4C] border-b-[7px] border-b-[#8F6039] shadow-[0_12px_24px_-8px_rgba(74,59,76,0.28)]"
      style={{
        background: `linear-gradient(155deg, ${TABLETOP_COLORS.woodLight} 0%, ${TABLETOP_COLORS.woodMid} 52%, ${TABLETOP_COLORS.woodDark} 100%)`,
      }}
    >
      <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-[24px]">
        <WoodGrainOverlay />
      </div>

      {/* Brass corner rivets */}
      <WoodCornerRivet className="absolute left-1.5 top-1.5 z-10" />
      <WoodCornerRivet className="absolute right-1.5 top-1.5 z-10" />
      <WoodCornerRivet className="absolute bottom-1.5 left-1.5 z-10" />
      <WoodCornerRivet className="absolute bottom-1.5 right-1.5 z-10" />

      {/* Stitched felt / linen island mat */}
      <div
        className="relative overflow-hidden rounded-[18px] p-2 border-2 border-[#8F6039]/45 shadow-[inset_0_3px_10px_rgba(74,59,76,0.18)]"
        style={{ backgroundColor: TABLETOP_COLORS.felt }}
      >
        {/* Dashed stitching border */}
        <div
          className="pointer-events-none absolute inset-1 rounded-[14px] border-2 border-dashed"
          style={{ borderColor: TABLETOP_COLORS.stitch }}
          aria-hidden="true"
        />

        <TabletopMatDetails />

        {/* 2x2 Diorama Location Grid */}
        <div className="relative z-10 grid grid-cols-2 gap-2.5 p-0.5">
          {LOCATION_ORDER.map((locId, idx) => {
            const theme = LOCATION_THEMES[locId];
            const loot = locations[locId];
            const totalCoins =
              loot.baseCoins + loot.rolloverCoins + (loot.hasBonusChest ? 2 : 0);

            const isPlanningSelected = mode === 'planning' && selectedLocation === locId;
            const isRevealed = mode === 'reveal' && idx <= activeRevealIndex;
            const isActiveReveal = mode === 'reveal' && idx === activeRevealIndex;
            const resolution = resolutionByLoc[locId];
            const isBoom = isActiveReveal && resolution?.outcomeKind === 'boom';
            const isClash =
              isActiveReveal &&
              (resolution?.outcomeKind === 'clash' || resolution?.outcomeKind === 'king_ambush');

            const placedHere =
              mode === 'reveal'
                ? players.filter((p) => submissions[p.id]?.location === locId)
                : [];

            return (
              <motion.div
                key={locId}
                animate={
                  isBoom
                    ? { x: [0, -6, 6, -5, 4, -2, 0], scale: [1, 1.03, 1] }
                    : isClash
                      ? { x: [0, -3, 3, -2, 0], scale: [1, 1.015, 1] }
                      : isPlanningSelected || isActiveReveal
                        ? { y: -2, scale: 1.015 }
                        : { x: 0, y: 0, scale: 1 }
                }
                transition={{ duration: isBoom ? 0.55 : 0.25 }}
                className="relative"
              >
                <button
                  type="button"
                  disabled={mode !== 'planning'}
                  onClick={() => onSelectLocation?.(locId)}
                  aria-pressed={isPlanningSelected}
                  className={`group relative flex w-full flex-col overflow-hidden rounded-[16px] border-2 text-left transition-all focus:outline-none ${
                    mode === 'planning'
                      ? 'cursor-pointer active:translate-y-[2px]'
                      : 'cursor-default'
                  } ${
                    isPlanningSelected || isActiveReveal
                      ? 'ring-[3px] ring-[#F5C542] shadow-[0_0_0_2px_#4A3B4C,0_8px_16px_-4px_rgba(245,197,66,0.45)]'
                      : 'shadow-[0_3px_0_0_rgba(74,59,76,0.16)]'
                  }`}
                  style={{
                    backgroundColor: theme.cardBg,
                    borderColor: isPlanningSelected || isActiveReveal ? '#4A3B4C' : theme.cardBorder,
                    borderBottomWidth: '4px',
                    borderBottomColor:
                      isPlanningSelected || isActiveReveal ? '#C9951B' : theme.cardRim,
                  }}
                >
                  {/* Rollover wax ribbon */}
                  {loot.rolloverCoins > 0 && (
                    <div
                      className="absolute left-1.5 top-1.5 z-20 flex items-center gap-0.5 rounded-full border border-[#4A3B4C] px-1.5 py-0.5 text-[10px] font-extrabold leading-none text-white shadow-[0_2px_0_#4A3B4C]"
                      style={{ backgroundColor: TABLETOP_COLORS.waxRed }}
                    >
                      <span>+{loot.rolloverCoins} Acum.</span>
                    </div>
                  )}

                  {/* Planning selected pin */}
                  <AnimatePresence>
                    {isPlanningSelected && (
                      <motion.div
                        initial={{ scale: 0, y: -6 }}
                        animate={{ scale: 1, y: 0 }}
                        exit={{ scale: 0 }}
                        transition={{ type: 'spring', stiffness: 450, damping: 22 }}
                        className="absolute right-1.5 top-1.5 z-20 flex items-center gap-0.5 rounded-full border-2 border-[#4A3B4C] bg-[#FFE483] px-1.5 py-0.5 text-[10px] font-extrabold leading-none text-[#4A3B4C] shadow-[0_2px_0_#4A3B4C]"
                      >
                        <MapPin className="h-2.5 w-2.5 fill-[#E86977] text-[#4A3B4C]" />
                        <span>Elegido</span>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* BOOM burst overlay */}
                  <AnimatePresence>
                    {isBoom && (
                      <motion.div
                        initial={{ scale: 0.3, rotate: -14, opacity: 0 }}
                        animate={{ scale: [0.3, 1.18, 1], rotate: [-14, 6, -3], opacity: 1 }}
                        exit={{ scale: 0.5, opacity: 0 }}
                        transition={{ duration: 0.42 }}
                        className="pointer-events-none absolute left-1/2 top-7 z-30 -translate-x-1/2 whitespace-nowrap rounded-full border-2 border-[#4A3B4C] bg-[#FF6B7B] px-2.5 py-1 font-display text-xs font-bold text-white shadow-[0_3px_0_#4A3B4C]"
                      >
                        💥 ¡BOOM!
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* Illustrated Pastel Diorama */}
                  <div className="relative h-[88px] w-full overflow-hidden border-b-2 border-[#4A3B4C]/20 p-1 pb-0">
                    <div className="h-full w-full overflow-hidden rounded-[11px] border border-[#4A3B4C]/35">
                      <LocationDiorama id={locId} />
                    </div>

                    {/* Floating Loot Chips */}
                    <div className="absolute bottom-1.5 left-1.5 right-1.5 z-10 flex items-center justify-between gap-1">
                      <span className="inline-flex items-center gap-0.5 rounded-full border-[1.5px] border-[#4A3B4C] bg-[#FFF4C2] px-1.5 py-0.5 text-[11px] font-extrabold leading-none text-[#5A410E] shadow-[0_2px_0_rgba(74,59,76,0.35)]">
                        <span>{totalCoins}</span>
                        <span aria-hidden="true">🪙</span>
                      </span>

                      <div className="flex items-center gap-1">
                        {loot.hasBonusChest && (
                          <span className="inline-flex items-center rounded-full border-[1.5px] border-[#4A3B4C] bg-[#FFE6BA] px-1 py-0.5 text-[9px] font-extrabold leading-none text-[#6B421A] shadow-[0_2px_0_rgba(74,59,76,0.3)]">
                            🎁+2
                          </span>
                        )}
                        {loot.gems > 0 && (
                          <span className="inline-flex items-center gap-0.5 rounded-full border-[1.5px] border-[#4A3B4C] bg-[#D9F4FF] px-1.5 py-0.5 text-[11px] font-extrabold leading-none text-[#1E5673] shadow-[0_2px_0_rgba(74,59,76,0.35)]">
                            <span>{loot.gems}</span>
                            <span aria-hidden="true">💎</span>
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Location Title & Rule or Placed Tokens */}
                  <div className="flex min-h-[48px] flex-col justify-between px-2 py-1.5">
                    <div className="flex items-center justify-between gap-1">
                      <span
                        className="truncate font-display text-[13px] font-bold leading-tight"
                        style={{ color: theme.ink }}
                      >
                        {theme.nameEs}
                      </span>
                      {mode === 'planning' && isPlanningSelected && selectedToken && (
                        <span
                          className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-[#4A3B4C] shadow-xs"
                          style={{ backgroundColor: TOKEN_THEMES[selectedToken].face }}
                          title={TOKEN_THEMES[selectedToken].nameEs}
                        >
                          <TokenIcon token={selectedToken} className="h-3.5 w-3.5" />
                        </span>
                      )}
                    </div>

                    {mode === 'planning' ? (
                      <p
                        className="truncate text-[10px] font-bold leading-tight opacity-85"
                        style={{ color: theme.ink }}
                      >
                        {theme.shortRuleEs}
                      </p>
                    ) : (
                      <div className="mt-1 flex min-h-[26px] flex-wrap items-center gap-1">
                        {placedHere.length === 0 ? (
                          <span className="text-[10px] font-bold italic text-[#4A3B4C]/45">
                            {isRevealed ? 'Vacía (+2 🪙)' : '—'}
                          </span>
                        ) : (
                          placedHere.map((player) => {
                            const sub = submissions[player.id];
                            const palette = getKingdomPalette(player.seat);
                            const tokenTheme = TOKEN_THEMES[sub.token];
                            const outcome = resolution?.entries.find(
                              (e) => e.playerId === player.id,
                            );
                            const pState = playerMap.get(player.id) ?? player;

                            return (
                              <div key={player.id} className="relative" style={{ perspective: 400 }}>
                                <motion.div
                                  initial={false}
                                  animate={{
                                    rotateY: isRevealed ? 0 : 180,
                                    scale: isActiveReveal ? [1, 1.12, 1] : 1,
                                  }}
                                  transition={{
                                    rotateY: { type: 'spring', stiffness: 260, damping: 20 },
                                    scale: { duration: 0.35 },
                                  }}
                                  style={{ transformStyle: 'preserve-3d' }}
                                  className="relative"
                                >
                                  {isRevealed ? (
                                    <div
                                      className="flex items-center gap-0.5 rounded-lg border-[1.5px] border-[#4A3B4C] border-b-[3px] px-1 py-0.5 shadow-xs"
                                      style={{
                                        backgroundColor: palette.fill,
                                        borderBottomColor: palette.rim,
                                      }}
                                      title={`${pState.name}: ${tokenTheme.nameEs}`}
                                    >
                                      <TokenIcon token={sub.token} className="h-4 w-4 shrink-0" />
                                      <span
                                        className="max-w-[34px] truncate text-[9px] font-extrabold leading-none"
                                        style={{ color: palette.ink }}
                                      >
                                        {pState.name.slice(0, 4)}
                                      </span>
                                    </div>
                                  ) : (
                                    <div
                                      className="flex h-[24px] items-center justify-center rounded-lg border-[1.5px] border-[#4A3B4C] border-b-[3px] px-1.5"
                                      style={{
                                        backgroundColor: palette.border,
                                        borderBottomColor: palette.rim,
                                        transform: 'rotateY(180deg)',
                                      }}
                                      title={`${pState.name} (oculta)`}
                                    >
                                      <span className="h-3.5 w-3.5 rounded-full border border-[#4A3B4C]/70 bg-[#D96B78] text-center text-[8px] font-black leading-[12px] text-[#FFF4D6]">
                                        ?
                                      </span>
                                    </div>
                                  )}
                                </motion.div>

                                {/* Floating coin delta badge */}
                                <AnimatePresence>
                                  {isRevealed && outcome && outcome.deltaCoins !== 0 && (
                                    <motion.span
                                      initial={{ opacity: 0, y: 4, scale: 0.7 }}
                                      animate={{ opacity: 1, y: -15, scale: 1 }}
                                      exit={{ opacity: 0 }}
                                      transition={{ duration: 0.35, delay: 0.12 }}
                                      className={`pointer-events-none absolute left-1/2 top-0 z-30 -translate-x-1/2 whitespace-nowrap rounded-full border border-[#4A3B4C] px-1 py-[1px] text-[9px] font-black leading-none shadow-xs ${
                                        outcome.deltaCoins > 0
                                          ? 'bg-[#B8F0CB] text-[#1D5B37]'
                                          : 'bg-[#FFC2C9] text-[#7A1E2A]'
                                      }`}
                                    >
                                      {outcome.deltaCoins > 0
                                        ? `+${outcome.deltaCoins}`
                                        : outcome.deltaCoins}
                                      🪙
                                    </motion.span>
                                  )}
                                </AnimatePresence>
                              </div>
                            );
                          })
                        )}
                      </div>
                    )}
                  </div>
                </button>
              </motion.div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
