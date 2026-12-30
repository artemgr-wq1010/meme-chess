import { useId } from 'react';
import './vfxPackA.css';
import { cellToSvgCenter, cellToSvgRect, isValidCell } from './vfxCoords.js';

/**
 * Queen Line (Ферзевая расстановка, turquoise #26c2a3 + soft gold, ~820ms):
 * Tall translucent turquoise-with-soft-gold vertical light pillars rising
 * synchronously from every transformed piece on the back rank (affectedCells),
 * plus 2 crisp geometric diamond sparks drifting upward per cell.
 */
export function QueenLineVfx({ vfxData, isFlipped }) {
  const pillarGradId = useId();
  const goldGradId = useId();

  const rawCells = (vfxData?.affectedCells ?? []).filter(isValidCell);
  const cells =
    rawCells.length > 0
      ? rawCells
      : isValidCell(vfxData?.to)
        ? [vfxData.to]
        : [];

  if (cells.length === 0) return null;

  return (
    <g>
      <defs>
        <linearGradient id={pillarGradId} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0%" stopColor="#26c2a3" stopOpacity="0.56" />
          <stop offset="48%" stopColor="#2dd4bf" stopOpacity="0.26" />
          <stop offset="100%" stopColor="#26c2a3" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={goldGradId} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0%" stopColor="#fde68a" stopOpacity="0.88" />
          <stop offset="42%" stopColor="#fbbf24" stopOpacity="0.42" />
          <stop offset="100%" stopColor="#fde68a" stopOpacity="0" />
        </linearGradient>
      </defs>

      {cells.map((cell, idx) => {
        const center = cellToSvgCenter(cell, isFlipped);
        const rect = cellToSvgRect(cell, isFlipped);

        return (
          <g key={`queen-pillar-${cell.row}-${cell.col}-${idx}`}>
            {/* Tall translucent turquoise pillar + slim soft-gold inner beam rising synchronously */}
            <g transform={`translate(${center.x}, ${rect.y + 92})`}>
              <rect
                x="-34"
                y="-224"
                width="68"
                height="224"
                rx="8"
                fill={`url(#${pillarGradId})`}
                className="vfx-pa-queen-pillar"
              />
              <rect
                x="-9"
                y="-196"
                width="18"
                height="196"
                rx="4"
                fill={`url(#${goldGradId})`}
                className="vfx-pa-queen-core"
              />
              {/* Luminous horizontal base ring */}
              <ellipse
                cx="0"
                cy="-6"
                rx="38"
                ry="11"
                fill="#26c2a3"
                fillOpacity="0.26"
                stroke="#fde68a"
                strokeOpacity="0.9"
                strokeWidth="3"
                className="vfx-pa-queen-base"
              />
            </g>

            {/* Crisp square rim pulse */}
            <g transform={`translate(${center.x}, ${center.y})`}>
              <rect
                x="-45"
                y="-45"
                width="90"
                height="90"
                rx="8"
                fill="#26c2a3"
                fillOpacity="0.16"
                stroke="#5eead4"
                strokeWidth="3"
                className="vfx-pa-queen-base"
              />

              {/* 2 crisp geometric diamond sparks drifting upward per cell */}
              <g transform="translate(-20, 12)">
                <polygon
                  points="0,-7 5,0 0,7 -5,0"
                  fill="#fde68a"
                  style={{
                    '--vfx-mid-dx': '-3px',
                    '--vfx-mid-dy': '-46px',
                    '--vfx-dx': '-6px',
                    '--vfx-dy': '-138px',
                    animationDelay: '45ms',
                  }}
                  className="vfx-pa-queen-diamond"
                />
              </g>
              <g transform="translate(21, 20)">
                <polygon
                  points="0,-6 4.5,0 0,6 -4.5,0"
                  fill="#5eead4"
                  style={{
                    '--vfx-mid-dx': '3px',
                    '--vfx-mid-dy': '-54px',
                    '--vfx-dx': '6px',
                    '--vfx-dy': '-162px',
                    animationDelay: '105ms',
                  }}
                  className="vfx-pa-queen-diamond"
                />
              </g>
            </g>
          </g>
        );
      })}
    </g>
  );
}
