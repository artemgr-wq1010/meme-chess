import { cellToSvgCenter, cellToSvgRect, isValidCell } from './vfxCoords.js';

const METEOR_SPARKS_16 = Array.from({ length: 16 }, (_, i) => i * 22.5);

/**
 * Meteor (Метеорит):
 * 1) 0-190ms: tactical 3x3 targeting reticle on affectedCells
 * 2) 150-410ms: fiery-turquoise diagonal meteor streak from top-right into center
 * 3) 370-900ms: impact flash, twin shockwaves, 16 sparks, and soft rising smoke rings
 */
export function MeteorVfx({ vfxData, isFlipped }) {
  const affected = (vfxData?.affectedCells ?? []).filter(isValidCell);
  const centerCell = isValidCell(vfxData?.to)
    ? vfxData.to
    : affected[Math.floor(affected.length / 2)];

  if (!isValidCell(centerCell)) return null;

  const center = cellToSvgCenter(centerCell, isFlipped);

  // Compute exact 3x3 visual bounding box respecting isFlipped
  let minX = center.x - 150;
  let minY = center.y - 150;
  let maxX = center.x + 150;
  let maxY = center.y + 150;

  if (affected.length > 0) {
    const rects = affected.map((cell) => cellToSvgRect(cell, isFlipped));
    minX = Math.min(...rects.map((r) => r.x));
    minY = Math.min(...rects.map((r) => r.y));
    maxX = Math.max(...rects.map((r) => r.x + r.size));
    maxY = Math.max(...rects.map((r) => r.y + r.size));
  }

  const boxW = maxX - minX;
  const boxH = maxY - minY;
  const entryDx = 340;
  const entryDy = -340;

  return (
    <g>
      {/* Phase 1: thin 3x3 targeting reticle (0-220ms) */}
      <g className="vfx-meteor-reticle">
        <rect
          x={minX + 4}
          y={minY + 4}
          width={Math.max(20, boxW - 8)}
          height={Math.max(20, boxH - 8)}
          rx="10"
          fill="#ef4444"
          fillOpacity="0.14"
          stroke="#26c2a3"
          strokeWidth="4"
          strokeDasharray="18 12"
        />
        <line
          x1={center.x - 36}
          y1={center.y}
          x2={center.x + 36}
          y2={center.y}
          stroke="#f97316"
          strokeWidth="3"
        />
        <line
          x1={center.x}
          y1={center.y - 36}
          x2={center.x}
          y2={center.y + 36}
          stroke="#f97316"
          strokeWidth="3"
        />
      </g>

      {/* Phase 2: diagonal meteor projectile flying from top-right to center */}
      <g
        transform={`translate(${center.x}, ${center.y})`}
        style={{ '--vfx-start-x': `${entryDx}px`, '--vfx-start-y': `${entryDy}px` }}
      >
        <g className="vfx-meteor-fall">
          {/* Glowing diagonal contrail */}
          <line
            x1="0"
            y1="0"
            x2="175"
            y2="-175"
            stroke="#26c2a3"
            strokeOpacity="0.65"
            strokeWidth="26"
            strokeLinecap="round"
          />
          <line
            x1="0"
            y1="0"
            x2="135"
            y2="-135"
            stroke="#f97316"
            strokeOpacity="0.9"
            strokeWidth="14"
            strokeLinecap="round"
          />
          <circle cx="0" cy="0" r="22" fill="#fb923c" />
          <circle cx="0" cy="0" r="12" fill="#fff7ed" />
        </g>
      </g>

      {/* Phase 3: impact flash, twin shockwaves, 16 sparks & light smoke */}
      <g transform={`translate(${center.x}, ${center.y})`}>
        <circle
          cx="0"
          cy="0"
          r="95"
          fill="#fff7ed"
          className="vfx-meteor-flash-core"
        />
        <circle
          cx="0"
          cy="0"
          r="28"
          fill="none"
          stroke="#26c2a3"
          strokeWidth="12"
          className="vfx-meteor-wave-1"
        />
        <circle
          cx="0"
          cy="0"
          r="22"
          fill="none"
          stroke="#f97316"
          strokeWidth="8"
          className="vfx-meteor-wave-2"
        />

        {METEOR_SPARKS_16.map((deg, idx) => {
          const rad = (deg * Math.PI) / 180;
          const dist = idx % 2 === 0 ? 158 : 112;
          const dx = Math.cos(rad) * dist;
          const dy = Math.sin(rad) * dist;
          return (
            <circle
              key={deg}
              cx="0"
              cy="0"
              r={idx % 2 === 0 ? 5.5 : 4}
              fill={idx % 3 === 0 ? '#26c2a3' : idx % 2 === 0 ? '#fb923c' : '#fef08a'}
              style={{
                '--vfx-dx': `${dx}px`,
                '--vfx-dy': `${dy}px`,
                animationDelay: '350ms',
              }}
              className="vfx-meteor-spark"
            />
          );
        })}

        {[
          { ox: -38, oy: -24, r: 34 },
          { ox: 42, oy: -18, r: 30 },
          { ox: -22, oy: 34, r: 32 },
          { ox: 30, oy: 32, r: 28 },
        ].map((puff, idx) => (
          <circle
            key={idx}
            cx={puff.ox}
            cy={puff.oy}
            r={puff.r}
            fill="#18181b"
            fillOpacity="0.48"
            stroke="#52525b"
            strokeOpacity="0.35"
            strokeWidth="2"
            style={{ animationDelay: `${370 + idx * 35}ms` }}
            className="vfx-smoke-puff"
          />
        ))}
      </g>
    </g>
  );
}
