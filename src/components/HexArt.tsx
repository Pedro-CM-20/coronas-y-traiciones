import type { Terrain } from '../engine';
import { getKingdom } from '../theme/pastel';

export interface HexArtProps {
  terrain: Terrain;
  disrupted?: boolean;
  seat?: number | null;
}

const OUTLINE = '#9B7D8C';

function Sparkle({
  x,
  y,
  s,
  fill,
  opacity = 1,
}: {
  x: number;
  y: number;
  s: number;
  fill: string;
  opacity?: number;
}) {
  const d = `M 0 ${-s} Q 0 0 ${s} 0 Q 0 0 0 ${s} Q 0 0 ${-s} 0 Q 0 0 0 ${-s} Z`;
  return (
    <path
      d={d}
      transform={`translate(${x} ${y})`}
      fill={fill}
      opacity={opacity}
      stroke="none"
    />
  );
}

function CastleArt({ seat }: { seat: number | null }) {
  const flagColor = seat !== null ? getKingdom(seat).border : '#FF8FA3';
  return (
    <g strokeLinejoin="round" strokeLinecap="round">
      <ellipse cx="0" cy="15.6" rx="23" ry="4.6" fill="#43394A" opacity="0.09" />
      {/* twin turrets */}
      <rect x="-20.5" y="-3" width="9.5" height="18" rx="2.6" fill="#FFF3E7" stroke={OUTLINE} strokeWidth="1.5" />
      <rect x="11" y="-3" width="9.5" height="18" rx="2.6" fill="#FFF3E7" stroke={OUTLINE} strokeWidth="1.5" />
      {/* rounded pastel roofs */}
      <path d="M -23.5 -2 Q -15.75 -17 -8 -2 Z" fill="#F59CB2" stroke={OUTLINE} strokeWidth="1.5" />
      <path d="M 8 -2 Q 15.75 -17 23.5 -2 Z" fill="#B5A2EF" stroke={OUTLINE} strokeWidth="1.5" />
      <path d="M -20.6 -5.2 Q -18 -10 -15.8 -11.4" fill="none" stroke="#FFFFFF" strokeWidth="1.3" opacity="0.65" />
      <path d="M 10.9 -5.2 Q 13.4 -10 15.6 -11.4" fill="none" stroke="#FFFFFF" strokeWidth="1.3" opacity="0.65" />
      {/* main keep with battlements */}
      <path
        d="M -10.5 15 V -3 H -7.5 V -6.5 H -4 V -3 H 4 V -6.5 H 7.5 V -3 H 10.5 V 15 Z"
        fill="#FFF8EF"
        stroke={OUTLINE}
        strokeWidth="1.5"
      />
      {/* door, windows */}
      <path d="M -3.8 15 V 8.2 A 3.8 3.8 0 0 1 3.8 8.2 V 15 Z" fill="#C99BB0" stroke={OUTLINE} strokeWidth="1.1" />
      <circle cx="2" cy="11.4" r="0.8" fill="#FFE08A" />
      <rect x="-17.4" y="3" width="3.4" height="4.6" rx="1.6" fill="#FFE08A" stroke={OUTLINE} strokeWidth="0.9" />
      <rect x="14" y="3" width="3.4" height="4.6" rx="1.6" fill="#FFE08A" stroke={OUTLINE} strokeWidth="0.9" />
      <rect x="-2.3" y="0.4" width="4.6" height="5.4" rx="2.2" fill="#FFE08A" stroke={OUTLINE} strokeWidth="0.9" />
      {/* fluttering pennant */}
      <path d="M 0 -6.5 V -20.5" stroke={OUTLINE} strokeWidth="1.6" />
      <path d="M 0 -20.5 Q 5 -19.8 9.6 -16.6 Q 4.6 -15.6 0 -13.4 Z" fill={flagColor} stroke={OUTLINE} strokeWidth="1.2" />
      <circle cx="0" cy="-21.4" r="1.7" fill="#FFD36E" stroke={OUTLINE} strokeWidth="0.9" />
    </g>
  );
}

function ShrineArt({ disrupted }: { disrupted: boolean }) {
  const c = disrupted
    ? {
        glowOuter: '#DDD4E0',
        glowInner: '#ECE5EE',
        crystal: '#CFC6D5',
        crystalHi: '#E9E2EC',
        crystalStroke: '#877C90',
        pedTop: '#E6DFDA',
        pedSide: '#D6CCC5',
        pedStroke: '#A39690',
        alpha: 0.66,
      }
    : {
        glowOuter: '#FFDCE8',
        glowInner: '#FFF1CC',
        crystal: '#BFE2FF',
        crystalHi: '#ECF7FF',
        crystalStroke: '#6E9FD4',
        pedTop: '#FBEBD2',
        pedSide: '#EBD3AF',
        pedStroke: '#BCA283',
        alpha: 1,
      };
  return (
    <g strokeLinejoin="round" strokeLinecap="round" opacity={c.alpha}>
      <circle cx="0" cy="-3" r="24" fill={c.glowOuter} opacity="0.62" />
      <circle cx="0" cy="-3" r="16" fill={c.glowInner} opacity="0.75" />
      {/* pedestal */}
      <ellipse cx="0" cy="16.5" rx="15" ry="4.8" fill={c.pedSide} stroke={c.pedStroke} strokeWidth="1.4" />
      <rect x="-9.5" y="10.2" width="19" height="6.4" rx="2.2" fill={c.pedTop} stroke={c.pedStroke} strokeWidth="1.4" />
      {/* crystal relic */}
      <polygon
        points="0,-20 9.2,-6 6,7.5 0,11.5 -6,7.5 -9.2,-6"
        fill={c.crystal}
        stroke={c.crystalStroke}
        strokeWidth="1.6"
      />
      <polygon points="0,-20 9.2,-6 2.4,-1.5 0,-8" fill={c.crystalHi} opacity="0.9" />
      <polygon points="0,-20 -9.2,-6 -2.4,-1.5 0,-8" fill="#FFFFFF" opacity="0.42" />
      <polyline points="-2.4,-1.5 0,11.5 2.4,-1.5" fill="none" stroke={c.crystalStroke} strokeWidth="0.9" opacity="0.4" />
      {disrupted ? (
        <>
          <polyline
            points="0.5,-14 -3.4,-6 1.6,-1 -2.6,4.5 0.8,9.5"
            fill="none"
            stroke="#6F637C"
            strokeWidth="1.8"
          />
          <polyline points="3.8,-9 6.2,-5.2 4.8,-2" fill="none" stroke="#6F637C" strokeWidth="1.2" />
          <circle cx="14.8" cy="-13.5" r="6.4" fill="#EE8FAB" stroke="#FFFFFF" strokeWidth="1.5" />
          <path d="M 12.3 -16 L 17.3 -11 M 17.3 -16 L 12.3 -11" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" />
        </>
      ) : (
        <>
          <Sparkle x={-15.5} y={-11.5} s={4.6} fill="#FFD66B" />
          <Sparkle x={15.5} y={-14.5} s={3.6} fill="#FFB7C9" />
          <Sparkle x={17} y={1.5} s={2.8} fill="#FFD66B" />
          <circle cx="-16.5" cy="4" r="1.5" fill="#FFD66B" />
          <circle cx="11" cy="-20.5" r="1.4" fill="#FFFFFF" opacity="0.95" />
        </>
      )}
    </g>
  );
}

function WatchtowerArt() {
  return (
    <g strokeLinejoin="round" strokeLinecap="round">
      <ellipse cx="0" cy="16.5" rx="15" ry="4.4" fill="#43394A" opacity="0.09" />
      {/* cozy tower body */}
      <rect x="-9.5" y="-3" width="19" height="19.5" rx="4" fill="#FFF4E8" stroke={OUTLINE} strokeWidth="1.6" />
      <path d="M -6.8 4.2 H -4.2 M 4.2 6.8 H 6.8 M -6.8 12.2 H -4.8 M 4.6 13.6 H 6.8" fill="none" stroke="#DCC8BA" strokeWidth="1.2" />
      {/* rounded roof */}
      <path d="M -14.5 -1 Q 0 -19 14.5 -1 Q 0 2.8 -14.5 -1 Z" fill="#C9B6F2" stroke={OUTLINE} strokeWidth="1.6" />
      <path d="M -7.4 -8.8 Q -3.8 -13.6 -0.6 -15.4" fill="none" stroke="#FFFFFF" strokeWidth="1.5" opacity="0.6" />
      <circle cx="0" cy="-12.4" r="2.3" fill="#FFD36E" stroke={OUTLINE} strokeWidth="0.9" />
      {/* tiny shield */}
      <path
        d="M 0 3.2 L 4.6 4.8 V 8.2 Q 4.6 11.8 0 13.8 Q -4.6 11.8 -4.6 8.2 V 4.8 Z"
        fill="#9FD3F2"
        stroke="#6E9FC4"
        strokeWidth="1.2"
      />
      <path
        d="M 0 5.4 L 1.2 7.8 L 3.7 8.1 L 1.8 9.8 L 2.3 12.2 L 0 10.9 L -2.3 12.2 L -1.8 9.8 L -3.7 8.1 L -1.2 7.8 Z"
        fill="#FFF7E0"
        stroke="none"
      />
      <path d="M -7 16.8 H 7" stroke={OUTLINE} strokeWidth="1.3" opacity="0.35" />
    </g>
  );
}

function MineArt() {
  return (
    <g strokeLinejoin="round" strokeLinecap="round">
      <ellipse cx="0" cy="15.6" rx="22" ry="4.4" fill="#43394A" opacity="0.09" />
      {/* mound */}
      <path
        d="M -22 15 Q -20.5 -3 -6 -9.5 Q 7 -15.5 16.5 -2.5 Q 23 6.5 22 15 Z"
        fill="#E4CDBB"
        stroke={OUTLINE}
        strokeWidth="1.6"
      />
      <path d="M -16.5 2 Q -11.5 -5.5 -4.5 -7.8" fill="none" stroke="#F6E6D8" strokeWidth="1.8" opacity="0.8" />
      <path d="M 15.6 1 Q 18 5.5 18.6 9.4" fill="none" stroke="#D2B29C" strokeWidth="1.4" opacity="0.8" />
      {/* arched entrance */}
      <path d="M -8 15 V 4.2 A 8 8 0 0 1 8 4.2 V 15 Z" fill="#86728F" stroke="#6C5A76" strokeWidth="1.4" />
      <path d="M -4.6 15 V 5.6 A 4.6 4.6 0 0 1 4.6 5.6 V 15 Z" fill="#6E5B79" opacity="0.85" />
      {/* wooden beams */}
      <rect x="-11.2" y="1.2" width="3.2" height="13.8" rx="1.2" fill="#DCA97C" stroke="#A87952" strokeWidth="0.9" />
      <rect x="8" y="1.2" width="3.2" height="13.8" rx="1.2" fill="#DCA97C" stroke="#A87952" strokeWidth="0.9" />
      <rect x="-12.4" y="-1.6" width="24.8" height="4" rx="1.6" fill="#E8B98C" stroke="#A87952" strokeWidth="0.9" />
      {/* glittering gold nuggets */}
      <circle cx="-15.4" cy="12.2" r="3.2" fill="#FFD76B" stroke="#D3A03A" strokeWidth="1" />
      <circle cx="-16.3" cy="11.2" r="0.9" fill="#FFF4C9" />
      <circle cx="15.2" cy="13.2" r="2.6" fill="#FFD76B" stroke="#D3A03A" strokeWidth="1" />
      <circle cx="14.6" cy="12.4" r="0.8" fill="#FFF4C9" />
      <circle cx="4.2" cy="13.8" r="2" fill="#FFE08A" stroke="#D3A03A" strokeWidth="0.9" />
      <Sparkle x={-15.8} y={-2.8} s={3.4} fill="#FFE08A" />
      <Sparkle x={15.6} y={-5.2} s={2.6} fill="#FFE08A" />
      <Sparkle x={4.8} y={-11.5} s={2.2} fill="#FFF1B8" />
    </g>
  );
}

function MountainArt() {
  return (
    <g strokeLinejoin="round" strokeLinecap="round">
      <ellipse cx="0" cy="15.8" rx="23" ry="4.2" fill="#43394A" opacity="0.08" />
      {/* back peak */}
      <path d="M -1 15 L 8 -13.5 Q 10 -18 12 -13.5 L 23 15 Z" fill="#CFC6DB" stroke="#A79BB8" strokeWidth="1.6" />
      <path d="M 8 -13.5 Q 10 -18 12 -13.5 L 15.6 -5.5 Q 12.6 -8 10.4 -5 Q 8 -7.8 5.2 -5.2 Z" fill="#FFFDF9" stroke="#A79BB8" strokeWidth="1" />
      {/* front peak */}
      <path d="M -23 15 L -8.5 -9.5 Q -6.5 -14 -4.5 -9.5 L 11.5 15 Z" fill="#BEB3D1" stroke="#9A8DB0" strokeWidth="1.6" />
      <path d="M -8.5 -9.5 Q -6.5 -14 -4.5 -9.5 L -1.2 -2.4 Q -4.2 -4.8 -6.4 -1.8 Q -8.6 -4.8 -11.4 -2.8 Z" fill="#FFFDF9" stroke="#9A8DB0" strokeWidth="1" />
      <circle cx="15.2" cy="-1.4" r="1.3" fill="#FFFFFF" opacity="0.75" />
      <circle cx="-15.6" cy="6.4" r="1.2" fill="#FFFFFF" opacity="0.55" />
    </g>
  );
}

function PlainsArt({ seat }: { seat: number | null }) {
  const flower = seat !== null ? getKingdom(seat).border : '#F29BB4';
  return (
    <g strokeLinecap="round" fill="none">
      <path d="M -16 6 Q -14.4 2 -12.8 6 M -12.8 6 Q -11.4 3 -10 6" stroke="#B4CBA8" strokeWidth="1.4" />
      <path d="M 8 10 Q 9.6 6.4 11.2 10 M 11.2 10 Q 12.6 7.2 14 10" stroke="#B4CBA8" strokeWidth="1.4" />
      <path d="M -9 13 Q -7.6 10 -6.2 13" stroke="#C2D5B6" strokeWidth="1.2" />
      <circle cx="-9.5" cy="-5.5" r="2.2" fill={flower} stroke="none" />
      <circle cx="-5.8" cy="-7.2" r="2" fill={flower} stroke="none" />
      <circle cx="-12.8" cy="-7.4" r="1.9" fill="#FFE08A" stroke="none" />
      <circle cx="10.6" cy="-3.6" r="1.7" fill="#FFE08A" stroke="none" />
      <circle cx="14" cy="2" r="1.5" fill="#CDE8FF" stroke="none" />
    </g>
  );
}

export function HexArt({ terrain, disrupted = false, seat = null }: HexArtProps) {
  switch (terrain) {
    case 'castle':
      return <CastleArt seat={seat} />;
    case 'shrine':
      return <ShrineArt disrupted={disrupted} />;
    case 'watchtower':
      return <WatchtowerArt />;
    case 'mine':
      return <MineArt />;
    case 'mountain':
      return <MountainArt />;
    case 'plains':
    default:
      return <PlainsArt seat={seat} />;
  }
}

/** Cute leader crown drawn above the Leader's castle. */
export function LeaderCrown() {
  return (
    <text
      x="0"
      y="-30"
      textAnchor="middle"
      dominantBaseline="central"
      fontSize="17"
      style={{ userSelect: 'none' }}
    >
      👑
    </text>
  );
}
