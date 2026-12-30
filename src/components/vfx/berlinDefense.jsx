import { useId } from 'react';
import './vfxPackA.css';
import { cellToSvgCenter, cellToSvgRect, isValidCell } from './vfxCoords.js';

const SLASH_LEN = 156;

const QUEEN_SPARKS_6 = [
  { dx: -56, dy: -52, color: '#93c5fd' },
  { dx: 56, dy: 52, color: '#f8fafc' },
  { dx: 54, dy: -54, color: '#60a5fa' },
  { dx: -54, dy: 54, color: '#fca5a5' },
  { dx: 0, dy: -58, color: '#e0f2fe' },
  { dx: 0, dy: 58, color: '#3b82f6' },
];

const QUEEN_SPARKS_4 = QUEEN_SPARKS_6.slice(0, 4);

/**
 * Berlin Defense (Берлинская защита, blue #3b82f6, ~780ms):
 * 1) Soft blue vertical spawn beams on the 4 new bishops (spawnedCells).
 * 2) Near-simultaneous sharp glowing diagonal slashes/crosshairs slicing through
 *    every destroyed enemy queen (destroyedCells) with flying sparks.
 */
export function BerlinDefenseVfx({ vfxData, isFlipped }) {
  const beamGradId = useId();
  const coreGradId = useId();

  const rawSpawned = (vfxData?.spawnedCells ?? []).filter(isValidCell);
  const destroyed = (vfxData?.destroyedCells ?? []).filter(isValidCell);
  const spawned =
    rawSpawned.length > 0 || destroyed.length > 0
      ? rawSpawned
      : (vfxData?.affectedCells ?? []).filter(isValidCell);

  if (spawned.length === 0 && destroyed.length === 0) return null;

  const sparkPreset = destroyed.length > 2 ? QUEEN_SPARKS_4 : QUEEN_SPARKS_6;

  return (
    <g>
      <defs>
        <linearGradient id={beamGradId} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.54" />
          <stop offset="55%" stopColor="#60a5fa" stopOpacity="0.24" />
          <stop offset="100%" stopColor="#93c5fd" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={coreGradId} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0%" stopColor="#e0f2fe" stopOpacity="0.82" />
          <stop offset="50%" stopColor="#93c5fd" stopOpacity="0.34" />
          <stop offset="100%" stopColor="#93c5fd" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Part 1: Soft blue vertical spawn beams on newly spawned bishops */}
      {spawned.map((cell, idx) => {
        const center = cellToSvgCenter(cell, isFlipped);
        const rect = cellToSvgRect(cell, isFlipped);
        const delayMs = Math.min(idx * 30, 90);

        return (
          <g key={`berlin-bishop-${cell.row}-${cell.col}-${idx}`}>
            {/* Vertical translucent blue light beam anchored at cell base */}
            <g transform={`translate(${center.x}, ${rect.y + 92})`}>
              <rect
                x="-32"
                y="-196"
                width="64"
                height="196"
                rx="8"
                fill={`url(#${beamGradId})`}
                style={{ animationDelay: `${delayMs}ms` }}
                className="vfx-pa-berlin-beam"
              />
              <rect
                x="-7"
                y="-168"
                width="14"
                height="168"
                rx="4"
                fill={`url(#${coreGradId})`}
                style={{ animationDelay: `${delayMs + 20}ms` }}
                className="vfx-pa-berlin-beam"
              />
            </g>

            {/* Bishop cell glow & crisp expanding spawn ring */}
            <g transform={`translate(${center.x}, ${center.y})`}>
              <rect
                x="-44"
                y="-44"
                width="88"
                height="88"
                rx="8"
                fill="#3b82f6"
                fillOpacity="0.22"
                stroke="#93c5fd"
                strokeWidth="3"
                style={{ animationDelay: `${delayMs}ms` }}
                className="vfx-pa-berlin-cell"
              />
              <circle
                cx="0"
                cy="0"
                r="22"
                fill="none"
                stroke="#60a5fa"
                strokeWidth="4.5"
                style={{ animationDelay: `${delayMs + 35}ms` }}
                className="vfx-pa-berlin-ring"
              />
            </g>
          </g>
        );
      })}

      {/* Part 2: Sharp glowing diagonal slashes/crosshairs slicing through destroyed enemy queens */}
      {destroyed.map((cell, idx) => {
        const { x, y } = cellToSvgCenter(cell, isFlipped);
        const baseDelayMs = Math.min(25 + idx * 35, 130);
        const slash1Delay = baseDelayMs + 45;
        const slash2Delay = baseDelayMs + 95;

        return (
          <g
            key={`berlin-queen-${cell.row}-${cell.col}-${idx}`}
            transform={`translate(${x}, ${y})`}
          >
            {/* Tactical targeting crosshair lock */}
            <g
              style={{ animationDelay: `${baseDelayMs}ms` }}
              className="vfx-pa-berlin-crosshair"
            >
              <polygon
                points="0,-38 38,0 0,38 -38,0"
                fill="#3b82f6"
                fillOpacity="0.16"
                stroke="#60a5fa"
                strokeWidth="3"
              />
              <line x1="-46" y1="0" x2="-24" y2="0" stroke="#e0f2fe" strokeWidth="2.5" />
              <line x1="24" y1="0" x2="46" y2="0" stroke="#e0f2fe" strokeWidth="2.5" />
              <line x1="0" y1="-46" x2="0" y2="-24" stroke="#e0f2fe" strokeWidth="2.5" />
              <line x1="0" y1="24" x2="0" y2="46" stroke="#e0f2fe" strokeWidth="2.5" />
            </g>

            {/* Elimination shock ring */}
            <circle
              cx="0"
              cy="0"
              r="22"
              fill="none"
              stroke="#ef4444"
              strokeOpacity="0.88"
              strokeWidth="5"
              style={{ animationDelay: `${slash1Delay + 40}ms` }}
              className="vfx-pa-berlin-kill-ring"
            />

            {/* Diagonal slash 1 (top-left -> bottom-right) */}
            <line
              x1="-55"
              y1="-55"
              x2="55"
              y2="55"
              stroke="#3b82f6"
              strokeOpacity="0.92"
              strokeWidth="10"
              strokeLinecap="round"
              strokeDasharray={SLASH_LEN}
              style={{ '--vfx-dash': SLASH_LEN, animationDelay: `${slash1Delay}ms` }}
              className="vfx-pa-berlin-slash"
            />
            <line
              x1="-55"
              y1="-55"
              x2="55"
              y2="55"
              stroke="#f8fafc"
              strokeWidth="3.5"
              strokeLinecap="round"
              strokeDasharray={SLASH_LEN}
              style={{ '--vfx-dash': SLASH_LEN, animationDelay: `${slash1Delay}ms` }}
              className="vfx-pa-berlin-slash"
            />

            {/* Diagonal slash 2 (top-right -> bottom-left) */}
            <line
              x1="55"
              y1="-55"
              x2="-55"
              y2="55"
              stroke="#60a5fa"
              strokeOpacity="0.92"
              strokeWidth="10"
              strokeLinecap="round"
              strokeDasharray={SLASH_LEN}
              style={{ '--vfx-dash': SLASH_LEN, animationDelay: `${slash2Delay}ms` }}
              className="vfx-pa-berlin-slash"
            />
            <line
              x1="55"
              y1="-55"
              x2="-55"
              y2="55"
              stroke="#f8fafc"
              strokeWidth="3.5"
              strokeLinecap="round"
              strokeDasharray={SLASH_LEN}
              style={{ '--vfx-dash': SLASH_LEN, animationDelay: `${slash2Delay}ms` }}
              className="vfx-pa-berlin-slash"
            />

            {/* Flying diagonal sparks */}
            {sparkPreset.map((sp, spIdx) => (
              <polygon
                key={`q-sp-${spIdx}`}
                points="0,-5 3.5,0 0,5 -3.5,0"
                fill={sp.color}
                style={{
                  '--vfx-dx': `${sp.dx}px`,
                  '--vfx-dy': `${sp.dy}px`,
                  animationDelay: `${slash1Delay + 35 + spIdx * 15}ms`,
                }}
                className="vfx-pa-berlin-spark"
              />
            ))}
          </g>
        );
      })}
    </g>
  );
}
