import { COLORS, EFFECT_TYPES, PIECE_TYPES } from '../constants.js';
import { toSquare } from '../board.js';
import { getPiecesInArea, hasEffect } from '../boardHelpers.js';
import { PUZZLE_DIFFICULTIES } from './helpers.js';

export const p10DecoyTrapPuzzle = Object.freeze({
  id: 'p10_decoy_trap',
  number: 10,
  title: 'Не трогай двойника',
  difficulty: PUZZLE_DIFFICULTIES.HARD,
  tag: 'Дебют Петра I',
  goalText:
    'У врага активен Дебют Петра I. Найди и забери настоящего короля за 1 ход.',
  hint: 'Король на e5 — приманка, а пешки на c6 и e7 уже проверены (помечены серой галочкой). Забери оставшуюся непроверенную пешку на g7 ладьёй!',
  hintTarget: Object.freeze({
    type: 'square',
    square: 'g7',
  }),
  explanation:
    'На e5 стоял двойник, а пешки на c6 и e7 уже были проверены. Методом исключения настоящий король скрывался под маской пешки на g7 — удар ладьёй с g1 сразу завершает партию!',
  turn: COLORS.WHITE,
  turnNumber: 1,
  whiteEnergy: 0,
  blackEnergy: 0,
  whiteDeck: Object.freeze([]),
  blackDeck: Object.freeze([]),
  pieces: Object.freeze([
    { type: PIECE_TYPES.KING, color: COLORS.WHITE, square: 'e1' },
    { type: PIECE_TYPES.QUEEN, color: COLORS.WHITE, square: 'e2' },
    { type: PIECE_TYPES.ROOK, color: COLORS.WHITE, square: 'g1' },
    {
      type: PIECE_TYPES.KING,
      color: COLORS.BLACK,
      square: 'e5',
      effects: [{ type: EFFECT_TYPES.DECOY_KING, turnsLeft: 999 }],
    },
    {
      type: PIECE_TYPES.PAWN,
      color: COLORS.BLACK,
      square: 'c6',
      effects: [{ type: EFFECT_TYPES.CLEARED, turnsLeft: 999 }],
    },
    {
      type: PIECE_TYPES.PAWN,
      color: COLORS.BLACK,
      square: 'e7',
      effects: [{ type: EFFECT_TYPES.CLEARED, turnsLeft: 999 }],
    },
    {
      type: PIECE_TYPES.PAWN,
      color: COLORS.BLACK,
      square: 'g7',
      effects: [{ type: EFFECT_TYPES.REAL_KING, turnsLeft: 999 }],
    },
  ]),
  steps: Object.freeze([
    {
      accept(action) {
        if (action.type !== 'move' || !action.from || !action.to) {
          return false;
        }
        return (
          toSquare(action.from.row, action.from.col) === 'g1' &&
          toSquare(action.to.row, action.to.col) === 'g7'
        );
      },
      trapFeedback(action) {
        if (
          action.type === 'move' &&
          action.to &&
          toSquare(action.to.row, action.to.col) === 'e5'
        ) {
          return 'Это приманка! Две пешки уже проверены, посмотри на третью.';
        }
        return null;
      },
    },
  ]),
  winCondition(state) {
    const blackRealKings = getPiecesInArea(
      state.board,
      null,
      (piece) =>
        piece.color === COLORS.BLACK && hasEffect(piece, EFFECT_TYPES.REAL_KING)
    );
    return blackRealKings.length === 0;
  },
});
