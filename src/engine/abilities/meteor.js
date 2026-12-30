import {
  ABILITY_CATEGORIES,
  ABILITY_TARGETING,
  BOARD_SIZE,
  COLORS,
  CRATER_DURATION_TURNS,
  EFFECT_TYPES,
  PIECE_TYPES,
} from '../constants.js';
import { toSquare } from '../board.js';
import {
  addCellEffect,
  destroyPiece,
  getOpponentColor,
  getPiecesInArea,
  isProtectedKing,
} from '../boardHelpers.js';

function pickRandomIndex(length, rng) {
  const index = Math.floor(rng() * length);
  return Math.max(0, Math.min(length - 1, index));
}

export const meteorAbility = Object.freeze({
  id: 'meteor',
  name: 'Метеорит',
  category: ABILITY_CATEGORIES.ULTIMATE,
  cost: 8,
  description:
    'Выбирает случайный квадрат 3x3 на половине соперника и уничтожает все фигуры внутри, включая стены (кроме королей), оставляя кратеры на 2 хода.',
  targeting: ABILITY_TARGETING.INSTANT,
  maxUsesPerMatch: null,
  onlyFirstTurns: null,
  fx: Object.freeze({
    animation: 'meteor_strike',
    shake: 'heavy',
    badge: '!!',
    sound: 'meteor_impact',
  }),
  preview: Object.freeze({
    cols: 6,
    rows: 4,
    pieces: [
      { type: PIECE_TYPES.KING, color: COLORS.BLACK, x: 3, y: 0 },
      { type: PIECE_TYPES.ROOK, color: COLORS.BLACK, x: 0, y: 0 },
      { type: PIECE_TYPES.PAWN, color: COLORS.BLACK, x: 5, y: 1 },
    ],
    highlights: [
      { x: 2, y: 0, color: '#ef4444' },
      { x: 3, y: 0, color: '#ef4444' },
      { x: 4, y: 0, color: '#ef4444' },
      { x: 2, y: 1, color: '#ef4444' },
      { x: 3, y: 1, color: '#26c2a3' },
      { x: 4, y: 1, color: '#ef4444' },
      { x: 2, y: 2, color: '#ef4444' },
      { x: 3, y: 2, color: '#ef4444' },
      { x: 4, y: 2, color: '#ef4444' },
    ],
    arrows: [],
    badges: [{ x: 3, y: 1, type: '!!' }],
    markers: [
      { x: 2, y: 0, type: 'crater' },
      { x: 3, y: 0, type: 'crater' },
      { x: 4, y: 0, type: 'crater' },
      { x: 2, y: 1, type: 'crater' },
      { x: 3, y: 1, type: 'crater' },
      { x: 4, y: 1, type: 'crater' },
      { x: 2, y: 2, type: 'crater' },
      { x: 3, y: 2, type: 'crater' },
      { x: 4, y: 2, type: 'crater' },
    ],
  }),

  canUse() {
    return true;
  },

  execute(state, player, _target = null, context = {}) {
    const rng = context.rng ?? Math.random;
    const opponent = getOpponentColor(player);

    // Opponent half: rows 0..3 when white casts, rows 4..7 when black casts
    const startRowOptions = player === COLORS.WHITE ? [0, 1] : [4, 5];
    const startRow = startRowOptions[pickRandomIndex(startRowOptions.length, rng)];
    const startCol = pickRandomIndex(BOARD_SIZE - 2, rng); // 0..5

    const blastArea = {
      startRow,
      endRow: startRow + 2,
      startCol,
      endCol: startCol + 2,
    };

    const victims = getPiecesInArea(
      state.board,
      blastArea,
      (piece) => !isProtectedKing(piece)
    );

    let nextBoard = state.board;
    const nextCaptured = {
      [COLORS.WHITE]: [...state.captured[COLORS.WHITE]],
      [COLORS.BLACK]: [...state.captured[COLORS.BLACK]],
    };

    for (const victim of victims) {
      const result = destroyPiece(nextBoard, victim.row, victim.col);
      nextBoard = result.board;
      if (result.destroyed) {
        const creditedPlayer =
          result.destroyed.color === opponent ? player : opponent;
        nextCaptured[creditedPlayer].push(result.destroyed);
      }
    }

    let nextCells = state.cells;
    const affectedSquares = [];
    for (let r = blastArea.startRow; r <= blastArea.endRow; r += 1) {
      for (let c = blastArea.startCol; c <= blastArea.endCol; c += 1) {
        affectedSquares.push({ row: r, col: c });
        nextCells = addCellEffect(nextCells, r, c, {
          type: EFFECT_TYPES.CRATER,
          turnsLeft: CRATER_DURATION_TURNS,
        });
      }
    }

    const centerSquare = { row: startRow + 1, col: startCol + 1 };

    return {
      ...state,
      board: nextBoard,
      cells: nextCells,
      captured: nextCaptured,
      meta: {
        from: null,
        to: centerSquare,
        affectedSquares,
        vfxData: {
          from: null,
          to: centerSquare,
          destroyedCells: victims.map((v) => ({ row: v.row, col: v.col })),
          affectedCells: affectedSquares,
          meta: { victimCount: victims.length },
        },
        summaryDetail: `${toSquare(centerSquare.row, centerSquare.col)} (-${victims.length})`,
      },
    };
  },
});
