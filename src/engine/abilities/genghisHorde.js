import {
  ABILITY_CATEGORIES,
  ABILITY_TARGETING,
  COLORS,
  EFFECT_TYPES,
  PIECE_TYPES,
} from '../constants.js';
import { cloneBoard } from '../board.js';
import {
  getEmptyCells,
  getOpponentColor,
  getPiecesInArea,
  hasEffect,
  spawnPiece,
} from '../boardHelpers.js';

const BONUS_KNIGHTS_COUNT = 3;
const BONUS_KNIGHT_POOL_SIZE = 8;

function getTransformablePawns(board, player) {
  return getPiecesInArea(
    board,
    null,
    (piece) =>
      piece.color === player &&
      piece.type === PIECE_TYPES.PAWN &&
      !hasEffect(piece, EFFECT_TYPES.WALL) &&
      !hasEffect(piece, EFFECT_TYPES.REAL_KING)
  );
}

function pickBonusKnightSquares(board, player, rng) {
  const emptyCells = getEmptyCells(board);
  if (emptyCells.length === 0) {
    return [];
  }

  const opponent = getOpponentColor(player);
  const enemyKings = getPiecesInArea(
    board,
    null,
    (piece) => piece.color === opponent && piece.type === PIECE_TYPES.KING
  );

  const anchorRow = enemyKings[0]?.row ?? (opponent === COLORS.BLACK ? 0 : 7);
  const anchorCol = enemyKings[0]?.col ?? 4;

  // Sort empty squares closest to enemy king, then pick randomly from the nearest pool
  const sorted = [...emptyCells].sort((a, b) => {
    const distA = (a.row - anchorRow) ** 2 + (a.col - anchorCol) ** 2;
    const distB = (b.row - anchorRow) ** 2 + (b.col - anchorCol) ** 2;
    return distA - distB;
  });

  const nearPool = sorted.slice(0, Math.min(sorted.length, BONUS_KNIGHT_POOL_SIZE));
  const chosen = [];

  while (chosen.length < BONUS_KNIGHTS_COUNT && nearPool.length > 0) {
    const idx = Math.min(
      nearPool.length - 1,
      Math.max(0, Math.floor(rng() * nearPool.length))
    );
    chosen.push(nearPool.splice(idx, 1)[0]);
  }

  return chosen;
}

export const genghisHordeAbility = Object.freeze({
  id: 'genghis_horde',
  name: 'Орда Чингисхана',
  category: ABILITY_CATEGORIES.ATTACK,
  cost: 6,
  description:
    'Превращает всех ваших оставшихся пешек (кроме стен) в коней. Если у вас меньше 2 пешек — дополнительно призывает 3 коней ближе к вражескому королю.',
  targeting: ABILITY_TARGETING.INSTANT,
  maxUsesPerMatch: null,
  onlyFirstTurns: null,
  fx: Object.freeze({
    animation: 'genghis_horde',
    shake: 'medium',
    badge: '!!',
    sound: 'ability',
  }),
  preview: Object.freeze({
    cols: 7,
    rows: 4,
    pieces: [
      { type: PIECE_TYPES.KNIGHT, color: 'white', x: 0, y: 2 },
      { type: PIECE_TYPES.KNIGHT, color: 'white', x: 1, y: 2 },
      { type: PIECE_TYPES.KNIGHT, color: 'white', x: 2, y: 2 },
      { type: PIECE_TYPES.KNIGHT, color: 'white', x: 3, y: 2 },
      { type: PIECE_TYPES.KNIGHT, color: 'white', x: 4, y: 2 },
      { type: PIECE_TYPES.KNIGHT, color: 'white', x: 5, y: 2 },
      { type: PIECE_TYPES.KNIGHT, color: 'white', x: 6, y: 2 },
      { type: PIECE_TYPES.KING, color: 'white', x: 3, y: 3 },
    ],
    highlights: [
      { x: 0, y: 2, color: '#ef4444' },
      { x: 1, y: 2, color: '#ef4444' },
      { x: 2, y: 2, color: '#ef4444' },
      { x: 3, y: 2, color: '#ef4444' },
      { x: 4, y: 2, color: '#ef4444' },
      { x: 5, y: 2, color: '#ef4444' },
      { x: 6, y: 2, color: '#ef4444' },
    ],
    arrows: [
      { from: [1, 2], to: [2, 0], color: '#ef4444' },
      { from: [5, 2], to: [4, 0], color: '#ef4444' },
    ],
    badges: [],
    markers: [],
  }),

  canUse(state, player) {
    const pawns = getTransformablePawns(state.board, player);
    if (pawns.length > 0) {
      return true;
    }
    // When < 2 pawns remain (even 0), can still summon 3 bonus knights onto empty squares
    return getEmptyCells(state.board).length > 0;
  },

  execute(state, player, _target = null, context = {}) {
    const rng = context.rng ?? Math.random;
    const seq = context.moveNumber ?? state.moveHistory.length + 1;
    const colorPrefix = player === COLORS.WHITE ? 'w' : 'b';

    const pawns = getTransformablePawns(state.board, player);
    let nextBoard = cloneBoard(state.board);
    const affectedSquares = [];

    for (const { row, col } of pawns) {
      nextBoard[row][col] = {
        ...nextBoard[row][col],
        type: PIECE_TYPES.KNIGHT,
      };
      affectedSquares.push({ row, col });
    }

    let spawnedCount = 0;
    const spawnedCells = [];
    if (pawns.length < 2) {
      const bonusSquares = pickBonusKnightSquares(nextBoard, player, rng);
      bonusSquares.forEach((cell, idx) => {
        nextBoard = spawnPiece(nextBoard, cell.row, cell.col, {
          id: `${colorPrefix}-horde-knight-${cell.row}-${cell.col}-${seq}-${idx}`,
          type: PIECE_TYPES.KNIGHT,
          color: player,
          effects: [],
        });
        affectedSquares.push({ row: cell.row, col: cell.col });
        spawnedCells.push({ row: cell.row, col: cell.col });
        spawnedCount += 1;
      });
    }

    if (affectedSquares.length === 0) {
      return state;
    }

    const focusSquare =
      affectedSquares[Math.floor(affectedSquares.length / 2)] ?? affectedSquares[0];

    const parts = [];
    if (pawns.length > 0) parts.push(`${pawns.length} в кон.`);
    if (spawnedCount > 0) parts.push(`+${spawnedCount} кон.`);

    return {
      ...state,
      board: nextBoard,
      meta: {
        from: null,
        to: focusSquare,
        affectedSquares,
        vfxData: {
          spawnedCells,
          affectedCells: affectedSquares,
        },
        summaryDetail: parts.join(', '),
      },
    };
  },
});
