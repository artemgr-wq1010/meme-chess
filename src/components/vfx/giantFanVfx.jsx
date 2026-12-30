import { cellToSvgCenter, isValidCell } from './vfxCoords.js';

const WIND_STREAKS = [
  { x: 52, len: 210, width: 9, delay: 0, cyan: false },
  { x: 118, len: 260, width: 6, delay: 45, cyan: true },
  { x: 186, len: 230, width: 11, delay: 20, cyan: false },
  { x: 254, len: 190, width: 7, delay: 80, cyan: true },
  { x: 320, len: 270, width: 12, delay: 10, cyan: false },
  { x: 388, len: 220, width: 8, delay: 65, cyan: true },
  { x: 454, len: 260, width: 10, delay: 30, cyan: false },
  { x: 522, len: 205, width: 7, delay: 90, cyan: true },
  { x: 590, len: 250, width: 11, delay: 15, cyan: false },
  { x: 656, len: 215, width: 8, delay: 55, cyan: true },
  { x: 722, len: 245, width: 10, delay: 35, cyan: false },
  { x: 766, len: 185, width: 6, delay: 75, cyan: true },
];

/**
 * Giant Fan (Гигантский вентилятор):
 * 12 swift white & light-blue wind bands sweeping across the entire board
 * strictly in the push direction (accounting for player color AND isFlipped),
 * plus dust/impact bursts on blown-off destroyedCells at the board edge.
 */
export function GiantFanVfx({ vfxData, isFlipped }) {
  // stepDir === -1 pushes toward logical row 0 (UP when unflipped, DOWN when flipped)
  const stepDir = vfxData?.meta?.stepDir ?? -1;
  const visualDirY = isFlipped ? -stepDir : stepDir; // -1 = UP, +1 = DOWN
  const blowingUp = visualDirY < 0;

  const destroyed = (vfxData?.destroyedCells ?? []).filter(isValidCell);

  return (
    <g>
      {WIND_STREAKS.map((streak, idx) => (
        <line
          key={idx}
          x1={streak.x}
          y1={blowingUp ? 840 : -40}
          x2={streak.x}
          y2={blowingUp ? 840 + streak.len : -40 - streak.len}
          stroke={streak.cyan ? '#7dd3fc' : '#f8fafc'}
          strokeOpacity={streak.cyan ? '0.62' : '0.52'}
          strokeWidth={streak.width}
          strokeLinecap="round"
          style={{
            animationDelay: `${streak.delay}ms`,
            '--vfx-wind-shift': blowingUp ? '-1080px' : '1080px',
          }}
          className="vfx-wind-streak"
        />
      ))}

      {/* Dust/shatter puffs on pieces blown off the edge */}
      {destroyed.map((cell, idx) => {
        const { x, y } = cellToSvgCenter(cell, isFlipped);
        const edgeY = blowingUp ? Math.max(24, y - 34) : Math.min(776, y + 34);
        return (
          <g
            key={`fan-d-${cell.row}-${cell.col}-${idx}`}
            transform={`translate(${x}, ${edgeY})`}
          >
            <circle
              cx="0"
              cy="0"
              r="22"
              fill="#ef4444"
              fillOpacity="0.32"
              stroke="#fca5a5"
              strokeWidth="5"
              style={{ animationDelay: '180ms' }}
              className="vfx-delayed-shockwave"
            />
            <circle
              cx="-20"
              cy="0"
              r="14"
              fill="#e2e8f0"
              fillOpacity="0.5"
              style={{ animationDelay: '200ms' }}
              className="vfx-smoke-puff"
            />
            <circle
              cx="20"
              cy="0"
              r="14"
              fill="#e2e8f0"
              fillOpacity="0.5"
              style={{ animationDelay: '220ms' }}
              className="vfx-smoke-puff"
            />
          </g>
        );
      })}
    </g>
  );
}
