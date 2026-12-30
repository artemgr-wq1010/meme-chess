import { cellToSvgCenter, isValidCell } from './vfxCoords.js';

/**
 * Snake Gambit (Змейка):
 * Smooth stroke-dashoffset pipe drawing along the orthogonal path (respecting isFlipped),
 * gliding luminous head orb via SVG animateMotion, and green capture rings on each converted piece.
 */
export function SnakeGambitVfx({ vfxData, isFlipped }) {
  const rawPath = vfxData?.path;
  if (!Array.isArray(rawPath) || rawPath.length < 2) {
    return null;
  }

  const points = rawPath.map(([row, col]) =>
    cellToSvgCenter({ row, col }, isFlipped)
  );
  const pathD = points
    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x} ${pt.y}`)
    .join(' ');

  // Each orthogonal step is 100 SVG units long
  const totalLen = Math.max(100, (points.length - 1) * 100);
  const convertedCells = (vfxData?.affectedCells ?? []).filter(isValidCell);

  return (
    <g className="vfx-snake-fade-container">
      {/* Main rounded translucent green pipe drawn smoothly via stroke-dashoffset */}
      <path
        d={pathD}
        fill="none"
        stroke="#22c55e"
        strokeOpacity="0.55"
        strokeWidth="38"
        strokeLinecap="round"
        strokeLinejoin="round"
        style={{
          strokeDasharray: totalLen,
          '--vfx-dash': totalLen,
        }}
        className="vfx-snake-pipe-draw"
      />

      {/* Luminous inner core line */}
      <path
        d={pathD}
        fill="none"
        stroke="#86efac"
        strokeOpacity="0.65"
        strokeWidth="12"
        strokeLinecap="round"
        strokeLinejoin="round"
        style={{
          strokeDasharray: totalLen,
          '--vfx-dash': totalLen,
        }}
        className="vfx-snake-pipe-draw"
      />

      {/* Gliding glowing snake head orb */}
      <g>
        <circle cx="0" cy="0" r="24" fill="#22c55e" fillOpacity="0.5" />
        <circle cx="0" cy="0" r="12" fill="#dcfce7" />
        <animateMotion
          dur="0.58s"
          fill="freeze"
          calcMode="linear"
          path={pathD}
        />
      </g>

      {/* Crisp green conversion capture rings on every converted enemy piece */}
      {convertedCells.map((cell, idx) => {
        const { x, y } = cellToSvgCenter(cell, isFlipped);
        const delayMs = 150 + idx * 120;
        return (
          <g
            key={`sc-${cell.row}-${cell.col}-${idx}`}
            transform={`translate(${x}, ${y})`}
          >
            <circle
              cx="0"
              cy="0"
              r="22"
              fill="#22c55e"
              fillOpacity="0.24"
              stroke="#4ade80"
              strokeWidth="6"
              style={{ animationDelay: `${delayMs}ms` }}
              className="vfx-delayed-shockwave"
            />
          </g>
        );
      })}
    </g>
  );
}

/**
 * Snake Collapse (snakeTrapped or snake head killed):
 * Sharp red-green disintegration rings on the trapped head and every reverted piece!
 */
export function SnakeCollapseVfx({ vfxData, isFlipped }) {
  const reverted = (vfxData?.meta?.snakeRevertedCells ?? []).filter(isValidCell);
  const headCell = vfxData?.meta?.snakeTrapped && isValidCell(vfxData?.to)
    ? vfxData.to
    : null;

  const allTargets = [];
  const seen = new Set();
  const pushUnique = (cell, isHead) => {
    if (!isValidCell(cell)) return;
    const key = `${cell.row}-${cell.col}`;
    if (seen.has(key)) return;
    seen.add(key);
    allTargets.push({ cell, isHead });
  };

  if (headCell) pushUnique(headCell, true);
  reverted.forEach((cell) => pushUnique(cell, false));

  if (allTargets.length === 0) return null;

  return (
    <g>
      {allTargets.map(({ cell, isHead }, idx) => {
        const { x, y } = cellToSvgCenter(cell, isFlipped);
        return (
          <g
            key={`collapse-${cell.row}-${cell.col}-${idx}`}
            transform={`translate(${x}, ${y})`}
          >
            <circle
              cx="0"
              cy="0"
              r={isHead ? 28 : 22}
              fill="none"
              stroke="#ef4444"
              strokeWidth={isHead ? 8 : 6}
              strokeDasharray="16 10"
              className="vfx-shockwave-med"
            />
            <circle
              cx="0"
              cy="0"
              r={isHead ? 20 : 16}
              fill="none"
              stroke="#22c55e"
              strokeWidth="5"
              style={{ animationDelay: '60ms' }}
              className="vfx-ring-med"
            />
            {isHead && (
              <path
                d="M-24 -24 L24 24 M24 -24 L-24 24"
                stroke="#ef4444"
                strokeWidth="7"
                strokeLinecap="round"
                className="vfx-fade-soft"
              />
            )}
          </g>
        );
      })}
    </g>
  );
}
