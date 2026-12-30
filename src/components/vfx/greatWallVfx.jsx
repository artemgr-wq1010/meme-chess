import { cellToSvgCenter, cellToSvgRect, isValidCell } from './vfxCoords.js';

/**
 * Great Wall (Китайская стена):
 * Heavy top-down slamming blue vertical beams across spawnedCells
 * + stone-dust shockwaves at the base of each wall rook.
 */
export function GreatWallVfx({ vfxData, isFlipped }) {
  const cells = (
    vfxData?.spawnedCells?.length > 0
      ? vfxData.spawnedCells
      : vfxData?.affectedCells ?? []
  ).filter(isValidCell);

  if (cells.length === 0) return null;

  return (
    <g>
      {cells.map((cell, idx) => {
        const rect = cellToSvgRect(cell, isFlipped);
        const center = cellToSvgCenter(cell, isFlipped);
        const delayMs = Math.min(idx * 28, 190);

        return (
          <g key={`wall-${cell.row}-${cell.col}-${idx}`}>
            {/* Vertical blue slam beam from above into the cell */}
            <rect
              x={rect.x + 14}
              y={Math.max(0, rect.y - 120)}
              width={72}
              height={210}
              rx={10}
              fill="#3b82f6"
              fillOpacity="0.34"
              stroke="#93c5fd"
              strokeOpacity="0.8"
              strokeWidth="3"
              style={{ animationDelay: `${delayMs}ms` }}
              className="vfx-wall-slam-beam"
            />

            {/* Crisp white-blue flash on impact */}
            <rect
              x={rect.x + 4}
              y={rect.y + 4}
              width={92}
              height={92}
              rx={6}
              fill="#60a5fa"
              fillOpacity="0.45"
              style={{ animationDelay: `${delayMs + 50}ms` }}
              className="vfx-wall-cell-flash"
            />

            {/* Stone dust wave at the base of the cell */}
            <g transform={`translate(${center.x}, ${rect.y + 84})`}>
              <ellipse
                cx="0"
                cy="0"
                rx="38"
                ry="11"
                fill="none"
                stroke="#e2e8f0"
                strokeWidth="5"
                style={{ animationDelay: `${delayMs + 70}ms` }}
                className="vfx-wall-dust"
              />
            </g>
          </g>
        );
      })}
    </g>
  );
}
