import './vfxPackA.css';
import { cellToSvgCenter, isValidCell } from './vfxCoords.js';

/**
 * Napoleon Opening (Дебют Наполеона, amber #f59e0b, ~650ms):
 * Thin geometric amber chevron/formation lines converging toward the wedge center
 * (derived from movedPairs / affectedCells), plus crisp synchronized formation
 * rings on all moved pawns.
 */
export function NapoleonOpeningVfx({ vfxData, isFlipped }) {
  const movedPairs = (vfxData?.movedPairs ?? []).filter(
    (pair) => isValidCell(pair?.from) && isValidCell(pair?.to)
  );
  const affectedCells = (vfxData?.affectedCells ?? []).filter(isValidCell);

  const destCells =
    affectedCells.length > 0
      ? affectedCells
      : movedPairs.length > 0
        ? movedPairs.map((pair) => pair.to)
        : isValidCell(vfxData?.to)
          ? [vfxData.to]
          : [];

  if (destCells.length === 0) return null;

  const destPoints = destCells.map((cell) => ({
    cell,
    ...cellToSvgCenter(cell, isFlipped),
  }));

  const avgX =
    destPoints.reduce((acc, pt) => acc + pt.x, 0) / destPoints.length;
  const avgY =
    destPoints.reduce((acc, pt) => acc + pt.y, 0) / destPoints.length;

  // Determine visual advance direction (-1 = upward on screen, +1 = downward)
  let signY = avgY >= 400 ? -1 : 1;
  if (movedPairs.length > 0) {
    const avgDy =
      movedPairs.reduce((acc, pair) => {
        const start = cellToSvgCenter(pair.from, isFlipped);
        const end = cellToSvgCenter(pair.to, isFlipped);
        return acc + (end.y - start.y);
      }, 0) / movedPairs.length;

    if (Math.abs(avgDy) > 1) {
      signY = avgDy < 0 ? -1 : 1;
    }
  }

  const xs = destPoints.map((pt) => pt.x);
  const ys = destPoints.map((pt) => pt.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const frontY = signY < 0 ? Math.min(...ys) : Math.max(...ys);

  const halfW = Math.min(270, Math.max(120, (maxX - minX) * 0.5 + 48));
  const depth = Math.min(138, Math.max(76, halfW * 0.52));

  const outerApexY = Math.max(24, Math.min(776, frontY + signY * 26));
  const outerWingY = outerApexY - signY * depth;
  const outerWingLen = Math.ceil(Math.hypot(halfW, depth));

  const innerHalfW = halfW * 0.62;
  const innerDepth = depth * 0.62;
  const innerApexY = Math.max(24, Math.min(776, frontY - signY * 14));
  const innerWingY = innerApexY - signY * innerDepth;
  const innerWingLen = Math.ceil(Math.hypot(innerHalfW, innerDepth));

  return (
    <g>
      {/* Thin formation shift trails along movedPairs */}
      {movedPairs.map((pair, idx) => {
        const start = cellToSvgCenter(pair.from, isFlipped);
        const end = cellToSvgCenter(pair.to, isFlipped);
        const len = Math.max(1, Math.ceil(Math.hypot(end.x - start.x, end.y - start.y)));
        return (
          <line
            key={`nap-trail-${idx}`}
            x1={start.x}
            y1={start.y}
            x2={end.x}
            y2={end.y}
            stroke="#fbbf24"
            strokeOpacity="0.58"
            strokeWidth="3"
            strokeLinecap="round"
            strokeDasharray={len}
            style={{ '--vfx-dash': len }}
            className="vfx-pa-nap-trail"
          />
        );
      })}

      {/* Outer converging amber chevron wings -> wedge apex */}
      <line
        x1={avgX - halfW}
        y1={outerWingY}
        x2={avgX}
        y2={outerApexY}
        stroke="#f59e0b"
        strokeWidth="4.5"
        strokeLinecap="round"
        strokeDasharray={outerWingLen}
        style={{ '--vfx-dash': outerWingLen }}
        className="vfx-pa-nap-chevron"
      />
      <line
        x1={avgX + halfW}
        y1={outerWingY}
        x2={avgX}
        y2={outerApexY}
        stroke="#f59e0b"
        strokeWidth="4.5"
        strokeLinecap="round"
        strokeDasharray={outerWingLen}
        style={{ '--vfx-dash': outerWingLen }}
        className="vfx-pa-nap-chevron"
      />

      {/* Inner thinner geometric chevron converging toward center */}
      <line
        x1={avgX - innerHalfW}
        y1={innerWingY}
        x2={avgX}
        y2={innerApexY}
        stroke="#fde68a"
        strokeOpacity="0.85"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeDasharray={innerWingLen}
        style={{ '--vfx-dash': innerWingLen, animationDelay: '35ms' }}
        className="vfx-pa-nap-chevron"
      />
      <line
        x1={avgX + innerHalfW}
        y1={innerWingY}
        x2={avgX}
        y2={innerApexY}
        stroke="#fde68a"
        strokeOpacity="0.85"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeDasharray={innerWingLen}
        style={{ '--vfx-dash': innerWingLen, animationDelay: '35ms' }}
        className="vfx-pa-nap-chevron"
      />

      {/* Minimalist diamond pulse at wedge apex */}
      <g transform={`translate(${avgX}, ${outerApexY})`}>
        <polygon
          points="0,-11 11,0 0,11 -11,0"
          fill="#fef3c7"
          fillOpacity="0.45"
          stroke="#f59e0b"
          strokeWidth="3"
          className="vfx-pa-nap-apex"
        />
      </g>

      {/* Synchronized formation rings and crisp lock frames on all moved pawns */}
      {destPoints.map(({ cell, x, y }, idx) => (
        <g
          key={`nap-pawn-${cell.row}-${cell.col}-${idx}`}
          transform={`translate(${x}, ${y})`}
        >
          <rect
            x="-44"
            y="-44"
            width="88"
            height="88"
            rx="8"
            fill="#f59e0b"
            fillOpacity="0.16"
            stroke="#fbbf24"
            strokeOpacity="0.72"
            strokeWidth="2.5"
            className="vfx-pa-nap-cell"
          />
          <circle
            cx="0"
            cy="0"
            r="22"
            fill="none"
            stroke="#f59e0b"
            strokeWidth="4.5"
            className="vfx-pa-nap-ring"
          />
          <circle
            cx="0"
            cy="0"
            r="14"
            fill="none"
            stroke="#fef3c7"
            strokeWidth="2.5"
            style={{ animationDelay: '105ms' }}
            className="vfx-pa-nap-ring"
          />
        </g>
      ))}
    </g>
  );
}
