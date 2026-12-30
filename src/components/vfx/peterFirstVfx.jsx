import { cellToSvgCenter, cellToSvgRect, isValidCell } from './vfxCoords.js';

/**
 * Peter the First (Дебют Петра I):
 * CRITICAL STEALTH INVARIANT:
 * Renders 100% identical, perfectly synchronized (0ms stagger!) amber smoke rings
 * and flash on ALL own pawns and visible decoy king simultaneously so nothing ever
 * reveals which pawn holds realKing.
 */
export function PeterFirstVfx({ vfxData, isFlipped }) {
  const cells = (vfxData?.affectedCells ?? []).filter(isValidCell);
  if (cells.length === 0) return null;

  return (
    <g>
      {cells.map((cell, idx) => {
        const { x, y } = cellToSvgCenter(cell, isFlipped);
        const rect = cellToSvgRect(cell, isFlipped);
        return (
          <g key={`peter-${cell.row}-${cell.col}-${idx}`}>
            {/* Identical warm amber cell flash */}
            <rect
              x={rect.x + 3}
              y={rect.y + 3}
              width={94}
              height={94}
              rx={8}
              fill="#f59e0b"
              fillOpacity="0.34"
              stroke="#fbbf24"
              strokeWidth="3.5"
              className="vfx-peter-sync-flash"
            />

            {/* Identical synchronized amber smoke & shimmer rings */}
            <g transform={`translate(${x}, ${y})`}>
              <circle
                cx="0"
                cy="0"
                r="22"
                fill="none"
                stroke="#f59e0b"
                strokeWidth="6"
                className="vfx-peter-sync-ring"
              />
              <circle
                cx="0"
                cy="0"
                r="14"
                fill="#fbbf24"
                fillOpacity="0.28"
                stroke="#fde68a"
                strokeWidth="3"
                className="vfx-peter-sync-smoke"
              />
            </g>
          </g>
        );
      })}
    </g>
  );
}
