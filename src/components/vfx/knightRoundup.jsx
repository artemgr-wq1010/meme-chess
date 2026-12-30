import { cellToSvgCenter, cellToSvgRect, isValidCell } from './vfxCoords.js';
import './vfxPackB.css';

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

/**
 * Knight Roundup (Конная облава):
 * Amber spawn rings on new knights (spawnedCells) AND synchronized curved
 * translucent herding/pull lines from `from` to `to` along `movedPairs`,
 * showing enemy pawns being herded tightly toward the center (~740ms).
 */
export function KnightRoundupVfx({ vfxData, isFlipped }) {
  const spawned = (vfxData?.spawnedCells ?? []).filter(isValidCell);
  const movedPairs = (vfxData?.movedPairs ?? []).filter(
    (pair) => isValidCell(pair?.from) && isValidCell(pair?.to)
  );

  if (spawned.length === 0 && movedPairs.length === 0) {
    return null;
  }

  return (
    <g>
      {/* 1. Synchronized curved translucent amber herding/pull lines */}
      {movedPairs.map((pair, idx) => {
        const start = cellToSvgCenter(pair.from, isFlipped);
        const end = cellToSvgCenter(pair.to, isFlipped);
        const dx = end.x - start.x;
        const dy = end.y - start.y;
        const dist = Math.hypot(dx, dy);

        if (dist < 1) {
          return null;
        }

        const midX = (start.x + end.x) / 2;
        const midY = (start.y + end.y) / 2;

        // Curve gently with a flank-sweep bow toward/around the board center (400, 400)
        const nx = -dy / dist;
        const ny = dx / dist;
        const toCenterX = 400 - midX;
        const toCenterY = 400 - midY;
        const dot = nx * toCenterX + ny * toCenterY;
        const bowSign = dot === 0 ? (idx % 2 === 0 ? 1 : -1) : dot > 0 ? -1 : 1;
        const bowMag = clamp(dist * 0.24, 28, 76);

        const ctrlX = clamp(midX + nx * bowMag * bowSign, 20, 780);
        const ctrlY = clamp(midY + ny * bowMag * bowSign, 20, 780);

        const pathD = `M ${start.x} ${start.y} Q ${ctrlX} ${ctrlY} ${end.x} ${end.y}`;
        const approxLen = Math.round(dist + bowMag * 0.65);

        // Tangent at destination for directional herding chevron
        const tx = end.x - ctrlX;
        const ty = end.y - ctrlY;
        const tLen = Math.hypot(tx, ty) || 1;
        const angleDeg = (Math.atan2(ty, tx) * 180) / Math.PI;
        const arrowX = end.x - (tx / tLen) * 26;
        const arrowY = end.y - (ty / tLen) * 26;

        const delayMs = Math.min(idx * 20, 80);

        return (
          <g key={`herd-${pair.from.row}-${pair.from.col}-${idx}`}>
            {/* Soft translucent amber herding trail */}
            <path
              d={pathD}
              fill="none"
              stroke="#f59e0b"
              strokeOpacity="0.28"
              strokeWidth="15"
              strokeLinecap="round"
              style={{
                strokeDasharray: approxLen,
                '--vfx-b-dash': approxLen,
                animationDelay: `${delayMs}ms`,
              }}
              className="vfx-b-herd-line"
            />

            {/* Crisp luminous inner pull line */}
            <path
              d={pathD}
              fill="none"
              stroke="#fbbf24"
              strokeOpacity="0.9"
              strokeWidth="4.5"
              strokeLinecap="round"
              style={{
                strokeDasharray: approxLen,
                '--vfx-b-dash': approxLen,
                animationDelay: `${delayMs}ms`,
              }}
              className="vfx-b-herd-line"
            />

            {/* Directional chevron near destination */}
            <g transform={`translate(${arrowX}, ${arrowY}) rotate(${angleDeg})`}>
              <path
                d="M -11 -8 L 3 0 L -11 8"
                fill="none"
                stroke="#fef3c7"
                strokeWidth="4"
                strokeLinecap="round"
                strokeLinejoin="round"
                style={{ animationDelay: `${delayMs + 150}ms` }}
                className="vfx-b-herd-arrow"
              />
            </g>

            {/* Tight center arrival ring on herded pawn */}
            <g transform={`translate(${end.x}, ${end.y})`}>
              <circle
                cx="0"
                cy="0"
                r="18"
                fill="none"
                stroke="#fbbf24"
                strokeWidth="4.5"
                style={{ animationDelay: `${delayMs + 190}ms` }}
                className="vfx-b-herd-arrive"
              />
            </g>
          </g>
        );
      })}

      {/* 2. Amber spawn rings on new knights */}
      {spawned.map((cell, idx) => {
        const rect = cellToSvgRect(cell, isFlipped);
        const center = cellToSvgCenter(cell, isFlipped);
        const delayMs = idx * 35;

        return (
          <g key={`knight-${cell.row}-${cell.col}-${idx}`}>
            <rect
              x={rect.x + 5}
              y={rect.y + 5}
              width={90}
              height={90}
              rx={8}
              fill="#f59e0b"
              fillOpacity="0.22"
              stroke="#fbbf24"
              strokeOpacity="0.82"
              strokeWidth="3.5"
              style={{ animationDelay: `${delayMs}ms` }}
              className="vfx-b-roundup-cell"
            />
            <g transform={`translate(${center.x}, ${center.y})`}>
              <circle
                cx="0"
                cy="0"
                r="24"
                fill="none"
                stroke="#f59e0b"
                strokeWidth="6.5"
                style={{ animationDelay: `${delayMs}ms` }}
                className="vfx-b-roundup-ring"
              />
              <circle
                cx="0"
                cy="0"
                r="16"
                fill="none"
                stroke="#fde68a"
                strokeWidth="3.5"
                style={{ animationDelay: `${delayMs + 60}ms` }}
                className="vfx-b-roundup-ring"
              />
            </g>
          </g>
        );
      })}
    </g>
  );
}
