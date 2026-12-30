import { COLORS, PIECE_TYPES } from '../constants.js';
import { toSquare } from '../board.js';
import { getPiecesInArea } from '../boardHelpers.js';
import { PUZZLE_DIFFICULTIES } from './helpers.js';

export const p07PrisonPuzzle = Object.freeze({
  id: 'p07_prison',
  number: 7,
  title: 'За решётку',
  difficulty: PUZZLE_DIFFICULTIES.MEDIUM,
  tag: 'Плен',
  goalText: 'Обезвредь ферзя и забери его ладьёй за 3 хода.',
  hint: 'Сначала запри ферзя на d4 картой «Плен», затем выведи ладью на d1 и забери беззащитную фигуру.',
  hintTarget: Object.freeze({
    type: 'ability',
    abilityId: 'captivity',
  }),
  explanation:
    '«Плен» запер вражеского ферзя на d4, лишив его возможности уйти. После этого белая ладья перешла на d1 и безнаказанно забрала ферзя.',
  turn: COLORS.WHITE,
  turnNumber: 1,
  whiteEnergy: 5,
  blackEnergy: 0,
  whiteDeck: Object.freeze(['captivity']),
  blackDeck: Object.freeze([]),
  pieces: Object.freeze([
    { type: PIECE_TYPES.KING, color: COLORS.WHITE, square: 'e1' },
    { type: PIECE_TYPES.ROOK, color: COLORS.WHITE, square: 'a1' },
    { type: PIECE_TYPES.KING, color: COLORS.BLACK, square: 'h8' },
    { type: PIECE_TYPES.QUEEN, color: COLORS.BLACK, square: 'd4' },
    { type: PIECE_TYPES.PAWN, color: COLORS.BLACK, square: 'a7' },
    { type: PIECE_TYPES.PAWN, color: COLORS.BLACK, square: 'h7' },
  ]),
  steps: Object.freeze([
    {
      accept(action) {
        return action.type === 'ability' && action.abilityId === 'captivity';
      },
      trapFeedback(action) {
        if (action.type === 'move') {
          return 'Если не запереть ферзя сразу, он уйдёт из-под атаки — примени «Плен»!';
        }
        return null;
      },
      reply: Object.freeze({
        from: 'a7',
        to: 'a6',
      }),
    },
    {
      accept(action) {
        return (
          action.type === 'move' &&
          Boolean(action.from) &&
          Boolean(action.to) &&
          toSquare(action.from.row, action.from.col) === 'a1' &&
          toSquare(action.to.row, action.to.col) === 'd1'
        );
      },
      trapFeedback() {
        return 'Переведи ладью с a1 на d1, чтобы нацелиться на запертого ферзя на d4!';
      },
      reply: Object.freeze({
        from: 'a6',
        to: 'a5',
      }),
    },
    {
      accept(action) {
        return (
          action.type === 'move' &&
          Boolean(action.from) &&
          Boolean(action.to) &&
          toSquare(action.from.row, action.from.col) === 'd1' &&
          toSquare(action.to.row, action.to.col) === 'd4'
        );
      },
      trapFeedback() {
        return 'Линия d открыта — забери ферзя на d4 ладьёй!';
      },
    },
  ]),
  winCondition(state) {
    const enemyQueens = getPiecesInArea(
      state.board,
      null,
      (piece) =>
        piece.color === COLORS.BLACK && piece.type === PIECE_TYPES.QUEEN
    );
    return enemyQueens.length === 0;
  },
});
