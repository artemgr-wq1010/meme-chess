import { useId, useMemo } from 'react';
import { Check, Crown, RefreshCw, Shield } from 'lucide-react';
import { useBoardTheme } from '../utils/boardThemes.js';
import { getAbilityIcon } from '../utils/abilityIcons.js';
import { getCategoryTheme } from '../utils/categoryTheme.js';
import { ChessPieceIcon } from './ChessPieceIcon.jsx';

const COLOR_ALIASES = {
  amber: '#f59e0b',
  yellow: '#f59e0b',
  red: '#ef4444',
  blue: '#3b82f6',
  purple: '#a855f7',
  teal: '#26c2a3',
};

function resolveColor(value, fallback = '#26c2a3') {
  if (!value) return fallback;
  return COLOR_ALIASES[value] ?? value;
}

function hexToRgba(hex, alpha) {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return `rgba(38, 194, 163, ${alpha})`;
  const r = Number.parseInt(clean.slice(0, 2), 16);
  const g = Number.parseInt(clean.slice(2, 4), 16);
  const b = Number.parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function MiniCraterMarker() {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-[3] h-full w-full opacity-90"
    >
      <circle cx="32" cy="32" r="22" fill="#09090b" fillOpacity="0.62" />
      <circle
        cx="32"
        cy="32"
        r="20"
        stroke="#18181b"
        strokeWidth="2.2"
        strokeDasharray="5 3"
      />
      <circle cx="32" cy="32" r="10.5" stroke="#3f3f46" strokeWidth="1.6" />
      <path
        d="M32 5V15M32 49V59M5 32H15M49 32H59M12 12L20 20M44 44L52 52M52 12L44 20M20 44L12 52"
        stroke="#18181b"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

function MiniCrossMarker() {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className="pointer-events-none absolute inset-[12%] z-[9] h-[76%] w-[76%] drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]"
    >
      <path
        d="M12 12L52 52M52 12L12 52"
        stroke="#09090b"
        strokeWidth="10"
        strokeLinecap="round"
      />
      <path
        d="M12 12L52 52M52 12L12 52"
        stroke="#ef4444"
        strokeWidth="5.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

function MiniConvertMarker() {
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute bottom-0.5 left-0.5 z-[9] flex h-3.5 w-3.5 items-center justify-center rounded-full border border-[#071b17] bg-[#26c2a3] text-[#071b17] shadow-sm"
    >
      <RefreshCw className="h-2 w-2" strokeWidth={2.8} />
    </span>
  );
}

function MiniSecretKingMarker() {
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute right-0.5 bottom-0.5 z-[9] flex h-3.5 w-3.5 items-center justify-center rounded-full border border-[#121215] bg-[#f59e0b] text-[#1a1002] shadow-sm"
    >
      <Crown className="h-2 w-2 fill-current" strokeWidth={2.4} />
    </span>
  );
}

function MiniTrappedBars() {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className="pointer-events-none absolute inset-[3%] z-[8] h-[94%] w-[94%]"
    >
      <rect
        x="2"
        y="2"
        width="60"
        height="60"
        rx="4"
        fill="#09090b"
        fillOpacity="0.3"
        stroke="#18181b"
        strokeWidth="4"
      />
      <path
        d="M16 4V60M27 4V60M37 4V60M48 4V60"
        stroke="#09090b"
        strokeWidth="4"
      />
      <path
        d="M16 4V60M27 4V60M37 4V60M48 4V60"
        stroke="#a855f7"
        strokeOpacity="0.55"
        strokeWidth="1.2"
      />
      <path d="M4 17H60M4 47H60" stroke="#09090b" strokeWidth="3" />
    </svg>
  );
}

function PreviewSnakePathLayer({ path, cols, rows }) {
  if (!Array.isArray(path) || path.length < 2) {
    return null;
  }

  const points = path
    .map(([x, y]) => `${(x + 0.5) * 100},${(y + 0.5) * 100}`)
    .join(' ');

  return (
    <svg
      viewBox={`0 0 ${cols * 100} ${rows * 100}`}
      preserveAspectRatio="none"
      fill="none"
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-[4] h-full w-full"
    >
      <polyline
        points={points}
        fill="none"
        stroke="#22c55e"
        strokeOpacity="0.55"
        strokeWidth="38"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <polyline
        points={points}
        fill="none"
        stroke="#86efac"
        strokeOpacity="0.4"
        strokeWidth="12"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function PreviewArrowsLayer({ arrows, cols, rows, uid }) {
  if (!Array.isArray(arrows) || arrows.length === 0) {
    return null;
  }

  return (
    <svg
      viewBox={`0 0 ${cols * 100} ${rows * 100}`}
      preserveAspectRatio="none"
      fill="none"
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-[11] h-full w-full opacity-90 transition-opacity duration-200 group-hover:opacity-100"
    >
      <defs>
        {arrows.map((arrow, index) => {
          const color = resolveColor(arrow.color, '#26c2a3');
          return (
            <marker
              key={`head-${index}`}
              id={`${uid}-arrow-${index}`}
              markerWidth="6"
              markerHeight="6"
              refX="4.2"
              refY="3"
              orient="auto"
            >
              <path d="M0.5 0.6L5.5 3L0.5 5.4Z" fill={color} />
            </marker>
          );
        })}
      </defs>

      {arrows.map((arrow, index) => {
        const [fx, fy] = arrow.from;
        const [tx, ty] = arrow.to;
        const x1 = (fx + 0.5) * 100;
        const y1 = (fy + 0.5) * 100;
        const x2 = (tx + 0.5) * 100;
        const y2 = (ty + 0.5) * 100;

        const dx = x2 - x1;
        const dy = y2 - y1;
        const len = Math.hypot(dx, dy) || 1;
        const ux = dx / len;
        const uy = dy / len;

        // Trim start/end slightly so arrowheads sit cleanly next to pieces
        const sx = x1 + ux * 16;
        const sy = y1 + uy * 16;
        const ex = x2 - ux * 20;
        const ey = y2 - uy * 20;

        const color = resolveColor(arrow.color, '#26c2a3');
        const isWind = arrow.style === 'wind';

        // Perpendicular offset for extra wind streak lines
        const px = -uy * 16;
        const py = ux * 16;

        return (
          <g key={`arrow-${index}`}>
            {isWind && (
              <>
                <line
                  x1={sx + px}
                  y1={sy + py}
                  x2={ex + px * 0.85}
                  y2={ey + py * 0.85}
                  stroke="#ffffff"
                  strokeOpacity="0.45"
                  strokeWidth="6"
                  strokeDasharray="18 14"
                  strokeLinecap="round"
                />
                <line
                  x1={sx - px}
                  y1={sy - py}
                  x2={ex - px * 0.85}
                  y2={ey - py * 0.85}
                  stroke={color}
                  strokeOpacity="0.55"
                  strokeWidth="6"
                  strokeDasharray="14 14"
                  strokeLinecap="round"
                />
              </>
            )}

            {/* Subtle dark outline for high contrast on both light and dark squares */}
            <line
              x1={sx}
              y1={sy}
              x2={ex}
              y2={ey}
              stroke="#09090b"
              strokeOpacity="0.45"
              strokeWidth={isWind ? '20' : '18'}
              strokeLinecap="round"
            />
            <line
              x1={sx}
              y1={sy}
              x2={ex}
              y2={ey}
              stroke={color}
              strokeOpacity="0.92"
              strokeWidth={isWind ? '13' : '12'}
              strokeLinecap="round"
              markerEnd={`url(#${uid}-arrow-${index})`}
            />
          </g>
        );
      })}
    </svg>
  );
}

export function CardPreviewBoard({
  ability = null,
  preview: previewOverride = null,
  boardTheme: boardThemeOverride = null,
  fadeBottom = true,
  interactiveHover = true,
  size = 'card',
  aspectClass = 'aspect-[16/10]',
  className = '',
}) {
  const uid = useId().replace(/:/g, '');
  const { theme: activeBoardTheme } = useBoardTheme();
  const boardTheme = boardThemeOverride ?? activeBoardTheme;
  const preview = previewOverride ?? ability?.preview ?? null;
  const categoryTheme = getCategoryTheme(ability?.category);
  const FallbackIcon = getAbilityIcon(ability);

  const cols = preview?.cols ?? 6;
  const rows = preview?.rows ?? 4;

  const { pieceMap, highlightMap, badgeMap, markerMap } = useMemo(() => {
    const pMap = new Map();
    const hMap = new Map();
    const bMap = new Map();
    const mMap = new Map();

    if (preview) {
      for (const p of preview.pieces ?? []) {
        pMap.set(`${p.x}-${p.y}`, p);
      }
      for (const h of preview.highlights ?? []) {
        hMap.set(`${h.x}-${h.y}`, h);
      }
      for (const b of preview.badges ?? []) {
        bMap.set(`${b.x}-${b.y}`, b);
      }
      for (const m of preview.markers ?? []) {
        mMap.set(`${m.x}-${m.y}`, m);
      }
    }

    return {
      pieceMap: pMap,
      highlightMap: hMap,
      badgeMap: bMap,
      markerMap: mMap,
    };
  }, [preview]);

  const cells = useMemo(() => {
    const list = [];
    for (let y = 0; y < rows; y += 1) {
      for (let x = 0; x < cols; x += 1) {
        list.push({ x, y });
      }
    }
    return list;
  }, [cols, rows]);

  const isLarge = size === 'modal';

  return (
    <div
      className={`relative ${aspectClass} w-full overflow-hidden rounded-lg bg-[#121215] ring-1 ring-[#2c2c35]/90 select-none ${className}`}
    >
      {/* Scalable mini-board canvas */}
      <div
        className={[
          'relative h-full w-full transition-transform duration-300 ease-out will-change-transform',
          interactiveHover ? 'group-hover:scale-105' : '',
        ].join(' ')}
      >
        <div
          style={{
            gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
            gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))`,
          }}
          className="grid h-full w-full"
        >
          {cells.map(({ x, y }) => {
            const key = `${x}-${y}`;
            const isLight = (x + y) % 2 === 0;
            const piece = pieceMap.get(key) ?? null;
            const highlight = highlightMap.get(key) ?? null;
            const badge = badgeMap.get(key) ?? null;
            const marker = markerMap.get(key) ?? null;

            const baseBg = isLight ? boardTheme.light : boardTheme.dark;
            const highlightHex = highlight
              ? resolveColor(highlight.color, categoryTheme.accent)
              : null;

            return (
              <div
                key={key}
                style={{ backgroundColor: baseBg }}
                className="relative flex items-center justify-center overflow-hidden"
              >
                {/* Translucent tactical square highlight */}
                {highlightHex && (
                  <span
                    aria-hidden="true"
                    style={{
                      backgroundColor: hexToRgba(highlightHex, 0.44),
                    }}
                    className="pointer-events-none absolute inset-0 z-[1] transition-opacity duration-200 group-hover:opacity-100"
                  />
                )}

                {/* Crater marker underneath pieces */}
                {marker?.type === 'crater' && <MiniCraterMarker />}

                {/* Piece with optional wall / trapped / converted / destroyed states */}
                {piece && (
                  <div
                    className={[
                      'relative z-[5] flex h-full w-full items-center justify-center p-[4%]',
                      piece.effect === 'wall' ? 'bg-[#121215]/40' : '',
                    ].join(' ')}
                  >
                    {piece.effect === 'wall' && (
                      <>
                        <span className="pointer-events-none absolute inset-[5%] rounded-[2px] border-[1.5px] border-white/95" />
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute bottom-0.5 left-0.5 z-[7] flex h-3 w-3 items-center justify-center rounded-[2px] border border-white/80 bg-[#121215]/95 text-[#3b82f6]"
                        >
                          <Shield className="h-2 w-2 fill-current" />
                        </span>
                      </>
                    )}

                    {piece.effect === 'converted' && (
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-[6%] rounded-full border-2 border-[#26c2a3] shadow-[0_0_8px_rgba(38,194,163,0.75)]"
                      />
                    )}

                    {piece.effect === 'decoy' && (
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-[6%] rounded-[3px] border-[1.5px] border-dashed border-[#f59e0b]/85"
                      />
                    )}

                    {piece.effect === 'snakeHead' && (
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-[4%] rounded-[4px] border-2 border-[#22c55e] bg-[#22c55e]/20 shadow-[0_0_10px_rgba(34,197,94,0.8)]"
                      />
                    )}

                    {piece.effect === 'snakeConverted' && (
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-[7%] rounded-[3px] border-[1.5px] border-[#22c55e]/90 shadow-[0_0_6px_rgba(34,197,94,0.45)]"
                      />
                    )}

                    <ChessPieceIcon
                      type={piece.type}
                      color={piece.color}
                      className={`relative z-[6] h-full w-full ${
                        piece.effect === 'destroyed' || piece.effect === 'decoy'
                          ? 'opacity-75'
                          : ''
                      }`}
                    />

                    {piece.effect === 'trapped' && <MiniTrappedBars />}
                    {piece.effect === 'cleared' && (
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute bottom-0 left-0 z-[9] flex h-3 w-3 items-center justify-center rounded-full border border-[#52525b] bg-[#18181b]/95 text-[#a1a1aa]"
                      >
                        <Check className="h-2 w-2" strokeWidth={2.8} />
                      </span>
                    )}
                  </div>
                )}

                {/* Foreground markers */}
                {marker?.type === 'cross' && <MiniCrossMarker />}
                {marker?.type === 'convert' && <MiniConvertMarker />}
                {marker?.type === 'secretKing' && <MiniSecretKingMarker />}

                {/* Evaluation badge ("!!" / "??") pinned to top-right corner */}
                {badge && (
                  <span
                    aria-hidden="true"
                    className={[
                      'font-display pointer-events-none absolute top-0.5 right-0.5 z-[12] flex items-center justify-center rounded-full border border-[#121215] font-extrabold leading-none shadow-md',
                      isLarge
                        ? 'h-6 w-6 text-[11px]'
                        : 'h-4 w-4 text-[8px] sm:h-[18px] sm:w-[18px] sm:text-[9px]',
                      badge.type === '??'
                        ? 'bg-[#e53935] text-white'
                        : 'bg-[#26c2a3] text-[#071b17]',
                    ].join(' ')}
                  >
                    {badge.type}
                  </span>
                )}
              </div>
            );
          })}
        </div>

        {/* Rounded green snake pipe path overlay (behind pieces or crisp across path) */}
        {preview?.path?.length >= 2 && (
          <PreviewSnakePathLayer path={preview.path} cols={cols} rows={rows} />
        )}

        {/* Directional / wind arrows SVG overlay */}
        {preview?.arrows?.length > 0 && (
          <PreviewArrowsLayer
            arrows={preview.arrows}
            cols={cols}
            rows={rows}
            uid={uid}
          />
        )}

        {/* Fallback overlay when a future card has no preview field yet */}
        {!preview && (
          <div className="absolute inset-0 z-10 flex items-center justify-center bg-[#121215]/55 backdrop-blur-[1px]">
            <span
              style={{
                backgroundColor: categoryTheme.iconBg,
                color: categoryTheme.accent,
                borderColor: categoryTheme.accentSoft,
              }}
              className="flex h-12 w-12 items-center justify-center rounded-xl border shadow-lg"
            >
              <FallbackIcon className="h-6 w-6" strokeWidth={2.2} />
            </span>
          </div>
        )}
      </div>

      {/* Smooth bottom gradient blend into card surface */}
      {fadeBottom && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 z-[13] h-9 bg-gradient-to-t from-[#1e1e24] via-[#1e1e24]/50 to-transparent"
        />
      )}
    </div>
  );
}
