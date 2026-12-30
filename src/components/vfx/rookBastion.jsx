import { cellToSvgCenter, cellToSvgRect, isValidCell } from './vfxCoords.js';
import './vfxPackB.css';

const CORNER_DUST_4 = [
  { x: -34, y: -34, dx: -16, dy: -16 },
  { x: 34, y: -34, dx: 16, dy: -16 },
  { x: -34, y: 34, dx: -16, dy: 16 },
  { x: 34, y: 34, dx: 16, dy: 16 },
];

/**
 * Rook Bastion (Бастион ладей):
 * Heavy cascading drop/landing of each new combat rook in the 2x2 or 3x2 block
 * (~45ms stagger) with a square blue shockwave hugging the cell contour and
 * corner dust puffs (~760ms).
 */
export function RookBastionVfx({ vfxData, isFlipped }) {
  const cells = (
    vfxData?.spawnedCells?.length > 0
      ? vfxData.spawnedCells
      : vfxData?.affectedCells ?? []
  ).filter(isValidCell);

  if (cells.length === 0) {
    return null;
  }

  return (
    <g>
      {cells.map((cell, idx) => {
        const rect = cellToSvgRect(cell, isFlipped);
        const center = cellToSvgCenter(cell, isFlipped);
        const delayMs = idx * 45;
        const impactDelayMs = delayMs + 165;

        return (
          <g key={`bastion-${cell.row}-${cell.col}-${idx}`}>
            {/* Crisp inner blue impact flash hugging the cell */}
            <rect
              x={rect.x + 5}
              y={rect.y + 5}
              width={90}
              height={90}
              rx={7}
              fill="#60a5fa"
              fillOpacity="0.38"
              style={{ animationDelay: `${impactDelayMs}ms` }}
              className="vfx-b-bastion-flash"
            />

            <g transform={`translate(${center.x}, ${center.y})`}>
              {/* Heavy dropping rook-bastion silhouette + kinetic streak */}
              <g
                style={{ animationDelay: `${delayMs}ms` }}
                className="vfx-b-bastion-drop"
              >
                <rect
                  x="-22"
                  y="-74"
                  width="44"
                  height="68"
                  rx="6"
                  fill="#3b82f6"
                  fillOpacity="0.24"
                />
                {/* Minimalist geometric rook battlement crest */}
                <path
                  d="M-24 28 L24 28 L21 16 L17 14 L15 -10 L21 -16 L21 -28 L12 -28 L12 -21 L5 -21 L5 -28 L-5 -28 L-5 -21 L-12 -21 L-12 -28 L-21 -28 L-21 -16 L-15 -10 L-17 14 L-21 16 Z"
                  fill="#3b82f6"
                  fillOpacity="0.68"
                  stroke="#dbeafe"
                  strokeWidth="3"
                  strokeLinejoin="round"
                />
              </g>

              {/* Square blue shockwave hugging the cell contour */}
              <rect
                x="-44"
                y="-44"
                width="88"
                height="88"
                rx="8"
                fill="none"
                stroke="#3b82f6"
                strokeWidth="7"
                style={{ animationDelay: `${impactDelayMs}ms` }}
                className="vfx-b-bastion-square-wave"
              />
              <rect
                x="-40"
                y="-40"
                width="80"
                height="80"
                rx="7"
                fill="none"
                stroke="#93c5fd"
                strokeWidth="3.5"
                style={{ animationDelay: `${impactDelayMs + 35}ms` }}
                className="vfx-b-bastion-square-wave"
              />

              {/* 4 corner dust puffs */}
              {CORNER_DUST_4.map((puff, pIdx) => (
                <g key={pIdx} transform={`translate(${puff.x}, ${puff.y})`}>
                  <circle
                    cx="0"
                    cy="0"
                    r={pIdx % 2 === 0 ? 7.5 : 6.5}
                    fill="#e2e8f0"
                    fillOpacity="0.72"
                    stroke="#93c5fd"
                    strokeOpacity="0.55"
                    strokeWidth="2"
                    style={{
                      '--vfx-b-dx': `${puff.dx}px`,
                      '--vfx-b-dy': `${puff.dy}px`,
                      animationDelay: `${impactDelayMs + 15}ms`,
                    }}
                    className="vfx-b-bastion-dust"
                  />
                </g>
              ))}
            </g>
          </g>
        );
      })}
    </g>
  );
}
