import { cellToSvgCenter, cellToSvgRect, isValidCell } from './vfxCoords.js';

const SPARK_ANGLES_8 = [0, 45, 90, 135, 180, 225, 270, 315];
const SHARD_ANGLES_12 = [12, 42, 72, 102, 132, 162, 192, 222, 252, 282, 312, 342];
const KING_ANGLES_16 = Array.from({ length: 16 }, (_, i) => i * 22.5);

/**
 * Reduced-motion / VFX-off subtle cell pulse fallback.
 */
export function ReducedPulseVfx({ vfxData, isFlipped, color = '#26c2a3' }) {
  const cells =
    vfxData?.affectedCells?.length > 0
      ? vfxData.affectedCells
      : vfxData?.to
        ? [vfxData.to]
        : [];

  const valid = cells.filter(isValidCell);
  if (valid.length === 0) return null;

  return (
    <g>
      {valid.map((cell, idx) => {
        const rect = cellToSvgRect(cell, isFlipped);
        return (
          <rect
            key={`rp-${cell.row}-${cell.col}-${idx}`}
            x={rect.x + 3}
            y={rect.y + 3}
            width={94}
            height={94}
            rx={8}
            fill={color}
            fillOpacity="0.26"
            stroke={color}
            strokeOpacity="0.7"
            strokeWidth="3"
            className="vfx-fade-soft"
          />
        );
      })}
    </g>
  );
}

/**
 * Standard capture: 8 light/wooden sparks bursting from square center + crisp impact ring (280ms).
 */
export function CaptureVfx({ vfxData, isFlipped }) {
  const target = vfxData?.to;
  if (!isValidCell(target)) return null;
  const { x, y } = cellToSvgCenter(target, isFlipped);

  return (
    <g transform={`translate(${x}, ${y})`}>
      <circle
        cx="0"
        cy="0"
        r="16"
        fill="none"
        stroke="#f3e5c8"
        strokeWidth="5"
        className="vfx-ring-fast"
      />
      {SPARK_ANGLES_8.map((deg, idx) => {
        const rad = (deg * Math.PI) / 180;
        const dist = idx % 2 === 0 ? 46 : 34;
        const dx = Math.cos(rad) * dist;
        const dy = Math.sin(rad) * dist;
        return (
          <circle
            key={deg}
            cx="0"
            cy="0"
            r={idx % 2 === 0 ? 4.2 : 3.2}
            fill={idx % 2 === 0 ? '#f8fafc' : '#e6c79c'}
            style={{ '--vfx-dx': `${dx}px`, '--vfx-dy': `${dy}px` }}
            className="vfx-spark-fast"
          />
        );
      })}
    </g>
  );
}

/**
 * King capture / Victory: expanding turquoise & gold shockwaves + board edge glow + 16 radial sparks.
 */
export function KingCaptureVfx({ vfxData, isFlipped }) {
  const target = vfxData?.to;
  const center = isValidCell(target)
    ? cellToSvgCenter(target, isFlipped)
    : { x: 400, y: 400 };

  return (
    <g>
      {/* Soft luminous border flash around the board */}
      <rect
        x="4"
        y="4"
        width="792"
        height="792"
        rx="12"
        fill="none"
        stroke="#26c2a3"
        strokeWidth="18"
        className="vfx-king-border"
      />
      <rect
        x="12"
        y="12"
        width="776"
        height="776"
        rx="10"
        fill="none"
        stroke="#fbbf24"
        strokeWidth="6"
        className="vfx-king-border"
      />

      {/* Twin expanding shockwaves & radial sparks */}
      <g transform={`translate(${center.x}, ${center.y})`}>
        <circle
          cx="0"
          cy="0"
          r="24"
          fill="#26c2a3"
          fillOpacity="0.28"
          className="vfx-shockwave-lg"
        />
        <circle
          cx="0"
          cy="0"
          r="28"
          fill="none"
          stroke="#26c2a3"
          strokeWidth="10"
          className="vfx-shockwave-lg"
        />
        <circle
          cx="0"
          cy="0"
          r="20"
          fill="none"
          stroke="#fbbf24"
          strokeWidth="7"
          style={{ animationDelay: '90ms' }}
          className="vfx-shockwave-lg"
        />

        {KING_ANGLES_16.map((deg, idx) => {
          const rad = (deg * Math.PI) / 180;
          const dist = idx % 2 === 0 ? 155 : 108;
          const dx = Math.cos(rad) * dist;
          const dy = Math.sin(rad) * dist;
          return (
            <line
              key={deg}
              x1="0"
              y1="0"
              x2={Math.cos(rad) * 18}
              y2={Math.sin(rad) * 18}
              stroke={idx % 2 === 0 ? '#26c2a3' : '#fbbf24'}
              strokeWidth={idx % 2 === 0 ? 5 : 3.5}
              strokeLinecap="round"
              style={{ '--vfx-dx': `${dx}px`, '--vfx-dy': `${dy}px` }}
              className="vfx-spark-slow"
            />
          );
        })}
      </g>
    </g>
  );
}

/**
 * Great Wall reflection shatter: bright blue shield pulse on wall square + 12 sharp shards.
 */
export function WallShatterVfx({ vfxData, isFlipped }) {
  const wallCell = vfxData?.meta?.wallCell ?? vfxData?.to;
  const attackerCell = vfxData?.meta?.attackerCell ?? vfxData?.from ?? wallCell;
  if (!isValidCell(wallCell)) return null;

  const wallCenter = cellToSvgCenter(wallCell, isFlipped);
  const shardOrigin = isValidCell(attackerCell)
    ? cellToSvgCenter(attackerCell, isFlipped)
    : wallCenter;

  return (
    <g>
      {/* Blue shield impulse on the wall square */}
      <g transform={`translate(${wallCenter.x}, ${wallCenter.y})`}>
        <polygon
          points="0,-42 36,-18 30,26 0,44 -30,26 -36,-18"
          fill="#3b82f6"
          fillOpacity="0.28"
          stroke="#93c5fd"
          strokeWidth="5"
          className="vfx-shield-pulse"
        />
        <circle
          cx="0"
          cy="0"
          r="24"
          fill="none"
          stroke="#60a5fa"
          strokeWidth="7"
          className="vfx-ring-med"
        />
      </g>

      {/* 12 sharp shards flying off the shattered attacker */}
      <g transform={`translate(${shardOrigin.x}, ${shardOrigin.y})`}>
        {SHARD_ANGLES_12.map((deg, idx) => {
          const rad = (deg * Math.PI) / 180;
          const dist = idx % 2 === 0 ? 74 : 52;
          const dx = Math.cos(rad) * dist;
          const dy = Math.sin(rad) * dist;
          return (
            <polygon
              key={deg}
              points="0,-7 5,4 -5,4"
              fill={idx % 3 === 0 ? '#ef4444' : idx % 2 === 0 ? '#93c5fd' : '#f8fafc'}
              style={{
                '--vfx-dx': `${dx}px`,
                '--vfx-dy': `${dy}px`,
                transformOrigin: '0 0',
              }}
              className="vfx-shard"
            />
          );
        })}
      </g>
    </g>
  );
}

/**
 * Decoy King revealed: sharp smoke cloud rings + red shockwave + short "??" flash.
 */
export function DecoyRevealedVfx({ vfxData, isFlipped }) {
  const target = vfxData?.to;
  if (!isValidCell(target)) return null;
  const { x, y } = cellToSvgCenter(target, isFlipped);

  const smokePuffs = [
    { ox: -22, oy: -18, r: 22, delay: '0ms' },
    { ox: 24, oy: -14, r: 20, delay: '40ms' },
    { ox: -18, oy: 20, r: 19, delay: '60ms' },
    { ox: 20, oy: 22, r: 21, delay: '20ms' },
    { ox: 0, oy: 0, r: 28, delay: '0ms' },
  ];

  return (
    <g transform={`translate(${x}, ${y})`}>
      {/* Red shockwave ring */}
      <circle
        cx="0"
        cy="0"
        r="24"
        fill="none"
        stroke="#ef4444"
        strokeWidth="9"
        className="vfx-shockwave-med"
      />
      <circle
        cx="0"
        cy="0"
        r="16"
        fill="none"
        stroke="#fca5a5"
        strokeWidth="4"
        style={{ animationDelay: '70ms' }}
        className="vfx-ring-med"
      />

      {/* Billowing smoke rings */}
      {smokePuffs.map((puff, idx) => (
        <circle
          key={idx}
          cx={puff.ox}
          cy={puff.oy}
          r={puff.r}
          fill="#27272a"
          fillOpacity="0.58"
          stroke="#a1a1aa"
          strokeOpacity="0.5"
          strokeWidth="2.5"
          style={{ animationDelay: puff.delay }}
          className="vfx-smoke-puff"
        />
      ))}

      {/* Short bold red "??" burst */}
      <text
        x="0"
        y="10"
        textAnchor="middle"
        fill="#ef4444"
        stroke="#121215"
        strokeWidth="5"
        paintOrder="stroke"
        fontSize="44"
        fontWeight="900"
        fontFamily="Manrope, Inter, sans-serif"
        className="vfx-decoy-text"
      >
        ??
      </text>
    </g>
  );
}

/**
 * Lightweight category-colored fallback pulse for abilities without a bespoke flagship effect.
 */
export function GenericAbilityVfx({ vfxData, isFlipped, color = '#26c2a3' }) {
  const cells =
    vfxData?.affectedCells?.length > 0
      ? vfxData.affectedCells
      : vfxData?.spawnedCells?.length > 0
        ? vfxData.spawnedCells
        : vfxData?.to
          ? [vfxData.to]
          : [];

  const validCells = cells.filter(isValidCell);
  const movedPairs = (vfxData?.movedPairs ?? []).filter(
    (pair) => isValidCell(pair?.from) && isValidCell(pair?.to)
  );
  const destroyed = (vfxData?.destroyedCells ?? []).filter(isValidCell);

  return (
    <g>
      {movedPairs.map((pair, idx) => {
        const start = cellToSvgCenter(pair.from, isFlipped);
        const end = cellToSvgCenter(pair.to, isFlipped);
        return (
          <line
            key={`mp-${idx}`}
            x1={start.x}
            y1={start.y}
            x2={end.x}
            y2={end.y}
            stroke={color}
            strokeWidth="8"
            strokeLinecap="round"
            strokeOpacity="0.65"
            className="vfx-fade-soft"
          />
        );
      })}

      {validCells.map((cell, idx) => {
        const { x, y } = cellToSvgCenter(cell, isFlipped);
        return (
          <g key={`ac-${cell.row}-${cell.col}-${idx}`} transform={`translate(${x}, ${y})`}>
            <circle
              cx="0"
              cy="0"
              r="20"
              fill={color}
              fillOpacity="0.22"
              stroke={color}
              strokeWidth="4.5"
              className="vfx-ring-med"
            />
          </g>
        );
      })}

      {destroyed.map((cell, idx) => {
        const { x, y } = cellToSvgCenter(cell, isFlipped);
        return (
          <g key={`dc-${cell.row}-${cell.col}-${idx}`} transform={`translate(${x}, ${y})`}>
            <path
              d="M-22 -22 L22 22 M22 -22 L-22 22"
              stroke="#ef4444"
              strokeWidth="7"
              strokeLinecap="round"
              className="vfx-fade-soft"
            />
          </g>
        );
      })}
    </g>
  );
}
