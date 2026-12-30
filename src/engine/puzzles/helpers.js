import {
  BOARD_SIZE,
  COLORS,
  EFFECT_TYPES,
  GAME_MODES,
  GAME_STATUS,
} from '../constants.js';
import {
  createInitialCells,
  createPiece,
  fromSquare,
} from '../board.js';
import { clampEnergy, isKingDuel } from '../rules.js';

export const PUZZLE_DIFFICULTIES = Object.freeze({
  EASY: 'easy',
  MEDIUM: 'medium',
  HARD: 'hard',
});

export const PUZZLE_DIFFICULTY_META = Object.freeze({
  [PUZZLE_DIFFICULTIES.EASY]: Object.freeze({
    id: 'easy',
    label: 'Лёгкая',
    filterLabel: 'Лёгкие',
    color: '#22c55e',
    bg: 'rgba(34, 197, 94, 0.16)',
    border: 'rgba(34, 197, 94, 0.45)',
  }),
  [PUZZLE_DIFFICULTIES.MEDIUM]: Object.freeze({
    id: 'medium',
    label: 'Средняя',
    filterLabel: 'Средние',
    color: '#f59e0b',
    bg: 'rgba(245, 158, 11, 0.16)',
    border: 'rgba(245, 158, 11, 0.45)',
  }),
  [PUZZLE_DIFFICULTIES.HARD]: Object.freeze({
    id: 'hard',
    label: 'Сложная',
    filterLabel: 'Сложные',
    color: '#ef4444',
    bg: 'rgba(239, 68, 68, 0.16)',
    border: 'rgba(239, 68, 68, 0.45)',
  }),
});

/**
 * Converts algebraic square notation (e.g. 'e4') to board coordinates { row, col }.
 */
export function squareToCoords(square) {
  return fromSquare(square);
}

/**
 * Builds an initial game state directly from a declarative puzzle definition.
 */
export function buildPuzzleState(puzzle) {
  const board = Array.from({ length: BOARD_SIZE }, () =>
    Array.from({ length: BOARD_SIZE }, () => null)
  );

  (puzzle.pieces ?? []).forEach((spec, idx) => {
    const coords = squareToCoords(spec.square);
    if (!coords) {
      throw new Error(
        `Invalid square "${spec.square}" in puzzle "${puzzle.id}"`
      );
    }
    if (board[coords.row][coords.col] !== null) {
      throw new Error(
        `Duplicate piece on square "${spec.square}" in puzzle "${puzzle.id}"`
      );
    }

    const prefix = spec.color === COLORS.WHITE ? 'w' : 'b';
    board[coords.row][coords.col] = createPiece({
      id: spec.id ?? `pz-${puzzle.id}-${idx}-${prefix}-${spec.type}-${spec.square}`,
      type: spec.type,
      color: spec.color,
      effects: Array.isArray(spec.effects) ? spec.effects : [],
    });
  });

  const turn = puzzle.turn ?? COLORS.WHITE;
  const turnOffset = Math.max(0, (puzzle.turnNumber ?? 1) - 1);
  const whiteDeck = Array.isArray(puzzle.whiteDeck) ? [...puzzle.whiteDeck] : [];
  const blackDeck = Array.isArray(puzzle.blackDeck) ? [...puzzle.blackDeck] : [];

  return {
    board,
    cells: createInitialCells(),
    mode: GAME_MODES.TACTICS,
    deck: whiteDeck,
    whiteDeck,
    blackDeck,
    decks: {
      [COLORS.WHITE]: whiteDeck,
      [COLORS.BLACK]: blackDeck,
    },
    isKingDuel: isKingDuel(board),
    turn,
    turnCount: {
      [COLORS.WHITE]: turnOffset,
      [COLORS.BLACK]: turnOffset,
    },
    abilityUsage: {
      [COLORS.WHITE]: {},
      [COLORS.BLACK]: {},
    },
    status: GAME_STATUS.PLAYING,
    winner: null,
    energy: {
      [COLORS.WHITE]: clampEnergy(puzzle.whiteEnergy ?? 0),
      [COLORS.BLACK]: clampEnergy(puzzle.blackEnergy ?? 0),
    },
    lastMove: null,
    lastEvent: null,
    moveEvaluation: null,
    captured: {
      [COLORS.WHITE]: [],
      [COLORS.BLACK]: [],
    },
    moveHistory: [],
  };
}

/**
 * Builds an 8x8 CardPreviewBoard-compatible preview object for a puzzle card.
 * Never leaks hidden enemy realKing/decoyKing effects!
 */
export function buildPuzzlePreview(puzzle) {
  const pieces = [];

  for (const spec of puzzle.pieces ?? []) {
    const coords = squareToCoords(spec.square);
    if (!coords) continue;

    let visibleEffect = null;
    const effects = Array.isArray(spec.effects) ? spec.effects : [];
    if (effects.some((e) => e.type === EFFECT_TYPES.WALL)) {
      visibleEffect = 'wall';
    } else if (effects.some((e) => e.type === EFFECT_TYPES.TRAPPED)) {
      visibleEffect = 'trapped';
    } else if (effects.some((e) => e.type === EFFECT_TYPES.SNAKE_HEAD)) {
      visibleEffect = 'snakeHead';
    } else if (effects.some((e) => e.type === EFFECT_TYPES.SNAKE_CONVERTED)) {
      visibleEffect = 'snakeConverted';
    } else if (effects.some((e) => e.type === EFFECT_TYPES.CLEARED)) {
      visibleEffect = 'cleared';
    } else if (
      spec.color === COLORS.WHITE &&
      effects.some((e) => e.type === EFFECT_TYPES.REAL_KING)
    ) {
      visibleEffect = 'secretKing';
    } else if (
      spec.color === COLORS.WHITE &&
      effects.some((e) => e.type === EFFECT_TYPES.DECOY_KING)
    ) {
      visibleEffect = 'decoy';
    }

    pieces.push({
      type: spec.type,
      color: spec.color,
      x: coords.col,
      y: coords.row,
      ...(visibleEffect ? { effect: visibleEffect } : {}),
    });
  }

  return {
    cols: BOARD_SIZE,
    rows: BOARD_SIZE,
    pieces,
    highlights: [],
    arrows: [],
    badges: [],
    markers: [],
  };
}
