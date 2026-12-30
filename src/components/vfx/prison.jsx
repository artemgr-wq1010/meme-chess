import { useId } from 'react';
import './vfxPackA.css';
import { cellToSvgCenter, isValidCell } from './vfxCoords.js';

const BAR_X_POSITIONS = [-30, -10, 10, 30];

const LOCK_SPARKS = [
  { dx: -34, dy: -16 },
  { dx: 34, dy: -16 },
  { dx: -40, dy: 12 },
  { dx: 40, dy: 12 },
];

/**
 * Prison (Плен, purple #a855f7, ~700ms):
 * Over target cell (vfxData.to / affectedCells[0]):
 * 1) Purple targeting outline snaps onto target cell first.
 * 2) Dark-metallic vertical prison bars slam down sharply from top.
 * 3) Bars snap shut with a crisp purple lock pulse and latch sparks.
 */
export function PrisonVfx({ vfxData, isFlipped }) {
  const clipId = useId();
  const target = isValidCell(vfxData?.to)
    ? vfxData.to
    : (vfxData?.affectedCells ?? []).find(isValidCell);

  if (!target) return null;

  const { x, y } = cellToSvgCenter(target, isFlipped);

  return (
    <g transform={`translate(${x}, ${y})`}>
      <defs>
        <clipPath id={clipId}>
          <rect x="-48" y="-68" width="96" height="116" rx="6" />
        </clipPath>
      </defs>

      {/* Phase 1: Purple tactical targeting outline */}
      <g className="vfx-pa-prison-reticle">
        <rect
          x="-46"
          y="-46"
          width="92"
          height="92"
          rx="8"
          fill="#a855f7"
          fillOpacity="0.16"
          stroke="#a855f7"
          strokeWidth="3.5"
          strokeDasharray="16 10"
        />
        {/* Crisp minimalist corner brackets */}
        <path
          d="M-46 -28 V-46 H-28 M28 -46 H46 V-28 M46 28 V46 H28 M-28 46 H-46 V28"
          fill="none"
          stroke="#e9d5ff"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
      </g>

      {/* Phase 2: Dark-metallic vertical prison bars slamming sharply from top */}
      <g clipPath={`url(#${clipId})`}>
        <g className="vfx-pa-prison-bars">
          {/* Top lock crossbar */}
          <rect
            x="-42"
            y="-44"
            width="84"
            height="7"
            rx="2"
            fill="#27272a"
            stroke="#71717a"
            strokeWidth="1.5"
          />

          {/* Four dark-metallic vertical bars with slim specular edges */}
          {BAR_X_POSITIONS.map((bx) => (
            <g key={`bar-${bx}`}>
              <rect
                x={bx - 3.5}
                y="-42"
                width="7"
                height="84"
                rx="1.5"
                fill="#18181b"
                stroke="#52525b"
                strokeWidth="1.5"
              />
              <line
                x1={bx - 1.5}
                y1="-40"
                x2={bx - 1.5}
                y2="40"
                stroke="#a1a1aa"
                strokeOpacity="0.72"
                strokeWidth="1.5"
              />
            </g>
          ))}

          {/* Bottom lock crossbar */}
          <rect
            x="-42"
            y="37"
            width="84"
            height="7"
            rx="2"
            fill="#27272a"
            stroke="#a855f7"
            strokeOpacity="0.85"
            strokeWidth="1.5"
          />
        </g>
      </g>

      {/* Phase 3: Lock pulse when bars snap shut */}
      <rect
        x="-44"
        y="37"
        width="88"
        height="7"
        rx="3"
        fill="#e9d5ff"
        className="vfx-pa-prison-lock-flash"
      />

      <polygon
        points="0,-24 24,0 0,24 -24,0"
        fill="none"
        stroke="#c084fc"
        strokeWidth="4.5"
        className="vfx-pa-prison-lock-ring"
      />
      <circle
        cx="0"
        cy="0"
        r="26"
        fill="none"
        stroke="#a855f7"
        strokeWidth="4"
        style={{ animationDelay: '285ms' }}
        className="vfx-pa-prison-lock-ring"
      />

      {/* Latch impact sparks */}
      <g transform="translate(0, 40)">
        {LOCK_SPARKS.map((spark, idx) => (
          <circle
            key={`lock-sp-${idx}`}
            cx="0"
            cy="0"
            r={idx < 2 ? 3.5 : 2.8}
            fill={idx % 2 === 0 ? '#e9d5ff' : '#a855f7'}
            style={{ '--vfx-dx': `${spark.dx}px`, '--vfx-dy': `${spark.dy}px` }}
            className="vfx-pa-prison-spark"
          />
        ))}
      </g>
    </g>
  );
}
