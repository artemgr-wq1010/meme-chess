import {
  ABILITY_CATEGORIES,
  ABILITY_TARGETING,
  EFFECT_TYPES,
  PIECE_TYPES,
} from '../constants.js';
import { toSquare } from '../board.js';
import {
  addPieceEffect,
  getOpponentColor,
  getPiecesInArea,
  hasEffect,
} from '../boardHelpers.js';

const PIECE_VALUES = Object.freeze({
  [PIECE_TYPES.QUEEN]: 9,
  [PIECE_TYPES.ROOK]: 5,
  [PIECE_TYPES.BISHOP]: 3,
  [PIECE_TYPES.KNIGHT]: 3,
  [PIECE_TYPES.PAWN]: 1,
});

const TRAPPED_TURNS = 2;

function centerDistanceSq(row, col) {
  const dr = row - 3.5;
  const dc = col - 3.5;
  return dr * dr + dc * dc;
}

function getCapturableEnemyPieces(board, player) {
  const opponent = getOpponentColor(player);
  return getPiecesInArea(
    board,
    null,
    (piece) =>
      piece.color === opponent &&
      piece.type !== PIECE_TYPES.KING &&
      !hasEffect(piece, EFFECT_TYPES.WALL)
  );
}

function selectCaptivityTarget(board, player) {
  const candidates = getCapturableEnemyPieces(board, player);
  if (candidates.length === 0) {
    return null;
  }

  const untrapped = candidates.filter(
    (item) => !hasEffect(item.piece, EFFECT_TYPES.TRAPPED)
  );
  const pool = untrapped.length > 0 ? untrapped : candidates;

  pool.sort((a, b) => {
    const valDiff =
      (PIECE_VALUES[b.piece.type] ?? 0) - (PIECE_VALUES[a.piece.type] ?? 0);
    if (valDiff !== 0) {
      return valDiff;
    }
    const distDiff =
      centerDistanceSq(a.row, a.col) - centerDistanceSq(b.row, b.col);
    if (distDiff !== 0) {
      return distDiff;
    }
    if (a.row !== b.row) {
      return a.row - b.row;
    }
    return a.col - b.col;
  });

  return pool[0];
}

export const captivityAbility = Object.freeze({
  id: 'captivity',
  name: 'Плен',
  category: ABILITY_CATEGORIES.TRAP,
  cost: 5,
  description:
    'Запирает самую ценную фигуру соперника (кроме короля и стен) за решётку на 2 хода — она теряет возможность ходить.',
  targeting: ABILITY_TARGETING.INSTANT,
  maxUsesPerMatch: null,
  onlyFirstTurns: null,
  fx: Object.freeze({
    animation: 'captivity_bars',
    shake: false,
    badge: '!!',
    sound: 'ability',
  }),
  preview: Object.freeze({
    cols: 5,
    rows: 3,
    pieces: [
      { type: PIECE_TYPES.PAWN, color: 'black', x: 0, y: 0 },
      { type: PIECE_TYPES.QUEEN, color: 'black', x: 2, y: 1, effect: 'trapped' },
      { type: PIECE_TYPES.PAWN, color: 'black', x: 4, y: 0 },
      { type: PIECE_TYPES.ROOK, color: 'white', x: 0, y: 2 },
    ],
    highlights: [{ x: 2, y: 1, color: '#a855f7' }],
    arrows: [],
    badges: [{ x: 2, y: 1, type: '!!' }],
    markers: [],
  }),

  canUse(state, player) {
    return getCapturableEnemyPieces(state.board, player).length > 0;
  },

  execute(state, player) {
    const target = selectCaptivityTarget(state.board, player);
    if (!target) {
      return state;
    }

    const nextBoard = addPieceEffect(state.board, target.row, target.col, {
      type: EFFECT_TYPES.TRAPPED,
      turnsLeft: TRAPPED_TURNS,
    });

    const targetSquare = { row: target.row, col: target.col };

    return {
      ...state,
      board: nextBoard,
      meta: {
        from: null,
        to: targetSquare,
        affectedSquares: [targetSquare],
        vfxData: {
          to: targetSquare,
          affectedCells: [targetSquare],
        },
        summaryDetail: `${toSquare(target.row, target.col)} (${TRAPPED_TURNS} хода)`,
      },
    };
  },
});
