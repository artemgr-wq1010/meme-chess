import {
  ABILITY_CATEGORIES,
  ABILITY_TARGETING,
  COLORS,
  EFFECT_TYPES,
  PIECE_TYPES,
} from '../constants.js';
import {
  getEmptyCells,
  getPiecesInArea,
  hasEffect,
  movePiece,
} from '../boardHelpers.js';

const WHITE_WEDGE_SQUARES = Object.freeze([
  { row: 4, col: 3 },
  { row: 4, col: 4 },
  { row: 5, col: 2 },
  { row: 5, col: 5 },
  { row: 5, col: 3 },
  { row: 5, col: 4 },
  { row: 6, col: 1 },
  { row: 6, col: 6 },
]);

const BLACK_WEDGE_SQUARES = Object.freeze([
  { row: 3, col: 3 },
  { row: 3, col: 4 },
  { row: 2, col: 2 },
  { row: 2, col: 5 },
  { row: 2, col: 3 },
  { row: 2, col: 4 },
  { row: 1, col: 1 },
  { row: 1, col: 6 },
]);

function getWedgeSquares(player) {
  return player === COLORS.WHITE ? WHITE_WEDGE_SQUARES : BLACK_WEDGE_SQUARES;
}

function getWedgePlan(board, player) {
  const wedgeSquares = getWedgeSquares(player);
  const wedgeKeySet = new Set(
    wedgeSquares.map((cell) => `${cell.row},${cell.col}`)
  );

  const emptyKeySet = new Set(
    getEmptyCells(board).map((cell) => `${cell.row},${cell.col}`)
  );

  const emptyWedgeSquares = wedgeSquares.filter((cell) =>
    emptyKeySet.has(`${cell.row},${cell.col}`)
  );

  const movablePawns = getPiecesInArea(
    board,
    null,
    (piece, row, col) =>
      piece.color === player &&
      piece.type === PIECE_TYPES.PAWN &&
      !hasEffect(piece, EFFECT_TYPES.WALL) &&
      !wedgeKeySet.has(`${row},${col}`)
  );

  return { emptyWedgeSquares, movablePawns };
}

export const napoleonDebutAbility = Object.freeze({
  id: 'napoleon_debut',
  name: 'Дебют Наполеона',
  category: ABILITY_CATEGORIES.OPENING,
  cost: 3,
  description:
    'Перестраивает ваши пешки в плотный клин к центру доски, занимая свободные ключевые поля построения.',
  targeting: ABILITY_TARGETING.INSTANT,
  maxUsesPerMatch: 1,
  onlyFirstTurns: null,
  fx: Object.freeze({
    animation: 'napoleon_wedge',
    shake: false,
    badge: '!!',
    sound: 'ability',
  }),
  preview: Object.freeze({
    cols: 6,
    rows: 4,
    pieces: [
      { type: PIECE_TYPES.PAWN, color: COLORS.WHITE, x: 2, y: 1 },
      { type: PIECE_TYPES.PAWN, color: COLORS.WHITE, x: 3, y: 1 },
      { type: PIECE_TYPES.PAWN, color: COLORS.WHITE, x: 1, y: 2 },
      { type: PIECE_TYPES.PAWN, color: COLORS.WHITE, x: 2, y: 2 },
      { type: PIECE_TYPES.PAWN, color: COLORS.WHITE, x: 3, y: 2 },
      { type: PIECE_TYPES.PAWN, color: COLORS.WHITE, x: 4, y: 2 },
      { type: PIECE_TYPES.PAWN, color: COLORS.WHITE, x: 0, y: 3 },
      { type: PIECE_TYPES.PAWN, color: COLORS.WHITE, x: 5, y: 3 },
    ],
    highlights: [
      { x: 2, y: 1, color: '#f59e0b' },
      { x: 3, y: 1, color: '#f59e0b' },
      { x: 1, y: 2, color: '#f59e0b' },
      { x: 2, y: 2, color: '#f59e0b' },
      { x: 3, y: 2, color: '#f59e0b' },
      { x: 4, y: 2, color: '#f59e0b' },
    ],
    arrows: [
      { from: [2, 3], to: [2, 1], color: '#f59e0b' },
      { from: [3, 3], to: [3, 1], color: '#f59e0b' },
    ],
    badges: [],
    markers: [],
  }),

  canUse(state, player) {
    const { emptyWedgeSquares, movablePawns } = getWedgePlan(state.board, player);
    return movablePawns.length > 0 && emptyWedgeSquares.length > 0;
  },

  execute(state, player) {
    const { emptyWedgeSquares, movablePawns } = getWedgePlan(state.board, player);
    const moveCount = Math.min(movablePawns.length, emptyWedgeSquares.length);

    if (moveCount === 0) {
      return state;
    }

    let nextBoard = state.board;
    const affectedSquares = [];
    const movedPairs = [];

    for (let i = 0; i < moveCount; i += 1) {
      const pawn = movablePawns[i];
      const targetCell = emptyWedgeSquares[i];
      const result = movePiece(
        nextBoard,
        { row: pawn.row, col: pawn.col },
        targetCell
      );
      nextBoard = result.board;
      affectedSquares.push({ row: targetCell.row, col: targetCell.col });
      movedPairs.push({
        from: { row: pawn.row, col: pawn.col },
        to: { row: targetCell.row, col: targetCell.col },
      });
    }

    const focusSquare = affectedSquares[0] ?? getWedgeSquares(player)[0];

    return {
      ...state,
      board: nextBoard,
      meta: {
        from: null,
        to: focusSquare,
        affectedSquares,
        vfxData: {
          affectedCells: affectedSquares,
          movedPairs,
        },
        summaryDetail: `${moveCount} пеш.`,
      },
    };
  },
});
