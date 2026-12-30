import { COLORS, PIECE_TYPES } from '../constants.js';
import { toSquare } from '../board.js';
import { getPiecesInArea } from '../boardHelpers.js';
import { PUZZLE_DIFFICULTIES } from './helpers.js';

export const p08HordePuzzle = Object.freeze({
  id: 'p08_horde',
  number: 8,
  title: 'Конный штурм',
  difficulty: PUZZLE_DIFFICULTIES.MEDIUM,
  tag: 'Орда Чингисхана',
  goalText: 'Сорви засаду и забери короля за 2 хода.',
  hint: 'Преврати свои пешки на 6-й линии в коней — они перепрыгнут через прикрытие и сразу атакуют короля на e8.',
  hintTarget: Object.freeze({
    type: 'ability',
    abilityId: 'genghis_horde',
  }),
  explanation:
    '«Орда Чингисхана» превратила белых пешек на 6-й линии в коней. Перепрыгнув через пешки прикрытия, конь с d6 или f6 одним ходом забрал чёрного короля на e8.',
  turn: COLORS.WHITE,
  turnNumber: 1,
  whiteEnergy: 6,
  blackEnergy: 0,
  whiteDeck: Object.freeze(['genghis_horde']),
  blackDeck: Object.freeze([]),
  pieces: Object.freeze([
    { type: PIECE_TYPES.KING, color: COLORS.WHITE, square: 'e1' },
    { type: PIECE_TYPES.PAWN, color: COLORS.WHITE, square: 'c6' },
    { type: PIECE_TYPES.PAWN, color: COLORS.WHITE, square: 'd6' },
    { type: PIECE_TYPES.PAWN, color: COLORS.WHITE, square: 'f6' },
    { type: PIECE_TYPES.KING, color: COLORS.BLACK, square: 'e8' },
    { type: PIECE_TYPES.PAWN, color: COLORS.BLACK, square: 'd8' },
    { type: PIECE_TYPES.PAWN, color: COLORS.BLACK, square: 'f8' },
    { type: PIECE_TYPES.PAWN, color: COLORS.BLACK, square: 'd7' },
    { type: PIECE_TYPES.PAWN, color: COLORS.BLACK, square: 'e7' },
    { type: PIECE_TYPES.PAWN, color: COLORS.BLACK, square: 'f7' },
    { type: PIECE_TYPES.PAWN, color: COLORS.BLACK, square: 'a7' },
  ]),
  steps: Object.freeze([
    {
      accept(action) {
        return (
          action.type === 'ability' && action.abilityId === 'genghis_horde'
        );
      },
      trapFeedback(action) {
        if (action.type === 'move') {
          return 'Пешки увязнут в обороне — преврати их в коней картой «Орда Чингисхана»!';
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
        const fromSq = toSquare(action.from.row, action.from.col);
        const toSq = toSquare(action.to.row, action.to.col);
        return (fromSq === 'd6' || fromSq === 'f6') && toSq === 'e8';
      },
      trapFeedback() {
        return 'Кони на d6 и f6 уже достают до e8 — забери вражеского короля!';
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
