import {
  ABILITY_CATEGORIES,
  ABILITY_TARGETING,
  BOARD_SIZE,
  COLORS,
  PIECE_TYPES,
} from '../constants.js';
import {
  destroyPiece,
  getEmptyCells,
  getOpponentColor,
  getPiecesInArea,
  spawnPiece,
} from '../boardHelpers.js';

const MAX_BISHOPS_TO_SPAWN = 4;
const WHITE_ROW_PRIORITY = Object.freeze([5, 6, 4, 7]);
const BLACK_ROW_PRIORITY = Object.freeze([2, 1, 3, 0]);
const COL_PRIORITY = Object.freeze([2, 5, 3, 4, 1, 6, 0, 7]);

function getPlayerHalfArea(player) {
  return player === COLORS.WHITE
    ? { startRow: 4, endRow: 7, startCol: 0, endCol: BOARD_SIZE - 1 }
    : { startRow: 0, endRow: 3, startCol: 0, endCol: BOARD_SIZE - 1 };
}

function getOpponentQueens(board, player) {
  const opponent = getOpponentColor(player);
  return getPiecesInArea(
    board,
    null,
    (piece) => piece.color === opponent && piece.type === PIECE_TYPES.QUEEN
  );
}

function getPrioritizedEmptyHalfCells(board, player) {
  const rowPriority =
    player === COLORS.WHITE ? WHITE_ROW_PRIORITY : BLACK_ROW_PRIORITY;
  const emptyCells = getEmptyCells(board, getPlayerHalfArea(player));

  emptyCells.sort((a, b) => {
    const rowDiff = rowPriority.indexOf(a.row) - rowPriority.indexOf(b.row);
    if (rowDiff !== 0) {
      return rowDiff;
    }
    return COL_PRIORITY.indexOf(a.col) - COL_PRIORITY.indexOf(b.col);
  });

  return emptyCells;
}

export const berlinDefenseAbility = Object.freeze({
  id: 'berlin_defense',
  name: 'Берлинская защита',
  category: ABILITY_CATEGORIES.DEFENSE,
  cost: 6,
  description:
    'Уничтожает всех ферзей соперника на доске и выставляет до 4 ваших слонов на свободные клетки вашей половины.',
  targeting: ABILITY_TARGETING.INSTANT,
  maxUsesPerMatch: null,
  onlyFirstTurns: null,
  fx: Object.freeze({
    animation: 'berlin_defense',
    shake: 'medium',
    badge: '!!',
    sound: 'ability',
  }),
  preview: Object.freeze({
    cols: 6,
    rows: 4,
    pieces: [
      { type: PIECE_TYPES.QUEEN, color: COLORS.BLACK, x: 1, y: 0, effect: 'destroyed' },
      { type: PIECE_TYPES.QUEEN, color: COLORS.BLACK, x: 4, y: 0, effect: 'destroyed' },
      { type: PIECE_TYPES.BISHOP, color: COLORS.WHITE, x: 1, y: 3 },
      { type: PIECE_TYPES.BISHOP, color: COLORS.WHITE, x: 2, y: 3 },
      { type: PIECE_TYPES.BISHOP, color: COLORS.WHITE, x: 3, y: 3 },
      { type: PIECE_TYPES.BISHOP, color: COLORS.WHITE, x: 4, y: 3 },
    ],
    highlights: [
      { x: 1, y: 3, color: '#3b82f6' },
      { x: 2, y: 3, color: '#3b82f6' },
      { x: 3, y: 3, color: '#3b82f6' },
      { x: 4, y: 3, color: '#3b82f6' },
      { x: 1, y: 0, color: '#ef4444' },
      { x: 4, y: 0, color: '#ef4444' },
    ],
    arrows: [
      { from: [4, 3], to: [1, 0], color: '#3b82f6' },
      { from: [1, 3], to: [4, 0], color: '#3b82f6' },
    ],
    badges: [],
    markers: [
      { x: 1, y: 0, type: 'cross' },
      { x: 4, y: 0, type: 'cross' },
    ],
  }),

  canUse(state, player) {
    const hasEnemyQueen = getOpponentQueens(state.board, player).length > 0;
    if (hasEnemyQueen) {
      return true;
    }
    return getEmptyCells(state.board, getPlayerHalfArea(player)).length > 0;
  },

  execute(state, player, _target = null, context = {}) {
    const colorPrefix = player === COLORS.WHITE ? 'w' : 'b';
    const seq = context.moveNumber ?? state.moveHistory.length + 1;

    const enemyQueens = getOpponentQueens(state.board, player);
    let nextBoard = state.board;
    const nextCaptured = {
      [COLORS.WHITE]: [...(state.captured?.[COLORS.WHITE] ?? [])],
      [COLORS.BLACK]: [...(state.captured?.[COLORS.BLACK] ?? [])],
    };

    const affectedSquares = [];
    let destroyedQueensCount = 0;

    for (const queen of enemyQueens) {
      const result = destroyPiece(nextBoard, queen.row, queen.col);
      nextBoard = result.board;
      if (result.destroyed) {
        nextCaptured[player].push(result.destroyed);
        destroyedQueensCount += 1;
        affectedSquares.push({ row: queen.row, col: queen.col });
      }
    }

    const spawnCandidates = getPrioritizedEmptyHalfCells(nextBoard, player).slice(
      0,
      MAX_BISHOPS_TO_SPAWN
    );

    const spawnedSquares = [];
    spawnCandidates.forEach((cell, idx) => {
      nextBoard = spawnPiece(nextBoard, cell.row, cell.col, {
        id: `${colorPrefix}-berlin-bishop-${cell.row}-${cell.col}-${seq}-${idx}`,
        type: PIECE_TYPES.BISHOP,
        color: player,
        effects: [],
      });
      spawnedSquares.push({ row: cell.row, col: cell.col });
      affectedSquares.push({ row: cell.row, col: cell.col });
    });

    if (destroyedQueensCount === 0 && spawnedSquares.length === 0) {
      return state;
    }

    const focusSquare = spawnedSquares[0] ?? affectedSquares[0] ?? null;

    const parts = [];
    if (destroyedQueensCount > 0) parts.push(`-${destroyedQueensCount} ферз.`);
    if (spawnedSquares.length > 0) parts.push(`+${spawnedSquares.length} слон.`);

    return {
      ...state,
      board: nextBoard,
      captured: nextCaptured,
      meta: {
        from: null,
        to: focusSquare,
        affectedSquares,
        vfxData: {
          spawnedCells: spawnedSquares,
          destroyedCells: enemyQueens.map((q) => ({ row: q.row, col: q.col })),
          affectedCells: affectedSquares,
        },
        summaryDetail: parts.join(', '),
      },
    };
  },
});
