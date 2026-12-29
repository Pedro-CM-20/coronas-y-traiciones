import type { HexTerrain } from '../engine/types';
import { INK } from '../theme/island';

export function WoodCornerRivet({ className = '' }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`pointer-events-none absolute h-3.5 w-3.5 rounded-full border border-[#7C561F] shadow-[inset_0_1px_1px_rgba(255,255,255,0.7),0_1px_2px_rgba(74,59,76,0.45)] ${className}`}
      style={{
        background:
          'radial-gradient(circle at 32% 30%, #FFF2B8 0%, #E7B95D 48%, #B07E2D 100%)',
      }}
    />
  );
}

export function WoodGrainOverlay() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 rounded-[inherit] opacity-30"
      style={{
        backgroundImage:
          'repeating-linear-gradient(12deg, transparent 0px, transparent 6px, rgba(92,58,28,0.18) 6px, rgba(92,58,28,0.18) 8px), repeating-linear-gradient(-4deg, transparent 0px, transparent 14px, rgba(255,235,200,0.18) 14px, rgba(255,235,200,0.18) 16px)',
      }}
    />
  );
}

export function SeaDecorations() {
  return (
    <g aria-hidden="true">
      {/* Soft pastel water waves */}
      <path
        d="M 22 44 Q 34 36 46 44 T 70 44"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="2.6"
        strokeLinecap="round"
        opacity="0.6"
      />
      <path
        d="M 332 52 Q 344 44 356 52 T 380 52"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="2.6"
        strokeLinecap="round"
        opacity="0.58"
      />
      <path
        d="M 16 196 Q 26 190 36 196 T 56 196"
        fill="none"
        stroke="#92CBE0"
        strokeWidth="2.2"
        strokeLinecap="round"
        opacity="0.55"
      />
      <path
        d="M 342 204 Q 354 196 366 204 T 386 204"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="2.4"
        strokeLinecap="round"
        opacity="0.52"
      />
      <path
        d="M 30 330 Q 42 322 54 330 T 78 330"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="2.6"
        strokeLinecap="round"
        opacity="0.58"
      />
      <path
        d="M 316 324 Q 328 316 340 324 T 364 324"
        fill="none"
        stroke="#92CBE0"
        strokeWidth="2.2"
        strokeLinecap="round"
        opacity="0.5"
      />

      {/* Compass rose (top-left) */}
      <g transform="translate(46, 86)" opacity="0.8">
        <circle cx="0" cy="0" r="18" fill="#E3F4FA" stroke="#7EB4C9" strokeWidth="1.6" />
        <polygon points="0,-16 3.8,-3.8 0,0 -3.8,-3.8" fill="#E07D92" stroke={INK} strokeWidth="0.9" />
        <polygon points="0,16 3.8,3.8 0,0 -3.8,3.8" fill="#FFFFFF" stroke={INK} strokeWidth="0.9" />
        <polygon points="16,0 3.8,3.8 0,0 3.8,-3.8" fill="#F2D187" stroke={INK} strokeWidth="0.9" />
        <polygon points="-16,0 -3.8,3.8 0,0 -3.8,-3.8" fill="#FFFFFF" stroke={INK} strokeWidth="0.9" />
        <circle cx="0" cy="0" r="2.2" fill={INK} />
        <text
          x="0"
          y="-20"
          textAnchor="middle"
          fontSize="8"
          fontWeight="800"
          fill="#527F93"
        >
          N
        </text>
      </g>

      {/* Tiny pastel sailboat (bottom-right) */}
      <g transform="translate(348, 286)">
        <path
          d="M -14 8 Q 0 13 14 8 L 10 15 Q 0 18 -10 15 Z"
          fill="#D4956A"
          stroke={INK}
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        <line x1="0" y1="8" x2="0" y2="-13" stroke={INK} strokeWidth="1.5" strokeLinecap="round" />
        <path
          d="M 1 -12 L 13 5 L 1 5 Z"
          fill="#FFF8F0"
          stroke={INK}
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        <path
          d="M -1 -10 L -10 5 L -1 5 Z"
          fill="#FFD6E0"
          stroke={INK}
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        <path
          d="M -14 17 Q -6 14 2 17 T 16 17"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="1.8"
          strokeLinecap="round"
          opacity="0.85"
        />
      </g>
    </g>
  );
}

export function TerrainArt({ terrain }: { terrain: HexTerrain }) {
  if (terrain === 'wood') {
    return (
      <g aria-hidden="true" transform="translate(0, -10)">
        {/* Back tree left */}
        <g transform="translate(-14, 3) scale(0.76)">
          <rect x="-2" y="7" width="4" height="6" rx="1" fill="#9E6E47" stroke={INK} strokeWidth="1.2" />
          <polygon points="0,-13 -10,2 10,2" fill="#5D9E63" stroke={INK} strokeWidth="1.2" strokeLinejoin="round" />
          <polygon points="0,-6 -11,8 11,8" fill="#4E8A55" stroke={INK} strokeWidth="1.2" strokeLinejoin="round" />
        </g>
        {/* Back tree right */}
        <g transform="translate(14, 4) scale(0.7)">
          <rect x="-2" y="7" width="4" height="6" rx="1" fill="#9E6E47" stroke={INK} strokeWidth="1.2" />
          <polygon points="0,-13 -10,2 10,2" fill="#63A869" stroke={INK} strokeWidth="1.2" strokeLinejoin="round" />
          <polygon points="0,-6 -11,8 11,8" fill="#4E8A55" stroke={INK} strokeWidth="1.2" strokeLinejoin="round" />
        </g>
        {/* Center pine */}
        <g transform="translate(0, -1) scale(0.88)">
          <rect x="-2.2" y="8" width="4.4" height="6" rx="1" fill="#A6744C" stroke={INK} strokeWidth="1.3" />
          <polygon points="0,-16 -9,-2 9,-2" fill="#77BF79" stroke={INK} strokeWidth="1.3" strokeLinejoin="round" />
          <polygon points="0,-9 -11,3 11,3" fill="#61A866" stroke={INK} strokeWidth="1.3" strokeLinejoin="round" />
          <polygon points="0,-2 -12,9 12,9" fill="#4E8F56" stroke={INK} strokeWidth="1.3" strokeLinejoin="round" />
        </g>
      </g>
    );
  }

  if (terrain === 'wheat') {
    return (
      <g aria-hidden="true" transform="translate(0, -11)">
        {[-12, -4, 4, 12].map((dx, idx) => (
          <g key={dx} transform={`translate(${dx}, ${idx % 2 === 0 ? 1 : -2}) rotate(${(idx - 1.5) * 6})`}>
            <path d="M 0 11 Q 0 0 0 -10" stroke="#A67921" strokeWidth="1.6" strokeLinecap="round" />
            <ellipse cx="-2.8" cy="-8" rx="2.6" ry="1.4" transform="rotate(-35 -2.8 -8)" fill="#F9D05C" stroke={INK} strokeWidth="0.9" />
            <ellipse cx="2.8" cy="-6" rx="2.6" ry="1.4" transform="rotate(35 2.8 -6)" fill="#F7C443" stroke={INK} strokeWidth="0.9" />
            <ellipse cx="-2.8" cy="-2.5" rx="2.6" ry="1.4" transform="rotate(-35 -2.8 -2.5)" fill="#F9D05C" stroke={INK} strokeWidth="0.9" />
            <ellipse cx="2.8" cy="0" rx="2.6" ry="1.4" transform="rotate(35 2.8 0)" fill="#EBB538" stroke={INK} strokeWidth="0.9" />
          </g>
        ))}
      </g>
    );
  }

  if (terrain === 'ore') {
    return (
      <g aria-hidden="true" transform="translate(0, -10)">
        {/* Left mountain */}
        <polygon points="-20,10 -7,-12 7,10" fill="#B5A6CC" stroke={INK} strokeWidth="1.3" strokeLinejoin="round" />
        <polygon points="-7,-12 -11,-4 -3,-4" fill="#F6F2FB" stroke={INK} strokeWidth="0.9" strokeLinejoin="round" />
        {/* Right taller peak */}
        <polygon points="-4,10 9,-16 21,10" fill="#9A89B8" stroke={INK} strokeWidth="1.3" strokeLinejoin="round" />
        <polygon points="9,-16 4,-7 14,-7" fill="#FFFFFF" stroke={INK} strokeWidth="0.9" strokeLinejoin="round" />
        {/* Cute crystal ore cluster */}
        <polygon points="-2,10 1,2 5,4 4,10" fill="#8FE3F5" stroke={INK} strokeWidth="1.1" strokeLinejoin="round" />
        <polygon points="5,10 8,4 11,10" fill="#B4EEFA" stroke={INK} strokeWidth="1" strokeLinejoin="round" />
      </g>
    );
  }

  // Desert
  return (
    <g aria-hidden="true" transform="translate(0, -6)">
      <path d="M -22 10 Q -8 3 4 10 T 22 10" fill="#E8C69A" stroke="#BA9263" strokeWidth="1.2" />
      {/* Cute cactus */}
      <g transform="translate(2, -1)">
        <rect x="-3.2" y="-12" width="6.4" height="19" rx="3.2" fill="#77B87B" stroke={INK} strokeWidth="1.2" />
        <path
          d="M -3.2 -2 L -8 -2 Q -9.5 -2 -9.5 -5 L -9.5 -8"
          fill="none"
          stroke={INK}
          strokeWidth="4.6"
          strokeLinecap="round"
        />
        <path
          d="M -3.2 -2 L -8 -2 Q -9.5 -2 -9.5 -5 L -9.5 -8"
          fill="none"
          stroke="#77B87B"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <path
          d="M 3.2 -5 L 7.5 -5 Q 9 -5 9 -7.5 L 9 -10"
          fill="none"
          stroke={INK}
          strokeWidth="4.2"
          strokeLinecap="round"
        />
        <path
          d="M 3.2 -5 L 7.5 -5 Q 9 -5 9 -7.5 L 9 -10"
          fill="none"
          stroke="#77B87B"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      </g>
    </g>
  );
}

export function VillageIcon({ fill = '#FFD6E0', stroke = INK }: { fill?: string; stroke?: string }) {
  return (
    <g aria-hidden="true">
      <rect x="-6.5" y="-1" width="13" height="9" rx="1.6" fill="#FFF8F0" stroke={stroke} strokeWidth="1.4" />
      <polygon points="0,-9 -8.5,-0.5 8.5,-0.5" fill={fill} stroke={stroke} strokeWidth="1.4" strokeLinejoin="round" />
      <rect x="-2" y="3" width="4" height="5" rx="0.8" fill="#B57B4C" stroke={stroke} strokeWidth="1" />
    </g>
  );
}

export function CastleIcon({ fill = '#FFD6E0', stroke = INK }: { fill?: string; stroke?: string }) {
  return (
    <g aria-hidden="true">
      {/* Keep & battlements */}
      <path
        d="M -10 9 L -10 -4 L -7 -4 L -7 -1 L -3.5 -1 L -3.5 -9 L 0 -9 L 3.5 -9 L 3.5 -1 L 7 -1 L 7 -4 L 10 -4 L 10 9 Z"
        fill="#FFF8F0"
        stroke={stroke}
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      {/* Roof pennant */}
      <line x1="0" y1="-9" x2="0" y2="-15" stroke={stroke} strokeWidth="1.3" strokeLinecap="round" />
      <polygon points="0,-15 7,-12.5 0,-10" fill={fill} stroke={stroke} strokeWidth="1.1" strokeLinejoin="round" />
      {/* Colored accent band */}
      <rect x="-9.2" y="0" width="18.4" height="2.6" fill={fill} />
      {/* Arch door */}
      <path d="M -2.6 9 L -2.6 5.2 A 2.6 2.6 0 0 1 2.6 5.2 L 2.6 9 Z" fill="#8C6244" stroke={stroke} strokeWidth="1" />
    </g>
  );
}

export function RobberMeeple() {
  return (
    <g aria-hidden="true">
      <ellipse cx="0" cy="11" rx="8.5" ry="3.2" fill="rgba(74,59,76,0.28)" />
      <path
        d="M -7 10 L -4.5 -1 Q 0 -3 4.5 -1 L 7 10 Z"
        fill="#5E4D66"
        stroke={INK}
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <circle cx="0" cy="-5.5" r="5" fill="#5E4D66" stroke={INK} strokeWidth="1.5" />
      {/* Cute bandit mask */}
      <rect x="-4.5" y="-7.2" width="9" height="3.2" rx="1.4" fill="#2E2233" />
      <circle cx="-1.8" cy="-5.6" r="1" fill="#FFF7D6" />
      <circle cx="1.8" cy="-5.6" r="1" fill="#FFF7D6" />
    </g>
  );
}

const PIP_MAP: Record<number, Array<[number, number]>> = {
  1: [[20, 20]],
  2: [
    [11, 11],
    [29, 29],
  ],
  3: [
    [11, 11],
    [20, 20],
    [29, 29],
  ],
  4: [
    [11, 11],
    [29, 11],
    [11, 29],
    [29, 29],
  ],
  5: [
    [11, 11],
    [29, 11],
    [20, 20],
    [11, 29],
    [29, 29],
  ],
  6: [
    [11, 10],
    [29, 10],
    [11, 20],
    [29, 20],
    [11, 30],
    [29, 30],
  ],
};

export type DieTone = 'cream' | 'attacker' | 'defender';

export function DieFace({
  value,
  tone = 'cream',
  size = 44,
  highlight,
}: {
  value: number;
  tone?: DieTone;
  size?: number;
  highlight?: 'win' | 'lose' | 'none';
}) {
  const safeVal = Math.max(1, Math.min(6, Math.round(value)));
  const pips = PIP_MAP[safeVal] ?? PIP_MAP[1];

  const palette =
    tone === 'attacker'
      ? { face: '#FF7D8E', side: '#CC4E62', border: '#7D2838', pip: '#FFF9F2', shine: '#FFA8B4' }
      : tone === 'defender'
        ? { face: '#79BCEF', side: '#4888C0', border: '#244F78', pip: '#FFF9F2', shine: '#B2DAFA' }
        : { face: '#FFF8EB', side: '#DECAA8', border: INK, pip: INK, shine: '#FFFFFF' };

  const ringClass =
    highlight === 'win'
      ? 'ring-3 ring-[#46B87A] shadow-[0_4px_0_rgba(44,107,73,0.4)]'
      : highlight === 'lose'
        ? 'opacity-65 ring-2 ring-[#E86D7E]'
        : '';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 44"
      className={`shrink-0 rounded-[10px] transition-transform ${ringClass}`}
      aria-label={`Dado ${safeVal}`}
    >
      {/* 3D bottom lip */}
      <rect
        x="1.5"
        y="5.5"
        width="37"
        height="37"
        rx="8.5"
        fill={palette.side}
        stroke={palette.border}
        strokeWidth="2.2"
      />
      {/* Top face */}
      <rect
        x="1.5"
        y="1.5"
        width="37"
        height="37"
        rx="8.5"
        fill={palette.face}
        stroke={palette.border}
        strokeWidth="2.2"
      />
      {/* Glossy top-left highlight */}
      <path
        d="M 8 6.5 L 22 6.5"
        stroke={palette.shine}
        strokeWidth="2.5"
        strokeLinecap="round"
        opacity="0.7"
      />
      {pips.map(([cx, cy], idx) => (
        <circle key={idx} cx={cx} cy={cy} r="3.4" fill={palette.pip} />
      ))}
    </svg>
  );
}
