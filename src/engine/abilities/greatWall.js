import {
  ABILITY_CATEGORIES,
  ABILITY_TARGETING,
  BOARD_SIZE,
  COLORS,
  EFFECT_TYPES,
  PIECE_TYPES,
} from '../constants.js';
import { getEmptyCells, spawnPiece } from '../boardHelpers.js';

function getWallRow(player) {
  // Rank 4 for white (row 4), Rank 5 for black (row 3)
  return player === COLORS.WHITE ? 4 : 3;
}

export const greatWallAbility = Object.freeze({
  id: 'great_wall',
  name: 'Китайская стена',
  category: ABILITY_CATEGORIES.DEFENSE,
  cost: 4,
  description:
    'Заполняет свободные клетки 4-й (белые) или 5-й (чёрные) линии неуязвимыми ладьями. Атакующая стену фигура уничтожается сама.',
  targeting: ABILITY_TARGETING.INSTANT,
  maxUsesPerMatch: null,
  onlyFirstTurns: null,
  fx: Object.freeze({
    animation: 'wall_rise',
    shake: 'medium',
    badge: '!!',
    sound: 'wall_slam',
  }),
  preview: Object.freeze({
    cols: 6,
    rows: 4,
    pieces: [
      { type: PIECE_TYPES.QUEEN, color: COLORS.BLACK, x: 2, y: 1, effect: 'destroyed' },
      { type: PIECE_TYPES.ROOK, color: COLORS.WHITE, x: 0, y: 2, effect: 'wall' },
      { type: PIECE_TYPES.ROOK, color: COLORS.WHITE, x: 1, y: 2, effect: 'wall' },
      { type: PIECE_TYPES.ROOK, color: COLORS.WHITE, x: 2, y: 2, effect: 'wall' },
      { type: PIECE_TYPES.ROOK, color: COLORS.WHITE, x: 3, y: 2, effect: 'wall' },
      { type: PIECE_TYPES.ROOK, color: COLORS.WHITE, x: 4, y: 2, effect: 'wall' },
      { type: PIECE_TYPES.ROOK, color: COLORS.WHITE, x: 5, y: 2, effect: 'wall' },
    ],
    highlights: [
      { x: 0, y: 2, color: '#3b82f6' },
      { x: 1, y: 2, color: '#3b82f6' },
      { x: 2, y: 2, color: '#3b82f6' },
      { x: 3, y: 2, color: '#3b82f6' },
      { x: 4, y: 2, color: '#3b82f6' },
      { x: 5, y: 2, color: '#3b82f6' },
      { x: 2, y: 1, color: '#ef4444' },
    ],
    arrows: [{ from: [2, 1], to: [2, 2], color: '#ef4444' }],
    badges: [],
    markers: [{ x: 2, y: 1, type: 'cross' }],
  }),

  canUse(state, player) {
    const wallRow = getWallRow(player);
    const emptyCells = getEmptyCells(state.board, {
      startRow: wallRow,
      endRow: wallRow,
      startCol: 0,
      endCol: BOARD_SIZE - 1,
    });
    return emptyCells.length > 0;
  },

  execute(state, player, _target = null, context = {}) {
    const wallRow = getWallRow(player);
    const colorPrefix = player === COLORS.WHITE ? 'w' : 'b';
    const seq = context.moveNumber ?? state.moveHistory.length + 1;

    const emptyCells = getEmptyCells(state.board, {
      startRow: wallRow,
      endRow: wallRow,
      startCol: 0,
      endCol: BOARD_SIZE - 1,
    });

    let nextBoard = state.board;
    for (const cell of emptyCells) {
      nextBoard = spawnPiece(nextBoard, cell.row, cell.col, {
        id: `${colorPrefix}-wall-${cell.row}-${cell.col}-${seq}`,
        type: PIECE_TYPES.ROOK,
        color: player,
        effects: [{ type: EFFECT_TYPES.WALL, turnsLeft: null }],
      });
    }

    const focusSquare =
      emptyCells[Math.floor(emptyCells.length / 2)] ?? { row: wallRow, col: 4 };

    return {
      ...state,
      board: nextBoard,
      meta: {
        from: null,
        to: focusSquare,
        affectedSquares: emptyCells,
        vfxData: {
          spawnedCells: emptyCells,
          affectedCells: emptyCells,
          meta: { wallRow },
        },
        summaryDetail: `${emptyCells.length} кл.`,
      },
    };
  },
});
