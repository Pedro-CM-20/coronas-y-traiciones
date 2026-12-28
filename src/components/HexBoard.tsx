import { useMemo } from 'react';
import { motion } from 'framer-motion';
import type {
  BoardOrder,
  HexCell,
  HexId,
  OrderType,
  PlayerState,
  RoundEvent,
} from '../engine';
import { CENTER_HEX, HEX_LAYOUT, makeHexId } from '../engine';
import {
  getKingdom,
  NEUTRAL_STROKE,
  ORDER_BADGE_EMOJI,
  TERRAIN_STYLES,
  type KingdomPalette,
} from '../theme/pastel';
import { HexArt, LeaderCrown } from './HexArt';

// Pointy-top hex geometry tuned for ~70px touch targets on a 390px iPhone.
const R = 40;
const HEX_W = Math.sqrt(3) * R;
const PAD_X = 8;
const PAD_Y = 15;
const BOARD_W = PAD_X * 2 + 5 * HEX_W;
const BOARD_H = PAD_Y * 2 + 8 * R;

const VISIBLE_R = 38.4;
const HIT_R = 40.2;

function hexPoints(radius: number): string {
  const pts: string[] = [];
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI / 180) * (60 * i - 90);
    pts.push(`${(Math.cos(angle) * radius).toFixed(2)},${(Math.sin(angle) * radius).toFixed(2)}`);
  }
  return pts.join(' ');
}

const HIT_POINTS = hexPoints(HIT_R);
const HEX_POINTS = hexPoints(VISIBLE_R);
const PULSE_POINTS = hexPoints(R - 1.5);
const INNER_POINTS = hexPoints(VISIBLE_R - 4.5);

interface CellPos {
  r: number;
  c: number;
  x: number;
  y: number;
}

const POSITIONS: CellPos[] = (() => {
  const list: CellPos[] = [];
  for (let r = 0; r < HEX_LAYOUT.length; r++) {
    const shift = r % 2 === 1 ? 0.5 : 0;
    for (let c = 0; c < HEX_LAYOUT[r]; c++) {
      list.push({
        r,
        c,
        x: PAD_X + HEX_W / 2 + (c + shift) * HEX_W,
        y: PAD_Y + R + r * 1.5 * R,
      });
    }
  }
  return list;
})();

export interface HexBoardProps {
  hexes: Record<HexId, HexCell> | readonly HexCell[];
  players: readonly PlayerState[];
  leaderId?: string | null;
  highlightHexes?: readonly HexId[];
  highlightColor?: string;
  onHexTap?: (hexId: HexId) => void;
  interactive?: boolean;
  orders?: readonly BoardOrder[];
  activeEvent?: RoundEvent | null;
  pulseKey?: number;
  className?: string;
}

export function isReplaySuccessEvent(ev: RoundEvent): boolean {
  return (
    (typeof ev.deltaVp === 'number' && ev.deltaVp > 0) ||
    ev.type === 'hex_captured' ||
    ev.type === 'relic_scored' ||
    ev.type === 'dominio_scored'
  );
}

/** Emoji / delta pill floated above the active replay hex. */
export function replayBadgeLabel(ev: RoundEvent): string | null {
  if (typeof ev.deltaVp === 'number' && ev.deltaVp !== 0) {
    const sign = ev.deltaVp > 0 ? '+' : '';
    return `${sign}${ev.deltaVp} 👑`;
  }
  switch (ev.type) {
    case 'hex_captured':
      return '🚩';
    case 'march_ambushed':
      return '🌿';
    case 'card_stolen':
      return '🃏';
    case 'march_bounced':
      return '💥';
    case 'fortify_armed':
      return '🛡️';
    case 'fortify_cancelled':
      return '💥';
    case 'ambush_armed':
      return '🌿';
    case 'ambush_fizzled':
      return '💨';
    case 'raid_blocked':
      return '🛡️';
    case 'raid_cancelled':
      return '💨';
    case 'raid_fizzled':
      return '💨';
    case 'shrine_disrupted':
      return '💥';
    case 'card_resolved':
      return '✨';
    case 'extra_draw':
    case 'card_drawn':
      return '🃏';
    case 'dominio_blocked':
      return '🚫';
    case 'sudden_death':
      return '⚔️';
    case 'match_finished':
      return '🏆';
    default:
      return typeof ev.targetHex === 'string' ? '✨' : null;
  }
}

export function replayAccent(ev: RoundEvent): string {
  if (typeof ev.deltaVp === 'number' && ev.deltaVp > 0) return '#E8A93B';
  switch (ev.type) {
    case 'hex_captured':
      return '#6BBF8E';
    case 'march_bounced':
    case 'shrine_disrupted':
    case 'fortify_cancelled':
      return '#E88CA5';
    case 'fortify_armed':
    case 'raid_blocked':
      return '#78C79B';
    case 'ambush_armed':
    case 'ambush_fizzled':
      return '#9370D4';
    default:
      return '#B08CE8';
  }
}

function pillWidth(label: string): number {
  let w = 0;
  for (const ch of label) {
    const cp = ch.codePointAt(0) ?? 0;
    if (ch === ' ') w += 2.6;
    else if (cp > 0x1f000 || cp === 0xfe0f) w += 10.4;
    else if (ch === '×') w += 6;
    else w += 5.8;
  }
  return Math.max(19, w + 8.5);
}

interface OrderBadge {
  label: string;
  width: number;
}

function buildOrderBadges(orders: readonly BoardOrder[] | undefined): Map<HexId, OrderBadge[]> {
  const counts = new Map<HexId, Map<OrderType, number>>();
  for (const o of orders ?? []) {
    let byType = counts.get(o.targetHex);
    if (!byType) {
      byType = new Map();
      counts.set(o.targetHex, byType);
    }
    byType.set(o.type, (byType.get(o.type) ?? 0) + 1);
  }
  const out = new Map<HexId, OrderBadge[]>();
  for (const [hexId, byType] of counts) {
    const badges: OrderBadge[] = [];
    for (const type of ['march', 'fortify', 'raid', 'ambush'] as OrderType[]) {
      const n = byType.get(type);
      if (!n) continue;
      const label = `${ORDER_BADGE_EMOJI[type]}${n > 1 ? `×${n}` : ''}`;
      badges.push({ label, width: pillWidth(label) });
    }
    if (badges.length > 0) out.set(hexId, badges);
  }
  return out;
}

export function HexBoard({
  hexes,
  players,
  leaderId = null,
  highlightHexes,
  highlightColor = '#F4B860',
  onHexTap,
  interactive = true,
  orders,
  activeEvent = null,
  pulseKey = 0,
  className,
}: HexBoardProps) {
  const cellMap = useMemo(() => {
    if (Array.isArray(hexes)) {
      const map: Record<HexId, HexCell> = {};
      for (const cell of hexes as readonly HexCell[]) map[cell.id] = cell;
      return map;
    }
    return hexes as Record<HexId, HexCell>;
  }, [hexes]);

  const playerById = useMemo(() => {
    const map = new Map<string, PlayerState>();
    for (const p of players) map.set(p.id, p);
    return map;
  }, [players]);

  const highlightSet = useMemo(() => new Set<HexId>(highlightHexes ?? []), [highlightHexes]);
  const orderBadges = useMemo(() => buildOrderBadges(orders), [orders]);

  const eventHex = activeEvent?.targetHex ?? null;
  const badgeLabel = activeEvent ? replayBadgeLabel(activeEvent) : null;
  const accent = activeEvent ? replayAccent(activeEvent) : '#B08CE8';
  const badgeW = badgeLabel ? Math.max(24, pillWidth(badgeLabel) + 6) : 0;

  const canTap = interactive && typeof onHexTap === 'function';

  return (
    <svg
      viewBox={`0 0 ${BOARD_W.toFixed(2)} ${BOARD_H.toFixed(2)}`}
      className={className ?? 'block h-auto w-full select-none'}
      style={{ touchAction: 'manipulation' }}
      role="img"
      aria-label="Tablero hexagonal de Coronas y Traiciones"
    >
      {POSITIONS.map(({ r, c, x, y }) => {
        const id = makeHexId(r, c);
        const cell = cellMap[id];
        if (!cell) return null;
        const owner = cell.ownerId ? playerById.get(cell.ownerId) : undefined;
        const ownerPalette: KingdomPalette | null = owner ? getKingdom(owner.seat) : null;
        const terrainStyle = TERRAIN_STYLES[cell.terrain];
        const fill = ownerPalette ? ownerPalette.fill : terrainStyle.fill;
        const stroke = ownerPalette ? ownerPalette.border : terrainStyle.stroke;
        const highlighted = highlightSet.has(id);
        const badges = orderBadges.get(id);
        const isLeaderCastle =
          cell.terrain === 'castle' &&
          leaderId !== null &&
          cell.ownerId === leaderId;
        const isCenter = id === CENTER_HEX;
        const ownerLabel = owner ? ` de ${owner.name}` : '';
        const aria = `${terrainStyle.labelEs}${ownerLabel} (${r},${c})`;

        return (
          <g
            key={id}
            transform={`translate(${x.toFixed(2)} ${y.toFixed(2)})`}
            onClick={canTap ? () => onHexTap(id) : undefined}
            onKeyDown={
              canTap
                ? (e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onHexTap(id);
                    }
                  }
                : undefined
            }
            role={canTap ? 'button' : undefined}
            tabIndex={canTap ? 0 : undefined}
            aria-label={canTap ? aria : undefined}
            style={{ cursor: canTap ? 'pointer' : 'default', outline: 'none' }}
          >
            {/* generous transparent touch target (~70px on iPhone) */}
            <polygon points={HIT_POINTS} fill="transparent" />

            {isCenter && (
              <polygon
                points={PULSE_POINTS}
                fill="none"
                stroke="#E8C98A"
                strokeWidth="1.2"
                strokeDasharray="3 3"
                opacity="0.8"
              />
            )}

            {/* highlight ring for valid targets */}
            {highlighted && (
              <motion.polygon
                points={PULSE_POINTS}
                fill={highlightColor}
                fillOpacity="0.22"
                stroke={highlightColor}
                strokeWidth="3.6"
                strokeLinejoin="round"
                animate={{ scale: [0.97, 1.045, 0.97], opacity: [0.72, 1, 0.72] }}
                transition={{ duration: 1.1, repeat: Infinity, ease: 'easeInOut' }}
                style={{ transformOrigin: '0px 0px' }}
              />
            )}

            {/* hex tile */}
            <polygon
              points={HEX_POINTS}
              fill={fill}
              stroke={highlighted ? highlightColor : stroke}
              strokeWidth={highlighted ? 3 : 2.4}
              strokeLinejoin="round"
            />
            {ownerPalette && (
              <polygon
                points={INNER_POINTS}
                fill="none"
                stroke="#FFFFFF"
                strokeWidth="1.3"
                opacity="0.6"
                strokeLinejoin="round"
              />
            )}
            {cell.terrain === 'mountain' && (
              <polygon
                points={HEX_POINTS}
                fill="none"
                stroke={NEUTRAL_STROKE}
                strokeWidth="1"
                strokeDasharray="4 5"
                opacity="0.5"
              />
            )}

            {/* cute illustrated terrain art */}
            <g transform="translate(0 -2)">
              <HexArt terrain={cell.terrain} disrupted={cell.disrupted} seat={owner?.seat ?? null} />
            </g>

            {/* leader crown on the Leader's castle */}
            {isLeaderCastle && (
              <motion.g
                animate={{ y: [0, -2, 0], rotate: [-5, 5, -5] }}
                transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
                style={{ transformOrigin: '0px -30px' }}
              >
                <LeaderCrown />
              </motion.g>
            )}

            {/* queued order pills */}
            {badges && badges.length > 0 && (() => {
              const gap = 2;
              const total = badges.reduce((s, b) => s + b.width, 0) + gap * (badges.length - 1);
              let cursor = -total / 2;
              return (
                <g transform="translate(0 25.5)">
                  {badges.map((b, idx) => {
                    const xPos = cursor;
                    cursor += b.width + gap;
                    return (
                      <g key={idx} transform={`translate(${xPos.toFixed(2)} 0)`}>
                        <rect
                          x="0"
                          y="-6.8"
                          width={b.width}
                          height="13.6"
                          rx="6.8"
                          fill="#FFFDF9"
                          stroke="#43394A"
                          strokeOpacity="0.16"
                          strokeWidth="1"
                        />
                        <text
                          x={b.width / 2}
                          y="0.6"
                          textAnchor="middle"
                          dominantBaseline="central"
                          fontSize="9.4"
                          fontWeight="800"
                          fill="#43394A"
                          style={{ fontFamily: '"Nunito", sans-serif' }}
                        >
                          {b.label}
                        </text>
                      </g>
                    );
                  })}
                </g>
              );
            })()}

            {/* replay active-hex pulse + floating delta badge */}
            {eventHex === id && activeEvent && (
              <g pointerEvents="none">
                <motion.polygon
                  key={`pulse-${pulseKey}`}
                  points={PULSE_POINTS}
                  fill="none"
                  stroke={accent}
                  strokeWidth="4.6"
                  strokeLinejoin="round"
                  initial={{ scale: 0.82, opacity: 0.95 }}
                  animate={{ scale: 1.2, opacity: 0 }}
                  transition={{ duration: 0.95, ease: 'easeOut' }}
                  style={{ transformOrigin: '0px 0px' }}
                />
                <motion.polygon
                  key={`pop-${pulseKey}`}
                  points={HEX_POINTS}
                  fill={accent}
                  fillOpacity="0.24"
                  initial={{ scale: 0.9, opacity: 0 }}
                  animate={{ scale: [0.92, 1.04, 1], opacity: 1 }}
                  transition={{ duration: 0.45, ease: 'easeOut' }}
                  style={{ transformOrigin: '0px 0px' }}
                />
                {badgeLabel && (
                  <motion.g
                    key={`badge-${pulseKey}`}
                    initial={{ y: 10, opacity: 0, scale: 0.55 }}
                    animate={{ y: -4, opacity: 1, scale: 1 }}
                    transition={{ type: 'spring', stiffness: 340, damping: 17 }}
                    style={{ transformOrigin: '0px -30px' }}
                  >
                    <g transform="translate(0 -31)">
                      <rect
                        x={-badgeW / 2}
                        y="-10"
                        width={badgeW}
                        height="20"
                        rx="10"
                        fill="#FFFDF9"
                        stroke={accent}
                        strokeWidth="2.2"
                      />
                      <text
                        x="0"
                        y="0.8"
                        textAnchor="middle"
                        dominantBaseline="central"
                        fontSize="11"
                        fontWeight="800"
                        fill="#43394A"
                        style={{ fontFamily: '"Nunito", sans-serif' }}
                      >
                        {badgeLabel}
                      </text>
                    </g>
                  </motion.g>
                )}
              </g>
            )}
          </g>
        );
      })}
    </svg>
  );
}
