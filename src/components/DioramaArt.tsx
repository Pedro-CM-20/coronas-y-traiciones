import React from 'react';
import type { LocationId, TokenId } from '../engine/types';
import { TABLETOP_COLORS } from '../theme/tabletop';

const INK = TABLETOP_COLORS.ink;

/** Chunky brass corner rivet for the wooden tabletop frame */
export const WoodCornerRivet: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    viewBox="0 0 24 24"
    className={`h-4 w-4 shrink-0 pointer-events-none select-none ${className}`}
    aria-hidden="true"
  >
    <circle cx="12" cy="13.2" r="8.5" fill="#7A5230" opacity="0.45" />
    <circle cx="12" cy="11.5" r="8.2" fill="#C79B46" stroke={INK} strokeWidth="1.75" />
    <circle cx="12" cy="11.2" r="6.1" fill="#F2D28B" />
    <circle cx="9.6" cy="8.8" r="2.1" fill="#FFF7DC" />
    <path d="M8.5 13.8c1.7 1.3 5.1 1.4 7 0" fill="none" stroke="#C79B46" strokeWidth="1.3" strokeLinecap="round" />
  </svg>
);

/** Subtle central compass rose, dotted sea routes, and pastel waves on the felt mat */
export const TabletopMatDetails: React.FC = () => (
  <svg
    viewBox="0 0 400 340"
    preserveAspectRatio="xMidYMid slice"
    className="pointer-events-none absolute inset-0 h-full w-full select-none"
    aria-hidden="true"
  >
    {/* Subtle dotted sea treasure-map paths connecting the 4 quadrants */}
    <path
      d="M 105 90 Q 200 62 295 90"
      fill="none"
      stroke="#C9B79E"
      strokeWidth="2.2"
      strokeDasharray="5 7"
      strokeLinecap="round"
    />
    <path
      d="M 105 250 Q 200 278 295 250"
      fill="none"
      stroke="#C9B79E"
      strokeWidth="2.2"
      strokeDasharray="5 7"
      strokeLinecap="round"
    />
    <path
      d="M 92 105 Q 68 170 92 235"
      fill="none"
      stroke="#C9B79E"
      strokeWidth="2.2"
      strokeDasharray="5 7"
      strokeLinecap="round"
    />
    <path
      d="M 308 105 Q 332 170 308 235"
      fill="none"
      stroke="#C9B79E"
      strokeWidth="2.2"
      strokeDasharray="5 7"
      strokeLinecap="round"
    />
    {/* Diagonal faint trails toward compass */}
    <path
      d="M 118 112 L 282 228 M 282 112 L 118 228"
      fill="none"
      stroke="#D7C8B3"
      strokeWidth="1.5"
      strokeDasharray="3 6"
      opacity="0.7"
    />

    {/* Tiny pastel wave curls */}
    <g stroke="#B8D2E3" strokeWidth="1.9" fill="none" strokeLinecap="round" opacity="0.65">
      <path d="M 184 22 q 6 -5 12 0 t 12 0" />
      <path d="M 188 314 q 5 -4 10 0 t 10 0" />
      <path d="M 14 166 q 5 -4 10 0 t 10 0" />
      <path d="M 366 168 q 5 -4 10 0 t 10 0" />
      <path d="M 42 26 q 4 -3.5 8 0" />
      <path d="M 346 308 q 4 -3.5 8 0" />
    </g>

    {/* Soft felt compass rose watermark in center */}
    <g transform="translate(200 170)" opacity="0.34">
      <circle r="34" fill="#EAE0CE" stroke="#C5B298" strokeWidth="1.8" strokeDasharray="4 4" />
      <circle r="24" fill="none" stroke="#C5B298" strokeWidth="1.4" />
      <polygon points="0,-29 6,-6 0,0 -6,-6" fill="#C9976B" stroke={INK} strokeWidth="1" opacity="0.75" />
      <polygon points="0,29 6,6 0,0 -6,6" fill="#A99985" stroke={INK} strokeWidth="1" opacity="0.65" />
      <polygon points="-29,0 -6,6 0,0 -6,-6" fill="#A99985" stroke={INK} strokeWidth="1" opacity="0.65" />
      <polygon points="29,0 6,6 0,0 6,-6" fill="#C9976B" stroke={INK} strokeWidth="1" opacity="0.65" />
      <circle r="4.5" fill="#F2D28B" stroke={INK} strokeWidth="1.2" />
    </g>
  </svg>
);

/** Subtle horizontal woodgrain lines for the honey-oak frame */
export const WoodGrainOverlay: React.FC = () => (
  <svg
    viewBox="0 0 400 40"
    preserveAspectRatio="none"
    className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.16]"
    aria-hidden="true"
  >
    <path d="M0 7 Q100 2 200 9 T400 6" fill="none" stroke="#6B4220" strokeWidth="1.5" />
    <path d="M0 18 Q120 25 240 16 T400 20" fill="none" stroke="#FFF2D9" strokeWidth="1.2" />
    <path d="M0 29 Q90 24 220 32 T400 27" fill="none" stroke="#6B4220" strokeWidth="1.3" />
    <path d="M0 36 Q140 33 260 38 T400 35" fill="none" stroke="#6B4220" strokeWidth="1" />
  </svg>
);

/** Rich illustrated pastel SVG dioramas for the 4 board locations */
export const LocationDiorama: React.FC<{ id: LocationId; className?: string }> = ({
  id,
  className = '',
}) => {
  switch (id) {
    case 'boveda':
      return (
        <svg viewBox="0 0 180 108" className={`h-full w-full ${className}`} aria-hidden="true">
          <defs>
            <linearGradient id="bov-sky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FDE2EA" />
              <stop offset="100%" stopColor="#FFF5F7" />
            </linearGradient>
          </defs>
          <rect width="180" height="108" rx="12" fill="url(#bov-sky)" />
          {/* Soft clouds */}
          <path d="M22 25a8 8 0 0 1 15-2 6 6 0 0 1 9 6H18a6 6 0 0 1 4-4z" fill="#FFFFFF" opacity="0.85" />
          <path d="M134 22a7 7 0 0 1 13-1 5 5 0 0 1 8 5h-24a4 4 0 0 1 3-4z" fill="#FFFFFF" opacity="0.8" />
          {/* Ground island shadow */}
          <ellipse cx="90" cy="91" rx="70" ry="11" fill="#E8C2CE" />
          <path d="M26 88 Q90 79 154 88 L148 94 Q90 99 32 94 Z" fill="#F2CED9" stroke={INK} strokeWidth="1.6" />
          {/* Stone bank facade */}
          <rect x="44" y="34" width="92" height="54" rx="7" fill="#F7C7D4" stroke={INK} strokeWidth="2" />
          {/* Cornice & pediment */}
          <path d="M36 36 L90 14 L144 36 Z" fill="#EFA8BC" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
          <rect x="38" y="34" width="104" height="8" rx="3" fill="#FAD7E1" stroke={INK} strokeWidth="1.8" />
          <circle cx="90" cy="26" r="4.5" fill="#F2D28B" stroke={INK} strokeWidth="1.5" />
          {/* Stone brick details */}
          <g stroke="#D994A7" strokeWidth="1.4" strokeLinecap="round">
            <line x1="50" y1="50" x2="60" y2="50" />
            <line x1="120" y1="52" x2="130" y2="52" />
            <line x1="49" y1="74" x2="57" y2="74" />
            <line x1="122" y1="73" x2="131" y2="73" />
          </g>
          {/* Twin warm glowing lanterns */}
          <g>
            <circle cx="53" cy="60" r="8" fill="#FFE082" opacity="0.4" />
            <rect x="49.5" y="55" width="7" height="10" rx="2" fill="#FFE699" stroke={INK} strokeWidth="1.6" />
            <line x1="49" y1="55" x2="57" y2="55" stroke={INK} strokeWidth="1.8" strokeLinecap="round" />
          </g>
          <g>
            <circle cx="127" cy="60" r="8" fill="#FFE082" opacity="0.4" />
            <rect x="123.5" y="55" width="7" height="10" rx="2" fill="#FFE699" stroke={INK} strokeWidth="1.6" />
            <line x1="123" y1="55" x2="131" y2="55" stroke={INK} strokeWidth="1.8" strokeLinecap="round" />
          </g>
          {/* Heavy riveted circular brass vault door */}
          <circle cx="90" cy="64" r="21" fill="#C9976B" stroke={INK} strokeWidth="2.1" />
          <circle cx="90" cy="64" r="16.5" fill="#F2D28B" stroke={INK} strokeWidth="1.75" />
          {/* Rivets */}
          <g fill="#C79B46" stroke={INK} strokeWidth="1">
            <circle cx="90" cy="51" r="1.8" />
            <circle cx="101" cy="57.5" r="1.8" />
            <circle cx="101" cy="70.5" r="1.8" />
            <circle cx="90" cy="77" r="1.8" />
            <circle cx="79" cy="70.5" r="1.8" />
            <circle cx="79" cy="57.5" r="1.8" />
          </g>
          {/* Spokes wheel */}
          <g stroke={INK} strokeWidth="2" strokeLinecap="round">
            <line x1="90" y1="56" x2="90" y2="72" />
            <line x1="82" y1="64" x2="98" y2="64" />
            <line x1="84.5" y1="58.5" x2="95.5" y2="69.5" />
            <line x1="95.5" y1="58.5" x2="84.5" y2="69.5" />
          </g>
          <circle cx="90" cy="64" r="4" fill="#FFF3C4" stroke={INK} strokeWidth="1.6" />
          {/* Spilling gold coins */}
          <g stroke={INK} strokeWidth="1.5">
            <ellipse cx="66" cy="89" rx="6" ry="3.2" fill="#F7C948" />
            <ellipse cx="75" cy="91" rx="6" ry="3.2" fill="#FFE082" />
            <ellipse cx="104" cy="90" rx="6" ry="3.2" fill="#F7C948" />
            <ellipse cx="113" cy="88" rx="5.5" ry="3" fill="#FFE082" />
            <ellipse cx="90" cy="92" rx="6.5" ry="3.3" fill="#F7C948" />
          </g>
          {/* Tiny sparkles */}
          <path d="M119 30l1.5 3 3 1.5-3 1.5-1.5 3-1.5-3-3-1.5 3-1.5z" fill="#F7C948" />
        </svg>
      );

    case 'muelle':
      return (
        <svg viewBox="0 0 180 108" className={`h-full w-full ${className}`} aria-hidden="true">
          <defs>
            <linearGradient id="mue-sky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#D7EEFF" />
              <stop offset="62%" stopColor="#F2F9FF" />
              <stop offset="62%" stopColor="#9ED2F6" />
              <stop offset="100%" stopColor="#77B9E8" />
            </linearGradient>
          </defs>
          <rect width="180" height="108" rx="12" fill="url(#mue-sky)" />
          {/* Warm pastel sun */}
          <circle cx="142" cy="27" r="11" fill="#FFE89E" stroke={INK} strokeWidth="1.6" />
          {/* Soft clouds */}
          <path d="M24 28a9 9 0 0 1 17-2 6 6 0 0 1 10 6H20a5 5 0 0 1 4-4z" fill="#FFFFFF" opacity="0.9" />
          {/* Water ripples */}
          <g stroke="#E3F4FF" strokeWidth="1.8" fill="none" strokeLinecap="round" opacity="0.85">
            <path d="M12 79 q 9 -4 18 0 t 18 0" />
            <path d="M126 83 q 8 -3.5 16 0 t 16 0" />
            <path d="M28 95 q 7 -3 14 0 t 14 0" />
            <path d="M110 96 q 8 -3 16 0" />
          </g>
          {/* Tiny cream sailboat */}
          <g transform="translate(106 31)">
            <line x1="22" y1="6" x2="22" y2="31" stroke={INK} strokeWidth="2" strokeLinecap="round" />
            <path d="M22 8 L40 28 L22 28 Z" fill="#FFF9EC" stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
            <path d="M20 12 L9 28 L20 28 Z" fill="#FFD6E0" stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
            <path d="M6 30 L42 30 L36 39 L12 39 Z" fill="#C9976B" stroke={INK} strokeWidth="1.9" strokeLinejoin="round" />
          </g>
          {/* Timber pier posts */}
          <rect x="26" y="70" width="9" height="24" rx="2" fill="#A8744A" stroke={INK} strokeWidth="1.8" />
          <rect x="64" y="72" width="9" height="25" rx="2" fill="#A8744A" stroke={INK} strokeWidth="1.8" />
          <rect x="96" y="70" width="9" height="22" rx="2" fill="#A8744A" stroke={INK} strokeWidth="1.8" />
          {/* Timber pier deck */}
          <path d="M8 68 L114 68 L104 82 L8 82 Z" fill="#D5A67B" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
          <g stroke="#9D6C43" strokeWidth="1.5" strokeLinecap="round">
            <line x1="26" y1="69" x2="20" y2="81" />
            <line x1="46" y1="69" x2="40" y2="81" />
            <line x1="66" y1="69" x2="60" y2="81" />
            <line x1="86" y1="69" x2="80" y2="81" />
          </g>
          {/* Coiled rope bollard */}
          <rect x="90" y="54" width="11" height="17" rx="3" fill="#B58054" stroke={INK} strokeWidth="1.8" />
          <rect x="88" y="52" width="15" height="4.5" rx="2" fill="#C9976B" stroke={INK} strokeWidth="1.6" />
          <path d="M89 61 Q95.5 64 102 61 M89 65 Q95.5 68 102 65" fill="none" stroke="#F2E2C6" strokeWidth="2.4" strokeLinecap="round" />
          {/* Gleaming gem crate */}
          <rect x="33" y="49" width="32" height="23" rx="3" fill="#C9976B" stroke={INK} strokeWidth="1.9" />
          <line x1="33" y1="57" x2="65" y2="57" stroke={INK} strokeWidth="1.6" />
          <line x1="49" y1="49" x2="49" y2="72" stroke={INK} strokeWidth="1.6" />
          {/* Faceted pastel gem sticking out */}
          <polygon points="49,33 59,42 54,51 44,51 39,42" fill="#A6E4FF" stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
          <polygon points="49,33 54,42 49,51 44,42" fill="#DCF5FF" opacity="0.85" />
          <path d="M63 32l1.6 3.2 3.2 1.6-3.2 1.6-1.6 3.2-1.6-3.2-3.2-1.6 3.2-1.6z" fill="#FFFFFF" />
        </svg>
      );

    case 'taberna':
      return (
        <svg viewBox="0 0 180 108" className={`h-full w-full ${className}`} aria-hidden="true">
          <defs>
            <linearGradient id="tab-sky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#DCF5E8" />
              <stop offset="100%" stopColor="#F4FCF7" />
            </linearGradient>
          </defs>
          <rect width="180" height="108" rx="12" fill="url(#tab-sky)" />
          {/* Rolling grassy hill */}
          <ellipse cx="90" cy="94" rx="82" ry="18" fill="#BBE6CE" stroke={INK} strokeWidth="1.6" />
          <ellipse cx="90" cy="93" rx="60" ry="9" fill="#9ED4B7" opacity="0.5" />
          {/* Chimney & cozy smoke curl */}
          <rect x="115" y="21" width="13" height="22" rx="2" fill="#C9976B" stroke={INK} strokeWidth="1.8" />
          <rect x="113" y="19" width="17" height="5" rx="2" fill="#B07D52" stroke={INK} strokeWidth="1.6" />
          <path d="M122 17 c -4 -5 5 -8 1 -13" fill="none" stroke="#FFFFFF" strokeWidth="3.5" strokeLinecap="round" opacity="0.9" />
          <circle cx="129" cy="6" r="3" fill="#FFFFFF" opacity="0.8" />
          {/* Cottage walls */}
          <rect x="44" y="47" width="90" height="44" rx="4" fill="#FFF3DF" stroke={INK} strokeWidth="2" />
          {/* Timber beams */}
          <line x1="70" y1="47" x2="70" y2="91" stroke="#B58054" strokeWidth="3" />
          <line x1="112" y1="47" x2="112" y2="91" stroke="#B58054" strokeWidth="3" />
          <line x1="44" y1="68" x2="134" y2="68" stroke="#B58054" strokeWidth="2.5" />
          {/* Mint-shingled pitched roof */}
          <path d="M32 51 L89 19 L146 51 Z" fill="#78C79B" stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
          <g stroke="#569E77" strokeWidth="1.5" strokeLinecap="round" fill="none">
            <path d="M62 42 q 4 4 8 0 t 8 0 t 8 0 t 8 0 t 8 0" />
            <path d="M74 33 q 4 3 8 0 t 8 0 t 8 0" />
          </g>
          {/* Hanging barrel sign */}
          <line x1="134" y1="53" x2="148" y2="53" stroke={INK} strokeWidth="2" strokeLinecap="round" />
          <rect x="139" y="55" width="12" height="14" rx="4" fill="#C9976B" stroke={INK} strokeWidth="1.6" />
          <line x1="139" y1="60" x2="151" y2="60" stroke={INK} strokeWidth="1.2" />
          <line x1="139" y1="65" x2="151" y2="65" stroke={INK} strokeWidth="1.2" />
          {/* Warm glowing amber windows */}
          <g>
            <rect x="51" y="55" width="14" height="14" rx="3" fill="#FFD97D" stroke={INK} strokeWidth="1.7" />
            <line x1="58" y1="55" x2="58" y2="69" stroke={INK} strokeWidth="1.3" />
            <line x1="51" y1="62" x2="65" y2="62" stroke={INK} strokeWidth="1.3" />
          </g>
          <g>
            <rect x="115" y="55" width="14" height="14" rx="3" fill="#FFD97D" stroke={INK} strokeWidth="1.7" />
            <line x1="122" y1="55" x2="122" y2="69" stroke={INK} strokeWidth="1.3" />
            <line x1="115" y1="62" x2="129" y2="62" stroke={INK} strokeWidth="1.3" />
          </g>
          {/* Cozy arched wooden door */}
          <path d="M81 91 V71 a10 10 0 0 1 20 0 V91 Z" fill="#C9976B" stroke={INK} strokeWidth="2" />
          <circle cx="96" cy="80" r="2" fill="#F2D28B" stroke={INK} strokeWidth="1" />
          {/* Bonus mini treasure chest outside */}
          <rect x="27" y="77" width="18" height="13" rx="3" fill="#E0A96D" stroke={INK} strokeWidth="1.7" />
          <line x1="27" y1="83" x2="45" y2="83" stroke={INK} strokeWidth="1.5" />
          <rect x="34" y="81" width="4" height="4" rx="1" fill="#F2D28B" stroke={INK} strokeWidth="1.2" />
          {/* Cute pastel bush */}
          <circle cx="144" cy="86" r="8" fill="#8CD4AA" stroke={INK} strokeWidth="1.6" />
          <circle cx="151" cy="88" r="6" fill="#A4E2BD" stroke={INK} strokeWidth="1.5" />
        </svg>
      );

    case 'faro':
      return (
        <svg viewBox="0 0 180 108" className={`h-full w-full ${className}`} aria-hidden="true">
          <defs>
            <linearGradient id="far-sky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#E6DCFF" />
              <stop offset="68%" stopColor="#F6F1FF" />
              <stop offset="68%" stopColor="#C8E4FB" />
              <stop offset="100%" stopColor="#A6D1F4" />
            </linearGradient>
            <linearGradient id="far-beam" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#FFE98A" stopOpacity="0.82" />
              <stop offset="100%" stopColor="#FFE98A" stopOpacity="0" />
            </linearGradient>
          </defs>
          <rect width="180" height="108" rx="12" fill="url(#far-sky)" />
          {/* Soft golden light beam cone */}
          <polygon points="88,24 176,4 176,48" fill="url(#far-beam)" />
          <polygon points="82,24 4,8 4,40" fill="url(#far-beam)" opacity="0.35" />
          {/* Tiny seagulls */}
          <g fill="none" stroke={INK} strokeWidth="1.5" strokeLinecap="round" opacity="0.7">
            <path d="M27 24 q 4 -4 8 0 q 4 -4 8 0" />
            <path d="M132 16 q 3 -3 6 0 q 3 -3 6 0" />
          </g>
          {/* Pastel sea ripples */}
          <g stroke="#E9F5FF" strokeWidth="1.6" fill="none" strokeLinecap="round">
            <path d="M14 87 q 7 -3 14 0 t 14 0" />
            <path d="M130 92 q 8 -3 16 0" />
          </g>
          {/* Cliff island */}
          <path d="M36 96 Q50 68 85 70 Q122 69 144 96 Z" fill="#D5C6ED" stroke={INK} strokeWidth="2" />
          <path d="M44 92 Q66 74 96 76 Q118 77 132 92 Z" fill="#E6DDF7" opacity="0.6" />
          {/* Candy-striped lavender-and-cream lighthouse tower */}
          <path d="M72 78 L77 32 L95 32 L100 78 Z" fill="#FFF8EE" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
          {/* Lavender stripes */}
          <path d="M75.5 47 L96.5 47 L97.5 56 L74.5 56 Z" fill="#B08CE8" stroke={INK} strokeWidth="1.4" />
          <path d="M73.5 64 L98.5 64 L99.4 73 L72.6 73 Z" fill="#B08CE8" stroke={INK} strokeWidth="1.4" />
          {/* Lantern room & dome */}
          <rect x="74" y="29" width="24" height="4.5" rx="2" fill="#906CC9" stroke={INK} strokeWidth="1.6" />
          <rect x="79" y="19" width="14" height="10" rx="2" fill="#FFF0A6" stroke={INK} strokeWidth="1.8" />
          <circle cx="86" cy="24" r="3.5" fill="#FFFFFF" />
          <path d="M76 20 Q86 9 96 20 Z" fill="#9F78DC" stroke={INK} strokeWidth="1.9" strokeLinejoin="round" />
          <circle cx="86" cy="11" r="2.2" fill="#F2D28B" stroke={INK} strokeWidth="1.3" />
          {/* Cute doorway */}
          <path d="M82 78 V70 a4 4 0 0 1 8 0 V78 Z" fill="#C9976B" stroke={INK} strokeWidth="1.5" />
          {/* Cozy keeper bush */}
          <circle cx="62" cy="80" r="7" fill="#A5DEBD" stroke={INK} strokeWidth="1.6" />
          <circle cx="110" cy="80" r="6" fill="#A5DEBD" stroke={INK} strokeWidth="1.6" />
        </svg>
      );
  }
};

/** Ink-outlined wooden token SVG emblem */
export const TokenIcon: React.FC<{ token: TokenId; className?: string }> = ({
  token,
  className = 'h-7 w-7',
}) => {
  switch (token) {
    case 'ladron':
      return (
        <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
          {/* Fox ears */}
          <polygon points="8,18 11,6 19,14" fill="#F29B61" stroke={INK} strokeWidth="2.1" strokeLinejoin="round" />
          <polygon points="32,18 29,6 21,14" fill="#F29B61" stroke={INK} strokeWidth="2.1" strokeLinejoin="round" />
          {/* Fox head */}
          <path d="M7 22 Q20 10 33 22 Q29 33 20 35 Q11 33 7 22 Z" fill="#F7A972" stroke={INK} strokeWidth="2.1" strokeLinejoin="round" />
          {/* Cream mask cheeks */}
          <path d="M8 23 Q15 24 20 34 Q12 31 8 23 Z" fill="#FFF4E6" />
          <path d="M32 23 Q25 24 20 34 Q28 31 32 23 Z" fill="#FFF4E6" />
          {/* Bandit eye mask */}
          <rect x="10" y="18.5" width="20" height="6.5" rx="3.2" fill="#4A3B4C" />
          <circle cx="15.5" cy="21.8" r="1.8" fill="#FFF4E6" />
          <circle cx="24.5" cy="21.8" r="1.8" fill="#FFF4E6" />
          <circle cx="20" cy="30" r="2.1" fill={INK} />
        </svg>
      );

    case 'guardia':
      return (
        <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
          <path
            d="M20 5 L33 10 V20 C33 28 27 33 20 36 C13 33 7 28 7 20 V10 Z"
            fill="#8FC4F0"
            stroke={INK}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path
            d="M20 9 L29 12.6 V20 C29 25.7 25 29.5 20 32 C15 29.5 11 25.7 11 20 V12.6 Z"
            fill="#CDE8FF"
            stroke={INK}
            strokeWidth="1.4"
          />
          <path d="M20 12 V29 M13 19 H27" stroke="#5389B8" strokeWidth="3" strokeLinecap="round" />
          <circle cx="20" cy="19" r="3" fill="#F2D28B" stroke={INK} strokeWidth="1.5" />
        </svg>
      );

    case 'bomba':
      return (
        <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
          {/* Fuse & spark */}
          <path d="M23 12 Q26 6 31 8" fill="none" stroke="#C9976B" strokeWidth="2.6" strokeLinecap="round" />
          <polygon points="32,3 33.8,6.5 37.5,7 34.5,9.6 35.5,13 32,11 28.5,13 29.5,9.6 26.5,7 30.2,6.5" fill="#F7C948" stroke={INK} strokeWidth="1.2" />
          {/* Cap */}
          <rect x="15.5" y="10.5" width="9" height="5" rx="1.8" fill="#B5727B" stroke={INK} strokeWidth="1.8" />
          {/* Round body */}
          <circle cx="20" cy="24.5" r="11.2" fill="#5D4B61" stroke={INK} strokeWidth="2.2" />
          <path d="M13 21 a7.5 7.5 0 0 1 6 -5" fill="none" stroke="#A794AD" strokeWidth="2.8" strokeLinecap="round" />
          <circle cx="27" cy="29" r="1.8" fill="#8C7891" opacity="0.7" />
        </svg>
      );

    case 'espia':
      return (
        <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
          {/* Owl ear tufts */}
          <polygon points="10,16 12,7 18,12" fill="#A98CD9" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
          <polygon points="30,16 28,7 22,12" fill="#A98CD9" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
          {/* Body */}
          <ellipse cx="20" cy="23" rx="12" ry="12.5" fill="#BFA4EC" stroke={INK} strokeWidth="2.1" />
          {/* Belly */}
          <ellipse cx="20" cy="29" rx="7" ry="5.5" fill="#F3ECFF" />
          {/* Big spying glasses/eyes */}
          <circle cx="15" cy="19.5" r="5" fill="#FFFFFF" stroke={INK} strokeWidth="1.9" />
          <circle cx="25" cy="19.5" r="5" fill="#FFFFFF" stroke={INK} strokeWidth="1.9" />
          <circle cx="16.2" cy="19.8" r="2.2" fill={INK} />
          <circle cx="26.2" cy="19.8" r="2.2" fill={INK} />
          {/* Cute beak */}
          <polygon points="20,21.5 17.5,25.5 22.5,25.5" fill="#F2D28B" stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
        </svg>
      );

    case 'rey':
      return (
        <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
          <path
            d="M7 29 L5 13 L14 20 L20 9 L26 20 L35 13 L33 29 Z"
            fill="#F7CF63"
            stroke={INK}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <rect x="7" y="27" width="26" height="6" rx="2.5" fill="#E6B23D" stroke={INK} strokeWidth="2" />
          <circle cx="20" cy="21" r="2.5" fill="#F08CA5" stroke={INK} strokeWidth="1.3" />
          <circle cx="12.5" cy="23" r="1.8" fill="#8CCCF7" stroke={INK} strokeWidth="1.2" />
          <circle cx="27.5" cy="23" r="1.8" fill="#8EE0B0" stroke={INK} strokeWidth="1.2" />
          <circle cx="20" cy="8.5" r="2.3" fill="#FFF3C4" stroke={INK} strokeWidth="1.4" />
        </svg>
      );
  }
};
