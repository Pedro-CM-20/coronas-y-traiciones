import { useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ALL_HEX_IDS, getNeighbors } from '../engine/board';
import type { GameState, HexId, ProductionEvent } from '../engine/types';
import {
  getKingdomPalette,
  getNumberPips,
  INK,
  RESOURCE_META,
  SEA_BG,
  TERRAIN_STYLES,
} from '../theme/island';
import {
  CastleIcon,
  RobberMeeple,
  SeaDecorations,
  TerrainArt,
  VillageIcon,
  WoodCornerRivet,
  WoodGrainOverlay,
} from './IslandArt';

const R = 38;
const HEX_W = Math.sqrt(3) * R;
const ROW_STEP = 1.5 * R;
const VIEW_W = 400;
const VIEW_H = 364;
const ORIGIN_X = VIEW_W / 2 - 2 * HEX_W;
const ORIGIN_Y = VIEW_H / 2 - 2 * ROW_STEP;

function hexPoints(cx: number, cy: number, radius: number): string {
  const pts: string[] = [];
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI / 180) * (60 * i - 30);
    const px = cx + radius * Math.cos(angle);
    const py = cy + radius * Math.sin(angle);
    pts.push(`${px.toFixed(2)},${py.toFixed(2)}`);
  }
  return pts.join(' ');
}

export interface IslandBoardProps {
  state: GameState;
  selectedHex: HexId | null;
  onHexClick: (hexId: HexId) => void;
  produced: ProductionEvent[];
  productionSeq: number;
  interactive: boolean;
}

export function IslandBoard({
  state,
  selectedHex,
  onHexClick,
  produced,
  productionSeq,
  interactive,
}: IslandBoardProps) {
  const activePlayer = useMemo(
    () => state.players.find((p) => p.seat === state.currentSeat) ?? state.players[0],
    [state.players, state.currentSeat],
  );

  const playerById = useMemo(() => {
    const map = new Map<string, (typeof state.players)[number]>();
    for (const p of state.players) map.set(p.id, p);
    return map;
  }, [state.players]);

  const producedByHex = useMemo(() => {
    const map = new Map<HexId, ProductionEvent>();
    for (const ev of produced) {
      map.set(ev.hexId, ev);
    }
    return map;
  }, [produced]);

  const adjacentSet = useMemo(() => {
    if (!selectedHex || state.phase !== 'action') return new Set<HexId>();
    const origin = state.hexes[selectedHex];
    if (!origin || origin.ownerId !== activePlayer.id || origin.troops < 2) {
      return new Set<HexId>();
    }
    return new Set<HexId>(getNeighbors(selectedHex));
  }, [selectedHex, state.phase, state.hexes, activePlayer.id]);

  const hexPositions = useMemo(() => {
    return ALL_HEX_IDS.map((id) => {
      const cell = state.hexes[id];
      const cx = ORIGIN_X + cell.x * HEX_W;
      const cy = ORIGIN_Y + cell.r * ROW_STEP;
      return { id, cell, cx, cy };
    });
  }, [state.hexes]);

  return (
    <div
      className="relative w-full rounded-[26px] border-[3px] border-[#6E4725] p-2.5 shadow-[0_6px_0_#7B502B,0_10px_22px_rgba(74,59,76,0.22)]"
      style={{
        background: 'linear-gradient(155deg, #E2B37D 0%, #C78E53 52%, #A66E3A 100%)',
      }}
    >
      <WoodGrainOverlay />
      <WoodCornerRivet className="top-1.5 left-1.5" />
      <WoodCornerRivet className="top-1.5 right-1.5" />
      <WoodCornerRivet className="bottom-1.5 left-1.5" />
      <WoodCornerRivet className="bottom-1.5 right-1.5" />

      <div
        className="relative overflow-hidden rounded-[18px] border-[2.5px] border-[#5D8FA3] shadow-[inset_0_3px_8px_rgba(61,115,138,0.28)]"
        style={{ backgroundColor: SEA_BG }}
      >
        <svg
          viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
          className="block h-auto w-full select-none"
          role="img"
          aria-label="Tablero de Isla de Conquista"
        >
          <defs>
            <radialGradient id="seaGlow" cx="50%" cy="48%" r="55%">
              <stop offset="0%" stopColor="#DFF4FA" />
              <stop offset="70%" stopColor={SEA_BG} />
              <stop offset="100%" stopColor="#ACD9E8" />
            </radialGradient>
            <filter id="foamShadow" x="-15%" y="-15%" width="130%" height="130%">
              <feDropShadow dx="0" dy="3" stdDeviation="3" floodColor="#5C92A8" floodOpacity="0.32" />
            </filter>
          </defs>

          <rect x="0" y="0" width={VIEW_W} height={VIEW_H} fill="url(#seaGlow)" />
          <SeaDecorations />

          {/* Soft sea-foam coast around island */}
          <g filter="url(#foamShadow)">
            {hexPositions.map(({ id, cx, cy }) => (
              <polygon
                key={`foam-${id}`}
                points={hexPoints(cx, cy, R + 5.5)}
                fill="#EEF9FC"
                opacity="0.88"
              />
            ))}
          </g>

          {/* Main interlocking 19-hex island */}
          {hexPositions.map(({ id, cell, cx, cy }) => {
            const terrain = TERRAIN_STYLES[cell.terrain];
            const owner = cell.ownerId ? playerById.get(cell.ownerId) : null;
            const palette = owner ? getKingdomPalette(owner.seat) : null;

            const isSelected = selectedHex === id;
            const isRobberHere = state.robberHex === id;
            const isRobberTarget = interactive && state.phase === 'robber' && !isRobberHere;
            const isAdj = interactive && adjacentSet.has(id);
            const isAttackable = isAdj && !!owner && owner.id !== activePlayer.id;
            const isClaimable = isAdj && !owner;
            const isReinforceable = isAdj && !!owner && owner.id === activePlayer.id;

            const isHighNumber = cell.number === 6 || cell.number === 8;
            const pipCount = cell.number !== null ? getNumberPips(cell.number) : 0;

            return (
              <g
                key={id}
                transform={`translate(${cx}, ${cy})`}
                className={interactive ? 'cursor-pointer' : 'cursor-default'}
                onClick={() => {
                  if (interactive) onHexClick(id);
                }}
              >
                {/* Base terrain hex */}
                <polygon
                  points={hexPoints(0, 0, R)}
                  fill={terrain.fill}
                  stroke={INK}
                  strokeWidth="2.1"
                  strokeLinejoin="round"
                />

                {/* Subtle inner bevel fill */}
                <polygon
                  points={hexPoints(0, 0, R - 3.2)}
                  fill={terrain.innerFill}
                  opacity="0.65"
                  pointerEvents="none"
                />

                {/* Owner pastel kingdom border ring */}
                {palette && (
                  <polygon
                    points={hexPoints(0, 0, R - 3.5)}
                    fill="none"
                    stroke={palette.border}
                    strokeWidth="4.6"
                    strokeLinejoin="round"
                    pointerEvents="none"
                  />
                )}

                {/* Terrain illustration */}
                <TerrainArt terrain={cell.terrain} />

                {/* Castle or Village icon */}
                {owner && palette && (
                  <g transform="translate(-14, 1)">
                    {cell.hasCastle ? (
                      <CastleIcon fill={palette.fill} stroke={INK} />
                    ) : (
                      <VillageIcon fill={palette.fill} stroke={INK} />
                    )}
                  </g>
                )}

                {/* Classic Catan round cream number token */}
                {cell.number !== null && (
                  <g transform={`translate(${owner ? 10 : 0}, ${owner ? 6 : 11})`}>
                    <circle
                      cx="0"
                      cy="0"
                      r="10.5"
                      fill="#FFF8EB"
                      stroke={INK}
                      strokeWidth="1.4"
                    />
                    <text
                      x="0"
                      y="2.4"
                      textAnchor="middle"
                      fontSize={isHighNumber ? '10.2' : '9.6'}
                      fontWeight="800"
                      fill={isHighNumber ? '#D94B63' : INK}
                      style={{ fontFamily: 'Fredoka, ui-rounded, sans-serif' }}
                    >
                      {cell.number}
                    </text>
                    {/* Probability pips */}
                    <g transform="translate(0, 6.4)">
                      {Array.from({ length: pipCount }).map((_, idx) => {
                        const spacing = 2.6;
                        const px = (idx - (pipCount - 1) / 2) * spacing;
                        return (
                          <circle
                            key={idx}
                            cx={px}
                            cy="0"
                            r="1"
                            fill={isHighNumber ? '#D94B63' : '#7D6C80'}
                          />
                        );
                      })}
                    </g>
                  </g>
                )}

                {/* Chunky troop badge */}
                {owner && palette && (
                  <g transform="translate(0, -21)">
                    <rect
                      x="-13.5"
                      y="-7.5"
                      width="27"
                      height="15"
                      rx="7.5"
                      fill={palette.fill}
                      stroke={palette.ink}
                      strokeWidth="1.6"
                    />
                    <text
                      x="0"
                      y="3.2"
                      textAnchor="middle"
                      fontSize="9.2"
                      fontWeight="800"
                      fill={palette.ink}
                      style={{ fontFamily: 'Fredoka, ui-rounded, sans-serif' }}
                    >
                      {`⚔${cell.troops}`}
                    </text>
                  </g>
                )}

                {/* Robber meeple */}
                {isRobberHere && (
                  <g transform="translate(13, -6) scale(0.95)">
                    <RobberMeeple />
                  </g>
                )}

                {/* Interactive highlights */}
                {isSelected && (
                  <polygon
                    points={hexPoints(0, 0, R - 1.5)}
                    fill="none"
                    stroke="#FFCA3A"
                    strokeWidth="4.2"
                    strokeLinejoin="round"
                    pointerEvents="none"
                  />
                )}

                {isAttackable && (
                  <>
                    <polygon
                      points={hexPoints(0, 0, R - 2.2)}
                      fill="rgba(232,93,117,0.18)"
                      stroke="#E85D75"
                      strokeWidth="3.5"
                      strokeLinejoin="round"
                      className="animate-pulse"
                      pointerEvents="none"
                    />
                    <g transform="translate(17, -14)">
                      <circle cx="0" cy="0" r="8.5" fill="#E85D75" stroke="#7A2436" strokeWidth="1.3" />
                      <text x="0" y="3.5" textAnchor="middle" fontSize="9.5">
                        ⚔️
                      </text>
                    </g>
                  </>
                )}

                {isClaimable && (
                  <>
                    <polygon
                      points={hexPoints(0, 0, R - 2.2)}
                      fill="rgba(96,204,149,0.22)"
                      stroke="#3EA874"
                      strokeWidth="3.2"
                      strokeDasharray="6 3"
                      strokeLinejoin="round"
                      className="animate-pulse"
                      pointerEvents="none"
                    />
                    <g transform="translate(17, -14)">
                      <circle cx="0" cy="0" r="8.5" fill="#63C794" stroke="#256343" strokeWidth="1.3" />
                      <text x="0" y="3.5" textAnchor="middle" fontSize="9.5">
                        🏴
                      </text>
                    </g>
                  </>
                )}

                {isReinforceable && (
                  <>
                    <polygon
                      points={hexPoints(0, 0, R - 2.2)}
                      fill="rgba(126,184,232,0.18)"
                      stroke="#4D9CE0"
                      strokeWidth="3"
                      strokeDasharray="5 3"
                      strokeLinejoin="round"
                      pointerEvents="none"
                    />
                    <g transform="translate(17, -14)">
                      <circle cx="0" cy="0" r="8.5" fill="#7EB8E8" stroke="#255480" strokeWidth="1.3" />
                      <text
                        x="0"
                        y="3.3"
                        textAnchor="middle"
                        fontSize="8.8"
                        fontWeight="800"
                        fill="#FFFFFF"
                      >
                        +1
                      </text>
                    </g>
                  </>
                )}

                {isRobberTarget && (
                  <polygon
                    points={hexPoints(0, 0, R - 2.4)}
                    fill="rgba(255,202,58,0.16)"
                    stroke="#E09F1F"
                    strokeWidth="3"
                    strokeDasharray="5 3"
                    strokeLinejoin="round"
                    className="animate-pulse"
                    pointerEvents="none"
                  />
                )}
              </g>
            );
          })}

          {/* Floating production badges */}
          <AnimatePresence>
            {produced.length > 0 &&
              hexPositions
                .filter(({ id }) => producedByHex.has(id))
                .map(({ id, cx, cy }) => {
                  const ev = producedByHex.get(id)!;
                  const meta = RESOURCE_META[ev.resource];
                  return (
                    <motion.g
                      key={`prod-${productionSeq}-${id}`}
                      initial={{ opacity: 0, x: cx, y: cy + 4, scale: 0.7 }}
                      animate={{ opacity: 1, x: cx, y: cy - 30, scale: 1.05 }}
                      exit={{ opacity: 0, x: cx, y: cy - 48, scale: 0.85 }}
                      transition={{ duration: 0.9, ease: 'easeOut' }}
                      pointerEvents="none"
                    >
                      <rect
                        x="-20"
                        y="-10"
                        width="40"
                        height="20"
                        rx="10"
                        fill="#FFF9EC"
                        stroke={INK}
                        strokeWidth="1.6"
                      />
                      <text
                        x="0"
                        y="3.8"
                        textAnchor="middle"
                        fontSize="10.5"
                        fontWeight="800"
                        fill={meta.ink}
                        style={{ fontFamily: 'Fredoka, ui-rounded, sans-serif' }}
                      >
                        {`+${ev.amount}${meta.emoji}`}
                      </text>
                    </motion.g>
                  );
                })}
          </AnimatePresence>
        </svg>
      </div>
    </div>
  );
}
