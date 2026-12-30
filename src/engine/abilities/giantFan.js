import {
  ABILITY_CATEGORIES,
  ABILITY_TARGETING,
  BOARD_SIZE,
  COLORS,
  EFFECT_TYPES,
  PIECE_TYPES,
} from '../constants.js';
import {
  destroyPiece,
  getOpponentColor,
  getPiecesInArea,
  hasEffect,
  isProtectedKing,
  movePiece,
} from '../boardHelpers.js';

function getPushablePieces(board, player) {
  const opponent = getOpponentColor(player);
  const pieces = getPiecesInArea(
    board,
    null,
    (piece) =>
      piece.color === opponent &&
      !isProtectedKing(piece) &&
      !hasEffect(piece, EFFECT_TYPES.WALL)
  );

  // Process from opponent's back edge inward so pieces never overwrite each other:
  // black edge is row 0 (ascending), white edge is row 7 (descending).
  pieces.sort((a, b) => {
    const rowDiff = opponent === COLORS.BLACK ? a.row - b.row : b.row - a.row;
    if (rowDiff !== 0) {
      return rowDiff;
    }
    return a.col - b.col;
  });

  return pieces;
}

export const giantFanAbility = Object.freeze({
  id: 'giant_fan',
  name: 'Гигантский вентилятор',
  category: ABILITY_CATEGORIES.ATTACK,
  cost: 6,
  description:
    'Доступна после 4-го хода. Сдувает все фигуры соперника (кроме короля и стен) на 2 клетки к его краю доски. Вылетевшие за край фигуры уничтожаются.',
  targeting: ABILITY_TARGETING.INSTANT,
  maxUsesPerMatch: null,
  onlyFirstTurns: null,
  onlyAfterTurn: 4,
  fx: Object.freeze({
    animation: 'giant_fan',
    shake: 'medium',
    badge: '!!',
    sound: 'ability',
  }),
  preview: Object.freeze({
    cols: 6,
    rows: 4,
    pieces: [
      { type: PIECE_TYPES.QUEEN, color: COLORS.BLACK, x: 2, y: 0, effect: 'destroyed' },
      { type: PIECE_TYPES.ROOK, color: COLORS.BLACK, x: 1, y: 1 },
      { type: PIECE_TYPES.BISHOP, color: COLORS.BLACK, x: 4, y: 1 },
      { type: PIECE_TYPES.KING, color: COLORS.BLACK, x: 5, y: 0 },
    ],
    highlights: [
      { x: 1, y: 1, color: '#ef4444' },
      { x: 2, y: 0, color: '#ef4444' },
      { x: 4, y: 1, color: '#ef4444' },
    ],
    arrows: [
      { from: [1, 3], to: [1, 1], color: '#ef4444', style: 'wind' },
      { from: [2, 2], to: [2, 0], color: '#ef4444', style: 'wind' },
      { from: [4, 3], to: [4, 1], color: '#ef4444', style: 'wind' },
    ],
    badges: [],
    markers: [{ x: 2, y: 0, type: 'cross' }],
  }),

  canUse(state, player) {
    return getPushablePieces(state.board, player).length > 0;
  },

  execute(state, player) {
    const opponent = getOpponentColor(player);
    const pushable = getPushablePieces(state.board, player);
    if (pushable.length === 0) {
      return state;
    }

    const stepDir = opponent === COLORS.BLACK ? -1 : 1;
    let nextBoard = state.board;
    const nextCaptured = {
      [COLORS.WHITE]: [...(state.captured?.[COLORS.WHITE] ?? [])],
      [COLORS.BLACK]: [...(state.captured?.[COLORS.BLACK] ?? [])],
    };

    const affectedSquares = [];
    const destroyedCells = [];
    const movedPairs = [];
    let pushedCount = 0;
    let blownOffCount = 0;

    for (const item of pushable) {
      const { row, col } = item;
      const targetRow2 = row + stepDir * 2;
      const targetRow1 = row + stepDir;

      if (targetRow2 < 0 || targetRow2 >= BOARD_SIZE) {
        const result = destroyPiece(nextBoard, row, col);
        nextBoard = result.board;
        if (result.destroyed) {
          nextCaptured[player].push(result.destroyed);
          blownOffCount += 1;
          affectedSquares.push({ row, col });
          destroyedCells.push({ row, col });
        }
        continue;
      }

      if (!nextBoard[targetRow2][col]) {
        const result = movePiece(
          nextBoard,
          { row, col },
          { row: targetRow2, col }
        );
        nextBoard = result.board;
        pushedCount += 1;
        affectedSquares.push({ row: targetRow2, col });
        movedPairs.push({
          from: { row, col },
          to: { row: targetRow2, col },
        });
        continue;
      }

      if (!nextBoard[targetRow1][col]) {
        const result = movePiece(
          nextBoard,
          { row, col },
          { row: targetRow1, col }
        );
        nextBoard = result.board;
        pushedCount += 1;
        affectedSquares.push({ row: targetRow1, col });
        movedPairs.push({
          from: { row, col },
          to: { row: targetRow1, col },
        });
      }
    }

    const focusSquare =
      affectedSquares[0] ?? { row: pushable[0].row, col: pushable[0].col };

    const parts = [];
    if (pushedCount > 0) parts.push(`сдвиг ${pushedCount}`);
    if (blownOffCount > 0) parts.push(`сдуто ${blownOffCount}`);
    const summaryDetail = parts.length > 0 ? parts.join(', ') : 'без сдвига';

    return {
      ...state,
      board: nextBoard,
      captured: nextCaptured,
      meta: {
        from: null,
        to: focusSquare,
        affectedSquares,
        vfxData: {
          destroyedCells,
          affectedCells: affectedSquares,
          movedPairs,
          meta: {
            direction: stepDir === -1 ? 'up' : 'down',
            stepDir,
            pushedCount,
            blownOffCount,
          },
        },
        summaryDetail,
      },
    };
  },
});
