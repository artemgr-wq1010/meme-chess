import { cellToSvgCenter, isValidCell } from './vfxCoords.js';
import './vfxPackB.css';

const REVEAL_SPARKS_16 = Array.from({ length: 16 }, (_, i) => i * 22.5);

/**
 * Interrogation (Допрос):
 * - Normal (~820ms): thin glowing purple pull beam / dashed pull line from original
 *   target square to destination + overhead circular spotlight ring on destination.
 * - Real King Revealed (`vfxData.meta.revealedRealKing === true`, ~960ms):
 *   replaces the normal spotlight with a dramatic bright turquoise-and-gold reveal
 *   flash expanding across the entire 800x800 board (twin shockwaves + radiant
 *   board flash + golden sparks).
 */
export function InterrogationVfx({ vfxData, isFlipped }) {
  const firstPair = vfxData?.movedPairs?.[0];
  const fromCell = isValidCell(firstPair?.from)
    ? firstPair.from
    : isValidCell(vfxData?.from)
      ? vfxData.from
      : null;
  const toCell = isValidCell(firstPair?.to)
    ? firstPair.to
    : isValidCell(vfxData?.to)
      ? vfxData.to
      : isValidCell(vfxData?.affectedCells?.[0])
        ? vfxData.affectedCells[0]
        : null;

  if (!toCell && !fromCell) {
    return null;
  }

  const end = cellToSvgCenter(toCell ?? fromCell, isFlipped);
  const start = fromCell ? cellToSvgCenter(fromCell, isFlipped) : null;
  const hasPullLine =
    Boolean(start) && Math.hypot(end.x - start.x, end.y - start.y) >= 10;

  const isRevealedKing = vfxData?.meta?.revealedRealKing === true;
  const destroyedDecoys = isRevealedKing
    ? (vfxData?.destroyedCells ?? []).filter(isValidCell)
    : [];

  return (
    <g>
      {/* 1. Thin glowing purple pull beam + animated dashed pull line */}
      {hasPullLine && (
        <g>
          {/* Origin lock-on ring */}
          <g transform={`translate(${start.x}, ${start.y})`}>
            <circle
              cx="0"
              cy="0"
              r="18"
              fill="none"
              stroke="#a855f7"
              strokeWidth="4.5"
              className="vfx-b-interrog-beam"
            />
          </g>

          {/* Outer purple glow beam */}
          <line
            x1={start.x}
            y1={start.y}
            x2={end.x}
            y2={end.y}
            stroke="#a855f7"
            strokeOpacity="0.34"
            strokeWidth="12"
            strokeLinecap="round"
            className="vfx-b-interrog-beam"
          />

          {/* Crisp core beam */}
          <line
            x1={start.x}
            y1={start.y}
            x2={end.x}
            y2={end.y}
            stroke="#c084fc"
            strokeOpacity="0.72"
            strokeWidth="4"
            strokeLinecap="round"
            className="vfx-b-interrog-beam"
          />

          {/* Animated dashed pull line flowing from original square to destination */}
          <line
            x1={start.x}
            y1={start.y}
            x2={end.x}
            y2={end.y}
            stroke="#f3e8ff"
            strokeOpacity="0.95"
            strokeWidth="3"
            strokeLinecap="round"
            strokeDasharray="14 10"
            className="vfx-b-interrog-dash"
          />
        </g>
      )}

      {/* 2A. Dramatic full-board turquoise & gold reveal when Real King is unmasked */}
      {isRevealedKing ? (
        <g>
          {/* Radiant 800x800 board flash */}
          <rect
            x="0"
            y="0"
            width="800"
            height="800"
            rx="10"
            fill="#26c2a3"
            style={{ animationDelay: '110ms' }}
            className="vfx-b-reveal-board-flash"
          />

          {/* Twin glowing turquoise & gold board borders */}
          <rect
            x="5"
            y="5"
            width="790"
            height="790"
            rx="12"
            fill="none"
            stroke="#26c2a3"
            strokeWidth="16"
            style={{ animationDelay: '110ms' }}
            className="vfx-b-reveal-border"
          />
          <rect
            x="15"
            y="15"
            width="770"
            height="770"
            rx="10"
            fill="none"
            stroke="#fbbf24"
            strokeWidth="6"
            style={{ animationDelay: '145ms' }}
            className="vfx-b-reveal-border"
          />

          {/* Vanished decoy ring if decoyKing was removed on reveal */}
          {destroyedDecoys.map((cell, idx) => {
            const decoyCenter = cellToSvgCenter(cell, isFlipped);
            return (
              <g
                key={`decoy-vanish-${cell.row}-${cell.col}-${idx}`}
                transform={`translate(${decoyCenter.x}, ${decoyCenter.y})`}
              >
                <circle
                  cx="0"
                  cy="0"
                  r="24"
                  fill="none"
                  stroke="#fbbf24"
                  strokeWidth="5"
                  strokeDasharray="12 8"
                  style={{ animationDelay: '160ms' }}
                  className="vfx-b-coup-impact-ring"
                />
              </g>
            );
          })}

          {/* Expanding twin board-spanning shockwaves + radiant core + 16 golden sparks */}
          <g transform={`translate(${end.x}, ${end.y})`}>
            <circle
              cx="0"
              cy="0"
              r="52"
              fill="#fef08a"
              fillOpacity="0.68"
              style={{ animationDelay: '110ms' }}
              className="vfx-b-reveal-core"
            />
            <circle
              cx="0"
              cy="0"
              r="110"
              fill="none"
              stroke="#26c2a3"
              strokeWidth="6.5"
              style={{ animationDelay: '115ms' }}
              className="vfx-b-reveal-wave"
            />
            <circle
              cx="0"
              cy="0"
              r="95"
              fill="none"
              stroke="#fbbf24"
              strokeWidth="4.8"
              style={{ animationDelay: '185ms' }}
              className="vfx-b-reveal-wave"
            />

            {REVEAL_SPARKS_16.map((deg, idx) => {
              const rad = (deg * Math.PI) / 180;
              const dist = idx % 2 === 0 ? 195 : 138;
              const dx = Math.cos(rad) * dist;
              const dy = Math.sin(rad) * dist;
              return (
                <line
                  key={deg}
                  x1="0"
                  y1="0"
                  x2={Math.cos(rad) * 22}
                  y2={Math.sin(rad) * 22}
                  stroke={idx % 3 === 0 ? '#26c2a3' : idx % 2 === 0 ? '#fbbf24' : '#fef08a'}
                  strokeWidth={idx % 2 === 0 ? 5.5 : 3.8}
                  strokeLinecap="round"
                  style={{
                    '--vfx-b-dx': `${dx}px`,
                    '--vfx-b-dy': `${dy}px`,
                    animationDelay: '125ms',
                  }}
                  className="vfx-b-reveal-spark"
                />
              );
            })}
          </g>
        </g>
      ) : (
        /* 2B. Normal interrogation: overhead circular purple spotlight ring on destination */
        <g transform={`translate(${end.x}, ${end.y})`}>
          <circle
            cx="0"
            cy="0"
            r="44"
            fill="#a855f7"
            fillOpacity="0.22"
            style={{ animationDelay: '110ms' }}
            className="vfx-b-spotlight-pool"
          />
          <circle
            cx="0"
            cy="0"
            r="42"
            fill="none"
            stroke="#c084fc"
            strokeWidth="5"
            style={{ animationDelay: '110ms' }}
            className="vfx-b-spotlight-ring"
          />
          <circle
            cx="0"
            cy="0"
            r="30"
            fill="none"
            stroke="#f3e8ff"
            strokeOpacity="0.88"
            strokeWidth="2.8"
            strokeDasharray="14 18"
            style={{ animationDelay: '125ms' }}
            className="vfx-b-spotlight-reticle"
          />
          <circle
            cx="0"
            cy="0"
            r="22"
            fill="none"
            stroke="#a855f7"
            strokeWidth="5"
            style={{ animationDelay: '130ms' }}
            className="vfx-b-coup-impact-ring"
          />
        </g>
      )}
    </g>
  );
}
