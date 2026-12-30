import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Check, Crown, Shield } from 'lucide-react';
import {
  COLORS,
  EFFECT_TYPES,
  FILES,
  PIECE_TYPES,
  RANKS,
  getEffect,
  hasEffect,
  toSquare,
} from '../engine/index.js';
import { BOARD_THEMES } from '../utils/boardThemes.js';
import { useSettings } from '../utils/useSettings.js';
import {
  clientPointToSquare,
  logicalToVisual,
  visualToLogical,
} from '../utils/boardCoords.js';
import { BoardVfxLayer } from './BoardVfxLayer.jsx';
import { ChessPieceIcon } from './ChessPieceIcon.jsx';

const PIECE_LABELS = {
  [PIECE_TYPES.KING]: 'король',
  [PIECE_TYPES.QUEEN]: 'ферзь',
  [PIECE_TYPES.ROOK]: 'ладья',
  [PIECE_TYPES.BISHOP]: 'слон',
  [PIECE_TYPES.KNIGHT]: 'конь',
  [PIECE_TYPES.PAWN]: 'пешка',
};

const DRAG_THRESHOLD_PX = 6;
const TOUCH_DRAG_OFFSET_Y = 48;
const ANNOTATION_COLORS = Object.freeze({
  default: '#f59e0b',
  shift: '#22c55e',
  alt: '#ef4444',
});

const VISUAL_GRID_COORDS = Array.from({ length: 64 }, (_, index) => ({
  vRow: Math.floor(index / 8),
  vCol: index % 8,
}));

function getAnnotationColor(event) {
  if (event.shiftKey) return ANNOTATION_COLORS.shift;
  if (event.altKey) return ANNOTATION_COLORS.alt;
  return ANNOTATION_COLORS.default;
}

function hexToRgba(hex, alpha) {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return `rgba(245, 158, 11, ${alpha})`;
  const r = Number.parseInt(clean.slice(0, 2), 16);
  const g = Number.parseInt(clean.slice(2, 4), 16);
  const b = Number.parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function CraterOverlay({ turnsLeft }) {
  const opacityClass = turnsLeft >= 2 ? 'opacity-90' : 'opacity-50';

  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 z-[2] h-full w-full ${opacityClass}`}
    >
      <circle cx="32" cy="32" r="22" fill="#09090b" fillOpacity="0.62" />
      <circle
        cx="32"
        cy="32"
        r="20"
        stroke="#1f2937"
        strokeWidth="2"
        strokeDasharray="5 3"
      />
      <circle cx="32" cy="32" r="11" stroke="#374151" strokeWidth="1.4" />
      <path
        d="M32 6V15M32 49V58M6 32H15M49 32H58M13 13L20 20M44 44L51 51M51 13L44 20M20 44L13 51"
        stroke="#18181b"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

function WallShieldBadge() {
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute bottom-0.5 left-0.5 z-[4] flex h-4 w-4 items-center justify-center rounded-sm border border-white/80 bg-[#09090b]/95 text-[#f4f4f5] shadow-sm sm:h-[18px] sm:w-[18px]"
    >
      <Shield className="h-2.5 w-2.5 fill-current sm:h-3 sm:w-3" strokeWidth={2.2} />
    </span>
  );
}

function SecretKingBadge() {
  return (
    <span
      aria-hidden="true"
      title="Скрытый настоящий король"
      className="pointer-events-none absolute right-0.5 bottom-0.5 z-[5] flex h-4 w-4 items-center justify-center rounded-full border border-[#121215] bg-[#f59e0b]/95 text-[#1a1002] shadow-sm sm:h-[17px] sm:w-[17px]"
    >
      <Crown className="h-2.5 w-2.5 fill-current" strokeWidth={2.3} />
    </span>
  );
}

function ClearedCheckBadge() {
  return (
    <span
      aria-hidden="true"
      title="Проверено допросом — не король"
      className="pointer-events-none absolute bottom-0.5 left-0.5 z-[5] flex h-3.5 w-3.5 items-center justify-center rounded-full border border-[#52525b]/80 bg-[#18181b]/90 text-[#a1a1aa] shadow-sm sm:h-4 sm:w-4"
    >
      <Check className="h-2.5 w-2.5" strokeWidth={2.8} />
    </span>
  );
}

function WallTextureOverlay() {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full opacity-35"
    >
      <path
        d="M0 10H40M0 20H40M0 30H40M10 0V10M30 0V10M20 10V20M10 20V30M30 20V30M20 30V40"
        stroke="#ffffff"
        strokeWidth="0.9"
      />
    </svg>
  );
}

function TrappedBarsOverlay() {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="pointer-events-none absolute inset-[3%] z-[4] h-[94%] w-[94%]"
    >
      <rect
        x="2"
        y="2"
        width="60"
        height="60"
        rx="4"
        fill="#09090b"
        fillOpacity="0.28"
        stroke="#18181b"
        strokeWidth="3.5"
      />
      <path
        d="M16 4V60M27 4V60M37 4V60M48 4V60"
        stroke="#09090b"
        strokeWidth="3.6"
        strokeLinecap="square"
      />
      <path
        d="M16 4V60M27 4V60M37 4V60M48 4V60"
        stroke="#71717a"
        strokeOpacity="0.6"
        strokeWidth="1"
        strokeLinecap="square"
      />
      <path d="M4 17H60M4 47H60" stroke="#09090b" strokeWidth="2.8" />
    </svg>
  );
}

function renderSvgArrowLine({ from, to, isFlipped, color, opacity = 0.82, markerId }) {
  const start = logicalToVisual(from.row, from.col, isFlipped);
  const end = logicalToVisual(to.row, to.col, isFlipped);
  const x1 = (start.vCol + 0.5) * 100;
  const y1 = (start.vRow + 0.5) * 100;
  const x2 = (end.vCol + 0.5) * 100;
  const y2 = (end.vRow + 0.5) * 100;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;

  return (
    <line
      x1={x1 + ux * 16}
      y1={y1 + uy * 16}
      x2={x2 - ux * 24}
      y2={y2 - uy * 24}
      stroke={color}
      strokeOpacity={opacity}
      strokeWidth="16"
      strokeLinecap="round"
      markerEnd={`url(#${markerId})`}
    />
  );
}

function getSquareAriaLabel(row, col, piece, legalMove, hasCrater) {
  const squareName = toSquare(row, col);
  const parts = [squareName];

  if (piece) {
    const colorLabel = piece.color === COLORS.WHITE ? 'белый' : 'чёрный';
    const pieceName = PIECE_LABELS[piece.type] ?? piece.type;
    const isWall = hasEffect(piece, EFFECT_TYPES.WALL);
    const isTrapped = hasEffect(piece, EFFECT_TYPES.TRAPPED);
    const suffix = isWall ? ' (неуязвимая стена)' : isTrapped ? ' (в плену)' : '';
    parts.push(`${colorLabel} ${pieceName}${suffix}`);
  } else {
    parts.push('пустая клетка');
  }

  if (hasCrater) {
    parts.push('кратер');
  }

  if (legalMove) {
    if (legalMove.isWallTarget) {
      parts.push('атака стены уничтожит вашу фигуру');
    } else {
      parts.push(legalMove.isCapture ? 'взятие доступно' : 'ход доступен');
    }
  }

  return parts.join(', ');
}

export function ChessBoard({
  board,
  cells = [],
  turn,
  selectedSquare,
  legalMoves = [],
  lastMove = null,
  lastEvent = null,
  trailEvent = null,
  trailTriggerKey = null,
  moveEvaluation = null,
  reviewBadge = null,
  reviewArrow = null,
  boardTheme = BOARD_THEMES[0],
  showCoordinates = null,
  isFlipped = false,
  isBotMatch = false,
  viewerColor = null,
  reviewMode = false,
  clearDrawingsKey = null,
  countdown = null,
  countdownTitle = '',
  targetingMode = false,
  validTargetSquares = [],
  targetingAccentColor = '#e09f24',
  hintSquare = null,
  disabled = false,
  onSquareClick,
  onPieceDrop,
}) {
  const arrowUid = useId().replace(/:/g, '');
  const { settings } = useSettings();
  const effectiveShowCoordinates =
    typeof showCoordinates === 'boolean'
      ? showCoordinates
      : settings.showCoordinates;
  const boardRef = useRef(null);
  const suppressNextClickRef = useRef(false);

  // Active left-button / touch drag session
  const [dragState, setDragState] = useState(null);
  const dragRef = useRef(null);

  // User right-click annotations (kept completely separate from reviewArrow)
  const [userArrows, setUserArrows] = useState([]);
  const [userHighlights, setUserHighlights] = useState({});
  const [draftArrow, setDraftArrow] = useState(null);
  const rightPressRef = useRef(null);

  const effectiveVfxEvent = trailEvent ?? lastEvent;
  const effectiveVfxKey =
    trailTriggerKey ??
    (effectiveVfxEvent
      ? `${effectiveVfxEvent.timestamp ?? 0}-${effectiveVfxEvent.type ?? ''}-${effectiveVfxEvent.abilityId ?? ''}`
      : null);

  // Keep latest callbacks/props accessible inside window listeners without re-binding churn
  const latestRef = useRef({});
  latestRef.current = {
    isFlipped,
    legalMoves,
    onSquareClick,
    onPieceDrop,
    disabled,
  };

  const legalMoveMap = useMemo(
    () => new Map(legalMoves.map((move) => [`${move.row}-${move.col}`, move])),
    [legalMoves]
  );

  const validTargetSet = useMemo(
    () => new Set(validTargetSquares.map((sq) => `${sq.row}-${sq.col}`)),
    [validTargetSquares]
  );

  // Clear all user arrows & highlights on move, ability, review step, or reset
  useEffect(() => {
    setUserArrows([]);
    setUserHighlights({});
    setDraftArrow(null);
    rightPressRef.current = null;
  }, [clearDrawingsKey]);

  // Cancel active piece drag if board becomes disabled (e.g., bot turn, countdown, game over)
  useEffect(() => {
    if (disabled && dragRef.current) {
      dragRef.current = null;
      setDragState(null);
    }
  }, [disabled]);

  // Global window pointer listeners for smooth Drag-and-Drop & Right-Click Arrows
  useEffect(() => {
    function handleWindowPointerMove(event) {
      // 1. Handle piece drag-and-drop
      const activeDrag = dragRef.current;
      if (activeDrag && event.pointerId === activeDrag.pointerId) {
        const dx = event.clientX - activeDrag.startX;
        const dy = event.clientY - activeDrag.startY;
        const movedEnough =
          activeDrag.isDragging || Math.hypot(dx, dy) >= DRAG_THRESHOLD_PX;

        if (movedEnough) {
          const offsetY =
            activeDrag.pointerType === 'touch' ? TOUCH_DRAG_OFFSET_Y : 0;
          const targetY = event.clientY - offsetY;
          const rect = boardRef.current?.getBoundingClientRect();
          const hoverSquare = clientPointToSquare(
            event.clientX,
            targetY,
            rect,
            latestRef.current.isFlipped
          );

          const nextDrag = {
            ...activeDrag,
            isDragging: true,
            x: event.clientX,
            y: targetY,
            hoverSquare,
          };
          dragRef.current = nextDrag;
          setDragState(nextDrag);
        }
      }

      // 2. Handle live preview for right-click arrow drawing
      const activeRight = rightPressRef.current;
      if (activeRight && event.pointerId === activeRight.pointerId) {
        const rect = boardRef.current?.getBoundingClientRect();
        const overSquare = clientPointToSquare(
          event.clientX,
          event.clientY,
          rect,
          latestRef.current.isFlipped
        );
        if (
          overSquare &&
          (overSquare.row !== activeRight.from.row ||
            overSquare.col !== activeRight.from.col)
        ) {
          setDraftArrow({
            from: activeRight.from,
            to: overSquare,
            color: getAnnotationColor(event),
          });
        } else {
          setDraftArrow(null);
        }
      }
    }

    function handleWindowPointerUp(event) {
      // 1. Finish piece drag-and-drop
      const activeDrag = dragRef.current;
      if (activeDrag && event.pointerId === activeDrag.pointerId) {
        dragRef.current = null;
        setDragState(null);

        // Suppress synthetic click that fires immediately after pointerup
        suppressNextClickRef.current = true;
        window.setTimeout(() => {
          suppressNextClickRef.current = false;
        }, 60);

        if (activeDrag.isDragging) {
          if (latestRef.current.disabled) {
            return;
          }
          const offsetY =
            activeDrag.pointerType === 'touch' ? TOUCH_DRAG_OFFSET_Y : 0;
          const rect = boardRef.current?.getBoundingClientRect();
          const dropSquare = clientPointToSquare(
            event.clientX,
            event.clientY - offsetY,
            rect,
            latestRef.current.isFlipped
          );

          if (dropSquare) {
            const isLegalDrop = latestRef.current.legalMoves.some(
              (m) => m.row === dropSquare.row && m.col === dropSquare.col
            );
            if (isLegalDrop) {
              if (latestRef.current.onPieceDrop) {
                latestRef.current.onPieceDrop(activeDrag.from, dropSquare);
              } else {
                latestRef.current.onSquareClick?.(dropSquare.row, dropSquare.col);
              }
            }
          }
        } else if (activeDrag.wasAlreadySelected) {
          // Simple click on an already-selected piece toggles it off
          latestRef.current.onSquareClick?.(activeDrag.from.row, activeDrag.from.col);
        }
        return;
      }

      // 2. Finish right-click highlight or arrow
      const activeRight = rightPressRef.current;
      if (activeRight && event.pointerId === activeRight.pointerId) {
        rightPressRef.current = null;
        setDraftArrow(null);

        const rect = boardRef.current?.getBoundingClientRect();
        const toSquareCoord = clientPointToSquare(
          event.clientX,
          event.clientY,
          rect,
          latestRef.current.isFlipped
        );

        if (!toSquareCoord) {
          return;
        }

        const color = getAnnotationColor(event);
        const { from } = activeRight;

        if (from.row === toSquareCoord.row && from.col === toSquareCoord.col) {
          // Simple right-click: toggle square highlight
          const cellKey = `${from.row}-${from.col}`;
          setUserHighlights((prev) => {
            const next = { ...prev };
            if (next[cellKey] === color) {
              delete next[cellKey];
            } else {
              next[cellKey] = color;
            }
            return next;
          });
        } else {
          // Right-drag between two cells: toggle arrow
          const arrowKey = `${from.row},${from.col}->${toSquareCoord.row},${toSquareCoord.col}`;
          setUserArrows((prev) => {
            const existingIndex = prev.findIndex((a) => a.key === arrowKey);
            if (existingIndex !== -1) {
              if (prev[existingIndex].color === color) {
                return prev.filter((_, idx) => idx !== existingIndex);
              }
              return prev.map((item, idx) =>
                idx === existingIndex ? { ...item, color } : item
              );
            }
            return [...prev, { key: arrowKey, from, to: toSquareCoord, color }];
          });
        }
      }
    }

    function handleWindowPointerCancel(event) {
      if (dragRef.current && event.pointerId === dragRef.current.pointerId) {
        dragRef.current = null;
        setDragState(null);
      }
      if (rightPressRef.current && event.pointerId === rightPressRef.current.pointerId) {
        rightPressRef.current = null;
        setDraftArrow(null);
      }
    }

    window.addEventListener('pointermove', handleWindowPointerMove);
    window.addEventListener('pointerup', handleWindowPointerUp);
    window.addEventListener('pointercancel', handleWindowPointerCancel);
    return () => {
      window.removeEventListener('pointermove', handleWindowPointerMove);
      window.removeEventListener('pointerup', handleWindowPointerUp);
      window.removeEventListener('pointercancel', handleWindowPointerCancel);
    };
  }, []);

  function clearUserAnnotations() {
    setUserArrows((prev) => (prev.length > 0 ? [] : prev));
    setUserHighlights((prev) => (Object.keys(prev).length > 0 ? {} : prev));
    setDraftArrow(null);
  }

  function handleSquarePointerDown(event, row, col, piece) {
    // Right mouse button (button === 2): highlight or arrow drawing (allowed even in Review Mode)
    if (event.button === 2) {
      event.preventDefault();
      rightPressRef.current = {
        from: { row, col },
        pointerId: event.pointerId,
      };
      return;
    }

    // Ignore middle button or non-primary buttons
    if (event.button !== 0) {
      return;
    }

    // Any normal left click / touch on the board immediately clears user drawings
    clearUserAnnotations();

    if (disabled || targetingMode) {
      return;
    }

    const isMovableOwnPiece =
      piece !== null &&
      piece.color === turn &&
      !hasEffect(piece, EFFECT_TYPES.WALL) &&
      !hasEffect(piece, EFFECT_TYPES.TRAPPED);

    if (!isMovableOwnPiece) {
      return;
    }

    const wasAlreadySelected =
      selectedSquare !== null &&
      selectedSquare.row === row &&
      selectedSquare.col === col;

    // Immediately highlight legal moves on press (without waiting for release)
    if (!wasAlreadySelected) {
      onSquareClick?.(row, col);
    }

    const rect = boardRef.current?.getBoundingClientRect();
    const squareSize = rect ? rect.width / 8 : 64;

    const session = {
      pointerId: event.pointerId,
      pointerType: event.pointerType || 'mouse',
      from: { row, col },
      piece,
      startX: event.clientX,
      startY: event.clientY,
      x: event.clientX,
      y: event.clientY,
      squareSize,
      isDragging: false,
      hoverSquare: { row, col },
      wasAlreadySelected,
    };

    dragRef.current = session;
  }

  function handleSquareButtonClick(row, col) {
    if (suppressNextClickRef.current) {
      suppressNextClickRef.current = false;
      return;
    }
    clearUserAnnotations();
    onSquareClick?.(row, col);
  }

  const renderedPieces = useMemo(() => {
    const list = [];
    for (let row = 0; row < board.length; row += 1) {
      for (let col = 0; col < board[row].length; col += 1) {
        const piece = board[row][col];
        if (piece) {
          list.push({ row, col, piece });
        }
      }
    }
    list.sort((a, b) => a.piece.id.localeCompare(b.piece.id));
    return list;
  }, [board]);

  const allUserArrows = draftArrow
    ? [...userArrows, { ...draftArrow, key: '__draft__', isDraft: true }]
    : userArrows;

  const badgeCoords = reviewBadge
    ? logicalToVisual(reviewBadge.row, reviewBadge.col, isFlipped)
    : moveEvaluation
      ? logicalToVisual(moveEvaluation.row, moveEvaluation.col, isFlipped)
      : null;

  return (
    <div
      ref={boardRef}
      onContextMenu={(event) => event.preventDefault()}
      style={
        targetingMode
          ? { boxShadow: `0 0 0 2px ${targetingAccentColor}, 0 25px 50px -12px rgba(0,0,0,0.75)` }
          : undefined
      }
      className={[
        'relative aspect-square w-full touch-none overflow-hidden rounded-md shadow-2xl shadow-black/55 select-none',
        targetingMode ? '' : 'ring-1 ring-[var(--border-main)]',
      ].join(' ')}
    >
      {/* Interactive 8x8 square grid in visual order (respecting isFlipped) */}
      <div
        role="grid"
        aria-label="Шахматная доска 8 на 8"
        className="grid h-full w-full grid-cols-8 grid-rows-8"
      >
        {VISUAL_GRID_COORDS.map(({ vRow, vCol }) => {
          const { row, col } = visualToLogical(vRow, vCol, isFlipped);
          const key = `${row}-${col}`;
          const piece = board[row]?.[col] ?? null;
          const isLight = (row + col) % 2 === 0;
          const isSelected =
            selectedSquare !== null &&
            selectedSquare.row === row &&
            selectedSquare.col === col;
          const legalMove = legalMoveMap.get(key) ?? null;
          const cell = cells?.[row]?.[col] ?? null;
          const craterEffect = getEffect(cell, EFFECT_TYPES.CRATER);
          const isWall = hasEffect(piece, EFFECT_TYPES.WALL);
          const isTrapped = hasEffect(piece, EFFECT_TYPES.TRAPPED);

          const isLastMoveFrom =
            Boolean(lastMove?.from) &&
            lastMove.from.row === row &&
            lastMove.from.col === col;
          const isLastMoveTo =
            Boolean(lastMove?.to) &&
            lastMove.to.row === row &&
            lastMove.to.col === col;
          const userHighlightColor = userHighlights[key] ?? null;

          const isDragHoverTarget =
            Boolean(dragState?.isDragging) &&
            Boolean(dragState?.hoverSquare) &&
            dragState.hoverSquare.row === row &&
            dragState.hoverSquare.col === col &&
            Boolean(legalMove);

          const isValidAbilityTarget = targetingMode && validTargetSet.has(key);
          const isHintedSquare =
            hintSquare !== null &&
            hintSquare.row === row &&
            hintSquare.col === col;

          const isOwnPiece =
            !disabled &&
            !targetingMode &&
            piece !== null &&
            piece.color === turn &&
            !isWall &&
            !isTrapped;
          const isInteractive =
            !disabled &&
            (targetingMode
              ? isValidAbilityTarget
              : isOwnPiece || legalMove !== null);

          const baseSquareColor = isLight ? boardTheme.light : boardTheme.dark;
          const coordColor = isLight ? boardTheme.dark : boardTheme.light;

          let highlightOverlay = null;
          if (isSelected) {
            highlightOverlay = boardTheme.selected;
          } else if (isLastMoveFrom || isLastMoveTo) {
            highlightOverlay = isLight
              ? boardTheme.lastMoveLight
              : boardTheme.lastMoveDark;
          }

          return (
            <button
              key={key}
              type="button"
              onPointerDown={(event) => handleSquarePointerDown(event, row, col, piece)}
              onClick={() => handleSquareButtonClick(row, col)}
              aria-label={getSquareAriaLabel(
                row,
                col,
                piece,
                legalMove,
                Boolean(craterEffect)
              )}
              aria-pressed={isSelected}
              style={{ backgroundColor: baseSquareColor }}
              className={[
                'relative flex items-center justify-center focus-visible:z-20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--accent)]',
                isInteractive
                  ? dragState?.isDragging
                    ? 'cursor-grabbing'
                    : isOwnPiece
                      ? 'cursor-grab'
                      : 'cursor-pointer'
                  : 'cursor-default',
              ].join(' ')}
            >
              {/* Selected / last-move translucent tint */}
              {highlightOverlay && (
                <span
                  aria-hidden="true"
                  style={{ backgroundColor: highlightOverlay }}
                  className="pointer-events-none absolute inset-0 z-[1]"
                />
              )}

              {/* Valid piece-targeting dashed highlight */}
              {isValidAbilityTarget && (
                <span
                  aria-hidden="true"
                  style={{
                    borderColor: targetingAccentColor,
                    backgroundColor: hexToRgba(targetingAccentColor, 0.2),
                  }}
                  className="pointer-events-none absolute inset-[3px] z-[16] rounded-[4px] border-2 border-dashed"
                />
              )}

              {/* Puzzle Level-2 hint square highlight */}
              {isHintedSquare && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-[3px] z-[16] animate-pulse rounded-[4px] border-2 border-[#f59e0b] bg-[#f59e0b]/25 shadow-[inset_0_0_12px_rgba(245,158,11,0.55)]"
                />
              )}

              {/* User right-click highlight overlay */}
              {userHighlightColor && (
                <span
                  aria-hidden="true"
                  style={{ backgroundColor: hexToRgba(userHighlightColor, 0.56) }}
                  className="pointer-events-none absolute inset-0 z-[2]"
                />
              )}

              {/* Drag-and-drop legal target hover ring */}
              {isDragHoverTarget && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 z-[16] ring-[3px] ring-inset ring-white/90"
                />
              )}

              {/* Subtle arrival pulse on destination cell */}
              {isLastMoveTo && lastEvent?.timestamp && (
                <span
                  key={`pulse-${lastEvent.timestamp}`}
                  aria-hidden="true"
                  className="animate-last-move-pulse pointer-events-none absolute inset-0 z-[2]"
                />
              )}

              {/* Crater cell effect */}
              {craterEffect && <CraterOverlay turnsLeft={craterEffect.turnsLeft ?? 1} />}

              {/* Rank coordinate (1-8) always along visual left edge */}
              {effectiveShowCoordinates && vCol === 0 && (
                <span
                  aria-hidden="true"
                  style={{ color: coordColor }}
                  className="pointer-events-none absolute top-[3px] left-[4px] z-[3] text-[10px] font-bold leading-none sm:text-[11px]"
                >
                  {RANKS[row]}
                </span>
              )}

              {/* File coordinate (a-h) always along visual bottom edge */}
              {effectiveShowCoordinates && vRow === 7 && (
                <span
                  aria-hidden="true"
                  style={{ color: coordColor }}
                  className="pointer-events-none absolute right-[4px] bottom-[3px] z-[3] text-[10px] font-bold leading-none sm:text-[11px]"
                >
                  {FILES[col]}
                </span>
              )}

              {/* Capture ring around edges of square */}
              {legalMove?.isCapture && (
                <span
                  aria-hidden="true"
                  className={[
                    'pointer-events-none absolute inset-[6%] z-[15] rounded-full border-[5px] sm:border-[6px]',
                    legalMove.isWallTarget
                      ? 'border-[#ef4444]/85'
                      : 'border-black/25',
                  ].join(' ')}
                />
              )}

              {/* Legal empty-square dot in center */}
              {legalMove && !legalMove.isCapture && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none relative z-[15] h-[30%] w-[30%] rounded-full bg-black/25"
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Smoothly gliding pieces layer */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-10 overflow-hidden"
      >
        {renderedPieces.map(({ row, col, piece }) => {
          const { vRow, vCol } = logicalToVisual(row, col, isFlipped);
          const isWall = hasEffect(piece, EFFECT_TYPES.WALL);
          const isTrapped = hasEffect(piece, EFFECT_TYPES.TRAPPED);
          const isCleared = hasEffect(piece, EFFECT_TYPES.CLEARED);
          const isSnakeHead = hasEffect(piece, EFFECT_TYPES.SNAKE_HEAD);
          const isSnakeConverted = hasEffect(piece, EFFECT_TYPES.SNAKE_CONVERTED);
          // Honest stealth visibility:
          // - Game Review: revealed for both sides so the post-game breakdown shows the full truth.
          // - Online Match (viewerColor provided): ONLY visible if piece.color === viewerColor (spectator sees none).
          // - Vs Bot: only White (human) sees own realKing & decoyKing hints; Bot's disguise is 100% hidden.
          // - Pass & Play: completely hidden for both sides after the 1.5s pawn flash.
          const canSeeSecret = reviewMode
            ? true
            : viewerColor !== null
              ? piece.color === viewerColor
              : isBotMatch && piece.color === COLORS.WHITE;
          const showSecretKing =
            canSeeSecret && hasEffect(piece, EFFECT_TYPES.REAL_KING);
          const showDecoyHint =
            canSeeSecret && hasEffect(piece, EFFECT_TYPES.DECOY_KING);

          const isBeingDragged =
            Boolean(dragState?.isDragging) &&
            dragState.from.row === row &&
            dragState.from.col === col;

          return (
            <div
              key={piece.id}
              style={{
                transform: `translate3d(${vCol * 100}%, ${vRow * 100}%, 0)`,
              }}
              className="absolute top-0 left-0 h-[12.5%] w-[12.5%] transition-transform duration-220 ease-out will-change-transform"
            >
              <div
                className={[
                  'animate-piece-spawn relative flex h-full w-full items-center justify-center p-[2%] transition-opacity duration-100',
                  isWall ? 'bg-[#121215]/45' : '',
                  isBeingDragged ? 'opacity-30' : 'opacity-100',
                ].join(' ')}
              >
                {isWall && (
                  <>
                    <WallTextureOverlay />
                    <span className="pointer-events-none absolute inset-[4%] rounded-sm border-2 border-white/95 shadow-sm" />
                    <WallShieldBadge />
                  </>
                )}

                {isSnakeHead && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-[4%] z-[1] rounded-md border-2 border-[#22c55e] bg-[#22c55e]/16 shadow-[0_0_14px_rgba(34,197,94,0.65)]"
                  />
                )}

                {isSnakeConverted && !isSnakeHead && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-[6%] z-[1] rounded-md border-[1.5px] border-[#22c55e]/90 shadow-[0_0_7px_rgba(34,197,94,0.38)]"
                  />
                )}

                {showDecoyHint && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-[7%] rounded-sm border-[1.5px] border-dashed border-[#9ca3af]/75"
                  />
                )}

                {isTrapped && <TrappedBarsOverlay />}
                {isCleared && !isWall && <ClearedCheckBadge />}
                {showSecretKing && <SecretKingBadge />}

                <ChessPieceIcon
                  type={piece.type}
                  color={piece.color}
                  className={`relative z-[2] h-full w-full ${
                    showDecoyHint ? 'opacity-80' : ''
                  }`}
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* Floating dragged piece ghost following cursor/finger (lifted 48px & scale-125 on touch) */}
      {dragState?.isDragging && dragState.piece && (
        <div
          aria-hidden="true"
          style={{
            width: `${dragState.squareSize}px`,
            height: `${dragState.squareSize}px`,
            left: `${dragState.x}px`,
            top: `${dragState.y}px`,
          }}
          className={[
            'pointer-events-none fixed z-50 -translate-x-1/2 -translate-y-1/2 drop-shadow-[0_14px_20px_rgba(0,0,0,0.7)]',
            dragState.pointerType === 'touch' ? 'scale-125' : 'scale-110',
          ].join(' ')}
        >
          <ChessPieceIcon
            type={dragState.piece.type}
            color={dragState.piece.color}
            className="h-full w-full"
          />
        </div>
      )}

      {/* Modular SVG + CSS VFX overlay (core combat + flagship abilities + snake trail) */}
      <BoardVfxLayer
        event={effectiveVfxEvent}
        triggerKey={effectiveVfxKey}
        isFlipped={isFlipped}
      />

      {/* Green translucent best-move arrow in Game Review (separate from user arrows) */}
      {reviewArrow?.from && reviewArrow?.to && (
        <svg
          viewBox="0 0 800 800"
          fill="none"
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[18] h-full w-full"
        >
          <defs>
            <marker
              id={`${arrowUid}-best-arrow`}
              markerWidth="5.5"
              markerHeight="5.5"
              refX="3.9"
              refY="2.75"
              orient="auto"
            >
              <path d="M0.4 0.5L5.1 2.75L0.4 5Z" fill="rgba(34, 197, 94, 0.9)" />
            </marker>
          </defs>
          {renderSvgArrowLine({
            from: reviewArrow.from,
            to: reviewArrow.to,
            isFlipped,
            color: '#22c55e',
            opacity: 0.85,
            markerId: `${arrowUid}-best-arrow`,
          })}
        </svg>
      )}

      {/* User right-click arrows SVG overlay (separate layer, never overwrites reviewArrow) */}
      {allUserArrows.length > 0 && (
        <svg
          viewBox="0 0 800 800"
          fill="none"
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[19] h-full w-full"
        >
          <defs>
            {allUserArrows.map((arrow, idx) => (
              <marker
                key={`um-${arrow.key}-${idx}`}
                id={`${arrowUid}-uarrow-${idx}`}
                markerWidth="5.5"
                markerHeight="5.5"
                refX="3.9"
                refY="2.75"
                orient="auto"
              >
                <path
                  d="M0.4 0.5L5.1 2.75L0.4 5Z"
                  fill={arrow.color}
                  fillOpacity={arrow.isDraft ? 0.65 : 0.85}
                />
              </marker>
            ))}
          </defs>
          {allUserArrows.map((arrow, idx) => (
            <g key={`ua-${arrow.key}-${idx}`}>
              {renderSvgArrowLine({
                from: arrow.from,
                to: arrow.to,
                isFlipped,
                color: arrow.color,
                opacity: arrow.isDraft ? 0.6 : 0.8,
                markerId: `${arrowUid}-uarrow-${idx}`,
              })}
            </g>
          ))}
        </svg>
      )}

      {/* Persistent review evaluation badge OR live animated evaluation badge */}
      {reviewBadge && badgeCoords ? (
        <div
          style={{
            transform: `translate3d(${badgeCoords.vCol * 100}%, ${badgeCoords.vRow * 100}%, 0)`,
          }}
          className="pointer-events-none absolute top-0 left-0 z-20 h-[12.5%] w-[12.5%] transition-transform duration-200 ease-out"
        >
          <span
            aria-label={`Оценка хода: ${reviewBadge.label}`}
            style={{
              backgroundColor: reviewBadge.color,
              color: reviewBadge.textColor,
            }}
            className="font-display absolute top-0.5 right-0.5 flex h-6 w-6 items-center justify-center rounded-full border-2 border-[#121215] text-[10px] font-extrabold leading-none shadow-lg sm:h-7 sm:w-7 sm:text-[11px]"
          >
            {reviewBadge.symbol}
          </span>
        </div>
      ) : (
        moveEvaluation &&
        badgeCoords && (
          <div
            key={`eval-${lastEvent?.timestamp ?? 'static'}-${moveEvaluation.row}-${moveEvaluation.col}-${moveEvaluation.symbol}`}
            style={{
              transform: `translate3d(${badgeCoords.vCol * 100}%, ${badgeCoords.vRow * 100}%, 0)`,
            }}
            className="pointer-events-none absolute top-0 left-0 z-20 h-[12.5%] w-[12.5%]"
          >
            <span
              aria-label={
                moveEvaluation.tone === 'blunder'
                  ? 'Оценка хода: грубая ошибка'
                  : 'Оценка хода: блестящий ход'
              }
              className={[
                'animate-eval-badge absolute top-0.5 right-0.5 flex h-5 w-5 items-center justify-center rounded-full border-2 border-[#121215] font-mono text-[10px] font-extrabold leading-none shadow-md sm:h-6 sm:w-6 sm:text-[11px]',
                moveEvaluation.tone === 'blunder'
                  ? 'bg-[#e53935] text-white'
                  : moveEvaluation.tone === 'inaccuracy'
                    ? 'bg-[#f7c631] text-[#1f1602]'
                    : moveEvaluation.tone === 'great'
                      ? 'bg-[#5c9ce6] text-[#061524]'
                      : 'bg-[#26c2a3] text-[#081c18]',
              ].join(' ')}
            >
              {moveEvaluation.symbol}
            </span>
          </div>
        )
      )}

      {/* Large 3-2-1 countdown overlay for Gagarin Cannon */}
      {countdown !== null && (
        <div
          role="status"
          aria-live="assertive"
          className="absolute inset-0 z-30 flex items-center justify-center bg-[var(--bg-sidebar)]/82 backdrop-blur-[2px]"
        >
          <div className="relative flex min-w-52 flex-col items-center rounded-lg border border-[var(--accent)] bg-[var(--bg-card)] px-10 py-8 text-center shadow-2xl">
            <span className="font-mono text-xs font-semibold tracking-[0.18em] text-[var(--accent)] uppercase">
              {countdownTitle || 'Запуск'}
            </span>

            <div className="relative mt-3 flex h-24 w-24 items-center justify-center sm:h-28 sm:w-28">
              <span
                key={`ring-${countdown}`}
                aria-hidden="true"
                className="animate-countdown-ring absolute inset-0 rounded-full border-2 border-[var(--accent)]/70"
              />
              <span
                key={`num-${countdown}`}
                className="animate-countdown-pop font-mono text-7xl font-extrabold leading-none text-[var(--text-main)] sm:text-8xl"
              >
                {countdown}
              </span>
            </div>

            <div className="mt-4 flex items-center gap-2" aria-hidden="true">
              {[3, 2, 1].map((step) => (
                <span
                  key={step}
                  className={`h-1.5 w-7 rounded-full transition-colors ${
                    step >= countdown ? 'bg-[var(--accent)]' : 'bg-[var(--border-main)]'
                  }`}
                />
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
