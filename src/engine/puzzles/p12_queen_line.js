import { COLORS, PIECE_TYPES } from '../constants.js';
import { toSquare } from '../board.js';
import { getPiecesInArea } from '../boardHelpers.js';
import { PUZZLE_DIFFICULTIES } from './helpers.js';

export const p12QueenLinePuzzle = Object.freeze({
  id: 'p12_queen_line',
  number: 12,
  title: 'Тотальная коронация',
  difficulty: PUZZLE_DIFFICULTIES.HARD,
  tag: 'Ферзевая расстановка',
  goalText: 'Открой путь к победе с первой линии за 2 хода.',
  hint: 'Конь на h1 стоит на первой линии прямо напротив чёрного короля на h8. Примени «Ферзевую расстановку», чтобы превратить его в ферзя, и нанеси решающий удар по вертикали h!',
  hintTarget: Object.freeze({
    type: 'ability',
    abilityId: 'queen_formation',
  }),
  explanation:
    '«Ферзевая расстановка» превратила твоего коня на первой линии (h1) в ферзя. Вертикаль h полностью открыта — новый ферзь одним ударом добрался до вражеского короля на h8!',
  turn: COLORS.WHITE,
  turnNumber: 1,
  whiteEnergy: 9,
  blackEnergy: 0,
  whiteDeck: Object.freeze(['queen_formation']),
  blackDeck: Object.freeze([]),
  pieces: Object.freeze([
    { type: PIECE_TYPES.KING, color: COLORS.WHITE, square: 'e1' },
    { type: PIECE_TYPES.KNIGHT, color: COLORS.WHITE, square: 'h1' },
    { type: PIECE_TYPES.KING, color: COLORS.BLACK, square: 'h8' },
    { type: PIECE_TYPES.PAWN, color: COLORS.BLACK, square: 'g8' },
    { type: PIECE_TYPES.PAWN, color: COLORS.BLACK, square: 'g7' },
    { type: PIECE_TYPES.PAWN, color: COLORS.BLACK, square: 'b7' },
  ]),
  steps: Object.freeze([
    {
      accept(action) {
        return (
          action.type === 'ability' && action.abilityId === 'queen_formation'
        );
      },
      trapFeedback(action) {
        if (action.type === 'move') {
          return 'Обычным ходом не успеть — преврати коня на первой линии в ферзя картой «Ферзевая расстановка»!';
        }
        return null;
      },
      reply: Object.freeze({
        from: 'b7',
        to: 'b6',
      }),
    },
    {
      accept(action) {
        if (action.type !== 'move' || !action.from || !action.to) {
          return false;
        }
        return (
          toSquare(action.from.row, action.from.col) === 'h1' &&
          toSquare(action.to.row, action.to.col) === 'h8'
        );
      },
      trapFeedback() {
        return 'Новый ферзь на h1 простреливает всю открытую вертикаль h — забери короля на h8!';
      },
    },
  ]),
  winCondition(state) {
    const blackKings = getPiecesInArea(
      state.board,
      null,
      (piece) =>
        piece.color === COLORS.BLACK && piece.type === PIECE_TYPES.KING
    );
    return blackKings.length === 0;
  },
});
