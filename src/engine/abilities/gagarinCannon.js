import {
  ABILITY_CATEGORIES,
  ABILITY_TARGETING,
  COLORS,
  EFFECT_TYPES,
  PIECE_TYPES,
} from '../constants.js';
import { toSquare } from '../board.js';
import {
  getEmptyCells,
  getOpponentColor,
  getPiecesInArea,
  hasEffect,
  movePiece,
  removeEffect,
  spawnPiece,
} from '../boardHelpers.js';

function pickRandomIndex(length, rng) {
  const index = Math.floor(rng() * length);
  return Math.max(0, Math.min(length - 1, index));
}

function getEnemyKingAdjacentEmptyCells(board, player) {
  const opponent = getOpponentColor(player);
  const enemyKings = getPiecesInArea(
    board,
    null,
    (piece) => piece.color === opponent && piece.type === PIECE_TYPES.KING
  );

  if (enemyKings.length === 0) {
    return [];
  }

  const { row, col } = enemyKings[0];
  return getEmptyCells(board, {
    startRow: row - 1,
    endRow: row + 1,
    startCol: col - 1,
    endCol: col + 1,
  });
}

export const gagarinCannonAbility = Object.freeze({
  id: 'gagarin_cannon',
  name: 'Пушка Гагарина',
  category: ABILITY_CATEGORIES.ATTACK,
  cost: 6,
  description:
    'После отсчёта 3-2-1 переносит вашего коня (или создаёт нового) на случайную свободную клетку вплотную к вражескому королю, игнорируя стены.',
  targeting: ABILITY_TARGETING.INSTANT,
  maxUsesPerMatch: null,
  onlyFirstTurns: null,
  fx: Object.freeze({
    animation: 'countdown_321',
    shake: 'heavy',
    badge: '!!',
    sound: 'gagarin_launch',
  }),
  preview: Object.freeze({
    cols: 6,
    rows: 4,
    pieces: [
      { type: PIECE_TYPES.KNIGHT, color: COLORS.WHITE, x: 3, y: 0 },
      { type: PIECE_TYPES.KING, color: COLORS.BLACK, x: 4, y: 0 },
      { type: PIECE_TYPES.PAWN, color: COLORS.BLACK, x: 5, y: 1 },
      { type: PIECE_TYPES.ROOK, color: COLORS.BLACK, x: 1, y: 2, effect: 'wall' },
      { type: PIECE_TYPES.ROOK, color: COLORS.BLACK, x: 2, y: 2, effect: 'wall' },
      { type: PIECE_TYPES.ROOK, color: COLORS.BLACK, x: 3, y: 2, effect: 'wall' },
      { type: PIECE_TYPES.ROOK, color: COLORS.BLACK, x: 4, y: 2, effect: 'wall' },
    ],
    highlights: [
      { x: 1, y: 3, color: '#26c2a3' },
      { x: 3, y: 0, color: '#26c2a3' },
    ],
    arrows: [{ from: [1, 3], to: [3, 0], color: '#26c2a3' }],
    badges: [{ x: 3, y: 0, type: '!!' }],
    markers: [],
  }),

  canUse(state, player) {
    return getEnemyKingAdjacentEmptyCells(state.board, player).length > 0;
  },

  execute(state, player, _target = null, context = {}) {
    const rng = context.rng ?? Math.random;
    const seq = context.moveNumber ?? state.moveHistory.length + 1;
    const colorPrefix = player === COLORS.WHITE ? 'w' : 'b';

    const emptyAdjacent = getEnemyKingAdjacentEmptyCells(state.board, player);
    if (emptyAdjacent.length === 0) {
      return state;
    }

    const landingSquare = emptyAdjacent[pickRandomIndex(emptyAdjacent.length, rng)];

    const ownKnights = getPiecesInArea(
      state.board,
      null,
      (piece) =>
        piece.color === player &&
        piece.type === PIECE_TYPES.KNIGHT &&
        !hasEffect(piece, EFFECT_TYPES.WALL)
    );

    let nextBoard = state.board;
    let from = null;
    let summaryDetail = '';

    if (ownKnights.length > 0) {
      const chosen = ownKnights[pickRandomIndex(ownKnights.length, rng)];
      from = { row: chosen.row, col: chosen.col };
      const cleanedEffects = removeEffect(chosen.piece.effects, EFFECT_TYPES.TRAPPED);
      const movedResult = movePiece(nextBoard, from, landingSquare, {
        effects: cleanedEffects,
      });
      nextBoard = movedResult.board;
      summaryDetail = `${toSquare(from.row, from.col)}->${toSquare(landingSquare.row, landingSquare.col)}`;
    } else {
      nextBoard = spawnPiece(nextBoard, landingSquare.row, landingSquare.col, {
        id: `${colorPrefix}-gagarin-knight-${seq}`,
        type: PIECE_TYPES.KNIGHT,
        color: player,
        effects: [],
      });
      summaryDetail = `новый на ${toSquare(landingSquare.row, landingSquare.col)}`;
    }

    const launchOrigin =
      from ?? { row: player === COLORS.WHITE ? 7 : 0, col: landingSquare.col };

    return {
      ...state,
      board: nextBoard,
      meta: {
        from,
        to: landingSquare,
        affectedSquares: [landingSquare],
        vfxData: {
          from: launchOrigin,
          to: landingSquare,
          spawnedCells: from ? [] : [landingSquare],
          affectedCells: [landingSquare],
          movedPairs: [{ from: launchOrigin, to: landingSquare }],
          meta: { spawnedNew: !from, color: player },
        },
        summaryDetail,
      },
    };
  },
});
