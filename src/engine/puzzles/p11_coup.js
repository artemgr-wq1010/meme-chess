import { COLORS, PIECE_TYPES } from '../constants.js';
import { toSquare } from '../board.js';
import { getPiecesInArea } from '../boardHelpers.js';
import { PUZZLE_DIFFICULTIES } from './helpers.js';

export const p11CoupPuzzle = Object.freeze({
  id: 'p11_coup',
  number: 11,
  title: 'Дворцовый переворот',
  difficulty: PUZZLE_DIFFICULTIES.HARD,
  tag: 'Переворот',
  goalText: 'Перемани вражескую охрану и забери короля за 2 хода.',
  hint: 'Примени «Переворот» — он переманит две ближайшие к твоему королю фигуры соперника (ферзя на d2 и ладью на f2), после чего новый ферзь откроет прямую атаку на d8.',
  hintTarget: Object.freeze({
    type: 'ability',
    abilityId: 'coup',
  }),
  explanation:
    '«Переворот» переманил две ближайшие к твоему королю фигуры — ферзя на d2 и ладью на f2. Став белым, ферзь прорвал открытую вертикаль d и забрал чёрного короля на d8!',
  turn: COLORS.WHITE,
  turnNumber: 1,
  whiteEnergy: 9,
  blackEnergy: 0,
  whiteDeck: Object.freeze(['coup']),
  blackDeck: Object.freeze([]),
  pieces: Object.freeze([
    { type: PIECE_TYPES.KING, color: COLORS.WHITE, square: 'e1' },
    { type: PIECE_TYPES.KING, color: COLORS.BLACK, square: 'd8' },
    { type: PIECE_TYPES.PAWN, color: COLORS.BLACK, square: 'c8' },
    { type: PIECE_TYPES.PAWN, color: COLORS.BLACK, square: 'e8' },
    { type: PIECE_TYPES.PAWN, color: COLORS.BLACK, square: 'c7' },
    { type: PIECE_TYPES.PAWN, color: COLORS.BLACK, square: 'e7' },
    { type: PIECE_TYPES.PAWN, color: COLORS.BLACK, square: 'a7' },
    { type: PIECE_TYPES.QUEEN, color: COLORS.BLACK, square: 'd2' },
    { type: PIECE_TYPES.ROOK, color: COLORS.BLACK, square: 'f2' },
  ]),
  steps: Object.freeze([
    {
      accept(action) {
        return action.type === 'ability' && action.abilityId === 'coup';
      },
      trapFeedback(action) {
        if (action.type === 'move') {
          return 'Одним королём до d8 не добраться — используй «Переворот», чтобы забрать ферзя на d2 на свою сторону!';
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
        if (action.type !== 'move' || !action.from || !action.to) {
          return false;
        }
        return (
          toSquare(action.from.row, action.from.col) === 'd2' &&
          toSquare(action.to.row, action.to.col) === 'd8'
        );
      },
      trapFeedback() {
        return 'Переманенный ферзь на d2 уже нацелен прямо на короля на d8 — бей по вертикали d!';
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
