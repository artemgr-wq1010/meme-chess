import {
  ABILITY_CATEGORIES,
  ABILITY_TARGETING,
  EFFECT_TYPES,
  PIECE_TYPES,
} from '../constants.js';
import { toSquare } from '../board.js';
import {
  changeColor,
  getOpponentColor,
  getPiecesInArea,
  hasEffect,
  isProtectedKing,
} from '../boardHelpers.js';

const MAX_CONVERTED = 2;

function getPlayerKing(board, player) {
  const kings = getPiecesInArea(
    board,
    null,
    (piece) => piece.color === player && piece.type === PIECE_TYPES.KING
  );
  if (kings.length > 0) {
    return kings[0];
  }
  const hiddenKings = getPiecesInArea(
    board,
    null,
    (piece) => piece.color === player && hasEffect(piece, EFFECT_TYPES.REAL_KING)
  );
  return hiddenKings[0] ?? null;
}

function getConvertibleEnemyPieces(board, player) {
  const opponent = getOpponentColor(player);
  return getPiecesInArea(
    board,
    null,
    (piece) =>
      piece.color === opponent &&
      !isProtectedKing(piece) &&
      !hasEffect(piece, EFFECT_TYPES.WALL)
  );
}

export const coupAbility = Object.freeze({
  id: 'coup',
  name: 'Переворот',
  category: ABILITY_CATEGORIES.ULTIMATE,
  cost: 9,
  description:
    'Переманивает на вашу сторону до 2 ближайших к вашему королю фигур соперника (кроме короля и стен).',
  targeting: ABILITY_TARGETING.INSTANT,
  maxUsesPerMatch: null,
  onlyFirstTurns: null,
  fx: Object.freeze({
    animation: 'coup_convert',
    shake: 'medium',
    badge: '!!',
    sound: 'ability',
  }),
  preview: Object.freeze({
    cols: 6,
    rows: 4,
    pieces: [
      { type: PIECE_TYPES.KING, color: 'white', x: 1, y: 2 },
      { type: PIECE_TYPES.ROOK, color: 'white', x: 3, y: 1, effect: 'converted' },
      { type: PIECE_TYPES.KNIGHT, color: 'white', x: 3, y: 2, effect: 'converted' },
      { type: PIECE_TYPES.KING, color: 'black', x: 5, y: 0 },
      { type: PIECE_TYPES.PAWN, color: 'black', x: 5, y: 1 },
    ],
    highlights: [
      { x: 1, y: 2, color: '#26c2a3' },
      { x: 3, y: 1, color: '#26c2a3' },
      { x: 3, y: 2, color: '#26c2a3' },
    ],
    arrows: [
      { from: [1, 2], to: [3, 1], color: '#26c2a3' },
      { from: [1, 2], to: [3, 2], color: '#26c2a3' },
    ],
    badges: [{ x: 3, y: 1, type: '!!' }],
    markers: [
      { x: 3, y: 1, type: 'convert' },
      { x: 3, y: 2, type: 'convert' },
    ],
  }),

  canUse(state, player) {
    return (
      Boolean(getPlayerKing(state.board, player)) &&
      getConvertibleEnemyPieces(state.board, player).length > 0
    );
  },

  execute(state, player) {
    const king = getPlayerKing(state.board, player);
    const enemies = getConvertibleEnemyPieces(state.board, player);
    if (!king || enemies.length === 0) {
      return state;
    }

    enemies.sort((a, b) => {
      const aDr = a.row - king.row;
      const aDc = a.col - king.col;
      const bDr = b.row - king.row;
      const bDc = b.col - king.col;

      const sqDiff = aDr * aDr + aDc * aDc - (bDr * bDr + bDc * bDc);
      if (sqDiff !== 0) {
        return sqDiff;
      }

      const manhattanDiff =
        Math.abs(aDr) + Math.abs(aDc) - (Math.abs(bDr) + Math.abs(bDc));
      if (manhattanDiff !== 0) {
        return manhattanDiff;
      }

      if (a.row !== b.row) {
        return a.row - b.row;
      }
      return a.col - b.col;
    });

    const selected = enemies.slice(0, MAX_CONVERTED);
    let nextBoard = state.board;
    const affectedSquares = [];

    for (const target of selected) {
      nextBoard = changeColor(nextBoard, target.row, target.col, player);
      affectedSquares.push({ row: target.row, col: target.col });
    }

    const focusSquare = affectedSquares[0];
    const summaryDetail = affectedSquares
      .map((sq) => toSquare(sq.row, sq.col))
      .join(', ');

    return {
      ...state,
      board: nextBoard,
      meta: {
        from: null,
        to: focusSquare,
        affectedSquares,
        vfxData: {
          affectedCells: affectedSquares,
          kingCell: { row: king.row, col: king.col },
        },
        summaryDetail,
      },
    };
  },
});
