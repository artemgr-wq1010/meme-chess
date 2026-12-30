import { cellToSvgCenter, isValidCell } from './vfxCoords.js';

const LANDING_DUST_8 = [0, 45, 90, 135, 180, 225, 270, 315];

/**
 * Gagarin Cannon (Пушка Гагарина):
 * 1) Muzzle blast flash at launch square
 * 2) High parabolic arc contrail + scaling knight silhouette soaring across the board
 * 3) Heavy landing shockwave + dust burst on destination square
 */
export function GagarinCannonVfx({ vfxData, isFlipped }) {
  const toCell = vfxData?.to;
  if (!isValidCell(toCell)) return null;

  const fromCell = isValidCell(vfxData?.from)
    ? vfxData.from
    : { row: toCell.row > 3 ? 0 : 7, col: toCell.col };

  const start = cellToSvgCenter(fromCell, isFlipped);
  const end = cellToSvgCenter(toCell, isFlipped);

  // High parabolic control point arching gracefully above midpoint
  const midX = (start.x + end.x) / 2;
  const dist = Math.hypot(end.x - start.x, end.y - start.y);
  const arcLift = Math.max(190, Math.min(310, dist * 0.55));
  const ctrlX = midX + (end.x >= start.x ? -24 : 24);
  const ctrlY = Math.max(24, Math.min(start.y, end.y) - arcLift);

  const arcPathD = `M ${start.x} ${start.y} Q ${ctrlX} ${ctrlY} ${end.x} ${end.y}`;
  const approxLen = Math.round(dist + arcLift * 1.45);

  return (
    <g>
      {/* 1. Launch muzzle flash */}
      <g transform={`translate(${start.x}, ${start.y})`}>
        <circle
          cx="0"
          cy="0"
          r="26"
          fill="#ef4444"
          fillOpacity="0.45"
          className="vfx-ring-med"
        />
        <circle
          cx="0"
          cy="0"
          r="18"
          fill="none"
          stroke="#fbbf24"
          strokeWidth="8"
          className="vfx-ring-fast"
        />
      </g>

      {/* 2. Glowing parabolic flight contrail */}
      <path
        d={arcPathD}
        fill="none"
        stroke="#ef4444"
        strokeOpacity="0.32"
        strokeWidth="22"
        strokeLinecap="round"
        style={{
          strokeDasharray: approxLen,
          '--vfx-dash': approxLen,
        }}
        className="vfx-arc-draw"
      />
      <path
        d={arcPathD}
        fill="none"
        stroke="#26c2a3"
        strokeOpacity="0.9"
        strokeWidth="8"
        strokeLinecap="round"
        style={{
          strokeDasharray: approxLen,
          '--vfx-dash': approxLen,
        }}
        className="vfx-arc-draw"
      />

      {/* Knight silhouette flying along the parabolic arc (grows at apex, lands cleanly) */}
      <g className="vfx-knight-flight-fade">
        <g className="vfx-knight-arc-scale">
          {/* Clean minimalist knight crest silhouette centered at (0,0) */}
          <circle cx="0" cy="0" r="28" fill="#26c2a3" fillOpacity="0.28" />
          <path
            d="M-12 20 L14 20 L12 10 C12 2 16 -4 14 -12 C12 -20 4 -24 -4 -22 L-8 -26 L-10 -18 C-16 -14 -20 -6 -18 2 L-8 0 C-10 6 -14 12 -12 20 Z"
            fill="#f8fafc"
            stroke="#121215"
            strokeWidth="3.5"
            strokeLinejoin="round"
          />
          <circle cx="-4" cy="-12" r="2.2" fill="#121215" />
        </g>
        <animateMotion
          dur="0.48s"
          fill="freeze"
          keySplines="0.22 0.75 0.35 1"
          calcMode="spline"
          keyTimes="0;1"
          path={arcPathD}
        />
      </g>

      {/* 3. Heavy landing impact shockwave & dust */}
      <g transform={`translate(${end.x}, ${end.y})`}>
        <circle
          cx="0"
          cy="0"
          r="24"
          fill="none"
          stroke="#26c2a3"
          strokeWidth="10"
          style={{ animationDelay: '430ms' }}
          className="vfx-delayed-shockwave"
        />
        <circle
          cx="0"
          cy="0"
          r="18"
          fill="none"
          stroke="#ef4444"
          strokeWidth="6"
          style={{ animationDelay: '470ms' }}
          className="vfx-delayed-shockwave"
        />
        {LANDING_DUST_8.map((deg, idx) => {
          const rad = (deg * Math.PI) / 180;
          const distDust = idx % 2 === 0 ? 64 : 46;
          return (
            <circle
              key={deg}
              cx="0"
              cy="0"
              r={idx % 2 === 0 ? 6.5 : 4.5}
              fill={idx % 2 === 0 ? '#e2e8f0' : '#26c2a3'}
              style={{
                '--vfx-dx': `${Math.cos(rad) * distDust}px`,
                '--vfx-dy': `${Math.sin(rad) * distDust}px`,
                animationDelay: '440ms',
              }}
              className="vfx-meteor-spark"
            />
          );
        })}
      </g>
    </g>
  );
}
