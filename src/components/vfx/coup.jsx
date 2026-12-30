import { cellToSvgCenter, isValidCell } from './vfxCoords.js';
import './vfxPackB.css';

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

/**
 * Coup (Переворот):
 * Smooth glowing turquoise impulse arcs firing from own king (kingCell) to every
 * converted enemy piece (affectedCells); at each impact point, triggers a double
 * rotating color-swap vortex ring + crisp short flash (~820ms).
 */
export function CoupVfx({ vfxData, isFlipped }) {
  const rawTargets =
    vfxData?.affectedCells?.length > 0
      ? vfxData.affectedCells
      : vfxData?.to
        ? [vfxData.to]
        : [];
  const targets = rawTargets.filter(isValidCell);

  if (targets.length === 0) {
    return null;
  }

  const hasKing = isValidCell(vfxData?.kingCell);
  const kingCenter = hasKing
    ? cellToSvgCenter(vfxData.kingCell, isFlipped)
    : null;

  return (
    <g>
      {/* Origin command pulse at own king */}
      {kingCenter && (
        <g transform={`translate(${kingCenter.x}, ${kingCenter.y})`}>
          <circle
            cx="0"
            cy="0"
            r="22"
            fill="#26c2a3"
            fillOpacity="0.28"
            className="vfx-b-coup-king-ring"
          />
          <circle
            cx="0"
            cy="0"
            r="26"
            fill="none"
            stroke="#5eead4"
            strokeWidth="6"
            className="vfx-b-coup-king-ring"
          />
        </g>
      )}

      {targets.map((cell, idx) => {
        const targetCenter = cellToSvgCenter(cell, isFlipped);
        const arcDelayMs = idx * 65;
        const impactDelayMs = hasKing ? arcDelayMs + 220 : idx * 55;

        let arcPathD = null;
        let approxLen = 0;

        if (kingCenter) {
          const dx = targetCenter.x - kingCenter.x;
          const dy = targetCenter.y - kingCenter.y;
          const dist = Math.hypot(dx, dy);

          if (dist >= 1) {
            const nx = -dy / dist;
            const ny = dx / dist;
            const bowSign = idx % 2 === 0 ? 1 : -1;
            const bowMag = clamp(dist * 0.28, 44, 118);
            const midX = (kingCenter.x + targetCenter.x) / 2;
            const midY = (kingCenter.y + targetCenter.y) / 2;
            const ctrlX = clamp(midX + nx * bowMag * bowSign, 16, 784);
            const ctrlY = clamp(midY + ny * bowMag * bowSign, 16, 784);

            arcPathD = `M ${kingCenter.x} ${kingCenter.y} Q ${ctrlX} ${ctrlY} ${targetCenter.x} ${targetCenter.y}`;
            approxLen = Math.round(dist + bowMag * 0.72);
          }
        }

        return (
          <g key={`coup-${cell.row}-${cell.col}-${idx}`}>
            {/* Glowing curved turquoise impulse arc */}
            {arcPathD && (
              <>
                <path
                  d={arcPathD}
                  fill="none"
                  stroke="#26c2a3"
                  strokeOpacity="0.3"
                  strokeWidth="16"
                  strokeLinecap="round"
                  style={{
                    strokeDasharray: approxLen,
                    '--vfx-b-dash': approxLen,
                    animationDelay: `${arcDelayMs}ms`,
                  }}
                  className="vfx-b-coup-arc"
                />
                <path
                  d={arcPathD}
                  fill="none"
                  stroke="#5eead4"
                  strokeOpacity="0.95"
                  strokeWidth="5.5"
                  strokeLinecap="round"
                  style={{
                    strokeDasharray: approxLen,
                    '--vfx-b-dash': approxLen,
                    animationDelay: `${arcDelayMs}ms`,
                  }}
                  className="vfx-b-coup-arc"
                />
                <path
                  d={arcPathD}
                  fill="none"
                  stroke="#ccfbf1"
                  strokeOpacity="0.98"
                  strokeWidth="9"
                  strokeLinecap="round"
                  style={{
                    strokeDasharray: `42 ${approxLen + 42}`,
                    '--vfx-b-dash': approxLen,
                    animationDelay: `${arcDelayMs}ms`,
                  }}
                  className="vfx-b-coup-pulse"
                />
              </>
            )}

            {/* Impact point: crisp flash + double rotating color-swap vortex rings */}
            <g transform={`translate(${targetCenter.x}, ${targetCenter.y})`}>
              {/* Short bright impact flash */}
              <circle
                cx="0"
                cy="0"
                r="34"
                fill="#ccfbf1"
                fillOpacity="0.62"
                style={{ animationDelay: `${impactDelayMs}ms` }}
                className="vfx-b-coup-flash"
              />

              {/* Outer clockwise turquoise vortex ring */}
              <circle
                cx="0"
                cy="0"
                r="36"
                fill="none"
                stroke="#26c2a3"
                strokeWidth="6.5"
                strokeLinecap="round"
                strokeDasharray="36 20"
                style={{ animationDelay: `${impactDelayMs}ms` }}
                className="vfx-b-vortex-cw"
              />

              {/* Inner counter-rotating light-swap vortex ring */}
              <circle
                cx="0"
                cy="0"
                r="23"
                fill="none"
                stroke="#f8fafc"
                strokeWidth="4.5"
                strokeLinecap="round"
                strokeDasharray="24 14"
                style={{ animationDelay: `${impactDelayMs + 25}ms` }}
                className="vfx-b-vortex-ccw"
              />

              {/* Crisp expanding shockwave ring */}
              <circle
                cx="0"
                cy="0"
                r="22"
                fill="none"
                stroke="#26c2a3"
                strokeWidth="4.5"
                style={{ animationDelay: `${impactDelayMs + 20}ms` }}
                className="vfx-b-coup-impact-ring"
              />
            </g>
          </g>
        );
      })}
    </g>
  );
}
