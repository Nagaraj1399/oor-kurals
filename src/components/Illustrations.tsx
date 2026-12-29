import React from 'react';
import { LANGUAGE_BY_CODE, type LanguageCode } from '../../shared/constants.ts';

/**
 * Distinct, harmonised 4px accent edge colours for each of the 23 Indian languages.
 */
export const LANGUAGE_EDGE_COLORS: Record<LanguageCode, string> = {
  'ta-IN': '#1D6B5E',
  'hi-IN': '#D48A1A',
  'te-IN': '#2E5C8A',
  'ml-IN': '#5C4B8A',
  'kn-IN': '#A85C24',
  'en-IN': '#1D3A36',
  'bn-IN': '#2B6E4F',
  'mr-IN': '#B36B1E',
  'gu-IN': '#3A6B7C',
  'pa-IN': '#8A5A19',
  'od-IN': '#6A4C7A',
  'as-IN': '#2F6644',
  'ur-IN': '#265369',
  'ne-IN': '#4B6B3B',
  'kok-IN': '#9E5A38',
  'ks-IN': '#4E5B88',
  'sd-IN': '#874D5E',
  'sa-IN': '#7A5D28',
  'sat-IN': '#4E6B42',
  'mni-IN': '#386375',
  'brx-IN': '#755330',
  'mai-IN': '#614873',
  'doi-IN': '#3B5E54',
};

export function getLanguageEdgeColor(code: LanguageCode): string {
  return LANGUAGE_EDGE_COLORS[code] || '#1D3A36';
}

/**
 * Bespoke layered SVG Indian street at dusk:
 * uneven house fronts, trees, rooftop water tanks, overhead wires,
 * balcony with washing, street lamp, golden lit windows (80ms stagger once),
 * and coloured voice trails converging down toward the overlapped center mic.
 * Sized 80-110px tall on mobile, taller on tablet/desktop.
 */
export const IndianStreetDuskSvg: React.FC<{ className?: string }> = ({ className = '' }) => {
  const litWindows: Array<{ x: number; y: number; w: number; h: number; idx: number }> = [
    { x: 34, y: 120, w: 18, h: 24, idx: 0 },
    { x: 64, y: 120, w: 18, h: 24, idx: 1 },
    { x: 136, y: 98, w: 20, h: 22, idx: 2 },
    { x: 170, y: 98, w: 20, h: 22, idx: 3 },
    { x: 146, y: 136, w: 22, h: 20, idx: 4 },
    { x: 252, y: 78, w: 18, h: 24, idx: 5 },
    { x: 282, y: 78, w: 18, h: 24, idx: 6 },
    { x: 252, y: 122, w: 20, h: 22, idx: 7 },
    { x: 444, y: 102, w: 20, h: 24, idx: 8 },
    { x: 478, y: 102, w: 20, h: 24, idx: 9 },
    { x: 564, y: 86, w: 18, h: 22, idx: 10 },
    { x: 596, y: 86, w: 18, h: 22, idx: 11 },
    { x: 572, y: 126, w: 24, h: 20, idx: 12 },
    { x: 668, y: 116, w: 18, h: 24, idx: 13 },
    { x: 700, y: 116, w: 18, h: 24, idx: 14 },
  ];

  return (
    <svg
      viewBox="0 0 760 192"
      className={`w-full h-[96px] sm:h-[148px] md:h-[178px] block select-none ${className}`}
      role="img"
      aria-label="Layered illustration of an Indian residential street at dusk with golden lit windows, rooftop water tanks, overhead wires, trees, street lamp, and voice trails converging into the microphone"
      preserveAspectRatio="xMidYMax slice"
    >
      {/* Distant low skyline layer */}
      <rect x="0" y="132" width="760" height="60" fill="#122926" />
      <rect x="88" y="106" width="54" height="86" fill="#102522" />
      <rect x="498" y="102" width="66" height="90" fill="#102522" />

      {/* Overhead utility poles and sagging street wires */}
      <line x1="108" y1="68" x2="108" y2="186" stroke="#0C1C1A" strokeWidth="2.5" />
      <line x1="636" y1="62" x2="636" y2="186" stroke="#0C1C1A" strokeWidth="2.5" />
      <path d="M 0 76 Q 54 90 108 74" stroke="#2D524C" strokeWidth="1.2" fill="none" opacity="0.85" />
      <path d="M 108 74 Q 260 102 417 66" stroke="#2D524C" strokeWidth="1.2" fill="none" opacity="0.85" />
      <path d="M 108 82 Q 262 110 417 72" stroke="#2D524C" strokeWidth="1" fill="none" opacity="0.65" />
      <path d="M 417 66 Q 526 96 636 68" stroke="#2D524C" strokeWidth="1.2" fill="none" opacity="0.85" />
      <path d="M 636 68 Q 698 86 760 72" stroke="#2D524C" strokeWidth="1.2" fill="none" opacity="0.85" />

      {/* House 1 (left, pitched tiled roof) */}
      <polygon points="10,104 60,72 110,104" fill="#112623" />
      <rect x="16" y="104" width="88" height="82" fill="#152F2B" />
      <rect x="50" y="155" width="20" height="31" rx="2" fill="#0E201D" />

      {/* House 2 (flat terrace + rooftop water tank) */}
      <rect x="148" y="64" width="3" height="16" fill="#0E201D" />
      <rect x="175" y="64" width="3" height="16" fill="#0E201D" />
      <rect x="142" y="40" width="42" height="26" rx="4" fill="#0F2320" />
      <rect x="140" y="46" width="46" height="3" fill="#1D3A36" />
      <rect x="140" y="54" width="46" height="3" fill="#1D3A36" />
      <rect x="155" y="36" width="16" height="5" rx="2" fill="#152F2B" />
      <rect x="112" y="80" width="106" height="106" fill="#132A27" />
      <rect x="112" y="74" width="106" height="6" fill="#0F221F" />
      <rect x="122" y="74" width="14" height="4" fill="#1D3A36" />
      <rect x="192" y="74" width="14" height="4" fill="#1D3A36" />

      {/* House 3 (2-storey with balcony & washing line) */}
      <rect x="228" y="56" width="104" height="130" fill="#16312D" />
      <rect x="224" y="52" width="112" height="7" fill="#0F221F" />
      <rect x="236" y="108" width="88" height="5" fill="#0D1F1C" />
      <rect x="240" y="96" width="80" height="2" fill="#254A44" />
      {[240, 256, 272, 288, 304, 318].map((rx) => (
        <rect key={rx} x={rx} y="96" width="2" height="12" fill="#254A44" />
      ))}
      <path d="M 242 92 Q 280 99 318 91" stroke="#EEF1EC" strokeWidth="1.2" fill="none" opacity="0.7" />
      <rect x="250" y="94" width="11" height="13" rx="1" fill="#EEF1EC" opacity="0.75" />
      <rect x="266" y="96" width="14" height="11" rx="1" fill="#F2B632" opacity="0.8" />
      <rect x="286" y="95" width="9" height="14" rx="1" fill="#D5DED6" opacity="0.68" />
      <rect x="300" y="93" width="12" height="12" rx="1" fill="#EEF1EC" opacity="0.62" />

      {/* Leafy trees */}
      <rect x="358" y="132" width="12" height="54" fill="#0D1F1C" />
      <circle cx="364" cy="108" r="28" fill="#112623" />
      <circle cx="342" cy="118" r="20" fill="#142C28" />
      <circle cx="385" cy="119" r="21" fill="#142C28" />
      <circle cx="364" cy="88" r="20" fill="#152F2B" />

      {/* Right small tree */}
      <rect x="734" y="144" width="8" height="42" fill="#0D1F1C" />
      <circle cx="738" cy="130" r="19" fill="#122724" />
      <circle cx="724" cy="138" r="14" fill="#142C28" />

      {/* Street lamp + soft flat warm cone */}
      <polygon points="416,66 382,186 450,186" fill="#F2B632" opacity="0.12" />
      <rect x="415" y="64" width="4" height="122" fill="#0C1C1A" />
      <path d="M 417 64 Q 417 54 429 54 L 434 54" stroke="#0C1C1A" strokeWidth="3.5" fill="none" />
      <rect x="427" y="56" width="12" height="5" rx="2.5" fill="#F2B632" />

      {/* House 4 (verandah + arch) */}
      <rect x="432" y="88" width="96" height="98" fill="#152F2B" />
      <polygon points="428,88 480,64 532,88" fill="#102421" />
      <path d="M 468 186 L 468 153 Q 480 141 492 153 L 492 186 Z" fill="#0E201D" />

      {/* House 5 (terrace + second rooftop water tank) */}
      <rect x="536" y="64" width="96" height="122" fill="#122724" />
      <rect x="546" y="54" width="44" height="10" fill="#152F2B" />
      {/* Second rooftop water tank */}
      <rect x="598" y="42" width="26" height="22" rx="3" fill="#0E211E" />
      <rect x="596" y="48" width="30" height="2.5" fill="#1D3A36" />
      <rect x="605" y="38" width="12" height="4" rx="1.5" fill="#152F2B" />

      {/* House 6 (right low front) */}
      <rect x="644" y="96" width="96" height="90" fill="#16312D" />
      <rect x="640" y="92" width="104" height="6" fill="#0F221F" />
      <rect x="684" y="153" width="22" height="33" rx="2" fill="#0E201D" />

      {/* Golden lit windows (staggered 80ms apart, once) */}
      {litWindows.map((win) => (
        <g key={`win-${win.idx}`}>
          <rect x={win.x} y={win.y} width={win.w} height={win.h} rx="2" fill="#0D1F1C" />
          <rect
            x={win.x + 2}
            y={win.y + 2}
            width={win.w - 4}
            height={win.h - 4}
            rx="1.5"
            fill="#F2B632"
            className="dusk-window-lit"
            style={{ ['--win-idx' as string]: win.idx }}
          />
          <line
            x1={win.x + win.w / 2}
            y1={win.y + 2}
            x2={win.x + win.w / 2}
            y2={win.y + win.h - 2}
            stroke="#152E2A"
            strokeWidth="1.2"
          />
          <line
            x1={win.x + 2}
            y1={win.y + win.h / 2}
            x2={win.x + win.w - 2}
            y2={win.y + win.h / 2}
            stroke="#152E2A"
            strokeWidth="1.2"
          />
        </g>
      ))}

      {/* Voice trails flowing from golden windows and converging into center microphone at bottom */}
      <path
        d="M 158 110 C 215 126, 300 156, 380 188"
        stroke="#F2B632"
        strokeWidth="2.4"
        strokeLinecap="round"
        fill="none"
        className="hero-voice-trail"
        style={{ ['--trail-idx' as string]: 0 }}
      />
      <path
        d="M 272 98 C 312 132, 344 156, 380 188"
        stroke="#7CC6B6"
        strokeWidth="2.2"
        strokeLinecap="round"
        fill="none"
        className="hero-voice-trail"
        style={{ ['--trail-idx' as string]: 1 }}
      />
      <path
        d="M 486 114 C 446 138, 412 162, 380 188"
        stroke="#F2B632"
        strokeWidth="2.4"
        strokeLinecap="round"
        fill="none"
        className="hero-voice-trail"
        style={{ ['--trail-idx' as string]: 2 }}
      />
      <path
        d="M 592 108 C 536 136, 456 164, 380 188"
        stroke="#E6C97A"
        strokeWidth="2.1"
        strokeLinecap="round"
        fill="none"
        className="hero-voice-trail"
        style={{ ['--trail-idx' as string]: 3 }}
      />

      {/* Street ground baseline */}
      <rect x="0" y="185" width="760" height="7" fill="#0D1E1C" />
    </svg>
  );
};

/**
 * Distinct original SVG for "My street": multi-language voices joining into one sheet.
 */
export const MergedVoicesIllustration: React.FC<{ className?: string }> = ({
  className = 'w-20 h-16 shrink-0',
}) => (
  <svg viewBox="0 0 96 72" className={className} fill="none" aria-hidden="true">
    <path d="M 8 16 C 28 16, 36 30, 52 33" stroke="#1D6B5E" strokeWidth="3.2" strokeLinecap="round" />
    <path d="M 8 36 C 28 36, 36 36, 52 36" stroke="#D48A1A" strokeWidth="3.2" strokeLinecap="round" />
    <path d="M 8 56 C 28 56, 36 42, 52 39" stroke="#2E5C8A" strokeWidth="3.2" strokeLinecap="round" />
    <circle cx="8" cy="16" r="4" fill="#1D6B5E" />
    <circle cx="8" cy="36" r="4" fill="#F2B632" stroke="#1D3A36" strokeWidth="1.5" />
    <circle cx="8" cy="56" r="4" fill="#2E5C8A" />
    <rect x="52" y="12" width="36" height="48" rx="5" fill="#FFFEFA" stroke="#1D3A36" strokeWidth="2.2" />
    <rect x="58" y="21" width="16" height="3.5" rx="1.5" fill="#F2B632" />
    <rect x="58" y="30" width="24" height="3" rx="1.5" fill="#1D3A36" />
    <rect x="58" y="38" width="24" height="3" rx="1.5" fill="#1D3A36" />
    <rect x="58" y="46" width="18" height="3" rx="1.5" fill="#49635B" />
  </svg>
);

/**
 * Distinct original SVG for "An unsafe place": lit street lamp over a shielded footpath.
 */
export const UnsafePlaceIllustration: React.FC<{ className?: string }> = ({
  className = 'w-14 h-14 shrink-0',
}) => (
  <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
    <polygon points="32,18 14,56 50,56" fill="#F2B632" opacity="0.28" />
    <path d="M 20 56 L 20 16 Q 20 10 28 10 L 34 10" stroke="#1D3A36" strokeWidth="3.2" strokeLinecap="round" />
    <rect x="28" y="12" width="11" height="5" rx="2.5" fill="#F2B632" stroke="#1D3A36" strokeWidth="1.6" />
    <path
      d="M 42 32 L 52 36 L 52 44 C 52 50 47 54 42 56 C 37 54 32 50 32 44 L 32 36 Z"
      fill="#FFFEFA"
      stroke="#1D3A36"
      strokeWidth="2.2"
      strokeLinejoin="round"
    />
    <path d="M 38 44 L 41 47 L 47 40" stroke="#1D3A36" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    <line x1="10" y1="56" x2="54" y2="56" stroke="#1D3A36" strokeWidth="2.2" strokeLinecap="round" />
  </svg>
);

/**
 * Distinct original SVG for "I lost money to fraud": phone handset + urgent alert shield.
 */
export const FraudAlertIllustration: React.FC<{ className?: string }> = ({
  className = 'w-14 h-14 shrink-0',
}) => (
  <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
    <rect x="14" y="10" width="28" height="44" rx="5" fill="#FFFEFA" stroke="#1D3A36" strokeWidth="2.2" />
    <line x1="23" y1="16" x2="33" y2="16" stroke="#1D3A36" strokeWidth="2" strokeLinecap="round" />
    <rect x="20" y="23" width="16" height="10" rx="2" fill="#F2B632" />
    <line x1="20" y1="39" x2="36" y2="39" stroke="#1D3A36" strokeWidth="2.2" strokeLinecap="round" />
    <line x1="20" y1="45" x2="31" y2="45" stroke="#49635B" strokeWidth="2.2" strokeLinecap="round" />
    <circle cx="46" cy="44" r="11" fill="#1D3A36" />
    <line x1="46" y1="38.5" x2="46" y2="45.5" stroke="#F2B632" strokeWidth="2.6" strokeLinecap="round" />
    <circle cx="46" cy="49.5" r="1.5" fill="#F2B632" />
  </svg>
);

/**
 * True 64px SVG progress ring for speaker approval (only rendered when actual denominator > 0).
 */
export const ApprovalRingSvg: React.FC<{
  approved: number;
  total: number;
  label: string;
}> = ({ approved, total, label }) => {
  if (total <= 0) return null;
  const size = 64;
  const strokeWidth = 6;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const ratio = Math.min(1, Math.max(0, approved / total));
  const dashOffset = circumference * (1 - ratio);

  return (
    <div className="flex items-center gap-4">
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="w-16 h-16 shrink-0"
        role="img"
        aria-label={label}
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#D5DED6"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={ratio >= 1 ? '#1D3A36' : '#F2B632'}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          className="approval-ring-progress"
        />
        <text
          x={size / 2}
          y={size / 2 + 5}
          textAnchor="middle"
          fill="#1D3A36"
          fontSize="15"
          fontWeight="700"
        >
          {approved}/{total}
        </text>
      </svg>
      <p className="text-[26px] leading-tight font-bold text-[#1D3A36] tabular-nums">
        {label}
      </p>
    </div>
  );
};

/**
 * Coloured SVG lines running ONLY from included voices' languages into one sheet of paper (600ms).
 */
export const PetitionMergeGraphic: React.FC<{
  languages: LanguageCode[];
  replayKey: number;
}> = ({ languages, replayKey }) => {
  const uniqueLangs = languages.length > 0 ? languages.slice(0, 6) : (['en-IN'] as LanguageCode[]);
  const count = uniqueLangs.length;
  const width = 560;
  const height = 74;
  const targetX = width / 2;
  const targetY = height - 4;

  return (
    <div key={replayKey} className="w-full no-print" aria-hidden="true">
      <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3 mb-1">
        {uniqueLangs.map((code) => {
          const info = LANGUAGE_BY_CODE[code];
          const color = getLanguageEdgeColor(code);
          return (
            <span
              key={code}
              className={`inline-flex items-center gap-1.5 text-sm font-bold text-[#1D3A36] px-2.5 py-1 rounded-md bg-[#FFFEFA] border border-[#D5DED6] ${
                info?.scriptClass || ''
              }`}
              style={{ borderInlineStartWidth: '4px', borderInlineStartColor: color }}
            >
              {info ? info.native : code}
            </span>
          );
        })}
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-14 sm:h-16 block"
        preserveAspectRatio="none"
      >
        {uniqueLangs.map((code, idx) => {
          const spreadX =
            count === 1
              ? width / 2
              : 60 + (idx * (width - 120)) / (count - 1);
          const color = getLanguageEdgeColor(code);
          const d = `M ${spreadX} 4 C ${spreadX} ${height * 0.58}, ${targetX} ${height * 0.42}, ${targetX} ${targetY}`;
          return (
            <path
              key={`${code}-${idx}`}
              d={d}
              fill="none"
              stroke={color}
              strokeWidth="3.2"
              strokeLinecap="round"
              className="petition-merge-line"
              style={{ ['--line-idx' as string]: idx }}
            />
          );
        })}
        <circle cx={targetX} cy={targetY - 2} r="5" fill="#1D3A36" />
      </svg>
    </div>
  );
};
