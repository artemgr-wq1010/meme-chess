import './vfxPackA.css';
import { cellToSvgCenter, cellToSvgRect, isValidCell } from './vfxCoords.js';

/**
 * Genghis Horde (Орда Чингисхана, red #ef4444, ~760ms):
 * Red-amber transformation flashes and expanding hoof-impact dust rings on every
 * transformed pawn and bonus spawned knight (affectedCells / spawnedCells) with
 * minimal cascade stagger (38ms between cells).
 */
export function GenghisHordeVfx({ vfxData, isFlipped }) {
  const spawnedSet = new Set();
  const validSpawned = (vfxData?.spawnedCells ?? []).filter(isValidCell);
  for (const cell of validSpawned) {
    spawnedSet.add(`${cell.row},${cell.col}`);
  }

  const combined = [];
  const seen = new Set();

  const rawList = [
    ...(vfxData?.affectedCells ?? []),
    ...(vfxData?.spawnedCells ?? []),
  ];

  for (const cell of rawList) {
    if (!isValidCell(cell)) continue;
    const key = `${cell.row},${cell.col}`;
    if (seen.has(key)) continue;
    seen.add(key);
    combined.push({
      cell,
      isBonusSpawn: spawnedSet.has(key),
      center: cellToSvgCenter(cell, isFlipped),
      rect: cellToSvgRect(cell, isFlipped),
    });
  }

  if (combined.length === 0 && isValidCell(vfxData?.to)) {
    const cell = vfxData.to;
    combined.push({
      cell,
      isBonusSpawn: false,
      center: cellToSvgCenter(cell, isFlipped),
      rect: cellToSvgRect(cell, isFlipped),
    });
  }

  if (combined.length === 0) return null;

  // Sweep left-to-right visually so the cavalry charge reads cleanly even when flipped
  combined.sort((a, b) => a.center.x - b.center.x || a.center.y - b.center.y);

  return (
    <g>
      {combined.map(({ cell, isBonusSpawn, center, rect }, idx) => {
        const delayMs = Math.min(idx * 38, 240);
        const dustDelayMs = delayMs + 45;

        return (
          <g key={`horde-${cell.row}-${cell.col}-${idx}`}>
            {/* Subtle crimson-amber reinforcement flare for bonus spawned knights */}
            {isBonusSpawn && (
              <g transform={`translate(${center.x}, ${rect.y + 88})`}>
                <rect
                  x="-24"
                  y="-145"
                  width="48"
                  height="145"
                  rx="8"
                  fill="#ef4444"
                  fillOpacity="0.24"
                  stroke="#fbbf24"
                  strokeOpacity="0.55"
                  strokeWidth="2"
                  style={{ animationDelay: `${delayMs}ms` }}
                  className="vfx-pa-horde-spawn-beam"
                />
              </g>
            )}

            {/* Red-amber transformation flash & energetic core */}
            <g transform={`translate(${center.x}, ${center.y})`}>
              <rect
                x="-46"
                y="-46"
                width="92"
                height="92"
                rx="8"
                fill="#ef4444"
                fillOpacity="0.32"
                stroke="#f59e0b"
                strokeWidth="3.5"
                style={{ animationDelay: `${delayMs}ms` }}
                className="vfx-pa-horde-flash"
              />
              <circle
                cx="0"
                cy="0"
                r="24"
                fill="#f59e0b"
                fillOpacity="0.34"
                stroke="#fca5a5"
                strokeWidth="4"
                style={{ animationDelay: `${delayMs + 15}ms` }}
                className="vfx-pa-horde-core"
              />
            </g>

            {/* Expanding hoof-impact dust rings at square base */}
            <g transform={`translate(${center.x}, ${rect.y + 78})`}>
              <ellipse
                cx="0"
                cy="0"
                rx="34"
                ry="12"
                fill="none"
                stroke="#ef4444"
                strokeWidth="5"
                style={{ animationDelay: `${dustDelayMs}ms` }}
                className="vfx-pa-horde-dust-outer"
              />
              <ellipse
                cx="0"
                cy="0"
                rx="24"
                ry="8"
                fill="none"
                stroke="#fde68a"
                strokeOpacity="0.88"
                strokeWidth="3.2"
                style={{ animationDelay: `${dustDelayMs + 30}ms` }}
                className="vfx-pa-horde-dust-inner"
              />

              {/* 2 crisp hoof sparks kicking upward-outward */}
              <circle
                cx="-10"
                cy="-2"
                r="3.2"
                fill="#fbbf24"
                style={{
                  '--vfx-dx': '-30px',
                  '--vfx-dy': '-28px',
                  animationDelay: `${dustDelayMs}ms`,
                }}
                className="vfx-pa-horde-spark"
              />
              <circle
                cx="10"
                cy="-2"
                r="3.2"
                fill="#fca5a5"
                style={{
                  '--vfx-dx': '30px',
                  '--vfx-dy': '-26px',
                  animationDelay: `${dustDelayMs + 15}ms`,
                }}
                className="vfx-pa-horde-spark"
              />
            </g>
          </g>
        );
      })}
    </g>
  );
}
