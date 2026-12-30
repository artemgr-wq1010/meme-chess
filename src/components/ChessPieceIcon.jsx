import { useEffect, useState } from 'react';
import {
  COLORS,
  DEFAULT_PIECE_SET_ID,
  PIECE_TYPES,
  getPieceSetById,
} from '../engine/index.js';
import { useSettings } from '../utils/useSettings.js';

const COLOR_PREFIX = {
  [COLORS.WHITE]: 'w',
  [COLORS.BLACK]: 'b',
};

const TYPE_CODE = {
  [PIECE_TYPES.KING]: 'K',
  [PIECE_TYPES.QUEEN]: 'Q',
  [PIECE_TYPES.ROOK]: 'R',
  [PIECE_TYPES.BISHOP]: 'B',
  [PIECE_TYPES.KNIGHT]: 'N',
  [PIECE_TYPES.PAWN]: 'P',
};

export function getPieceAssetPath(type, color, pieceSetId = DEFAULT_PIECE_SET_ID) {
  const prefix = COLOR_PREFIX[color];
  const code = TYPE_CODE[type];
  if (!prefix || !code) {
    return null;
  }
  const setMeta = getPieceSetById(pieceSetId);
  return `${setMeta.basePath}/${prefix}${code}.svg`;
}

function FallbackPieceSilhouette({ type, color, className }) {
  const isWhite = color === COLORS.WHITE;
  const fill = isWhite ? '#ffffff' : '#1b1d24';
  const stroke = isWhite ? '#1b1d24' : '#090a0d';
  const letter = TYPE_CODE[type] ?? '?';

  return (
    <svg
      viewBox="0 0 45 45"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={`${className} drop-shadow-[0_2px_2.5px_rgba(0,0,0,0.42)]`}
    >
      <circle cx="22.5" cy="22.5" r="16" fill={fill} stroke={stroke} strokeWidth="2" />
      <text
        x="22.5"
        y="28"
        textAnchor="middle"
        fill={stroke}
        fontSize="16"
        fontWeight="700"
        fontFamily="Inter, sans-serif"
      >
        {letter}
      </text>
    </svg>
  );
}

export function ChessPieceIcon({
  type,
  color,
  pieceSet = null,
  className = 'h-full w-full',
}) {
  const { settings } = useSettings();
  const activePieceSet = pieceSet ?? settings.pieceSet;

  const primarySrc = getPieceAssetPath(type, color, activePieceSet);
  const fallbackSrc = getPieceAssetPath(type, color, DEFAULT_PIECE_SET_ID);

  // 0 = active set, 1 = cburnett fallback, 2 = SVG silhouette
  const [fallbackStage, setFallbackStage] = useState(0);

  useEffect(() => {
    setFallbackStage(0);
  }, [primarySrc]);

  if (!primarySrc || fallbackStage >= 2) {
    return (
      <FallbackPieceSilhouette type={type} color={color} className={className} />
    );
  }

  const currentSrc =
    fallbackStage === 1 && fallbackSrc && fallbackSrc !== primarySrc
      ? fallbackSrc
      : primarySrc;

  function handleError() {
    if (fallbackStage === 0 && fallbackSrc && fallbackSrc !== primarySrc) {
      setFallbackStage(1);
    } else {
      setFallbackStage(2);
    }
  }

  return (
    <img
      src={currentSrc}
      alt=""
      draggable={false}
      aria-hidden="true"
      onError={handleError}
      className={`${className} pointer-events-none object-contain select-none drop-shadow-[0_2px_2.5px_rgba(0,0,0,0.42)]`}
    />
  );
}
