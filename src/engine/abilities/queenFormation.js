import {
  ABILITY_CATEGORIES,
  ABILITY_TARGETING,
  BOARD_SIZE,
  COLORS,
  EFFECT_TYPES,
  PIECE_TYPES,
} from '../constants.js';
import { cloneBoard } from '../board.js';
import { getPiecesInArea, hasEffect } from '../boardHelpers.js';

function getBackRankRow(player) {
  return player === COLORS.WHITE ? BOARD_SIZE - 1 : 0;
}

function getTransformableBackRankPieces(board, player) {
  const rankRow = getBackRankRow(player);
  return getPiecesInArea(
    board,
    {
      startRow: rankRow,
      endRow: rankRow,
      startCol: 0,
      endCol: BOARD_SIZE - 1,
    },
    (piece) =>
      piece.color === player &&
      piece.type !== PIECE_TYPES.KING &&
      piece.type !== PIECE_TYPES.QUEEN &&
      !hasEffect(piece, EFFECT_TYPES.WALL) &&
      !hasEffect(piece, EFFECT_TYPES.REAL_KING)
  );
}

export const queenFormationAbility = Object.freeze({
  id: 'queen_formation',
  name: 'Ферзевая расстановка',
  category: ABILITY_CATEGORIES.ULTIMATE,
  cost: 9,
  description:
    'Превращает все ваши фигуры на 1-й линии (кроме короля, ферзей и стен) в ферзей.',
  targeting: ABILITY_TARGETING.INSTANT,
  maxUsesPerMatch: null,
  onlyFirstTurns: null,
  fx: Object.freeze({
    animation: 'queen_formation',
    shake: 'medium',
    badge: '!!',
    sound: 'ability',
  }),
  preview: Object.freeze({
    cols: 7,
    rows: 4,
    pieces: [
      { type: PIECE_TYPES.PAWN, color: COLORS.WHITE, x: 2, y: 2 },
      { type: PIECE_TYPES.PAWN, color: COLORS.WHITE, x: 4, y: 2 },
      { type: PIECE_TYPES.QUEEN, color: COLORS.WHITE, x: 0, y: 3 },
      { type: PIECE_TYPES.QUEEN, color: COLORS.WHITE, x: 1, y: 3 },
      { type: PIECE_TYPES.QUEEN, color: COLORS.WHITE, x: 2, y: 3 },
      { type: PIECE_TYPES.KING, color: COLORS.WHITE, x: 3, y: 3 },
      { type: PIECE_TYPES.QUEEN, color: COLORS.WHITE, x: 4, y: 3 },
      { type: PIECE_TYPES.QUEEN, color: COLORS.WHITE, x: 5, y: 3 },
      { type: PIECE_TYPES.QUEEN, color: COLORS.WHITE, x: 6, y: 3 },
    ],
    highlights: [
      { x: 0, y: 3, color: '#26c2a3' },
      { x: 1, y: 3, color: '#26c2a3' },
      { x: 2, y: 3, color: '#26c2a3' },
      { x: 3, y: 3, color: '#26c2a3' },
      { x: 4, y: 3, color: '#26c2a3' },
      { x: 5, y: 3, color: '#26c2a3' },
      { x: 6, y: 3, color: '#26c2a3' },
    ],
    arrows: [],
    badges: [{ x: 4, y: 3, type: '!!' }],
    markers: [],
  }),

  canUse(state, player) {
    return getTransformableBackRankPieces(state.board, player).length > 0;
  },

  execute(state, player) {
    const targets = getTransformableBackRankPieces(state.board, player);
    if (targets.length === 0) {
      return state;
    }

    const nextBoard = cloneBoard(state.board);
    const affectedSquares = [];

    for (const { row, col } of targets) {
      nextBoard[row][col] = {
        ...nextBoard[row][col],
        type: PIECE_TYPES.QUEEN,
      };
      affectedSquares.push({ row, col });
    }

    const focusSquare =
      affectedSquares[Math.floor(affectedSquares.length / 2)] ?? affectedSquares[0];

    return {
      ...state,
      board: nextBoard,
      meta: {
        from: null,
        to: focusSquare,
        affectedSquares,
        vfxData: {
          affectedCells: affectedSquares,
        },
        summaryDetail: `${targets.length} ферз.`,
      },
    };
  },
});
